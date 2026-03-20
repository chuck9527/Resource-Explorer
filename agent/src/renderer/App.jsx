import React, { useState, useEffect } from 'react';
import { ConfigProvider, Layout, Menu, message } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import {
  SettingOutlined,
  FolderOutlined,
  SyncOutlined,
  DashboardOutlined,
} from '@ant-design/icons';
import ConfigPage from './pages/ConfigPage';
import ScanPage from './pages/ScanPage';
import LogsPage from './pages/LogsPage';
import './App.css';

const { Sider, Content, Header } = Layout;

const menuItems = [
  { key: 'dashboard', icon: <DashboardOutlined />, label: '仪表盘' },
  { key: 'scan', icon: <SyncOutlined />, label: '扫描同步' },
  { key: 'config', icon: <SettingOutlined />, label: '配置管理' },
  { key: 'logs', icon: <FolderOutlined />, label: '同步日志' },
];

function App() {
  const [currentPage, setCurrentPage] = useState('dashboard');
  const [config, setConfig] = useState(null);
  const [scanStatus, setScanStatus] = useState(null);

  useEffect(() => {
    loadConfig();
    
    if (window.require) {
      const { ipcRenderer } = window.require('electron');
      ipcRenderer.on('scan:status', (event, status) => {
        setScanStatus(status);
        if (status.status === 'completed') {
          message.success(status.message);
        } else if (status.status === 'error') {
          message.error(status.message);
        }
      });
    }
  }, []);

  const loadConfig = async () => {
    if (window.require) {
      const { ipcRenderer } = window.require('electron');
      const configData = await ipcRenderer.invoke('config:load');
      setConfig(configData);
    }
  };

  const handleMenuClick = (e) => {
    setCurrentPage(e.key);
  };

  const renderContent = () => {
    switch (currentPage) {
      case 'dashboard':
        return <DashboardPage config={config} scanStatus={scanStatus} />;
      case 'scan':
        return <ScanPage scanStatus={scanStatus} />;
      case 'config':
        return <ConfigPage config={config} onSave={loadConfig} />;
      case 'logs':
        return <LogsPage />;
      default:
        return <DashboardPage config={config} scanStatus={scanStatus} />;
    }
  };

  return (
    <ConfigProvider locale={zhCN}>
      <Layout style={{ minHeight: '100vh' }}>
        <Sider width={220} style={{ background: '#fff' }}>
          <div style={{ padding: '20px', fontSize: '18px', fontWeight: 'bold', textAlign: 'center' }}>
            📁 Resource Agent
          </div>
          <Menu
            mode="inline"
            selectedKeys={[currentPage]}
            items={menuItems}
            onClick={handleMenuClick}
          />
        </Sider>
        <Layout>
          <Header style={{ background: '#fff', padding: '0 20px', borderBottom: '1px solid #f0f0f0' }}>
            <h2 style={{ margin: 0, lineHeight: '64px' }}>
              {menuItems.find(item => item.key === currentPage)?.label}
            </h2>
          </Header>
          <Content style={{ margin: '20px', background: '#fff', padding: '20px', borderRadius: '8px' }}>
            {renderContent()}
          </Content>
        </Layout>
      </Layout>
    </ConfigProvider>
  );
}

function DashboardPage({ config, scanStatus }) {
  return (
    <div>
      <h3>系统状态</h3>
      <p>服务器地址: {config?.server?.url || '未配置'}</p>
      <p>主机名称: {config?.host?.name || '未配置'}</p>
      <p>扫描状态: {scanStatus?.status || '空闲'}</p>
      {scanStatus?.filesCount && <p>文件数量: {scanStatus.filesCount}</p>}
    </div>
  );
}

export default App;
