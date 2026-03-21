const express = require('express');
const router = express.Router();
const { getDb, saveDB, generateId, readDB } = require('../database');

router.get('/stats/dashboard', (req, res) => {
  const db = getDb();
  
  const totalResult = db.exec("SELECT COUNT(*) as count, COALESCE(SUM(file_size), 0) as total_size FROM resources");
  const totalResources = totalResult[0]?.values[0]?.[0] || 0;
  const totalSize = totalResult[0]?.values[0]?.[1] || 0;

  const hostResult = db.exec("SELECT COUNT(*) FROM hosts");
  const hostCount = hostResult[0]?.values[0]?.[0] || 0;

  const today = new Date().toISOString().split('T')[0];
  const todayResult = db.exec("SELECT COUNT(*) FROM resources WHERE created_at LIKE ?", [today + '%']);
  const todayAdded = todayResult[0]?.values[0]?.[0] || 0;

  const statusesResult = db.exec("SELECT id, name FROM statuses ORDER BY sort_order");
  const statuses = statusesResult[0] ? statusesResult[0].values.map(row => ({ id: row[0], name: row[1] })) : [];

  const statusDistribution = statuses.map(status => {
    const countResult = db.exec("SELECT COUNT(*) FROM resources WHERE status_id = ?", [status.id]);
    return {
      status_id: status.id,
      status_name: status.name,
      count: countResult[0]?.values[0]?.[0] || 0
    };
  });

  const recentResult = db.exec(`
    SELECT r.id, r.filename, r.file_path, r.file_size, r.file_type, r.code, r.status_id, r.host_id, r.created_at
    FROM resources r
    ORDER BY r.created_at DESC
    LIMIT 10
  `);
  const recentResources = recentResult[0] ? recentResult[0].values.map(row => ({
    id: row[0],
    filename: row[1],
    file_path: row[2],
    file_size: row[3],
    file_type: row[4],
    code: row[5],
    status_id: row[6],
    host_id: row[7],
    created_at: row[8]
  })) : [];

  const hostsResult = db.exec("SELECT id, name, status, last_sync_at FROM hosts");
  const hosts = hostsResult[0] ? hostsResult[0].values.map(row => {
    const countResult = db.exec("SELECT COUNT(*) FROM resources WHERE host_id = ?", [row[0]]);
    const sizeResult = db.exec("SELECT COALESCE(SUM(file_size), 0) FROM resources WHERE host_id = ?", [row[0]]);
    return {
      id: row[0],
      name: row[1],
      status: row[2],
      last_sync_at: row[3],
      resource_count: countResult[0]?.values[0]?.[0] || 0,
      total_size: sizeResult[0]?.values[0]?.[0] || 0
    };
  }) : [];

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
  const db = getDb();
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

  const conditions = [];
  const params = [];

  if (tag_id) {
    conditions.push("r.id IN (SELECT resource_id FROM resource_tags WHERE tag_id = ?)");
    params.push(tag_id);
  }

  if (keyword) {
    conditions.push("(r.filename LIKE ? OR r.title LIKE ? OR r.code LIKE ?)");
    const kw = `%${keyword}%`;
    params.push(kw, kw, kw);
  }

  if (code) {
    conditions.push("r.code LIKE ?");
    params.push(`%${code}%`);
  }

  if (host_id) {
    conditions.push("r.host_id = ?");
    params.push(host_id);
  }

  if (status_id) {
    conditions.push("r.status_id = ?");
    params.push(status_id);
  }

  if (file_type) {
    conditions.push("r.file_type = ?");
    params.push(file_type);
  }

  if (min_size !== undefined) {
    conditions.push("r.file_size >= ?");
    params.push(Number(min_size));
  }

  if (max_size !== undefined) {
    conditions.push("r.file_size <= ?");
    params.push(Number(max_size));
  }

  const whereClause = conditions.length > 0 ? "WHERE " + conditions.join(" AND ") : "";
  
  const validSortColumns = ['filename', 'created_at', 'modified_at', 'file_size', 'code', 'rating'];
  const sortColumn = validSortColumns.includes(sort_by) ? sort_by : 'created_at';
  const order = sort_order === 'asc' ? 'ASC' : 'DESC';

  const countSql = `SELECT COUNT(*) FROM resources r ${whereClause}`;
  const countResult = db.exec(countSql, params);
  const total = countResult[0]?.values[0]?.[0] || 0;

  const offset = (Number(page) - 1) * Number(page_size);
  const dataSql = `
    SELECT r.id, r.host_id, r.filename, r.file_path, r.original_path, r.file_size, 
           r.file_type, r.code, r.title, r.status_id, r.rating, r.created_at, r.updated_at
    FROM resources r 
    ${whereClause}
    ORDER BY r.${sortColumn} ${order}
    LIMIT ? OFFSET ?
  `;
  const dataParams = [...params, Number(page_size), offset];
  const dataResult = db.exec(dataSql, dataParams);

  const resources = dataResult[0] ? dataResult[0].values.map(row => ({
    id: row[0],
    host_id: row[1],
    filename: row[2],
    file_path: row[3],
    original_path: row[4],
    file_size: row[5],
    file_type: row[6],
    code: row[7],
    title: row[8],
    status_id: row[9],
    rating: row[10],
    created_at: row[11],
    updated_at: row[12]
  })) : [];

  res.json({
    data: resources,
    pagination: {
      total,
      page: Number(page),
      page_size: Number(page_size),
      total_pages: Math.ceil(total / Number(page_size))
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

  saveDB();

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
  saveDB();
  
  res.json({ message: 'Resource deleted' });
});

router.get('/hosts', (req, res) => {
  const db = getDb();
  const result = db.exec("SELECT id, name, hostname, ip_address, os_type, status, last_sync_at, created_at, updated_at FROM hosts ORDER BY name");
  const hosts = result[0] ? result[0].values.map(row => ({
    id: row[0],
    name: row[1],
    hostname: row[2],
    ip_address: row[3],
    os_type: row[4],
    status: row[5],
    last_sync_at: row[6],
    created_at: row[7],
    updated_at: row[8]
  })) : [];
  res.json(hosts);
});

router.post('/hosts', (req, res) => {
  const db = getDb();
  const { name, hostname, ip_address, os_type, status } = req.body;
  
  const now = new Date().toISOString();
  
  const existingHost = db.exec("SELECT id, name, hostname, os_type, status, last_sync_at, created_at, updated_at FROM hosts WHERE hostname = ?", [hostname]);
  
  let host;
  
  if (!existingHost[0] || !existingHost[0].values[0]) {
    const id = generateId();
    db.run(`
      INSERT INTO hosts (id, name, hostname, ip_address, os_type, status, last_sync_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [id, name, hostname, ip_address || null, os_type, status || 'online', now, now, now]);
    
    host = {
      id,
      name,
      hostname,
      ip_address,
      os_type,
      status: status || 'online',
      last_sync_at: now,
      created_at: now,
      updated_at: now
    };
  } else {
    const row = existingHost[0].values[0];
    db.run("UPDATE hosts SET name = ?, ip_address = ?, status = ?, last_sync_at = ?, updated_at = ? WHERE hostname = ?",
      [name || row[1], ip_address || row[3], status || row[4], now, now, hostname]);
    
    host = {
      id: row[0],
      name: name || row[1],
      hostname: row[2],
      ip_address: ip_address || row[3],
      os_type: row[4],
      status: status || row[4],
      last_sync_at: now,
      created_at: row[6],
      updated_at: now
    };
  }
  
  saveDB();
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
  
  saveDB();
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
  const db = getDb();
  const { host_id, files, is_finished, stats, scan_mode, scanned_paths } = req.body;
  
  if (!host_id) {
    return res.status(400).json({ detail: 'host_id is required' });
  }
  
  const hostResult = db.exec("SELECT id FROM hosts WHERE id = ?", [host_id]);
  if (!hostResult[0] || !hostResult[0].values[0]) {
    return res.status(404).json({ detail: 'Host not found' });
  }
  
  const now = new Date().toISOString();
  const defaultStatusResult = db.exec("SELECT id FROM statuses WHERE is_default = 1 LIMIT 1");
  const defaultStatusId = defaultStatusResult[0]?.values[0]?.[0] || 'status-1';
  
  let addedCount = 0;
  let updatedCount = 0;
  let missingCount = 0;
  
  const scannedFilePaths = new Set();
  
  if (files && files.length > 0) {
    const stmt = db.prepare("SELECT id FROM resources WHERE host_id = ? AND file_path = ?");
    
    const insertStmt = db.prepare(`
      INSERT INTO resources (id, host_id, filename, file_path, original_path, file_size, file_type, file_hash, 
        created_at_file, modified_at_file, code, code_prefix, code_number, title, description, 
        status_id, rating, notes, is_deleted, is_file_missing, file_missing_at, last_scan_at, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, NULL, ?, ?, ?)
    `);
    
    const updateStmt = db.prepare(`
      UPDATE resources SET filename = ?, file_path = ?, original_path = COALESCE(?, original_path),
        file_size = ?, file_type = ?, file_hash = COALESCE(?, file_hash),
        created_at_file = COALESCE(?, created_at_file), modified_at_file = COALESCE(?, modified_at_file),
        code = COALESCE(?, code), code_prefix = COALESCE(?, code_prefix), code_number = COALESCE(?, code_number),
        is_file_missing = 0, file_missing_at = NULL, last_scan_at = ?, updated_at = ?
      WHERE host_id = ? AND file_path = ?
    `);
    
    for (const file of files) {
      scannedFilePaths.add(file.file_path);
      
      stmt.bind([host_id, file.file_path]);
      const exists = stmt.step();
      stmt.reset();
      
      if (exists) {
        updateStmt.run([
          file.filename,
          file.file_path,
          file.original_path || null,
          file.file_size,
          file.file_type,
          file.file_hash || null,
          file.created_at_file || null,
          file.modified_at_file || null,
          file.code || null,
          file.code_prefix || null,
          file.code_number || null,
          now,
          now,
          host_id,
          file.file_path
        ]);
        updatedCount++;
      } else {
        const id = generateId();
        const title = file.code ? `${file.code} 作品` : file.filename.replace(/\.[^/.]+$/, '');
        const description = file.code ? `编号�?${file.code} 的资源文件` : '';
        
        insertStmt.run([
          id, host_id, file.filename, file.file_path, file.original_path || null,
          file.file_size, file.file_type, file.file_hash || null,
          file.created_at_file || now, file.modified_at_file || now,
          file.code || null, file.code_prefix || null, file.code_number || null,
          title, description, defaultStatusId, null, '',
          now, now, now
        ]);
        addedCount++;
      }
    }
    
    stmt.free();
    insertStmt.free();
    updateStmt.free();
  }
  
  if (is_finished && scan_mode === 'full') {
    const allResources = db.exec("SELECT id, file_path, is_file_missing FROM resources WHERE host_id = ?", [host_id]);
    
    if (allResources[0]) {
      for (const row of allResources[0].values) {
        const [resId, filePath, currentMissing] = row;
        if (!scannedFilePaths.has(filePath) && !currentMissing) {
          db.run("UPDATE resources SET is_file_missing = 1, file_missing_at = ?, last_scan_at = ?, updated_at = ? WHERE id = ?",
            [now, now, now, resId]);
          missingCount++;
        }
      }
    }
  }
  
  if (is_finished) {
    db.run("UPDATE hosts SET last_sync_at = ?, updated_at = ? WHERE id = ?", [now, now, host_id]);
  }
  
  saveDB();
  
  res.json({
    success: true,
    received_count: files?.length || 0,
    added: addedCount,
    updated: updatedCount,
    missing: missingCount
  });
});

router.get('/statuses', (req, res) => {
  const db = getDb();
  const result = db.exec("SELECT id, name, color, sort_order, is_default, created_at, updated_at FROM statuses ORDER BY sort_order");
  const statuses = result[0] ? result[0].values.map(row => ({
    id: row[0],
    name: row[1],
    color: row[2],
    sort_order: row[3],
    is_default: !!row[4],
    created_at: row[5],
    updated_at: row[6]
  })) : [];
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
  saveDB();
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
  
  saveDB();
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
  saveDB();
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
  saveDB();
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
  
  saveDB();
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
  saveDB();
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

  saveDB();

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

  saveDB();

  res.json({
    success: true,
    deleted_count: deletedCount,
    deleted_ids: deletedIds
  });
});

router.post('/admin/clear-all', (req, res) => {
  const db = getDb();
  
  db.run("DELETE FROM resource_tags");
  db.run("DELETE FROM resources");
  db.run("DELETE FROM host_directories");
  db.run("DELETE FROM hosts");
  
  saveDB();
  
  res.json({ 
    success: true, 
    message: 'All data cleared successfully' 
  });
});

module.exports = router;
