-- Run only on the LOCAL database as postgres through Studio. All test rows roll back.
begin;
set local role service_role;
do $$
declare
  p uuid := gen_random_uuid();
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  v jsonb;
  r integer;
  m integer[];
  i integer;
begin
  if has_table_privilege('anon','public.competition_attempts','SELECT') or
    has_table_privilege('authenticated','public.competition_attempts','INSERT') or
    has_function_privilege('authenticated','public.move_competition_attempt(uuid,integer,text,integer)','EXECUTE') or
    has_function_privilege('anon','public.start_competition_attempt(uuid,uuid)','EXECUTE') then
    raise exception 'Unexpected browser privileges';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.competition_attempts'::regclass) then
    raise exception 'RLS missing';
  end if;
  if public.competition_neighbors(0) <> array[1,9,10] or cardinality(public.competition_neighbors(40)) <> 8 then
    raise exception 'Incorrect neighbors';
  end if;
  update public.competition_events set is_open=true where id='emergex-2026';
  perform public.register_competition_participant(p,'Integration','T',null,true);
  update public.competition_events set is_open=false where id='emergex-2026';
  begin
    perform public.start_competition_attempt(p,a);
    raise exception 'Closed event accepted a start' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  update public.competition_events set is_open=true where id='emergex-2026';
  v := public.start_competition_attempt(p,a);
  if v->>'attemptNo' <> '1' or v ? 'mines' or v->>'startedAt' is not null then raise exception 'Bad start'; end if;
  if public.start_competition_attempt(p,b)->>'id' <> a::text then raise exception 'Active attempt not resumed'; end if;
  v := public.move_competition_attempt(a,0,'flag',0);
  if v->>'startedAt' is not null or v->>'revision' <> '1' then raise exception 'Flag started clock'; end if;
  v := public.move_competition_attempt(a,0,'reveal',40);
  if v->>'revision' <> '1' then raise exception 'Stale move accepted'; end if;
  v := public.move_competition_attempt(a,1,'reveal',40);
  select mines into m from public.competition_attempts where id=a;
  if cardinality(m) <> 10 or m && (array[40] || public.competition_neighbors(40)) or v ? 'mines' or v->>'startedAt' is null then
    raise exception 'First reveal violated safety or privacy';
  end if;
  -- Test harness alone reads hidden mines, never the application response.
  r := (v->>'revision')::integer;
  v := public.move_competition_attempt(a,r,'flag',0);
  for i in 0..80 loop
    exit when v->>'status' <> 'active';
    if not (i = any(m)) then
      v := public.move_competition_attempt(a,(v->>'revision')::integer,'reveal',i);
    end if;
  end loop;
  if v->>'status' <> 'won' or v->>'durationMs' is null or jsonb_array_length(v->'revealed') <> 71 then
    raise exception 'Win not verified';
  end if;
  v := public.start_competition_attempt(p,b);
  if v->>'attemptNo' <> '2' then raise exception 'Second attempt missing'; end if;
  v := public.move_competition_attempt(b,0,'reveal',40);
  select mines into m from public.competition_attempts where id=b;
  if v->>'status' = 'active' then
    v := public.move_competition_attempt(b,(v->>'revision')::integer,'reveal',m[1]);
    if v->>'status' <> 'lost' or v->>'durationMs' is not null then raise exception 'Loss incorrectly scored'; end if;
  end if;
  v := public.start_competition_attempt(p,c);
  if v->>'attemptNo' <> '3' then raise exception 'Third attempt missing'; end if;
  v := public.move_competition_attempt(c,0,'abandon',null);
  if v->>'status' <> 'abandoned' then raise exception 'Abandon failed'; end if;
  if public.start_competition_attempt(p,c)->>'id' <> c::text then raise exception 'Retry not idempotent'; end if;
  begin
    perform public.start_competition_attempt(p,gen_random_uuid());
    raise exception 'Fourth attempt accepted' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
  raise notice 'PASS: grants, RLS, first-click safety, recovery, revisions, timing, clear, loss, abandon and three-attempt limit';
end;
$$;
rollback;
select 'PASS: gameplay engine checks completed; test transaction rolled back' as result;
