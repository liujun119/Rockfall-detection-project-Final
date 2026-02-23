const db = require('./database');

class Detection {
  // 创建检测事件
  static async create(detectionData) {
    try {
      const result = await db.run(`
        INSERT INTO detections (
          device_id, event_time, severity, status, description, image_path
        ) VALUES (?, ?, ?, ?, ?, ?)
      `, [
        detectionData.device_id,
        detectionData.event_time || new Date().toISOString(),
        detectionData.severity,
        detectionData.status || 'active',
        detectionData.description,
        detectionData.image_path
      ]);
      return { event_id: result.lastInsertRowid };
    } catch (error) {
      throw error;
    }
  }

  // 获取所有检测事件
  static async getAll() {
    try {
      return await db.all('SELECT * FROM detections');
    } catch (error) {
      throw error;
    }
  }

  // 根据ID获取检测事件
  static async getById(id) {
    try {
      return await db.get('SELECT * FROM detections WHERE event_id = ?', [id]);
    } catch (error) {
      throw error;
    }
  }

  // 根据设备ID获取检测事件
  static async getByDeviceId(deviceId) {
    try {
      return await db.all('SELECT * FROM detections WHERE device_id = ? ORDER BY event_time DESC', [deviceId]);
    } catch (error) {
      throw error;
    }
  }

  // 更新检测事件状态
  static async updateStatus(id, status) {
    try {
      const result = await db.run('UPDATE detections SET status = ? WHERE event_id = ?', [status, id]);
      return { changes: result.changes };
    } catch (error) {
      throw error;
    }
  }

  // 根据状态过滤检测事件
  static async getByStatus(status) {
    try {
      return await db.all('SELECT * FROM detections WHERE status = ? ORDER BY event_time DESC', [status]);
    } catch (error) {
      throw error;
    }
  }
}

module.exports = Detection;