begin;

create or replace function memory_private.red_score(a memory_private.a_facts, b memory_private.a_facts)
returns numeric language sql immutable strict set search_path = '' as $$
  select
    7.5 * ((a.self_token = b.partner_token)::int + (b.self_token = a.partner_token)::int)
    + 15 * ((a.self_birth = b.partner_birth)::int + (b.self_birth = a.partner_birth)::int)
    + 15 * ((a.self_role = b.partner_role)::int + (b.self_role = a.partner_role)::int)
    + 5 * (a.place_token = b.place_token)::int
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
  -- Count all reciprocal rivals before applying birthday and score gates.
  with edges as materialized (
    select a.owner_id as x, b.owner_id as y,
           (a.self_birth = b.partner_birth)::int
             + (b.self_birth = a.partner_birth)::int as birthdays,
           memory_private.red_score(a,b) as score
    from memory_private.a_facts a
    join memory_private.a_facts b on a.owner_id < b.owner_id
      and b.started_at between a.started_at - 31 and a.started_at + 31
      and a.age_direction * b.age_direction <= 0
      and a.self_token = b.partner_token and b.self_token = a.partner_token
      and a.self_token <> a.partner_token
  ), singles as (
    select member from (
      select x as member from edges union all select y from edges
    ) endpoints group by member having count(*) = 1
  )
  insert into memory_private.rooms(first_id, second_id)
    select x,y from edges
    join singles sx on sx.member = x
    join singles sy on sy.member = y
    where (birthdays = 2 and score >= 58)
       or (birthdays = 1 and score >= 71);
  get diagnostics created = row_count;
  return created;
end;
$$;
revoke all on function memory_private.assign_pairs() from public, anon, authenticated;

commit;
