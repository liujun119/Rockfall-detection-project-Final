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
      
      // 延迟导入io以避免循环依赖
      const { io } = require('../app');
      
      // 获取设备信息
      const Device = require('./device');
      const device = await Device.getById(detectionData.device_id);
      
      // 构建检测事件数据
      const detection = {
        event_id: result.lastInsertRowid,
        device_id: detectionData.device_id,
        severity: detectionData.severity,
        description: detectionData.description,
        image_path: detectionData.image_path,
        event_time: detectionData.event_time || new Date().toISOString(),
        status: detectionData.status || 'active',
        device_name: device ? device.device_name : '未知设备',
        location: device ? Device.getLocationString(device) : '未知位置'
      };
      
      // 发送WebSocket事件
      io.emit('detection_created', detection);
      console.log('WebSocket event emitted: detection_created', detection);
      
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
      const result = await db.all('SELECT * FROM detections ORDER BY event_time DESC');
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