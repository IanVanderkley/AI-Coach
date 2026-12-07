-- Preserve existing INSERT privilege and RLS. Only the trusted server role may read contacts.
grant select on table public.competition_participant_contacts to service_role;
