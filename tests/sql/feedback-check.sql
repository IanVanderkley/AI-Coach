-- LOCAL ONLY. All test changes roll back. Run without concurrent feedback submissions.
begin;
do $$
begin
  if exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('player_feedback','player_feedback_rate') and not c.relrowsecurity) then raise exception 'RLS missing'; end if;
  if has_table_privilege('anon','public.player_feedback','SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated','public.player_feedback','SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('anon','public.player_feedback_rate','SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated','public.player_feedback_rate','SELECT,INSERT,UPDATE,DELETE') or has_function_privilege('anon','public.submit_player_feedback(text,text,text,uuid,text,text)','EXECUTE') or has_function_privilege('authenticated','public.submit_player_feedback(text,text,text,uuid,text,text)','EXECUTE') then raise exception 'Browser role access'; end if;
end $$;
select set_config('feedback_test.account', coalesce((select id::text from auth.users order by id limit 1), ''), true);
set local role service_role;
-- Clear only the test transaction's ledger, not persistent data.
delete from public.player_feedback_rate;
do $$
declare
  v_id uuid;
  v_account uuid;
  v_n integer;
begin
  for i in 1..5 loop
    v_id := public.submit_player_feedback('bug','Test feedback','Synthetic feedback message',null,repeat('a',64),null);
    if v_id is null then raise exception 'Expected submission %',i; end if;
  end loop;
  if public.submit_player_feedback('bug','Test feedback','Synthetic feedback message',null,repeat('a',64),null) is not null then raise exception 'Network rate limit bypass'; end if;
  update public.player_feedback set status='resolved',priority='high' where id=v_id;
  if not exists (select 1 from public.player_feedback where id=v_id and status='resolved' and priority='high' and user_id is null and not submitted_as_account) then raise exception 'Triage failed'; end if;
  delete from public.player_feedback where id=v_id;
  if public.submit_player_feedback('bug','Test feedback','Synthetic feedback message',null,repeat('a',64),null) is not null then raise exception 'Removal reset rate limit'; end if;
  -- Account-key limit across independent networks. Use an existing local auth user if available.
  v_account := nullif(current_setting('feedback_test.account'), '')::uuid;
  if v_account is not null then
    for i in 1..5 loop
      v_id := public.submit_player_feedback('general','Account test','Synthetic account feedback',v_account,lpad(i::text,64,'0'),repeat('b',64));
      if v_id is null then raise exception 'Expected account submission'; end if;
    end loop;
    if public.submit_player_feedback('general','Account test','Synthetic account feedback',v_account,repeat('c',64),repeat('b',64)) is not null then raise exception 'Account rate limit bypass'; end if;
    if not exists (select 1 from public.player_feedback where id=v_id and user_id=v_account and submitted_as_account) then raise exception 'Account association failed'; end if;
  else raise notice 'No local auth user: account association check skipped'; end if;
  begin
    perform public.submit_player_feedback('invalid','Test feedback','Synthetic feedback message',null,repeat('d',64),null);
    raise exception 'Invalid category accepted' using errcode='XX000';
  exception when check_violation then null; end;
  select count(*) into v_n from public.player_feedback_rate;
  insert into public.player_feedback_rate(network_key,created_at) select lpad(i::text,64,'e'),now() from generate_series(1,100-v_n) i;
  if public.submit_player_feedback('general','Global test','Synthetic feedback message',null,repeat('f',64),null) is not null then raise exception 'Global limit bypass'; end if;
end $$;
reset role;
rollback;
