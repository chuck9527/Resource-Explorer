const os = require('os');
const path = require('path');
const ConfigManager = require('./config');
const FileScanner = require('./scanner');
const SyncClient = require('./syncClient');
const parseArgs = require('minimist');
const Logger = require('./logger');

const args = parseArgs(process.argv.slice(2));

class Agent {
  constructor() {
    this.config = new ConfigManager(args.config);
    this.logger = null;
    this.scanner = null;
    this.syncClient = null;
    this.running = false;
  }
  
  async initialize() {
    const config = this.config.load();
    this.logger = new Logger(this.config);
    this.logger.info('Initializing Resource Explorer Agent...');
    this.logger.info('Configuration loaded');
    
    this.scanner = new FileScanner(this.config, this.logger);
    this.syncClient = new SyncClient(this.config, this.logger);
    
    this.logger.info(`Host: ${config.host.name} (${config.host.type})`);
    this.logger.info(`Server: ${config.server.url}`);
  }

  async scanOnce() {
    this.logger.info('Starting one-time scan...');
    
    try {
      const files = await this.scanner.scanAll();
      this.logger.info(`Found ${files.length} files`);
      
      if (files.length > 0) {
        this.logger.info('Syncing to server...');
        
        const directories = this.config.get('scan.directories') || [];
        const scannedPaths = directories.map(d => d.path);
        const scanMode = args['full-scan'] || args.f ? 'full' : 'incremental';
        
        await this.syncClient.syncFiles(files, scanMode, scannedPaths);
        this.logger.info('Sync completed!');
      }
    } catch (error) {
      this.logger.error(`Scan failed: ${error.message}`);
    }
  }

  async startDaemon() {
    this.logger.info('Starting daemon mode...');
    this.running = true;
    
    const interval = this.config.get('sync.interval') || 3600;
    this.logger.info(`Sync interval: ${interval} seconds`);
    
    await this.scanOnce();
    
    while (this.running) {
      this.logger.info(`Waiting ${interval} seconds for next sync...`);
      await this.sleep(interval * 1000);
      
      if (this.running) {
        await this.scanOnce();
      }
    }
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  stop() {
    console.log('\nStopping agent...');
    this.running = false;
  }
}

async function main() {
  const agent = new Agent();
  
  try {
    await agent.initialize();
    
    if (args.scan || args.s) {
      await agent.scanOnce();
    } else if (args.daemon || args.d) {
      await agent.startDaemon();
    } else {
      console.log(`
Resource Explorer Agent

Usage:
  node src/index.js [options]

Options:
  --scan, -s          Run one-time scan and sync (incremental mode)
  --full-scan, -f     Run full scan and mark missing files
  --daemon, -d        Run in daemon mode (periodic sync)
  --config <path>     Path to config file

Scan Modes:
  - Incremental (default): Only updates scanned files, doesn't mark missing files
  - Full (--full-scan): Marks files not in scan as missing

Examples:
  node src/index.js --scan
  node src/index.js --full-scan
  node src/index.js --daemon
`);
      await agent.scanOnce();
    }
  } catch (error) {
    console.error('Agent error:', error);
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  console.log('\nReceived SIGINT, shutting down...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\nReceived SIGTERM, shutting down...');
  process.exit(0);
});

main();
