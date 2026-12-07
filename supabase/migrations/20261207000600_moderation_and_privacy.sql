-- Moderators review only the fields they need through the queue RPC.
drop policy own_attempts on public.lift_attempts;
create policy own_attempts on public.lift_attempts for select to authenticated
  using (user_id = (select auth.uid()));

create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references auth.users on delete cascade,
  requested_at timestamptz not null default now()
);
alter table public.account_deletion_requests enable row level security;
revoke all on public.account_deletion_requests from public, anon, authenticated;
grant select on public.account_deletion_requests to authenticated;
create policy own_deletion_request on public.account_deletion_requests for select to authenticated
  using (user_id = (select auth.uid()));

create function public.request_account_deletion() returns void
language plpgsql security definer set search_path = '' as $$
declare member uuid := auth.uid();
begin
  if member is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  insert into public.account_deletion_requests (user_id) values (member)
  on conflict (user_id) do nothing;
end
$$;

create function public.admin_deletion_requests()
returns table (request_id uuid, requested_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admin required' using errcode = '42501'; end if;
  return query select r.id,r.requested_at from public.account_deletion_requests r
    order by r.requested_at,r.id limit 100;
end
$$;

create function private.complete_account_deletion(p_request uuid) returns void
language plpgsql set search_path = '' as $$
declare member uuid;
begin
  select r.user_id into member from public.account_deletion_requests r
  where r.id = p_request for update;
  if not found then raise exception 'Deletion request not found' using errcode = '22023'; end if;
  delete from auth.users where id = member;
end
$$;
revoke all on function private.complete_account_deletion(uuid) from public, anon, authenticated;

create function public.admin_moderation_queue(p_status text default 'submitted',p_offset integer default 0)
returns table (attempt_id uuid, alias text, exercise_name text, load_kg numeric,
  performed_on date, status public.attempt_status, needs_review boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admin required' using errcode = '42501'; end if;
  if p_status is null or p_status not in ('submitted','verified','rejected')
    or p_offset is null or p_offset < 0 then
    raise exception 'Invalid moderation queue filter' using errcode = '22023';
  end if;
  return query
  select a.id,p.display_name,e.name,a.load_kg,a.performed_on,a.status,a.needs_review
  from public.lift_attempts a join public.profiles p on p.id = a.user_id
    join public.exercises e on e.id = a.exercise_id
  where a.user_id <> auth.uid() and a.status::text = p_status
  order by a.needs_review desc,a.created_at,a.id limit 26 offset p_offset;
end
$$;

-- Return one JSON payload so PostgREST row limits cannot truncate an export.
-- Moderation entries omit internal actor identifiers and free-text reasons.
create function public.export_my_data() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'profile',(select to_jsonb(p) from public.profiles p where p.id = auth.uid()),
    'attempts',coalesce((select jsonb_agg(to_jsonb(a) || jsonb_build_object('exercise',x.slug)
      order by a.performed_on,a.id)
      from public.lift_attempts a join public.exercises x on x.id = a.exercise_id
      where a.user_id = auth.uid()),'[]'::jsonb),
    'benchmark_results',coalesce((select jsonb_agg(to_jsonb(b) order by b.computed_at,b.id)
      from public.benchmark_results b join public.lift_attempts a on a.id = b.attempt_id
      where a.user_id = auth.uid()),'[]'::jsonb),
    'moderation',coalesce((select jsonb_agg(jsonb_build_object(
        'attempt_id',e.attempt_id,'action',e.action,'created_at',e.created_at) order by e.created_at,e.id)
      from public.moderation_events e join public.lift_attempts a on a.id = e.attempt_id
      where a.user_id = auth.uid()),'[]'::jsonb),
    'deletion_request',(select to_jsonb(r) from public.account_deletion_requests r where r.user_id = auth.uid())
  )
  where auth.uid() is not null
$$;

revoke all on function public.request_account_deletion(),public.admin_deletion_requests(),
  public.admin_moderation_queue(text,integer),public.export_my_data()
  from public, anon, authenticated;
grant execute on function public.request_account_deletion(),public.admin_deletion_requests(),
  public.admin_moderation_queue(text,integer),public.export_my_data() to authenticated;
