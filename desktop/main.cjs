const { app, BrowserWindow, Menu, shell } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const WEB_ROOT = path.join(__dirname, 'web');
const ICON_PATH = path.join(__dirname, 'build', 'icon.png');
const PREFERRED_PORT = 43123;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

let server = null;
let serverUrl = '';
let mainWindow = null;

function isTrustedAuthUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const h = u.hostname.toLowerCase();
    return (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === 'accounts.google.com' ||
      h.endsWith('.firebaseapp.com') ||
      h.endsWith('.web.app')
    );
  } catch {
    return false;
  }
}

function startLocalStaticServer() {
  return new Promise((resolve, reject) => {
    const requestHandler = (req, res) => {
      try {
        const parsed = new URL(req.url || '/', 'http://localhost');
        let relPath = decodeURIComponent(parsed.pathname);
        if (relPath === '/' || !relPath) relPath = '/index.html';

        const safeTarget = path.normalize(path.join(WEB_ROOT, relPath));
        const withinRoot =
          safeTarget === WEB_ROOT || safeTarget.startsWith(WEB_ROOT + path.sep);

        let filePath = withinRoot && fs.existsSync(safeTarget) && fs.statSync(safeTarget).isFile()
          ? safeTarget
          : path.join(WEB_ROOT, 'index.html');

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        res.writeHead(200, {
          'Content-Type': contentType,
          'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
          'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable',
        });
        fs.createReadStream(filePath).pipe(res);
      } catch {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Internal server error');
      }
    };

    const srv = http.createServer(requestHandler);
    srv.once('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        const fallbackSrv = http.createServer(requestHandler);
        fallbackSrv.once('error', reject);
        fallbackSrv.listen(0, '127.0.0.1', () => {
          const addr = fallbackSrv.address();
          server = fallbackSrv;
          resolve(`http://localhost:${addr.port}`);
        });
      } else {
        reject(err);
      }
    });

    srv.listen(PREFERRED_PORT, '127.0.0.1', () => {
      const addr = srv.address();
      server = srv;
      resolve(`http://localhost:${addr.port}`);
    });
  });
}

function createWindow(appUrl) {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 390,
    minHeight: 660,
    center: true,
    backgroundColor: '#F4F6FA',
    autoHideMenuBar: true,
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isTrustedAuthUrl(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 680,
          center: true,
          autoHideMenuBar: true,
          parent: mainWindow,
          icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }

    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.loadURL(appUrl);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    serverUrl = await startLocalStaticServer();
    createWindow(serverUrl);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0 && serverUrl) {
        createWindow(serverUrl);
      }
    });
  });

  app.on('window-all-closed', () => {
    if (server) {
      server.close();
      server = null;
    }
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
