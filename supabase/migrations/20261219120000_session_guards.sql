begin;

-- A signed access token can outlive a revoked session. Only the session owner
-- can use its claims. Refreshing a token does not advance the session start.
create function memory_private.active_member(recent boolean default false) returns uuid
language sql stable security definer set search_path = '' as $$
  select s.user_id from auth.sessions s
  where s.id = nullif(auth.jwt()->>'session_id','')::uuid
    and s.user_id = auth.uid()
    and auth.jwt() #>> '{app_metadata,provider}' = 'google'
    and (s.not_after is null or s.not_after > statement_timestamp())
    and (not recent or s.created_at between statement_timestamp() - interval '5 minutes' and statement_timestamp());
$$;
revoke all on function memory_private.active_member(boolean) from public, anon, authenticated;
grant execute on function memory_private.active_member(boolean) to authenticated;

alter policy read_own on public.memory_letters using (
  owner_id = (select memory_private.active_member()) and exists (
    select from public.memory_schedule where clock_timestamp() < expires_at
  )
);
alter policy withdraw on public.memory_letters using (
  owner_id = (select memory_private.active_member())
);

alter table memory_private.action_limits
  drop constraint action_limits_action_check,
  add constraint action_limits_action_check check (action in ('seal','send','read'));

-- Reuse the existing short-lived per-account counters. A read limit must not
-- prevent blocking, reporting, cancelling reminders or withdrawing a letter.
create function memory_private.require_member(count_read boolean default false) returns uuid
language plpgsql set search_path = '' as $$
declare
  me uuid := memory_private.active_member();
begin
  if me is null then raise insufficient_privilege using message = 'Active Google session required'; end if;
  if count_read then perform memory_private.count_action(me, 'read', 120); end if;
  return me;
end;
$$;
revoke all on function memory_private.require_member(boolean) from public, anon, authenticated;

-- Only the guarded entry points may invoke the private handlers.
revoke all on function memory_private.seal_a(jsonb, boolean, boolean, boolean) from public, anon, authenticated;
revoke all on function memory_private.exchange(text, uuid, text) from public, anon, authenticated;
create or replace function public.seal_memory(answers jsonb, adult boolean, processing boolean, reconnect boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform memory_private.require_member();
  perform memory_private.seal_a(answers, adult, processing, reconnect);
end;
$$;

create or replace function public.memory_room(action text default 'read', expected uuid default null, preset text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform memory_private.require_member(action = 'read');
  return memory_private.exchange(action, expected, preset);
end;
$$;

alter function public.memory_notifications(uuid,timestamptz,boolean,text) set schema memory_private;
revoke all on function memory_private.memory_notifications(uuid,timestamptz,boolean,text) from public, anon, authenticated;
create function public.memory_notifications(
  expected_owner uuid, expected_seal timestamptz, enabled boolean default null, language text default null
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform memory_private.require_member(enabled is null);
  return memory_private.memory_notifications(expected_owner, expected_seal, enabled, language);
end;
$$;
revoke all on function public.memory_notifications(uuid,timestamptz,boolean,text) from public, anon, authenticated;
grant execute on function public.memory_notifications(uuid,timestamptz,boolean,text) to authenticated;

create or replace function public.demo_mailbox(command jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := memory_private.require_member(coalesce(command->>'action','read') = 'read');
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

create or replace function public.delete_my_account(expected_owner uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := memory_private.active_member(true);
begin
  if me is null or me is distinct from expected_owner then
    raise insufficient_privilege using message = 'Recent Google sign-in required';
  end if;
  delete from auth.users where id = me;
  if not found then raise insufficient_privilege; end if;
end;
$$;

commit;
