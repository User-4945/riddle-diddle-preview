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

// ---------- answer matching ----------
export function normalizeAnswer(text) {
  return String(text ?? '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim().replace(/^(a|an|the)\s+/, '');
}

export function editDistance(a, b) {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

/**
 * Is the guess the answer, or close enough?
 * Returns 'exact', 'typo', 'close' or null.
 *  'typo'  = a spelling away from the answer; the page asks the player which word they meant
 *  - ignores case, punctuation and a leading a/an/the
 *  - tolerates small typos: 1 edit for answers of 5-7 letters, 2 for 8+ letters (none for very short answers)
 *  - accepts the answer inside a short sentence ("it is a clock"), whole words only
 */
export function matchAnswer(guess, answer) {
  const g = normalizeAnswer(guess), a = normalizeAnswer(answer);
  if (!g || !a) return null;
  if (g === a) return 'exact';
  const allowed = a.length <= 4 ? 0 : a.length <= 7 ? 1 : 2;
  if (allowed && editDistance(g, a) <= allowed) return 'typo';
  if (a.length >= 4) {
    const words = g.split(' ');
    const needle = a.split(' ');
    if (words.length <= needle.length + 5) {
      for (let i = 0; i + needle.length <= words.length; i++) {
        if (words.slice(i, i + needle.length).join(' ') === a) return 'close';
      }
    }
  }
  return null;
}
