-- Local reset only. Reserved example addresses, aliases and synthetic lifts.
insert into auth.users (id,email,email_confirmed_at)
values ('10000000-0000-4000-8000-000000000001','alpha@example.test',now()),
       ('10000000-0000-4000-8000-000000000002','beta@example.test',now()),
       ('10000000-0000-4000-8000-000000000003','private@example.test',now()),
       ('10000000-0000-4000-8000-000000000004','moderator@example.test',now());

insert into public.profiles
  (id,display_name,sex_category,age_category,age_years,bodyweight_kg,public_opt_in,consent_at,consent_version)
values
  ('10000000-0000-4000-8000-000000000001','Sample Alpha','male','30-39',33,80,true,now(),'draft-v1'),
  ('10000000-0000-4000-8000-000000000002','Sample Beta','female','18-29',26,60,true,now(),'draft-v1'),
  ('10000000-0000-4000-8000-000000000003','Sample Private','prefer_not_to_say','30-39',null,70,false,null,null);

insert into public.user_roles values ('10000000-0000-4000-8000-000000000004','admin');

insert into public.lift_attempts
  (user_id,exercise_id,load_kg,bodyweight_kg,age_category_snapshot,age_years_snapshot,sex_snapshot,
   performed_on,notes,status,request_id)
select p.id,e.id,example.loads[e.sort_order],p.bodyweight_kg,p.age_category,p.age_years,p.sex_category,
  date '2025-01-01','Synthetic private notes',example.status::public.attempt_status,gen_random_uuid()
from (values
  ('Sample Alpha',array[100,80,140,180,60,30],'submitted'),
  ('Sample Beta',array[80,60,110,140,45,25],'verified'),
  ('Sample Private',array[130,110,145,190,75,35],'submitted')
) example(alias,loads,status)
join public.profiles p on p.display_name = example.alias cross join public.exercises e;
