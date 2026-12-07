-- LOCAL ONLY: test permission boundaries and actual role reads; roll back fixtures.
begin;
do $$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.competition_participant_contacts'::regclass)
    or not has_table_privilege('service_role', 'public.competition_participant_contacts', 'SELECT')
    or not has_table_privilege('service_role', 'public.competition_participant_contacts', 'INSERT')
    or has_table_privilege('service_role', 'public.competition_participant_contacts', 'UPDATE')
    or not has_table_privilege('service_role', 'public.competition_participant_contacts', 'DELETE')
    or has_any_column_privilege('anon', 'public.competition_participant_contacts', 'SELECT')
    or has_any_column_privilege('authenticated', 'public.competition_participant_contacts', 'SELECT') then
    raise exception 'Unexpected contact permissions';
  end if;
end $$;
insert into public.competition_participants(id, event_id, first_name, last_initial)
values ('00000000-0000-4000-8000-0000000030e2', 'emergex-2026', 'Contact Test', 'A'),
       ('00000000-0000-4000-8000-0000000030e3', 'emergex-2026', 'Contact Test', 'B');
set local role service_role;
insert into public.competition_participant_contacts(participant_id, email)
values ('00000000-0000-4000-8000-0000000030e2', 'contact-test@example.invalid');
do $$
begin
  if (select email from public.competition_participant_contacts where participant_id = '00000000-0000-4000-8000-0000000030e2') is distinct from 'contact-test@example.invalid' then
    raise exception 'Expected contact missing';
  end if;
  if exists (select 1 from public.competition_participant_contacts where participant_id = '00000000-0000-4000-8000-0000000030e3') then
    raise exception 'Unexpected optional contact';
  end if;
end $$;
reset role;
rollback;
