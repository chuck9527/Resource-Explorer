import { useEffect, useState } from 'react';
import { Table, Card, Button, Space, Tag, message } from 'antd';
import { PlusOutlined, SyncOutlined, SettingOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { hostApi } from '../../services/api';
import { formatRelativeTime } from '../../utils/format';
import type { Host } from '../../types';
import styles from './HostList.module.css';

export default function HostList() {
  const [loading, setLoading] = useState(false);
  const [hosts, setHosts] = useState<Host[]>([]);
  const [syncingId, setSyncingId] = useState<string | null>(null);

  useEffect(() => {
    fetchHosts();
  }, []);

  const fetchHosts = async () => {
    setLoading(true);
    try {
      const data = await hostApi.getList();
      setHosts(data);
    } catch (error) {
      console.error('Failed to fetch hosts:', error);
      message.error('获取主机列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSync = async (id: string) => {
    try {
      setSyncingId(id);
      await hostApi.triggerSync(id);
      message.success('同步任务已触发');
    } catch (error) {
      console.error('Failed to trigger sync:', error);
      message.error('触发同步失败');
    } finally {
      setSyncingId(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online':
        return '#52c41a';
      case 'syncing':
        return '#1890ff';
      default:
        return '#999';
    }
  };

  const columns: ColumnsType<Host> = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: Host) => (
        <Space>
          <span
            className={styles.statusDot}
            style={{ backgroundColor: getStatusColor(record.status) }}
          />
          <span>{name}</span>
        </Space>
      ),
    },
    {
      title: '类型',
      dataIndex: 'os_type',
      key: 'os_type',
      render: (type: string) => {
        const typeMap: Record<string, string> = {
          windows: 'Windows',
          linux: 'Linux',
          nas: 'NAS',
        };
        return typeMap[type] || type;
      },
    },
    {
      title: 'IP 地址',
      dataIndex: 'ip_address',
      key: 'ip_address',
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const statusMap: Record<string, { text: string; color: string }> = {
          online: { text: '在线', color: 'green' },
          offline: { text: '离线', color: 'default' },
          syncing: { text: '同步中', color: 'blue' },
        };
        const s = statusMap[status] || { text: status, color: 'default' };
        return <Tag color={s.color}>{s.text}</Tag>;
      },
    },
    {
      title: '最后同步',
      dataIndex: 'last_sync_at',
      key: 'last_sync_at',
      render: (date: string) => formatRelativeTime(date),
    },
    {
      title: 'Agent 版本',
      dataIndex: 'agent_version',
      key: 'agent_version',
    },
    {
      title: '操作',
      key: 'action',
      render: (_: unknown, record: Host) => (
        <Space>
          <Button
            type="link"
            size="small"
            icon={<SyncOutlined />}
            loading={syncingId === record.id}
            onClick={() => handleSync(record.id)}
          >
            同步
          </Button>
          <Button type="link" size="small" icon={<SettingOutlined />}>
            配置
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className={styles.hostList}>
      <Card
        title="主机管理"
        extra={
          <Button type="primary" icon={<PlusOutlined />}>
            添加主机
          </Button>
        }
      >
        <Table
          rowKey="id"
          columns={columns}
          dataSource={hosts}
          loading={loading}
          pagination={false}
        />
      </Card>
    </div>
  );
}
