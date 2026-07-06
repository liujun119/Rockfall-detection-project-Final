require('dotenv').config();

module.exports = {
  server: {
    port: process.env.PORT || 8000,
    host: process.env.HOST || '0.0.0.0'
  },
  
  database: {
    path: process.env.DATABASE_PATH || './database/database.db'
  },
  
  jwt: {
    secret: process.env.JWT_SECRET || 'your-secret-key-here',
    expiresIn: process.env.JWT_EXPIRES_IN || '24h'
  },
  
  uploads: {
    directory: process.env.UPLOADS_DIR || './uploads',
    maxFileSize: process.env.MAX_FILE_SIZE ? parseInt(process.env.MAX_FILE_SIZE) : 10 * 1024 * 1024
  },
  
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
          url: process.env.SWAGGER_URL || 'http://localhost:8000'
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