#!/usr/bin/env bash
# Builds an unpacked Linux app exactly like a release (asar, fuses, sandbox) and checks that the
# Settings, About and Setup windows really render and their scripts run. Run from the desktop/ folder.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
cp -r "$ROOT"/. "$WORK"/ && rm -rf "$WORK/node_modules" "$WORK/dist"
cat "$ROOT/test/smoke-tail.js" >> "$WORK/main.js"
cd "$WORK"
npm install --silent
npx electron-builder --linux dir --publish never >/dev/null
export SMOKE_OUT="$WORK/smoke.log"; : > "$SMOKE_OUT"
BIN="$(ls "$WORK"/dist/linux-unpacked/ | grep -v -E '\.|chrome|lib|locales|resources' | head -1)"
timeout 90 xvfb-run -a "$WORK/dist/linux-unpacked/$BIN" --disable-gpu --disable-dev-shm-usage || true
cat "$SMOKE_OUT"
VERSION="$(node -p "require('$ROOT/package.json').version")"
node - "$SMOKE_OUT" "$VERSION" <<'JS'
const fs = require('fs');
const lines = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').filter(Boolean);
const version = process.argv[3];
let bad = lines.filter((l) => l.startsWith('FAILLOAD') || l.startsWith('CONSOLE_ERROR'));
const res = Object.fromEntries(lines.filter((l) => l.startsWith('RESULT')).map((l) => { const [, n, ...r] = l.split(' '); return [n, JSON.parse(r.join(' '))]; }));
for (const n of ['settings', 'about', 'setup']) {
  const r = res[n];
  if (!r || !r.h1 || r.text < 100 || r.api !== 'object') bad.push(`window ${n} did not render: ${JSON.stringify(r)}`);
}
for (const n of ['settings', 'about']) if (res[n] && res[n].version !== version) bad.push(`${n}: version shows ${res[n].version}, expected ${version}`);
if (bad.length) { console.error('SMOKE TEST FAILED:\n' + bad.join('\n')); process.exit(1); }
console.log('SMOKE TEST PASSED');
JS
