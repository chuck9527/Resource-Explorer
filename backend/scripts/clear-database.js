const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, '../data/db.json');

function clearDatabase() {
  if (!fs.existsSync(dbPath)) {
    console.log('数据库文件不存在，无需清理');
    return;
  }

  console.log('正在清理数据库...');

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
  console.log('数据库清理完成！');
  console.log('已保留系统默认的状态数据，其他数据已清空');
}

clearDatabase();
