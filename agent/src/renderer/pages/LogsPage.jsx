import React, { useState, useEffect } from 'react';
import { Card, Table, Tag, Space, Button, message } from 'antd';
import { ReloadOutlined, FolderOpenOutlined } from '@ant-design/icons';

function LogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadLogs();
  }, []);

  const loadLogs = () => {
    setLoading(true);
    
    const mockLogs = [
      {
        id: 1,
        timestamp: new Date().toISOString(),
        level: 'info',
        message: 'Agent started',
        details: 'Configuration loaded successfully',
      },
      {
        id: 2,
        timestamp: new Date(Date.now() - 3600000).toISOString(),
        level: 'info',
        message: 'Scan completed',
        details: 'Found 150 files',
      },
      {
        id: 3,
        timestamp: new Date(Date.now() - 7200000).toISOString(),
        level: 'success',
        message: 'Sync completed',
        details: '150 files synced to server',
      },
    ];

    setTimeout(() => {
      setLogs(mockLogs);
      setLoading(false);
    }, 500);
  };

  const openLogDirectory = async () => {
    if (window.require) {
      const { ipcRenderer } = window.require('electron');
      try {
        const result = await ipcRenderer.invoke('logs:openLogDirectory');
        if (result.success) {
          message.success(`日志目录已打开: ${result.logDir}`);
        }
      } catch (error) {
        message.error(`打开日志目录失败: ${error.message}`);
      }
    }
  };

  const columns = [
    {
      title: '时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 180,
      render: (text) => new Date(text).toLocaleString(),
    },
    {
      title: '级别',
      dataIndex: 'level',
      key: 'level',
      width: 100,
      render: (level) => {
        const color = {
          info: 'blue',
          success: 'green',
          warning: 'orange',
          error: 'red',
        }[level] || 'default';
        return <Tag color={color}>{level.toUpperCase()}</Tag>;
      },
    },
    {
      title: '消息',
      dataIndex: 'message',
      key: 'message',
    },
    {
      title: '详情',
      dataIndex: 'details',
      key: 'details',
      ellipsis: true,
    },
  ];

  return (
    <div>
      <Card
        title="同步日志"
        extra={
          <Space>
            <Button icon={<FolderOpenOutlined />} onClick={openLogDirectory}>
              打开日志目录
            </Button>
            <Button icon={<ReloadOutlined />} onClick={loadLogs}>
              刷新
            </Button>
          </Space>
        }
      >
        <Table
          columns={columns}
          dataSource={logs}
          rowKey="id"
          loading={loading}
          pagination={{ pageSize: 20 }}
        />
      </Card>
    </div>
  );
}

export default LogsPage;
