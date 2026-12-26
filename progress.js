// Pure helpers for progress (no browser or network access, so they can be unit tested).
export const POINTS = { easy: 10, medium: 20, hard: 30, unknown: 10 };
export const pointsFor = (difficulty) => POINTS[difficulty] ?? 10;

const DAY = 86400000;
const dayNum = (iso) => Math.floor(Date.parse(iso) / DAY);

/** Read guest progress from a Storage-like object: keys "solved-YYYY-MM-DD" -> riddle id. */
export function readGuestSolved(storage) {
  const out = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    const m = /^solved-(\d{4}-\d{2}-\d{2})$/.exec(key || '');
    if (m) {
      const id = Number(storage.getItem(key));
      if (Number.isFinite(id)) out[m[1]] = { id, pts: null };
    }
  }
  return out;
}

/** Fill unknown points (guest days) using a lookup of riddle id -> difficulty. */
export function withPoints(solved, difficultyById) {
  const out = {};
  for (const [day, v] of Object.entries(solved)) {
    out[day] = { id: v.id, pts: v.pts ?? pointsFor(difficultyById[v.id]) };
  }
  return out;
}

/** Union of two progress maps; entries in `existing` win (mirrors the SQL merge). */
export function mergeSolved(existing, incoming) {
  return { ...incoming, ...existing };
}

export function totalPoints(solved) {
  return Object.values(solved).reduce((n, v) => n + (v.pts || 0), 0);
}

/** Current streak: consecutive solved days ending today (or yesterday, so today is still open). */
export function currentStreak(solved, todayIso) {
  const days = new Set(Object.keys(solved).map(dayNum));
  let d = dayNum(todayIso);
  if (!days.has(d)) d -= 1;
  let n = 0;
  while (days.has(d)) { n++; d--; }
  return n;
}

export function bestStreak(solved) {
  const days = [...new Set(Object.keys(solved).map(dayNum))].sort((a, b) => a - b);
  let best = 0, run = 0, prev = null;
  for (const d of days) {
    run = prev !== null && d === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export function defaultDisplayName(email) {
  const base = String(email || 'player').split('@')[0].replace(/[^\p{L}\p{N}_ .-]/gu, '').trim();
  return (base || 'player').slice(0, 20);
}
