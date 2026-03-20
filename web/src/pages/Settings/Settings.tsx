import { Card, Descriptions } from 'antd';
import styles from './Settings.module.css';

export default function Settings() {
  return (
    <div className={styles.settings}>
      <Card title="系统设置">
        <Descriptions column={1}>
          <Descriptions.Item label="版本">1.0.0</Descriptions.Item>
          <Descriptions.Item label="前端框架">React + TypeScript + Ant Design</Descriptions.Item>
          <Descriptions.Item label="后端框架">Python + FastAPI</Descriptions.Item>
          <Descriptions.Item label="数据库">PostgreSQL</Descriptions.Item>
        </Descriptions>
      </Card>
    </div>
  );
}
