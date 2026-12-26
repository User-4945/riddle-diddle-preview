-- Riddle Diddle Preview v0.2.3: email/password accounts, synced progress, server-side admin checks.
-- Safe to re-run. Review before applying; it replaces the email-based admin policies.

-- ---------------------------------------------------------------- admins
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

drop policy if exists "admins can read own row" on public.admins;
create policy "admins can read own row" on public.admins
  for select to authenticated using (user_id = (select auth.uid()));
-- No insert/update/delete policies: admins can only be added with SQL / the service role.
revoke all on public.admins from anon;
revoke insert, update, delete on public.admins from authenticated;

-- Seed the existing admin accounts (by e-mail, one time) so they keep working.
insert into public.admins (user_id)
select id from auth.users
where lower(email) in ('sayul2015-2025@hotmail.com', 'sayul24@outlook.com')
on conflict do nothing;

create or replace function public.is_admin()
returns boolean
language sql stable security invoker   -- runs as the caller; RLS lets each user read only their own admins row
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------- admin policies now use is_admin()
drop policy if exists "admins can add riddles" on public.riddles;
drop policy if exists "admins can delete riddles" on public.riddles;
drop policy if exists "moderators can approve riddles" on public.riddles;
drop policy if exists "moderators can read all riddles" on public.riddles;
drop policy if exists "admins can delete scores" on public.scores;

create policy "admins can add riddles" on public.riddles
  for insert to authenticated with check (public.is_admin());
create policy "admins can delete riddles" on public.riddles
  for delete to authenticated using (public.is_admin());
create policy "moderators can approve riddles" on public.riddles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "moderators can read all riddles" on public.riddles
  for select to authenticated using (public.is_admin());
create policy "admins can delete scores" on public.scores
  for delete to authenticated using (public.is_admin());

-- ---------------------------------------------------------------- scores: optional link to an account
alter table public.scores add column if not exists user_id uuid references auth.users(id) on delete set null;
create index if not exists scores_user_id_idx on public.scores(user_id);

drop policy if exists "anyone can add a score" on public.scores;
create policy "anyone can add a score" on public.scores
  for insert to anon, authenticated
  with check (
    points between 0 and 100
    and char_length(name) between 1 and 20
    and (user_id is null or user_id = (select auth.uid()))   -- guests: null; members: only their own id
  );

-- ---------------------------------------------------------------- per-user progress
create table if not exists public.user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 20),
  -- { "2026-12-26": { "id": 12, "pts": 10 }, ... }
  solved jsonb not null default '{}'::jsonb check (jsonb_typeof(solved) = 'object' and octet_length(solved::text) < 200000),
  updated_at timestamptz not null default now()
);
alter table public.user_progress enable row level security;
revoke all on public.user_progress from anon;

drop policy if exists "own progress: read" on public.user_progress;
drop policy if exists "own progress: insert" on public.user_progress;
drop policy if exists "own progress: update" on public.user_progress;
drop policy if exists "own progress: delete" on public.user_progress;
drop policy if exists "admins can read all progress" on public.user_progress;

create policy "own progress: read" on public.user_progress
  for select to authenticated using (user_id = (select auth.uid()));
create policy "own progress: insert" on public.user_progress
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "own progress: update" on public.user_progress
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own progress: delete" on public.user_progress
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "admins can read all progress" on public.user_progress
  for select to authenticated using (public.is_admin());

-- Merge solved days into the caller's progress. Existing days win, so two devices can never overwrite each other.
create or replace function public.merge_progress(p_solved jsonb, p_display_name text default null)
returns public.user_progress
language plpgsql security invoker
set search_path = public
as $$
declare
  v_row public.user_progress;
  v_clean jsonb := '{}'::jsonb;
  k text;
  v jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if jsonb_typeof(p_solved) <> 'object' then raise exception 'solved must be an object'; end if;
  if (select count(*) from jsonb_object_keys(p_solved)) > 4000 then raise exception 'too many entries'; end if;

  for k, v in select * from jsonb_each(p_solved) loop
    if k ~ '^\d{4}-\d{2}-\d{2}$'
       and jsonb_typeof(v->'id') = 'number'
       and jsonb_typeof(v->'pts') = 'number'
       and (v->>'pts')::int between 0 and 100 then
      v_clean := v_clean || jsonb_build_object(k, jsonb_build_object('id', (v->>'id')::bigint, 'pts', (v->>'pts')::int));
    end if;
  end loop;

  insert into public.user_progress (user_id, display_name, solved)
  values (auth.uid(), nullif(left(trim(coalesce(p_display_name, '')), 20), ''), v_clean)
  on conflict (user_id) do update
    set solved = excluded.solved || public.user_progress.solved,
        display_name = coalesce(public.user_progress.display_name, excluded.display_name),
        updated_at = now()
  returning * into v_row;
  return v_row;
end;
$$;
revoke all on function public.merge_progress(jsonb, text) from public, anon;
grant execute on function public.merge_progress(jsonb, text) to authenticated;
