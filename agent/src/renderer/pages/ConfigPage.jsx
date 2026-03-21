import React, { useState, useEffect } from 'react';
import { Form, Input, Button, Card, List, Space, Select, InputNumber, message, Divider } from 'antd';
import { PlusOutlined, DeleteOutlined, FolderOpenOutlined } from '@ant-design/icons';

const { Option } = Select;

function ConfigPage({ config, onSave }) {
  const [form] = Form.useForm();
  const [directories, setDirectories] = useState([]);

  useEffect(() => {
    if (config) {
      form.setFieldsValue({
        serverUrl: config.server?.url,
        serverToken: config.server?.token,
        hostName: config.host?.name,
        hostType: config.host?.type,
        syncInterval: config.sync?.interval,
        batchSize: config.sync?.batch_size,
      });
      setDirectories(config.scan?.directories || []);
    }
  }, [config, form]);

  const handleSave = async (values) => {
    const newConfig = {
      server: {
        url: values.serverUrl,
        token: values.serverToken || '',
      },
      host: {
        name: values.hostName,
        type: values.hostType,
      },
      scan: {
        directories: directories,
        exclude: config?.scan?.exclude || [],
        file_types: config?.scan?.file_types || [],
      },
      sync: {
        interval: values.syncInterval,
        batch_size: values.batchSize,
        compute_hash: false,
        max_concurrent: 3,
      },
      logging: config?.logging || { level: 'info', file: null },
    };

    if (window.require) {
      const { ipcRenderer } = window.require('electron');
      try {
        const result = await ipcRenderer.invoke('config:save', newConfig);
        if (result && result.success) {
          message.success('配置已保存');
          onSave && onSave(result.config);
        } else {
          message.error('保存失败: ' + (result?.message || '未知错误'));
        }
      } catch (error) {
        message.error('保存失败: ' + error.message);
      }
    }
  };

  const addDirectory = () => {
    setDirectories([...directories, { path: '', recursive: true }]);
  };

  const removeDirectory = (index) => {
    const newDirectories = directories.filter((_, i) => i !== index);
    setDirectories(newDirectories);
  };

  const updateDirectory = (index, field, value) => {
    const newDirectories = [...directories];
    newDirectories[index] = { ...newDirectories[index], [field]: value };
    setDirectories(newDirectories);
  };

  const selectDirectory = async (index) => {
    if (window.require) {
      const { ipcRenderer } = window.require('electron');
      const result = await ipcRenderer.invoke('dialog:selectDirectory');
      if (!result.canceled && result.filePaths.length > 0) {
        updateDirectory(index, 'path', result.filePaths[0]);
      }
    }
  };

  return (
    <div>
      <Form form={form} layout="vertical" onFinish={handleSave}>
        <Card title="服务器配置" style={{ marginBottom: 16 }}>
          <Form.Item label="服务器地址" name="serverUrl" rules={[{ required: true }]}>
            <Input placeholder="http://localhost:8000" />
          </Form.Item>
          <Form.Item label="认证Token" name="serverToken">
            <Input.Password placeholder="可选" />
          </Form.Item>
        </Card>

        <Card title="主机配置" style={{ marginBottom: 16 }}>
          <Form.Item label="主机名称" name="hostName" rules={[{ required: true }]}>
            <Input placeholder="My Local Host" />
          </Form.Item>
          <Form.Item label="操作系统类型" name="hostType" rules={[{ required: true }]}>
            <Select>
              <Option value="windows">Windows</Option>
              <Option value="linux">Linux</Option>
              <Option value="nas">NAS</Option>
            </Select>
          </Form.Item>
        </Card>

        <Card title="扫描目录" style={{ marginBottom: 16 }}>
          <List
            dataSource={directories}
            renderItem={(item, index) => (
              <List.Item>
                <Space style={{ width: '100%' }}>
                  <Input
                    placeholder="目录路径"
                    value={item.path}
                    onChange={(e) => updateDirectory(index, 'path', e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <Button
                    icon={<FolderOpenOutlined />}
                    onClick={() => selectDirectory(index)}
                  >
                    选择
                  </Button>
                  <Select
                    value={item.recursive ? 'recursive' : 'non-recursive'}
                    onChange={(value) => updateDirectory(index, 'recursive', value === 'recursive')}
                    style={{ width: 120 }}
                  >
                    <Option value="recursive">递归扫描</Option>
                    <Option value="non-recursive">非递归</Option>
                  </Select>
                  <Button
                    danger
                    icon={<DeleteOutlined />}
                    onClick={() => removeDirectory(index)}
                  />
                </Space>
              </List.Item>
            )}
          />
          <Button type="dashed" onClick={addDirectory} icon={<PlusOutlined />} block>
            添加扫描目录
          </Button>
        </Card>

        <Card title="同步配置" style={{ marginBottom: 16 }}>
          <Form.Item label="同步间隔（秒）" name="syncInterval">
            <InputNumber min={60} max={86400} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item label="批量大小" name="batchSize">
            <InputNumber min={10} max={1000} style={{ width: '100%' }} />
          </Form.Item>
        </Card>

        <Form.Item>
          <Button type="primary" htmlType="submit" size="large">
            保存配置
          </Button>
        </Form.Item>
      </Form>
    </div>
  );
}

export default ConfigPage;
