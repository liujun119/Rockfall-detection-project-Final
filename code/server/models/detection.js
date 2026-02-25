const db = require('./database');

console.log('detection.js loaded');
console.log('Database:', db);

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
      console.log('Create detection result:', result);
      console.log('Last insert row ID:', result.lastInsertRowid);
      return { event_id: result.lastInsertRowid };
    } catch (error) {
      console.error('Error creating detection:', error);
      throw error;
    }
  }

  // 获取所有检测事件
  static async getAll() {
    try {
      console.log('Getting all detections');
      const result = await db.all('SELECT * FROM detections');
      console.log('Get all detections result:', result);
      return result;
    } catch (error) {
      console.error('Error getting all detections:', error);
      throw error;
    }
  }

  // 根据ID获取检测事件
  static async getById(id) {
    try {
      console.log('Getting detection by ID:', id);
      const result = await db.get('SELECT * FROM detections WHERE event_id = ?', [id]);
      console.log('Get detection by ID result:', result);
      return result;
    } catch (error) {
      console.error('Error getting detection by ID:', error);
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

  // 更新检测事件图片路径
  static async updateImagePath(id, imagePath) {
    try {
      const result = await db.run('UPDATE detections SET image_path = ? WHERE event_id = ?', [imagePath, id]);
      return { changes: result.changes };
    } catch (error) {
      throw error;
    }
  }
}

module.exports = Detection;