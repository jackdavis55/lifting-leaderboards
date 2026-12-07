create or replace function public.get_leaderboard(exercise_slug text default null, mode text default 'absolute',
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
      jsonb_object_agg(e.slug,jsonb_build_object('score',b.score,'verified',b.status = 'verified')
        || case when mode = 'relative' then jsonb_build_object('load_kg',a.load_kg) else '{}'::jsonb end) as per_lift
    from private.best_attempts(mode,verified_only) b
    join public.profiles p on p.id = b.user_id
    join public.exercises e on e.id = b.exercise_id
    left join public.lift_attempts a on mode = 'relative' and a.id = b.attempt_id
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
