const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const config = require('./config');

// 创建Express应用
const app = express();
const server = http.createServer(app);

// 创建WebSocket服务器
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// 配置中间件
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 创建上传目录
const fs = require('fs');
if (!fs.existsSync('./uploads')) {
  fs.mkdirSync('./uploads');
}

// 创建数据库目录
if (!fs.existsSync('./database')) {
  fs.mkdirSync('./database');
}

// 配置静态文件服务
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 设置默认响应编码（放在静态文件服务之后，避免覆盖静态文件的 Content-Type）
app.use((req, res, next) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  next();
});

// 配置OpenAPI
const openapiSpec = swaggerJsdoc(config.swagger);

// 配置Swagger UI - 使用CDN版本确保CSS和JS正确加载
const swaggerHtml = `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>铁路落石检测系统 API文档</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.0.0/swagger-ui.css" />
    <style>
        html { box-sizing: border-box; overflow: -moz-scrollbars-vertical; overflow-y: scroll; }
        *, *:before, *:after { box-sizing: inherit; }
        body { margin: 0; background: #fafafa; }
    </style>
</head>
<body>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5.0.0/swagger-ui-bundle.js"></script>
    <script src="https://unpkg.com/swagger-ui-dist@5.0.0/swagger-ui-standalone-preset.js"></script>
    <script>
        window.onload = function() {
            window.ui = SwaggerUIBundle({
                spec: ${JSON.stringify(openapiSpec)},
                dom_id: '#swagger-ui',
                deepLinking: true,
                presets: [
                    SwaggerUIBundle.presets.apis,
                    SwaggerUIStandalonePreset
                ],
                plugins: [
                    SwaggerUIBundle.plugins.DownloadUrl
                ],
                layout: "StandaloneLayout"
            });
        };
    </script>
</body>
</html>
`;

app.get('/api-docs', (req, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.send(swaggerHtml);
});

// 注册路由
const devicesRouter = require('./routes/devices');
const detectionsRouter = require('./routes/detections');
const authRouter = require('./routes/auth');
const commandsRouter = require('./routes/commands');
const uploadsRouter = require('./routes/uploads');
const mcuRouter = require('./routes/mcu');

app.use('/api/devices', devicesRouter);
app.use('/api/detections', detectionsRouter);
app.use('/api', authRouter);
app.use('/api/commands', commandsRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/mcu', mcuRouter);

// 健康检查端点
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// WebSocket连接处理
io.on('connection', (socket) => {
  console.log('新客户端连接:', socket.id);
  
  // 监听设备状态更新
  socket.on('device_status_update', (data) => {
    console.log('收到设备状态更新:', data);
    io.emit('device_status_updated', data);
  });
  
  // 监听新的检测事件
  socket.on('new_detection', (data) => {
    console.log('收到新的检测事件:', data);
    io.emit('detection_created', data);
  });
  
  // 监听命令状态更新
  socket.on('command_status_update', (data) => {
    console.log('收到命令状态更新:', data);
    io.emit('command_status_updated', data);
  });
  
  // 监听测试事件
  socket.on('test', (data) => {
    console.log('收到测试事件:', data);
    socket.emit('test', { message: 'Hello from server' });
  });
  
  // 断开连接
  socket.on('disconnect', () => {
    console.log('客户端断开连接:', socket.id);
  });
});

// 启动服务器
const PORT = config.server.port;
server.listen(PORT, config.server.host, () => {
  console.log(`服务器运行在 http://${config.server.host}:${PORT}`);
  console.log(`API文档地址: http://${config.server.host}:${PORT}/api-docs`);
});

// 导出WebSocket实例供其他模块使用
module.exports = { io };