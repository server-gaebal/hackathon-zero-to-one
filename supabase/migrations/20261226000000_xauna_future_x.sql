-- Only the RPC can see private answers. Tokens change on re-registration.
create schema if not exists xauna_private;
create table xauna_private.future_profiles (
  owner uuid primary key references auth.users(id) on delete cascade,
  token uuid unique not null default gen_random_uuid(),
  born int not null, profile jsonb not null, paused boolean not null default false,
  consent_at timestamptz not null default now()
);
create table xauna_private.future_votes (
  actor uuid references xauna_private.future_profiles(token) on delete cascade,
  peer uuid references xauna_private.future_profiles(token) on delete cascade,
  vote text not null check(vote in ('like','pass','block')),
  primary key(actor,peer), check(actor<>peer)
);
create table xauna_private.future_lines (
  id bigint generated always as identity primary key,
  actor uuid references xauna_private.future_profiles(token) on delete cascade,
  peer uuid references xauna_private.future_profiles(token) on delete cascade,
  body text not null check(length(body) between 1 and 300)
);
revoke all on xauna_private.future_profiles, xauna_private.future_votes, xauna_private.future_lines from public, anon, authenticated, service_role;
alter table xauna_private.future_profiles enable row level security;
alter table xauna_private.future_votes enable row level security;
alter table xauna_private.future_lines enable row level security;

create function xauna_private.accept_gap(p jsonb, gap int) returns boolean
language sql immutable as $$
  select case when gap=0 then (p->>'same')::boolean
    when gap>0 then gap<= (p->>'younger')::int
    else -gap<= (p->>'older')::int end
$$;

-- Product heuristics, not probabilities. Day-stem combinations, generative,
-- same-element and controlling relationships are ordered for this service.
create function xauna_private.stem_relation(a jsonb,b jsonb) returns text
language sql immutable set search_path = '' as $$
  select case
    when abs(x-y)=5 then '합'
    when abs(x/2-y/2) in (1,4) then '상생'
    when x/2=y/2 then '같은 오행'
    else '상극' end
  from (select (a->>'stem')::int x,(b->>'stem')::int y) stems
$$;

-- Compare proportions so an unknown hour (6 symbols) isn't penalized against 8.
-- For each element under 1/5, measure how much the other's surplus covers.
create function xauna_private.balance(a jsonb,b jsonb)
returns table(element int, deficit numeric, covered numeric)
language sql immutable set search_path = '' as $$
  with parts as (
    select i, (a->'counts'->>i)::numeric x, (b->'counts'->>i)::numeric y
      from generate_series(0,4) i
  ), portions as (
    select i, greatest(0,0.2-x/sum(x) over()) d, greatest(0,y/sum(y) over()-0.2) s from parts
  ) select i,d,least(d,s) from portions
$$;
revoke all on function xauna_private.stem_relation(jsonb,jsonb), xauna_private.balance(jsonb,jsonb)
  from public, anon, authenticated, service_role;

create function xauna_private.affinity(a jsonb,b jsonb) returns numeric
language sql immutable as $$
  select 35*(select avg(((a->'ideal'->i)=(b->'traits'->i))::int) from generate_series(0,5) i)
       + 30*(select avg(((a->'traits'->i)=(b->'traits'->i))::int) from generate_series(0,3) i)
       + case xauna_private.stem_relation(a,b) when '합' then 10 when '상생' then 9 when '같은 오행' then 6 else 3 end
       + 10*(select sum(covered)/sum(deficit) from xauna_private.balance(a,b))
       + 15*(select count(*)::numeric/greatest(1,jsonb_array_length(a->'hobbies')) from jsonb_array_elements(a->'hobbies') h where b->'hobbies' @> jsonb_build_array(h))
$$;

create function public.xauna_future_x(cmd text, payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  u uuid := xauna_private.active_member();
  me xauna_private.future_profiles;
  other xauna_private.future_profiles;
  target uuid := (payload->>'token')::uuid;
  p jsonb := payload->'profile';
  birthday date;
  today date := (now() at time zone 'Asia/Seoul')::date;
  answer jsonb;
begin
  if u is null then raise exception 'login'; end if;
  if cmd not in ('delete','block','report','pause') then
    perform xauna_private.count_action(u,'future',90,interval '1 minute');
  end if;
  if cmd='save' and not (select registration_open from xauna_private.settings) then raise exception 'closed'; end if;
  if cmd='save' then
    birthday := (payload->>'birth')::date;
    if birthday is null or birthday < date '1900-01-01' or birthday > today-interval '19 years' then raise exception 'adult'; end if;
    if (payload->'consent'='true'::jsonb and length(p::text)<2000
      and p->>'gender' in ('여성','남성') and length(trim(p->>'name')) between 1 and 12
      and length(p->>'word')<=10 and length(p->>'title') between 1 and 24
      and jsonb_typeof(p->'same')='boolean'
      and (p->>'younger')::int in (select generate_series(0,20) union select 999)
      and (p->>'older')::int in (select generate_series(0,20) union select 999)
      and ((p->>'same')::boolean or (p->>'younger')::int+(p->>'older')::int>0)
      and jsonb_array_length(p->'traits')=6 and p->'traits' <@ '[0,1]'::jsonb
      and jsonb_array_length(p->'ideal')=6 and p->'ideal' <@ '[0,1]'::jsonb
      and jsonb_typeof(p->'stem')='number' and p->>'stem' ~ '^[0-9]$'
      and (p->'counts'->>((p->>'stem')::int/2))::int>0
      and (select sum(v::int) from jsonb_array_elements_text(p->'counts') v) in (6,8)
      and jsonb_array_length(p->'counts')=5 and p->'counts' <@ '[0,1,2,3,4,5,6,7,8]'::jsonb
      and jsonb_array_length(p->'hobbies')=(select count(distinct h) from jsonb_array_elements(p->'hobbies') h)
      and p->'hobbies' <@ '[0,1,2,3,4,5,6,7]'::jsonb) is not true then raise exception 'invalid'; end if;
    insert into xauna_private.future_profiles(owner,born,profile) values(u,extract(year from birthday),p)
    on conflict(owner) do update set profile=excluded.profile,consent_at=now()
    where xauna_private.future_profiles.born=excluded.born;
    if not found then raise exception 'year'; end if;
  elsif cmd='delete' then
    delete from xauna_private.future_profiles where owner=u;
    return null;
  elsif cmd in ('pause','resume') then
    update xauna_private.future_profiles set paused=cmd='pause' where owner=u;
  end if;
  select * into me from xauna_private.future_profiles where owner=u;
  if not found then return null; end if;
  answer := jsonb_build_object('profile',me.profile,'paused',me.paused);
  if me.paused then return answer; end if;
  if cmd in ('like','pass','block','report','send') then
    select * into other from xauna_private.future_profiles f where f.token=target and not paused and not xauna_private.is_blocked(u,f.owner)
      and f.profile->>'gender'<>me.profile->>'gender'
      and xauna_private.accept_gap(me.profile,f.born-me.born) and xauna_private.accept_gap(f.profile,me.born-f.born)
      and not exists(select from xauna_private.future_votes where (actor,peer) in ((me.token,target),(target,me.token)) and vote<>'like');
    if not found then raise exception 'unavailable'; end if;
    if cmd='send' then
      perform pg_advisory_xact_lock(hashtext(least(me.token,target)::text),hashtext(greatest(me.token,target)::text));
      if (select count(*) from xauna_private.future_votes where (actor,peer) in ((me.token,target),(target,me.token)) and vote='like')<>2
        or (select count(*) from xauna_private.future_lines where (actor,peer) in ((me.token,target),(target,me.token)))>=100 then raise exception 'closed'; end if;
      insert into xauna_private.future_lines(actor,peer,body) values(me.token,target,trim(payload->>'body'));
    else
      if cmd='report' then
        insert into xauna_private.reports(reporter_id,reported_id,reason) values(u,other.owner,'unwanted');
        cmd := 'block';
      end if;
      if cmd='block' then
        insert into xauna_private.blocks(owner_id,blocked_id) values(u,other.owner) on conflict do nothing;
      end if;
      insert into xauna_private.future_votes values(me.token,target,cmd) on conflict(actor,peer) do update set vote=cmd where xauna_private.future_votes.vote='like';
    end if;
  end if;
  return answer || jsonb_build_object('people',coalesce((
    select jsonb_agg(data order by paired desc, score desc) from (
      select a.vote is not null and b.vote is not null paired,
        xauna_private.affinity(me.profile,f.profile)+xauna_private.affinity(f.profile,me.profile) score,
        jsonb_build_object('token',f.token,'name',f.profile->>'name','word',f.profile->>'word',
          'title',f.profile->>'title','hobbies',f.profile->'hobbies','liked',a.vote is not null,
          'relation',xauna_private.stem_relation(me.profile,f.profile),
          'element',(select element from xauna_private.balance(me.profile,f.profile)
            where covered>0 order by covered desc,element limit 1),
          'lines',case when a.vote=b.vote then coalesce((select jsonb_agg(jsonb_build_object('mine',actor=me.token,'body',body) order by id)
            from xauna_private.future_lines where (actor,peer) in ((me.token,f.token),(f.token,me.token))),'[]') end) data
      from xauna_private.future_profiles f
      left join xauna_private.future_votes a on a.actor=me.token and a.peer=f.token
      left join xauna_private.future_votes b on b.actor=f.token and b.peer=me.token
      where not f.paused and not xauna_private.is_blocked(u,f.owner) and f.profile->>'gender'<>me.profile->>'gender'
        and xauna_private.accept_gap(me.profile,f.born-me.born) and xauna_private.accept_gap(f.profile,me.born-f.born)
        and coalesce(a.vote,'like')='like' and coalesce(b.vote,'like')='like'
      order by paired desc,score desc,f.token limit 30
    ) eligible
  ),'[]'));
end $$;
revoke all on function public.xauna_future_x(text,jsonb) from public,anon,service_role;
revoke all on function xauna_private.affinity(jsonb,jsonb), xauna_private.accept_gap(jsonb,int) from public,anon,authenticated,service_role;
grant execute on function public.xauna_future_x(text,jsonb) to authenticated;
