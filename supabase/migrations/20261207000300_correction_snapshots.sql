-- A correction inherits the original attempt demographics, including an unknown age.
create or replace function public.submit_attempt(p_exercise text, p_load numeric, p_date date,
  p_request uuid, p_weight numeric default null, p_notes text default null, p_supersedes uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  member uuid := auth.uid();
  profile public.profiles;
  exercise public.exercises;
  original public.lift_attempts;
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

  if exercise.id is null or p_request is null or p_load is null or scale(p_load) > 2
    or p_load not between 0 and exercise.maximum_kg
    or (p_load = 0 and not exercise.allows_zero) then
    raise exception 'Invalid attempt values' using errcode = '22023';
  end if;
  if p_supersedes is not null then
    update public.lift_attempts set status = 'superseded'
      where id = p_supersedes and user_id = member and exercise_id = exercise.id
        and status in ('submitted','verified','rejected')
      returning * into original;
    if not found then raise exception 'Attempt cannot be corrected' using errcode = '42501'; end if;
  end if;
  weight := coalesce(p_weight, original.bodyweight_kg, profile.bodyweight_kg);
  if scale(weight) > 2 or weight not between 20 and 500 then
    raise exception 'Invalid attempt bodyweight' using errcode = '22023';
  end if;
  insert into public.lift_attempts
    (user_id,exercise_id,load_kg,bodyweight_kg,age_category_snapshot,age_years_snapshot,sex_snapshot,
      performed_on,notes,needs_review,supersedes_id,request_id)
  values (member,exercise.id,p_load,weight,
    coalesce(original.age_category_snapshot,profile.age_category),
    case when p_supersedes is not null then original.age_years_snapshot else profile.age_years end,
    coalesce(original.sex_snapshot,profile.sex_category),
    p_date,p_notes,p_load > exercise.review_above_kg,p_supersedes,p_request)
  returning id into result;
  return result;
end
$$;
