begin;

create or replace function public.memory_config() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce((
    select jsonb_build_object(
      'state', case
        when now() < closes_at then 'collecting'
        when now() >= expires_at then 'expired'
        else 'open' end,
      'mail_enabled', mail_enabled,
      'questions', questions || '{"type":"A","occupationTypes":["student","job"],"ageGapMax":99,"ageRelations":["older","same","younger"]}'::jsonb,
      'closes_at', closes_at, 'opens_at', opens_at,
      'expires_at', expires_at, 'server_time', now()
    ) from public.memory_schedule
  ), '{"state":"disabled"}'::jsonb);
$$;

select cron.unschedule(jobid) from cron.job where jobname = 'merry-post-match';
drop function memory_private.assign_pairs();

-- Once assigned, a letter stays consumed even if its peer deletes their letter
-- (which cascades to the room). No retained reference to the deleted account.
alter table memory_private.a_facts add column paired boolean not null default false;
update memory_private.a_facts f set paired = true
  where exists (select from memory_private.rooms r where f.owner_id in (r.first_id,r.second_id));
create index facts_by_place on memory_private.a_facts(place_token);

create function memory_private.pair_group(place bytea, mine bytea, peer bytea) returns void
language plpgsql set search_path = '' as $$
declare
  members uuid[];
begin
  if mine = peer then return; end if;

  -- Serialize only matching place/date/duration buckets. Under READ COMMITTED,
  -- the statement after the lock sees a concurrently sealed reciprocal letter.
  perform pg_advisory_xact_lock(hashtextextended(encode(place,'hex'),0));
  select array_agg(owner_id order by owner_id) into members
    from (
      select f.owner_id, f.self_token, f.paired
      from memory_private.a_facts f
      join public.memory_letters l using (owner_id)
      where f.place_token = place and (
           (f.self_token = mine and f.partner_token = peer)
        or (f.self_token = peer and f.partner_token = mine)
      )
      for key share of l
    ) candidates
    having count(*) = 2 and count(distinct self_token) = 2 and not bool_or(paired);
  if members is null then return; end if;

  insert into memory_private.rooms(first_id,second_id) values (members[1],members[2]);
  update memory_private.a_facts set paired = true where owner_id = any(members);
end;
$$;
revoke all on function memory_private.pair_group(bytea,bytea,bytea) from public, anon, authenticated;

create function memory_private.match_sealed_letter() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform memory_private.pair_group(new.place_token, new.self_token, new.partner_token);
  return null;
end;
$$;
revoke all on function memory_private.match_sealed_letter() from public, anon, authenticated;
create trigger match_sealed_letter after insert on memory_private.a_facts
  for each row execute function memory_private.match_sealed_letter();

-- Seal-time matching covers future registrations. Check previously collected,
-- unreleased letters once, without re-running a completed season.
select memory_private.pair_group(place_token, least(self_token,partner_token), greatest(self_token,partner_token))
  from memory_private.a_facts
  where exists (select from public.memory_schedule where matched_at is null and now() < expires_at)
  group by place_token, least(self_token,partner_token), greatest(self_token,partner_token)
  having count(*) = 2;

create or replace function memory_private.exchange(action text, expected uuid, preset text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  room memory_private.rooms;
  is_first boolean;
  unavailable constant jsonb := '{"state":"unavailable"}';
begin
  if me is null or auth.jwt() #>> '{app_metadata,provider}' is distinct from 'google' then
    raise insufficient_privilege using message = 'Google account required';
  end if;
  select * into room from memory_private.rooms
    where me in (first_id, second_id) for update;
  if not found or room.closed or not exists (
    select from public.memory_schedule where clock_timestamp() < expires_at
  ) then
    return unavailable;
  end if;

  is_first := me = room.first_id;
  if action <> 'read' and expected is distinct from room.id then
    return unavailable;
  end if;
  case action
    when 'read' then null;
    when 'reject', 'block', 'report' then
      if action = 'report' then
        if preset is null or preset not in ('wrong_match', 'unwanted', 'other') then
          raise exception 'Invalid report reason';
        end if;
        insert into memory_private.reports(room_id, by_first, reason)
          values (room.id, is_first, preset);
      end if;
      update memory_private.rooms set closed = true, messages = '[]' where id = room.id;
      if action = 'report' then return unavailable || '{"reported":true}'::jsonb; end if;
      return unavailable;
    when 'accept' then
      update memory_private.rooms set
        first_yes = first_yes or is_first,
        second_yes = second_yes or not is_first
      where id = room.id returning * into room;
    when 'send' then
      if not (room.first_yes and room.second_yes)
         or preset is null or preset not in ('hello', 'thanks', 'winter')
         or jsonb_array_length(room.messages) >= 100 then
        raise exception 'Message unavailable';
      end if;
      perform memory_private.count_action(me, 'send', 10);
      update memory_private.rooms set
        messages = messages || jsonb_build_object('first', is_first, 'code', preset)
      where id = room.id returning * into room;
    else raise exception 'Unknown action';
  end case;

  if room.first_yes and room.second_yes then
    return jsonb_build_object('room', room.id, 'state', 'connected', 'messages', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'mine', (msg->>'first')::boolean = is_first, 'code', msg->>'code'
      ) order by n), '[]'::jsonb)
      from jsonb_array_elements(room.messages) with ordinality as m(msg, n)
    ));
  end if;
  return jsonb_build_object('room', room.id, 'state',
    case when (is_first and room.first_yes) or (not is_first and room.second_yes)
      then 'waiting' else 'candidate' end);
end;
$$;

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
  -- Reuse the locked release operation for both the second seal and legacy mailboxes.
  if not (result->>'released')::boolean and (result->'letters') ?& array['A','B']
     and coalesce(command->>'action','read') in ('read','seal') then
    result := memory_private.demo_mailbox(jsonb_build_object(
      'owner', me, 'actor', command->>'actor', 'action', 'release',
      'expected', result->'letters'->(command->>'actor')->>'id',
      'other', result->'letters'->(case command->>'actor' when 'A' then 'B' else 'A' end)->>'id'
    )) || jsonb_build_object('duplicate', result->'duplicate');
  end if;
  return result;
end;
$$;

commit;
