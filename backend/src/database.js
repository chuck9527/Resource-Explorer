const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const dataDir = path.join(__dirname, '../data');
const dbPath = path.join(dataDir, 'db.sqlite');

let db = null;

async function initDatabase() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  const SQL = await initSqlJs();

  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS hosts (
      id TEXT PRIMARY KEY,
      name TEXT,
      hostname TEXT,
      ip_address TEXT,
      os_type TEXT,
      status TEXT,
      last_sync_at TEXT,
      created_at TEXT,
      updated_at TEXT
    )
  `);

  try {
    db.run("ALTER TABLE hosts ADD COLUMN ip_address TEXT");
  } catch (e) {
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS statuses (
      id TEXT PRIMARY KEY,
      name TEXT,
      color TEXT,
      sort_order INTEGER,
      is_default INTEGER,
      created_at TEXT,
      updated_at TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS tags (
      id TEXT PRIMARY KEY,
      name TEXT,
      color TEXT,
      created_at TEXT,
      updated_at TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS resources (
      id TEXT PRIMARY KEY,
      host_id TEXT,
      filename TEXT,
      file_path TEXT,
      original_path TEXT,
      file_size INTEGER,
      file_type TEXT,
      file_hash TEXT,
      created_at_file TEXT,
      modified_at_file TEXT,
      code TEXT,
      code_prefix TEXT,
      code_number TEXT,
      title TEXT,
      description TEXT,
      status_id TEXT,
      rating INTEGER,
      notes TEXT,
      is_deleted INTEGER DEFAULT 0,
      is_file_missing INTEGER DEFAULT 0,
      file_missing_at TEXT,
      last_scan_at TEXT,
      created_at TEXT,
      updated_at TEXT,
      FOREIGN KEY (host_id) REFERENCES hosts(id),
      FOREIGN KEY (status_id) REFERENCES statuses(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS host_directories (
      id TEXT PRIMARY KEY,
      host_id TEXT,
      path TEXT,
      enabled INTEGER DEFAULT 1,
      created_at TEXT,
      updated_at TEXT,
      FOREIGN KEY (host_id) REFERENCES hosts(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS resource_tags (
      id TEXT PRIMARY KEY,
      resource_id TEXT,
      tag_id TEXT,
      created_at TEXT,
      FOREIGN KEY (resource_id) REFERENCES resources(id),
      FOREIGN KEY (tag_id) REFERENCES tags(id)
    )
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_resources_host_id ON resources(host_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_resources_code ON resources(code)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_resources_file_path ON resources(file_path)`);

  const statusCount = db.exec("SELECT COUNT(*) as count FROM statuses")[0]?.values[0][0] || 0;
  if (statusCount === 0) {
    const now = new Date().toISOString();
    db.run(`INSERT INTO statuses (id, name, color, sort_order, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`, 
      ['status-1', '未分类', '#666666', 0, 1, now, now]);
    db.run(`INSERT INTO statuses (id, name, color, sort_order, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['status-2', '已查看', '#52c41a', 1, 0, now, now]);
    db.run(`INSERT INTO statuses (id, name, color, sort_order, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['status-3', '待查看', '#faad14', 2, 0, now, now]);
    db.run(`INSERT INTO statuses (id, name, color, sort_order, is_default, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ['status-4', '已收藏', '#1890ff', 3, 0, now, now]);
  }

  saveDB();

  console.log('SQLite database initialized');
}

function saveDB() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  }
}

function readDB() {
  if (!db) return null;
  
  function execToArray(sql) {
    const result = db.exec(sql);
    if (!result[0]) return [];
    const cols = result[0].columns;
    return result[0].values.map(row => {
      const obj = {};
      cols.forEach((col, i) => obj[col] = row[i]);
      return obj;
    });
  }
  
  const hosts = execToArray("SELECT * FROM hosts");
  const statuses = execToArray("SELECT * FROM statuses");
  const tags = execToArray("SELECT * FROM tags");
  const resources = execToArray("SELECT * FROM resources");
  const host_directories = execToArray("SELECT * FROM host_directories");
  const resource_tags = execToArray("SELECT * FROM resource_tags");

  return { hosts, statuses, tags, resources, host_directories, resource_tags };
}

function getDb() {
  return db;
}

function generateId() {
  return uuidv4();
}

module.exports = { initDatabase, saveDB, readDB, getDb, generateId };
