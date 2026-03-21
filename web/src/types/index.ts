export interface Host {
  id: string;
  name: string;
  hostname?: string;
  ip_address?: string;
  os_type: 'windows' | 'linux' | 'nas';
  status: 'online' | 'offline' | 'syncing';
  agent_version?: string;
  last_sync_at?: string;
  resource_count?: number;
  total_size?: number;
  created_at: string;
  updated_at: string;
}

export interface Status {
  id: string;
  name: string;
  color: string;
  sort_order: number;
  is_default: boolean;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
}

export interface Resource {
  id: string;
  host_id: string;
  host?: Host;
  filename: string;
  file_path: string;
  original_path?: string;
  file_size: number;
  file_type: string;
  file_hash?: string;
  created_at_file?: string;
  modified_at_file?: string;
  code?: string;
  code_prefix?: string;
  code_number?: string;
  title?: string;
  description?: string;
  status_id?: string;
  status?: Status;
  tags?: Tag[];
  rating?: number;
  notes?: string;
  is_deleted: boolean;
  is_file_missing?: boolean;
  file_missing_at?: string | null;
  last_scan_at?: string;
  created_at: string;
  updated_at: string;
}

export interface PaginationParams {
  page: number;
  page_size: number;
}

export interface ResourceQueryParams extends PaginationParams {
  keyword?: string;
  code?: string;
  code_prefix?: string;
  host_id?: string;
  status_id?: string;
  tags?: string[];
  min_size?: number;
  max_size?: number;
  start_date?: string;
  end_date?: string;
  sort_by?: 'created_at' | 'file_size' | 'rating' | 'filename' | 'code';
  sort_order?: 'asc' | 'desc';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  };
}

export interface DashboardStats {
  total_resources: number;
  total_size: number;
  host_count: number;
  today_added: number;
  status_distribution: Array<{
    status_id: string;
    status_name: string;
    count: number;
  }>;
  recent_resources: Resource[];
  hosts?: Array<{
    id: string;
    name: string;
    status: string;
    last_sync_at?: string;
    resource_count: number;
    total_size: number;
  }>;
}

export interface MissingFileQueryParams extends PaginationParams {
  host_id?: string;
  start_date?: string;
  end_date?: string;
}

export interface MissingFilesResponse {
  data: Resource[];
  pagination: {
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  };
  stats: {
    total_count: number;
    total_size: number;
  };
}

export interface DuplicateGroup {
  key: string;
  count: number;
  resources: Resource[];
}

export interface DuplicateQueryParams extends PaginationParams {
  type: 'filename' | 'code';
  min_count?: number;
}

export interface DuplicatesResponse {
  data: DuplicateGroup[];
  pagination: {
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
  };
  stats: {
    group_count: number;
    total_files: number;
  };
}

export interface DuplicateDetailResponse {
  key: string;
  count: number;
  resources: Resource[];
}
