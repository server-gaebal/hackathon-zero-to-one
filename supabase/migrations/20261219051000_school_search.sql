begin;

-- Public reference data only. Never read registered letters to generate suggestions.
create function memory_private.school_key(value text) returns text
language sql immutable strict set search_path = '' as $$
  select lower(regexp_replace(normalize(value, NFKC), '[[:space:]().·-]+', '', 'g'));
$$;

create function memory_private.school_short(value text) returns text
language sql immutable strict set search_path = '' as $$
  select replace(replace(replace(replace(replace(replace(
    memory_private.school_key(value), '여자', '여'), '남자', '남'),
    '초등학교', '초'), '중학교', '중'), '고등학교', '고'), '대학교', '대');
$$;

create table memory_private.school_directory (
  name text not null,
  level text not null,
  region text not null,
  match_name text primary key check (length(match_name) between 1 and 120),
  full_key text generated always as (memory_private.school_key(name)) stored,
  short_key text generated always as (memory_private.school_short(name)) stored,
  region_key text generated always as (memory_private.school_key(region)) stored
);
alter table memory_private.school_directory enable row level security;
revoke all on memory_private.school_directory from public, anon, authenticated;
revoke all on function memory_private.school_key(text), memory_private.school_short(text)
  from public, anon, authenticated;

-- Available before email verification, using only the public school catalogue.
create function public.search_schools(
  query text, school_level text default null, area text default null, max_results integer default 8
) returns table (name text, level text, region text, match_name text)
language plpgsql stable security definer set search_path = '' as $$
declare
  q text;
  locality text;
begin
  if query is null or length(query) > 120 or length(area) > 60 then return; end if;
  q := memory_private.school_key(query);
  if length(q) < 2 then return; end if;
  locality := nullif(memory_private.school_key(area), '');
  return query
    select s.name, s.level, s.region, s.match_name
    from memory_private.school_directory s
    where (school_level is null or s.level = school_level)
      and (locality is null or strpos(s.region_key, locality) > 0)
      and (strpos(s.full_key,q) > 0 or strpos(s.short_key,q) > 0)
    order by case
      when s.full_key = q then 0
      when s.short_key = q then 1
      when starts_with(s.full_key,q) or starts_with(s.short_key,q) then 2
      else 3 end,
      length(s.full_key), s.name, s.region, s.level
    limit least(20, greatest(1, coalesce(max_results,8)));
end;
$$;
revoke all on function public.search_schools(text,text,text,integer) from public;
grant execute on function public.search_schools(text,text,text,integer) to anon, authenticated;

commit;
