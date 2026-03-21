const fs = require('fs');
const path = require('path');

function getAppBaseDir() {
  if (global.appBaseDir) {
    return global.appBaseDir;
  }
  return process.cwd();
}

class Logger {
  constructor(config) {
    this.config = config;
    this.logFile = null;
    this.filesLogFile = null;
    this.logDir = this.getLogDirectory();
    this.init();
  }

  getLogDirectory() {
    // 使用应用目录下的相对路径
    const logDir = path.join(getAppBaseDir(), 'logs');
    return logDir;
  }

  init() {
    // 创建日志目录
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }

    // 生成带有时间戳的日志文件名
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const logFileName = `agent-${timestamp}.log`;
    const logPath = path.join(this.logDir, logFileName);
    this.logFile = fs.createWriteStream(logPath, { flags: 'w' });
    this.logFilePath = logPath;
    
    // 创建扫描文件详细信息日志文件
    const filesLogFileName = `agent-files-${timestamp}.log`;
    const filesLogPath = path.join(this.logDir, filesLogFileName);
    this.filesLogFile = fs.createWriteStream(filesLogPath, { flags: 'w' });
    this.filesLogFilePath = filesLogPath;
    
    this.info(`Log file created: ${logFileName}`);
    this.info(`Files log file created: ${filesLogFileName}`);
  }

  log(level, message) {
    const timestamp = new Date().toISOString();
    const logMessage = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
    
    // 输出到控制台
    console.log(logMessage);
    
    // 写入日志文件
    if (this.logFile) {
      this.logFile.write(logMessage + '\n');
    }
  }

  info(message) {
    this.log('info', message);
  }

  warn(message) {
    this.log('warn', message);
  }

  error(message) {
    this.log('error', message);
  }

  debug(message) {
    if (this.config.logging?.level === 'debug') {
      this.log('debug', message);
    }
  }

  logFileInfo(file) {
    if (this.filesLogFile) {
      const timestamp = new Date().toISOString();
      const fileInfo = {
        timestamp,
        filename: file.filename,
        file_path: file.file_path,
        original_path: file.original_path,
        file_size: file.file_size,
        file_type: file.file_type,
        created_at_file: file.created_at_file,
        modified_at_file: file.modified_at_file,
        code: file.code,
        code_prefix: file.code_prefix,
        code_number: file.code_number,
        file_hash: file.file_hash
      };
      this.filesLogFile.write(JSON.stringify(fileInfo) + '\n');
    }
  }

  logApiRequest(requestData) {
    if (this.filesLogFile) {
      const timestamp = new Date().toISOString();
      const apiRequestInfo = {
        timestamp,
        type: 'api_request',
        ...requestData
      };
      this.filesLogFile.write(JSON.stringify(apiRequestInfo) + '\n');
    }
  }

  close() {
    if (this.logFile) {
      this.logFile.end();
    }
    if (this.filesLogFile) {
      this.filesLogFile.end();
    }
  }
}

module.exports = Logger;