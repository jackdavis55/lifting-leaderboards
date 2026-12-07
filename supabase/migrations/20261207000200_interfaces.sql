create function public.update_profile(p_alias text, p_sex public.sex_category, p_age_band public.age_category,
  p_age integer, p_weight numeric, p_public boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare member uuid := auth.uid();
begin
  if member is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if p_weight is null or p_weight not between 20 and 500 or scale(p_weight) > 2 or p_public is null then
    raise exception 'Invalid profile values' using errcode = '22023';
  end if;
  insert into public.profiles as existing
    (id,display_name,sex_category,age_category,age_years,bodyweight_kg,public_opt_in,consent_at,consent_version)
  values (member,btrim(p_alias),p_sex,p_age_band,p_age,p_weight,p_public,
    case when p_public then now() end, case when p_public then 'draft-v1' end)
  on conflict (id) do update set display_name = excluded.display_name,
    sex_category = excluded.sex_category, age_category = excluded.age_category,
    age_years = excluded.age_years, bodyweight_kg = excluded.bodyweight_kg,
    public_opt_in = excluded.public_opt_in, updated_at = now(),
    consent_at = case when existing.public_opt_in and excluded.public_opt_in
      and existing.consent_version = excluded.consent_version then existing.consent_at else excluded.consent_at end,
    consent_version = excluded.consent_version;
end
$$;

create function public.submit_attempt(p_exercise text, p_load numeric, p_date date,
  p_request uuid, p_weight numeric default null, p_notes text default null, p_supersedes uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  member uuid := auth.uid();
  profile public.profiles;
  exercise public.exercises;
  result uuid;
  weight numeric;
begin
  if member is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  select * into profile from public.profiles where id = member for update;
  if not found then raise exception 'Complete your profile first' using errcode = '42501'; end if;
  select id into result from public.lift_attempts where user_id = member and request_id = p_request;
  if found then return result; end if;
  if (select count(*) from public.lift_attempts where user_id = member
      and created_at >= now() - interval '1 hour') >= 30 then
    raise exception 'Submission limit reached' using errcode = 'P0001';
  end if;
  select * into exercise from public.exercises where slug = p_exercise and active;
  weight := coalesce(p_weight, profile.bodyweight_kg);
  if exercise.id is null or p_request is null or p_load is null or scale(p_load) > 2
    or p_load not between 0 and exercise.maximum_kg
    or (p_load = 0 and not exercise.allows_zero)
    or scale(weight) > 2 or weight not between 20 and 500 then
    raise exception 'Invalid attempt values' using errcode = '22023';
  end if;
  if p_supersedes is not null then
    update public.lift_attempts set status = 'superseded'
      where id = p_supersedes and user_id = member and exercise_id = exercise.id
        and status in ('submitted','verified','rejected');
    if not found then raise exception 'Attempt cannot be corrected' using errcode = '42501'; end if;
  end if;
  insert into public.lift_attempts
    (user_id,exercise_id,load_kg,bodyweight_kg,age_category_snapshot,age_years_snapshot,sex_snapshot,
      performed_on,notes,needs_review,supersedes_id,request_id)
  values (member,exercise.id,p_load,weight,profile.age_category,profile.age_years,profile.sex_category,
    p_date,p_notes,p_load > exercise.review_above_kg,p_supersedes,p_request)
  returning id into result;
  return result;
end
$$;

create function public.withdraw_attempt(p_attempt uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.lift_attempts set status = 'withdrawn'
  where id = p_attempt and user_id = auth.uid() and status in ('submitted','verified','rejected');
  if not found then raise exception 'Attempt cannot be withdrawn' using errcode = '42501'; end if;
end
$$;

create function public.moderate_attempt(p_attempt uuid,p_status public.attempt_status,p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admin required' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('verified','rejected') or p_reason is null
    or char_length(btrim(p_reason)) not between 1 and 500 then
    raise exception 'Invalid moderation decision' using errcode = '22023';
  end if;
  update public.lift_attempts set status = p_status, needs_review = false
  where id = p_attempt and user_id <> auth.uid() and status in ('submitted','verified','rejected') and status <> p_status;
  if not found then raise exception 'Attempt cannot be moderated' using errcode = '42501'; end if;
  insert into public.moderation_events (attempt_id,actor_id,action,reason)
  values (p_attempt,auth.uid(),p_status,btrim(p_reason));
end
$$;

-- Keep exact fractions until a public score is needed. With numeric(8,2)
-- denominators, two six-lift fractions can differ by as little as 1 / 10^96.
create type private.fraction as (numerator numeric, denominator numeric);

create function private.add_fraction(total private.fraction, numerator numeric, denominator numeric)
returns private.fraction language sql immutable strict set search_path = '' as $$
  select row(total.numerator * denominator + numerator * total.denominator,
             total.denominator * denominator)::private.fraction
$$;

create function private.fraction_score(total private.fraction) returns numeric
language sql immutable strict set search_path = '' as $$
  select (total.numerator::numeric(175,105) / total.denominator)::numeric(120,105)
$$;

create aggregate private.score_sum(numeric,numeric) (
  sfunc = private.add_fraction, stype = private.fraction, initcond = '(0,1)',
  finalfunc = private.fraction_score
);

create function private.best_attempts(p_mode text,p_verified boolean,p_user uuid default null)
returns table (user_id uuid,exercise_id uuid,score numeric,status public.attempt_status,attempt_id uuid,numerator numeric,denominator numeric)
language sql stable set search_path = '' as $$
  select distinct on (a.user_id,a.exercise_id) a.user_id,a.exercise_id,
    private.fraction_score(row(weight.numerator,weight.denominator)::private.fraction) as score,
    a.status,a.id,weight.numerator,weight.denominator
  from public.lift_attempts a join public.exercises e on e.id = a.exercise_id and e.active
  cross join lateral (
    select case when p_mode = 'relative' then a.load_kg * 10000 else a.load_kg * 100 end as numerator,
      case when p_mode = 'relative' then a.bodyweight_kg * 100 else 100 end as denominator
  ) weight
  where (p_user is null or a.user_id = p_user)
    and (a.status = 'verified' or (not p_verified and a.status = 'submitted'))
  order by a.user_id,a.exercise_id,score desc,a.performed_on,a.id
$$;

create function public.get_leaderboard(exercise_slug text default null, mode text default 'absolute',
  sex_filter public.sex_category default null, age_filter public.age_category default null,
  verified_only boolean default false, page_size integer default 25, "offset" integer default 0)
returns table (rank bigint,public_id uuid,alias text,sex_category public.sex_category,
  age_category public.age_category,score numeric,completion bigint,verified boolean,lifts jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if mode is null or mode not in ('absolute','relative') or page_size is null or page_size not between 1 and 100
    or "offset" is null or "offset" < 0 or verified_only is null
    or (exercise_slug is not null and not exists (select 1 from public.exercises e where e.slug = exercise_slug and e.active)) then
    raise exception 'Invalid leaderboard query' using errcode = '22023';
  end if;
  return query
  with scores as (
    select p.public_id,p.display_name,p.sex_category,p.age_category,
      private.score_sum(b.numerator,b.denominator) as total,count(*) as completed,bool_and(b.status = 'verified') as all_verified,
      jsonb_object_agg(e.slug,jsonb_build_object('score',b.score,'verified',b.status = 'verified')) as per_lift
    from private.best_attempts(mode,verified_only) b
    join public.profiles p on p.id = b.user_id
    join public.exercises e on e.id = b.exercise_id
    where p.public_opt_in and (sex_filter is null or p.sex_category = sex_filter)
      and (age_filter is null or p.age_category = age_filter)
      and (exercise_slug is null or e.slug = exercise_slug)
    group by p.id
    having exercise_slug is not null or count(*) = 6
  )
  select rank() over (order by s.total desc),s.public_id,s.display_name,s.sex_category,
    s.age_category,s.total,s.completed,s.all_verified,s.per_lift
  from scores s
  order by s.total desc,s.display_name,s.public_id limit page_size offset "offset";
end
$$;

create function public.get_my_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare member uuid := auth.uid();
begin
  if member is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  return (
    with modes(mode) as (values ('absolute'),('relative')),
    best as (
      select m.mode,e.slug,b.score,b.attempt_id,b.status
      from modes m cross join lateral private.best_attempts(m.mode,false,member) b
      join public.exercises e on e.id = b.exercise_id
    ),
    own_ranks as (
      select m.mode,e.slug,1 + count(peer.total) as rank
      from modes m
      cross join (select x.slug,x.id from public.exercises x where x.active union all select null,null) e
      join public.profiles p on p.id = member and p.public_opt_in
      join lateral (
        select private.score_sum(b.numerator,b.denominator) as total from private.best_attempts(m.mode,false,member) b
        where e.id is null or b.exercise_id = e.id
        having count(*) = case when e.id is null then 6 else 1 end
      ) own on true
      left join lateral (
        select private.score_sum(b.numerator,b.denominator) as total from private.best_attempts(m.mode,false) b
        join public.profiles q on q.id = b.user_id and q.public_opt_in
        where e.id is null or b.exercise_id = e.id
        group by b.user_id
        having count(*) = case when e.id is null then 6 else 1 end and private.score_sum(b.numerator,b.denominator) > own.total
      ) peer on true
      group by m.mode,e.slug
    )
    select jsonb_build_object(
      'completion',(select count(*) from best where mode = 'absolute'),
      'bests',coalesce((select jsonb_agg(to_jsonb(b) order by b.mode,b.slug) from best b),'[]'::jsonb),
      'ranks',coalesce((select jsonb_agg(to_jsonb(r) order by r.mode,r.slug) from own_ranks r),'[]'::jsonb),
      'history',coalesce((select jsonb_agg(to_jsonb(h) order by h.performed_on desc,h.id)
        from public.lift_attempts h where h.user_id = member),'[]'::jsonb)
    )
  );
end
$$;

revoke all on function public.update_profile(text,public.sex_category,public.age_category,integer,numeric,boolean),
  public.submit_attempt(text,numeric,date,uuid,numeric,text,uuid), public.withdraw_attempt(uuid),
  public.moderate_attempt(uuid,public.attempt_status,text), public.get_my_stats(),
  public.get_leaderboard(text,text,public.sex_category,public.age_category,boolean,integer,integer)
  from public, anon, authenticated;
grant execute on function public.update_profile(text,public.sex_category,public.age_category,integer,numeric,boolean),
  public.submit_attempt(text,numeric,date,uuid,numeric,text,uuid), public.withdraw_attempt(uuid),
  public.moderate_attempt(uuid,public.attempt_status,text), public.get_my_stats() to authenticated;
grant execute on function public.get_leaderboard(text,text,public.sex_category,public.age_category,boolean,integer,integer)
  to anon, authenticated;
