const { app, BrowserWindow, shell, Menu, ipcMain } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const fs = require('fs');

const SITE = 'https://riddle-diddle-preview.vercel.app';
const SITE_HOST = new URL(SITE).host;
const RELEASES = 'https://github.com/User-4945/riddle-diddle-preview/releases';

// ---------- settings (stored as JSON in the user data folder) ----------
const DEFAULTS = { autoCheck: true, launchAtLogin: false, setupDone: false };
const ICON = path.join(__dirname, 'build', 'icon.png');
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
function readSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(fs.readFileSync(settingsFile(), 'utf8')) }; }
  catch { return { ...DEFAULTS }; }
}
function writeSettings(s) { fs.writeFileSync(settingsFile(), JSON.stringify(s, null, 2)); }

// ---------- windows ----------
let mainWin = null;
const panels = {};

function createMain() {
  mainWin = new BrowserWindow({
    width: 1100, height: 800, minWidth: 380, minHeight: 560,
    title: 'Riddle Diddle',
    icon: ICON,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  mainWin.loadURL(SITE);

  mainWin.webContents.on('did-fail-load', (_e, code, _d, _u, isMainFrame) => {
    if (isMainFrame && code !== -3) mainWin.loadFile(path.join(__dirname, 'offline.html'));
  });

  const isOurs = (url) => { try { return new URL(url).host === SITE_HOST; } catch { return false; } };
  mainWin.webContents.setWindowOpenHandler(({ url }) => {
    if (isOurs(url)) return { action: 'allow' };
    shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWin.webContents.on('will-navigate', (e, url) => {
    if (!isOurs(url) && !url.startsWith('file://')) { e.preventDefault(); shell.openExternal(url); }
  });
  mainWin.on('closed', () => { mainWin = null; });
}

function openPanel(name, title, size) {
  if (panels[name] && !panels[name].isDestroyed()) { panels[name].focus(); return; }
  const win = new BrowserWindow({
    width: size[0], height: size[1], title, resizable: false, minimizable: false,
    parent: mainWin || undefined,
    icon: ICON,
    modal: name === 'setup',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
    },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, `${name}.html`));
  panels[name] = win;
}
const openSettings = () => openPanel('settings', 'Settings', [520, 560]);
const openAbout = () => openPanel('about', 'About Riddle Diddle', [460, 480]);
const openSetup = () => openPanel('setup', 'Welcome to Riddle Diddle', [520, 540]);

// ---------- updates ----------
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = false;
autoUpdater.allowPrerelease = true; // early-access builds are published as prereleases

let updateState = { state: 'idle' };
function pushStatus(s) {
  updateState = s;
  for (const w of BrowserWindow.getAllWindows()) {
    if (!w.isDestroyed()) w.webContents.send('update:status', s);
  }
}

autoUpdater.on('checking-for-update', () => pushStatus({ state: 'checking' }));
autoUpdater.on('update-available', (i) => pushStatus({ state: 'available', version: i.version }));
autoUpdater.on('update-not-available', () => pushStatus({ state: 'none' }));
autoUpdater.on('download-progress', (p) => pushStatus({ state: 'downloading', percent: Math.round(p.percent) }));
autoUpdater.on('update-downloaded', (i) => pushStatus({ state: 'downloaded', version: i.version }));
autoUpdater.on('error', (err) => pushStatus({ state: 'error', message: String((err && err.message) || err).slice(0, 200) }));

async function checkForUpdates() {
  if (!app.isPackaged) {
    pushStatus({ state: 'error', message: 'Updates only work in the installed app, not in development.' });
    return;
  }
  try { await autoUpdater.checkForUpdates(); }
  catch (e) { pushStatus({ state: 'error', message: String(e.message || e).slice(0, 200) }); }
}

ipcMain.handle('info', () => ({
  version: app.getVersion(), electron: process.versions.electron, platform: process.platform,
  site: SITE, releases: RELEASES, update: updateState,
}));
ipcMain.handle('settings:get', () => readSettings());
ipcMain.handle('settings:set', (_e, key, value) => {
  if (!(key in DEFAULTS) || typeof value !== 'boolean') return readSettings();
  const s = { ...readSettings(), [key]: value };
  writeSettings(s);
  if (key === 'launchAtLogin') app.setLoginItemSettings({ openAtLogin: value });
  return s;
});
ipcMain.handle('update:check', () => checkForUpdates());
ipcMain.handle('update:download', async () => {
  // macOS builds are unsigned, so in-place install can't work there; send people to the release page.
  if (process.platform === 'darwin') { shell.openExternal(RELEASES); return; }
  try { await autoUpdater.downloadUpdate(); }
  catch (e) { pushStatus({ state: 'error', message: String(e.message || e).slice(0, 200) }); }
});
// Runs the downloaded installer, then relaunches the app.
// Silent (no wizard) so updates run by themselves, then the app relaunches.
ipcMain.handle('update:install', () => autoUpdater.quitAndInstall(true, true));
ipcMain.handle('open-external', (_e, url) => {
  if (typeof url === 'string' && /^https:\/\//.test(url)) shell.openExternal(url);
});

// ---------- menu ----------
function buildMenu() {
  const isMac = process.platform === 'darwin';
  const appItems = [
    { label: 'About Riddle Diddle', click: openAbout },
    { label: 'Check for Updates…', click: () => { openSettings(); checkForUpdates(); } },
    { label: 'Settings…', accelerator: 'CmdOrCtrl+,', click: openSettings },
    { type: 'separator' },
    isMac ? { role: 'quit' } : { role: 'quit', label: 'Exit' },
  ];
  const template = [
    { label: isMac ? 'Riddle Diddle' : 'File', submenu: appItems },
    { label: 'View', submenu: [
      { label: 'Home', accelerator: 'CmdOrCtrl+H', click: () => mainWin && mainWin.loadURL(SITE) },
      { role: 'reload' }, { role: 'togglefullscreen' }, { type: 'separator' },
      { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' },
    ] },
    { label: 'Help', submenu: [
      { label: 'Report an issue or suggest a feature', click: () => shell.openExternal('https://github.com/User-4945/riddle-diddle-preview/issues/new/choose') },
      { label: 'Release notes', click: () => shell.openExternal(RELEASES) },
      ...(isMac ? [] : [{ type: 'separator' }, { label: 'About Riddle Diddle', click: openAbout }]),
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------- lifecycle ----------
app.whenReady().then(() => {
  buildMenu();
  createMain();
  if (!readSettings().setupDone) setTimeout(openSetup, 1200); // first-run setup
  if (readSettings().autoCheck) setTimeout(checkForUpdates, 5000);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createMain(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
