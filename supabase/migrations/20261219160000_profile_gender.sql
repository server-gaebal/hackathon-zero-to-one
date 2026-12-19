begin;

create table memory_private.profile_genders (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  gender text not null check (gender in ('male','female'))
);
alter table memory_private.profile_genders enable row level security;
revoke all on memory_private.profile_genders from public, anon, authenticated, service_role;

create function public.memory_profile_gender(expected_owner uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := memory_private.require_member(true);
begin
  if me is distinct from expected_owner then raise insufficient_privilege; end if;
  return (select gender from memory_private.profile_genders where owner_id = me);
end;
$$;

create function public.set_memory_profile_gender(expected_owner uuid, selected_gender text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := memory_private.require_member(selected_gender is not null);
begin
  if me is distinct from expected_owner then raise insufficient_privilege; end if;
  if selected_gender is null then
    delete from memory_private.profile_genders where owner_id = me;
  elsif selected_gender in ('male','female') then
    insert into memory_private.profile_genders(owner_id, gender) values (me, selected_gender)
      on conflict (owner_id) do update set gender = excluded.gender;
  else
    raise invalid_parameter_value using message = 'Invalid gender choice';
  end if;
  return selected_gender;
end;
$$;

revoke all on function public.memory_profile_gender(uuid),
  public.set_memory_profile_gender(uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.memory_profile_gender(uuid),
  public.set_memory_profile_gender(uuid,text) to authenticated;

commit;
