import axios from 'axios';
import type { Resource, ResourceQueryParams, PaginatedResponse, Host, Status, Tag, DashboardStats, MissingFileQueryParams, MissingFilesResponse, DuplicateQueryParams, DuplicatesResponse, DuplicateDetailResponse } from '../types';

export const api = axios.create({
  baseURL: 'http://localhost:8000/api',
  timeout: 10000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const resourceApi = {
  getList: async (params: ResourceQueryParams): Promise<PaginatedResponse<Resource>> => {
    const response = await api.get('/resources', { params });
    return response.data;
  },

  getById: async (id: string): Promise<Resource> => {
    const response = await api.get(`/resources/${id}`);
    return response.data;
  },

  update: async (id: string, data: Partial<Resource>): Promise<Resource> => {
    const response = await api.put(`/resources/${id}`, data);
    return response.data;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/resources/${id}`);
  },

  batchUpdate: async (resourceIds: string[], action: string, data: Record<string, unknown>): Promise<{ success: boolean; affected_count: number }> => {
    const response = await api.put('/resources/batch', { resource_ids: resourceIds, action, data });
    return response.data;
  },
};

export const hostApi = {
  getList: async (): Promise<Host[]> => {
    const response = await api.get('/hosts');
    return response.data;
  },

  getById: async (id: string): Promise<Host> => {
    const response = await api.get(`/hosts/${id}`);
    return response.data;
  },

  triggerSync: async (id: string): Promise<void> => {
    await api.post(`/hosts/${id}/sync`);
  },
};

export const statusApi = {
  getList: async (): Promise<Status[]> => {
    const response = await api.get('/statuses');
    return response.data;
  },

  create: async (data: Partial<Status>): Promise<Status> => {
    const response = await api.post('/statuses', data);
    return response.data;
  },

  update: async (id: string, data: Partial<Status>): Promise<Status> => {
    const response = await api.put(`/statuses/${id}`, data);
    return response.data;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/statuses/${id}`);
  },
};

export const tagApi = {
  getList: async (): Promise<Tag[]> => {
    const response = await api.get('/tags');
    return response.data;
  },

  create: async (data: Partial<Tag>): Promise<Tag> => {
    const response = await api.post('/tags', data);
    return response.data;
  },

  update: async (id: string, data: Partial<Tag>): Promise<Tag> => {
    const response = await api.put(`/tags/${id}`, data);
    return response.data;
  },

  delete: async (id: string): Promise<void> => {
    await api.delete(`/tags/${id}`);
  },
};

export const statsApi = {
  getDashboard: async (): Promise<DashboardStats> => {
    const response = await api.get('/stats/dashboard');
    return response.data;
  },
};

export const adminMissingFilesApi = {
  getList: async (params: MissingFileQueryParams): Promise<MissingFilesResponse> => {
    const response = await api.get('/admin/missing-files', { params });
    return response.data;
  },

  batchDelete: async (resourceIds: string[]): Promise<{ success: boolean; deleted_count: number; deleted_ids: string[] }> => {
    const response = await api.post('/admin/missing-files/delete', { resource_ids: resourceIds });
    return response.data;
  },
};

export const adminDuplicatesApi = {
  getList: async (params: DuplicateQueryParams): Promise<DuplicatesResponse> => {
    const response = await api.get('/admin/duplicates', { params });
    return response.data;
  },

  getDetail: async (groupKey: string, type: 'filename' | 'code' = 'filename'): Promise<DuplicateDetailResponse> => {
    const response = await api.get(`/admin/duplicates/${encodeURIComponent(groupKey)}`, { params: { type } });
    return response.data;
  },

  batchDelete: async (groupKeys: string[], keepStrategy: 'newest' | 'oldest' | 'largest' = 'newest', type: 'filename' | 'code' = 'filename'): Promise<{ success: boolean; deleted_count: number; deleted_ids: string[] }> => {
    const response = await api.post('/admin/duplicates/delete', {
      group_keys: groupKeys,
      keep_strategy: keepStrategy,
      type
    });
    return response.data;
  },
};

export default api;
