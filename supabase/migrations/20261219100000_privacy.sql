begin;

-- The starter board had separate column grants for inserts.
drop policy "demo entries are readable" on public.demo_entries;
drop policy "demo entries can be added" on public.demo_entries;
revoke all on public.demo_entries from public, anon, authenticated;
revoke insert (title, detail) on public.demo_entries from public, anon, authenticated;

alter table memory_private.demo_mailboxes
  add column expires_at timestamptz not null default (clock_timestamp() + interval '30 days'),
  add column consent_version text;
create index demo_expires on memory_private.demo_mailboxes(expires_at);

alter function public.demo_mailbox(jsonb) set schema memory_private;
revoke all on function memory_private.demo_mailbox(jsonb) from public, anon, authenticated;
create function public.demo_mailbox(command jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  result jsonb;
begin
  if command->>'action' = 'seal' and command->>'consentVersion' is distinct from '2026-12-19' then
    raise invalid_parameter_value using message = 'Refresh the consent notice';
  end if;
  delete from memory_private.demo_mailboxes where owner_id = me and expires_at <= clock_timestamp();
  result := memory_private.demo_mailbox(command);
  if command->>'action' = 'seal' and result->>'duplicate' = 'false' then
    perform memory_private.count_action(me, 'seal', 3);
    update memory_private.demo_mailboxes set consent_version = command->>'consentVersion' where owner_id = me;
  elsif command->>'action' = 'send' and result #>> '{room,state}' = 'connected' then
    perform memory_private.count_action(me, 'send', 10);
  end if;
  return result;
end;
$$;
revoke all on function public.demo_mailbox(jsonb) from public, anon, authenticated;
grant execute on function public.demo_mailbox(jsonb) to authenticated;

-- Bind deletion to the account shown in the dialog and a still-active login.
create function public.delete_my_account(expected_owner uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null or me is distinct from expected_owner
    or auth.jwt() #>> '{app_metadata,provider}' is distinct from 'google'
    or not exists (
      select from auth.sessions where user_id = me and id = (auth.jwt()->>'session_id')::uuid
        and (not_after is null or not_after > clock_timestamp())
    ) then
    raise insufficient_privilege using message = 'Active Google session required';
  end if;
  delete from auth.users where id = me;
  if not found then raise insufficient_privilege; end if;
end;
$$;
revoke all on function public.delete_my_account(uuid) from public, anon, authenticated;
grant execute on function public.delete_my_account(uuid) to authenticated;

create extension if not exists pg_cron;
create function memory_private.clean_mailboxes() returns void
language plpgsql set search_path = '' as $$
begin
  delete from memory_private.demo_mailboxes where expires_at <= clock_timestamp();
  perform memory_private.purge_expired();
  delete from cron.job_run_details where end_time < now() - interval '7 days'
    and jobid in (select jobid from cron.job where jobname in ('merry-post-expiry','merry-post-match'));
end;
$$;
revoke all on function memory_private.clean_mailboxes() from public, anon, authenticated;

select cron.schedule('merry-post-expiry','7 * * * *','select memory_private.clean_mailboxes()');
select cron.schedule('merry-post-match','* * * * *',
  'select memory_private.assign_pairs() where exists (select from public.memory_schedule where matched_at is null and closes_at <= now() and expires_at > now())');
commit;
