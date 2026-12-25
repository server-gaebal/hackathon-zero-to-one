-- Functions replaced here keep the permissions they were given in 20261223150000_xauna.sql.
-- Requires public.memory_schedule: marks follow the season of the reunion matching.
begin;

-- A place alone would introduce strangers who visit the same cafe. A crush now needs both
-- birth dates, so with no blanks left mirrors() only accepts a complete match. This stops
-- the migration if such a mark was already kept: decide what to tell its owner first.
alter table xauna_private.marks
  add constraint marks_both_tokens check (self_token is not null and peer_token is not null),
  -- Marks last until the season ends. Older rows keep the period they were promised.
  alter column days drop not null;

-- Pasted names can carry characters nobody sees: soft hyphens, zero-width and direction
-- marks, Hangul fillers and variation selectors. They must not split one place in two or
-- count as a name.
create or replace function xauna_private.clean(value jsonb, limit_chars integer) returns text
language plpgsql immutable set search_path = '' as $$
declare
  cleaned text := lower(regexp_replace(normalize(value #>> '{}', NFKC),
    '[[:space:]\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFE00-\uFE0F\uFEFF]+', '', 'g'));
begin
  if jsonb_typeof(value) is distinct from 'string' or length(cleaned) not between 1 and limit_chars
     or cleaned ~ '[[:cntrl:]]' then
    raise exception 'Invalid text field' using errcode = '22023';
  end if;
  return cleaned;
end;
$$;

-- Students take part too. Under 14 needs a guardian's consent, which this service cannot
-- check. While either person is under 19, the two are born at most two calendar years
-- apart, so schoolmates fit and much older people do not. Dates are as typed, not verified.
create function xauna_private.ages_fit(a date, b date) returns boolean
language sql stable set search_path = '' as $$
  select greatest(a, b) <= today - interval '14 years'
    and (greatest(a, b) <= today - interval '19 years'
      or abs(extract(year from a) - extract(year from b)) <= 2)
  from (select (now() at time zone 'Asia/Seoul')::date as today) t;
$$;
revoke all on function xauna_private.ages_fit(date,date) from public, anon, authenticated, service_role;

create or replace function public.xauna_config() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'registration_open', registration_open and coalesce(now() < season.closes_at, false),
    'alerts_open', alerts_open, 'alert_price', alert_price, 'expires_at', season.expires_at,
    'place_types', '["school","work","cafe","club","academy","other"]'::jsonb,
    'consent_version', '2026-12-25', 'server_time', now())
  from xauna_private.settings left join public.memory_schedule season on true;
$$;

-- The period is no longer a choice, so the old signature goes. old_enough: the person
-- confirmed the age this kind asks for.
drop function public.xauna_register(jsonb, integer, boolean, boolean, text);
create function public.xauna_register(
  mark jsonb, old_enough boolean, consent boolean, consent_version text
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
  season_end timestamptz;
begin
  select season.expires_at into season_end from xauna_private.settings, public.memory_schedule season
    where registration_open and clock_timestamp() < season.closes_at;
  if not found then raise exception 'Registration closed' using errcode = '42501'; end if;
  if (old_enough and consent) is not true or consent_version is distinct from '2026-12-25' then
    raise exception 'Consent required' using errcode = '22023';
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
    if self_birth is null or peer_birth is null then
      raise exception 'Both birth dates required' using errcode = '22023';
    end if;
    if not xauna_private.ages_fit(self_birth, peer_birth) then
      raise exception 'Ages not accepted' using errcode = '22023';
    end if;
    bucket := xauna_private.token(array['crush', mark->>'placeType', xauna_private.clean(mark->'place', 60)]);
    self_token := xauna_private.token(array['birth', encode(bucket,'hex'), self_birth::text]);
    peer_token := xauna_private.token(array['birth', encode(bucket,'hex'), peer_birth::text]);
  else
    raise exception 'Invalid kind' using errcode = '22023';
  end if;

  -- Registering again and again is how someone would probe who likes them.
  perform xauna_private.count_action(me, 'register', 5, interval '1 day');
  -- A finished one gives up its place here, so a refused registration never costs the old one.
  delete from xauna_private.marks m where m.owner_id = me
    and (m.expires_at <= clock_timestamp() or (m.paired and not xauna_private.is_connected(m.id)));
  delete from xauna_private.ended e where e.owner_id = me;
  insert into xauna_private.marks as m(owner_id, kind, bucket, self_token, peer_token, consent_version, expires_at)
    values (me, kind, bucket, self_token, peer_token, consent_version, season_end)
    returning m.id into created;
  perform xauna_private.try_match(created);
  return xauna_private.mark_view(me);
end;
$$;
revoke all on function public.xauna_register(jsonb,boolean,boolean,text) from public, anon, authenticated, service_role;
grant execute on function public.xauna_register(jsonb,boolean,boolean,text) to authenticated;

commit;
