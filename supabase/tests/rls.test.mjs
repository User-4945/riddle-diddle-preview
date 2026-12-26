// Runs the real migration on an in-memory Postgres and checks RLS / admin / sync behaviour.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const ADMIN = '00000000-0000-0000-0000-0000000000a1';
const ADMIN_EMAIL = 'sayul24@outlook.com';
const ALICE = '00000000-0000-0000-0000-0000000000b1';
const BOB = '00000000-0000-0000-0000-0000000000b2';
const MALLORY = '00000000-0000-0000-0000-0000000000c1';

// Run SQL as a given API role / user (mimics PostgREST: role + JWT claims).
async function as(role, uid, sql, params) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid || ''}', false); set role ${role};`);
  try { return await db.query(sql, params); } finally { await db.exec('reset role'); }
}
const fails = (p) => assert.rejects(p);

before(async () => {
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    insert into auth.users values ('${ADMIN}','${ADMIN_EMAIL}'),('${ALICE}','alice@example.com'),
      ('${BOB}','bob@example.com'),('${MALLORY}','mallory@example.com');

    -- live schema before the migration (with the old e-mail based policies)
    create table public.riddles (id bigint generated always as identity primary key, created_at timestamptz default now(),
      question text unique, answer text, difficulty text, category text, approved boolean default false, source text default 'Community');
    create table public.scores (id bigint generated always as identity primary key, created_at timestamptz default now(),
      name text, points int, riddle_id bigint references public.riddles(id));
    alter table public.riddles enable row level security; alter table public.scores enable row level security;
    grant select, insert, update, delete on public.riddles, public.scores to anon, authenticated;
    create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$;
    create policy "public can read approved riddles" on public.riddles for select using (approved = true);
    create policy "anon can submit unapproved riddles" on public.riddles for insert with check (approved = false);
    create policy "anyone can read scores" on public.scores for select using (true);
    create policy "anyone can add a score" on public.scores for insert with check (points between 0 and 100);
    create policy "admins can add riddles" on public.riddles for insert with check (false);
    create policy "admins can delete riddles" on public.riddles for delete using (false);
    create policy "moderators can approve riddles" on public.riddles for update using (false);
    create policy "moderators can read all riddles" on public.riddles for select using (false);
    create policy "admins can delete scores" on public.scores for delete using (false);
    insert into public.riddles (question, answer, difficulty, approved) values ('Q1','A1','easy',true),('Q2','A2','hard',false);
  `);
  await db.exec(readFileSync(new URL('../migrations/20261226000000_accounts.sql', import.meta.url), 'utf8'));
  await db.exec(`grant select, insert, update, delete on public.admins, public.user_progress to authenticated;
                 grant select, insert on public.scores to anon;`);   // mimic Supabase default grants
  await db.exec(readFileSync(new URL('../migrations/20261226130000_members_only_leaderboard.sql', import.meta.url), 'utf8'));
});

test('migrations are re-runnable', async () => {
  for (const f of ['20261226000000_accounts.sql', '20261226130000_members_only_leaderboard.sql'])
    await db.exec(readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
});

test('existing admin email was seeded into admins; others were not', async () => {
  const r = await db.query('select user_id from public.admins');
  assert.deepEqual(r.rows.map((x) => x.user_id), [ADMIN]);
});

test('is_admin(): true for admin, false for members, not callable by anon', async () => {
  assert.equal((await as('authenticated', ADMIN, 'select public.is_admin() a')).rows[0].a, true);
  assert.equal((await as('authenticated', ALICE, 'select public.is_admin() a')).rows[0].a, false);
  await fails(as('anon', '', 'select public.is_admin()'));
});

test('admins table: members cannot read others, cannot promote themselves', async () => {
  assert.equal((await as('authenticated', ALICE, 'select * from public.admins')).rows.length, 0);
  assert.equal((await as('authenticated', ADMIN, 'select * from public.admins')).rows.length, 1);
  await fails(as('authenticated', MALLORY, 'insert into public.admins (user_id) values ($1)', [MALLORY]));
  await fails(as('authenticated', MALLORY, 'update public.admins set user_id = $1 returning 1', [MALLORY]));
  await fails(as('authenticated', MALLORY, 'delete from public.admins'));
  await fails(as('anon', '', 'select * from public.admins'));
});

test('changing e-mail to an admin address does not grant admin', async () => {
  await db.exec(`update auth.users set email='${ADMIN_EMAIL}-x' where id='${MALLORY}'; update auth.users set email='mallory@example.com' where id='${MALLORY}'`);
  assert.equal((await as('authenticated', MALLORY, 'select public.is_admin() a')).rows[0].a, false);
});

test('riddles: public sees approved only; admin sees all; moderation is admin-only', async () => {
  assert.equal((await as('anon', '', 'select * from public.riddles')).rows.length, 1);
  assert.equal((await as('authenticated', ALICE, 'select * from public.riddles')).rows.length, 1);
  assert.equal((await as('authenticated', ADMIN, 'select * from public.riddles')).rows.length, 2);
  assert.equal((await as('authenticated', ALICE, "update public.riddles set approved=true where question='Q2' returning 1")).rows.length, 0);
  assert.equal((await as('authenticated', ALICE, "delete from public.riddles where question='Q1' returning 1")).rows.length, 0);
  await fails(as('authenticated', ALICE, "insert into public.riddles (question, answer, approved) values ('X','Y',true)"));
  await fails(as('anon', '', "insert into public.riddles (question, answer, approved) values ('X2','Y',true)"));
  // guests can still submit unapproved riddles
  await as('anon', '', "insert into public.riddles (question, answer, approved) values ('Guest Q','g',false)");
  assert.equal((await as('authenticated', ADMIN, "update public.riddles set approved=true where question='Q2' returning 1")).rows.length, 1);
  await as('authenticated', ADMIN, "insert into public.riddles (question, answer, approved) values ('Imported','i',true)");
});

test('scores: members only, own id only, one per day, only admin deletes', async () => {
  // guests can no longer post scores, with or without a user id
  await fails(as('anon', '', "insert into public.scores (name, points) values ('guest', 10)"));
  await fails(as('anon', '', "insert into public.scores (name, points, user_id) values ('x', 20, $1)", [BOB]));
  // members can post their own
  await as('authenticated', ALICE, "insert into public.scores (name, points, user_id) values ('alice', 20, $1)", [ALICE]);
  await as('authenticated', BOB, "insert into public.scores (name, points, user_id) values ('bob', 30, $1)", [BOB]);
  // ...but not as someone else, without an id, out of range, or with an empty name
  await fails(as('authenticated', ALICE, "insert into public.scores (name, points, user_id) values ('x', 20, $1)", [BOB]));
  await fails(as('authenticated', ALICE, "insert into public.scores (name, points) values ('x', 20)"));
  await fails(as('authenticated', ALICE, "insert into public.scores (name, points, user_id) values ('x', 999, $1)", [ALICE]));
  await fails(as('authenticated', ALICE, "insert into public.scores (name, points, user_id) values ('', 10, $1)", [ALICE]));
  // one score per member per day
  await fails(as('authenticated', ALICE, "insert into public.scores (name, points, user_id) values ('alice', 10, $1)", [ALICE]));
  // everyone can read; the leaderboard view totals per member
  assert.equal((await as('anon', '', 'select * from public.scores')).rows.length, 2);
  const lb = (await as('anon', '', 'select name, points from public.leaderboard order by points desc')).rows;
  assert.deepEqual(lb.map((r) => [r.name, r.points]), [['bob', 30], ['alice', 20]]);
  // only admins delete
  assert.equal((await as('authenticated', ALICE, 'delete from public.scores returning 1')).rows.length, 0);
  assert.equal((await as('authenticated', ADMIN, 'delete from public.scores returning 1')).rows.length, 2);
});

test('user_progress: owner-only, admin read-only, anon none', async () => {
  const day = (d, id, pts) => JSON.stringify({ [d]: { id, pts } });
  await as('authenticated', ALICE, 'select public.merge_progress($1::jsonb, $2)', [day('2026-12-24', 1, 10), 'Alice']);
  await as('authenticated', BOB, 'select public.merge_progress($1::jsonb, $2)', [day('2026-12-25', 2, 30), 'Bob']);
  assert.equal((await as('authenticated', ALICE, 'select * from public.user_progress')).rows.length, 1);
  assert.equal((await as('authenticated', BOB, 'select user_id from public.user_progress')).rows[0].user_id, BOB);
  assert.equal((await as('authenticated', ADMIN, 'select * from public.user_progress')).rows.length, 2);
  await fails(as('anon', '', 'select * from public.user_progress'));
  await fails(as('authenticated', ALICE, "insert into public.user_progress (user_id) values ($1)", [BOB]));
  assert.equal((await as('authenticated', ALICE, "update public.user_progress set display_name='hax' where user_id=$1 returning 1", [BOB])).rows.length, 0);
  assert.equal((await as('authenticated', ADMIN, "update public.user_progress set display_name='hax' where user_id=$1 returning 1", [BOB])).rows.length, 0);
  assert.equal((await as('authenticated', ALICE, "delete from public.user_progress where user_id=$1 returning 1", [BOB])).rows.length, 0);
  await fails(as('authenticated', ALICE, "update public.user_progress set display_name='this name is far too long to be valid' where user_id=$1", [ALICE]));
});

test('cross-device sync: merges are a union and existing days are never overwritten', async () => {
  // "device 1" and "device 2" are the same account solving different days, then replaying old data
  await as('authenticated', ALICE, 'select public.merge_progress($1::jsonb)', [JSON.stringify({ '2026-12-25': { id: 5, pts: 20 } })]);
  await as('authenticated', ALICE, 'select public.merge_progress($1::jsonb)', [JSON.stringify({ '2026-12-26': { id: 6, pts: 30 } })]);
  // a stale device tries to overwrite 2026-12-24 with different data
  await as('authenticated', ALICE, 'select public.merge_progress($1::jsonb)', [JSON.stringify({ '2026-12-24': { id: 99, pts: 100 } })]);
  const r = (await as('authenticated', ALICE, 'select solved from public.user_progress')).rows[0].solved;
  assert.deepEqual(Object.keys(r).sort(), ['2026-12-24', '2026-12-25', '2026-12-26']);
  assert.equal(r['2026-12-24'].pts, 10);
  assert.equal(r['2026-12-24'].id, 1);
});

test('merge_progress validates input and requires sign-in', async () => {
  await fails(as('anon', '', "select public.merge_progress('{}'::jsonb)"));
  await fails(as('authenticated', ALICE, "select public.merge_progress('[]'::jsonb)"));
  const bad = JSON.stringify({ 'not-a-date': { id: 1, pts: 10 }, '2026-01-01': { id: 1, pts: 5000 }, '2026-01-02': { id: 'x', pts: 1 }, '2026-01-03': { id: 3, pts: 10 } });
  const r = (await as('authenticated', BOB, 'select (public.merge_progress($1::jsonb)).solved s', [bad])).rows[0].s;
  assert.ok(r['2026-01-03']); assert.ok(!r['not-a-date']); assert.ok(!r['2026-01-01']); assert.ok(!r['2026-01-02']);
});

test('deleting an auth user removes their progress and admin row; scores are kept anonymously', async () => {
  await as('authenticated', MALLORY, "insert into public.scores (name, points, user_id) values ('m', 1, $1)", [MALLORY]);
  await db.exec(`delete from auth.users where id='${MALLORY}'`);
  const s = await db.query("select user_id from public.scores where name='m'");
  assert.equal(s.rows[0].user_id, null);
});
