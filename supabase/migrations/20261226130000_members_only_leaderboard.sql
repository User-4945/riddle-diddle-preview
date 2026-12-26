-- v0.2.4: the leaderboard is for signed-in members only, one score per member per day.

drop policy if exists "anyone can add a score" on public.scores;
drop policy if exists "members can add their own score" on public.scores;
create policy "members can add their own score" on public.scores
  for insert to authenticated
  with check (
    points between 0 and 100
    and char_length(name) between 1 and 20
    and user_id = (select auth.uid())      -- must belong to the caller; guests (anon) can no longer insert
  );
revoke insert on public.scores from anon;

-- One leaderboard entry per member per (UTC) day, which matches the daily challenge.
create unique index if not exists scores_one_per_member_per_day
  on public.scores (user_id, ((created_at at time zone 'UTC')::date))
  where user_id is not null;

-- Leaderboard = total points per member. Runs as the caller, so it only exposes what scores already exposes.
create or replace view public.leaderboard with (security_invoker = true) as
  select user_id,
         (array_agg(name order by created_at desc))[1] as name,
         sum(points)::int as points,
         count(*)::int as days_solved,
         max(created_at) as last_scored
  from public.scores
  where user_id is not null
  group by user_id;
grant select on public.leaderboard to anon, authenticated;
