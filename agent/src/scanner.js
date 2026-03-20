const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { parseJAVCode } = require('./javParser');

const VIDEO_EXTENSIONS = [
  '.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv', '.webm',
  '.m4v', '.mpg', '.mpeg', '.m2ts', '.ts', '.vob', '.rmvb', '.rm'
];

const SIZE_THRESHOLD = 100 * 1024 * 1024;

class FileScanner {
  constructor(config) {
    this.config = config;
  }

  shouldExclude(filePath) {
    const basename = path.basename(filePath);
    const excludePatterns = this.config.get('scan.exclude') || [];
    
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
    
    if (fileSize >= SIZE_THRESHOLD) {
      return true;
    }
    
    return VIDEO_EXTENSIONS.includes(ext);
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

      if (this.config.get('sync.compute_hash')) {
        fileInfo.file_hash = await this.computeFileHash(filePath);
      }

      return fileInfo;
    } catch (error) {
      console.error(`Error scanning file ${filePath}:`, error.message);
      return null;
    }
  }

  async scanDirectory(dirPath, recursive = true) {
    const files = [];
    
    try {
      const entries = await fs.promises.readdir(dirPath, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        
        if (this.shouldExclude(fullPath)) {
          continue;
        }
        
        if (entry.isDirectory() && recursive) {
          const subFiles = await this.scanDirectory(fullPath, true);
          files.push(...subFiles);
        } else if (entry.isFile()) {
          const fileInfo = await this.scanFile(fullPath, dirPath);
          if (fileInfo) {
            files.push(fileInfo);
          }
        }
      }
    } catch (error) {
      console.error(`Error scanning directory ${dirPath}:`, error.message);
    }
    
    return files;
  }

  async scanAll() {
    const directories = this.config.get('scan.directories') || [];
    const allFiles = [];

    for (const dirConfig of directories) {
      const dirPath = dirConfig.path;
      const recursive = dirConfig.recursive !== false;

      if (!fs.existsSync(dirPath)) {
        console.warn(`Directory not found: ${dirPath}`);
        continue;
      }

      console.log(`Scanning directory: ${dirPath}`);
      const files = await this.scanDirectory(dirPath, recursive);
      allFiles.push(...files);
      console.log(`Found ${files.length} video files in ${dirPath}`);
    }

    return allFiles;
  }
}

module.exports = FileScanner;
