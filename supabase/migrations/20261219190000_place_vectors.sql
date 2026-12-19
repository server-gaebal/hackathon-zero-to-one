begin;

create extension if not exists vector with schema extensions;

create table memory_private.place_vectors (
  kind text not null check (kind in ('region', 'brand', 'building')),
  label text not null check (btrim(label) <> ''),
  alias text not null check (btrim(alias) <> ''),
  embedding extensions.vector(384) not null check (extensions.vector_norm(embedding) > 0),
  primary key (kind, label, alias)
);
alter table memory_private.place_vectors enable row level security;
revoke all on memory_private.place_vectors from public, anon, authenticated, service_role;

create function public.search_place_vectors(query_embedding extensions.vector(384))
returns table (kind text, label text, alias text, similarity double precision)
language plpgsql stable security definer set search_path = '' as $$
begin
  -- PostgreSQL discards the dimension modifier on function arguments.
  if query_embedding is null or extensions.vector_dims(query_embedding) <> 384
     or extensions.vector_norm(query_embedding) = 0 then
    return;
  end if;

  return query
    select best.kind, best.label, best.alias, 1 - best.distance
    from (
      select distinct on (p.kind, p.label) p.kind, p.label, p.alias,
        p.embedding operator(extensions.<=>) query_embedding as distance
      from memory_private.place_vectors p
      order by p.kind, p.label, distance, p.alias
    ) best
    order by best.distance, best.kind, best.label
    limit 12;
end;
$$;
revoke all on function public.search_place_vectors(extensions.vector) from public, service_role;
grant execute on function public.search_place_vectors(extensions.vector) to anon, authenticated;

commit;
