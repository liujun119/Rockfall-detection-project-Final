require('dotenv').config();

module.exports = {
  // 服务器配置
  server: {
    port: process.env.PORT || 8000,
    host: process.env.HOST || '0.0.0.0'
  },
  
  // 数据库配置
  database: {
    path: './database.db'
  },
  
  // JWT配置
  jwt: {
    secret: process.env.JWT_SECRET || 'your-secret-key-here',
    expiresIn: '24h'
  },
  
  // 文件上传配置
  uploads: {
    directory: './uploads',
    maxFileSize: 10 * 1024 * 1024 // 10MB
  },
  
  // Swagger配置
  swagger: {
    definition: {
      openapi: '3.0.0',
      info: {
        title: '铁路落石检测系统 API',
        version: '1.0.0',
        description: '铁路落石检测系统的后端API'
      },
      servers: [
        {
          url: 'http://localhost:8000'
        }
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: 'http',
            scheme: 'bearer',
            bearerFormat: 'JWT'
          }
        }
      },
      security: [
        {
          bearerAuth: []
        }
      ]
    },
    apis: ['./routes/*.js', './routes/mcu/*.js']
  }
};