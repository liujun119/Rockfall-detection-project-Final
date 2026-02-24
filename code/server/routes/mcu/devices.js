const express = require('express');
const router = express.Router();
const Device = require('../../models/device');
const Command = require('../../models/command');
const { authenticateToken } = require('../../middleware/auth');
const jwt = require('jsonwebtoken');
const config = require('../../config');

/**
 * @openapi
 * /api/mcu/devices/register:
 *   post:
 *     summary: 注册新MCU设备
 *     tags: [MCU设备]
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *             properties:
 *               device_name: { type: string }
 *               railway_location: { type: string }
 *               railway_direction: { type: string }
 *               distance_from_reference: { type: number }
 *     responses:
 *       200:
 *         description: 注册成功
 */
router.post('/register', async (req, res) => {
  try {
    const result = await Device.create(req.body);
    
    // 生成设备认证令牌
    const deviceToken = jwt.sign(
      { device_id: result.device_id, type: 'device' },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );
    
    // 直接使用请求数据生成位置字符串，避免再次查询数据库
    const location = `位于${req.body.railway_location || '成渝铁路'}，${req.body.railway_direction || '下行线'}，${req.body.distance_from_reference || 0}米处`;
    
    // 返回文本格式响应
    res.send(`${result.device_id}|${deviceToken}|${location}`);
  } catch (error) {
    console.error('设备注册失败:', error);
    res.status(500).send('注册失败');
  }
});

/**
 * @openapi
 * /api/mcu/devices/{id}/heartbeat:
 *   post:
 *     summary: 更新设备心跳
 *     tags: [MCU设备]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *             properties:
 *               status: { type: string }
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.post('/:id/heartbeat', authenticateToken, async (req, res) => {
  try {
    const deviceId = parseInt(req.params.id);
    
    // 更新设备状态
    await Device.updateStatus(deviceId, req.body.status || 'online');
    
    // 检查待处理命令
    const commands = await Command.getPendingByDeviceId(deviceId);
    
    // 返回文本格式响应
    res.send(`${commands.length}`);
  } catch (error) {
    console.error('更新心跳失败:', error);
    res.status(500).send('更新心跳失败');
  }
});

/**
 * @openapi
 * /api/mcu/devices/{id}/commands:
 *   get:
 *     summary: 获取设备的待执行命令
 *     tags: [MCU设备]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: 成功
 */
router.get('/:id/commands', authenticateToken, async (req, res) => {
  try {
    const deviceId = parseInt(req.params.id);
    
    const commands = await Command.getPendingByDeviceId(deviceId);
    
    // 生成命令字符串
    const commandStrings = commands.map(cmd => {
      return cmd.command_data ? `${cmd.command_type}|${cmd.command_data}` : cmd.command_type;
    });
    
    // 更新命令状态为已发送
    for (const cmd of commands) {
      await Command.markAsSent(cmd.command_id);
    }
    
    // 返回文本格式响应
    res.send(commandStrings.join('\n'));
  } catch (error) {
    console.error('获取命令失败:', error);
    res.status(500).send('获取命令失败');
  }
});

module.exports = router;