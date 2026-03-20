# ResourceExplorer - 分布式资源管理平台设计文档

## 一、项目概述

### 1.1 项目背景
用户拥有分散在多台主机和NAS中的视频资源文件，需要一个统一的在线平台来管理这些资源信息，实现集中化的搜索、查询和编辑功能。

### 1.2 核心价值
- **统一视图**：将分散的资源信息聚合到一个平台
- **便捷管理**：支持元数据编辑、分类管理、状态标记
- **自动同步**：通过客户端自动扫描并同步文件信息

### 1.3 目标用户
个人使用，无需考虑多用户权限管理

---

## 二、需求分析

### 2.1 资源类型
| 类型 | 支持格式 | 备注 |
|------|----------|------|
| 视频文件 | mp4, mkv, avi, mov, wmv, flv, webm 等 | 主要管理对象 |

### 2.2 核心元数据
| 字段 | 说明 | 来源 |
|------|------|------|
| 文件名 | 原始文件名 | 自动扫描 |
| 文件大小 | 字节数 | 自动扫描 |
| 创建时间 | 文件创建时间 | 自动扫描 |
| 存储地址 | 实际存储的主机路径 | 自动扫描 |
| **编号** | **从文件名解析出的JAV编号** | **自动解析** |
| 标题 | 自定义标题 | 手动编辑 |
| 描述 | 资源描述 | 手动编辑 |
| 标签 | 分类标签 | 手动编辑 |
| 状态 | 资源状态 | 手动编辑 |
| 评分 | 个人评分 | 手动编辑 |
| 备注 | 个人备注 | 手动编辑 |

### 2.3 功能需求

#### 2.3.1 编号解析（JAV Code Parser）
系统在扫描文件时，自动从文件名中解析 JAV 编号，提取并存储为独立字段。

**支持的编号格式：**

| 类型 | 格式模式 | 示例 | 正则表达式 |
|------|----------|------|------------|
| 标准格式 | `XXX-NNN` | SSIS-001, ABP-123, IPX-456 | `([A-Z]{2,5})-?(\d{3,5})` |
| 长前缀 | `XXXXX-NNN` | STARS-001, 3DSVR-123 | `([A-Z]{3,6})-?(\d{3,5})` |
| FC2 | `FC2-PPV-NNNNNNN` | FC2-PPV-1234567 | `FC2-?PPV-?(\d{4,8})` |
| HEYZO | `HEYZO-NNNN` | HEYZO-0123 | `HEYZO-?(\d{4})` |
| 加勒比 | `NNNNNN_NNN` | 123456_789 | `(\d{6})_(\d{3})` |
| 一本道 | `NNNNNN_NNN` | 012345_001 | `(\d{6})_(\d{3})` |
| 东京热 | `N_NNNN` | n1234, N1234 | `[nN](\d{4})` |
| 无码 | `X-N_NNN` | 1pondo-012345_001 | `([a-zA-Z]+)-?(\d{6})_(\d{3})` |

**解析规则：**
1. **优先级匹配**：按格式优先级依次尝试匹配
2. **大小写不敏感**：编号统一转为大写存储
3. **分隔符可选**：支持 `SSIS-001` 和 `SSIS001` 两种写法
4. **多编号处理**：文件名中可能包含多个编号，只提取第一个匹配项
5. **标准化输出**：统一格式为 `PREFIX-NUMBER`（如 `SSIS-001`）

**示例文件名解析：**

| 文件名 | 解析结果 |
|--------|----------|
| `SSIS-001.mp4` | SSIS-001 |
| `[ThZu.Cc]ABP-123测试视频.mkv` | ABP-123 |
| `IPX456_高清版本.mp4` | IPX-456 |
| `FC2-PPV-1234567.mp4` | FC2-PPV-1234567 |
| `STARS-001_ABC.mp4` | STARS-001 |
| `HEYZO0123.mp4` | HEYZO-0123 |
| `123456_789.mp4` | 123456_789 |
| `random_video.mp4` | (无编号) |

**编号用途：**
- 作为独立字段存储，支持搜索和排序
- 可用于后续扩展：从元数据网站抓取信息
- 可用于检查编号连续性、发现缺失

#### 2.3.2 资源同步（Agent端）
- **自动扫描**：定时扫描指定目录，发现新增/变更/删除的文件
- **增量同步**：只同步变化的文件信息，减少网络传输
- **断点续传**：支持网络中断后继续同步
- **配置管理**：配置扫描目录、排除规则、同步频率

#### 2.3.2 资源管理（Web端）
- **搜索查询**
  - 关键词搜索（文件名、标题、描述）
  - 多条件筛选（来源主机、文件类型、大小范围、时间范围、标签、状态）
  - 排序（按名称、大小、时间、评分等）
  
- **元数据编辑**
  - 编辑标题、描述、标签
  - 修改状态（未看/已看/想看/收藏等）
  - 添加评分和备注
  
- **分类管理**
  - 创建/编辑/删除分类标签
  - 按分类浏览资源
  - 批量设置分类

- **状态管理**
  - 预设状态：未看、已看、想看、收藏、归档
  - 支持自定义状态
  - 按状态筛选和统计

#### 2.3.3 主机管理
- 查看已连接的主机列表
- 查看每台主机的同步状态
- 手动触发同步
- 配置扫描目录

### 2.4 非功能需求
- **性能**：支持管理10万+文件记录
- **响应**：搜索响应时间 < 1秒
- **可用性**：7x24小时在线访问
- **安全性**：基础的用户认证，防止未授权访问

---

## 三、系统架构设计

### 3.1 整体架构

```
┌─────────────────────────────────────────────────────────────────┐
│                         云服务器                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    Web 前端 (React/Vue)                  │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                  │
│                              ▼                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    API 服务层                            │   │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐              │   │
│  │  │资源管理API│  │主机管理API│  │同步服务API│              │   │
│  │  └──────────┘  └──────────┘  └──────────┘              │   │
│  └─────────────────────────────────────────────────────────┘   │
│                              │                                  │
│                              ▼                                  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │                    数据存储层                            │   │
│  │  ┌──────────┐  ┌──────────┐                            │   │
│  │  │ PostgreSQL│  │  Redis   │                            │   │
│  │  │(主数据库) │  │ (缓存)   │                            │   │
│  │  └──────────┘  └──────────┘                            │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                               ▲
                               │ HTTPS
        ┌──────────────────────┼──────────────────────┐
        │                      │                      │
   ┌────┴────┐           ┌────┴────┐           ┌────┴────┐
   │  Agent  │           │  Agent  │           │  Agent  │
   │(Windows)│           │  (NAS)  │           │(其他)   │
   └─────────┘           └─────────┘           └─────────┘
```

### 3.2 技术选型建议

#### 3.2.1 服务端
| 组件 | 推荐技术 | 备选方案 |
|------|----------|----------|
| 后端框架 | Node.js + NestJS | Python + FastAPI, Go + Gin |
| 数据库 | PostgreSQL | MySQL, SQLite |
| 缓存 | Redis | 内存缓存 |
| 搜索引擎 | PostgreSQL Full-Text | Elasticsearch (大数据量) |
| 文件存储 | 数据库存储元数据 | - |

#### 3.2.2 前端
| 组件 | 推荐技术 | 备选方案 |
|------|----------|----------|
| 框架 | React + TypeScript | Vue 3 + TypeScript |
| UI组件库 | Ant Design | Element Plus |
| 状态管理 | Zustand | Redux Toolkit |
| 构建工具 | Vite | Next.js |

#### 3.2.3 Agent端
| 平台 | 技术方案 |
|------|----------|
| Windows | Node.js 或 Go 编译的可执行文件 |
| NAS (群晖/威联通) | Docker 容器 或 Python 脚本 |

### 3.3 部署架构

```
┌─────────────────────────────────────────────────────┐
│                    云服务器                          │
│  ┌───────────────────────────────────────────────┐  │
│  │              Nginx (反向代理)                  │  │
│  └───────────────────────────────────────────────┘  │
│                       │                             │
│         ┌─────────────┼─────────────┐              │
│         ▼             ▼             ▼              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐         │
│  │  前端容器 │  │  API容器  │  │ 数据库容器│         │
│  │  (Nginx) │  │ (Node.js)│  │(PostgreSQL)│        │
│  └──────────┘  └──────────┘  └──────────┘         │
│                                                    │
│  ┌──────────────────────────────────────────────┐  │
│  │              Redis 容器                       │  │
│  └──────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

---

## 四、数据模型设计

### 4.1 ER图

```
┌─────────────────┐       ┌─────────────────┐
│     hosts       │       │    resources    │
├─────────────────┤       ├─────────────────┤
│ id (PK)         │───┐   │ id (PK)         │
│ name            │   │   │ host_id (FK)    │───┐
│ hostname        │   │   │ filename        │   │
│ ip_address      │   │   │ file_path       │   │
│ os_type         │   │   │ file_size       │   │
│ status          │   │   │ file_type       │   │
│ last_sync_at    │   │   │ code            │   │
│ config (JSON)   │   │   │ code_prefix     │   │
│ created_at      │   │   │ code_number     │   │
│ updated_at      │   │   │ title           │   │
└─────────────────┘   │   │ description     │   │
                      │   │ status          │   │
                      │   │ rating          │   │
                      │   │ notes           │   │
                      │   │ file_hash       │   │
                      │   │ is_deleted      │   │
                      │   └─────────────────┘   │
                      │           │             │
                      │           │             │
                      │           ▼             │
                      │   ┌─────────────────┐   │
                      │   │ resource_tags   │   │
                      │   ├─────────────────┤   │
                      │   │ id (PK)         │   │
                      └───│ resource_id(FK) │   │
                          │ tag_id (FK)     │───┘
                          └─────────────────┘
                                  │
                                  ▼
                          ┌─────────────────┐
                          │      tags       │
                          ├─────────────────┤
                          │ id (PK)         │
                          │ name            │
                          │ color           │
                          │ created_at      │
                          └─────────────────┘

                          ┌─────────────────┐
                          │    statuses     │
                          ├─────────────────┤
                          │ id (PK)         │
                          │ name            │
                          │ color           │
                          │ sort_order      │
                          │ is_default      │
                          └─────────────────┘

                          ┌─────────────────┐
                          │   sync_logs     │
                          ├─────────────────┤
                          │ id (PK)         │
                          │ host_id (FK)    │
                          │ sync_type       │
                          │ files_scanned   │
                          │ files_added     │
                          │ files_updated   │
                          │ files_deleted   │
                          │ status          │
                          │ error_message   │
                          │ started_at      │
                          │ finished_at     │
                          └─────────────────┘
```

### 4.2 详细表结构

#### 4.2.1 hosts (主机表)
```sql
CREATE TABLE hosts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,              -- 主机显示名称
    hostname VARCHAR(100),                    -- 主机名
    ip_address VARCHAR(45),                   -- IP地址
    os_type VARCHAR(20),                      -- 操作系统类型: windows, linux, nas
    status VARCHAR(20) DEFAULT 'offline',     -- 状态: online, offline, syncing
    agent_version VARCHAR(20),                -- Agent版本
    config JSONB,                             -- 配置信息(扫描目录等)
    last_sync_at TIMESTAMP,                   -- 最后同步时间
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### 4.2.2 resources (资源表)
```sql
CREATE TABLE resources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    host_id UUID NOT NULL REFERENCES hosts(id),
    
    -- 文件基础信息(来自扫描)
    filename VARCHAR(500) NOT NULL,           -- 文件名
    file_path VARCHAR(1000) NOT NULL,         -- 完整路径
    file_size BIGINT NOT NULL,                -- 文件大小(字节)
    file_type VARCHAR(20),                    -- 文件类型: video
    file_hash VARCHAR(64),                    -- 文件哈希(MD5/SHA256)
    created_at_file TIMESTAMP,                -- 文件创建时间
    modified_at_file TIMESTAMP,               -- 文件修改时间
    
    -- 编号信息(自动解析)
    code VARCHAR(50),                         -- JAV编号(如 SSIS-001)
    code_prefix VARCHAR(20),                  -- 编号前缀(如 SSIS)
    code_number VARCHAR(20),                  -- 编号数字(如 001)
    
    -- 用户编辑信息
    title VARCHAR(200),                       -- 自定义标题
    description TEXT,                         -- 描述
    status_id UUID REFERENCES statuses(id),   -- 状态
    rating SMALLINT CHECK (rating >= 0 AND rating <= 10),  -- 评分(0-10)
    notes TEXT,                               -- 备注
    
    -- 系统字段
    is_deleted BOOLEAN DEFAULT FALSE,         -- 软删除标记
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    -- 索引优化
    CONSTRAINT unique_host_path UNIQUE (host_id, file_path)
);

-- 创建索引
CREATE INDEX idx_resources_filename ON resources(filename);
CREATE INDEX idx_resources_code ON resources(code);
CREATE INDEX idx_resources_code_prefix ON resources(code_prefix);
CREATE INDEX idx_resources_title ON resources(title);
CREATE INDEX idx_resources_status ON resources(status_id);
CREATE INDEX idx_resources_host ON resources(host_id);
CREATE INDEX idx_resources_created ON resources(created_at_file);
CREATE INDEX idx_resources_size ON resources(file_size);
CREATE INDEX idx_resources_search ON resources USING GIN(
    to_tsvector('simple', coalesce(filename, '') || ' ' || coalesce(title, '') || ' ' || coalesce(description, '') || ' ' || coalesce(code, ''))
);
```

#### 4.2.3 tags (标签表)
```sql
CREATE TABLE tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) NOT NULL UNIQUE,
    color VARCHAR(7) DEFAULT '#1890ff',       -- 标签颜色
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### 4.2.4 resource_tags (资源标签关联表)
```sql
CREATE TABLE resource_tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    resource_id UUID NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
    tag_id UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE (resource_id, tag_id)
);
```

#### 4.2.5 statuses (状态表)
```sql
CREATE TABLE statuses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(50) NOT NULL UNIQUE,
    color VARCHAR(7) DEFAULT '#666666',
    sort_order SMALLINT DEFAULT 0,
    is_default BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 初始化默认状态
INSERT INTO statuses (name, color, sort_order, is_default) VALUES
('未看', '#999999', 1, TRUE),
('已看', '#52c41a', 2, FALSE),
('想看', '#faad14', 3, FALSE),
('收藏', '#f5222d', 4, FALSE),
('归档', '#8c8c8c', 5, FALSE);
```

#### 4.2.6 sync_logs (同步日志表)
```sql
CREATE TABLE sync_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    host_id UUID NOT NULL REFERENCES hosts(id),
    sync_type VARCHAR(20) DEFAULT 'scheduled', -- scheduled, manual
    files_scanned INTEGER DEFAULT 0,
    files_added INTEGER DEFAULT 0,
    files_updated INTEGER DEFAULT 0,
    files_deleted INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'running',     -- running, completed, failed
    error_message TEXT,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    finished_at TIMESTAMP
);
```

---

## 五、API接口设计

### 5.1 接口概览

| 模块 | 方法 | 路径 | 说明 |
|------|------|------|------|
| **认证** | POST | /api/auth/login | 登录 |
| | POST | /api/auth/logout | 登出 |
| **资源** | GET | /api/resources | 资源列表(支持搜索筛选) |
| | GET | /api/resources/:id | 资源详情 |
| | PUT | /api/resources/:id | 更新资源 |
| | DELETE | /api/resources/:id | 删除资源 |
| | PUT | /api/resources/batch | 批量操作 |
| **标签** | GET | /api/tags | 标签列表 |
| | POST | /api/tags | 创建标签 |
| | PUT | /api/tags/:id | 更新标签 |
| | DELETE | /api/tags/:id | 删除标签 |
| **状态** | GET | /api/statuses | 状态列表 |
| | POST | /api/statuses | 创建状态 |
| | PUT | /api/statuses/:id | 更新状态 |
| | DELETE | /api/statuses/:id | 删除状态 |
| **主机** | GET | /api/hosts | 主机列表 |
| | GET | /api/hosts/:id | 主机详情 |
| | POST | /api/hosts | 注册主机 |
| | PUT | /api/hosts/:id | 更新主机配置 |
| | DELETE | /api/hosts/:id | 删除主机 |
| | POST | /api/hosts/:id/sync | 触发同步 |
| **同步** | POST | /api/sync/report | Agent上报数据 |
| | GET | /api/sync/logs | 同步日志 |
| **统计** | GET | /api/stats/dashboard | 仪表盘数据 |

### 5.2 详细接口定义

#### 5.2.1 资源列表
```
GET /api/resources

Query Parameters:
  - keyword: string          # 搜索关键词(搜索文件名、标题、描述、编号)
  - code: string             # 编号搜索(精确或模糊匹配)
  - code_prefix: string      # 编号前缀筛选(如 SSIS, ABP)
  - host_id: string          # 主机ID
  - status_id: string        # 状态ID
  - tags: string[]           # 标签ID数组
  - min_size: number         # 最小文件大小(字节)
  - max_size: number         # 最大文件大小(字节)
  - start_date: string       # 开始日期
  - end_date: string         # 结束日期
  - sort_by: string          # 排序字段: created_at, file_size, rating, filename, code
  - sort_order: string       # asc | desc
  - page: number             # 页码
  - page_size: number        # 每页数量

Response:
{
  "data": [
    {
      "id": "uuid",
      "filename": "SSIS-001.mp4",
      "code": "SSIS-001",
      "code_prefix": "SSIS",
      "title": "电影标题",
      "file_size": 1073741824,
      "file_type": "video",
      "status": { "id": "uuid", "name": "已看", "color": "#52c41a" },
      "tags": [{ "id": "uuid", "name": "动作", "color": "#1890ff" }],
      "rating": 8,
      "host": { "id": "uuid", "name": "NAS-01" },
      "created_at": "2024-01-01T00:00:00Z"
    }
  ],
  "pagination": {
    "total": 1000,
    "page": 1,
    "page_size": 20,
    "total_pages": 50
  }
}
```

#### 5.2.2 更新资源
```
PUT /api/resources/:id

Request Body:
{
  "title": "新标题",
  "description": "描述内容",
  "status_id": "uuid",
  "tag_ids": ["uuid1", "uuid2"],
  "rating": 9,
  "notes": "备注内容"
}

Response:
{
  "id": "uuid",
  "filename": "movie.mp4",
  "title": "新标题",
  ...
}
```

#### 5.2.3 批量操作
```
PUT /api/resources/batch

Request Body:
{
  "resource_ids": ["uuid1", "uuid2", "uuid3"],
  "action": "set_status" | "add_tags" | "remove_tags" | "delete",
  "data": {
    "status_id": "uuid",      # for set_status
    "tag_ids": ["uuid"]       # for add_tags/remove_tags
  }
}

Response:
{
  "success": true,
  "affected_count": 3
}
```

#### 5.2.4 Agent同步上报
```
POST /api/sync/report

Request Headers:
  Authorization: Bearer <agent_token>

Request Body:
{
  "host_id": "uuid",
  "sync_id": "uuid",           # 同步任务ID
  "files": [
    {
      "filename": "movie.mp4",
      "file_path": "/videos/movie.mp4",
      "file_size": 1073741824,
      "file_type": "video",
      "file_hash": "sha256...",
      "created_at": "2024-01-01T00:00:00Z",
      "modified_at": "2024-01-01T00:00:00Z",
      "action": "add" | "update" | "delete"
    }
  ],
  "is_finished": true,
  "stats": {
    "scanned": 100,
    "added": 10,
    "updated": 5,
    "deleted": 2
  }
}

Response:
{
  "success": true,
  "received_count": 17
}
```

---

## 六、前端页面设计

### 6.1 页面结构

```
┌─────────────────────────────────────────────────────────────┐
│  Logo    搜索框                              用户头像/设置  │
├─────────────────────────────────────────────────────────────┤
│         │                                                   │
│  侧边栏  │              主内容区                            │
│         │                                                   │
│  仪表盘  │   ┌─────────────────────────────────────────┐   │
│  资源库  │   │                                         │   │
│  主机    │   │                                         │   │
│  标签    │   │                                         │   │
│  状态    │   │                                         │   │
│  设置    │   │                                         │   │
│         │   └─────────────────────────────────────────┘   │
│         │                                                   │
└─────────────────────────────────────────────────────────────┘
```

### 6.2 页面清单

| 页面 | 路由 | 说明 |
|------|------|------|
| 仪表盘 | /dashboard | 统计概览、最近资源、同步状态 |
| 资源列表 | /resources | 资源搜索、筛选、列表展示 |
| 资源详情 | /resources/:id | 单个资源详细信息、编辑 |
| 主机管理 | /hosts | 主机列表、配置、同步状态 |
| 标签管理 | /tags | 标签CRUD |
| 状态管理 | /statuses | 状态CRUD |
| 设置 | /settings | 系统设置 |

### 6.3 核心页面设计

#### 6.3.1 仪表盘页面
```
┌─────────────────────────────────────────────────────────────┐
│  概览统计                                                    │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐       │
│  │ 总资源数  │ │ 总大小    │ │ 主机数量  │ │ 今日新增  │       │
│  │  12,345  │ │  2.5 TB  │ │    3     │ │   25     │       │
│  └──────────┘ └──────────┘ └──────────┘ └──────────┘       │
├─────────────────────────────────────────────────────────────┤
│  主机状态                    │  最近添加                     │
│  ┌──────────────────────┐   │  ┌─────────────────────────┐  │
│  │ ● NAS-01  在线       │   │  │ 🎬 电影A.mp4           │  │
│  │   最后同步: 10分钟前  │   │  │    NAS-01 · 1.2GB     │  │
│  │                      │   │  ├─────────────────────────┤  │
│  │ ● NAS-02  在线       │   │  │ 🎬 电影B.mkv           │  │
│  │   最后同步: 1小时前   │   │  │    NAS-02 · 800MB     │  │
│  │                      │   │  ├─────────────────────────┤  │
│  │ ○ PC-Main  离线      │   │  │ 🎬 剧集C/EP01.mp4      │  │
│  └──────────────────────┘   │  │    PC-Main · 500MB    │  │
│                             │  └─────────────────────────┘  │
├─────────────────────────────────────────────────────────────┤
│  状态分布                                                    │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  未看 ████████░░░░░░░░░░ 40%                          │   │
│  │  已看 ████████████████░░ 80%                          │   │
│  │  想看 ████░░░░░░░░░░░░░░ 20%                          │   │
│  │  收藏 ██████░░░░░░░░░░░░ 30%                          │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

#### 6.3.2 资源列表页面
```
┌─────────────────────────────────────────────────────────────┐
│  搜索: [________________] [搜索]                            │
├─────────────────────────────────────────────────────────────┤
│  筛选条件                                                    │
│  主机: [全部 ▼]  状态: [全部 ▼]  标签: [选择标签 ▼]         │
│  大小: [最小] - [最大]  时间: [开始日期] - [结束日期]        │
│  [重置筛选]                                                  │
├─────────────────────────────────────────────────────────────┤
│  排序: [创建时间 ▼] [降序 ▼]    视图: [列表] [卡片]         │
├─────────────────────────────────────────────────────────────┤
│  □ 全选                                    已选 0 项 [批量操作]│
│  ┌─────────────────────────────────────────────────────┐   │
│  │ □ 🎬 电影A.mp4                                      │   │
│  │   标题: 电影A (2024)                                │   │
│  │   大小: 1.2 GB  │  主机: NAS-01  │  状态: 已看      │   │
│  │   标签: [动作] [科幻]  评分: ⭐ 8/10                 │   │
│  │   路径: /videos/movies/电影A.mp4                    │   │
│  └─────────────────────────────────────────────────────┘   │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ □ 🎬 剧集B/EP01.mp4                                 │   │
│  │   标题: 剧集B 第一集                                │   │
│  │   大小: 800 MB  │  主机: NAS-02  │  状态: 想看      │   │
│  │   标签: [剧情]  评分: 未评分                        │   │
│  └─────────────────────────────────────────────────────┘   │
├─────────────────────────────────────────────────────────────┤
│  显示 1-20 / 共 1,234 条    [<] [1] [2] [3] ... [62] [>]   │
└─────────────────────────────────────────────────────────────┘
```

#### 6.3.3 资源详情/编辑页面
```
┌─────────────────────────────────────────────────────────────┐
│  ← 返回列表                              [保存] [取消]       │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  文件信息                              用户信息             │
│  ┌────────────────────────────┐  ┌────────────────────────┐ │
│  │ 文件名: 电影A.mp4          │  │ 标题: [____________]  │ │
│  │ 路径: /videos/movies/...   │  │                       │ │
│  │ 大小: 1.2 GB (1,234,567 B) │  │ 描述:                 │ │
│  │ 类型: video/mp4            │  │ [__________________] │ │
│  │ 创建: 2024-01-01 12:00     │  │ [__________________] │ │
│  │ 修改: 2024-01-02 15:30     │  │                       │ │
│  │ 主机: NAS-01               │  │ 状态: [已看 ▼]       │ │
│  │ 哈希: a1b2c3d4...          │  │                       │ │
│  └────────────────────────────┘  │ 标签: [动作] [科幻]  │ │
│                                  │      [+ 添加标签]    │ │
│                                  │                       │ │
│                                  │ 评分: ⭐⭐⭐⭐☆ (8/10)│ │
│                                  │                       │ │
│                                  │ 备注:                 │ │
│                                  │ [__________________] │ │
│                                  │ [__________________] │ │
│                                  └────────────────────────┘ │
│                                                             │
│  同步历史                                                    │
│  ┌──────────────────────────────────────────────────────┐  │
│  │ 2024-01-02 15:30  文件信息更新                        │  │
│  │ 2024-01-01 12:00  首次发现                           │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

#### 6.3.4 主机管理页面
```
┌─────────────────────────────────────────────────────────────┐
│  主机管理                              [+ 添加主机]          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ ● NAS-01                                    [配置]   │   │
│  │   类型: 群晖 NAS  │  IP: 192.168.1.100              │   │
│  │   状态: 在线     │  最后同步: 10分钟前              │   │
│  │   资源数: 5,234  │  总大小: 1.2 TB                  │   │
│  │                                                     │   │
│  │   扫描目录:                                         │   │
│  │   • /volume1/video                                 │   │
│  │   • /volume1/movies                                │   │
│  │                                                     │   │
│  │   [立即同步]  [查看日志]  [删除]                    │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ ● NAS-02                                    [配置]   │   │
│  │   类型: 威联通 NAS  │  IP: 192.168.1.101            │   │
│  │   状态: 在线     │  最后同步: 1小时前               │   │
│  │   资源数: 3,456  │  总大小: 800 GB                  │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ ○ PC-Main                                   [配置]   │   │
│  │   类型: Windows  │  IP: 192.168.1.50                │   │
│  │   状态: 离线     │  最后同步: 2天前                 │   │
│  │   资源数: 1,234  │  总大小: 500 GB                  │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 七、Agent设计

### 7.1 Agent架构

```
┌─────────────────────────────────────────────────────────────┐
│                        Agent 程序                           │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                    配置管理模块                        │  │
│  │  • 服务器地址、认证信息                                │  │
│  │  • 扫描目录、排除规则                                  │  │
│  │  • 同步间隔、并发数                                    │  │
│  └───────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                    文件扫描模块                        │  │
│  │  • 递归扫描指定目录                                    │  │
│  │  • 计算文件哈希(可选)                                  │  │
│  │  • 检测文件变更                                        │  │
│  └───────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                    数据同步模块                        │  │
│  │  • 增量上报文件信息                                    │  │
│  │  • 断点续传                                            │  │
│  │  • 错误重试                                            │  │
│  └───────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                    状态报告模块                        │  │
│  │  • 心跳检测                                            │  │
│  │  • 同步进度上报                                        │  │
│  │  • 错误日志上报                                        │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### 7.2 Agent配置示例

```yaml
# config.yaml
server:
  url: https://your-server.com
  token: your-agent-token

host:
  name: NAS-01
  type: nas

scan:
  directories:
    - path: /volume1/video
      recursive: true
    - path: /volume1/movies
      recursive: true
  
  exclude:
    - "*.tmp"
    - "*.part"
    - ".DS_Store"
    - "Thumbs.db"
    - "@eaDir"      # 群晖缩略图目录
  
  file_types:
    - ".mp4"
    - ".mkv"
    - ".avi"
    - ".mov"
    - ".wmv"
    - ".flv"
    - ".webm"

sync:
  interval: 3600        # 同步间隔(秒)
  batch_size: 100       # 每批上报数量
  compute_hash: false   # 是否计算文件哈希
  max_concurrent: 3     # 最大并发数

logging:
  level: info
  file: /var/log/resource-agent.log
```

### 7.3 Agent工作流程

```
┌─────────┐     ┌─────────┐     ┌─────────┐     ┌─────────┐
│  启动   │────▶│ 注册主机 │────▶│ 定时扫描 │────▶│ 上报数据 │
└─────────┘     └─────────┘     └─────────┘     └─────────┘
                    │               │               │
                    │               │               │
                    ▼               ▼               ▼
               ┌─────────┐    ┌─────────┐    ┌─────────┐
               │ 获取配置 │    │ 检测变更 │    │ 更新状态 │
               └─────────┘    └─────────┘    └─────────┘
                                   │
                                   │
                    ┌──────────────┘
                    │
                    ▼
              ┌───────────┐
              │ 等待下次  │
              │ 扫描周期  │
              └───────────┘
```

---

## 八、开发计划建议

### 8.1 阶段划分

#### 第一阶段：核心功能 (MVP)
- [ ] 后端框架搭建
- [ ] 数据库设计与迁移
- [ ] 基础API实现(资源CRUD、搜索)
- [ ] JAV编号解析功能
- [ ] 前端框架搭建
- [ ] 资源列表页面
- [ ] 资源详情/编辑页面
- [ ] Agent基础版本(Windows)

#### 第二阶段：完善功能
- [ ] 标签管理
- [ ] 状态管理
- [ ] 主机管理
- [ ] 仪表盘统计
- [ ] Agent NAS版本(Docker)
- [ ] 批量操作

#### 第三阶段：优化增强
- [ ] 全文搜索优化
- [ ] 导入/导出功能
- [ ] 高级筛选
- [ ] 性能优化
- [ ] 移动端适配

### 8.2 技术债务与注意事项
1. **文件路径编码**：不同操作系统路径编码可能不同，需要统一处理
2. **大文件哈希**：计算大文件哈希耗时较长，建议可选或异步计算
3. **网络稳定性**：Agent与服务器通信需要考虑网络中断的情况
4. **数据一致性**：多主机同步时需要考虑并发更新的问题

---

## 九、附录

### 9.1 文件大小格式化
```javascript
function formatFileSize(bytes) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  let i = 0;
  while (bytes >= 1024 && i < units.length - 1) {
    bytes /= 1024;
    i++;
  }
  return `${bytes.toFixed(2)} ${units[i]}`;
}
```

### 9.2 状态颜色建议
| 状态 | 颜色代码 | 说明 |
|------|----------|------|
| 未看 | #999999 | 灰色 |
| 已看 | #52c41a | 绿色 |
| 想看 | #faad14 | 橙色 |
| 收藏 | #f5222d | 红色 |
| 归档 | #8c8c8c | 深灰色 |

### 9.3 JAV 编号解析器
```typescript
interface ParsedCode {
  code: string;        // 完整编号: SSIS-001
  prefix: string;      // 前缀: SSIS
  number: string;      // 数字: 001
}

const CODE_PATTERNS = [
  // FC2-PPV 格式
  { name: 'fc2', pattern: /FC2-?PPV-?(\d{4,8})/i, format: (m) => `FC2-PPV-${m[1]}` },
  
  // HEYZO 格式
  { name: 'heyzo', pattern: /HEYZO-?(\d{4})/i, format: (m) => `HEYZO-${m[1]}` },
  
  // 加勒比/一本道格式 (6位数字_3位数字)
  { name: 'carib', pattern: /(\d{6})_(\d{3})/, format: (m) => `${m[1]}_${m[2]}` },
  
  // 东京热格式
  { name: 'tokyo', pattern: /[nN](\d{4})/, format: (m) => `N${m[1]}` },
  
  // 标准格式 (2-6个字母 + 可选分隔符 + 3-5个数字)
  { name: 'standard', pattern: /([A-Z]{2,6})-?(\d{3,5})/i, format: (m) => `${m[1].toUpperCase()}-${m[2].padStart(3, '0')}` },
];

function parseJavCode(filename: string): ParsedCode | null {
  const nameWithoutExt = filename.replace(/\.[^.]+$/, '');
  
  for (const { pattern, format } of CODE_PATTERNS) {
    const match = nameWithoutExt.match(pattern);
    if (match) {
      const code = format(match);
      const parts = code.split(/[-_]/);
      return {
        code,
        prefix: parts[0] || '',
        number: parts.slice(1).join('-') || '',
      };
    }
  }
  
  return null;
}

// 使用示例
parseJavCode('SSIS-001.mp4');           // { code: 'SSIS-001', prefix: 'SSIS', number: '001' }
parseJavCode('[ThZu]ABP123测试.mkv');    // { code: 'ABP-123', prefix: 'ABP', number: '123' }
parseJavCode('FC2-PPV-1234567.mp4');    // { code: 'FC2-PPV-1234567', prefix: 'FC2', number: 'PPV-1234567' }
parseJavCode('random_video.mp4');       // null
```

### 9.4 参考资源
- [Ant Design 组件库](https://ant.design/)
- [NestJS 文档](https://docs.nestjs.com/)
- [PostgreSQL 全文搜索](https://www.postgresql.org/docs/current/textsearch.html)
