const express = require('express');
const router = express.Router();

// 导入MCU相关的API路由
const devicesRouter = require('./devices');
const detectionsRouter = require('./detections');
const uploadsRouter = require('./uploads');
const commandsRouter = require('./commands');

// 注册MCU相关的API路由
router.use('/devices', devicesRouter);
router.use('/detections', detectionsRouter);
router.use('/uploads', uploadsRouter);
router.use('/commands', commandsRouter);

module.exports = router;