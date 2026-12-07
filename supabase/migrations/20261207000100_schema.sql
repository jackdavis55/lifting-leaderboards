create schema private;
create type public.sex_category as enum ('male','female','prefer_not_to_say');
create type public.age_category as enum ('18-29','30-39','40-49','50-59','60-69','70+');
create type public.attempt_status as enum ('submitted','verified','rejected','withdrawn','superseded');
create type public.user_role as enum ('member','admin');

create function private.age_matches(category public.age_category, years integer)
returns boolean language sql immutable set search_path = '' as $$
  select years is null or (years between 18 and 120 and category = (
    case when years < 30 then '18-29' when years < 40 then '30-39'
         when years < 50 then '40-49' when years < 60 then '50-59'
         when years < 70 then '60-69' else '70+' end
  )::public.age_category)
$$;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  public_id uuid unique not null default gen_random_uuid(),
  display_name text not null check (char_length(btrim(display_name)) between 2 and 40),
  sex_category public.sex_category not null,
  age_category public.age_category not null,
  age_years integer check (private.age_matches(age_category, age_years)),
  bodyweight_kg numeric(8,2) not null check (bodyweight_kg > 0 and bodyweight_kg < 'NaN'),
  public_opt_in boolean not null default false,
  consent_at timestamptz,
  consent_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not public_opt_in or (consent_at is not null and consent_version is not null))
);

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  sort_order integer unique not null,
  measurement_convention text not null,
  active boolean not null default true,
  allows_zero boolean not null default false,
  review_above_kg numeric(8,2) not null,
  maximum_kg numeric(8,2) not null check (maximum_kg > review_above_kg and maximum_kg < 'NaN')
);

insert into public.exercises (slug,name,sort_order,measurement_convention,allows_zero,review_above_kg,maximum_kg)
values
 ('flat-bench','Flat Bench Press',1,'Bar plus plates',false,250,500),
 ('incline-bench','Incline Bench Press',2,'Bar plus plates',false,220,500),
 ('squat','Squat',3,'Bar plus plates',false,350,650),
 ('deadlift','Deadlift',4,'Bar plus plates',false,400,700),
 ('overhead-press','Overhead Press',5,'Bar plus plates',false,180,350),
 ('weighted-pull-up','Weighted Pull Up',6,'Added external weight only',true,100,250);

create table public.lift_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  exercise_id uuid not null references public.exercises,
  load_kg numeric(8,2) not null check (load_kg >= 0 and load_kg < 'NaN'),
  bodyweight_kg numeric(8,2) not null check (bodyweight_kg > 0 and bodyweight_kg < 'NaN'),
  age_category_snapshot public.age_category not null,
  age_years_snapshot integer check (private.age_matches(age_category_snapshot,age_years_snapshot)),
  sex_snapshot public.sex_category not null,
  performed_on date not null check (isfinite(performed_on) and performed_on <= (now() at time zone 'Europe/London')::date),
  notes text check (char_length(notes) <= 1000),
  status public.attempt_status not null default 'submitted',
  needs_review boolean not null default false,
  supersedes_id uuid unique references public.lift_attempts on delete set null,
  request_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id,request_id)
);

create table public.user_roles (
  user_id uuid primary key references auth.users on delete cascade,
  role public.user_role not null default 'member'
);
create table public.moderation_events (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.lift_attempts on delete cascade,
  actor_id uuid references auth.users on delete set null,
  action public.attempt_status not null check (action in ('verified','rejected')),
  reason text not null check (char_length(btrim(reason)) between 1 and 500),
  created_at timestamptz not null default now()
);
create table public.benchmark_datasets (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  version text not null,
  source_url text not null,
  license_metadata jsonb not null,
  units text not null check (units = 'kg'),
  exercise_mapping jsonb not null,
  population text not null,
  methodology text not null,
  effective_date date not null,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  unique (provider,version)
);
create table public.benchmark_thresholds (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.benchmark_datasets,
  exercise_id uuid not null references public.exercises,
  sex_category public.sex_category not null check (sex_category <> 'prefer_not_to_say'),
  age_range int4range check (age_range is null or (not isempty(age_range) and lower(age_range) >= 18 and upper(age_range) <= 121 and not lower_inf(age_range) and not upper_inf(age_range))),
  bodyweight_range numrange check (bodyweight_range is null or (not isempty(bodyweight_range) and lower(bodyweight_range) > 0 and upper(bodyweight_range) <= 999999.99 and not lower_inf(bodyweight_range) and not upper_inf(bodyweight_range))),
  percentile numeric not null check (percentile between 0 and 100),
  load_kg numeric(8,2) not null check (load_kg >= 0 and load_kg < 'NaN'),
  unique nulls not distinct (dataset_id,exercise_id,sex_category,age_range,bodyweight_range,percentile),
  check (age_range is not null or bodyweight_range is not null)
);
create table public.benchmark_results (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.lift_attempts on delete cascade,
  dataset_id uuid not null references public.benchmark_datasets,
  comparison_type text not null check (comparison_type in ('age','bodyweight','joint')),
  percentile_low numeric check (percentile_low between 0 and 100),
  percentile_high numeric check (percentile_high between percentile_low and 100),
  level text,
  computed_at timestamptz not null default now(),
  check ((percentile_low is null) = (percentile_high is null))
);

create function private.check_threshold_order() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform id from public.benchmark_datasets where id = new.dataset_id for update;
  if exists (
    select 1 from public.benchmark_thresholds t
    where t.dataset_id = new.dataset_id and t.exercise_id = new.exercise_id
      and t.sex_category = new.sex_category and t.id <> new.id
      and t.age_range is not distinct from new.age_range
      and t.bodyweight_range is not distinct from new.bodyweight_range
      and ((t.percentile < new.percentile and t.load_kg > new.load_kg)
        or (t.percentile > new.percentile and t.load_kg < new.load_kg))
  ) then
    raise exception 'Benchmark thresholds must be monotonic' using errcode = '22023';
  end if;
  return new;
end
$$;
create trigger threshold_order before insert or update on public.benchmark_thresholds
for each row execute function private.check_threshold_order();

create index attempts_by_member on public.lift_attempts(user_id,exercise_id,status,load_kg);
create index attempts_by_exercise on public.lift_attempts(exercise_id,status);
create index profiles_public_filters on public.profiles(public_opt_in,sex_category,age_category);

alter table public.profiles enable row level security;
alter table public.exercises enable row level security;
alter table public.lift_attempts enable row level security;
alter table public.user_roles enable row level security;
alter table public.moderation_events enable row level security;
alter table public.benchmark_datasets enable row level security;
alter table public.benchmark_thresholds enable row level security;
alter table public.benchmark_results enable row level security;

revoke all on public.profiles, public.exercises, public.lift_attempts, public.user_roles,
 public.moderation_events, public.benchmark_datasets, public.benchmark_thresholds,
 public.benchmark_results from public, anon, authenticated;
revoke all on schema private from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role = 'admin')
$$;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;

grant select on public.exercises to anon, authenticated;
grant select on public.profiles, public.lift_attempts, public.moderation_events, public.benchmark_results to authenticated;
create policy exercise_catalogue on public.exercises for select using (active);
create policy own_profile on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own_attempts on public.lift_attempts for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy admin_audit on public.moderation_events for select to authenticated using ((select public.is_admin()));
create policy own_benchmark_results on public.benchmark_results for select to authenticated using (
  exists (select 1 from public.lift_attempts a where a.id = attempt_id and a.user_id = (select auth.uid()))
);
