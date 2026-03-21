const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const { initDatabase } = require('./database');

const app = express();
const PORT = process.env.PORT || 8000;

const dataDir = path.join(__dirname, '../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174'],
  credentials: true
}));

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ status: 'ok', version: '0.1.0' });
});

async function startServer() {
  await initDatabase();
  
  const apiRouter = require('./routes/api');
  app.use('/api', apiRouter);
  
  // 静态文件服务和前端路由要放在API路由之后
  const webDistPath = path.join(__dirname, '../../web/dist');
  if (fs.existsSync(webDistPath)) {
    app.use(express.static(webDistPath));
    
    // 所有非API请求都返回index.html（支持前端路由）
    app.get('*', (req, res) => {
      if (!req.path.startsWith('/api')) {
        res.sendFile(path.join(webDistPath, 'index.html'));
      }
    });
  }
  
  app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
    console.log(`API documentation available at http://localhost:${PORT}/api`);
  });
}

startServer();
