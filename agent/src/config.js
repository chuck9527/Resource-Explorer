const fs = require('fs');
const path = require('path');
const yaml = require('js-yaml');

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
      '.jpg',
      '.jpeg',
      '.png'
    ]
  },
  sync: {
    interval: 3600,
    batch_size: 100,
    compute_hash: false,
    max_concurrent: 3
  },
  logging: {
    level: 'info',
    file: null
  }
};

class ConfigManager {
  constructor(configPath = null) {
    this.configPath = configPath || this.getDefaultConfigPath();
    this.config = null;
  }

  getDefaultConfigPath() {
    const platform = process.platform;
    let configDir;
    
    if (platform === 'win32') {
      configDir = path.join(process.env.APPDATA, 'ResourceExplorerAgent');
    } else if (platform === 'darwin') {
      configDir = path.join(process.env.HOME, 'Library', 'Application Support', 'ResourceExplorerAgent');
    } else {
      configDir = path.join(process.env.HOME, '.config', 'resource-explorer-agent');
    }
    
    return path.join(configDir, 'config.yaml');
  }

  load() {
    if (!fs.existsSync(this.configPath)) {
      this.createDefaultConfig();
    }
    
    try {
      const fileContent = fs.readFileSync(this.configPath, 'utf8');
      this.config = this.mergeConfig(DEFAULT_CONFIG, yaml.load(fileContent) || {});
      return this.config;
    } catch (error) {
      console.error('Failed to load config:', error);
      this.config = { ...DEFAULT_CONFIG };
      return this.config;
    }
  }

  createDefaultConfig() {
    const configDir = path.dirname(this.configPath);
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
    
    fs.writeFileSync(this.configPath, yaml.dump(DEFAULT_CONFIG), 'utf8');
    console.log(`Created default config at: ${this.configPath}`);
  }

  mergeConfig(defaultConfig, userConfig) {
    const result = { ...defaultConfig };
    
    for (const key in userConfig) {
      if (userConfig[key] && typeof userConfig[key] === 'object' && !Array.isArray(userConfig[key])) {
        result[key] = this.mergeConfig(defaultConfig[key] || {}, userConfig[key]);
      } else {
        result[key] = userConfig[key];
      }
    }
    
    return result;
  }

  get(path = null) {
    if (!this.config) {
      this.load();
    }
    
    if (!path) {
      return this.config;
    }
    
    const parts = path.split('.');
    let value = this.config;
    
    for (const part of parts) {
      if (value && typeof value === 'object' && part in value) {
        value = value[part];
      } else {
        return undefined;
      }
    }
    
    return value;
  }

  set(path, value) {
    if (!this.config) {
      this.load();
    }
    
    const parts = path.split('.');
    let config = this.config;
    
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i];
      if (!(part in config) || typeof config[part] !== 'object') {
        config[part] = {};
      }
      config = config[part];
    }
    
    config[parts[parts.length - 1]] = value;
  }

  save() {
    const configDir = path.dirname(this.configPath);
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
    
    fs.writeFileSync(this.configPath, yaml.dump(this.config), 'utf8');
  }
}

module.exports = ConfigManager;
