const express = require('express');
const router = express.Router();
const Device = require('../models/device');
const Command = require('../models/command');
const { authenticateToken } = require('../middleware/auth');
const jwt = require('jsonwebtoken');
const config = require('../config');
const crypto = require('crypto');

/**
 * @openapi
 * /api/devices/register:
 *   post:
 *     summary: 注册新MCU设备
 *     tags: [设备管理]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               device_name: { type: "string" }
 *               railway_location: { type: "string" }
 *               railway_direction: { type: "string" }
 *               distance_from_reference: { type: "number" }
 *               left_boundary_distance: { type: "number" }
 *               left_boundary_angle: { type: "number" }
 *               right_boundary_distance: { type: "number" }
 *     responses:
 *       200:
 *         description: 注册成功
 */
router.post('/register', authenticateToken, async (req, res) => {
  try {
    // 验证必填字段
    const requiredFields = ['device_name', 'railway_location', 'railway_direction', 'distance_from_reference', 'left_boundary_distance', 'left_boundary_angle', 'right_boundary_distance', 'right_boundary_angle'];
    for (const field of requiredFields) {
      if (!req.body[field]) {
        return res.status(400).json({ success: false, message: `${field}不能为空` });
      }
    }
    
    const result = await Device.create(req.body);
    
    // 始终返回JSON格式响应
    res.json({ success: true, device_id: result.device_id, device_name: req.body.device_name, device_pincode: result.device_pincode });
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
    
    const devicesWithLocation = devices.map(device => {
      // 生成device_pincode（根据设备名和device_id加密生成）
      let devicePincode;
      try {
        devicePincode = crypto.createHash('sha256')
          .update(`${device.device_name}${device.device_id}`)
          .digest('hex')
          .substring(0, 8); // 取前8位作为pincode
      } catch (error) {
        console.error(`生成设备 ${device.device_id} 的device_pincode失败:`, error);
        // 如果生成device_pincode失败，使用默认值
        devicePincode = '00000000';
      }
      
      return {
        device_id: device.device_id,
        device_name: device.device_name,
        device_pincode: devicePincode,
        location: Device.getLocationString(device),
        railway_location: device.railway_location,
        status: device.status,
        last_heartbeat: device.last_heartbeat
      };
    });
    
    res.json(devicesWithLocation);
  } catch (error) {
    res.status(500).json({ success: false, message: '获取设备失败' });
  }
});

/**
 * @openapi
 * /api/devices/status:
 *   get:
 *     summary: 获取所有设备状态（仅状态字段）
 *     tags: [设备管理]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 成功
 */
router.get('/status', authenticateToken, async (req, res) => {
  try {
    const devices = await Device.getAllStatus();
    res.json(devices);
  } catch (error) {
    console.error('获取设备状态失败:', error);
    res.status(500).json({ success: false, message: '获取设备状态失败', error: error.message });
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
 *         schema: { type: "integer" }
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
    
    // 生成device_pincode（根据设备名和device_id加密生成）
    let devicePincode;
    try {
      devicePincode = crypto.createHash('sha256')
        .update(`${device.device_name}${device.device_id}`)
        .digest('hex')
        .substring(0, 8); // 取前8位作为pincode
    } catch (error) {
      console.error(`生成设备 ${device.device_id} 的device_pincode失败:`, error);
      // 如果生成device_pincode失败，使用默认值
      devicePincode = '00000000';
    }
    
    const deviceWithLocation = {
      ...device,
      device_pincode: devicePincode,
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
 *         schema: { type: "integer" }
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
    
    // 生成device_pincode（根据设备名和device_id加密生成）
    let devicePincode;
    try {
      devicePincode = crypto.createHash('sha256')
        .update(`${device.device_name}${device.device_id}`)
        .digest('hex')
        .substring(0, 8); // 取前8位作为pincode
    } catch (error) {
      console.error(`生成设备 ${device.device_id} 的device_pincode失败:`, error);
      // 如果生成device_pincode失败，使用默认值
      devicePincode = '00000000';
    }
    
    res.json({ success: true, device: { location: Device.getLocationString(device), device_pincode: devicePincode, ...device } });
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
 *         schema: { type: "integer" }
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
router.post('/:id/heartbeat', authenticateToken, async (req, res) => {
  try {
    const deviceId = parseInt(req.params.id);
    
    // 更新设备状态
    await Device.updateStatus(deviceId, req.body.status || 'online');

    // 检查待处理命令
    const commands = await Command.getPendingByDeviceId(deviceId);

    // 返回JSON格式响应
    res.json({ success: true, commands_pending: commands.length });
  } catch (error) {
    res.status(500).json({ success: false, message: '更新心跳失败' });
  }
});

module.exports = router;