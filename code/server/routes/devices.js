const express = require('express');
const router = express.Router();
const Device = require('../models/device');
const Command = require('../models/command');
const { authenticateToken } = require('../middleware/auth');
const jwt = require('jsonwebtoken');
const config = require('../config');

/**
 * @openapi
 * /api/devices/register:
 *   post:
 *     summary: 注册新MCU设备
 *     tags: [设备管理]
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
    res.json({ success: true, device_id: result.device_id, auth_token: deviceToken, location });
  } catch (error) {
    console.error('设备注册失败:', error);
    if (error.message === '设备名称已存在') {
      res.status(400).json({ success: false, message: '设备名称已存在' });
    } else {
      res.status(500).json({ success: false, message: '注册失败' });
    }
  }
});

/**
 * @openapi
 * /api/devices:
 *   get:
 *     summary: 获取所有设备
 *     tags: [设备管理]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 成功
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const devices = await Device.getAll();
    
    const devicesWithLocation = devices.map(device => ({
      device_id: device.device_id,
      device_name: device.device_name,
      location: Device.getLocationString(device),
      railway_location: device.railway_location,
      status: device.status,
      last_heartbeat: device.last_heartbeat
    }));
    
    res.json(devicesWithLocation);
  } catch (error) {
    res.status(500).json({ success: false, message: '获取设备失败' });
  }
});

/**
 * @openapi
 * /api/devices/{id}:
 *   get:
 *     summary: 获取特定设备详细信息
 *     tags: [设备管理]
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
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const deviceId = parseInt(req.params.id);
    const device = await Device.getById(deviceId);
    
    if (!device) {
      return res.status(404).json({ success: false, message: '设备不存在' });
    }
    
    const deviceWithLocation = {
      ...device,
      location: Device.getLocationString(device)
    };
    
    res.json(deviceWithLocation);
  } catch (error) {
    res.status(500).json({ success: false, message: '获取设备信息失败' });
  }
});

/**
 * @openapi
 * /api/devices/{id}:
 *   put:
 *     summary: 更新设备信息
 *     tags: [设备管理]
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
 *         application/json:
 *           schema:
 *             type: object
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const deviceId = parseInt(req.params.id);
    await Device.update(deviceId, req.body);
    
    const device = await Device.getById(deviceId);
    
    res.json({ success: true, device: { location: Device.getLocationString(device), ...device } });
  } catch (error) {
    console.error('设备更新失败:', error);
    if (error.message === '设备名称已存在') {
      res.status(400).json({ success: false, message: '设备名称已存在' });
    } else {
      res.status(500).json({ success: false, message: '更新失败' });
    }
  }
});

/**
 * @openapi
 * /api/devices/{id}:
 *   delete:
 *     summary: 移除设备
 *     tags: [设备管理]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: 删除成功
 */
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    const deviceId = parseInt(req.params.id);
    await Device.delete(deviceId);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: '删除失败' });
  }
});

/**
 * @openapi
 * /api/devices/{id}/heartbeat:
 *   post:
 *     summary: 更新设备心跳
 *     tags: [设备管理]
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
    
    res.json({ success: true, commands_pending: commands.length });
  } catch (error) {
    res.status(500).json({ success: false, message: '更新心跳失败' });
  }
});

/**
 * @openapi
 * /api/devices/{id}/commands:
 *   get:
 *     summary: 获取设备的命令
 *     tags: [设备管理]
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
    
    res.send(commandStrings.join('\n'));
  } catch (error) {
    res.status(500).json({ success: false, message: '获取命令失败' });
  }
});

module.exports = router;