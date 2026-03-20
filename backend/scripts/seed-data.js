const fs = require('fs');
const path = require('path');
const { parseJAVCode } = require('../src/utils/javParser');

const dbPath = path.join(__dirname, '../data/db.json');
const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));

function generateId() {
  return 'id-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
}

const now = new Date().toISOString();

const hosts = [
  {
    id: 'host-1',
    name: '主 NAS',
    hostname: 'nas-main',
    ip_address: '192.168.1.100',
    os_type: 'nas',
    status: 'online',
    last_sync_at: now,
    created_at: now,
    updated_at: now
  },
  {
    id: 'host-2',
    name: '工作电脑',
    hostname: 'work-pc',
    ip_address: '192.168.1.101',
    os_type: 'windows',
    status: 'online',
    last_sync_at: now,
    created_at: now,
    updated_at: now
  },
  {
    id: 'host-3',
    name: '备用服务器',
    hostname: 'backup-server',
    ip_address: '192.168.1.102',
    os_type: 'linux',
    status: 'offline',
    last_sync_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
    created_at: now,
    updated_at: now
  }
];

const tags = [
  { id: 'tag-1', name: '高清', color: '#1890ff', created_at: now, updated_at: now },
  { id: 'tag-2', name: '收藏', color: '#f5222d', created_at: now, updated_at: now },
  { id: 'tag-3', name: '待整理', color: '#faad14', created_at: now, updated_at: now },
  { id: 'tag-4', name: '重要', color: '#52c41a', created_at: now, updated_at: now }
];

const resourceFilenames = [
  'S1-145-C.mp4',
  'IPX-857.mp4',
  'STARS-237.mp4',
  'MIDE-098.mp4',
  'SSIS-345.mp4',
  'ABP-987.mp4',
  '2026-03-19-会议记录.mp4',
  '项目演示视频.mp4',
  '全家福照片.jpg',
  '旅行照片-2025.jpg'
];

const resources = [];
const resourceTags = [];

resourceFilenames.forEach((filename, index) => {
  const id = 'resource-' + (index + 1);
  const code = parseJAVCode(filename);
  
  let codePrefix = null;
  let codeNumber = null;
  if (code) {
    const parts = code.split('-');
    if (parts.length === 2) {
      codePrefix = parts[0];
      codeNumber = parts[1];
    }
  }
  
  const hostIndex = index % hosts.length;
  const statusIndex = index % db.statuses.length;
  
  const resource = {
    id,
    host_id: hosts[hostIndex].id,
    filename,
    file_path: `/media/files/${filename}`,
    file_size: Math.floor(Math.random() * 5000000000) + 500000000,
    file_type: filename.split('.').pop(),
    created_at_file: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000).toISOString(),
    modified_at_file: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
    code: code,
    code_prefix: codePrefix,
    code_number: codeNumber,
    title: code ? `${code} 作品` : filename.replace(/\.[^/.]+$/, ''),
    description: code ? `编号为 ${code} 的资源文件` : '普通文件',
    status_id: db.statuses[statusIndex].id,
    rating: Math.random() > 0.5 ? Math.floor(Math.random() * 5) + 1 : null,
    notes: '',
    is_deleted: false,
    created_at: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
    updated_at: now
  };
  
  resources.push(resource);
  
  if (Math.random() > 0.5) {
    const tagCount = Math.floor(Math.random() * 2) + 1;
    const selectedTags = tags.slice(0, tagCount);
    selectedTags.forEach(tag => {
      resourceTags.push({ resource_id: id, tag_id: tag.id });
    });
  }
});

db.hosts = hosts;
db.tags = tags;
db.resources = resources;
db.resource_tags = resourceTags;

fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
console.log('测试数据已生成！');
console.log(`- 主机: ${hosts.length} 个`);
console.log(`- 标签: ${tags.length} 个`);
console.log(`- 资源: ${resources.length} 个`);
console.log(`- 资源标签关联: ${resourceTags.length} 个`);
