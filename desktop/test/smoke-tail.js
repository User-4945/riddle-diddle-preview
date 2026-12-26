
// ---- smoke harness: appended to a COPY of main.js by test/smoke.sh. Never shipped.
const SMOKE_LOG = (...a) => require('fs').appendFileSync(process.env.SMOKE_OUT, a.join(' ') + '\n');
app.whenReady().then(() => setTimeout(async () => {
  for (const [name, open] of [['settings', openSettings], ['about', openAbout], ['setup', openSetup]]) {
    open();
    const w = panels[name];
    w.webContents.on('did-fail-load', (_e, code, desc) => SMOKE_LOG('FAILLOAD', name, code, desc));
    w.webContents.on('console-message', (_e, level, msg) => { if (level >= 2) SMOKE_LOG('CONSOLE_ERROR', name, msg.slice(0, 200)); });
    await new Promise((r) => setTimeout(r, 2500));
    const info = await w.webContents.executeJavaScript(`JSON.stringify({
      text: document.body.innerText.length,
      h1: !!document.querySelector('h1'),
      version: (document.getElementById('version') || {}).textContent || null,
      api: typeof window.desktop })`).catch((e) => JSON.stringify({ error: e.message }));
    SMOKE_LOG('RESULT', name, info);
    w.destroy();
  }
  app.exit(0);
}, 3000));
