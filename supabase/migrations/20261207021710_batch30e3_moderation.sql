-- Keep RLS and existing browser-role restrictions. Cascading foreign keys
-- remove competition history and contacts in the same transaction.
grant delete on public.competition_participants, public.competition_participant_contacts to service_role;

create function public.remove_emergex_participant(p_id uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  -- Serialize with registration and both kinds of attempt reservation.
  perform 1 from public.competition_events where id = 'emergex-2026' for update;
  if not found or p_id is null then return false; end if;
  delete from public.competition_participants
    where id = p_id and event_id = 'emergex-2026';
  return found;
end;
$$;

create function public.clear_emergex_contacts()
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  v_open boolean;
  v_deleted integer;
begin
  -- Registration and new attempts cannot race this cleanup.
  select is_open into v_open from public.competition_events
    where id = 'emergex-2026' for update;
  if v_open is distinct from false or exists (
    select 1 from public.competition_local_attempts a
    join public.competition_participants p on p.id = a.participant_id
    where p.event_id = 'emergex-2026' and a.status = 'active'
  ) or exists (
    select 1 from public.competition_attempts a
    join public.competition_participants p on p.id = a.participant_id
    where p.event_id = 'emergex-2026' and a.status = 'active'
  ) then
    raise exception 'Event must be closed with no active attempts' using errcode = 'P0001';
  end if;
  delete from public.competition_participant_contacts c
    using public.competition_participants p
    where c.participant_id = p.id and p.event_id = 'emergex-2026';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.remove_emergex_participant(uuid), public.clear_emergex_contacts()
  from public, anon, authenticated, service_role;
grant execute on function public.remove_emergex_participant(uuid), public.clear_emergex_contacts()
  to service_role;
