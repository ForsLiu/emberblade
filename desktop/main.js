// The Windows build (BACKLOG 193, SPEC M7 8.): one window showing the same page as the website, from files on this computer.
// Never change ORIGIN or NAME once a build is out: the saves live in %APPDATA%/NAME and belong to ORIGIN; changed, they are lost.
const { app, BrowserWindow, Menu, net, protocol, session } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const SCHEME = 'zhuixing', ORIGIN = `${SCHEME}://game`, NAME = '坠星', APP_ID = 'io.github.forsliu.emberblade';
const PAGE = `${ORIGIN}/index.html?desktop`;
// packed, the built page is beside this file; `electron desktop` in the repository takes it from the build
const ROOT = app.isPackaged ? path.join(__dirname, 'dist') : path.join(__dirname, '..', 'dist');
/** What the page may ask the system for: full screen with its keys, copying an error, keeping the save. */
const ALLOWED = new Set(['fullscreen', 'keyboardLock', 'clipboard-sanitized-write', 'persistent-storage']);

app.setName(NAME);
app.setPath('userData', path.join(app.getPath('appData'), NAME));
app.setAppUserModelId(APP_ID);
app.commandLine.appendSwitch('disable-component-update');
protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let win = null;

/** Only files inside ROOT, only for our own host. */
function serve(request) {
  const url = new URL(request.url);
  let file = null;
  try { file = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname))); } catch { /* a broken address */ }
  if (url.host !== 'game' || !file || !file.startsWith(ROOT + path.sep)) return new Response('', { status: 404 });
  return net.fetch(pathToFileURL(file).toString()).catch(() => new Response('', { status: 404 }));
}

function open() {
  win = new BrowserWindow({
    title: NAME, width: 1280, height: 720, minWidth: 640, minHeight: 360, useContentSize: true, backgroundColor: '#0b0810',
    // Windows takes the icon of the .exe
    ...(process.platform === 'linux' ? { icon: path.join(ROOT, 'icons', 'icon-512.png') } : {}),
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, spellcheck: false },
  });
  const page = win.webContents;
  page.setWindowOpenHandler(() => ({ action: 'deny' }));
  page.on('will-navigate', (e) => { if (e.url !== PAGE) e.preventDefault(); }); // 重新打开 on the error panel loads the same page again
  // In a fight the page asks before it is left; here that question is never shown and the window would just not close
  page.on('will-prevent-unload', (e) => e.preventDefault());
  // Chromium writes localStorage to the disk now and then only; a power cut should cost seconds, not minutes
  const flush = () => page.session.flushStorageData(), timer = setInterval(flush, 5000);
  win.on('close', flush);
  win.on('closed', () => { clearInterval(timer); win = null; });
  void win.loadURL(PAGE);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (!win) return; if (win.isMinimized()) win.restore(); win.focus(); });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    // No menu at all: its shortcuts (Ctrl+W, Ctrl+R, Alt) are skill keys
    Menu.setApplicationMenu(null);
    const ses = session.defaultSession;
    ses.setPermissionRequestHandler((_page, what, done) => done(ALLOWED.has(what)));
    ses.setPermissionCheckHandler((_page, what) => ALLOWED.has(what));
    // The game asks nothing of any server; nothing else gets to either
    ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_what, done) => done({ cancel: true }));
    // Chromium's spell checker would fetch a dictionary at every start, past the line above: without a language there is none to fetch
    ses.setSpellCheckerLanguages([]);
    ses.setSpellCheckerEnabled(false);
    protocol.handle(SCHEME, serve);
    open();
  });
}
