const express = require('express');
const router = express.Router();
const Detection = require('../models/detection');
const Device = require('../models/device');
const { authenticateToken } = require('../middleware/auth');

/**
 * @openapi
 * /api/detections:
 *   post:
 *     summary: 接收检测结果
 *     tags: [检测数据]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *             properties:
 *               device_id: { type: "integer" }
 *               severity: { type: "integer" }
 *               description: { type: "string" }
 *               image_ids: { type: "string" }
 *     responses:
 *       200:
 *         description: 成功
 */
router.post('/', authenticateToken, async (req, res) => {
  try {
    const result = await Detection.create(req.body);
    res.json({ success: true, event_id: result.event_id });
  } catch (error) {
    res.status(500).json({ success: false, message: '创建检测事件失败' });
  }
});

/**
 * @openapi
 * /api/detections:
 *   get:
 *     summary: 获取所有检测事件
 *     tags: [检测数据]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 成功
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    console.log('Getting all detections');
    const detections = await Detection.getAll();
    console.log('All detections:', detections);
    res.json(detections);
  } catch (error) {
    console.error('Error getting all detections:', error);
    res.status(500).json({ success: false, message: '获取检测事件失败' });
  }
});

/**
 * @openapi
 * /api/detections/{id}:
 *   get:
 *     summary: 获取检测事件详情
 *     tags: [检测数据]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: "integer" }
 *     responses:
 *       200:
 *         description: 成功
 */
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const eventId = parseInt(req.params.id);
    console.log('Getting detection with eventId:', eventId);
    const detection = await Detection.getById(eventId);
    console.log('Detection result:', detection);
    
    if (!detection) {
      console.log('Detection not found for eventId:', eventId);
      return res.status(404).json({ success: false, message: '检测事件不存在' });
    }
    
    // 获取设备信息
    console.log('Getting device with deviceId:', detection.device_id);
    const device = await Device.getById(detection.device_id);
    console.log('Device result:', device);
    
    res.json({
      ...detection,
      device_name: device ? device.device_name : '未知设备',
      location: device ? Device.getLocationString(device) : '未知位置'
    });
  } catch (error) {
    console.error('Error getting detection:', error);
    res.status(500).json({ success: false, message: '获取检测事件详情失败' });
  }
});

/**
 * @openapi
 * /api/detections/device/{device_id}:
 *   get:
 *     summary: 获取设备的检测事件
 *     tags: [检测数据]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: device_id
 *         required: true
 *         schema: { type: "integer" }
 *     responses:
 *       200:
 *         description: 成功
 */
router.get('/device/:device_id', authenticateToken, async (req, res) => {
  try {
    const deviceId = parseInt(req.params.device_id);
    const detections = await Detection.getByDeviceId(deviceId);
    res.json(detections);
  } catch (error) {
    res.status(500).json({ success: false, message: '获取设备检测事件失败' });
  }
});

/**
 * @openapi
 * /api/detections/{id}/status:
 *   put:
 *     summary: 更新检测事件状态
 *     tags: [检测数据]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: "integer" }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status: { type: "string" }
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.put('/:id/status', authenticateToken, async (req, res) => {
  try {
    const eventId = parseInt(req.params.id);
    const { status } = req.body;
    
    await Detection.updateStatus(eventId, status);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: '更新检测事件状态失败' });
  }
});

/**
 * @openapi
 * /api/detections/{id}/image: 
 *   put:
 *     summary: 更新检测事件图片路径
 *     tags: [检测数据]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: "integer" }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               image_path: { type: "string" }
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.put('/:id/image', authenticateToken, async (req, res) => {
  try {
    const eventId = parseInt(req.params.id);
    const { image_path } = req.body;
    
    await Detection.updateImagePath(eventId, image_path);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: '更新检测事件图片路径失败' });
  }
});

module.exports = router;