import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Table,
  Card,
  Input,
  Button,
  Select,
  Space,
  Tag,
  Popconfirm,
  message,
  Dropdown,
  Rate,
} from 'antd';
import {
  SearchOutlined,
  ReloadOutlined,
  DeleteOutlined,
  TagOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import type { ColumnsType, TablePaginationConfig } from 'antd/es/table';
import { resourceApi } from '../../services/api';
import { useAppStore } from '../../stores/appStore';
import { formatFileSize, formatDate } from '../../utils/format';
import type { Resource } from '../../types';
import styles from './ResourceList.module.css';

const { Search } = Input;

export default function ResourceList() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [resources, setResources] = useState<Resource[]>([]);
  const [total, setTotal] = useState(0);
  
  const {
    hosts,
    statuses,
    tags,
    queryParams,
    selectedResources,
    setQueryParams,
    setSelectedResources,
    clearSelection,
  } = useAppStore();

  const fetchResources = useCallback(async () => {
    setLoading(true);
    try {
      const response = await resourceApi.getList(queryParams);
      setResources(response.data);
      setTotal(response.pagination.total);
    } catch (error) {
      console.error('Failed to fetch resources:', error);
      message.error('获取资源列表失败');
    } finally {
      setLoading(false);
    }
  }, [queryParams]);

  useEffect(() => {
    fetchResources();
  }, [fetchResources]);

  const handleTableChange = (pagination: TablePaginationConfig, _filters: any, sorter: any) => {
    setQueryParams({
      page: pagination.current || 1,
      page_size: pagination.pageSize || 20,
      sort_by: sorter.field,
      sort_order: sorter.order === 'ascend' ? 'asc' : 'desc',
    });
  };

  const handleSearch = (keyword: string) => {
    setQueryParams({ keyword, page: 1 });
  };

  const handleFilterChange = (key: string, value: string | undefined) => {
    setQueryParams({ [key]: value, page: 1 });
  };

  const handleBatchAction = async (action: string, data?: Record<string, unknown>) => {
    if (selectedResources.length === 0) {
      message.warning('请先选择资源');
      return;
    }

    try {
      await resourceApi.batchUpdate(selectedResources, action, data || {});
      message.success('操作成功');
      clearSelection();
      fetchResources();
    } catch (error) {
      console.error('Batch action failed:', error);
      message.error('操作失败');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await resourceApi.delete(id);
      message.success('删除成功');
      fetchResources();
    } catch (error) {
      console.error('Delete failed:', error);
      message.error('删除失败');
    }
  };

  const columns: ColumnsType<Resource> = [
    {
      title: '文件名',
      dataIndex: 'filename',
      key: 'filename',
      ellipsis: true,
      sorter: true,
      render: (text: string, record: Resource) => (
        <div className={styles.filenameCell}>
          <span className={styles.fileIcon}>🎬</span>
          <div className={styles.fileInfo}>
            <div className={styles.filename}>{record.title || text}</div>
            {record.title && <div className={styles.originalName}>{text}</div>}
          </div>
        </div>
      ),
    },
    {
      title: '编号',
      dataIndex: 'code',
      key: 'code',
      width: 120,
      sorter: true,
      render: (code: string) => code ? <Tag color="blue">{code}</Tag> : '-',
    },
    {
      title: '大小',
      dataIndex: 'file_size',
      key: 'file_size',
      width: 100,
      render: (size: number) => formatFileSize(size),
      sorter: true,
    },
    {
      title: '原始路径',
      dataIndex: 'original_path',
      key: 'original_path',
      ellipsis: true,
      render: (path: string) => path || '-',
    },
    {
      title: '主机',
      dataIndex: ['host', 'name'],
      key: 'host_id',
      width: 100,
    },
    {
      title: '状态',
      dataIndex: ['status', 'name'],
      key: 'status_id',
      width: 80,
      render: (name: string, record: Resource) => {
        if (!record.status) return '-';
        return <Tag color={record.status.color}>{name}</Tag>;
      },
    },
    {
      title: '评分',
      dataIndex: 'rating',
      key: 'rating',
      width: 120,
      sorter: true,
      render: (rating: number) => {
        if (!rating) return '-';
        return <Rate disabled value={rating / 2} allowHalf />;
      },
    },
    {
      title: '标签',
      dataIndex: 'tags',
      key: 'tags',
      width: 150,
      render: (tags: Resource['tags']) => {
        if (!tags || tags.length === 0) return '-';
        return (
          <div className={styles.tags}>
            {tags.slice(0, 2).map((tag) => (
              <Tag key={tag.id} color={tag.color}>{tag.name}</Tag>
            ))}
            {tags.length > 2 && <span>+{tags.length - 2}</span>}
          </div>
        );
      },
    },
    {
      title: '创建时间',
      dataIndex: 'created_at_file',
      key: 'created_at_file',
      width: 150,
      render: (date: string) => formatDate(date),
      sorter: true,
    },
    {
      title: '操作',
      key: 'action',
      width: 120,
      render: (_: unknown, record: Resource) => (
        <Space>
          <Button type="link" size="small" onClick={() => navigate(`/resources/${record.id}`)}>
            编辑
          </Button>
          <Popconfirm
            title="确定删除此资源？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" size="small" danger>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const batchMenuItems = [
    {
      key: 'set_status',
      label: '设置状态',
      icon: <CheckCircleOutlined />,
      children: statuses.map((s) => ({
        key: `status_${s.id}`,
        label: s.name,
        onClick: () => handleBatchAction('set_status', { status_id: s.id }),
      })),
    },
    {
      key: 'add_tags',
      label: '添加标签',
      icon: <TagOutlined />,
      children: tags.map((t) => ({
        key: `tag_${t.id}`,
        label: t.name,
        onClick: () => handleBatchAction('add_tags', { tag_ids: [t.id] }),
      })),
    },
    {
      key: 'delete',
      label: '删除',
      icon: <DeleteOutlined />,
      onClick: () => handleBatchAction('delete'),
    },
  ];

  return (
    <div className={styles.resourceList}>
      <Card className={styles.filterCard}>
        <div className={styles.filterRow}>
          <Search
            placeholder="搜索文件名、标题、描述、编号..."
            allowClear
            onSearch={handleSearch}
            style={{ width: 300 }}
            enterButton={<SearchOutlined />}
          />
          <Space wrap>
            <Select
              placeholder="主机"
              allowClear
              style={{ width: 120 }}
              value={queryParams.host_id}
              onChange={(v) => handleFilterChange('host_id', v)}
              options={hosts.map((h) => ({ value: h.id, label: h.name }))}
            />
            <Select
              placeholder="状态"
              allowClear
              style={{ width: 100 }}
              value={queryParams.status_id}
              onChange={(v) => handleFilterChange('status_id', v)}
              options={statuses.map((s) => ({ value: s.id, label: s.name }))}
            />
            <Select
              placeholder="标签"
              allowClear
              style={{ width: 120 }}
              value={queryParams.tags?.[0]}
              onChange={(v) => handleFilterChange('tags', v ? [v] : undefined as any)}
              options={tags.map((t) => ({ value: t.id, label: t.name }))}
            />
          </Space>
          <Button icon={<ReloadOutlined />} onClick={() => fetchResources()}>
            刷新
          </Button>
        </div>
      </Card>

      <Card className={styles.tableCard}>
        <div className={styles.tableHeader}>
          <span>
            已选择 {selectedResources.length} 项
            {selectedResources.length > 0 && (
              <Button type="link" onClick={clearSelection}>
                取消选择
              </Button>
            )}
          </span>
          {selectedResources.length > 0 && (
            <Dropdown menu={{ items: batchMenuItems }} placement="bottomRight">
              <Button>批量操作</Button>
            </Dropdown>
          )}
        </div>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={resources}
          loading={loading}
          rowSelection={{
            selectedRowKeys: selectedResources,
            onChange: (keys) => setSelectedResources(keys as string[]),
          }}
          pagination={{
            current: queryParams.page,
            pageSize: queryParams.page_size,
            total,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (t) => `共 ${t} 条`,
          }}
          onChange={handleTableChange}
          scroll={{ x: 1200 }}
        />
      </Card>
    </div>
  );
}
