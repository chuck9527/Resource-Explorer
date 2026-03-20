# Resource Explorer Agent Desktop

资源扫描和同步Agent桌面应用，用于扫描本地文件并同步到Resource Explorer服务器。

## 功能特性

- 🖥️ 友好的图形界面
- 📁 可视化配置管理
- 🔄 一键扫描和同步
- 📊 实时状态监控
- 📝 同步日志查看
- 🎯 自动JAV编号解析

## 技术栈

- **Electron** - 桌面应用框架
- **React** - UI框架
- **Ant Design** - UI组件库
- **Vite** - 构建工具

## 安装

### 开发环境

```bash
cd agent
npm install
```

### 运行开发版本

```bash
npm start
```

这将同时启动：
- Vite开发服务器 (http://localhost:5173)
- Electron应用

### 构建生产版本

```bash
# 构建前端
npm run build

# 打包应用
npm run dist
```

打包后的应用将在 `dist` 目录中。

## 使用指南

### 1. 配置服务器

首次运行时，需要配置服务器连接信息：

1. 点击左侧菜单的"配置管理"
2. 填写服务器地址（如：http://localhost:8000）
3. 填写主机名称和操作系统类型
4. 点击"保存配置"

### 2. 添加扫描目录

在"配置管理"页面：

1. 点击"添加扫描目录"
2. 点击"选择"按钮选择要扫描的目录
3. 选择是否递归扫描子目录
4. 可以添加多个扫描目录
5. 点击"保存配置"

### 3. 开始扫描

1. 点击左侧菜单的"扫描同步"
2. 点击"开始扫描"按钮
3. 查看实时扫描状态
4. 扫描完成后会自动同步到服务器

### 4. 查看日志

点击左侧菜单的"同步日志"可以查看历史同步记录。

## 界面说明

### 仪表盘

显示当前系统状态：
- 服务器连接状态
- 主机信息
- 扫描状态
- 文件统计

### 扫描同步

- 一键扫描和同步
- 实时进度显示
- 扫描统计信息

### 配置管理

- 服务器配置
- 主机配置
- 扫描目录管理
- 同步参数设置

### 同步日志

- 历史同步记录
- 操作详情
- 错误信息

## 支持的文件类型

默认支持以下文件类型：
- 视频：.mp4, .mkv, .avi, .mov, .wmv, .flv, .webm
- 图片：.jpg, .jpeg, .png

可以在配置文件中自定义支持的文件类型。

## JAV编号解析

自动识别并解析以下格式的编号：
- 标准格式：SSIS-001, ABP-123, IPX-456
- 长前缀：STARS-001, 3DSVR-123
- FC2：FC2-PPV-1234567
- HEYZO：HEYZO-0123
- 加勒比/一本道：123456_789
- 东京热：N1234

## 项目结构

```
agent/
├── electron/
│   └── main.js           # Electron主进程
├── src/
│   ├── renderer/         # React前端代码
│   │   ├── pages/        # 页面组件
│   │   ├── App.jsx       # 主应用组件
│   │   └── index.jsx     # 入口文件
│   ├── config.js         # 配置管理
│   ├── scanner.js        # 文件扫描器
│   ├── javParser.js      # JAV编号解析器
│   └── syncClient.js     # 同步客户端
├── index.html            # HTML模板
├── vite.config.js        # Vite配置
├── package.json
└── README.md
```

## 开发说明

### IPC通信

应用使用Electron的IPC机制进行前后端通信：

- `config:load` - 加载配置
- `config:save` - 保存配置
- `scan:start` - 开始扫描
- `scan:stop` - 停止扫描
- `scan:status` - 扫描状态更新（主进程发送）
- `dialog:selectDirectory` - 选择目录对话框

### 添加新功能

1. 在 `src/renderer/pages/` 添加新页面组件
2. 在 `src/renderer/App.jsx` 中添加路由
3. 在 `electron/main.js` 中添加IPC处理程序

## 故障排查

### 应用无法启动

- 检查Node.js版本（需要 >= 16.0.0）
- 删除 `node_modules` 并重新安装依赖

### 扫描失败

- 检查配置的服务器地址是否正确
- 检查扫描目录是否存在
- 查看控制台错误信息

### 配置丢失

配置文件位置：
- Windows: `%APPDATA%\ResourceExplorerAgent\config.yaml`
- macOS: `~/Library/Application Support/ResourceExplorerAgent/config.yaml`
- Linux: `~/.config/resource-explorer-agent/config.yaml`

## 许可证

MIT
