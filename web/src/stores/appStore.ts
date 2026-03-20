import { create } from 'zustand';
import type { Host, Status, Tag, ResourceQueryParams } from '../types';

interface AppState {
  hosts: Host[];
  statuses: Status[];
  tags: Tag[];
  queryParams: ResourceQueryParams;
  selectedResources: string[];
  
  setHosts: (hosts: Host[]) => void;
  setStatuses: (statuses: Status[]) => void;
  setTags: (tags: Tag[]) => void;
  setQueryParams: (params: Partial<ResourceQueryParams>) => void;
  resetQueryParams: () => void;
  setSelectedResources: (ids: string[]) => void;
  toggleResourceSelection: (id: string) => void;
  clearSelection: () => void;
}

const defaultQueryParams: ResourceQueryParams = {
  page: 1,
  page_size: 20,
  sort_by: 'created_at',
  sort_order: 'desc',
};

export const useAppStore = create<AppState>((set) => ({
  hosts: [],
  statuses: [],
  tags: [],
  queryParams: defaultQueryParams,
  selectedResources: [],

  setHosts: (hosts) => set({ hosts }),
  setStatuses: (statuses) => set({ statuses }),
  setTags: (tags) => set({ tags }),
  
  setQueryParams: (params) =>
    set((state) => ({
      queryParams: { ...state.queryParams, ...params },
    })),
  
  resetQueryParams: () => set({ queryParams: defaultQueryParams }),
  
  setSelectedResources: (ids) => set({ selectedResources: ids }),
  
  toggleResourceSelection: (id) =>
    set((state) => ({
      selectedResources: state.selectedResources.includes(id)
        ? state.selectedResources.filter((rid) => rid !== id)
        : [...state.selectedResources, id],
    })),
  
  clearSelection: () => set({ selectedResources: [] }),
}));
