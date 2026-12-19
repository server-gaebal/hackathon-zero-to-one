begin;

-- One order per letter. Legacy free preferences never confer a paid entitlement.
alter table memory_private.mail_preferences
  add column order_id uuid unique,
  add column order_seal timestamptz,
  add column payment_digest bytea unique,
  add constraint valid_alert_order check (
    (order_id is null and order_seal is null and payment_digest is null)
    or (order_id is not null and order_seal is not null)
  );

create function memory_private.check_mail_letter(member_id uuid, seal timestamptz) returns void
language plpgsql set search_path = '' as $$
begin
  if member_id is distinct from auth.uid() then raise insufficient_privilege; end if;
  perform from public.memory_letters where owner_id = member_id and sealed_at = seal for key share;
  if not found then raise insufficient_privilege; end if;
end;
$$;

-- A candidate may appear while the payer is at checkout. Only an already
-- initiated order can settle in that case.
create function memory_private.mail_eligible(member_id uuid, pending boolean) returns boolean
language sql set search_path = '' as $$
  select exists (
    select from public.memory_schedule s
    join auth.users u on u.id = member_id
    join auth.identities i on i.user_id = u.id and i.provider = 'google'
    join memory_private.a_facts f on f.owner_id = member_id
    left join memory_private.rooms r on member_id in (r.first_id,r.second_id)
    where s.mail_enabled and clock_timestamp() < s.expires_at
      and u.email_confirmed_at is not null and u.email <> ''
      and lower(i.identity_data->>'email') = lower(u.email)
      and ((not f.paired and r.id is null and clock_timestamp() < s.closes_at)
           or (pending and not r.closed))
  );
$$;

create function public.memory_alert_status(expected_owner uuid, expected_seal timestamptz) returns text
language plpgsql security definer set search_path = '' as $$
declare
  pref memory_private.mail_preferences;
begin
  perform memory_private.require_member(true);
  perform memory_private.check_mail_letter(expected_owner,expected_seal);
  select * into pref from memory_private.mail_preferences
    where owner_id = expected_owner and order_seal = expected_seal and payment_digest is not null;
  if found then
    return case when pref.result_sent_at is not null then 'sent'
                when pref.opted_out_at is not null then 'paused'
                else 'active' end;
  end if;
  return case when memory_private.mail_eligible(expected_owner,false) then 'available' else 'unavailable' end;
end;
$$;

create function public.memory_alert_order(expected_owner uuid, expected_seal timestamptz, language text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  member_id uuid := memory_private.require_member(true);
  result uuid;
begin
  if member_id is distinct from expected_owner then raise insufficient_privilege; end if;
  if language is null or language not in ('ko','en','ja') then raise invalid_parameter_value; end if;
  perform from public.memory_letters where owner_id = member_id and sealed_at = expected_seal for update;
  if not found or not memory_private.mail_eligible(member_id,false) then raise insufficient_privilege; end if;

  insert into memory_private.mail_preferences as p(owner_id,language,order_id,order_seal)
    values (member_id,language,gen_random_uuid(),expected_seal)
  on conflict (owner_id) do update set
    order_id = coalesce(p.order_id,excluded.order_id), order_seal = excluded.order_seal,
    language = excluded.language
    where p.payment_digest is null and (p.order_id is null or p.order_seal = excluded.order_seal)
  returning order_id into result;
  if not found then raise insufficient_privilege; end if;
  return result;
end;
$$;

create function public.memory_alert_confirmable(expected_owner uuid, order_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  member_id uuid := memory_private.require_member(true);
begin
  return member_id is not distinct from expected_owner and exists (
    select from memory_private.mail_preferences p
    join public.memory_letters l on l.owner_id = p.owner_id and l.sealed_at = p.order_seal
    where p.owner_id = member_id and p.order_id = $2
      and (p.payment_digest is not null or memory_private.mail_eligible(member_id,true))
  );
end;
$$;

create function public.memory_alert_settle(order_id uuid, payer uuid, paid_amount integer, payment_key text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  pref memory_private.mail_preferences;
  digest bytea;
begin
  if paid_amount is distinct from 990 or payment_key is null or btrim(payment_key) = ''
      or length(payment_key) > 200 then return false; end if;
  select p.* into pref from memory_private.mail_preferences p
    join public.memory_letters l on l.owner_id = p.owner_id and l.sealed_at = p.order_seal
    where p.order_id = $1 and p.owner_id = payer for key share of l for update of p;
  if not found then return false; end if;

  digest := sha256(convert_to(payment_key,'UTF8'));
  if pref.payment_digest is not null then return pref.payment_digest = digest; end if;
  if not memory_private.mail_eligible(payer,true) then return false; end if;
  update memory_private.mail_preferences set payment_digest = digest,
    opted_in_at = clock_timestamp(), opted_out_at = null, result_sent_at = null, connection_sent_at = null
    where owner_id = payer;
  return true;
exception when unique_violation then return false;
end;
$$;

create or replace function memory_private.memory_notifications(
  expected_owner uuid, expected_seal timestamptz, enabled boolean default null, language text default null
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform memory_private.check_mail_letter(expected_owner,expected_seal);
  if enabled is null then
    return exists (select from memory_private.mail_preferences where owner_id = expected_owner
      and order_seal = expected_seal and payment_digest is not null
      and opted_out_at is null and result_sent_at is null);
  elsif not enabled then
    update memory_private.mail_preferences set opted_out_at = clock_timestamp()
      where owner_id = expected_owner and opted_out_at is null;
    return false;
  end if;

  if language is null or language not in ('ko','en','ja') then raise invalid_parameter_value; end if;
  if not memory_private.mail_eligible(expected_owner,true) then raise insufficient_privilege; end if;
  update memory_private.mail_preferences set opted_out_at = null, language = $4
    where owner_id = expected_owner and order_seal = expected_seal
      and payment_digest is not null and result_sent_at is null;
  if not found then raise insufficient_privilege; end if;
  return true;
end;
$$;

create or replace function memory_private.take_mail() returns table(recipient text, language text)
language sql security definer set search_path = '' as $$
  with ready as (
    select p.owner_id,u.email from memory_private.mail_preferences p
      join public.memory_letters l on l.owner_id = p.owner_id and l.sealed_at = p.order_seal
      join memory_private.rooms r on p.owner_id in (r.first_id,r.second_id)
      join auth.users u on u.id = p.owner_id
      join auth.identities i on i.user_id = u.id and i.provider = 'google'
      cross join public.memory_schedule s
    where s.mail_enabled and clock_timestamp() < s.expires_at and not r.closed
      and p.payment_digest is not null and p.opted_out_at is null and p.result_sent_at is null
      and u.email_confirmed_at is not null and u.email <> ''
      and lower(i.identity_data->>'email') = lower(u.email)
    order by p.opted_in_at, p.owner_id
    limit 1 for update of p skip locked for share of l,r,u,i,s skip locked
  )
  update memory_private.mail_preferences p set result_sent_at = clock_timestamp()
    from ready where p.owner_id = ready.owner_id returning ready.email::text,p.language;
$$;

revoke all on function memory_private.check_mail_letter(uuid,timestamptz),
  memory_private.mail_eligible(uuid,boolean) from public, anon, authenticated, service_role;
revoke all on function public.memory_alert_status(uuid,timestamptz),
  public.memory_alert_order(uuid,timestamptz,text), public.memory_alert_confirmable(uuid,uuid),
  public.memory_alert_settle(uuid,uuid,integer,text) from public, anon, authenticated, service_role;
grant execute on function public.memory_alert_status(uuid,timestamptz),
  public.memory_alert_order(uuid,timestamptz,text), public.memory_alert_confirmable(uuid,uuid) to authenticated;
grant execute on function public.memory_alert_settle(uuid,uuid,integer,text) to service_role;

commit;
