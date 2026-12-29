-- Public profiles are opt-in. Email and provider tokens are never stored here.
create schema if not exists runium_private;
revoke all on schema runium_private from public, anon, authenticated;
grant usage on schema runium_private to authenticated;

create table public.runium_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9][a-z0-9_-]{1,28}[a-z0-9]$'),
  display_name text not null check (char_length(display_name) between 1 and 80),
  avatar_url text check (avatar_url is null or (char_length(avatar_url) <= 2048 and
    avatar_url ~ '^https://(avatars[.]githubusercontent[.]com|([a-z0-9-]+[.])*googleusercontent[.]com)(/[^[:space:]]*)?$')),
  created_at timestamptz not null default now()
);
alter table public.runium_profiles enable row level security;
revoke all on public.runium_profiles from public, anon, authenticated;
grant select (username, display_name, avatar_url, created_at) on public.runium_profiles to anon, authenticated;
create policy public_profile_read on public.runium_profiles for select to anon, authenticated using (true);

-- Only this function writes profiles. The owner is always derived from the session.
create function runium_private.save_profile(p_username text, p_display_name text, p_avatar_url text)
returns table(username text, display_name text, avatar_url text, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null or coalesce(auth.jwt()->>'is_anonymous', 'false') = 'true' then
    raise exception 'Sign in to publish a profile' using errcode = '42501';
  end if;
  return query
    insert into public.runium_profiles as p (user_id, username, display_name, avatar_url)
    values (owner_id, p_username, p_display_name, p_avatar_url)
    on conflict (user_id) do update set username = excluded.username,
      display_name = excluded.display_name, avatar_url = excluded.avatar_url
    returning p.username, p.display_name, p.avatar_url, p.created_at;
end;
$$;
create function runium_private.my_profile()
returns table(username text, display_name text, avatar_url text, created_at timestamptz)
language sql security definer set search_path = '' as $$
  select p.username, p.display_name, p.avatar_url, p.created_at
  from public.runium_profiles p where p.user_id = (select auth.uid());
$$;
revoke all on function runium_private.save_profile(text,text,text), runium_private.my_profile() from public, anon, authenticated;
grant execute on function runium_private.save_profile(text,text,text), runium_private.my_profile() to authenticated;

-- PostgREST exposes invoker wrappers only.
create function public.save_runium_profile(p_username text, p_display_name text, p_avatar_url text)
returns table(username text, display_name text, avatar_url text, created_at timestamptz)
language sql security invoker set search_path = '' as $$
  select * from runium_private.save_profile(p_username, p_display_name, p_avatar_url);
$$;
create function public.my_runium_profile()
returns table(username text, display_name text, avatar_url text, created_at timestamptz)
language sql security invoker set search_path = '' as $$
  select * from runium_private.my_profile();
$$;
revoke all on function public.save_runium_profile(text,text,text), public.my_runium_profile() from public, anon, authenticated;
grant execute on function public.save_runium_profile(text,text,text), public.my_runium_profile() to authenticated;
