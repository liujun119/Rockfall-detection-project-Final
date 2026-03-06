const express = require('express');
const router = express.Router();
const Command = require('../../models/command');
const { authenticateToken } = require('../../middleware/auth');

/**
 * @openapi
 * /api/mcu/commands/{id}/execute:
 *   post:
 *     summary: 标记命令为已执行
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
 *               execution_result: { type: "string" }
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
    
    // 返回文本格式响应
    res.send('OK');
  } catch (error) {
    console.error('更新命令状态失败:', error);
    res.status(500).send('更新命令状态失败');
  }
});

module.exports = router;