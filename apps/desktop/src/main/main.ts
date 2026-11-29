import { app, BrowserWindow, ipcMain, session } from 'electron';
import * as path from 'node:path';
import { IPC_PING, type PingResult } from '../shared/contracts';

/**
 * APP-00 official Main process.
 * Security baseline reused from WP-01 (verified): contextIsolation + sandbox +
 * nodeIntegration:false, strict sender/frame allowlisting, navigation deny-by-default,
 * new-window deny-by-default, dev/prod CSP, no CDP in production.
 * No test hooks, no utility worker, no arbitrary file/shell capability.
 */

// Electron Forge VitePlugin replaces these identifiers at build time.
// They are compile-time globals, not process.env entries.
declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string | undefined;
declare const MAIN_WINDOW_VITE_NAME: string;

const START_TS = Date.now();
let mainWindow: BrowserWindow | null = null;
let mainWebContentsId: number | null = null;

function log(event: string, detail?: unknown): void {
  // No env vars / absolute paths / sensitive data in logs.
  console.log(`[APP00] ${JSON.stringify({ event, detail })}`);
}

// CDP / remote debugging: DEV ONLY. Packaged production NEVER opens a debug port,
// even if a CDP.flag file is present (prevents debug exposure in shipped app).
try {
  const fs = require('node:fs');
  const cdpFlag = path.join(process.cwd(), 'CDP.flag');
  if (!app.isPackaged && fs.existsSync(cdpFlag)) {
    const port = fs.readFileSync(cdpFlag, 'utf8').trim() || '9333';
    app.commandLine.appendSwitch('remote-debugging-port', port);
    log('CDP_DEV_ENABLED', { port });
  } else if (app.isPackaged) {
    log('CDP_DISABLED_IN_PRODUCTION');
  }
} catch { /* ignore flag read failures */ }

/** Packaged: only this app's own file:// renderer. Dev: only the injected dev server origin. */
function allowedOrigins(): Set<string> {
  const set = new Set<string>();
  if (app.isPackaged) {
    set.add('file://');
  } else {
    const devUrl = MAIN_WINDOW_VITE_DEV_SERVER_URL;
    if (devUrl) {
      try { set.add(new URL(devUrl).origin); } catch { /* ignore */ }
    }
  }
  return set;
}

/** Strict check: only this app's own packaged index.html counts as an acceptable file:// sender. */
function isOwnFileUrl(url: string): boolean {
  if (!url.startsWith('file://')) return false;
  try {
    const norm = (p: string) => {
      let s = decodeURIComponent(p).replace(/\\/g, '/').toLowerCase();
      if (/^\/[a-z]:/.test(s)) s = s.slice(1);
      return s;
    };
    const incoming = norm(new URL(url).pathname);
    const own = norm(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`));
    return incoming === own;
  } catch { return false; }
}

/** Reject null senderFrame, subframes, foreign webContents, and non-allowlisted origins. */
function isTrustedSender(event: Electron.IpcMainInvokeEvent): boolean {
  try {
    const wc = event.sender;
    if (!wc || wc.isDestroyed()) return false;
    if (mainWebContentsId === null || wc.id !== mainWebContentsId) return false;
    const frame = event.senderFrame;
    if (!frame || frame !== wc.mainFrame) return false;
    const url = frame.url || '';
    let origin = '';
    try { origin = new URL(url).origin; } catch { origin = ''; }
    return allowedOrigins().has(origin) || isOwnFileUrl(url);
  } catch {
    return false;
  }
}

/** Dev CSP allows only the injected Vite origin (HMR). Prod CSP is strict. */
function installCsp(): void {
  const isDev = !app.isPackaged;
  const devOrigin = (() => {
    try { return new URL(process.env['MAIN_WINDOW_VITE_DEV_SERVER_URL'] || '').origin; }
    catch { return 'http://127.0.0.1:5188'; }
  })();
  const devWs = devOrigin.replace(/^http/, 'ws');
  const devCsp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-eval' 'unsafe-inline' ${devOrigin}`,
    "style-src 'self' 'unsafe-inline'",
    `connect-src 'self' ${devOrigin} ${devWs}`,
    "img-src 'self' data:",
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'"
  ].join('; ');
  const prodCsp = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "connect-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'"
  ].join('; ');
  const policy = isDev ? devCsp : prodCsp;
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [policy] }
    });
  });
  log('CSP_INSTALLED', { mode: isDev ? 'dev' : 'production' });
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1024,
    height: 720,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true
    }
  });
  mainWebContentsId = mainWindow.webContents.id;

  mainWindow.webContents.on('did-fail-load', (_e, errorCode, errorDescription) => {
    log('DID_FAIL_LOAD', { errorCode, errorDescription });
  });
  mainWindow.webContents.on('render-process-gone', (_e, details) => log('RENDER_PROCESS_GONE', details));
  mainWindow.webContents.on('preload-error', (_e, preloadPath) => log('PRELOAD_ERROR', { preloadPath }));
  mainWindow.webContents.once('did-finish-load', () => {
    log('DID_FINISH_LOAD', { elapsed_ms: Date.now() - START_TS });
  });

  const devUrl = process.env['MAIN_WINDOW_VITE_DEV_SERVER_URL'];
  const rendererHtml = app.isPackaged
    ? path.join(__dirname, `../renderer/${process.env['MAIN_WINDOW_VITE_NAME'] ?? 'main_window'}/index.html`)
    : path.join(app.getAppPath(), 'index.html');
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(rendererHtml);
  }

  const navAllowed = (url: string) => {
    let origin = '';
    try { origin = new URL(url).origin; } catch { /* ignore */ }
    return allowedOrigins().has(origin) || isOwnFileUrl(url);
  };
  mainWindow.webContents.on('will-navigate', (navEvent, url) => {
    if (!navAllowed(url)) { navEvent.preventDefault(); log('NAVIGATION_BLOCKED'); }
  });
  (mainWindow.webContents as unknown as {
    on: (ev: string, cb: (e: { preventDefault(): void }, url: string) => void) => void
  }).on('will-frame-navigate', (navEvent, url) => {
    if (!navAllowed(url)) { navEvent.preventDefault(); log('FRAME_NAVIGATION_BLOCKED'); }
  });

  // Deny ALL new windows; no shell.openExternal escape hatch in APP-00.
  mainWindow.webContents.setWindowOpenHandler(() => {
    log('NEW_WINDOW_BLOCKED');
    return { action: 'deny' };
  });

  // Surface renderer [APP00] diagnostics to stdout for packaged-run verification.
  mainWindow.webContents.on('console-message', (_e, _level, message) => {
    if (message.startsWith('[APP00]')) log('RENDERER', message.slice('[APP00]'.length));
  });

  mainWindow.on('closed', () => { mainWindow = null; mainWebContentsId = null; });
}

function registerIpc(): void {
  ipcMain.handle(IPC_PING, async (event): Promise<PingResult> => {
    if (!isTrustedSender(event)) {
      log('IPC_SENDER_REJECTED', { channel: IPC_PING });
      return { ok: false, echo: 'rejected', platform: '' };
    }
    return { ok: true, echo: 'pong', platform: process.platform };
  });
  // No other ipcMain.handle exists — every unknown channel is rejected by Electron.
}

app.whenReady().then(() => {
  installCsp();
  registerIpc();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
