const express = require('express');
const router = express.Router();
const Detection = require('../../models/detection');
const { authenticateToken } = require('../../middleware/auth');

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
 *               device_id: { type: integer }
 *               event_time: { type: string }
 *               severity: { type: integer }
 *               description: { type: string }
 *               image_ids: { type: string }
 *     responses:
 *       200:
 *         description: 成功
 */
router.post('/', authenticateToken, async (req, res) => {
  try {
    const result = await Detection.create(req.body);
    
    // 返回文本格式响应
    res.send(`${result.event_id}`);
  } catch (error) {
    console.error('创建检测事件失败:', error);
    res.status(500).send('创建检测事件失败');
  }
});

module.exports = router;