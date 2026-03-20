import React, { useState, useEffect } from 'react';
import { Card, Button, Progress, Alert, Descriptions, Statistic, Row, Col, message, Radio } from 'antd';
import { PlayCircleOutlined, StopOutlined, SyncOutlined } from '@ant-design/icons';

function ScanPage({ scanStatus }) {
  const [isScanning, setIsScanning] = useState(false);
  const [stats, setStats] = useState(null);
  const [scanMode, setScanMode] = useState('incremental');

  useEffect(() => {
    if (scanStatus) {
      setIsScanning(scanStatus.status === 'scanning' || scanStatus.status === 'syncing');
      if (scanStatus.status === 'completed') {
        setStats({
          filesCount: scanStatus.filesCount,
          added: scanStatus.added || 0,
          updated: scanStatus.updated || 0,
          missing: scanStatus.missing || 0,
          completedAt: new Date().toLocaleString(),
        });
      }
    }
  }, [scanStatus]);

  const handleStartScan = async () => {
    if (window.require) {
      const { ipcRenderer } = window.require('electron');
      const result = await ipcRenderer.invoke('scan:start', scanMode);
      if (!result.success) {
        message.error(result.message);
      }
    }
  };

  const handleStopScan = async () => {
    if (window.require) {
      const { ipcRenderer } = window.require('electron');
      await ipcRenderer.invoke('scan:stop');
      message.info('扫描已停止');
    }
  };

  const getStatusColor = () => {
    switch (scanStatus?.status) {
      case 'scanning':
        return '#1890ff';
      case 'syncing':
        return '#52c41a';
      case 'completed':
        return '#52c41a';
      case 'error':
        return '#ff4d4f';
      default:
        return '#d9d9d9';
    }
  };

  const getStatusText = () => {
    switch (scanStatus?.status) {
      case 'scanning':
        return '正在扫描...';
      case 'syncing':
        return '正在同步...';
      case 'completed':
        return '同步完成';
      case 'error':
        return '同步失败';
      default:
        return '空闲';
    }
  };

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={16}>
          <Col span={8}>
            <Statistic
              title="当前状态"
              value={getStatusText()}
              valueStyle={{ color: getStatusColor() }}
            />
          </Col>
          <Col span={8}>
            <Statistic
              title="文件数量"
              value={scanStatus?.filesCount || 0}
              suffix="个"
            />
          </Col>
          <Col span={8}>
            <Statistic
              title="扫描模式"
              value={scanMode === 'full' ? '全量' : '增量'}
            />
          </Col>
        </Row>
      </Card>

      {scanStatus?.message && (
        <Alert
          message={scanStatus.message}
          type={scanStatus.status === 'error' ? 'error' : 'info'}
          showIcon
          style={{ marginBottom: 16 }}
        />
      )}

      <Card style={{ marginBottom: 16 }}>
        <div style={{ textAlign: 'center', padding: '20px 0' }}>
          {isScanning ? (
            <div>
              <SyncOutlined spin style={{ fontSize: 48, color: '#1890ff', marginBottom: 16 }} />
              <p style={{ fontSize: 16, marginBottom: 16 }}>{scanStatus?.message || '处理中...'}</p>
              <Button
                type="primary"
                danger
                size="large"
                icon={<StopOutlined />}
                onClick={handleStopScan}
              >
                停止扫描
              </Button>
            </div>
          ) : (
            <div>
              <PlayCircleOutlined style={{ fontSize: 48, color: '#52c41a', marginBottom: 16 }} />
              <p style={{ fontSize: 16, marginBottom: 16 }}>选择扫描模式并开始扫描</p>
              
              <div style={{ marginBottom: 16 }}>
                <Radio.Group value={scanMode} onChange={(e) => setScanMode(e.target.value)}>
                  <Radio.Button value="incremental">增量扫描</Radio.Button>
                  <Radio.Button value="full">全量扫描</Radio.Button>
                </Radio.Group>
              </div>
              
              <Alert
                message={
                  scanMode === 'full' 
                    ? '全量扫描：会标记未扫描到的文件为失效状态' 
                    : '增量扫描：只更新扫描到的文件，不影响其他记录'
                }
                type="info"
                showIcon
                style={{ marginBottom: 16, textAlign: 'left' }}
              />
              
              <Button
                type="primary"
                size="large"
                icon={<PlayCircleOutlined />}
                onClick={handleStartScan}
              >
                开始扫描
              </Button>
            </div>
          )}
        </div>
      </Card>

      {stats && (
        <Card title="上次同步统计">
          <Descriptions column={2}>
            <Descriptions.Item label="文件数量">{stats.filesCount} 个</Descriptions.Item>
            <Descriptions.Item label="新增">{stats.added} 个</Descriptions.Item>
            <Descriptions.Item label="更新">{stats.updated} 个</Descriptions.Item>
            <Descriptions.Item label="失效">{stats.missing} 个</Descriptions.Item>
            <Descriptions.Item label="完成时间">{stats.completedAt}</Descriptions.Item>
          </Descriptions>
        </Card>
      )}
    </div>
  );
}

export default ScanPage;
