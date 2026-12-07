alter table public.profiles
  add column bodyweight_consent_at timestamptz,
  add constraint public_bodyweight_requires_public_profile
    check (public_opt_in or bodyweight_consent_at is null);

drop function public.update_profile(text,public.sex_category,public.age_category,integer,numeric,boolean);
drop function public.get_leaderboard(text,text,public.sex_category,public.age_category,boolean,integer,integer);

create function public.update_profile(p_alias text, p_sex public.sex_category, p_age_band public.age_category,
  p_age integer, p_weight numeric, p_public boolean, p_share_bodyweight boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare member uuid := auth.uid();
begin
  if member is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if p_weight is null or p_weight not between 20 and 500 or scale(p_weight) > 2 or p_public is null then
    raise exception 'Invalid profile values' using errcode = '22023';
  end if;
  insert into public.profiles as existing
    (id,display_name,sex_category,age_category,age_years,bodyweight_kg,public_opt_in,consent_at,consent_version,bodyweight_consent_at)
  values (member,btrim(p_alias),p_sex,p_age_band,p_age,p_weight,p_public,
    case when p_public then now() end, case when p_public then 'draft-v1' end,
    case when p_public and p_share_bodyweight then now() end)
  on conflict (id) do update set display_name = excluded.display_name,
    sex_category = excluded.sex_category, age_category = excluded.age_category,
    age_years = excluded.age_years, bodyweight_kg = excluded.bodyweight_kg,
    public_opt_in = excluded.public_opt_in, updated_at = now(),
    consent_at = case when existing.public_opt_in and excluded.public_opt_in
      and existing.consent_version = excluded.consent_version then existing.consent_at else excluded.consent_at end,
    consent_version = excluded.consent_version,
    bodyweight_consent_at = case when excluded.bodyweight_consent_at is not null
      then coalesce(existing.bodyweight_consent_at, excluded.bodyweight_consent_at) end;
end
$$;

create function public.get_leaderboard(exercise_slug text default null, mode text default 'absolute',
  sex_filter public.sex_category default null, age_filter public.age_category default null,
  verified_only boolean default false, page_size integer default 25, "offset" integer default 0)
returns table (rank bigint,public_id uuid,alias text,sex_category public.sex_category,
  age_category public.age_category,score numeric,completion bigint,verified boolean,lifts jsonb,bodyweight_kg numeric)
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
      case when p.bodyweight_consent_at is not null then p.bodyweight_kg end as shared_bodyweight,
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
    s.age_category,s.total,s.completed,s.all_verified,s.per_lift,s.shared_bodyweight
  from scores s
  order by s.total desc,s.display_name,s.public_id limit page_size offset "offset";
end
$$;

revoke all on function public.update_profile(text,public.sex_category,public.age_category,integer,numeric,boolean,boolean),
  public.get_leaderboard(text,text,public.sex_category,public.age_category,boolean,integer,integer)
  from public, anon, authenticated;
grant execute on function public.update_profile(text,public.sex_category,public.age_category,integer,numeric,boolean,boolean) to authenticated;
grant execute on function public.get_leaderboard(text,text,public.sex_category,public.age_category,boolean,integer,integer) to anon, authenticated;
