import { useEffect, useState } from 'react';
import { Table, Card, Button, Space, Modal, Form, Input, ColorPicker, message, Popconfirm } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { tagApi } from '../../services/api';
import type { Tag } from '../../types';
import styles from './TagList.module.css';

export default function TagList() {
  const [loading, setLoading] = useState(false);
  const [tags, setTags] = useState<Tag[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<Tag | null>(null);
  const [form] = Form.useForm();

  useEffect(() => {
    fetchTags();
  }, []);

  const fetchTags = async () => {
    setLoading(true);
    try {
      const data = await tagApi.getList();
      setTags(data);
    } catch (error) {
      console.error('Failed to fetch tags:', error);
      message.error('获取标签列表失败');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setEditingTag(null);
    form.resetFields();
    form.setFieldsValue({ color: '#1890ff' });
    setModalOpen(true);
  };

  const handleEdit = (tag: Tag) => {
    setEditingTag(tag);
    form.setFieldsValue({
      name: tag.name,
      color: tag.color,
    });
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    try {
      await tagApi.delete(id);
      message.success('删除成功');
      fetchTags();
    } catch (error) {
      console.error('Failed to delete tag:', error);
      message.error('删除失败');
    }
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      const color = typeof values.color === 'string' ? values.color : values.color?.toHexString?.() || '#1890ff';
      
      if (editingTag) {
        await tagApi.update(editingTag.id, { name: values.name, color });
        message.success('更新成功');
      } else {
        await tagApi.create({ name: values.name, color });
        message.success('创建成功');
      }
      
      setModalOpen(false);
      fetchTags();
    } catch (error) {
      console.error('Failed to save tag:', error);
      message.error('保存失败');
    }
  };

  const columns: ColumnsType<Tag> = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      render: (name: string, record: Tag) => (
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
      title: '操作',
      key: 'action',
      width: 150,
      render: (_: unknown, record: Tag) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>
            编辑
          </Button>
          <Popconfirm
            title="确定删除此标签？"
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
    <div className={styles.tagList}>
      <Card
        title="标签管理"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={handleCreate}>
            添加标签
          </Button>
        }
      >
        <Table rowKey="id" columns={columns} dataSource={tags} loading={loading} pagination={false} />
      </Card>

      <Modal
        title={editingTag ? '编辑标签' : '添加标签'}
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
            rules={[{ required: true, message: '请输入标签名称' }]}
          >
            <Input placeholder="输入标签名称" />
          </Form.Item>
          <Form.Item name="color" label="颜色">
            <ColorPicker format="hex" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
