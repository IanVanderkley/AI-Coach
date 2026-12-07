-- Supervised play trusts the staff-operated browser's score, never the online engine.
-- Keep the original online attempt table and RPCs intact.
alter table public.competition_participants
  add column gameplay_mode text check (gameplay_mode in ('online_verified', 'supervised_local'));
update public.competition_participants p set gameplay_mode = 'online_verified'
  where exists (select 1 from public.competition_attempts a where a.participant_id = p.id);
grant update (gameplay_mode) on public.competition_participants to service_role;

create table public.competition_local_attempts (
  id uuid primary key,
  participant_id uuid not null references public.competition_participants(id) on delete cascade,
  attempt_no integer not null check (attempt_no between 1 and 3),
  status text not null default 'active' check (status in ('active', 'won', 'lost', 'abandoned')),
  duration_ms integer,
  created_at timestamptz not null default clock_timestamp(),
  finished_at timestamptz,
  unique (participant_id, attempt_no),
  check ((status = 'active') = (finished_at is null)),
  check ((status = 'won') = (duration_ms is not null)),
  check (duration_ms is null or duration_ms >= 0)
);
create unique index competition_local_one_active
  on public.competition_local_attempts(participant_id) where status = 'active';
alter table public.competition_local_attempts enable row level security;
revoke all on public.competition_local_attempts from public, anon, authenticated, service_role;
grant select, insert on public.competition_local_attempts to service_role;
grant update (status, duration_ms, finished_at) on public.competition_local_attempts to service_role;

-- Claim the participant's mode atomically. Two concurrent starts in different
-- modes cannot both claim the same row. This also covers the original online RPC.
create function public.claim_competition_gameplay_mode() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  v_mode text;
begin
  v_mode := case when tg_table_name = 'competition_attempts'
    then 'online_verified' else 'supervised_local' end;
  update public.competition_participants set gameplay_mode = v_mode
    where id = new.participant_id and (gameplay_mode is null or gameplay_mode = v_mode);
  if not found then
    raise exception 'Participant gameplay mode unavailable' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger competition_online_claim_mode before insert or update of participant_id
  on public.competition_attempts for each row execute function public.claim_competition_gameplay_mode();
create trigger competition_local_claim_mode before insert
  on public.competition_local_attempts for each row execute function public.claim_competition_gameplay_mode();
revoke all on function public.claim_competition_gameplay_mode() from public, anon, authenticated, service_role;
grant execute on function public.claim_competition_gameplay_mode() to service_role;

-- Explicit projection: these are receipts, not server-verified game evidence.
create function public.competition_local_receipt(a public.competition_local_attempts)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('id', a.id, 'participantId', a.participant_id,
    'attemptNo', a.attempt_no, 'status', a.status, 'durationMs', a.duration_ms,
    'scoreSource', 'supervised_local');
$$;

create function public.reserve_local_competition_attempt(
  p_participant_id uuid, p_request_id uuid, p_previous_attempt_no integer
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_open boolean;
  v_limit integer;
  v_mode text;
  v_used integer;
  a public.competition_local_attempts%rowtype;
begin
  if p_participant_id is null or p_request_id is null or p_previous_attempt_no is null
    or p_previous_attempt_no not between 0 and 2 then
    raise exception 'Invalid reservation' using errcode = '22023';
  end if;
  -- The same event lock used by registration and online starts serializes reservations.
  select is_open, attempt_limit into v_open, v_limit from public.competition_events
    where id = 'emergex-2026' for update;
  select gameplay_mode into v_mode from public.competition_participants
    where id = p_participant_id and event_id = 'emergex-2026';
  if not found or v_mode = 'online_verified' then
    raise exception 'Participant unavailable for supervised play' using errcode = 'P0001';
  end if;
  select * into a from public.competition_local_attempts where id = p_request_id;
  if found then
    if a.participant_id <> p_participant_id or a.attempt_no <> p_previous_attempt_no + 1 then
      raise exception 'Reservation conflict' using errcode = 'P0001';
    end if;
    return public.competition_local_receipt(a);
  end if;
  if v_open is distinct from true then
    raise exception 'Event closed' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.competition_local_attempts
    where participant_id = p_participant_id and status = 'active') then
    raise exception 'An attempt is already active' using errcode = 'P0001';
  end if;
  select count(*) into v_used from public.competition_local_attempts where participant_id = p_participant_id;
  if v_used <> p_previous_attempt_no or v_used >= v_limit then
    raise exception 'Stale or exhausted attempt count' using errcode = 'P0001';
  end if;
  insert into public.competition_local_attempts(id, participant_id, attempt_no)
    values (p_request_id, p_participant_id, v_used + 1) returning * into a;
  return public.competition_local_receipt(a);
end;
$$;

create function public.finish_local_competition_attempt(
  p_participant_id uuid, p_attempt_id uuid, p_status text, p_duration_ms bigint
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  a public.competition_local_attempts%rowtype;
begin
  if p_participant_id is null or p_attempt_id is null or p_status is null
    or p_status not in ('won', 'lost', 'abandoned')
    or (p_status = 'won' and (p_duration_ms is null or p_duration_ms not between 0 and 2147483647))
    or (p_status <> 'won' and p_duration_ms is not null) then
    raise exception 'Invalid supervised result' using errcode = '22023';
  end if;
  select attempt.* into a from public.competition_local_attempts attempt
    join public.competition_participants p on p.id = attempt.participant_id
    where attempt.id = p_attempt_id and p.id = p_participant_id
      and p.event_id = 'emergex-2026' and p.gameplay_mode = 'supervised_local'
    for update of attempt;
  if not found then raise exception 'Attempt unavailable' using errcode = 'P0001'; end if;
  if a.status <> 'active' then
    -- Exact retries are safe, but completed results cannot be edited by submission.
    if a.status <> p_status or a.duration_ms is distinct from p_duration_ms then
      raise exception 'Result already recorded' using errcode = 'P0001';
    end if;
    return public.competition_local_receipt(a);
  end if;
  -- An attempt may finish after the event closes. No duration is scored for a loss/abandon.
  update public.competition_local_attempts set status = p_status,
    duration_ms = p_duration_ms::integer, finished_at = clock_timestamp()
    where id = a.id returning * into a;
  return public.competition_local_receipt(a);
end;
$$;

revoke all on function public.competition_local_receipt(public.competition_local_attempts),
  public.reserve_local_competition_attempt(uuid, uuid, integer),
  public.finish_local_competition_attempt(uuid, uuid, text, bigint)
  from public, anon, authenticated, service_role;
grant execute on function public.competition_local_receipt(public.competition_local_attempts),
  public.reserve_local_competition_attempt(uuid, uuid, integer),
  public.finish_local_competition_attempt(uuid, uuid, text, bigint) to service_role;
