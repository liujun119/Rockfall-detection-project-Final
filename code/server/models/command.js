const db = require('./database');

class Command {
  // 创建命令
  static async create(commandData) {
    try {
      const result = await db.run(`
        INSERT INTO commands (device_id, command_type, command_data) VALUES (?, ?, ?)
      `, [
        commandData.device_id,
        commandData.command_type,
        commandData.command_data
      ]);
      
      // 延迟导入io以避免循环依赖
      const { io } = require('../app');
      
      // 创建成功后，触发新命令事件
      const newCommand = {
        command_id: result.lastInsertRowid,
        ...commandData
      };
      io.emit('new_command', newCommand);
      
      return { command_id: result.lastInsertRowid };
    } catch (error) {
      console.error('创建命令失败:', error);
      throw error;
    }
  }

  // 获取设备的待处理命令
  static async getPendingByDeviceId(deviceId) {
    try {
      return await db.all('SELECT * FROM commands WHERE device_id = ? AND status = ? ORDER BY created_at ASC', [deviceId, 'pending']);
    } catch (error) {
      throw error;
    }
  }

  // 根据ID获取命令
  static async getById(id) {
    try {
      return await db.get('SELECT * FROM commands WHERE command_id = ?', [id]);
    } catch (error) {
      throw error;
    }
  }

  // 更新命令状态为已发送
  static async markAsSent(id) {
    try {
      const result = await db.run('UPDATE commands SET status = ? WHERE command_id = ?', ['sent', id]);
      return { changes: result.changes };
    } catch (error) {
      throw error;
    }
  }

  // 更新命令状态为已执行
  static async markAsExecuted(id) {
    try {
      const result = await db.run('UPDATE commands SET status = ?, executed_at = CURRENT_TIMESTAMP WHERE command_id = ?', ['executed', id]);
      return { changes: result.changes };
    } catch (error) {
      throw error;
    }
  }

  // 获取设备的所有命令
  static async getByDeviceId(deviceId) {
    try {
      return await db.all('SELECT * FROM commands WHERE device_id = ? ORDER BY created_at DESC', [deviceId]);
    } catch (error) {
      throw error;
    }
  }
}

module.exports = Command;