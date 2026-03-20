import { useState, useEffect } from 'react';
import { Table, Card, Button, Select, DatePicker, Space, Modal, message, Tag, Statistic, Row, Col } from 'antd';
import { DeleteOutlined, DownloadOutlined } from '@ant-design/icons';
import { api } from '../../services/api';
import { formatFileSize, formatDate } from '../../utils/format';
import type { Host, Resource, Status } from '../../types';

const { RangePicker } = DatePicker;

interface MissingFile extends Resource {
  host?: Host;
  status?: Status;
  is_file_missing: boolean;
  file_missing_at: string | null;
}

export default function MissingFilesPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<MissingFile[]>([]);
  const [hosts, setHosts] = useState<Host[]>([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [filters, setFilters] = useState<{
    host_id: string | null;
    dateRange: [any, any] | null;
  }>({
    host_id: null,
    dateRange: null,
  });
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });
  const [stats, setStats] = useState({
    total_count: 0,
    total_size: 0,
  });

  useEffect(() => {
    fetchHosts();
    fetchData();
  }, []);

  const fetchHosts = async () => {
    try {
      const response = await api.get('/hosts');
      setHosts(response.data || []);
    } catch (error) {
      console.error('Failed to fetch hosts:', error);
    }
  };

  const fetchData = async (page = 1, pageSize = 20) => {
    setLoading(true);
    try {
      const params: any = {
        page,
        page_size: pageSize,
      };

      if (filters.host_id) {
        params.host_id = filters.host_id;
      }

      if (filters.dateRange && filters.dateRange.length === 2) {
        params.start_date = filters.dateRange[0].toISOString();
        params.end_date = filters.dateRange[1].toISOString();
      }

      const response = await api.get('/admin/missing-files', { params });
      
      setData(response.data.data || []);
      setPagination({
        current: response.data.pagination.page,
        pageSize: response.data.pagination.page_size,
        total: response.data.pagination.total,
      });
      setStats(response.data.stats || {});
    } catch (error) {
      console.error('Failed to fetch missing files:', error);
      message.error('获取失效文件列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchData(1, pagination.pageSize);
  };

  const handleReset = () => {
    setFilters({
      host_id: null,
      dateRange: null,
    });
    fetchData(1, pagination.pageSize);
  };

  const handleBatchDelete = () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请先选择要删除的记录');
      return;
    }

    Modal.confirm({
      title: '确认删除',
      content: `确定要删除选中的 ${selectedRowKeys.length} 条失效记录吗？此操作不可恢复。`,
      okText: '确定',
      cancelText: '取消',
      okType: 'danger',
      onOk: async () => {
        try {
          setLoading(true);
          await api.post('/admin/missing-files/delete', {
            resource_ids: selectedRowKeys,
          });
          message.success('删除成功');
          setSelectedRowKeys([]);
          fetchData(pagination.current, pagination.pageSize);
        } catch (error) {
          console.error('Failed to delete missing files:', error);
          message.error('删除失败');
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const handleExport = () => {
    const csvContent = [
      ['文件名', '路径', '大小', '主机', '失效时间'].join(','),
      ...data.map(item => [
        item.filename,
        item.file_path,
        formatFileSize(item.file_size),
        item.host?.name || '',
        formatDate(item.file_missing_at || undefined),
      ].join(','))
    ].join('\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `missing-files-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    message.success('导出成功');
  };

  const columns = [
    {
      title: '文件名',
      dataIndex: 'filename',
      key: 'filename',
      width: 250,
      ellipsis: true,
    },
    {
      title: '路径',
      dataIndex: 'file_path',
      key: 'file_path',
      ellipsis: true,
    },
    {
      title: '大小',
      dataIndex: 'file_size',
      key: 'file_size',
      width: 120,
      render: (size: number) => formatFileSize(size),
    },
    {
      title: '主机',
      dataIndex: ['host', 'name'],
      key: 'host',
      width: 150,
    },
    {
      title: '失效时间',
      dataIndex: 'file_missing_at',
      key: 'file_missing_at',
      width: 180,
      render: (date: string) => formatDate(date),
    },
    {
      title: '状态',
      dataIndex: ['status', 'name'],
      key: 'status',
      width: 100,
      render: (_: any, record: MissingFile) => {
        const status = record.status;
        return status ? (
          <Tag color={status.color}>{status.name}</Tag>
        ) : null;
      },
    },
  ];

  const rowSelection = {
    selectedRowKeys,
    onChange: (keys: React.Key[]) => setSelectedRowKeys(keys),
  };

  return (
    <div style={{ padding: '24px' }}>
      <Card title="失效文件管理" style={{ marginBottom: '16px' }}>
        <Row gutter={16} style={{ marginBottom: '16px' }}>
          <Col span={6}>
            <Statistic
              title="失效记录总数"
              value={stats.total_count}
              suffix="条"
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="占用空间"
              value={formatFileSize(stats.total_size)}
            />
          </Col>
        </Row>

        <Space style={{ marginBottom: '16px' }} wrap>
          <Select
            placeholder="选择主机"
            style={{ width: 200 }}
            allowClear
            value={filters.host_id}
            onChange={(value) => setFilters({ ...filters, host_id: value })}
          >
            {hosts.map(host => (
              <Select.Option key={host.id} value={host.id}>
                {host.name}
              </Select.Option>
            ))}
          </Select>

          <RangePicker
            value={filters.dateRange}
            onChange={(dates) => setFilters({ ...filters, dateRange: dates as any })}
          />

          <Button type="primary" onClick={handleSearch}>
            查询
          </Button>
          <Button onClick={handleReset}>
            重置
          </Button>
        </Space>

        <Space style={{ marginBottom: '16px' }}>
          <Button
            danger
            icon={<DeleteOutlined />}
            onClick={handleBatchDelete}
            disabled={selectedRowKeys.length === 0}
          >
            批量删除 {selectedRowKeys.length > 0 && `(${selectedRowKeys.length})`}
          </Button>
          <Button
            icon={<DownloadOutlined />}
            onClick={handleExport}
          >
            导出列表
          </Button>
        </Space>

        <Table
          rowSelection={rowSelection}
          columns={columns}
          dataSource={data}
          rowKey="id"
          loading={loading}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 条`,
            onChange: (page, pageSize) => fetchData(page, pageSize),
          }}
        />
      </Card>
    </div>
  );
}
