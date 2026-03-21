const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { parseJAVCode } = require('./javParser');

const VIDEO_EXTENSIONS = [
  '.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm',
  '.m4v', '.mpg', '.mpeg', '.m2ts', '.ts', '.vob', '.rmvb', '.rm'
];

const SIZE_THRESHOLD = 100 * 1024 * 1024; // 100MB

class FileScanner {
  constructor(config, logger) {
    this.config = config;
    this.logger = logger;
  }

  shouldExclude(filePath) {
    const basename = path.basename(filePath);
    const excludePatterns = this.config.scan?.exclude || [];
    
    for (const pattern of excludePatterns) {
      if (this.matchPattern(basename, pattern)) {
        return true;
      }
    }
    
    return false;
  }

  matchPattern(filename, pattern) {
    if (pattern.startsWith('*')) {
      const ext = pattern.slice(1);
      return filename.toLowerCase().endsWith(ext.toLowerCase());
    }
    return filename === pattern;
  }

  isVideoFile(filename, fileSize) {
    const ext = path.extname(filename).toLowerCase();
    
    // 获取配置的文件类型
    const configuredFileTypes = this.config.scan?.file_types || [];
    
    // 配置中可能是 ".mp4" 或 "mp4" 格式，都需要支持
    const isVideoExtension = configuredFileTypes.some(type => 
      ext === type.toLowerCase() || ext === '.' + type.toLowerCase()
    );
    
    // 大于100MB的文件，必须是视频扩展名才包含
    if (fileSize > SIZE_THRESHOLD) {
      return isVideoExtension;
    }
    
    // 小于100MB的文件，直接按扩展名判断
    return isVideoExtension;
  }

  async computeFileHash(filePath) {
    return new Promise((resolve, reject) => {
      const hash = crypto.createHash('sha256');
      const stream = fs.createReadStream(filePath);
      
      stream.on('error', reject);
      stream.on('data', (chunk) => hash.update(chunk));
      stream.on('end', () => resolve(hash.digest('hex')));
    });
  }

  async scanFile(filePath, baseDir) {
    try {
      const stats = await fs.promises.stat(filePath);
      
      if (!stats.isFile()) {
        return null;
      }

      if (!this.isVideoFile(filePath, stats.size)) {
        return null;
      }

      const filename = path.basename(filePath);
      const relativePath = path.relative(baseDir, filePath);
      const ext = path.extname(filename).toLowerCase().slice(1);

      const fileInfo = {
        filename,
        file_path: relativePath.replace(/\\/g, '/'),
        original_path: filePath.replace(/\\/g, '/'),
        file_size: stats.size,
        file_type: ext,
        created_at_file: stats.birthtime.toISOString(),
        modified_at_file: stats.mtime.toISOString(),
      };

      const parsedCode = parseJAVCode(filename);
      if (parsedCode) {
        fileInfo.code = parsedCode.code;
        fileInfo.code_prefix = parsedCode.prefix;
        fileInfo.code_number = parsedCode.number;
      }

      if (this.config.sync?.compute_hash) {
        fileInfo.file_hash = await this.computeFileHash(filePath);
      }

      // 记录文件详细信息到日志文件
      if (this.logger) {
        this.logger.logFileInfo(fileInfo);
      }

      return fileInfo;
    } catch (error) {
      if (this.logger) {
        this.logger.error(`Error scanning file ${filePath}: ${error.message}`);
      }
      return null;
    }
  }

  async scanDirectory(dirPath, recursive = true, baseDir = dirPath) {
    const files = [];
    
    try {
      const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        
        if (this.shouldExclude(fullPath)) {
          continue;
        }
        
        if (entry.isDirectory() && recursive) {
          const subFiles = await this.scanDirectory(fullPath, true, baseDir);
          files.push(...subFiles);
        } else if (entry.isFile()) {
          const fileInfo = await this.scanFile(fullPath, baseDir);
          if (fileInfo) {
            files.push(fileInfo);
          }
        }
      }
    } catch (error) {
      if (this.logger) {
        this.logger.error(`Error scanning directory ${dirPath}: ${error.message}`);
      }
    }
    
    return files;
  }

  async scanAll() {
    const directories = this.config.scan?.directories || [];
    const allFiles = [];
    const scanStats = {
      totalDirectories: 0,
      scannedDirectories: 0,
      totalFiles: 0,
      videoFiles: 0,
      skippedDirectories: 0
    };

    console.log('[Scanner] Starting scan, directories:', directories);
    const configuredFileTypes = this.config.scan?.file_types || [];
    console.log('[Scanner] Configured file types:', configuredFileTypes);
    
    this.logger.info('Starting file scan...');
    this.logger.info(`Configured directories: ${directories.length}`);

    for (const dirConfig of directories) {
      const dirPath = dirConfig.path;
      const recursive = dirConfig.recursive !== false;
      scanStats.totalDirectories++;

      if (!fs.existsSync(dirPath)) {
        this.logger.warn(`Directory not found: ${dirPath}`);
        scanStats.skippedDirectories++;
        continue;
      }

      scanStats.scannedDirectories++;
      this.logger.info(`Scanning directory: ${dirPath} (recursive: ${recursive})`);
      const files = await this.scanDirectory(dirPath, recursive, dirPath);
      allFiles.push(...files);
      scanStats.videoFiles += files.length;
      this.logger.info(`Found ${files.length} video files in ${dirPath}`);
    }

    this.logger.info('Scan completed!');
    this.logger.info(`Scan statistics:`);
    this.logger.info(`- Total directories: ${scanStats.totalDirectories}`);
    this.logger.info(`- Scanned directories: ${scanStats.scannedDirectories}`);
    this.logger.info(`- Skipped directories: ${scanStats.skippedDirectories}`);
    this.logger.info(`- Total video files found: ${scanStats.videoFiles}`);
    
    return allFiles;
  }
}

module.exports = FileScanner;
