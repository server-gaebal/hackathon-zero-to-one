begin;

-- A legacy person token cannot be split and the old form had no self birthday.
-- Never guess facts or silently skip already registered letters.
lock table public.memory_schedule, public.memory_letters, memory_private.a_facts in access exclusive mode;
do $$
begin
  if exists (select from memory_private.a_facts) then
    raise exception 'Apply red-letter scoring between seasons after normal expiry cleanup';
  end if;
end;
$$;

alter table memory_private.a_facts
  drop column partner_birthday,
  add column self_birth bytea not null,
  add column partner_birth bytea not null,
  add column self_role bytea not null,
  add column partner_role bytea not null,
  add column age_direction smallint not null check (age_direction between -1 and 1),
  add column month_only boolean not null,
  alter column duration_months drop not null;

-- Use the first and last character for masked comparison. Short names have no middle.
create function memory_private.name_key(value text, secret bytea) returns bytea
language sql immutable strict set search_path = '' as $$
  select memory_private.token(array['name', lower(case when length(value) > 2
    then left(value,1) || '*' || right(value,1) else value end)], secret);
$$;
revoke all on function memory_private.name_key(text,bytea) from public, anon, authenticated;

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
  insert into public.memory_letters(owner_id, answers, adult, processing, reconnect)
    values (me, jsonb_build_object('type','A',
      'self', jsonb_build_object('name', memory_private.mask_name(my_name)),
      'partner', jsonb_build_object('name', memory_private.mask_name(other_name))
    ), adult, processing, reconnect);

  insert into memory_private.a_facts(
    owner_id, self_token, partner_token, self_birth, partner_birth, self_role, partner_role,
    age_direction, place_token, started_at, month_only, duration_months)
  values (me,
    memory_private.name_key(my_name, secret), memory_private.name_key(other_name, secret),
    memory_private.token(array['birth', my_birthday], secret),
    memory_private.token(array['birth', birthday], secret),
    memory_private.token(array['role', mine#>>'{occupation,type}',
      lower(memory_private.clean(mine#>'{occupation,name}', 120))], secret),
    memory_private.token(array['role', other#>>'{occupation,type}',
      lower(memory_private.clean(other#>'{occupation,name}', 120))], secret),
    direction,
    memory_private.token(array['place', place->>'type', lower(memory_private.clean(place->'detail', 160))], secret),
    started, partial, months);
end;
$$;
revoke all on function memory_private.seal_a(jsonb, boolean, boolean, boolean) from public, anon, authenticated;
grant execute on function memory_private.seal_a(jsonb, boolean, boolean, boolean) to authenticated;

-- Score a single undirected edge. Half points are exact numeric values.
create function memory_private.red_score(a memory_private.a_facts, b memory_private.a_facts)
returns numeric language sql immutable strict set search_path = '' as $$
  select
    7.5 * ((a.self_token = b.partner_token)::int + (b.self_token = a.partner_token)::int)
    + 10 * ((a.self_birth = b.partner_birth)::int + (b.self_birth = a.partner_birth)::int)
    + 7.5 * ((a.self_role = b.partner_role)::int + (b.self_role = a.partner_role)::int)
    + 10 * (a.place_token = b.place_token)::int
    + 5 * (a.age_direction = -b.age_direction)::int
    + case
        when a.month_only or b.month_only then
          case when date_trunc('month', a.started_at::timestamp) =
                    date_trunc('month', b.started_at::timestamp) then 18 else 0 end
        when a.started_at = b.started_at then 25
        when abs(a.started_at - b.started_at) <= 3 then 22
        when abs(a.started_at - b.started_at) <= 7 then 18
        when abs(a.started_at - b.started_at) <= 31 then 10
        else 0 end
    + case
        when a.duration_months = b.duration_months then 10
        when abs(a.duration_months - b.duration_months) <= 1 then 8
        when abs(a.duration_months - b.duration_months) <= 3 then 5
        else 0 end;
$$;
revoke all on function memory_private.red_score(memory_private.a_facts,memory_private.a_facts)
  from public, anon, authenticated;

create or replace function memory_private.assign_pairs() returns integer
language plpgsql set search_path = '' as $$
declare
  created integer;
begin
  update public.memory_schedule set matched_at = clock_timestamp()
    where closes_at <= clock_timestamp() and clock_timestamp() < expires_at
      and matched_at is null;
  if not found then return 0; end if;

  lock table public.memory_letters in share row exclusive mode;
  -- Without date points the ceiling is 75. Count BOTH ends before the name gate.
  with edges as materialized (
    select a.owner_id as x, b.owner_id as y,
           a.self_token = b.partner_token and b.self_token = a.partner_token
             and a.self_token <> a.partner_token as reciprocal
    from memory_private.a_facts a
    join memory_private.a_facts b on a.owner_id < b.owner_id
      and b.started_at between a.started_at - 31 and a.started_at + 31
      and a.age_direction * b.age_direction <= 0
    where memory_private.red_score(a,b) >= 80
  ), singles as (
    select member from (
      select x as member from edges union all select y from edges
    ) endpoints group by member having count(*) = 1
  )
  insert into memory_private.rooms(first_id, second_id)
    select x,y from edges
    join singles sx on sx.member = x
    join singles sy on sy.member = y
    where reciprocal;
  get diagnostics created = row_count;
  return created;
end;
$$;
revoke all on function memory_private.assign_pairs() from public, anon, authenticated;

commit;
