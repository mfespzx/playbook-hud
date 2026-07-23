const { app, BrowserWindow, ipcMain, clipboard, Menu } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const APP_DATA_SUBDIR = 'playbook-hud';
const DATA_FILE_NAME = 'playbook-data.json';

const WINDOW_SIZE = {
  compact: { width: 268, height: 800 },
  expanded: { width: 960, height: 800 },
};

function applyWindowMode(win, mode = 'compact') {
  if (!win || win.isDestroyed()) return;

  const next = mode === 'expanded' ? WINDOW_SIZE.expanded : WINDOW_SIZE.compact;
  const bounds = win.getBounds();

  win.setBounds(
    {
      x: bounds.x,
      y: bounds.y,
      width: next.width,
      height: next.height,
    },
    true
  );
}

function createEmptyData() {
  return {
    version: 1,
    entries: [],
  };
}

function getDataDir() {
  return path.join(app.getPath('userData'), APP_DATA_SUBDIR);
}

function getDataFilePath() {
  return path.join(getDataDir(), DATA_FILE_NAME);
}

async function ensureDataDir() {
  await fs.mkdir(getDataDir(), { recursive: true });
}

function normalizeData(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('JSONのルートが不正です。');
  }

  const entries = Array.isArray(raw.entries) ? raw.entries : [];

  return {
    version: Number.isInteger(raw.version) ? raw.version : 1,
    entries: entries.map((entry) => ({
      id: String(entry.id ?? ''),
      category: String(entry.category ?? 'その他'),
      title: String(entry.title ?? ''),
      createdAt: String(entry.createdAt ?? ''),
      updatedAt: String(entry.updatedAt ?? ''),
      blocks: Array.isArray(entry.blocks)
        ? entry.blocks.map((block, index) => ({
            id: String(block.id ?? ''),
            type: block.type === 'command' ? 'command' : 'text',
            content: String(block.content ?? ''),
            order: Number.isFinite(block.order) ? Number(block.order) : index,
          }))
        : [],
    })),
  };
}

async function loadDataFile() {
  const filePath = getDataFilePath();

  try {
    const text = await fs.readFile(filePath, 'utf8');
    return normalizeData(JSON.parse(text));
  } catch (error) {
    if (error.code === 'ENOENT') {
      return createEmptyData();
    }

    if (error.name === 'SyntaxError') {
      throw new Error(`JSONの読み込みに失敗しました: ${filePath}`);
    }

    throw error;
  }
}

async function saveDataFile(data) {
  await ensureDataDir();

  const normalized = normalizeData(data);
  const filePath = getDataFilePath();
  const tempPath = `${filePath}.tmp`;
  const body = `${JSON.stringify(normalized, null, 2)}\n`;

  await fs.writeFile(tempPath, body, 'utf8');
  await fs.rename(tempPath, filePath);

  return normalized;
}

function createWindow() {
  const win = new BrowserWindow({
    width: WINDOW_SIZE.compact.width,
    height: WINDOW_SIZE.compact.height,
    minWidth: WINDOW_SIZE.compact.width,
    minHeight: 640,
    resizable: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    autoHideMenuBar: true,
    hasShadow: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'index.html'));
}
ipcMain.handle('playbook:window-set-mode', async (event, mode) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win) {
    applyWindowMode(win, mode);
  }
  return true;
});

app.whenReady().then(() => {
  ipcMain.handle('playbook:load', async () => loadDataFile());
  ipcMain.handle('playbook:save', async (_event, data) => saveDataFile(data));
  ipcMain.handle('playbook:copy-text', async (_event, text) => {
    clipboard.writeText(String(text ?? ''));
    return true;
  });
  ipcMain.handle('playbook:read-text', async () => clipboard.readText());
  ipcMain.handle('playbook:window-close', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) {
      win.close();
    }
    return true;
  });
  ipcMain.handle('playbook:window-minimize', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) {
      win.minimize();
    }
    return true;
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
