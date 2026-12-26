begin;

-- Share the dashboard's aggregate query without granting the bot user access.
create function public.xauna_monitor_counts() returns jsonb
language sql stable security definer set search_path = '' as $$
  with memories as (
    select owner_id from public.memory_letters
    where answers->>'matchVersion' = '2'
      and exists (select 1 from public.memory_schedule where expires_at > now())
  ), crushes as (
    select id from xauna_private.marks
    where kind = 'crush' and expires_at > now() and not paused
  ), profiles as (
    select * from xauna_private.future_profiles where not paused
  ), registrations as (
    select 'reunion' kind, owner_id person from memories
    union all select 'crush', id from crushes
    union all select 'future', token from profiles
  ), pairs as (
    select 'reunion' kind, first_id x, second_id y from memory_private.rooms
    where not closed and first_yes and second_yes
      and first_id in (select owner_id from memories) and second_id in (select owner_id from memories)
    union all
    select 'crush', first_id, second_id from xauna_private.rooms
    where not closed and first_yes and second_yes
      and first_id in (select id from crushes) and second_id in (select id from crushes)
    union all
    select 'future', a.actor, a.peer from xauna_private.future_votes a
      join xauna_private.future_votes b on b.actor=a.peer and b.peer=a.actor
      join profiles p on p.token=a.actor join profiles q on q.token=a.peer
    where a.vote='like' and b.vote='like' and a.actor<a.peer
      and not xauna_private.is_blocked(p.owner,q.owner)
      and p.profile->>'gender' <> q.profile->>'gender'
      and xauna_private.accept_gap(p.profile,q.born-p.born)
      and xauna_private.accept_gap(q.profile,p.born-q.born)
  ), participants as (
    select kind,x from pairs union select kind,y from pairs
  )
  select jsonb_object_agg(k, jsonb_build_object(
    'registered', (select count(*) from registrations where kind=k),
    'matched', (select count(*) from participants where kind=k),
    'pairs', (select count(*) from pairs where kind=k)
  )) from unnest(array['reunion','crush','future']) k;
$$;
revoke all on function public.xauna_monitor_counts() from public, anon, authenticated;
grant execute on function public.xauna_monitor_counts() to service_role;

create or replace function public.xauna_dashboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  viewer uuid := xauna_private.active_member();
begin
  if not exists (
    select 1 from auth.users u join auth.identities i on i.user_id = u.id
    where u.id = viewer and u.email_confirmed_at is not null
      and lower(u.email) = 'xauna.connect@gmail.com'
      and i.provider = 'google' and lower(i.identity_data->>'email') = lower(u.email)
      and i.identity_data->>'email_verified' = 'true'
  ) then
    raise insufficient_privilege using message = 'Dashboard access denied';
  end if;

  return public.xauna_monitor_counts();
end $$;

commit;
