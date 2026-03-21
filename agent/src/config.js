const DEFAULT_CONFIG = {
  server: {
    url: 'http://localhost:8000',
    token: ''
  },
  host: {
    name: 'Local Host',
    type: 'windows'
  },
  scan: {
    directories: [],
    exclude: [
      '*.tmp',
      '*.part',
      '.DS_Store',
      'Thumbs.db',
      '@eaDir',
      '.git',
      'node_modules'
    ],
    file_types: [
      '.mp4',
      '.mkv',
      '.avi',
      '.mov',
      '.wmv',
      '.flv',
      '.webm',
      '.m4v',
      '.mpg',
      '.mpeg',
      '.m2ts',
      '.ts',
      '.vob',
      '.rmvb',
      '.rm'
    ]
  },
  sync: {
    interval: 3600,
    batch_size: 20,
    compute_hash: false,
    max_concurrent: 3
  },
  logging: {
    level: 'info',
    file: 'agent.log'
  }
};

let store = null;

async function getStore() {
  if (!store) {
    const Store = (await import('electron-store')).default;
    store = new Store({
      name: 'config',
      defaults: DEFAULT_CONFIG
    });
  }
  return store;
}

class ConfigManager {
  constructor() {
    this.data = null;
  }

  async load() {
    const s = await getStore();
    this.data = s.store;
    return this.data;
  }

  async get(path) {
    if (!this.data) {
      await this.load();
    }
    const s = await getStore();
    return s.get(path);
  }

  async getAll() {
    if (!this.data) {
      await this.load();
    }
    // 强制使用正确的视频文件类型
    this.data.scan = this.data.scan || {};
    this.data.scan.file_types = [
      '.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm',
      '.m4v', '.mpg', '.mpeg', '.m2ts', '.ts', '.vob', '.rmvb', '.rm'
    ];
    // 强制使用较小的批量大小
    this.data.sync = this.data.sync || {};
    this.data.sync.batch_size = 5;
    return this.data;
  }

  async set(path, value) {
    const s = await getStore();
    s.set(path, value);
    this.data = null;
  }

  async save(newConfig = null) {
    const s = await getStore();
    if (newConfig) {
      for (const [key, value] of Object.entries(newConfig)) {
        s.set(key, value);
      }
    }
    this.data = null;
  }
}

module.exports = ConfigManager;
