-- Competition data is independent of player accounts and Ranked/Practice history.
create table public.competition_events (
  id text primary key,
  title text not null,
  is_open boolean not null default false,
  attempt_limit integer not null default 3 check (attempt_limit = 3),
  created_at timestamptz not null default now()
);

create table public.competition_participants (
  id uuid primary key,
  event_id text not null references public.competition_events(id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 40),
  last_initial text not null check (char_length(last_initial) = 1),
  leaderboard_consent_at timestamptz not null default now(),
  registered_at timestamptz not null default now()
);
create index competition_participants_event_registered_idx
  on public.competition_participants(event_id, registered_at desc);

-- Separate contact records so leaderboard queries never need to select an email.
create table public.competition_participant_contacts (
  participant_id uuid primary key references public.competition_participants(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 254)
);

alter table public.competition_events enable row level security;
alter table public.competition_participants enable row level security;
alter table public.competition_participant_contacts enable row level security;
revoke all on table public.competition_events, public.competition_participants,
  public.competition_participant_contacts from public, anon, authenticated, service_role;
grant select, update on public.competition_events to service_role;
grant select, insert on public.competition_participants to service_role;
grant insert on public.competition_participant_contacts to service_role;

insert into public.competition_events (id, title) values ('emergex-2026', 'EmergEx 2026');

-- Invoker rights: callable only by the server's service role, after fresh admin authorization.
-- Locking the event row serializes registration with opening/closing the event.
create function public.register_competition_participant(
  p_id uuid, p_first_name text, p_last_initial text, p_email text, p_consent boolean
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_open boolean;
begin
  if p_consent is distinct from true or p_id is null
    or p_first_name is null or char_length(p_first_name) not between 1 and 40
    or p_first_name <> btrim(p_first_name)
    or p_last_initial is null or char_length(p_last_initial) <> 1
    or (p_email is not null and (char_length(p_email) not between 3 and 254
        or p_email <> btrim(p_email))) then
    raise exception 'Invalid registration' using errcode = '22023';
  end if;

  select is_open into v_open from public.competition_events
    where id = 'emergex-2026' for update;
  if v_open is distinct from true then
    raise exception 'Registration closed' using errcode = 'P0001';
  end if;

  -- A repeated submission of the same form does not create another participant.
  insert into public.competition_participants(id, event_id, first_name, last_initial)
    values (p_id, 'emergex-2026', p_first_name, p_last_initial)
    on conflict (id) do nothing;
  if found and p_email is not null then
    insert into public.competition_participant_contacts(participant_id, email)
      values (p_id, p_email);
  end if;
  return p_id;
end;
$$;
revoke all on function public.register_competition_participant(uuid, text, text, text, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.register_competition_participant(uuid, text, text, text, boolean)
  to service_role;
