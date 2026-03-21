import React, { useState, useEffect } from 'react';
import { Card, Button, Progress, Alert, Descriptions, Statistic, Row, Col, message } from 'antd';
import { PlayCircleOutlined, CloudUploadOutlined, StopOutlined, SyncOutlined, CheckCircleOutlined } from '@ant-design/icons';

function ScanPage({ scanStatus }) {
  const [isScanning, setIsScanning] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [hasScanned, setHasScanned] = useState(false);
  const [stats, setStats] = useState(null);
  const [scannedFilesCount, setScannedFilesCount] = useState(0);

  useEffect(() => {
    if (scanStatus) {
      const isProcessing = scanStatus.status === 'scanning' || scanStatus.status === 'syncing';
      setIsScanning(scanStatus.status === 'scanning');
      setIsUploading(scanStatus.status === 'syncing');
      
      if (scanStatus.status === 'scanned') {
        setHasScanned(true);
        setScannedFilesCount(scanStatus.filesCount || 0);
      }
      
      if (scanStatus.status === 'completed') {
        setStats({
          filesCount: scanStatus.filesCount,
          added: scanStatus.added || 0,
          updated: scanStatus.updated || 0,
          missing: scanStatus.missing || 0,
          completedAt: new Date().toLocaleString(),
        });
        setHasScanned(false);
        setScannedFilesCount(0);
      }
    }
  }, [scanStatus]);

  const handleScan = async () => {
    if (window.require) {
      const { ipcRenderer } = window.require('electron');
      const result = await ipcRenderer.invoke('scan:scanOnly');
      if (!result.success) {
        message.error(result.message);
      }
    }
  };

  const handleUpload = async () => {
    if (window.require) {
      const { ipcRenderer } = window.require('electron');
      const result = await ipcRenderer.invoke('scan:uploadOnly');
      if (!result.success) {
        message.error(result.message);
      }
    }
  };

  const handleStop = async () => {
    if (window.require) {
      const { ipcRenderer } = window.require('electron');
      await ipcRenderer.invoke('scan:stop');
      message.info('已停止上传');
    }
  };

  const handleReset = async () => {
    if (window.require) {
      const { ipcRenderer } = window.require('electron');
      await ipcRenderer.invoke('scan:resetUpload');
      setHasScanned(false);
      setScannedFilesCount(0);
    }
  };

  const getStatusColor = () => {
    switch (scanStatus?.status) {
      case 'scanning':
        return '#1890ff';
      case 'syncing':
        return '#52c41a';
      case 'scanned':
        return '#faad14';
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
        return '正在扫描文件...';
      case 'syncing':
        return '正在上传...';
      case 'scanned':
        return '扫描完成';
      case 'completed':
        return '上传完成';
      case 'error':
        return '操作失败';
      default:
        return '就绪';
    }
  };

  const progressPercent = scanStatus?.filesCount > 0 
    ? Math.round((scanStatus.uploadedCount || 0) / scanStatus.filesCount * 100) 
    : 0;

  const isProcessing = isScanning || isUploading;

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
              title="总文件数"
              value={scanStatus?.filesCount || scannedFilesCount || 0}
              suffix="个"
            />
          </Col>
          <Col span={8}>
            <Statistic
              title="已上传"
              value={scanStatus?.uploadedCount || 0}
              suffix={`/ ${scanStatus?.filesCount || scannedFilesCount || 0}`}
            />
          </Col>
        </Row>
      </Card>

      {isUploading && (
        <Card style={{ marginBottom: 16 }}>
          <Progress 
            percent={progressPercent} 
            status="active"
            strokeColor={{
              '0%': '#108ee9',
              '100%': '#52c41a',
            }}
          />
        </Card>
      )}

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
          {isProcessing ? (
            <div>
              <SyncOutlined spin style={{ fontSize: 48, color: '#1890ff', marginBottom: 16 }} />
              <p style={{ fontSize: 16, marginBottom: 16 }}>{scanStatus?.message || '处理中...'}</p>
              <Button
                type="primary"
                danger
                size="large"
                icon={<StopOutlined />}
                onClick={handleStop}
              >
                停止
              </Button>
            </div>
          ) : (
            <div>
              {hasScanned ? (
                <div>
                  <CheckCircleOutlined style={{ fontSize: 48, color: '#faad14', marginBottom: 16 }} />
                  <p style={{ fontSize: 16, marginBottom: 16 }}>已扫描 {scannedFilesCount} 个文件，是否上传到服务器？</p>
                  <Button
                    type="primary"
                    size="large"
                    icon={<CloudUploadOutlined />}
                    onClick={handleUpload}
                  >
                    上传到服务器
                  </Button>
                </div>
              ) : stats ? (
                <div>
                  <CheckCircleOutlined style={{ fontSize: 48, color: '#52c41a', marginBottom: 16 }} />
                  <p style={{ fontSize: 16, marginBottom: 16 }}>上传完成！共上传 {stats.filesCount} 个文件</p>
                  <Button
                    type="primary"
                    size="large"
                    icon={<PlayCircleOutlined />}
                    onClick={handleScan}
                  >
                    再次扫描
                  </Button>
                </div>
              ) : (
                <div>
                  <PlayCircleOutlined style={{ fontSize: 48, color: '#52c41a', marginBottom: 16 }} />
                  <p style={{ fontSize: 16, marginBottom: 16 }}>点击开始扫描本地文件</p>
                  <Button
                    type="primary"
                    size="large"
                    icon={<PlayCircleOutlined />}
                    onClick={handleScan}
                  >
                    扫描文件
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      {stats && (
        <Card title="上传统计">
          <Descriptions column={2}>
            <Descriptions.Item label="文件数量">{stats.filesCount} 个</Descriptions.Item>
            <Descriptions.Item label="新增">{stats.added} 个</Descriptions.Item>
            <Descriptions.Item label="更新">{stats.updated} 个</Descriptions.Item>
            <Descriptions.Item label="缺失">{stats.missing} 个</Descriptions.Item>
            <Descriptions.Item label="完成时间" span={2}>{stats.completedAt}</Descriptions.Item>
          </Descriptions>
        </Card>
      )}
    </div>
  );
}

export default ScanPage;
