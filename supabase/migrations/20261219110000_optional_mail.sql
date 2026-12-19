begin;

alter table public.memory_schedule add column mail_enabled boolean not null default false;

create or replace function public.memory_config() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce((
    select jsonb_build_object(
      'state', case
        when now() < closes_at then 'collecting'
        when now() >= expires_at then 'expired'
        when now() < opens_at or matched_at is null then 'sealed'
        else 'open' end,
      'mail_enabled', mail_enabled,
      'questions', questions || '{"type":"A","occupationTypes":["student","job"],"ageRelations":["older","same","younger"]}'::jsonb,
      'closes_at', closes_at, 'opens_at', opens_at,
      'expires_at', expires_at, 'server_time', now()
    ) from public.memory_schedule
  ), '{"state":"disabled"}'::jsonb);
$$;

create table memory_private.mail_preferences (
  owner_id uuid primary key references public.memory_letters(owner_id) on delete cascade,
  language text not null check (language in ('ko','en','ja')),
  opted_in_at timestamptz not null default clock_timestamp(),
  opted_out_at timestamptz,
  result_sent_at timestamptz,
  connection_sent_at timestamptz
);
alter table memory_private.mail_preferences enable row level security;
revoke all on memory_private.mail_preferences from public, anon, authenticated;

create function public.memory_notifications(
  expected_owner uuid, expected_seal timestamptz, enabled boolean default null, language text default null
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null or me is distinct from expected_owner
     or auth.jwt() #>> '{app_metadata,provider}' is distinct from 'google' then
    raise insufficient_privilege;
  end if;
  perform from public.memory_letters where owner_id = me and sealed_at = expected_seal for key share;
  if not found then raise insufficient_privilege; end if;

  if enabled is null then
    return exists (select from memory_private.mail_preferences where owner_id = me and opted_out_at is null);
  elsif not enabled then
    update memory_private.mail_preferences set opted_out_at = clock_timestamp()
      where owner_id = me and opted_out_at is null;
    return false;
  end if;

  perform from public.memory_schedule where mail_enabled and clock_timestamp() < opens_at for share;
  if not found then raise insufficient_privilege using message = 'Notifications closed'; end if;
  if language is null or language not in ('ko','en','ja') then raise invalid_parameter_value; end if;
  insert into memory_private.mail_preferences as p(owner_id, language) values (me, language)
    on conflict (owner_id) do update set
      language = excluded.language,
      opted_in_at = case when p.opted_out_at is null then p.opted_in_at else excluded.opted_in_at end,
      opted_out_at = null;
  return true;
end;
$$;
revoke all on function public.memory_notifications(uuid,timestamptz,boolean,text) from public, anon, authenticated;
grant execute on function public.memory_notifications(uuid,timestamptz,boolean,text) to authenticated;

-- The worker sends a single generic reminder and commits only after SMTP accepts it.
create function memory_private.take_mail() returns table(recipient text, language text)
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  email_address text;
  room memory_private.rooms;
begin
  select p.owner_id, u.email into target, email_address
    from memory_private.mail_preferences p
    join public.memory_letters l using (owner_id)
    join auth.users u on u.id = p.owner_id
    cross join public.memory_schedule s
    left join memory_private.rooms r on p.owner_id in (r.first_id, r.second_id)
    where s.mail_enabled and s.matched_at is not null and s.opens_at <= clock_timestamp()
      and clock_timestamp() < s.expires_at and p.opted_in_at < s.opens_at and p.opted_out_at is null
      and u.email_confirmed_at is not null and u.email <> ''
      and exists (select from auth.identities i where i.user_id = u.id and i.provider = 'google'
        and lower(i.identity_data->>'email') = lower(u.email))
      and r.closed is not true
      and (p.result_sent_at is null or (p.connection_sent_at is null and r.first_yes and r.second_yes))
    order by p.opted_in_at, p.owner_id
    limit 1 for update of p skip locked for share of l,s,u skip locked;
  if not found then return; end if;

  select * into room from memory_private.rooms where target in (first_id, second_id) for share;
  if room.closed then return; end if;
  -- If both events are due, this one message covers both.
  return query update memory_private.mail_preferences as p set
    result_sent_at = coalesce(p.result_sent_at, clock_timestamp()),
    connection_sent_at = case when room.first_yes and room.second_yes then clock_timestamp() else p.connection_sent_at end
    where p.owner_id = target and p.opted_out_at is null
      and (p.result_sent_at is null or (p.connection_sent_at is null and room.first_yes and room.second_yes))
    returning email_address, p.language;
end;
$$;
revoke all on function memory_private.take_mail() from public, anon, authenticated, service_role;

commit;
