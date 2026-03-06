const express = require('express');
const router = express.Router();
const Detection = require('../../models/detection');
const { authenticateToken } = require('../../middleware/auth');

console.log('mcu/detections.js loaded');

// 测试Detection模型
console.log('Testing Detection model:', Detection);
console.log('Detection.create method:', Detection.create);

/**
 * @openapi
 * /api/mcu/detections:
 *   post:
 *     summary: 发送检测结果
 *     tags: [MCU设备]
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
 *               event_time: { type: "string" }
 *               severity: { type: "integer" }
 *               description: { type: "string" }
 *               image_ids: { type: "string" }
 *     responses:
 *       200:
 *         description: 成功
 */
router.post('/', authenticateToken, async (req, res) => {
  try {
    console.log('Request body:', req.body);
    // 将image_ids转换为image_path，并将device_id和severity转换为整数类型
    const detectionData = {
      device_id: parseInt(req.body.device_id),
      event_time: req.body.event_time || new Date().toISOString(),
      severity: parseInt(req.body.severity),
      status: 'active',
      description: req.body.description,
      image_path: req.body.image_ids || ''
    };
    console.log('Detection data:', detectionData);
    const result = await Detection.create(detectionData);
    console.log('Create detection result:', result);
    console.log('Event ID:', result.event_id);
    
    // 返回文本格式响应
    res.send(`${result.event_id}`);
  } catch (error) {
    console.error('创建检测事件失败:', error);
    res.status(500).send('创建检测事件失败');
  }
});

module.exports = router;