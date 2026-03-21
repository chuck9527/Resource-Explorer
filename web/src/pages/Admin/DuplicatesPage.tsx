import { useState, useEffect } from 'react';
import { Table, Card, Button, Select, InputNumber, Space, Modal, message, Tag, Statistic, Row, Col, Radio, Tooltip } from 'antd';
import { DeleteOutlined, DownOutlined, RightOutlined } from '@ant-design/icons';
import { api } from '../../services/api';
import { formatFileSize, formatDate } from '../../utils/format';
import type { Host, Resource, Status } from '../../types';

interface DuplicateResource extends Resource {
  host?: Host;
  status?: Status;
}

interface DuplicateGroup {
  key: string;
  count: number;
  resources: DuplicateResource[];
}

export default function DuplicatesPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<DuplicateGroup[]>([]);
  const [selectedGroupKeys, setSelectedGroupKeys] = useState<React.Key[]>([]);
  const [filterType, setFilterType] = useState<'filename' | 'code'>('code');
  const [minCount, setMinCount] = useState(2);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 20,
    total: 0,
  });
  const [stats, setStats] = useState({
    group_count: 0,
    total_files: 0,
  });
  const [keepStrategy, setKeepStrategy] = useState<'newest' | 'oldest' | 'largest'>('newest');

  useEffect(() => {
    fetchData();
  }, [filterType, minCount]);

  const fetchData = async (page = 1, pageSize = 20) => {
    setLoading(true);
    try {
      const response = await api.get('/admin/duplicates', {
        params: {
          type: filterType,
          min_count: minCount,
          page,
          page_size: pageSize,
        },
      });

      setData(response.data.data || []);
      setPagination({
        current: response.data.pagination.page,
        pageSize: response.data.pagination.page_size,
        total: response.data.pagination.total,
      });
      setStats(response.data.stats || {});
    } catch (error) {
      console.error('Failed to fetch duplicates:', error);
      message.error('获取重复记录列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleBatchDelete = () => {
    if (selectedGroupKeys.length === 0) {
      message.warning('请先选择要处理的重复组');
      return;
    }

    const totalToDelete = selectedGroupKeys.reduce((sum: number, key) => {
      const group = data.find(g => g.key === key);
      return sum + (group ? group.count - 1 : 0);
    }, 0);

    Modal.confirm({
      title: '确认删除',
      content: (
        <div>
          <p>确定要删除选中的 {selectedGroupKeys.length} 组重复记录吗？</p>
          <p>将删除 {totalToDelete} 条记录，每组保留一条。</p>
          <div style={{ marginTop: '16px' }}>
            <p>保留策略：</p>
            <Radio.Group value={keepStrategy} onChange={(e) => setKeepStrategy(e.target.value)}>
              <Radio value="newest">保留最新的</Radio>
              <Radio value="oldest">保留最旧的</Radio>
              <Radio value="largest">保留最大的</Radio>
            </Radio.Group>
          </div>
        </div>
      ),
      okText: '确定',
      cancelText: '取消',
      okType: 'danger',
      onOk: async () => {
        try {
          setLoading(true);
          await api.post('/admin/duplicates/delete', {
            group_keys: selectedGroupKeys,
            type: filterType,
            keep_strategy: keepStrategy,
          });
          message.success('删除成功');
          setSelectedGroupKeys([]);
          fetchData(pagination.current, pagination.pageSize);
        } catch (error) {
          console.error('Failed to delete duplicates:', error);
          message.error('删除失败');
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const handleDeleteGroup = (groupKey: string) => {
    Modal.confirm({
      title: '确认删除',
      content: (
        <div>
          <p>确定要删除该组的重复记录吗？</p>
          <div style={{ marginTop: '16px' }}>
            <p>保留策略：</p>
            <Radio.Group value={keepStrategy} onChange={(e) => setKeepStrategy(e.target.value)}>
              <Radio value="newest">保留最新的</Radio>
              <Radio value="oldest">保留最旧的</Radio>
              <Radio value="largest">保留最大的</Radio>
            </Radio.Group>
          </div>
        </div>
      ),
      okText: '确定',
      cancelText: '取消',
      okType: 'danger',
      onOk: async () => {
        try {
          setLoading(true);
          await api.post('/admin/duplicates/delete', {
            group_keys: [groupKey],
            type: filterType,
            keep_strategy: keepStrategy,
          });
          message.success('删除成功');
          fetchData(pagination.current, pagination.pageSize);
        } catch (error) {
          console.error('Failed to delete duplicates:', error);
          message.error('删除失败');
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const expandedRowRender = (record: DuplicateGroup) => {
    const handleCopyPath = (path: string) => {
      navigator.clipboard.writeText(path);
      message.success('路径已复制到剪贴板');
    };

    const columns = [
      {
        title: '路径',
        dataIndex: 'file_path',
        key: 'file_path',
        ellipsis: true,
        render: (_: any, record: Resource) => {
          const fullPath = record.original_path || record.file_path || '';
          return (
            <Tooltip title="点击复制路径">
              <a onClick={() => handleCopyPath(fullPath)} style={{ cursor: 'pointer' }}>
                {fullPath}
              </a>
            </Tooltip>
          );
        },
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
        title: '更新时间',
        dataIndex: 'updated_at',
        key: 'updated_at',
        width: 180,
        render: (date: string) => formatDate(date),
      },
      {
        title: '状态',
        dataIndex: ['status', 'name'],
        key: 'status',
        width: 100,
        render: (_: any, record: DuplicateResource) => {
          const status = record.status;
          return status ? (
            <Tag color={status.color}>{status.name}</Tag>
          ) : null;
        },
      },
    ];

    return (
      <Table
        columns={columns}
        dataSource={record.resources}
        rowKey="id"
        pagination={false}
        size="small"
      />
    );
  };

  const columns = [
    {
      title: '编号',
      dataIndex: 'key',
      key: 'key',
      width: 150,
      ellipsis: true,
    },
    {
      title: '文件名',
      dataIndex: 'filename',
      key: 'filename',
      width: 300,
      ellipsis: true,
      render: (_: any, record: DuplicateGroup) => {
        const firstResource = record.resources[0];
        return firstResource?.filename || '-';
      },
    },
    {
      title: '重复次数',
      dataIndex: 'count',
      key: 'count',
      width: 120,
      render: (count: number) => (
        <Tag color="red">{count} 个重复</Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_: any, record: DuplicateGroup) => (
        <Button
          type="link"
          danger
          onClick={() => handleDeleteGroup(record.key)}
        >
          删除其他
        </Button>
      ),
    },
  ];

  const rowSelection = {
    selectedRowKeys: selectedGroupKeys,
    onChange: (keys: React.Key[]) => setSelectedGroupKeys(keys),
  };

  return (
    <div style={{ padding: '24px' }}>
      <Card title="重复文件管理" style={{ marginBottom: '16px' }}>
        <Row gutter={16} style={{ marginBottom: '16px' }}>
          <Col span={6}>
            <Statistic
              title="重复组数"
              value={stats.group_count}
              suffix="组"
            />
          </Col>
          <Col span={6}>
            <Statistic
              title="涉及文件数"
              value={stats.total_files}
              suffix="个"
            />
          </Col>
        </Row>

        <Space style={{ marginBottom: '16px' }} wrap>
          <span>筛选方式：</span>
          <Select
            value={filterType}
            onChange={(value) => setFilterType(value)}
            style={{ width: 150 }}
          >
            <Select.Option value="filename">按文件名</Select.Option>
            <Select.Option value="code">按编号</Select.Option>
          </Select>

          <span>最小重复次数：</span>
          <InputNumber
            min={2}
            max={100}
            value={minCount}
            onChange={(value) => setMinCount(value || 2)}
          />

          <Button type="primary" onClick={() => fetchData(1, pagination.pageSize)}>
            查询
          </Button>
        </Space>

        <Space style={{ marginBottom: '16px' }}>
          <Button
            danger
            icon={<DeleteOutlined />}
            onClick={handleBatchDelete}
            disabled={selectedGroupKeys.length === 0}
          >
            批量删除 {selectedGroupKeys.length > 0 && `(${selectedGroupKeys.length}组)`}
          </Button>

          <span style={{ marginLeft: '16px' }}>保留策略：</span>
          <Radio.Group value={keepStrategy} onChange={(e) => setKeepStrategy(e.target.value)}>
            <Radio value="newest">保留最新的</Radio>
            <Radio value="oldest">保留最旧的</Radio>
            <Radio value="largest">保留最大的</Radio>
          </Radio.Group>
        </Space>

        <Table
          rowSelection={rowSelection}
          columns={columns}
          dataSource={data}
          rowKey="key"
          loading={loading}
          expandable={{
            expandedRowRender,
            expandIcon: ({ expanded, onExpand, record }) =>
              expanded ? (
                <DownOutlined onClick={(e: any) => onExpand(record, e)} />
              ) : (
                <RightOutlined onClick={(e: any) => onExpand(record, e)} />
              ),
          }}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showTotal: (total) => `共 ${total} 组`,
            onChange: (page, pageSize) => fetchData(page, pageSize),
          }}
        />
      </Card>
    </div>
  );
}
