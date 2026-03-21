import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card,
  Button,
  Space,
  Form,
  Input,
  Select,
  Rate,
  message,
  Spin,
  Row,
  Col,
  Descriptions,
} from 'antd';
import { ArrowLeftOutlined, SaveOutlined } from '@ant-design/icons';
import { resourceApi, statusApi, tagApi } from '../../services/api';
import { useAppStore } from '../../stores/appStore';
import { formatFileSize, formatDate } from '../../utils/format';
import type { Resource, Status, Tag } from '../../types';
import styles from './ResourceDetail.module.css';

const { TextArea } = Input;

export default function ResourceDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [form] = Form.useForm();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resource, setResource] = useState<Resource | null>(null);
  const [allStatuses, setAllStatuses] = useState<Status[]>([]);
  const [allTags, setAllTags] = useState<Tag[]>([]);
  
  const { hosts } = useAppStore();

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    if (!id) return;
    
    setLoading(true);
    try {
      const [resourceData, statuses, tags] = await Promise.all([
        resourceApi.getById(id),
        statusApi.getList(),
        tagApi.getList(),
      ]);
      
      setResource(resourceData);
      setAllStatuses(statuses);
      setAllTags(tags);
      
      form.setFieldsValue({
        title: resourceData.title,
        description: resourceData.description,
        status_id: resourceData.status_id,
        tag_ids: resourceData.tags?.map((t) => t.id) || [],
        rating: resourceData.rating ? resourceData.rating / 2 : undefined,
        notes: resourceData.notes,
      });
    } catch (error) {
      console.error('Failed to fetch resource:', error);
      message.error('获取资源详情失败');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!id) return;
    
    try {
      const values = await form.validateFields();
      setSaving(true);
      
      await resourceApi.update(id, {
        title: values.title,
        description: values.description,
        status_id: values.status_id,
        tags: values.tag_ids ? values.tag_ids.map((id: string) => ({ id })) : undefined,
        rating: values.rating ? values.rating * 2 : undefined,
        notes: values.notes,
      });
      
      message.success('保存成功');
      fetchData();
    } catch (error) {
      console.error('Failed to save:', error);
      message.error('保存失败');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        <Spin size="large" />
      </div>
    );
  }

  if (!resource) {
    return <div>资源不存在</div>;
  }

  const host = hosts.find((h) => h.id === resource.host_id) || resource.host;

  return (
    <div className={styles.detail}>
      <div className={styles.header}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/resources')}>
            返回列表
          </Button>
        </Space>
        <Space>
          <Button onClick={() => navigate('/resources')}>取消</Button>
          <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={handleSave}>
            保存
          </Button>
        </Space>
      </div>

      <Row gutter={24}>
        <Col xs={24} lg={10}>
          <Card title="文件信息" className={styles.card}>
            <Descriptions column={1} labelStyle={{ width: 100 }}>
              <Descriptions.Item label="文件名">{resource.filename}</Descriptions.Item>
              <Descriptions.Item label="相对路径">
                <span className={styles.path}>{resource.file_path}</span>
              </Descriptions.Item>
              <Descriptions.Item label="原始路径">
                <span className={styles.path}>{resource.original_path || '-'}</span>
              </Descriptions.Item>
              <Descriptions.Item label="大小">
                {formatFileSize(resource.file_size)} ({resource.file_size.toLocaleString()} 字节)
              </Descriptions.Item>
              <Descriptions.Item label="类型">{resource.file_type}</Descriptions.Item>
              <Descriptions.Item label="编号">
                {resource.code ? (
                  <span className={styles.code}>{resource.code}</span>
                ) : (
                  '-'
                )}
              </Descriptions.Item>
              <Descriptions.Item label="创建时间">
                {formatDate(resource.created_at_file)}
              </Descriptions.Item>
              <Descriptions.Item label="修改时间">
                {formatDate(resource.modified_at_file)}
              </Descriptions.Item>
              <Descriptions.Item label="主机">{host?.name || '-'}</Descriptions.Item>
              <Descriptions.Item label="哈希">
                <span className={styles.hash}>{resource.file_hash || '-'}</span>
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>

        <Col xs={24} lg={14}>
          <Card title="编辑信息" className={styles.card}>
            <Form form={form} layout="vertical">
              <Form.Item name="title" label="标题">
                <Input placeholder="输入自定义标题" />
              </Form.Item>

              <Form.Item name="description" label="描述">
                <TextArea rows={3} placeholder="输入描述内容" />
              </Form.Item>

              <Form.Item name="status_id" label="状态">
                <Select placeholder="选择状态" allowClear>
                  {allStatuses.map((s) => (
                    <Select.Option key={s.id} value={s.id}>
                      <span style={{ color: s.color }}>●</span> {s.name}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item name="tag_ids" label="标签">
                <Select mode="multiple" placeholder="选择标签" allowClear>
                  {allTags.map((t) => (
                    <Select.Option key={t.id} value={t.id}>
                      <span style={{ color: t.color }}>●</span> {t.name}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item name="rating" label="评分">
                <Rate allowHalf allowClear />
              </Form.Item>

              <Form.Item name="notes" label="备注">
                <TextArea rows={3} placeholder="输入备注内容" />
              </Form.Item>
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
