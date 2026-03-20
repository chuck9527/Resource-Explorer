import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import MainLayout from './layouts/MainLayout';
import Dashboard from './pages/Dashboard/Dashboard';
import ResourceList from './pages/Resources/ResourceList';
import ResourceDetail from './pages/Resources/ResourceDetail';
import HostList from './pages/Hosts/HostList';
import TagList from './pages/Tags/TagList';
import StatusList from './pages/Statuses/StatusList';
import Settings from './pages/Settings/Settings';
import MissingFilesPage from './pages/Admin/MissingFilesPage';
import DuplicatesPage from './pages/Admin/DuplicatesPage';

export default function App() {
  return (
    <ConfigProvider locale={zhCN}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<MainLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="resources" element={<ResourceList />} />
            <Route path="resources/:id" element={<ResourceDetail />} />
            <Route path="hosts" element={<HostList />} />
            <Route path="tags" element={<TagList />} />
            <Route path="statuses" element={<StatusList />} />
            <Route path="settings" element={<Settings />} />
            <Route path="admin/missing-files" element={<MissingFilesPage />} />
            <Route path="admin/duplicates" element={<DuplicatesPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}
