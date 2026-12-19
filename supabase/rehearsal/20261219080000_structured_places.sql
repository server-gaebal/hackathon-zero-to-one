begin;

alter table public.memory_schedule alter column questions set default '{
  "placeTypes": ["school","work","cafe","bar","restaurant","park","gathering","online","other"]
}'::jsonb;
update public.memory_schedule
set questions = jsonb_set(questions, '{placeTypes}', (questions->'placeTypes') || '["bar"]'::jsonb)
where not ((questions->'placeTypes') ? 'bar');

-- Legacy HMACs cannot be decomposed. For structured rows place_token covers type only.
alter table memory_private.a_facts
  add column place_structured boolean not null default false,
  add column place_region_token bytea,
  add column place_name_token bytea,
  add column place_branch_token bytea,
  add constraint place_branch_requires_name check (place_branch_token is null or place_name_token is not null);

-- The client resolves catalog aliases. Omit unknown fields instead of sending placeholder text.
create function memory_private.place_component(field_name text, value jsonb, secret bytea)
returns bytea language plpgsql immutable strict set search_path = '' as $$
declare
  normalized text := replace(lower(memory_private.clean(value, 160)), ' ', '');
begin
  if normalized in ('모름','몰라요','모르겠어요','미상','없음','기억안남','기억이안나요',
                    '기억이흐릿해요','기억나지않아요','unknown','?','-') then
    return null;
  end if;
  return memory_private.token(array['place', field_name, normalized], secret);
end;
$$;
revoke all on function memory_private.place_component(text,jsonb,bytea) from public, anon, authenticated;

create or replace function memory_private.seal_a(answers jsonb, adult boolean, processing boolean, reconnect boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  choices jsonb;
  mine jsonb := answers->'self';
  other jsonb := answers->'partner';
  place jsonb := answers->'meetingPlace';
  structured boolean := not (place ? 'detail');
  region_key bytea;
  name_key bytea;
  branch_key bytea;
  relation jsonb := answers->'relationship';
  person jsonb;
  my_name text;
  other_name text;
  age text := other->>'ageRelation';
  direction smallint;
  my_birthday text := mine->>'birthday';
  start_text text := relation->>'startedAt';
  partial boolean := length(start_text) = 7;
  birthday text := other->>'birthday';
  started date;
  months integer;
  secret bytea;
begin
  if me is null then raise insufficient_privilege; end if;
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
  perform memory_private.require_fields(mine, array['name','occupation','birthday']);
  perform memory_private.require_fields(other, array['name','occupation','ageRelation','birthday']);
  if structured then
    perform memory_private.require_fields(place - array['region','name','branch'], array['type']);
    if place->>'type' not in ('cafe','bar','restaurant','work','other') then
      raise exception 'Place requires detail' using errcode = '22023';
    end if;
  else
    perform memory_private.require_fields(place, array['type','detail']);
  end if;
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
  direction := case age when 'older' then 1 when 'younger' then -1 when 'same' then 0 end;
  if direction is null then raise exception 'Invalid relative age' using errcode = '22023'; end if;

  if (start_text ~ '^[0-9]{4}-[0-9]{2}(-[0-9]{2})?$' and
      my_birthday ~ '^[0-9]{2}-[0-9]{2}$' and
      birthday ~ '^[0-9]{2}-[0-9]{2}$') is not true then
    raise exception 'Invalid date format' using errcode = '22023';
  end if;
  begin
    started := (start_text || case when partial then '-01' else '' end)::date;
    perform ('2000-' || my_birthday)::date, ('2000-' || birthday)::date;
  exception when datetime_field_overflow or invalid_datetime_format then
    raise exception 'Invalid calendar date' using errcode = '22023';
  end;
  if started > (now() at time zone 'UTC')::date then
    raise exception 'Future start date' using errcode = '22023';
  end if;
  if relation->'durationYears' = 'null' and relation->'durationMonths' = 'null' then
    months := null;
  elsif jsonb_typeof(relation->'durationYears') <> 'number'
     or jsonb_typeof(relation->'durationMonths') <> 'number'
     or relation->>'durationYears' !~ '^[0-9]{1,4}$'
     or relation->>'durationMonths' !~ '^([0-9]|1[01])$' then
    raise exception 'Invalid start or duration' using errcode = '22023';
  else
    months := 12 * (relation->>'durationYears')::integer + (relation->>'durationMonths')::integer;
  end if;
  select k.secret into strict secret from memory_private.match_key k;
  if structured then
    region_key := memory_private.place_component('region', place->'region', secret);
    name_key := memory_private.place_component('name', place->'name', secret);
    branch_key := memory_private.place_component('branch', place->'branch', secret);
    if branch_key is not null and name_key is null then
      raise exception 'Branch requires a place name' using errcode = '22023';
    end if;
  end if;
  insert into public.memory_letters(owner_id, answers, adult, processing, reconnect)
    values (me, jsonb_build_object('type','A',
      'self', jsonb_build_object('name', memory_private.mask_name(my_name)),
      'partner', jsonb_build_object('name', memory_private.mask_name(other_name))
    ), adult, processing, reconnect);

  insert into memory_private.a_facts(
    owner_id, self_token, partner_token, self_birth, partner_birth, self_role, partner_role,
    age_direction, place_token, place_structured, place_region_token, place_name_token, place_branch_token,
    started_at, month_only, duration_months)
  values (me,
    memory_private.name_key(my_name, secret), memory_private.name_key(other_name, secret),
    memory_private.token(array['birth', my_birthday], secret),
    memory_private.token(array['birth', birthday], secret),
    memory_private.token(array['role', mine#>>'{occupation,type}',
      lower(memory_private.clean(mine#>'{occupation,name}', 120))], secret),
    memory_private.token(array['role', other#>>'{occupation,type}',
      lower(memory_private.clean(other#>'{occupation,name}', 120))], secret),
    direction,
    case when structured then memory_private.token(array['place_type',place->>'type'], secret)
         else memory_private.token(array['place', place->>'type', lower(memory_private.clean(place->'detail', 160))], secret)
    end, structured, region_key, name_key, branch_key,
    started, partial, months);
end;
$$;
revoke all on function memory_private.seal_a(jsonb, boolean, boolean, boolean) from public, anon, authenticated;
grant execute on function memory_private.seal_a(jsonb, boolean, boolean, boolean) to authenticated;

create function memory_private.place_score(a memory_private.a_facts, b memory_private.a_facts)
returns integer language sql immutable strict set search_path = '' as $$
  select case
    when a.place_structured <> b.place_structured then 0
    when not a.place_structured then 5 * (a.place_token = b.place_token)::int
    else (a.place_token = b.place_token)::int
      + case when a.place_region_token = b.place_region_token then
          2 + case when a.place_name_token = b.place_name_token
                        and (a.place_branch_token is null or b.place_branch_token is null
                             or a.place_branch_token = b.place_branch_token)
                   then 2 else 0 end
        else 0 end
  end;
$$;
revoke all on function memory_private.place_score(memory_private.a_facts,memory_private.a_facts)
  from public, anon, authenticated;

create or replace function memory_private.red_score(a memory_private.a_facts, b memory_private.a_facts)
returns numeric language sql immutable strict set search_path = '' as $$
  select
    7.5 * ((a.self_token = b.partner_token)::int + (b.self_token = a.partner_token)::int)
    + 15 * ((a.self_birth = b.partner_birth)::int + (b.self_birth = a.partner_birth)::int)
    + 15 * ((a.self_role = b.partner_role)::int + (b.self_role = a.partner_role)::int)
    + memory_private.place_score(a,b)
    + 5 * (a.age_direction = -b.age_direction)::int
    + case
        when a.month_only or b.month_only then
          case when date_trunc('month', a.started_at::timestamp) =
                    date_trunc('month', b.started_at::timestamp) then 7.2 else 0 end
        when a.started_at = b.started_at then 10
        when abs(a.started_at - b.started_at) <= 3 then 8.8
        when abs(a.started_at - b.started_at) <= 7 then 7.2
        when abs(a.started_at - b.started_at) <= 31 then 4
        else 0 end
    + case
        when a.duration_months = b.duration_months then 5
        when abs(a.duration_months - b.duration_months) <= 1 then 4
        when abs(a.duration_months - b.duration_months) <= 3 then 2.5
        else 0 end;
$$;
revoke all on function memory_private.red_score(memory_private.a_facts,memory_private.a_facts)
  from public, anon, authenticated;

commit;
