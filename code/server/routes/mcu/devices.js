const express = require('express');
const router = express.Router();
const Device = require('../../models/device');
const Command = require('../../models/command');
const { authenticateToken } = require('../../middleware/auth');
const jwt = require('jsonwebtoken');
const config = require('../../config');

/**
 * @openapi
 * /api/mcu/devices/connect:
 *   post:
 *     summary: 连接服务器并获取认证令牌
 *     tags: [MCU设备]
 *     requestBody:
 *       required: true
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *             properties:
 *               device_id: { type: "number" }
 *               device_pincode: { type: "string" }
 *     responses:
 *       200:
 *         description: 连接成功
 */
router.post('/connect', async (req, res) => {
  try {
    const { device_id, device_pincode } = req.body;
    
    if (!device_id || !device_pincode) {
      return res.status(400).send('device_id和device_pincode不能为空');
    }
    
    // 获取设备信息
    const device = await Device.getById(parseInt(device_id));
    if (!device) {
      return res.status(404).send('设备不存在');
    }
    
    // 验证device_pincode（根据设备名和device_id加密生成并验证）
    const crypto = require('crypto');
    const expectedPincode = crypto.createHash('sha256')
      .update(`${device.device_name}${device.device_id}`)
      .digest('hex')
      .substring(0, 8); // 取前8位作为pincode
    
    if (device_pincode !== expectedPincode) {
      return res.status(401).send('device_pincode错误');
    }
    
    // 生成设备认证令牌
    const deviceAuthToken = jwt.sign(
      { device_id: device.device_id, type: 'device' },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );
    
    // 构建响应（device_auth_token|铁路位置|铁路方向|里程|左侧边界距离|左侧边界角度|右侧边界距离）
    const response = `${deviceAuthToken}|${device.railway_location}|${device.railway_direction}|${device.distance_from_reference}|${device.left_boundary_distance}|${device.left_boundary_angle}|${device.right_boundary_distance}`;
    
    // 返回文本格式响应
    res.send(response);
  } catch (error) {
    console.error('设备连接失败:', error);
    res.status(500).send('连接失败');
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
    
    // 获取当前时间戳（毫秒级Unix时间戳）
    const timestamp = Date.now();
    
    // 返回文本格式响应：时间戳|待处理命令数量
    res.send(`${timestamp}|${commands.length}`);
  } catch (error) {
    console.error('更新心跳失败:', error);
    res.status(500).send('更新心跳失败');
  }
});

/**
 * @openapi
 * /api/mcu/devices/{id}/commands:
 *   get:
 *     summary: 获取设备的待执行命令（长轮询）
 *     tags: [MCU设备]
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
router.get('/:id/commands', authenticateToken, async (req, res) => {
  try {
    const deviceId = parseInt(req.params.id);
    const timeout = 30000; // 30秒超时
    
    // 检查是否有待处理命令
    let commands = await Command.getPendingByDeviceId(deviceId);
    
    if (commands.length > 0) {
      // 有命令，立即返回
      const commandStrings = commands.map(cmd => {
        return cmd.command_data ? `${cmd.command_type}|${cmd.command_data}` : cmd.command_type;
      });
      
      // 更新命令状态为已发送
      for (const cmd of commands) {
        await Command.markAsSent(cmd.command_id);
      }
      
      res.send(commandStrings.join('\n'));
    } else {
      // 没有命令，设置超时并等待新命令
      const timeoutId = setTimeout(() => {
        res.send(''); // 超时返回空字符串
      }, timeout);
      
      // 监听新命令事件
      const commandListener = async (newCommand) => {
        if (newCommand.device_id === deviceId) {
          clearTimeout(timeoutId);
          
          // 再次检查所有待处理命令
          const allCommands = await Command.getPendingByDeviceId(deviceId);
          
          const commandStrings = allCommands.map(cmd => {
            return cmd.command_data ? `${cmd.command_type}|${cmd.command_data}` : cmd.command_type;
          });
          
          // 更新命令状态为已发送
          for (const cmd of allCommands) {
            await Command.markAsSent(cmd.command_id);
          }
          
          res.send(commandStrings.join('\n'));
        }
      };
      
      // 注册事件监听器
      const { io } = require('../../app');
      io.on('new_command', commandListener);
      
      // 连接关闭时清理
      req.on('close', () => {
        clearTimeout(timeoutId);
        io.off('new_command', commandListener);
      });
    }
  } catch (error) {
    console.error('获取命令失败:', error);
    res.status(500).send('获取命令失败');
  }
});

module.exports = router;