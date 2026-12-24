begin;

-- Xauna shares the Supabase project (and auth.users) with x-mas. Everything
-- below lives in its own schema so neither service can change the other's data.
create extension if not exists pgcrypto with schema extensions;
create schema xauna_private;
revoke all on schema xauna_private from public, anon, authenticated, service_role;

-- Closed until an operator opens it. See supabase/README.md.
create table xauna_private.settings (
  singleton boolean primary key default true check (singleton),
  registration_open boolean not null default false,
  -- Sales only. Alerts already paid for are still delivered while this is false.
  alerts_open boolean not null default false,
  alert_price integer not null default 990 check (alert_price between 100 and 100000)
);
insert into xauna_private.settings default values;

create table xauna_private.match_key (
  singleton boolean primary key default true check (singleton),
  secret bytea not null default extensions.gen_random_bytes(32)
);
insert into xauna_private.match_key default values;

-- One registered feeling per account. Answers are kept only as keyed hashes.
-- bucket: everything both people must write identically.
-- self_token / peer_token: what they must write in reverse. NULL = left blank.
create table xauna_private.marks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  kind text not null check (kind in ('reunion','crush')),
  bucket bytea not null,
  self_token bytea,
  peer_token bytea,
  days smallint not null check (days in (30,90)),
  paused boolean not null default false,
  paired boolean not null default false,
  consent_version text not null,
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null,
  check (kind = 'crush' or (self_token is not null and peer_token is not null))
);
create index marks_bucket on xauna_private.marks(bucket);
create index marks_expiry on xauna_private.marks(expires_at);

-- Lets a returning visitor see that the period ended after the answers are gone.
create table xauna_private.ended (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  ended_at timestamptz not null
);

create table xauna_private.rooms (
  id uuid primary key default gen_random_uuid(),
  first_id uuid not null unique references xauna_private.marks(id) on delete cascade,
  second_id uuid not null unique references xauna_private.marks(id) on delete cascade,
  first_yes boolean not null default false,
  second_yes boolean not null default false,
  first_seen bigint not null default 0,
  second_seen bigint not null default 0,
  closed boolean not null default false,
  created_at timestamptz not null default clock_timestamp(),
  check (first_id <> second_id)
);

create table xauna_private.messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references xauna_private.rooms(id) on delete cascade,
  from_first boolean not null,
  body text not null,
  created_at timestamptz not null default clock_timestamp()
);
create index messages_room on xauna_private.messages(room_id, id);

-- Blocks and reports outlive the room: two blocked accounts are never matched again.
-- They end with either account, so deleting the account and joining again escapes them.
create table xauna_private.blocks (
  owner_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  primary key (owner_id, blocked_id)
);
create index blocks_blocked on xauna_private.blocks(blocked_id);
create table xauna_private.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  reported_id uuid references auth.users(id) on delete set null,
  reason text not null check (reason in ('wrong_match','unwanted','other')),
  created_at timestamptz not null default clock_timestamp()
);

-- Orders stay after a mark is deleted so a payment can always be traced.
create table xauna_private.orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  mark_id uuid not null,
  amount integer not null,
  payment_digest bytea unique,
  created_at timestamptz not null default clock_timestamp(),
  paid_at timestamptz,
  check ((payment_digest is null) = (paid_at is null))
);
create index orders_mark on xauna_private.orders(mark_id);
create table xauna_private.alerts (
  mark_id uuid primary key references xauna_private.marks(id) on delete cascade,
  order_id uuid not null unique references xauna_private.orders(id),
  muted_at timestamptz,
  sent_at timestamptz
);

create table xauna_private.action_limits (
  owner_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  started_at timestamptz not null,
  used integer not null,
  primary key (owner_id, action)
);

do $$
declare item text;
begin
  foreach item in array array['settings','match_key','marks','ended','rooms','messages',
    'blocks','reports','orders','alerts','action_limits'] loop
    execute format('alter table xauna_private.%I enable row level security', item);
    execute format('revoke all on xauna_private.%I from public, anon, authenticated, service_role', item);
  end loop;
end $$;

-- Session and rate limits ------------------------------------------------------

-- A signed access token can outlive a revoked session, so check the session row.
create function xauna_private.active_member() returns uuid
language sql stable security definer set search_path = '' as $$
  select s.user_id from auth.sessions s
  where s.id = nullif(auth.jwt()->>'session_id','')::uuid
    and s.user_id = auth.uid()
    and auth.jwt() #>> '{app_metadata,provider}' = 'google'
    and (s.not_after is null or s.not_after > statement_timestamp());
$$;

create function xauna_private.count_action(actor uuid, operation text, max_uses integer, period interval)
returns void language plpgsql set search_path = '' as $$
declare
  cutoff timestamptz := clock_timestamp() - period;
begin
  insert into xauna_private.action_limits as counters(owner_id, action, started_at, used)
    values (actor, operation, clock_timestamp(), 1)
  on conflict (owner_id, action) do update set
    started_at = case when counters.started_at <= cutoff then excluded.started_at else counters.started_at end,
    used = case when counters.started_at <= cutoff then 1 else counters.used + 1 end
  where counters.started_at <= cutoff or counters.used < max_uses;
  if not found then raise exception 'Rate limit exceeded' using errcode = 'XA429'; end if;
end;
$$;

-- A read limit must never stop someone from blocking, reporting or deleting.
-- Deleting an account locks its auth.users row before its marks and rooms. Changes
-- take the same row first, so the two can never wait for each other.
create function xauna_private.require_member(count_read boolean default false) returns uuid
language plpgsql set search_path = '' as $$
declare
  me uuid := xauna_private.active_member();
begin
  if me is null then raise insufficient_privilege using message = 'Active Google session required'; end if;
  if count_read then
    perform xauna_private.count_action(me, 'read', 120, interval '1 minute');
  else
    perform from auth.users where id = me for key share;
    if not found then raise insufficient_privilege using message = 'Active Google session required'; end if;
  end if;
  return me;
end;
$$;

-- Input ------------------------------------------------------------------------

-- Spacing, width and case never matter when two people write the same name.
create function xauna_private.clean(value jsonb, limit_chars integer) returns text
language plpgsql immutable set search_path = '' as $$
declare
  cleaned text := lower(regexp_replace(normalize(value #>> '{}', NFKC), '[[:space:]]+', '', 'g'));
begin
  if jsonb_typeof(value) is distinct from 'string' or length(cleaned) not between 1 and limit_chars
     or cleaned ~ '[[:cntrl:]]' then
    raise exception 'Invalid text field' using errcode = '22023';
  end if;
  return cleaned;
end;
$$;

-- NULL and '' mean the optional date was left blank.
create function xauna_private.read_date(value jsonb) returns date
language plpgsql stable set search_path = '' as $$
declare
  raw text := value #>> '{}';
  result date;
begin
  if raw is null or raw = '' then return null; end if;
  if jsonb_typeof(value) <> 'string' or raw !~ '^(19|20)[0-9]{2}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'Invalid date' using errcode = '22023';
  end if;
  begin
    result := raw::date;
  exception when others then
    raise exception 'Invalid date' using errcode = '22023';
  end;
  if result > (now() at time zone 'Asia/Seoul')::date then
    raise exception 'Future date' using errcode = '22023';
  end if;
  return result;
end;
$$;

create function xauna_private.token(parts text[]) returns bytea
language sql stable set search_path = '' as $$
  select extensions.hmac(convert_to(to_jsonb(parts)::text, 'UTF8'), secret, 'sha256')
    from xauna_private.match_key;
$$;

-- Matching ---------------------------------------------------------------------

-- Two marks in the same bucket fit when every value both sides wrote is mirrored.
-- both_dates: both people wrote both values, so the pair identifies itself.
-- No SET and no subquery here: PostgreSQL then inlines it, and it runs for every
-- mark in a popular place.
create function xauna_private.mirrors(a xauna_private.marks, b xauna_private.marks, both_dates boolean) returns boolean
language sql immutable as $$
  select a.id <> b.id and a.bucket = b.bucket
    and case when both_dates then coalesce(a.self_token = b.peer_token and a.peer_token = b.self_token, false)
        else coalesce(a.self_token = b.peer_token, true) and coalesce(a.peer_token = b.self_token, true) end;
$$;

create function xauna_private.is_blocked(a uuid, b uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select from xauna_private.blocks x
    where (x.owner_id = a and x.blocked_id = b) or (x.owner_id = b and x.blocked_id = a));
$$;

-- The one mark that fits, or NULL when nobody or more than one does. Already paired
-- marks still count as possible people: arrival order must not decide who it was.
create function xauna_private.only_fit(me xauna_private.marks, both_dates boolean) returns uuid
language sql stable set search_path = '' as $$
  select case when count(*) = 1 then (array_agg(x.id))[1] end from (
    select m.id from xauna_private.marks m
    where m.bucket = me.bucket and not m.paused and m.expires_at > clock_timestamp()
      and xauna_private.mirrors(me, m, both_dates) and not xauna_private.is_blocked(me.owner_id, m.owner_id)
    -- A second one settles the question, so there is no need to look further.
    limit 2) x;
$$;

-- Pair only when each side has exactly one possible person. With two or more
-- nobody can tell who was meant, so nothing is shown.
create function xauna_private.find_peer(me xauna_private.marks) returns uuid
language plpgsql stable set search_path = '' as $$
declare
  peer xauna_private.marks;
  both_dates boolean;
begin
  foreach both_dates in array array[true, false] loop
    select * into peer from xauna_private.marks where id = xauna_private.only_fit(me, both_dates);
    if found and not peer.paired and xauna_private.only_fit(peer, both_dates) = me.id then return peer.id; end if;
  end loop;
  return null;
end;
$$;

-- Serialize everything that can change who is comparable inside one bucket.
-- Always taken before any row lock on marks.
create function xauna_private.lock_bucket(bucket bytea) returns void
language sql set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended('xauna:' || encode(bucket,'hex'), 0));
$$;

create function xauna_private.try_match(target uuid) returns void
language plpgsql set search_path = '' as $$
declare
  me xauna_private.marks;
  peer uuid;
begin
  select * into me from xauna_private.marks where id = target;
  if not found then return; end if;
  perform xauna_private.lock_bucket(me.bucket);
  select * into me from xauna_private.marks
    where id = target and not paused and not paired and expires_at > clock_timestamp() for update;
  if not found then return; end if;
  peer := xauna_private.find_peer(me);
  if peer is null then return; end if;

  perform from xauna_private.marks where id = peer for update;
  if not found then return; end if;
  insert into xauna_private.rooms(first_id, second_id) values (least(me.id,peer), greatest(me.id,peer));
  update xauna_private.marks set paired = true where id in (me.id, peer);
end;
$$;

-- When one of several possible people deletes, pauses or expires, the two who are
-- left may now fit only each other. Runs every hour. Pairs are found without a lock,
-- then checked again by try_match. The limit bounds the locks one run can hold.
create function xauna_private.rematch() returns void
language plpgsql set search_path = '' as $$
declare
  target uuid;
begin
  for target in
    select m.id from xauna_private.marks m
    where not m.paused and not m.paired and m.expires_at > clock_timestamp()
      and xauna_private.find_peer(m) is not null
    order by m.created_at limit 1000
  loop
    perform xauna_private.try_match(target);
  end loop;
end;
$$;

-- A connection ends for both when either period ends, even before the hourly cleanup.
create function xauna_private.is_connected(mark uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select from xauna_private.rooms r
    join xauna_private.marks a on a.id = r.first_id
    join xauna_private.marks b on b.id = r.second_id
    where mark in (r.first_id, r.second_id) and not r.closed
      and least(a.expires_at, b.expires_at) > clock_timestamp());
$$;

-- none · comparing · paused · matched · ended · expired
create function xauna_private.mark_view(me uuid) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(
    (select jsonb_build_object(
      'state', case
        when m.expires_at <= clock_timestamp() then 'expired'
        when m.paired then case when xauna_private.is_connected(m.id) then 'matched' else 'ended' end
        when m.paused then 'paused'
        else 'comparing' end,
      'id', m.id, 'kind', m.kind, 'days', m.days,
      'created_at', m.created_at, 'expires_at', m.expires_at, 'server_time', now())
    from xauna_private.marks m where m.owner_id = me),
    (select '{"state":"expired"}'::jsonb from xauna_private.ended e where e.owner_id = me),
    '{"state":"none"}'::jsonb);
$$;

-- Public API -------------------------------------------------------------------

create function public.xauna_config() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'registration_open', registration_open, 'alerts_open', alerts_open, 'alert_price', alert_price,
    'days', '[30,90]'::jsonb,
    'place_types', '["school","work","cafe","club","academy","other"]'::jsonb,
    'consent_version', '2026-12-23', 'server_time', now())
  from xauna_private.settings;
$$;

create function public.xauna_register(
  mark jsonb, days integer, adult boolean, consent boolean, consent_version text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := xauna_private.require_member();
  kind text := mark->>'kind';
  self_name text;
  peer_name text;
  since date;
  self_birth date;
  peer_birth date;
  bucket bytea;
  self_token bytea;
  peer_token bytea;
  created uuid;
begin
  perform from xauna_private.settings where registration_open;
  if not found then raise exception 'Registration closed' using errcode = '42501'; end if;
  if (adult and consent) is not true or consent_version is distinct from '2026-12-23' then
    raise exception 'Consent required' using errcode = '22023';
  end if;
  if days is null or days not in (30,90) then
    raise exception 'Invalid period' using errcode = '22023';
  end if;
  if jsonb_typeof(mark) is distinct from 'object' or octet_length(mark::text) > 2048 then
    raise exception 'Invalid mark' using errcode = '22023';
  end if;

  if kind = 'reunion' then
    if mark - array['kind','self','peer','place','since'] <> '{}'::jsonb then
      raise exception 'Unknown field' using errcode = '22023';
    end if;
    self_name := xauna_private.clean(mark->'self', 20);
    peer_name := xauna_private.clean(mark->'peer', 20);
    since := xauna_private.read_date(mark->'since');
    if since is null then raise exception 'Invalid date' using errcode = '22023'; end if;
    -- The same nickname twice cannot tell the two people apart.
    if self_name = peer_name then raise exception 'Same nickname' using errcode = '22023'; end if;
    bucket := xauna_private.token(array['reunion', xauna_private.clean(mark->'place', 60), since::text,
      least(self_name, peer_name), greatest(self_name, peer_name)]);
    self_token := xauna_private.token(array['name', encode(bucket,'hex'), self_name]);
    peer_token := xauna_private.token(array['name', encode(bucket,'hex'), peer_name]);
  elsif kind = 'crush' then
    if mark - array['kind','placeType','place','selfBirth','peerBirth'] <> '{}'::jsonb then
      raise exception 'Unknown field' using errcode = '22023';
    end if;
    if (mark->>'placeType' in ('school','work','cafe','club','academy','other')) is not true then
      raise exception 'Invalid place type' using errcode = '22023';
    end if;
    self_birth := xauna_private.read_date(mark->'selfBirth');
    peer_birth := xauna_private.read_date(mark->'peerBirth');
    bucket := xauna_private.token(array['crush', mark->>'placeType', xauna_private.clean(mark->'place', 60)]);
    if self_birth is not null then
      self_token := xauna_private.token(array['birth', encode(bucket,'hex'), self_birth::text]);
    end if;
    if peer_birth is not null then
      peer_token := xauna_private.token(array['birth', encode(bucket,'hex'), peer_birth::text]);
    end if;
  else
    raise exception 'Invalid kind' using errcode = '22023';
  end if;

  -- Registering again and again is how someone would probe who likes them.
  perform xauna_private.count_action(me, 'register', 5, interval '1 day');
  delete from xauna_private.marks m where m.owner_id = me and m.expires_at <= clock_timestamp();
  delete from xauna_private.ended e where e.owner_id = me;
  insert into xauna_private.marks as m(owner_id, kind, bucket, self_token, peer_token, days, consent_version, expires_at)
    values (me, kind, bucket, self_token, peer_token, days, consent_version,
      clock_timestamp() + make_interval(days => days))
    returning m.id into created;
  perform xauna_private.try_match(created);
  return xauna_private.mark_view(me);
end;
$$;

-- expected: the mark the screen was showing, so a stale tab cannot act on a newer one.
create function public.xauna_mark(action text default 'read', expected uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := xauna_private.require_member(action = 'read');
  target xauna_private.marks;
begin
  if action = 'read' then return xauna_private.mark_view(me); end if;
  if action is null or action not in ('pause','resume','delete') then
    raise exception 'Unknown action' using errcode = '22023';
  end if;

  select * into target from xauna_private.marks where owner_id = me;
  if not found then
    if action = 'delete' and expected is null then delete from xauna_private.ended where owner_id = me; end if;
    return xauna_private.mark_view(me);
  end if;
  if expected is distinct from target.id then
    raise exception 'Mark changed' using errcode = '40001';
  end if;
  perform xauna_private.lock_bucket(target.bucket);

  if action = 'delete' then
    delete from xauna_private.marks where id = target.id;
  elsif action = 'pause' then
    update xauna_private.marks set paused = true
      where id = target.id and not paired and expires_at > clock_timestamp();
  else
    -- Each resume compares again, so it could be used to probe like registering.
    perform xauna_private.count_action(me, 'resume', 20, interval '1 hour');
    update xauna_private.marks set paused = false
      where id = target.id and paused and not paired and expires_at > clock_timestamp();
    if found then perform xauna_private.try_match(target.id); end if;
  end if;
  return xauna_private.mark_view(me);
end;
$$;

-- unavailable never says why: rejected, blocked, deleted and expired look the same.
create function public.xauna_room(action text default 'read', expected uuid default null, content text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := xauna_private.require_member(action in ('read','seen'));
  room xauna_private.rooms;
  mine xauna_private.marks;
  other xauna_private.marks;
  is_first boolean;
  my_seen bigint;
  unavailable constant jsonb := '{"state":"unavailable"}';
begin
  if action is null or action not in ('read','seen','accept','cancel','send','reject','leave','block','report') then
    raise exception 'Unknown action' using errcode = '22023';
  end if;
  select * into mine from xauna_private.marks where owner_id = me;
  if not found then return unavailable; end if;
  if action in ('block','report') then
    -- These rows refer to the other account too. Lock it before the room, for the
    -- same reason as in require_member.
    perform from auth.users u
      where u.id in (select m.owner_id from xauna_private.rooms r
        join xauna_private.marks m on m.id in (r.first_id, r.second_id)
        where mine.id in (r.first_id, r.second_id))
      for key share;
  end if;
  select * into room from xauna_private.rooms where mine.id in (first_id, second_id) for update;
  if not found or room.closed then return unavailable; end if;
  is_first := room.first_id = mine.id;
  select * into other from xauna_private.marks
    where id = case when is_first then room.second_id else room.first_id end;
  if not found or least(mine.expires_at, other.expires_at) <= clock_timestamp() then return unavailable; end if;
  if action <> 'read' and expected is distinct from room.id then return unavailable; end if;

  if action = 'accept' then
    update xauna_private.rooms set first_yes = first_yes or is_first, second_yes = second_yes or not is_first
      where id = room.id returning * into room;
  elsif action = 'cancel' and not (room.first_yes and room.second_yes) then
    update xauna_private.rooms set first_yes = first_yes and not is_first, second_yes = second_yes and is_first
      where id = room.id returning * into room;
  elsif action = 'send' then
    if not (room.first_yes and room.second_yes) then
      raise exception 'Chat not open' using errcode = '42501';
    end if;
    if content is null or char_length(content) > 300 or content !~ '[^[:space:]]'
       or translate(content, chr(10), '') ~ '[[:cntrl:]]' then
      raise exception 'Invalid message' using errcode = '22023';
    end if;
    perform xauna_private.count_action(me, 'send', 20, interval '1 minute');
    insert into xauna_private.messages(room_id, from_first, body) values (room.id, is_first, btrim(content));
  elsif action in ('reject','leave','block','report') then
    if action = 'report' then
      if content is null or content not in ('wrong_match','unwanted','other') then
        raise exception 'Invalid report reason' using errcode = '22023';
      end if;
      insert into xauna_private.reports(reporter_id, reported_id, reason) values (me, other.owner_id, content);
    end if;
    if action in ('block','report') then
      insert into xauna_private.blocks(owner_id, blocked_id) values (me, other.owner_id) on conflict do nothing;
    end if;
    update xauna_private.rooms set closed = true where id = room.id;
    delete from xauna_private.messages where room_id = room.id;
    return unavailable;
  end if;

  if not (room.first_yes and room.second_yes) then
    return jsonb_build_object('room', room.id, 'kind', mine.kind, 'state',
      case when (is_first and room.first_yes) or (not is_first and room.second_yes) then 'waiting' else 'candidate' end);
  end if;
  if action = 'seen' then
    select coalesce(max(id), 0) into my_seen from xauna_private.messages where room_id = room.id;
    update xauna_private.rooms set
      first_seen = case when is_first then my_seen else first_seen end,
      second_seen = case when is_first then second_seen else my_seen end
      where id = room.id returning * into room;
  end if;
  my_seen := case when is_first then room.first_seen else room.second_seen end;
  return jsonb_build_object('room', room.id, 'kind', mine.kind, 'state', 'connected',
    -- No end time: it would tell when the other person registered.
    'unread', (select count(*) from xauna_private.messages m
      where m.room_id = room.id and m.from_first <> is_first and m.id > my_seen),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', t.id, 'mine', t.from_first = is_first, 'body', t.body, 'at', t.created_at) order by t.id), '[]'::jsonb)
      from (select * from xauna_private.messages m where m.room_id = room.id order by m.id desc limit 200) t));
end;
$$;

-- Paid email alert -------------------------------------------------------------

-- NULL unless Google confirmed the address, so mail reaches only the account's owner.
create function xauna_private.mail_address(owner uuid) returns text
language sql stable set search_path = '' as $$
  select u.email from auth.users u
  where u.id = owner and u.email_confirmed_at is not null and u.email <> ''
    and exists (select from auth.identities i where i.user_id = u.id and i.provider = 'google'
      and lower(i.identity_data->>'email') = lower(u.email));
$$;

-- pending: checkout already started, so a match found meanwhile must not void it.
create function xauna_private.alert_eligible(mark xauna_private.marks, pending boolean) returns boolean
language sql stable set search_path = '' as $$
  select mark.expires_at > clock_timestamp()
    and exists (select from xauna_private.settings where alerts_open)
    and xauna_private.mail_address(mark.owner_id) is not null
    and (not mark.paired or (pending and xauna_private.is_connected(mark.id)));
$$;

create function xauna_private.own_mark(me uuid, expected uuid) returns xauna_private.marks
language plpgsql set search_path = '' as $$
declare
  target xauna_private.marks;
begin
  select * into target from xauna_private.marks where id = expected and owner_id = me for update;
  if not found then raise exception 'Mark changed' using errcode = '40001'; end if;
  return target;
end;
$$;

create function xauna_private.alert_view(mark xauna_private.marks) returns text
language sql stable set search_path = '' as $$
  select coalesce(
    (select case when a.sent_at is not null then 'sent' when a.muted_at is not null then 'muted' else 'active' end
      from xauna_private.alerts a where a.mark_id = mark.id),
    case when xauna_private.alert_eligible(mark, false) then 'available' else 'unavailable' end);
$$;

-- muted: null reads the state, true/false stops or resumes an already paid alert.
create function public.xauna_alert(expected uuid, muted boolean default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := xauna_private.require_member(muted is null);
  target xauna_private.marks := xauna_private.own_mark(me, expected);
begin
  if muted is not null then
    update xauna_private.alerts set muted_at = case when muted then clock_timestamp() end
      where mark_id = target.id and sent_at is null;
  end if;
  return xauna_private.alert_view(target);
end;
$$;

-- Every checkout gets its own order. Toss accepts an order number only once, so a
-- reused one could not be paid again after an automatic cancel.
create function public.xauna_alert_order(expected uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := xauna_private.require_member();
  target xauna_private.marks;
  created xauna_private.orders;
begin
  perform xauna_private.count_action(me, 'order', 20, interval '1 day');
  target := xauna_private.own_mark(me, expected);
  if xauna_private.alert_view(target) <> 'available' then
    raise exception 'Alert unavailable' using errcode = '42501';
  end if;
  insert into xauna_private.orders(owner_id, mark_id, amount)
    select me, target.id, alert_price from xauna_private.settings returning * into created;
  return jsonb_build_object('order_id', created.id, 'amount', created.amount);
end;
$$;

-- NULL: not an order of this account. deliverable false: never approve it, and
-- refund it if Toss already did.
create function public.xauna_alert_confirmable(order_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := xauna_private.require_member(true);
begin
  return (select jsonb_build_object('amount', o.amount, 'deliverable', o.paid_at is not null
      or (m.id is not null and a.mark_id is null and xauna_private.alert_eligible(m, true)))
    from xauna_private.orders o
    left join xauna_private.marks m on m.id = o.mark_id and m.owner_id = me
    left join xauna_private.alerts a on a.mark_id = m.id
    where o.id = xauna_alert_confirmable.order_id and o.owner_id = me);
end;
$$;

-- Server only. false means the caller must refund: the alert cannot be delivered.
create function public.xauna_alert_settle(order_id uuid, payer uuid, paid_amount integer, payment_key text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  target xauna_private.orders;
  mark xauna_private.marks;
  digest bytea;
begin
  if payment_key is null or btrim(payment_key) = '' or length(payment_key) > 200 then return false; end if;
  digest := sha256(convert_to(payment_key,'UTF8'));
  select m.* into mark from xauna_private.marks m
    join xauna_private.orders o on o.mark_id = m.id
    where o.id = xauna_alert_settle.order_id and m.owner_id = payer for update of m;
  select * into target from xauna_private.orders o
    where o.id = xauna_alert_settle.order_id and o.owner_id = payer for update;
  if target.id is null or target.amount is distinct from paid_amount then return false; end if;
  if target.paid_at is not null then return target.payment_digest = digest; end if;
  if mark.id is null or not xauna_private.alert_eligible(mark, true)
     or exists (select from xauna_private.alerts a where a.mark_id = mark.id) then return false; end if;
  update xauna_private.orders set payment_digest = digest, paid_at = clock_timestamp() where id = target.id;
  insert into xauna_private.alerts(mark_id, order_id) values (mark.id, target.id);
  return true;
exception when unique_violation then return false;
end;
$$;

-- The mail job sends inside this transaction, so a failed send is not marked sent.
-- What was paid for is news of a match. It is sent even if the connection has already
-- ended by the time the job runs: the mail promises only that there is something to see.
create function xauna_private.take_alert() returns text
language sql set search_path = '' security definer as $$
  with ready as (
    select a.mark_id, xauna_private.mail_address(m.owner_id) as email
      from xauna_private.alerts a join xauna_private.marks m on m.id = a.mark_id
    where m.paired and m.expires_at > clock_timestamp() and a.sent_at is null and a.muted_at is null
      and xauna_private.mail_address(m.owner_id) is not null
    order by m.created_at, a.mark_id
    limit 1 for update of a skip locked
  )
  update xauna_private.alerts a set sent_at = clock_timestamp()
    from ready where a.mark_id = ready.mark_id returning ready.email;
$$;

-- Expiry -----------------------------------------------------------------------

create function xauna_private.purge() returns void
language plpgsql set search_path = '' as $$
begin
  -- Owners are locked first, as in require_member. An account that is being deleted
  -- is skipped: its marks go with it.
  with owners as materialized (
    select u.id from auth.users u
    where u.id in (select m.owner_id from xauna_private.marks m where m.expires_at <= clock_timestamp())
    for key share skip locked
  ), gone as (
    delete from xauna_private.marks where expires_at <= clock_timestamp() and owner_id in (select id from owners)
    returning owner_id, expires_at
  )
  insert into xauna_private.ended(owner_id, ended_at) select owner_id, expires_at from gone
    on conflict (owner_id) do update set ended_at = excluded.ended_at;
  delete from xauna_private.ended where ended_at < now() - interval '30 days';
  delete from xauna_private.action_limits where started_at < now() - interval '1 day';
  delete from xauna_private.orders where paid_at is null and created_at < now() - interval '90 days';
  delete from cron.job_run_details where end_time < now() - interval '7 days'
    and jobid in (select jobid from cron.job where jobname in ('xauna-purge','xauna-rematch'));
end;
$$;
create extension if not exists pg_cron;
select cron.schedule('xauna-purge','17 * * * *','select xauna_private.purge()');
select cron.schedule('xauna-rematch','27 * * * *','select xauna_private.rematch()');

revoke all on all functions in schema xauna_private from public, anon, authenticated, service_role;
revoke all on function public.xauna_config(), public.xauna_register(jsonb,integer,boolean,boolean,text),
  public.xauna_mark(text,uuid), public.xauna_room(text,uuid,text), public.xauna_alert(uuid,boolean),
  public.xauna_alert_order(uuid), public.xauna_alert_confirmable(uuid),
  public.xauna_alert_settle(uuid,uuid,integer,text) from public, anon, authenticated, service_role;
grant execute on function public.xauna_config() to anon, authenticated;
grant execute on function public.xauna_register(jsonb,integer,boolean,boolean,text),
  public.xauna_mark(text,uuid), public.xauna_room(text,uuid,text), public.xauna_alert(uuid,boolean),
  public.xauna_alert_order(uuid), public.xauna_alert_confirmable(uuid) to authenticated;
grant execute on function public.xauna_alert_settle(uuid,uuid,integer,text) to service_role;

commit;
