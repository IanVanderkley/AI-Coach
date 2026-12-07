-- LOCAL ONLY. Run with no unrelated active attempts; all changes roll back.
begin;
do $$
begin
  if has_table_privilege('anon', 'public.competition_participants', 'DELETE')
    or has_table_privilege('authenticated', 'public.competition_participants', 'DELETE')
    or has_table_privilege('anon', 'public.competition_participant_contacts', 'DELETE')
    or has_table_privilege('authenticated', 'public.competition_participant_contacts', 'DELETE')
    or has_function_privilege('anon', 'public.remove_emergex_participant(uuid)', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.remove_emergex_participant(uuid)', 'EXECUTE')
    or has_function_privilege('anon', 'public.clear_emergex_contacts()', 'EXECUTE')
    or has_function_privilege('authenticated', 'public.clear_emergex_contacts()', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.remove_emergex_participant(uuid)', 'EXECUTE')
    or not has_function_privilege('service_role', 'public.clear_emergex_contacts()', 'EXECUTE') then
    raise exception 'Unexpected permissions';
  end if;
end $$;
insert into public.competition_events(id,title) values ('moderation-test-other','Other event');
insert into public.competition_participants(id,event_id,first_name,last_initial) values
 ('00000000-0000-4000-8000-0000000030a1','emergex-2026','Moderation Test','A'),
 ('00000000-0000-4000-8000-0000000030a2','emergex-2026','Moderation Test','B'),
 ('00000000-0000-4000-8000-0000000030a3','moderation-test-other','Moderation Test','C'),
 ('00000000-0000-4000-8000-0000000030a4','emergex-2026','Moderation Test','D');
insert into public.competition_participant_contacts(participant_id,email) values
 ('00000000-0000-4000-8000-0000000030a1','a@example.invalid'),
 ('00000000-0000-4000-8000-0000000030a2','b@example.invalid'),
 ('00000000-0000-4000-8000-0000000030a3','c@example.invalid');
set local role service_role;
update public.competition_events set is_open = true where id = 'emergex-2026';
select public.reserve_local_competition_attempt('00000000-0000-4000-8000-0000000030a1','00000000-0000-4000-8000-0000000030b1',0);
select public.finish_local_competition_attempt('00000000-0000-4000-8000-0000000030a1','00000000-0000-4000-8000-0000000030b1','won',12345);
select public.reserve_local_competition_attempt('00000000-0000-4000-8000-0000000030a1','00000000-0000-4000-8000-0000000030b2',1);
select public.reserve_local_competition_attempt('00000000-0000-4000-8000-0000000030a2','00000000-0000-4000-8000-0000000030b3',0);
select public.finish_local_competition_attempt('00000000-0000-4000-8000-0000000030a2','00000000-0000-4000-8000-0000000030b3','won',15000);
select public.start_competition_attempt('00000000-0000-4000-8000-0000000030a4','00000000-0000-4000-8000-0000000030b4');
do $$
begin
  begin
    perform public.clear_emergex_contacts();
    raise exception 'Open cleanup unexpectedly succeeded' using errcode = 'XX000';
  exception when sqlstate 'P0001' then null; end;
  if public.remove_emergex_participant('00000000-0000-4000-8000-0000000030a3') then raise exception 'Cross-event deletion'; end if;
  if not public.remove_emergex_participant('00000000-0000-4000-8000-0000000030a1') then raise exception 'Local removal failed'; end if;
  if exists (select 1 from public.competition_local_attempts where participant_id = '00000000-0000-4000-8000-0000000030a1')
    or exists (select 1 from public.competition_participant_contacts where participant_id = '00000000-0000-4000-8000-0000000030a1') then raise exception 'Cascade failed'; end if;
  begin
    perform public.finish_local_competition_attempt('00000000-0000-4000-8000-0000000030a1','00000000-0000-4000-8000-0000000030b2','lost',null);
    raise exception 'Removed attempt finished' using errcode = 'XX000';
  exception when sqlstate 'P0001' then null; end;
  update public.competition_events set is_open = false where id = 'emergex-2026';
  begin
    perform public.clear_emergex_contacts();
    raise exception 'Active cleanup unexpectedly succeeded' using errcode = 'XX000';
  exception when sqlstate 'P0001' then null; end;
  if not public.remove_emergex_participant('00000000-0000-4000-8000-0000000030a4') then raise exception 'Online removal failed'; end if;
  if exists (select 1 from public.competition_attempts where participant_id = '00000000-0000-4000-8000-0000000030a4') then raise exception 'Online cascade failed'; end if;
  if public.clear_emergex_contacts() < 1 then raise exception 'No contacts cleared'; end if;
  if public.clear_emergex_contacts() <> 0 then raise exception 'Cleanup retry failed'; end if;
  if not exists (select 1 from public.competition_participant_contacts where participant_id = '00000000-0000-4000-8000-0000000030a3') then raise exception 'Other event contact removed'; end if;
  if not exists (select 1 from public.competition_local_attempts where id = '00000000-0000-4000-8000-0000000030b3' and duration_ms = 15000) then raise exception 'Cleanup removed score'; end if;
  if not exists (select 1 from public.competition_participants where id = '00000000-0000-4000-8000-0000000030a2') then raise exception 'Cleanup removed registration'; end if;
end $$;
reset role;
rollback;
