import { useEffect, useState } from 'react';
import { Card, Row, Col, Statistic, List, Tag, Spin } from 'antd';
import { FileOutlined, DatabaseOutlined, DesktopOutlined, PlusOutlined } from '@ant-design/icons';
import { statsApi } from '../../services/api';
import { formatFileSize, formatRelativeTime } from '../../utils/format';
import type { DashboardStats } from '../../types';
import styles from './Dashboard.module.css';

interface DashboardHost {
  id: string;
  name: string;
  status: string;
  last_sync_at?: string;
  resource_count: number;
  total_size: number;
}

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [dashboardHosts, setDashboardHosts] = useState<DashboardHost[]>([]);

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const data = await statsApi.getDashboard();
      setStats(data);
      setDashboardHosts(data.hosts || []);
    } catch (error) {
      console.error('Failed to fetch dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className={styles.dashboard}>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="总资源数"
              value={stats?.total_resources || 0}
              prefix={<FileOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="总大小"
              value={formatFileSize(stats?.total_size || 0)}
              prefix={<DatabaseOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="主机数量"
              value={stats?.host_count || 0}
              prefix={<DesktopOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title="今日新增"
              value={stats?.today_added || 0}
              prefix={<PlusOutlined />}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card title="主机状态" className={styles.card}>
            <List
              dataSource={dashboardHosts}
              renderItem={(host) => (
                <List.Item>
                  <List.Item.Meta
                    avatar={
                      <span
                        className={styles.statusDot}
                        style={{
                          backgroundColor: host.status === 'online' ? '#52c41a' : '#999',
                        }}
                      />
                    }
                    title={host.name}
                    description={`最后同步: ${formatRelativeTime(host.last_sync_at)}`}
                  />
                  <div className={styles.hostStats}>
                    <span>{host.resource_count} 个文件</span>
                    <span>{formatFileSize(host.total_size)}</span>
                  </div>
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="最近添加" className={styles.card}>
            <List
              dataSource={stats?.recent_resources || []}
              renderItem={(resource) => (
                <List.Item>
                  <List.Item.Meta
                    avatar={<span className={styles.fileIcon}>🎬</span>}
                    title={resource.title || resource.filename}
                    description={`${resource.host?.name || '未知'} · ${formatFileSize(resource.file_size)}`}
                  />
                  {resource.code && <Tag color="blue">{resource.code}</Tag>}
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24}>
          <Card title="状态分布" className={styles.card}>
            <div className={styles.statusDistribution}>
              {stats?.status_distribution.map((item) => (
                <div key={item.status_id} className={styles.statusItem}>
                  <span className={styles.statusName}>{item.status_name}</span>
                  <div className={styles.statusBar}>
                    <div
                      className={styles.statusBarFill}
                      style={{
                        width: `${(item.count / (stats?.total_resources || 1)) * 100}%`,
                      }}
                    />
                  </div>
                  <span className={styles.statusCount}>{item.count}</span>
                </div>
              ))}
            </div>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
