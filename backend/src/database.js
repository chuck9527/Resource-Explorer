const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const dataDir = path.join(__dirname, '../data');
const dbPath = path.join(dataDir, 'db.json');

function initDatabase() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(dbPath)) {
    const initialData = {
      hosts: [],
      statuses: [
        { id: 'status-1', name: '未分类', color: '#666666', sort_order: 0, is_default: true, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { id: 'status-2', name: '已查看', color: '#52c41a', sort_order: 1, is_default: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { id: 'status-3', name: '待查看', color: '#faad14', sort_order: 2, is_default: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { id: 'status-4', name: '已收藏', color: '#1890ff', sort_order: 3, is_default: false, created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
      ],
      tags: [],
      resources: [],
      resource_tags: []
    };
    fs.writeFileSync(dbPath, JSON.stringify(initialData, null, 2));
  }
}

function readDB() {
  return JSON.parse(fs.readFileSync(dbPath, 'utf8'));
}

function writeDB(data) {
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
}

function generateId() {
  return uuidv4();
}

initDatabase();

module.exports = { readDB, writeDB, generateId };
