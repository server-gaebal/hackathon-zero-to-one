begin;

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
      'questions', questions || '{"type":"A","occupationTypes":["student","job"],"ageGapMax":99,"ageRelations":["older","same","younger"]}'::jsonb,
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
  started date;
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
  perform memory_private.require_fields(other - 'ageGap', array['name','occupation','ageRelation']);
  perform memory_private.require_fields(place, array['type','detail']);
  perform memory_private.require_fields(relation, array['startedAt','durationYears','durationMonths']);
  if answers->>'type' is distinct from 'A' or jsonb_typeof(place->'type') <> 'string'
     or ((choices->'placeTypes') ? (place->>'type')) is not true then
    raise exception 'Invalid relationship or meeting place' using errcode = '22023';
  end if;
  foreach person in array array[mine, other] loop
    perform memory_private.require_fields(person->'occupation', array['type','name']);
    if (person#>>'{occupation,type}' in ('student','job')) is not true then
      raise exception 'Invalid occupation type' using errcode = '22023';
    end if;
  end loop;
  my_name := memory_private.clean(mine->'name', 80);
  other_name := memory_private.clean(other->'name', 80);
  inverse_age := case age when 'older' then 'younger' when 'younger' then 'older' when 'same' then 'same' end;
  if inverse_age is null then raise exception 'Invalid relative age' using errcode = '22023'; end if;

  -- Preserve pre-migration tokens when omitted. A provided gap must match on
  -- both sides and is never stored in plaintext or exposed in the summary.
  if other ? 'ageGap' then
    if age = 'same' or jsonb_typeof(other->'ageGap') <> 'number'
       or other->>'ageGap' !~ '^[1-9][0-9]?$' then
      raise exception 'Invalid age gap' using errcode = '22023';
    end if;
    age := age || ':' || (other->>'ageGap');
    inverse_age := inverse_age || ':' || (other->>'ageGap');
  end if;

  if (relation->>'startedAt' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$') is not true then
    raise exception 'Invalid date format' using errcode = '22023';
  end if;
  begin
    started := (relation->>'startedAt')::date;
  exception when datetime_field_overflow or invalid_datetime_format then
    raise exception 'Invalid calendar date' using errcode = '22023';
  end;
  if started > (now() at time zone 'UTC')::date
     or jsonb_typeof(relation->'durationYears') <> 'number'
     or jsonb_typeof(relation->'durationMonths') <> 'number'
     or relation->>'durationYears' !~ '^[0-9]{1,4}$'
     or relation->>'durationMonths' !~ '^([0-9]|1[01])$' then
    raise exception 'Invalid start or duration' using errcode = '22023';
  end if;
  months := 12 * (relation->>'durationYears')::integer + (relation->>'durationMonths')::integer;

  perform memory_private.count_action(me, 'seal', 3);
  select k.secret into strict secret from memory_private.match_key k;
  insert into public.memory_letters(owner_id, answers, adult, processing, reconnect, consent_version)
    values (me, jsonb_build_object('type','A',
      'self', jsonb_build_object('name', memory_private.mask_name(my_name)),
      'partner', jsonb_build_object('name', memory_private.mask_name(other_name)),
      'meetingPlace', jsonb_build_object('type', place->>'type')
    ), adult, processing, reconnect, '2026-12-19');

  -- Encode each person's age relative to the other so reciprocal answers reverse the two tokens.
  insert into memory_private.a_facts(owner_id, self_token, partner_token, place_token)
  values (me,
    memory_private.token(array['person', lower(my_name), mine#>>'{occupation,type}',
      lower(memory_private.clean(mine#>'{occupation,name}', 120)), inverse_age], secret),
    memory_private.token(array['person', lower(other_name), other#>>'{occupation,type}',
      lower(memory_private.clean(other#>'{occupation,name}', 120)), age], secret),
    memory_private.token(array['place', place->>'type', lower(memory_private.clean(place->'detail', 160)),
      to_char(started, 'YYYY-MM-DD'), months::text], secret));
end;
$$;

commit;
