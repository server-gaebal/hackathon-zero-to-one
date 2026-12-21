begin;

alter table public.memory_schedule alter column questions set default
  '{"placeTypes":["school","work","introduction","cafe","restaurant","park","gathering","online","other"]}';
update public.memory_schedule
  set questions = jsonb_insert(questions, '{placeTypes,-1}', '"introduction"', true)
  where not ((questions->'placeTypes') ? 'introduction');

-- A null window denotes an existing, immutable v1 letter. Its detailed answers
-- cannot be recovered, so it cannot participate in the new matching pool.
alter table memory_private.a_facts add column duration_tokens bytea[]
  check (cardinality(duration_tokens) = 5);

create or replace function public.memory_config() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce((
    select jsonb_build_object(
      'state', case
        when now() < closes_at then 'collecting'
        when now() >= expires_at then 'expired'
        else 'open' end,
      'mail_enabled', mail_enabled,
      'questions', (questions - 'ageGapMax') || '{"type":"A","occupationTypes":["student","job"],"matchVersion":2,"ageRelations":["older","same","younger"]}'::jsonb,
      'closes_at', closes_at, 'opens_at', opens_at,
      'expires_at', expires_at, 'server_time', now()
    ) from public.memory_schedule
  ), '{"state":"disabled"}'::jsonb);
$$;

create or replace function memory_private.seal_a(answers jsonb, adult boolean, processing boolean, reconnect boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  choices jsonb;
  mine jsonb := answers->'self';
  other jsonb := answers->'partner';
  place jsonb := answers->'meetingPlace';
  relation jsonb := answers->'relationship';
  person jsonb;
  my_name text;
  other_name text;
  age text := other->>'ageRelation';
  inverse_age text;
  started text := relation->>'startedAt';
  mine_token bytea;
  peer_token bytea;
  bucket bytea;
  months integer;
  secret bytea;
begin
  if me is null or auth.jwt() #>> '{app_metadata,provider}' is distinct from 'google' then
    raise insufficient_privilege using message = 'Google account required';
  end if;
  select questions into choices from public.memory_schedule
    where clock_timestamp() < closes_at and matched_at is null for share;
  if not found then raise exception 'Registration closed' using errcode = '42501'; end if;
  if octet_length(answers::text) > 8192 then
    raise exception 'Answers too long' using errcode = '22023';
  end if;
  if (adult and processing and reconnect) is not true then
    raise exception 'All confirmations required' using errcode = '22023';
  end if;

  perform memory_private.require_fields(answers, array['type','self','partner','meetingPlace','relationship']);
  perform memory_private.require_fields(mine, array['name','occupation']);
  perform memory_private.require_fields(other, array['name','occupation','ageRelation']);
  perform memory_private.require_fields(place, array['type']);
  perform memory_private.require_fields(relation, array['startedAt','durationYears','durationMonths']);
  if answers->>'type' is distinct from 'A' or jsonb_typeof(place->'type') <> 'string'
     or ((choices->'placeTypes') ? (place->>'type')) is not true then
    raise exception 'Invalid relationship or meeting place' using errcode = '22023';
  end if;
  foreach person in array array[mine, other] loop
    perform memory_private.require_fields(person->'occupation', array['type']);
    if (person#>>'{occupation,type}' in ('student','job')) is not true then
      raise exception 'Invalid occupation type' using errcode = '22023';
    end if;
  end loop;
  my_name := memory_private.clean(mine->'name', 80);
  other_name := memory_private.clean(other->'name', 80);
  inverse_age := case age when 'older' then 'younger' when 'younger' then 'older' when 'same' then 'same' end;
  if inverse_age is null then raise exception 'Invalid relative age' using errcode = '22023'; end if;

  if (started ~ '^[0-9]{4}-(0[1-9]|1[0-2])$') is not true or left(started,4) = '0000'
     or started > to_char(now() at time zone 'UTC','YYYY-MM')
     or jsonb_typeof(relation->'durationYears') <> 'number'
     or jsonb_typeof(relation->'durationMonths') <> 'number'
     or relation->>'durationYears' !~ '^[0-9]{1,4}$'
     or relation->>'durationMonths' !~ '^([0-9]|1[01])$' then
    raise exception 'Invalid start month or duration' using errcode = '22023';
  end if;
  months := 12 * (relation->>'durationYears')::integer + (relation->>'durationMonths')::integer;

  perform memory_private.count_action(me, 'seal', 3);
  select k.secret into strict secret from memory_private.match_key k;
  insert into public.memory_letters(owner_id, answers, adult, processing, reconnect, consent_version)
    values (me, jsonb_build_object('type','A','matchVersion',2,
      'self', jsonb_build_object('name', memory_private.mask_name(my_name)),
      'partner', jsonb_build_object('name', memory_private.mask_name(other_name)),
      'meetingPlace', jsonb_build_object('type', place->>'type')
    ), adult, processing, reconnect, '2026-12-21');

  -- Reciprocal answers have the same bucket and reverse the two person tokens.
  mine_token := memory_private.token(array['person-v2', lower(my_name), mine#>>'{occupation,type}', inverse_age], secret);
  peer_token := memory_private.token(array['person-v2', lower(other_name), other#>>'{occupation,type}', age], secret);
  bucket := memory_private.token(array['place-v2', place->>'type', started,
    encode(least(mine_token,peer_token),'hex'), encode(greatest(mine_token,peer_token),'hex')], secret);

  -- Entry 3 is exact. Bind all five tokens to this bucket so unrelated
  -- couples with the same duration never share duration tokens.
  insert into memory_private.a_facts(owner_id, self_token, partner_token, place_token, duration_tokens)
  values (me, mine_token, peer_token, bucket, array(
    select memory_private.token(array['duration-v2',encode(bucket,'hex'),n::text],secret)
      from generate_series(months - 2, months + 2) n order by n
  ));
end;
$$;

create or replace function memory_private.match_sealed_letter() returns trigger
language plpgsql set search_path = '' as $$
declare
  peer uuid;
begin
  if new.duration_tokens is null or new.self_token = new.partner_token then return null; end if;

  -- Serialize the full bucket, not individual durations: adjacent ranges overlap.
  perform pg_advisory_xact_lock(hashtextextended(encode(new.place_token,'hex'),0));
  with bucket as materialized (
    select f.owner_id, f.self_token, f.partner_token, f.duration_tokens, f.paired
      from memory_private.a_facts f
      join public.memory_letters l using (owner_id)
      where f.place_token = new.place_token
      for key share of l
  )
  -- Require a single eligible letter in BOTH directions. Every possible
  -- partner matches the new letter, so an extra row means either side has
  -- multiple choices. Never pick one by arrival order or reuse a paired letter.
  select (array_agg(p.owner_id))[1] into peer
    from bucket p
    join bucket m on m.self_token = new.self_token and m.partner_token = new.partner_token
      and m.duration_tokens[3] = any(p.duration_tokens)
    where p.self_token = new.partner_token and p.partner_token = new.self_token
      and p.duration_tokens[3] = any(new.duration_tokens)
    having count(*) = 1 and not bool_or(p.paired or m.paired);
  if peer is null then return null; end if;

  insert into memory_private.rooms(first_id,second_id)
    values (least(new.owner_id,peer), greatest(new.owner_id,peer));
  update memory_private.a_facts set paired = true where owner_id in (new.owner_id,peer);
  return null;
end;
$$;
drop function memory_private.pair_group(bytea,bytea,bytea);

-- Keep the catalog, but stop serving searches.
revoke all on function public.search_place_vectors(extensions.vector) from public, anon, authenticated, service_role;

commit;
