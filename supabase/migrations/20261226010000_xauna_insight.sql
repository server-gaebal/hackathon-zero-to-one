begin;

create table xauna_private.insights (
  owner uuid not null references auth.users(id) on delete cascade,
  topic text not null,
  facts jsonb not null,
  profile_token uuid references xauna_private.future_profiles(token) on delete cascade,
  candidate uuid references xauna_private.future_profiles(token) on delete cascade,
  prompt text not null,
  model text not null,
  claim uuid unique,
  expires_at timestamptz,
  answer text,
  saved_at timestamptz,
  check ((answer is null) = (saved_at is null)),
  unique nulls not distinct (owner, topic, facts, candidate, prompt, model),
  check ((topic = 'match') = (candidate is not null) and (candidate is null) = (profile_token is null)),
  check (
    (answer is null and claim is not null and expires_at is not null) or
    (answer is not null and length(trim(answer)) between 120 and 240 and claim is null and expires_at is null)
  )
);
create index insights_history on xauna_private.insights(owner, topic, saved_at desc)
  where candidate is null and answer is not null;
create index insights_candidate on xauna_private.insights(candidate) where candidate is not null;
create index insights_profile on xauna_private.insights(profile_token) where profile_token is not null;
alter table xauna_private.insights enable row level security;
revoke all on xauna_private.insights from public, anon, authenticated, service_role;

create function public.xauna_insight(
  p_owner uuid, p_session uuid, p_topic text, p_facts jsonb, p_candidate uuid,
  p_prompt text, p_model text, p_action text, p_claim uuid, p_text text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  input jsonb;
  my_token uuid;
  result text;
begin
  if not exists (
    select from auth.sessions s
    where s.id = p_session and s.user_id = p_owner
      and (s.not_after is null or s.not_after > statement_timestamp())
  ) then return '{"status":"denied"}'; end if;

  if p_action in ('claim','replay') then
    perform xauna_private.count_action(p_owner, 'insight-request', 60, interval '1 minute');
    if p_action = 'replay' then
      if p_candidate is not null or p_facts is not null or p_topic is null
        or p_topic not in ('style','affection','comfort','tempo','pattern')
        then return '{"status":"denied"}'; end if;
      select answer into result from xauna_private.insights
      where owner = p_owner and topic = p_topic and candidate is null and answer is not null
      order by saved_at desc limit 1;
      if not found then return '{"status":"empty"}'; end if;
      return jsonb_build_object('status','ready','text',result);
    end if;
  elsif p_action = 'release' then
    delete from xauna_private.insights where owner = p_owner and claim = p_claim;
    return '{"status":"pending"}';
  elsif p_action is null or p_action not in ('poll', 'finish') then
    return '{"status":"denied"}';
  end if;

  if p_topic = 'match' and p_candidate is not null and p_facts is null then
    select me.token, jsonb_build_object(
      'kind', 'match',
      'relation', xauna_private.stem_relation(me.profile, recommended.profile),
      'element', (select element from xauna_private.balance(me.profile, recommended.profile)
        where covered > 0 order by covered desc, element limit 1),
      'common', array(select h from generate_series(0,7) h
        where me.profile->'hobbies' @> jsonb_build_array(h)
          and recommended.profile->'hobbies' @> jsonb_build_array(h) order by h)
    ) into my_token, input
    from xauna_private.future_profiles me
    cross join lateral (
      select f.token, f.profile, a.vote is not null and b.vote is not null paired,
        xauna_private.affinity(me.profile,f.profile) + xauna_private.affinity(f.profile,me.profile) score
      from xauna_private.future_profiles f
      left join xauna_private.future_votes a on a.actor=me.token and a.peer=f.token
      left join xauna_private.future_votes b on b.actor=f.token and b.peer=me.token
      where not f.paused and not xauna_private.is_blocked(me.owner,f.owner)
        and f.profile->>'gender' <> me.profile->>'gender'
        and xauna_private.accept_gap(me.profile,f.born-me.born)
        and xauna_private.accept_gap(f.profile,me.born-f.born)
        and coalesce(a.vote,'like')='like' and coalesce(b.vote,'like')='like'
      order by paired desc, score desc, f.token limit 30
    ) recommended
    where me.owner = p_owner and not me.paused and recommended.token = p_candidate;
    if not found then return '{"status":"denied"}'; end if;
  elsif p_topic in ('style','affection','comfort','tempo','pattern') and p_candidate is null
      and p_facts->>'kind' = 'reading'
      and p_facts - array['kind','stem','season','counts'] = '{}'
      and p_facts->'stem' <@ '[0,1,2,3,4,5,6,7,8,9]'::jsonb
      and p_facts->'season' <@ '[0,1,2,3]'::jsonb
      and jsonb_typeof(p_facts->'stem') = 'number' and jsonb_typeof(p_facts->'season') = 'number'
      and jsonb_array_length(p_facts->'counts') = 5
      and p_facts->'counts' <@ '[0,1,2,3,4,5,6,7,8]'::jsonb
      and (p_facts->'counts'->>((p_facts->>'stem')::int / 2))::int > 0
      and (select sum(n::int) from jsonb_array_elements_text(p_facts->'counts') n) in (6,8) then
    input := p_facts;
  else
    return '{"status":"denied"}';
  end if;

  if p_action = 'claim' then
    insert into xauna_private.insights as i
      (owner, topic, facts, profile_token, candidate, prompt, model, claim, expires_at)
    values (p_owner, p_topic, input, my_token, p_candidate, p_prompt, p_model, p_claim,
      clock_timestamp() + interval '30 seconds')
    on conflict (owner, topic, facts, candidate, prompt, model) do update
      set claim = excluded.claim, expires_at = excluded.expires_at
      where i.expires_at <= clock_timestamp();
    if found then
      perform xauna_private.count_action(p_owner, 'insight-generate', 10, interval '1 minute');
      return jsonb_build_object('status','generate','facts',input);
    end if;
  elsif p_action = 'finish' then
    update xauna_private.insights set answer = p_text, saved_at = clock_timestamp(), claim = null, expires_at = null
    where owner = p_owner and claim = p_claim and expires_at > clock_timestamp()
      and topic = p_topic and facts = input and candidate is not distinct from p_candidate
      and prompt = p_prompt and model = p_model
    returning answer into result;
    if not found then return '{"status":"denied"}'; end if;
    return jsonb_build_object('status','ready','text',result);
  end if;

  select answer into result from xauna_private.insights
  where owner = p_owner and topic = p_topic and facts = input
    and candidate is not distinct from p_candidate and prompt = p_prompt and model = p_model;
  if result is null then return '{"status":"pending"}'; end if;
  return jsonb_build_object('status','ready','text',result);
end;
$$;

revoke all on function public.xauna_insight(uuid,uuid,text,jsonb,uuid,text,text,text,uuid,text)
  from public, anon, authenticated, service_role;
grant execute on function public.xauna_insight(uuid,uuid,text,jsonb,uuid,text,text,text,uuid,text) to service_role;

commit;
