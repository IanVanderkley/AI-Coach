-- Standalone event gameplay. No Ranked or Practice writes.
create table public.competition_attempts (
  id uuid primary key,
  participant_id uuid not null references public.competition_participants(id) on delete cascade,
  attempt_no integer not null check (attempt_no between 1 and 3),
  status text not null default 'active' check (status in ('active','won','lost','abandoned')),
  revision integer not null default 0 check (revision >= 0),
  mines integer[] not null default '{}',
  revealed integer[] not null default '{}',
  flagged integer[] not null default '{}',
  started_at timestamptz,
  finished_at timestamptz,
  duration_ms bigint,
  created_at timestamptz not null default clock_timestamp(),
  unique (participant_id, attempt_no),
  check (cardinality(mines) in (0,10)),
  check (cardinality(flagged) <= 10),
  check ((status = 'active') = (finished_at is null)),
  check ((status = 'won') = (duration_ms is not null)),
  check (duration_ms is null or duration_ms >= 0)
);
create unique index competition_one_active_attempt
  on public.competition_attempts(participant_id) where status = 'active';
alter table public.competition_attempts enable row level security;
revoke all on public.competition_attempts from public, anon, authenticated, service_role;
grant select, insert, update on public.competition_attempts to service_role;

-- Cell coordinates use a zero-based row-major index. No wrap across edges.
create function public.competition_neighbors(p_cell integer) returns integer[]
language sql immutable strict security invoker set search_path = '' as $$
  select coalesce(array_agg(i order by i), '{}'::integer[])
  from generate_series(0,80) as g(i)
  where i <> p_cell and abs(i / 9 - p_cell / 9) <= 1
    and abs(i % 9 - p_cell % 9) <= 1;
$$;

-- Project only visible information. The hidden mine array never leaves this function.
create function public.competition_visible_attempt(p_id uuid) returns jsonb
language sql volatile security invoker set search_path = '' as $$
  select jsonb_build_object(
    'id', a.id, 'participantId', a.participant_id, 'attemptNo', a.attempt_no,
    'status', a.status, 'revision', a.revision, 'startedAt', a.started_at,
    'durationMs', a.duration_ms, 'flagged', to_jsonb(a.flagged),
    'revealed', coalesce((select jsonb_agg(jsonb_build_object('index', r,
      'adjacentMines', (select count(*) from unnest(public.competition_neighbors(r)) n where n = any(a.mines))) order by r)
      from unnest(a.revealed) r), '[]'::jsonb))
  from public.competition_attempts a where a.id = p_id;
$$;

-- Lock the event to serialize starts. Retrying a request or
-- refreshing an active game returns the existing attempt, not a new one.
create function public.start_competition_attempt(p_participant_id uuid, p_request_id uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_open boolean;
  v_limit integer;
  v_id uuid;
  v_used integer;
begin
  if p_participant_id is null or p_request_id is null then
    raise exception 'Invalid attempt request' using errcode = '22023';
  end if;
  select is_open, attempt_limit into v_open, v_limit from public.competition_events
    where id = 'emergex-2026' for update;
  perform 1 from public.competition_participants
    where id = p_participant_id and event_id = 'emergex-2026';
  if not found then raise exception 'Participant not found' using errcode = '22023'; end if;
  select id into v_id from public.competition_attempts
    where id = p_request_id and participant_id = p_participant_id;
  if found then return public.competition_visible_attempt(v_id); end if;
  select id into v_id from public.competition_attempts
    where participant_id = p_participant_id and status = 'active';
  if found then return public.competition_visible_attempt(v_id); end if;
  if v_open is distinct from true then
    raise exception 'Event closed' using errcode = 'P0001';
  end if;
  select count(*) into v_used from public.competition_attempts where participant_id = p_participant_id;
  if v_used >= v_limit then raise exception 'Attempt limit reached' using errcode = 'P0001'; end if;
  insert into public.competition_attempts(id,participant_id,attempt_no)
    values (p_request_id,p_participant_id,v_used+1);
  return public.competition_visible_attempt(p_request_id);
end;
$$;

-- Serialize moves and require the exact observed revision. All mine placement,
-- reveal/chord rules and timing happen in PostgreSQL, not in the browser.
create function public.move_competition_attempt(p_id uuid, p_revision integer, p_action text, p_cell integer)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  a public.competition_attempts%rowtype;
  v_neighbors integer[];
  v_queue integer[] := '{}';
  v_seen integer[] := '{}';
  v_next integer;
  v_count integer;
  v_flags integer;
  v_now timestamptz;
begin
  if p_id is null or p_revision is null or p_revision < 0 or p_action is null
    or p_action not in ('reveal','flag','chord','abandon')
    or (p_action <> 'abandon' and (p_cell is null or p_cell not between 0 and 80)) then
    raise exception 'Invalid move' using errcode = '22023';
  end if;
  select * into a from public.competition_attempts where id = p_id for update;
  if not found then raise exception 'Attempt not found' using errcode = '22023'; end if;
  if a.status <> 'active' or a.revision <> p_revision then
    return public.competition_visible_attempt(p_id);
  end if;
  v_now := clock_timestamp();
  if p_action = 'abandon' then
    a.status := 'abandoned';
  elsif p_action = 'flag' then
    if p_cell = any(a.revealed) then return public.competition_visible_attempt(p_id); end if;
    if p_cell = any(a.flagged) then
      a.flagged := array_remove(a.flagged,p_cell);
    elsif cardinality(a.flagged) < 10 then
      a.flagged := array_append(a.flagged,p_cell);
    else return public.competition_visible_attempt(p_id); end if;
  elsif p_action = 'reveal' then
    if p_cell = any(a.flagged) or p_cell = any(a.revealed) then
      return public.competition_visible_attempt(p_id);
    end if;
    if a.started_at is null then
      -- Uniform selection without replacement outside the clicked 3x3 safe zone.
      select array_agg(i) into a.mines from (
        select i from generate_series(0,80) g(i)
        where i <> p_cell and not (i = any(public.competition_neighbors(p_cell)))
        order by random() limit 10
      ) candidates;
      a.started_at := v_now;
    end if;
    v_queue := array[p_cell];
  else
    if a.started_at is null or not (p_cell = any(a.revealed)) then
      return public.competition_visible_attempt(p_id);
    end if;
    v_neighbors := public.competition_neighbors(p_cell);
    select count(*) into v_count from unnest(v_neighbors) n where n = any(a.mines);
    select count(*) into v_flags from unnest(v_neighbors) n where n = any(a.flagged);
    if v_count = 0 or v_flags <> v_count then return public.competition_visible_attempt(p_id); end if;
    select coalesce(array_agg(n),'{}'::integer[]) into v_queue from unnest(v_neighbors) n
      where not (n = any(a.flagged)) and not (n = any(a.revealed));
    if cardinality(v_queue) = 0 then return public.competition_visible_attempt(p_id); end if;
  end if;
  -- Incorrect flags during a chord cause a loss before expanding any safe cells.
  if v_queue && a.mines then
    a.status := 'lost';
  else
    while cardinality(v_queue) > 0 loop
      v_next := v_queue[1];
      v_queue := coalesce(v_queue[2:cardinality(v_queue)],'{}'::integer[]);
      if v_next = any(v_seen) or v_next = any(a.revealed) or v_next = any(a.flagged) then continue; end if;
      v_seen := array_append(v_seen,v_next);
      a.revealed := array_append(a.revealed,v_next);
      v_neighbors := public.competition_neighbors(v_next);
      if not (v_neighbors && a.mines) then
        v_queue := v_queue || v_neighbors;
      end if;
    end loop;
    if cardinality(a.revealed) = 71 then a.status := 'won'; end if;
  end if;
  if a.status <> 'active' then
    a.finished_at := v_now;
    if a.status = 'won' then
      a.duration_ms := greatest(0, floor(extract(epoch from (v_now-a.started_at))*1000)::bigint);
    end if;
  end if;
  update public.competition_attempts set status=a.status, revision=a.revision+1,
    mines=a.mines, revealed=a.revealed, flagged=a.flagged, started_at=a.started_at,
    finished_at=a.finished_at, duration_ms=a.duration_ms where id=p_id;
  return public.competition_visible_attempt(p_id);
end;
$$;

revoke all on function public.competition_neighbors(integer), public.competition_visible_attempt(uuid),
  public.start_competition_attempt(uuid,uuid), public.move_competition_attempt(uuid,integer,text,integer)
  from public, anon, authenticated, service_role;
grant execute on function public.competition_neighbors(integer), public.competition_visible_attempt(uuid),
  public.start_competition_attempt(uuid,uuid), public.move_competition_attempt(uuid,integer,text,integer)
  to service_role;
