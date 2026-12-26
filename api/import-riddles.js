// Admin-only: fetches up to 50 riddles from API Ninjas and saves the new ones
// to the database as approved. The caller must send their Supabase session token.
// API_NINJAS_KEY is read from the environment; it is never sent to the browser.
const SUPABASE_URL = 'https://kvnadhknocxbcbiyobil.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt2bmFkaGtub2N4YmNiaXlvYmlsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgyMTgwNzAsImV4cCI6MjExMzc5NDA3MH0.TOhkJGIEFTQ80AosYDTMdACmE2TIE1ysoJWUarzE6yg';
const BATCH_SIZE = 50;     // riddles per click
const MAX_ATTEMPTS = 120;  // stop after this many API calls, in case of duplicates
const DELAY_MS = 150;      // pause between API calls

const sleep = ms => new Promise(r => setTimeout(r, ms));

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Log in first' });

  // Ask the database whether this token belongs to an admin (public.is_admin(), backed by the admins table).
  const adminRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_admin`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (adminRes.status === 401) return res.status(401).json({ error: 'Session expired. Log in again.' });
  if (!adminRes.ok) return res.status(502).json({ error: 'Could not verify admin access' });
  if ((await adminRes.json()) !== true) return res.status(403).json({ error: 'Not an admin account' });

  const key = process.env.API_NINJAS_KEY;
  if (!key) return res.status(500).json({ error: 'API_NINJAS_KEY is not set in Vercel' });

  // Collect riddles, skipping repeats within this batch
  const seen = new Set();
  const rows = [];
  let attempts = 0;
  while (rows.length < BATCH_SIZE && attempts < MAX_ATTEMPTS) {
    attempts++;
    let riddle;
    try {
      const r = await fetch('https://api.api-ninjas.com/v1/riddles', { headers: { 'X-Api-Key': key } });
      if (!r.ok) break;
      const data = await r.json();
      riddle = Array.isArray(data) ? data[0] : null;
    } catch (err) {
      break;
    }
    if (!riddle || !riddle.question || !riddle.answer) break;
    const question = String(riddle.question).trim();
    if (seen.has(question)) continue;
    seen.add(question);
    rows.push({
      question,
      answer: String(riddle.answer).trim(),
      difficulty: 'unknown',
      category: 'api',
      approved: true,
      source: 'API Ninjas',
    });
    await sleep(DELAY_MS);
  }

  if (rows.length === 0) {
    return res.status(502).json({ error: 'The riddle service returned nothing. Try again later.' });
  }

  // Save the new riddles; questions already in the database are skipped
  const insertRes = await fetch(`${SUPABASE_URL}/rest/v1/riddles?on_conflict=question`, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=ignore-duplicates,return=representation',
    },
    body: JSON.stringify(rows),
  });
  if (!insertRes.ok) {
    const detail = await insertRes.text();
    return res.status(502).json({ error: 'Could not save riddles', detail: detail.slice(0, 200) });
  }
  const saved = await insertRes.json();

  return res.status(200).json({
    fetched: rows.length,
    saved: saved.length,
    skipped: rows.length - saved.length,
  });
};
