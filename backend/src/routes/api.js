const express = require('express');
const router = express.Router();
const { readDB, writeDB, generateId } = require('../database');

router.get('/stats/dashboard', (req, res) => {
  const db = readDB();
  
  const totalResources = db.resources.length;
  const totalSize = db.resources.reduce((sum, r) => sum + (r.file_size || 0), 0);
  const hostCount = db.hosts.length;

  const today = new Date().toISOString().split('T')[0];
  const todayAdded = db.resources.filter(r => 
    r.created_at && r.created_at.startsWith(today)
  ).length;

  const statusDistribution = db.statuses.map(status => {
    const count = db.resources.filter(r => r.status_id === status.id).length;
    return {
      status_id: status.id,
      status_name: status.name,
      count
    };
  });

  const recentResources = db.resources
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 10)
    .map(resource => {
      const tags = db.resource_tags
        .filter(rt => rt.resource_id === resource.id)
        .map(rt => db.tags.find(t => t.id === rt.tag_id))
        .filter(Boolean);
      
      const status = resource.status_id ? db.statuses.find(s => s.id === resource.status_id) : null;
      const host = resource.host_id ? db.hosts.find(h => h.id === resource.host_id) : null;

      return { ...resource, tags, status, host };
    });

  const hosts = db.hosts.map(host => {
    const resourceCount = db.resources.filter(r => r.host_id === host.id).length;
    const totalSize = db.resources
      .filter(r => r.host_id === host.id)
      .reduce((sum, r) => sum + (r.file_size || 0), 0);
    return {
      id: host.id,
      name: host.name,
      status: host.status,
      last_sync_at: host.last_sync_at,
      resource_count: resourceCount,
      total_size: totalSize
    };
  });

  res.json({
    total_resources: totalResources,
    total_size: totalSize,
    host_count: hostCount,
    today_added: todayAdded,
    status_distribution: statusDistribution,
    recent_resources: recentResources,
    hosts: hosts
  });
});

router.get('/resources', (req, res) => {
  const db = readDB();
  const {
    page = 1,
    page_size = 20,
    keyword,
    code,
    host_id,
    status_id,
    tag_id,
    file_type,
    min_size,
    max_size,
    sort_by = 'created_at',
    sort_order = 'desc'
  } = req.query;

  let filteredResources = [...db.resources];

  if (tag_id) {
    const resourceIds = db.resource_tags.filter(rt => rt.tag_id === tag_id).map(rt => rt.resource_id);
    filteredResources = filteredResources.filter(r => resourceIds.includes(r.id));
  }

  if (keyword) {
    const kw = keyword.toLowerCase();
    filteredResources = filteredResources.filter(r => 
      (r.filename && r.filename.toLowerCase().includes(kw)) ||
      (r.title && r.title.toLowerCase().includes(kw)) ||
      (r.code && r.code.toLowerCase().includes(kw))
    );
  }

  if (code) {
    filteredResources = filteredResources.filter(r => r.code && r.code.toLowerCase().includes(code.toLowerCase()));
  }

  if (host_id) {
    filteredResources = filteredResources.filter(r => r.host_id === host_id);
  }

  if (status_id) {
    filteredResources = filteredResources.filter(r => r.status_id === status_id);
  }

  if (file_type) {
    filteredResources = filteredResources.filter(r => r.file_type === file_type);
  }

  if (min_size !== undefined) {
    filteredResources = filteredResources.filter(r => r.file_size >= Number(min_size));
  }

  if (max_size !== undefined) {
    filteredResources = filteredResources.filter(r => r.file_size <= Number(max_size));
  }

  const validSortColumns = ['filename', 'created_at', 'modified_at', 'file_size'];
  const sortColumn = validSortColumns.includes(sort_by) ? sort_by : 'created_at';
  const order = sort_order === 'asc' ? 1 : -1;
  filteredResources.sort((a, b) => {
    const aVal = a[sortColumn] || '';
    const bVal = b[sortColumn] || '';
    if (aVal < bVal) return -1 * order;
    if (aVal > bVal) return 1 * order;
    return 0;
  });

  const total = filteredResources.length;
  const offset = (page - 1) * page_size;
  const paginatedResources = filteredResources.slice(offset, offset + Number(page_size));

  const resourcesWithTags = paginatedResources.map(resource => {
    const tags = db.resource_tags
      .filter(rt => rt.resource_id === resource.id)
      .map(rt => db.tags.find(t => t.id === rt.tag_id))
      .filter(Boolean);
    
    const status = resource.status_id ? db.statuses.find(s => s.id === resource.status_id) : null;
    const host = resource.host_id ? db.hosts.find(h => h.id === resource.host_id) : null;

    return { ...resource, tags, status, host };
  });

  res.json({
    data: resourcesWithTags,
    pagination: {
      total,
      page: Number(page),
      page_size: Number(page_size),
      total_pages: Math.ceil(total / page_size)
    }
  });
});

router.get('/resources/:id', (req, res) => {
  const db = readDB();
  const { id } = req.params;
  
  const resource = db.resources.find(r => r.id === id);
  
  if (!resource) {
    return res.status(404).json({ detail: 'Resource not found' });
  }

  const tags = db.resource_tags
    .filter(rt => rt.resource_id === id)
    .map(rt => db.tags.find(t => t.id === rt.tag_id))
    .filter(Boolean);
  
  const status = resource.status_id ? db.statuses.find(s => s.id === resource.status_id) : null;
  const host = resource.host_id ? db.hosts.find(h => h.id === resource.host_id) : null;

  res.json({ ...resource, tags, status, host });
});

router.put('/resources/:id', (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const { title, description, status_id, tag_ids, rating, notes } = req.body;

  const resourceIndex = db.resources.findIndex(r => r.id === id);
  
  if (resourceIndex === -1) {
    return res.status(404).json({ detail: 'Resource not found' });
  }

  db.resources[resourceIndex] = {
    ...db.resources[resourceIndex],
    title,
    description,
    status_id,
    rating,
    notes,
    updated_at: new Date().toISOString()
  };

  if (tag_ids) {
    db.resource_tags = db.resource_tags.filter(rt => rt.resource_id !== id);
    tag_ids.forEach(tagId => {
      db.resource_tags.push({ resource_id: id, tag_id: tagId });
    });
  }

  writeDB(db);

  const updatedResource = db.resources.find(r => r.id === id);
  const tags = db.resource_tags
    .filter(rt => rt.resource_id === id)
    .map(rt => db.tags.find(t => t.id === rt.tag_id))
    .filter(Boolean);
  
  const status = updatedResource.status_id ? db.statuses.find(s => s.id === updatedResource.status_id) : null;
  const host = updatedResource.host_id ? db.hosts.find(h => h.id === updatedResource.host_id) : null;

  res.json({ ...updatedResource, tags, status, host });
});

router.delete('/resources/:id', (req, res) => {
  const db = readDB();
  const { id } = req.params;
  
  const resourceIndex = db.resources.findIndex(r => r.id === id);
  
  if (resourceIndex === -1) {
    return res.status(404).json({ detail: 'Resource not found' });
  }

  db.resources.splice(resourceIndex, 1);
  db.resource_tags = db.resource_tags.filter(rt => rt.resource_id !== id);
  writeDB(db);
  
  res.json({ message: 'Resource deleted' });
});

router.get('/hosts', (req, res) => {
  const db = readDB();
  const hosts = [...db.hosts].sort((a, b) => a.name.localeCompare(b.name));
  res.json(hosts);
});

router.post('/hosts', (req, res) => {
  const db = readDB();
  const { name, hostname, ip_address, os_type, status } = req.body;
  
  let host = db.hosts.find(h => h.hostname === hostname);
  
  if (!host) {
    const id = generateId();
    host = {
      id,
      name,
      hostname,
      ip_address,
      os_type,
      status: status || 'online',
      last_sync_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    db.hosts.push(host);
  } else {
    host.name = name || host.name;
    host.ip_address = ip_address || host.ip_address;
    host.status = status || host.status;
    host.last_sync_at = new Date().toISOString();
    host.updated_at = new Date().toISOString();
  }
  
  writeDB(db);
  res.json(host);
});

router.get('/hosts/:id', (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const host = db.hosts.find(h => h.id === id);
  
  if (!host) {
    return res.status(404).json({ detail: 'Host not found' });
  }
  
  res.json(host);
});

router.put('/hosts/:id', (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const { name, hostname, ip_address, os_type, status, last_sync_at } = req.body;
  
  const hostIndex = db.hosts.findIndex(h => h.id === id);
  
  if (hostIndex === -1) {
    return res.status(404).json({ detail: 'Host not found' });
  }
  
  db.hosts[hostIndex] = {
    ...db.hosts[hostIndex],
    name: name !== undefined ? name : db.hosts[hostIndex].name,
    hostname: hostname !== undefined ? hostname : db.hosts[hostIndex].hostname,
    ip_address: ip_address !== undefined ? ip_address : db.hosts[hostIndex].ip_address,
    os_type: os_type !== undefined ? os_type : db.hosts[hostIndex].os_type,
    status: status !== undefined ? status : db.hosts[hostIndex].status,
    last_sync_at: last_sync_at !== undefined ? last_sync_at : db.hosts[hostIndex].last_sync_at,
    updated_at: new Date().toISOString()
  };
  
  writeDB(db);
  res.json(db.hosts[hostIndex]);
});

router.post('/hosts/:id/sync', (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const host = db.hosts.find(h => h.id === id);
  
  if (!host) {
    return res.status(404).json({ detail: 'Host not found' });
  }
  
  res.json({ message: 'Sync triggered', host_id: id });
});

router.post('/sync/report', (req, res) => {
  const db = readDB();
  const { host_id, files, is_finished, stats, scan_mode, scanned_paths } = req.body;
  
  if (!host_id) {
    return res.status(400).json({ detail: 'host_id is required' });
  }
  
  const host = db.hosts.find(h => h.id === host_id);
  if (!host) {
    return res.status(404).json({ detail: 'Host not found' });
  }
  
  const now = new Date().toISOString();
  const defaultStatus = db.statuses.find(s => s.is_default);
  
  let addedCount = 0;
  let updatedCount = 0;
  let missingCount = 0;
  
  const scannedFilePaths = new Set();
  
  if (files && files.length > 0) {
    for (const file of files) {
      scannedFilePaths.add(file.file_path);
      
      const existingResource = db.resources.find(
        r => r.host_id === host_id && r.file_path === file.file_path
      );
      
      if (existingResource) {
        const resourceIndex = db.resources.indexOf(existingResource);
        db.resources[resourceIndex] = {
          ...existingResource,
          filename: file.filename,
          file_size: file.file_size,
          file_type: file.file_type,
          file_hash: file.file_hash || existingResource.file_hash,
          created_at_file: file.created_at_file || existingResource.created_at_file,
          modified_at_file: file.modified_at_file || existingResource.modified_at_file,
          code: file.code !== undefined ? file.code : existingResource.code,
          code_prefix: file.code_prefix !== undefined ? file.code_prefix : existingResource.code_prefix,
          code_number: file.code_number !== undefined ? file.code_number : existingResource.code_number,
          is_file_missing: false,
          file_missing_at: null,
          last_scan_at: now,
          updated_at: now
        };
        updatedCount++;
      } else {
        const id = generateId();
        const newResource = {
          id,
          host_id,
          filename: file.filename,
          file_path: file.file_path,
          file_size: file.file_size,
          file_type: file.file_type,
          file_hash: file.file_hash || null,
          created_at_file: file.created_at_file || now,
          modified_at_file: file.modified_at_file || now,
          code: file.code || null,
          code_prefix: file.code_prefix || null,
          code_number: file.code_number || null,
          title: file.code ? `${file.code} 作品` : file.filename.replace(/\.[^/.]+$/, ''),
          description: file.code ? `编号为 ${file.code} 的资源文件` : '',
          status_id: defaultStatus?.id || null,
          rating: null,
          notes: '',
          is_deleted: false,
          is_file_missing: false,
          file_missing_at: null,
          last_scan_at: now,
          created_at: now,
          updated_at: now
        };
        db.resources.push(newResource);
        addedCount++;
      }
    }
  }
  
  if (is_finished && scan_mode === 'full') {
    const hostResources = db.resources.filter(r => r.host_id === host_id);
    
    for (const resource of hostResources) {
      if (!scannedFilePaths.has(resource.file_path)) {
        const resourceIndex = db.resources.indexOf(resource);
        if (!resource.is_file_missing) {
          db.resources[resourceIndex] = {
            ...resource,
            is_file_missing: true,
            file_missing_at: now,
            last_scan_at: now,
            updated_at: now
          };
          missingCount++;
        }
      }
    }
  }
  
  if (is_finished) {
    const hostIndex = db.hosts.indexOf(host);
    db.hosts[hostIndex] = {
      ...host,
      last_sync_at: now,
      updated_at: now
    };
  }
  
  writeDB(db);
  
  res.json({
    success: true,
    received_count: files?.length || 0,
    added: addedCount,
    updated: updatedCount,
    missing: missingCount
  });
});

router.get('/statuses', (req, res) => {
  const db = readDB();
  const statuses = [...db.statuses].sort((a, b) => a.sort_order - b.sort_order);
  res.json(statuses);
});

router.post('/statuses', (req, res) => {
  const db = readDB();
  const { name, color = '#666666', sort_order = 0, is_default = false } = req.body;
  const id = generateId();
  
  const newStatus = {
    id,
    name,
    color,
    sort_order,
    is_default,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  
  db.statuses.push(newStatus);
  writeDB(db);
  res.json(newStatus);
});

router.put('/statuses/:id', (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const { name, color, sort_order, is_default } = req.body;

  const statusIndex = db.statuses.findIndex(s => s.id === id);
  
  if (statusIndex === -1) {
    return res.status(404).json({ detail: 'Status not found' });
  }

  db.statuses[statusIndex] = {
    ...db.statuses[statusIndex],
    name: name !== undefined ? name : db.statuses[statusIndex].name,
    color: color !== undefined ? color : db.statuses[statusIndex].color,
    sort_order: sort_order !== undefined ? sort_order : db.statuses[statusIndex].sort_order,
    is_default: is_default !== undefined ? is_default : db.statuses[statusIndex].is_default,
    updated_at: new Date().toISOString()
  };
  
  writeDB(db);
  res.json(db.statuses[statusIndex]);
});

router.delete('/statuses/:id', (req, res) => {
  const db = readDB();
  const { id } = req.params;
  
  const statusIndex = db.statuses.findIndex(s => s.id === id);
  
  if (statusIndex === -1) {
    return res.status(404).json({ detail: 'Status not found' });
  }

  db.statuses.splice(statusIndex, 1);
  writeDB(db);
  res.json({ message: 'Status deleted' });
});

router.get('/tags', (req, res) => {
  const db = readDB();
  const tags = [...db.tags].sort((a, b) => a.name.localeCompare(b.name));
  res.json(tags);
});

router.post('/tags', (req, res) => {
  const db = readDB();
  const { name, color = '#1890ff' } = req.body;
  const id = generateId();
  
  if (db.tags.some(t => t.name === name)) {
    return res.status(400).json({ detail: 'Tag name already exists' });
  }
  
  const newTag = {
    id,
    name,
    color,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  
  db.tags.push(newTag);
  writeDB(db);
  res.json(newTag);
});

router.put('/tags/:id', (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const { name, color } = req.body;

  const tagIndex = db.tags.findIndex(t => t.id === id);
  
  if (tagIndex === -1) {
    return res.status(404).json({ detail: 'Tag not found' });
  }

  if (name && db.tags.some(t => t.id !== id && t.name === name)) {
    return res.status(400).json({ detail: 'Tag name already exists' });
  }

  db.tags[tagIndex] = {
    ...db.tags[tagIndex],
    name: name !== undefined ? name : db.tags[tagIndex].name,
    color: color !== undefined ? color : db.tags[tagIndex].color,
    updated_at: new Date().toISOString()
  };
  
  writeDB(db);
  res.json(db.tags[tagIndex]);
});

router.delete('/tags/:id', (req, res) => {
  const db = readDB();
  const { id } = req.params;
  
  const tagIndex = db.tags.findIndex(t => t.id === id);
  
  if (tagIndex === -1) {
    return res.status(404).json({ detail: 'Tag not found' });
  }

  db.tags.splice(tagIndex, 1);
  db.resource_tags = db.resource_tags.filter(rt => rt.tag_id !== id);
  writeDB(db);
  res.json({ message: 'Tag deleted' });
});

router.get('/admin/missing-files', (req, res) => {
  const db = readDB();
  const { host_id, start_date, end_date, page = 1, page_size = 20 } = req.query;

  let missingResources = db.resources.filter(r => r.is_file_missing === true);

  if (host_id) {
    missingResources = missingResources.filter(r => r.host_id === host_id);
  }

  if (start_date) {
    missingResources = missingResources.filter(r => 
      r.file_missing_at && r.file_missing_at >= start_date
    );
  }

  if (end_date) {
    missingResources = missingResources.filter(r => 
      r.file_missing_at && r.file_missing_at <= end_date
    );
  }

  missingResources.sort((a, b) => 
    new Date(b.file_missing_at) - new Date(a.file_missing_at)
  );

  const total = missingResources.length;
  const offset = (page - 1) * page_size;
  const paginatedResources = missingResources.slice(offset, offset + Number(page_size));

  const resourcesWithDetails = paginatedResources.map(resource => {
    const host = db.hosts.find(h => h.id === resource.host_id);
    const status = resource.status_id ? db.statuses.find(s => s.id === resource.status_id) : null;
    return { ...resource, host, status };
  });

  const totalSize = missingResources.reduce((sum, r) => sum + (r.file_size || 0), 0);

  res.json({
    data: resourcesWithDetails,
    pagination: {
      total,
      page: Number(page),
      page_size: Number(page_size),
      total_pages: Math.ceil(total / page_size)
    },
    stats: {
      total_count: total,
      total_size: totalSize
    }
  });
});

router.post('/admin/missing-files/delete', (req, res) => {
  const db = readDB();
  const { resource_ids } = req.body;

  if (!resource_ids || !Array.isArray(resource_ids) || resource_ids.length === 0) {
    return res.status(400).json({ detail: 'resource_ids is required and must be a non-empty array' });
  }

  let deletedCount = 0;
  const deletedIds = [];

  for (const id of resource_ids) {
    const resourceIndex = db.resources.findIndex(r => r.id === id && r.is_file_missing === true);
    if (resourceIndex !== -1) {
      db.resources.splice(resourceIndex, 1);
      db.resource_tags = db.resource_tags.filter(rt => rt.resource_id !== id);
      deletedIds.push(id);
      deletedCount++;
    }
  }

  writeDB(db);

  res.json({
    success: true,
    deleted_count: deletedCount,
    deleted_ids: deletedIds
  });
});

router.get('/admin/duplicates', (req, res) => {
  const db = readDB();
  const { type = 'filename', min_count = 2, page = 1, page_size = 20 } = req.query;

  const groups = {};
  
  for (const resource of db.resources) {
    let key;
    if (type === 'code') {
      if (!resource.code) continue;
      key = resource.code;
    } else {
      key = resource.filename;
    }

    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(resource);
  }

  const duplicateGroups = Object.entries(groups)
    .filter(([key, resources]) => resources.length >= min_count)
    .map(([key, resources]) => ({
      key,
      count: resources.length,
      resources: resources.map(r => {
        const host = db.hosts.find(h => h.id === r.host_id);
        const status = r.status_id ? db.statuses.find(s => s.id === r.status_id) : null;
        return { ...r, host, status };
      }).sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
    }))
    .sort((a, b) => b.count - a.count);

  const total = duplicateGroups.length;
  const offset = (page - 1) * page_size;
  const paginatedGroups = duplicateGroups.slice(offset, offset + Number(page_size));

  const totalFiles = duplicateGroups.reduce((sum, g) => sum + g.count, 0);

  res.json({
    data: paginatedGroups,
    pagination: {
      total,
      page: Number(page),
      page_size: Number(page_size),
      total_pages: Math.ceil(total / page_size)
    },
    stats: {
      group_count: total,
      total_files: totalFiles
    }
  });
});

router.get('/admin/duplicates/:group_key', (req, res) => {
  const db = readDB();
  const { group_key } = req.params;
  const { type = 'filename' } = req.query;

  const resources = db.resources.filter(r => {
    if (type === 'code') {
      return r.code === group_key;
    }
    return r.filename === group_key;
  });

  if (resources.length === 0) {
    return res.status(404).json({ detail: 'No duplicates found for this key' });
  }

  const resourcesWithDetails = resources.map(r => {
    const host = db.hosts.find(h => h.id === r.host_id);
    const status = r.status_id ? db.statuses.find(s => s.id === r.status_id) : null;
    return { ...r, host, status };
  }).sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));

  res.json({
    key: group_key,
    count: resources.length,
    resources: resourcesWithDetails
  });
});

router.post('/admin/duplicates/delete', (req, res) => {
  const db = readDB();
  const { keep_strategy = 'newest', group_keys, type = 'filename' } = req.body;

  if (!group_keys || !Array.isArray(group_keys) || group_keys.length === 0) {
    return res.status(400).json({ detail: 'group_keys is required and must be a non-empty array' });
  }

  let deletedCount = 0;
  const deletedIds = [];

  for (const key of group_keys) {
    const duplicates = db.resources.filter(r => {
      if (type === 'code') {
        return r.code === key;
      }
      return r.filename === key;
    });

    if (duplicates.length < 2) continue;

    duplicates.sort((a, b) => {
      if (keep_strategy === 'newest') {
        return new Date(b.updated_at) - new Date(a.updated_at);
      } else if (keep_strategy === 'oldest') {
        return new Date(a.updated_at) - new Date(b.updated_at);
      } else if (keep_strategy === 'largest') {
        return (b.file_size || 0) - (a.file_size || 0);
      }
      return 0;
    });

    const toDelete = duplicates.slice(1);

    for (const resource of toDelete) {
      const resourceIndex = db.resources.indexOf(resource);
      if (resourceIndex !== -1) {
        db.resources.splice(resourceIndex, 1);
        db.resource_tags = db.resource_tags.filter(rt => rt.resource_id === resource.id);
        deletedIds.push(resource.id);
        deletedCount++;
      }
    }
  }

  writeDB(db);

  res.json({
    success: true,
    deleted_count: deletedCount,
    deleted_ids: deletedIds
  });
});

module.exports = router;
