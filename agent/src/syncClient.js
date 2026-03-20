const axios = require('axios');

class SyncClient {
  constructor(config) {
    this.config = config;
    this.hostId = null;
    this.api = axios.create({
      baseURL: this.config.get('server.url'),
      timeout: 30000,
    });

    const token = this.config.get('server.token');
    if (token) {
      this.api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    }
  }

  async registerHost() {
    const hostData = {
      name: this.config.get('host.name'),
      hostname: require('os').hostname(),
      os_type: this.config.get('host.type'),
      status: 'online',
    };

    try {
      const response = await this.api.post('/api/hosts', hostData);
      this.hostId = response.data.id;
      console.log(`Host registered with ID: ${this.hostId}`);
      return this.hostId;
    } catch (error) {
      console.error('Failed to register host:', error.response?.data || error.message);
      throw error;
    }
  }

  async updateHostStatus(status) {
    if (!this.hostId) {
      console.warn('Host not registered, cannot update status');
      return;
    }

    try {
      await this.api.put(`/api/hosts/${this.hostId}`, {
        status,
        last_sync_at: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Failed to update host status:', error.response?.data || error.message);
    }
  }

  async syncFiles(files, scanMode = 'incremental', scannedPaths = []) {
    if (!this.hostId) {
      await this.registerHost();
    }

    const batchSize = this.config.get('sync.batch_size') || 100;
    const totalFiles = files.length;
    let added = 0;
    let updated = 0;
    let deleted = 0;
    let missing = 0;

    console.log(`Starting ${scanMode} sync of ${totalFiles} files...`);

    try {
      await this.updateHostStatus('syncing');

      for (let i = 0; i < totalFiles; i += batchSize) {
        const batch = files.slice(i, i + batchSize);
        console.log(`Syncing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(totalFiles / batchSize)}`);

        const syncData = {
          host_id: this.hostId,
          files: batch.map(file => ({
            ...file,
            action: 'add',
          })),
          is_finished: i + batchSize >= totalFiles,
          scan_mode: scanMode,
          scanned_paths: scannedPaths,
          stats: {
            scanned: totalFiles,
            added: batch.length,
            updated: 0,
            deleted: 0,
          },
        };

        const response = await this.api.post('/api/sync/report', syncData);
        added += response.data.added || 0;
        updated += response.data.updated || 0;
        missing += response.data.missing || 0;
      }

      await this.updateHostStatus('online');
      console.log(`Sync completed: ${added} added, ${updated} updated, ${missing} missing`);
      return { added, updated, deleted, missing };
    } catch (error) {
      await this.updateHostStatus('offline');
      console.error('Sync failed:', error.response?.data || error.message);
      throw error;
    }
  }

  async getExistingResources() {
    if (!this.hostId) {
      return [];
    }

    try {
      const response = await this.api.get('/api/resources', {
        params: {
          host_id: this.hostId,
          page_size: 10000,
        },
      });
      return response.data.data || [];
    } catch (error) {
      console.error('Failed to get existing resources:', error.response?.data || error.message);
      return [];
    }
  }
}

module.exports = SyncClient;
