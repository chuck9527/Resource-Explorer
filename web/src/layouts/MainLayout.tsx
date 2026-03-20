import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu } from 'antd';
import {
  DashboardOutlined,
  FolderOutlined,
  DesktopOutlined,
  TagsOutlined,
  CheckCircleOutlined,
  SettingOutlined,
  ToolOutlined,
  FileExclamationOutlined,
  CopyOutlined,
} from '@ant-design/icons';
import styles from './MainLayout.module.css';

const { Sider, Content, Header } = Layout;

const menuItems = [
  { key: '/dashboard', icon: <DashboardOutlined />, label: '仪表盘' },
  { key: '/resources', icon: <FolderOutlined />, label: '资源库' },
  { key: '/hosts', icon: <DesktopOutlined />, label: '主机' },
  { key: '/tags', icon: <TagsOutlined />, label: '标签' },
  { key: '/statuses', icon: <CheckCircleOutlined />, label: '状态' },
  { 
    key: 'admin', 
    icon: <ToolOutlined />, 
    label: '管理工具',
    children: [
      { key: '/admin/missing-files', icon: <FileExclamationOutlined />, label: '失效文件' },
      { key: '/admin/duplicates', icon: <CopyOutlined />, label: '重复文件' },
    ]
  },
  { key: '/settings', icon: <SettingOutlined />, label: '设置' },
];

export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const handleMenuClick = ({ key }: { key: string }) => {
    navigate(key);
  };

  const getSelectedKey = () => {
    const path = location.pathname;
    
    // Check if path matches any menu item (including sub-items)
    for (const item of menuItems) {
      if (item.key === path) {
        return item.key;
      }
      if (item.children) {
        for (const child of item.children) {
          if (child.key === path) {
            return child.key;
          }
        }
      }
    }
    
    return '/dashboard';
  };

  const getOpenKeys = () => {
    const path = location.pathname;
    if (path.startsWith('/admin')) {
      return ['admin'];
    }
    return [];
  };

  return (
    <Layout className={styles.layout}>
      <Sider className={styles.sider} width={220}>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>📁</span>
          <span className={styles.logoText}>ResourceExplorer</span>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[getSelectedKey()]}
          defaultOpenKeys={getOpenKeys()}
          items={menuItems}
          onClick={handleMenuClick}
          className={styles.menu}
        />
      </Sider>
      <Layout>
        <Header className={styles.header}>
          <div className={styles.headerRight}>
            <span className={styles.user}>用户</span>
          </div>
        </Header>
        <Content className={styles.content}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
