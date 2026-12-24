begin;

-- Anonymous postcards on 소식마루. Readable by every visitor for 30 days.
-- owner_hash comes from a random key kept in the author's browser, not an account.
create table xauna_private.postcards (
  id bigint generated always as identity primary key,
  owner_hash bytea not null,
  topic smallint not null check (topic between 0 and 4),
  mood smallint not null check (mood between 0 and 4),
  sticker smallint not null check (sticker between 0 and 5),
  message text not null check (char_length(message) between 1 and 280),
  created_at timestamptz not null default clock_timestamp()
);
create index postcards_owner on xauna_private.postcards(owner_hash, created_at);
create index postcards_age on xauna_private.postcards(created_at);
create table xauna_private.postcard_flags (
  card_id bigint not null references xauna_private.postcards(id) on delete cascade,
  visitor_hash bytea not null,
  created_at timestamptz not null default clock_timestamp(),
  primary key (card_id, visitor_hash)
);
-- Only the web server may call the function below. It limits requests by address first, which
-- the database cannot: anyone can make up a new key. A secret of its own keeps the service
-- key, which opens every table, out of that server. No row: postcards are closed.
create table xauna_private.postcard_server (
  singleton boolean primary key default true check (singleton),
  secret_hash bytea not null
);
alter table xauna_private.postcard_server enable row level security;
alter table xauna_private.postcards enable row level security;
alter table xauna_private.postcard_flags enable row level security;
revoke all on xauna_private.postcards, xauna_private.postcard_flags, xauna_private.postcard_server from public, anon, authenticated, service_role;

create function public.xauna_postcards(secret text, op text, visitor text, input jsonb default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me bytea;
  target bigint;
begin
  if secret is null or not exists (
    select from xauna_private.postcard_server s where s.secret_hash = sha256(convert_to(secret, 'UTF8'))
  ) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if visitor is null or visitor !~ '^[0-9a-f]{32}$' then
    raise exception 'Invalid key' using errcode = '22023';
  end if;
  me := sha256(convert_to(visitor, 'UTF8'));

  if op = 'list' then
    return jsonb_build_object('rows', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.id desc), '[]'::jsonb) from (
        select c.id, c.topic, c.mood, c.message, c.sticker,
          floor(extract(epoch from c.created_at) * 1000)::bigint as created, c.owner_hash = me as mine
        from xauna_private.postcards c
        where c.created_at > now() - interval '30 days'
          and c.id < coalesce((input->>'before')::bigint, 9223372036854775807)
          and ((input->>'topic') is null or c.topic = (input->>'topic')::smallint)
          and ((input->>'mine')::boolean is not true or c.owner_hash = me)
        order by c.id desc limit 20
      ) t));
  elsif op = 'publish' then
    perform pg_advisory_xact_lock(hashtextextended('xauna-card:' || encode(me,'hex'), 0));
    if exists (select from xauna_private.postcards c
      where c.owner_hash = me and c.created_at > clock_timestamp() - interval '5 seconds') then
      return '{"error":"slow"}'::jsonb;
    end if;
    insert into xauna_private.postcards(owner_hash, topic, mood, sticker, message) values (
      me, (input->>'topic')::smallint, (input->>'mood')::smallint, (input->>'sticker')::smallint, btrim(input->>'message'));
    return '{"changed":true}'::jsonb;
  end if;

  target := (input->>'id')::bigint;
  if op = 'delete' then
    delete from xauna_private.postcards where id = target and owner_hash = me;
    if found then return '{"changed":true}'::jsonb; end if;
  elsif op = 'report' then
    insert into xauna_private.postcard_flags(card_id, visitor_hash)
      select id, me from xauna_private.postcards where id = target on conflict do nothing;
    if exists (select from xauna_private.postcards where id = target) then return '{"reported":true}'::jsonb; end if;
  else
    raise exception 'Unknown action' using errcode = '22023';
  end if;
  return '{"error":"missing"}'::jsonb;
end;
$$;
revoke all on function public.xauna_postcards(text,text,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.xauna_postcards(text,text,text,jsonb) to anon;

select cron.schedule('xauna-postcards','37 * * * *',
  $$delete from xauna_private.postcards where created_at <= now() - interval '30 days'$$);

commit;
