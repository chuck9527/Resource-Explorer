const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');

// 设置全局变量存储应用目录
global.appBaseDir = app.isPackaged 
  ? path.dirname(app.getPath('exe')) 
  : process.cwd();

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
const Logger = require('../src/logger');

let config = null;
let scanner = null;
let syncClient = null;
let isScanning = false;
let scannedFiles = null;
let uploadedCount = 0;

ipcMain.handle('config:load', async () => {
  config = new ConfigManager();
  const configData = await config.load();
  return configData;
});

ipcMain.handle('config:save', async (event, configData) => {
  console.log('[Config] Received save request:', JSON.stringify(configData, null, 2));
  try {
    if (!config) {
      config = new ConfigManager();
    }
    await config.save(configData);
    const savedConfig = await config.load();
    console.log('[Config] Save successful');
    return { success: true, config: savedConfig };
  } catch (error) {
    console.error('[Config] Failed to save config:', error);
    return { success: false, message: error.message };
  }
});

ipcMain.handle('scan:scanOnly', async () => {
  console.log('[Scan] Starting scan only (no upload)');
  if (isScanning) {
    console.log('[Scan] Already scanning, returning');
    return { success: false, message: 'Already scanning' };
  }

  try {
    isScanning = true;
    mainWindow.webContents.send('scan:status', { status: 'scanning', message: '正在扫描文件...' });

    if (!config) {
      config = new ConfigManager();
      await config.load();
    }

    const configData = await config.getAll();
    const logger = new Logger(configData);
    scanner = new FileScanner(configData, logger);
    const files = await scanner.scanAll();
    
    const syncClient = new SyncClient(configData, logger);
    await syncClient.registerHost();
    
    scannedFiles = files;
    
    mainWindow.webContents.send('scan:status', { 
      status: 'scanned', 
      message: `扫描完成，共找到 ${files.length} 个文件`,
      filesCount: files.length 
    });

    isScanning = false;
    return { 
      success: true, 
      filesCount: files.length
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

const UPLOAD_BATCH_SIZE = 100;

async function uploadAllFiles() {
  if (!scannedFiles || scannedFiles.length === 0) {
    return { success: false, message: '没有可上传的文件，请先扫描' };
  }

  if (!config) {
    config = new ConfigManager();
    await config.load();
  }

  const configData = await config.getAll();
  const logger = new Logger(configData);
  syncClient = new SyncClient(configData, logger);

  const directories = configData.scan?.directories || [];
  const scannedPaths = directories.map(d => d.path);

  const totalFiles = scannedFiles.length;
  let totalAdded = 0;
  let totalUpdated = 0;
  let totalMissing = 0;

  for (let i = 0; i < totalFiles; i += UPLOAD_BATCH_SIZE) {
    if (!isScanning) {
      mainWindow.webContents.send('scan:status', { 
        status: 'scanned', 
        message: `已上传 ${i}/${totalFiles}，已暂停`,
        filesCount: totalFiles,
        uploadedCount: i
      });
      return { 
        success: true, 
        filesCount: i,
        totalCount: totalFiles,
        isPaused: true
      };
    }

    const batch = scannedFiles.slice(i, i + UPLOAD_BATCH_SIZE);
    const batchNum = Math.floor(i / UPLOAD_BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(totalFiles / UPLOAD_BATCH_SIZE);
    
    mainWindow.webContents.send('scan:status', { 
      status: 'syncing', 
      message: `正在上传 ${i + 1}-${Math.min(i + UPLOAD_BATCH_SIZE, totalFiles)} / ${totalFiles} (${batchNum}/${totalBatches}批)`,
      filesCount: totalFiles,
      uploadedCount: i
    });

    try {
      const result = await syncClient.syncFiles(batch, 'full', scannedPaths);
      totalAdded += result.added;
      totalUpdated += result.updated;
      totalMissing += result.missing;
      uploadedCount = i + batch.length;
    } catch (error) {
      isScanning = false;
      mainWindow.webContents.send('scan:status', { 
        status: 'error', 
        message: `上传失败: ${error.message}，已上传 ${i}/${totalFiles}`
      });
      return { 
        success: false, 
        message: error.message,
        uploadedCount: i,
        totalCount: totalFiles
      };
    }
  }

  mainWindow.webContents.send('scan:status', { 
    status: 'completed', 
    message: '上传完成!',
    filesCount: totalFiles,
    added: totalAdded,
    updated: totalUpdated,
    missing: totalMissing
  });

  scannedFiles = null;
  uploadedCount = 0;
  isScanning = false;
  
  return { 
    success: true, 
    filesCount: totalFiles,
    added: totalAdded,
    updated: totalUpdated,
    missing: totalMissing,
    isCompleted: true
  };
}

ipcMain.handle('scan:uploadOnly', async () => {
  console.log('[Scan] Starting full upload, uploaded:', uploadedCount);
  
  if (isScanning) {
    return { success: false, message: 'Already processing' };
  }

  if (!scannedFiles || scannedFiles.length === 0) {
    return { success: false, message: '没有可上传的文件，请先扫描' };
  }

  if (uploadedCount >= scannedFiles.length) {
    return { success: false, message: '所有文件已上传完成' };
  }

  isScanning = true;
  
  try {
    return await uploadAllFiles();
  } catch (error) {
    isScanning = false;
    mainWindow.webContents.send('scan:status', { 
      status: 'error', 
      message: error.message 
    });
    return { success: false, message: error.message };
  }
});

ipcMain.handle('scan:resetUpload', async () => {
  uploadedCount = 0;
  scannedFiles = null;
  return { success: true };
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

ipcMain.handle('logs:getLogDirectory', async () => {
  if (!config) {
    config = new ConfigManager();
    await config.load();
  }
  const logger = new Logger(config);
  const logDir = logger.getLogDirectory();
  return { logDir };
});

ipcMain.handle('logs:openLogDirectory', async () => {
  if (!config) {
    config = new ConfigManager();
    await config.load();
  }
  const logger = new Logger(config);
  const logDir = logger.getLogDirectory();
  
  // 打开日志目录
  const { shell } = require('electron');
  await shell.openPath(logDir);
  
  return { success: true, logDir };
});
