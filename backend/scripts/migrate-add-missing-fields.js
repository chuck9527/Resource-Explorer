const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '../data/db.json');

function migrateDatabase() {
  if (!fs.existsSync(dbPath)) {
    console.log('数据库文件不存在，无需迁移');
    return;
  }

  console.log('开始数据库迁移...');

  const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  let migratedCount = 0;

  if (db.resources && Array.isArray(db.resources)) {
    db.resources = db.resources.map(resource => {
      if (resource.is_file_missing === undefined) {
        migratedCount++;
        return {
          ...resource,
          is_file_missing: false,
          file_missing_at: null,
          last_scan_at: resource.updated_at || resource.created_at || new Date().toISOString()
        };
      }
      return resource;
    });
  }

  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));

  console.log(`数据库迁移完成！共迁移 ${migratedCount} 条记录`);
}

migrateDatabase();
