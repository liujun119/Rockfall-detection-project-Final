const express = require('express');
const router = express.Router();
const Command = require('../models/command');
const { authenticateToken } = require('../middleware/auth');

/**
 * @openapi
 * /api/commands:
 *   post:
 *     summary: 向设备发送命令
 *     tags: [命令管理]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               device_id: { type: "integer" }
 *               command_type: { type: "string" }
 *               command_data: { type: "string" }
 *     responses:
 *       200:
 *         description: 发送成功
 */
router.post('/', authenticateToken, async (req, res) => {
  try {
    const result = await Command.create(req.body);
    res.json({ success: true, command_id: result.command_id });
  } catch (error) {
    console.error('发送命令失败:', error);
    res.status(500).json({ success: false, message: '发送命令失败' });
  }
});

/**
 * @openapi
 * /api/commands/{id}:
 *   get:
 *     summary: 获取命令状态
 *     tags: [命令管理]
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
    const commandId = parseInt(req.params.id);
    const command = await Command.getById(commandId);
    res.json(command);
  } catch (error) {
    res.status(500).json({ success: false, message: '获取命令失败' });
  }
});

/**
 * @openapi
 * /api/commands/{id}/execute:
 *   post:
 *     summary: 将命令标记为已执行
 *     tags: [命令管理]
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
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *             properties:
 *               status: { type: "string" }
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.post('/:id/execute', authenticateToken, async (req, res) => {
  try {
    const commandId = parseInt(req.params.id);
    
    if (req.body.status === 'executed') {
      await Command.markAsExecuted(commandId);
    }
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: '更新命令状态失败' });
  }
});

/**
 * @openapi
 * /api/commands/device/{device_id}:
 *   get:
 *     summary: 获取设备的命令
 *     tags: [命令管理]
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
    const commands = await Command.getByDeviceId(deviceId);
    res.json(commands);
  } catch (error) {
    res.status(500).json({ success: false, message: '获取命令失败' });
  }
});

module.exports = router;