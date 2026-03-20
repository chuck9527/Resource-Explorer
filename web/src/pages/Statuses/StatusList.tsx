import { useEffect, useState } from 'react';
import { Table, Card, Button, Space, Modal, Form, Input, ColorPicker, message, Popconfirm, Switch } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { statusApi } from '../../services/api';
import type { Status } from '../../types';
import styles from './StatusList.module.css';

export default function StatusList() {
  const [loading, setLoading] = useState(false);
  const [statuses, setStatuses] = useState<Status[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStatus, setEditingStatus] = useState<Status | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchStatuses();
  }, []);

  const fetchStatuses = async () => {
    setLoading(true);
    try {
      const data = await statusApi.getList();
      setStatuses(data);
    } catch (error) {
      console.error('Failed to fetch statuses:', error);
      message.error('获取状态列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingStatus(null);
    form.resetFields();
    form.setFieldsValue({ color: '#666666', sort_order: 0, is_default: false });
    setModalOpen(true);
  };

  const handleEdit = (status: Status) => {
    setEditingStatus(status);
    form.setFieldsValue({
      name: status.name,
      color: status.color,
      sort_order: status.sort_order,
      is_default: status.is_default,
    });
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await statusApi.delete(id);
      message.success('删除成功');
      fetchStatuses();
    } catch (error) {
      console.error('Failed to delete status:', error);
      message.error('删除失败');
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const color = typeof values.color === 'string' ? values.color : values.color?.toHexString?.() || '#666666';
      
      if (editingStatus) {
        await statusApi.update(editingStatus.id, {
          name: values.name,
          color,
          sort_order: values.sort_order,
          is_default: values.is_default,
        });
        message.success('更新成功');
      } else {
        await statusApi.create({
          name: values.name,
          color,
          sort_order: values.sort_order,
          is_default: values.is_default,
        });
        message.success('创建成功');
      }
      
      setModalOpen(false);
      fetchStatuses();
    } catch (error) {
      console.error('Failed to save status:', error);
      message.error('保存失败');
    }
  };

  const columns: ColumnsType<Status> = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: Status) => (
        <span style={{ color: record.color }}>● {name}</span>
      ),
    },
    {
      title: '颜色',
      dataIndex: 'color',
      key: 'color',
      render: (color: string) => (
        <div className={styles.colorPreview}>
          <span style={{ backgroundColor: color }} className={styles.colorBlock} />
          <span>{color}</span>
        </div>
      ),
    },
    {
      title: '排序',
      dataIndex: 'sort_order',
      key: 'sort_order',
      width: 80,
    },
    {
      title: '默认状态',
      dataIndex: 'is_default',
      key: 'is_default',
      width: 100,
      render: (isDefault: boolean) => isDefault ? '是' : '否',
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_: unknown, record: Status) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Popconfirm
            title="确定删除此状态？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className={styles.statusList}>
      <Card
        title="状态管理"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
            添加状态
          </Button>
        }
      >
        <Table rowKey="id" columns={columns} dataSource={statuses} loading={loading} pagination={false} />
      </Card>

      <Modal
        title={editingStatus ? '编辑状态' : '添加状态'}
        open={modalOpen}
        onOk={handleSave}
        onCancel={() => setModalOpen(false)}
        okText="保存"
        cancelText="取消"
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="名称"
            rules={[{ required: true, message: '请输入状态名称' }]}
          >
            <Input placeholder="输入状态名称" />
          </Form.Item>
          <Form.Item name="color" label="颜色">
            <ColorPicker format="hex" />
          </Form.Item>
          <Form.Item name="sort_order" label="排序">
            <Input type="number" placeholder="排序值" />
          </Form.Item>
          <Form.Item name="is_default" label="设为默认状态" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
