-- Private player feedback. Only the server-owned service role has data access.
create table public.player_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  submitted_as_account boolean not null,
  category text not null check (category in ('bug','feature','coaching','general')),
  title text not null check (char_length(btrim(title)) between 3 and 100),
  message text not null check (char_length(btrim(message)) between 10 and 2000),
  status text not null default 'new' check (status in ('new','reviewing','planned','resolved','dismissed')),
  priority text not null default 'medium' check (priority in ('low','medium','high','critical')),
  search_text text generated always as (title || E'\n' || message) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index player_feedback_created_idx on public.player_feedback(created_at desc,id desc);
create index player_feedback_user_idx on public.player_feedback(user_id);
alter table public.player_feedback enable row level security;
revoke all on public.player_feedback from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.player_feedback to service_role;

-- Separate short-lived rate ledger, unaffected by administrator removal of feedback.
create table public.player_feedback_rate (
  id uuid primary key default gen_random_uuid(),
  network_key text not null check (network_key ~ '^[0-9a-f]{64}$'),
  account_key text check (account_key ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null
);
create index player_feedback_rate_time_idx on public.player_feedback_rate(created_at);
alter table public.player_feedback_rate enable row level security;
revoke all on public.player_feedback_rate from public, anon, authenticated, service_role;
grant select, insert, delete on public.player_feedback_rate to service_role;

-- One transaction serializes the rolling-hour checks and accepted insert.
-- At most five per network, five per account, and 100 globally per hour.
create function public.submit_player_feedback(p_category text,p_title text,p_message text,p_user_id uuid,p_network_key text,p_account_key text)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_now timestamptz;
  v_id uuid;
begin
  if p_network_key is null or p_network_key !~ '^[0-9a-f]{64}$'
    or (p_user_id is null) <> (p_account_key is null)
    or (p_account_key is not null and p_account_key !~ '^[0-9a-f]{64}$') then
    raise exception 'Invalid feedback rate key' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(290800,1);
  v_now := pg_catalog.clock_timestamp();
  delete from public.player_feedback_rate where created_at <= v_now - interval '1 hour';
  if (select count(*) from public.player_feedback_rate) >= 100
    or (select count(*) from public.player_feedback_rate where network_key = p_network_key) >= 5
    or (p_account_key is not null and (select count(*) from public.player_feedback_rate where account_key = p_account_key) >= 5) then
    return null;
  end if;
  insert into public.player_feedback(user_id,submitted_as_account,category,title,message,created_at,updated_at)
    values(p_user_id,p_user_id is not null,p_category,btrim(p_title),btrim(p_message),v_now,v_now) returning id into v_id;
  insert into public.player_feedback_rate(network_key,account_key,created_at) values(p_network_key,p_account_key,v_now);
  return v_id;
end;
$$;
revoke all on function public.submit_player_feedback(text,text,text,uuid,text,text) from public, anon, authenticated, service_role;
grant execute on function public.submit_player_feedback(text,text,text,uuid,text,text) to service_role;
