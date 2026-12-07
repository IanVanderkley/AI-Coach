-- LOCAL database only. All test changes are rolled back.
begin;
set local role service_role;
do $$
declare
  p uuid := gen_random_uuid();
  q uuid := gen_random_uuid();
  online_p uuid := gen_random_uuid();
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  v jsonb;
  f text;
begin
  if not (select relrowsecurity from pg_class where oid = 'public.competition_local_attempts'::regclass) then
    raise exception 'RLS missing';
  end if;
  foreach f in array array['SELECT','INSERT','UPDATE','DELETE'] loop
    if has_table_privilege('anon','public.competition_local_attempts',f) or
       has_table_privilege('authenticated','public.competition_local_attempts',f) then
      raise exception 'Unexpected browser table privileges';
    end if;
  end loop;
  foreach f in array array['public.reserve_local_competition_attempt(uuid,uuid,integer)',
    'public.finish_local_competition_attempt(uuid,uuid,text,bigint)',
    'public.competition_local_receipt(public.competition_local_attempts)',
    'public.claim_competition_gameplay_mode()'] loop
    if has_function_privilege('anon',f,'EXECUTE') or has_function_privilege('authenticated',f,'EXECUTE')
      or not has_function_privilege('service_role',f,'EXECUTE') then
      raise exception 'Unexpected function privileges: %', f;
    end if;
  end loop;
  if has_column_privilege('authenticated','public.competition_participants','gameplay_mode','UPDATE') then
    raise exception 'Browser can change gameplay mode';
  end if;
  update public.competition_events set is_open=true where id='emergex-2026';
  perform public.register_competition_participant(p,'Integration','A',null,true);
  perform public.register_competition_participant(q,'Integration','B',null,true);
  perform public.register_competition_participant(online_p,'Integration','C',null,true);
  update public.competition_events set is_open=false where id='emergex-2026';
  begin
    perform public.reserve_local_competition_attempt(p,a,0);
    raise exception 'Closed event accepted start' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  update public.competition_events set is_open=true where id='emergex-2026';
  v := public.reserve_local_competition_attempt(p,a,0);
  if v->>'status' <> 'active' or v->>'attemptNo' <> '1' or v->>'scoreSource' <> 'supervised_local'
    or v->>'durationMs' is not null or v ? 'mines' then raise exception 'Invalid reservation receipt'; end if;
  if public.reserve_local_competition_attempt(p,a,0) is distinct from v then raise exception 'Reservation retry changed'; end if;
  begin
    perform public.reserve_local_competition_attempt(p,b,0);
    raise exception 'Second active reservation accepted' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  begin
    perform public.reserve_local_competition_attempt(q,a,0);
    raise exception 'Foreign request reused' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  begin
    perform public.start_competition_attempt(p,gen_random_uuid());
    raise exception 'Online start mixed with local mode' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  perform public.start_competition_attempt(online_p,gen_random_uuid());
  begin
    perform public.reserve_local_competition_attempt(online_p,gen_random_uuid(),0);
    raise exception 'Local start mixed with online mode' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  begin
    perform public.finish_local_competition_attempt(q,a,'won',12345);
    raise exception 'Foreign participant finish accepted' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  begin
    perform public.finish_local_competition_attempt(p,a,'lost',1);
    raise exception 'Loss scored' using errcode='XX000';
  exception when sqlstate '22023' then null; end;
  begin
    perform public.finish_local_competition_attempt(p,a,'won',-1);
    raise exception 'Negative duration accepted' using errcode='XX000';
  exception when sqlstate '22023' then null; end;
  update public.competition_events set is_open=false where id='emergex-2026';
  v := public.finish_local_competition_attempt(p,a,'won',12345);
  if v->>'status' <> 'won' or (v->>'durationMs')::integer <> 12345 then raise exception 'Win not recorded'; end if;
  if public.finish_local_competition_attempt(p,a,'won',12345) is distinct from v then raise exception 'Finish retry changed'; end if;
  if public.reserve_local_competition_attempt(p,a,0) is distinct from v then raise exception 'Terminal reservation retry changed'; end if;
  begin
    perform public.finish_local_competition_attempt(p,a,'won',1);
    raise exception 'Terminal score changed' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  update public.competition_events set is_open=true where id='emergex-2026';
  begin
    perform public.reserve_local_competition_attempt(p,b,0);
    raise exception 'Stale attempt count accepted' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  v := public.reserve_local_competition_attempt(p,b,1);
  if v->>'attemptNo' <> '2' then raise exception 'Second slot missing'; end if;
  v := public.finish_local_competition_attempt(p,b,'lost',null);
  if v->>'status' <> 'lost' or v->>'durationMs' is not null then raise exception 'Loss incorrectly recorded'; end if;
  v := public.reserve_local_competition_attempt(p,c,2);
  if v->>'attemptNo' <> '3' then raise exception 'Third slot missing'; end if;
  v := public.finish_local_competition_attempt(p,c,'abandoned',null);
  if v->>'status' <> 'abandoned' or v->>'durationMs' is not null then raise exception 'Abandon incorrectly recorded'; end if;
  begin
    perform public.reserve_local_competition_attempt(p,gen_random_uuid(),2);
    raise exception 'Fourth slot accepted' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  if (select count(*) from public.competition_local_attempts where participant_id=p) <> 3 then raise exception 'Incorrect attempt count'; end if;
  if exists(select 1 from public.competition_attempts where participant_id=p) then raise exception 'Supervised score leaked into online attempts'; end if;
  raise notice 'PASS: RLS, grants, mode isolation, reservation and finish retries, scope, closure, scores and three attempts';
end;
$$;
rollback;
select 'PASS: supervised attempt checks completed; test transaction rolled back' as result;
