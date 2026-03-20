const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');

let mainWindow;

async function createWindow() {
  const isDev = await import('electron-is-dev').then(m => m.default);
  
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true,
    },
    icon: path.join(__dirname, '../public/icon.png'),
  });

  const startUrl = isDev
    ? 'http://localhost:5173'
    : `file://${path.join(__dirname, '../build/index.html')}`;
  
  mainWindow.loadURL(startUrl);

  if (isDev) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

const ConfigManager = require('../src/config');
const FileScanner = require('../src/scanner');
const SyncClient = require('../src/syncClient');

let config = null;
let scanner = null;
let syncClient = null;
let isScanning = false;

ipcMain.handle('config:load', async () => {
  config = new ConfigManager();
  const configData = config.load();
  return configData;
});

ipcMain.handle('config:save', async (event, configData) => {
  config.config = configData;
  config.save();
  return { success: true };
});

ipcMain.handle('scan:start', async (event, scanMode = 'incremental') => {
  if (isScanning) {
    return { success: false, message: 'Already scanning' };
  }

  try {
    isScanning = true;
    mainWindow.webContents.send('scan:status', { status: 'scanning', message: 'Starting scan...' });

    if (!config) {
      config = new ConfigManager();
      config.load();
    }

    scanner = new FileScanner(config);
    const files = await scanner.scanAll();

    mainWindow.webContents.send('scan:status', { 
      status: 'syncing', 
      message: `Found ${files.length} files, syncing...`,
      filesCount: files.length 
    });

    if (!syncClient) {
      syncClient = new SyncClient(config);
    }

    const directories = config.get('scan.directories') || [];
    const scannedPaths = directories.map(d => d.path);
    
    const result = await syncClient.syncFiles(files, scanMode, scannedPaths);

    mainWindow.webContents.send('scan:status', { 
      status: 'completed', 
      message: 'Scan and sync completed!',
      filesCount: files.length,
      added: result.added,
      updated: result.updated,
      missing: result.missing
    });

    isScanning = false;
    return { 
      success: true, 
      filesCount: files.length,
      added: result.added,
      updated: result.updated,
      missing: result.missing
    };
  } catch (error) {
    isScanning = false;
    mainWindow.webContents.send('scan:status', { 
      status: 'error', 
      message: error.message 
    });
    return { success: false, message: error.message };
  }
});

ipcMain.handle('scan:stop', async () => {
  isScanning = false;
  return { success: true };
});

ipcMain.handle('status:get', async () => {
  return {
    isScanning,
    config: config ? config.get() : null,
  };
});

ipcMain.handle('dialog:selectDirectory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
  });
  return result;
});
