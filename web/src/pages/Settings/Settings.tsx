import { Card, Descriptions, Button, message, Modal } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import styles from './Settings.module.css';
import api from '../../services/api';
import { useState } from 'react';

export default function Settings() {
  const [loading, setLoading] = useState(false);

  const handleClearAll = () => {
    Modal.confirm({
      title: '确认清空',
      content: '确定要清空所有数据吗？此操作不可恢复！',
      okText: '确认清空',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        try {
          setLoading(true);
          await api.post('/admin/clear-all');
          message.success('数据已清空');
        } catch (error) {
          message.error('清空失败');
        } finally {
          setLoading(false);
        }
      },
    });
  };

  return (
    <div className={styles.settings}>
      <Card title="系统设置">
        <Descriptions column={1}>
          <Descriptions.Item label="版本">1.0.0</Descriptions.Item>
          <Descriptions.Item label="前端框架">React + TypeScript + Ant Design</Descriptions.Item>
          <Descriptions.Item label="后端框架">Express + SQLite</Descriptions.Item>
          <Descriptions.Item label="数据库">SQLite</Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="数据管理" style={{ marginTop: 16 }}>
        <Button
          danger
          icon={<DeleteOutlined />}
          onClick={handleClearAll}
          loading={loading}
        >
          清空所有数据
        </Button>
      </Card>
    </div>
  );
}
