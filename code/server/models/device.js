const db = require('./database');

class Device {
  // 创建设备
  static async create(deviceData) {
    try {
      const result = await db.run(`
        INSERT INTO devices (
          device_name, device_ip, railway_location, railway_direction, 
          distance_from_reference, left_boundary_distance, left_boundary_angle, 
          right_boundary_distance, right_boundary_angle, hardware_version, firmware_version
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        deviceData.device_name,
        deviceData.device_ip,
        deviceData.railway_location || '成渝铁路',
        deviceData.railway_direction || '下行线',
        deviceData.distance_from_reference || 0.0,
        deviceData.left_boundary_distance || 5.0,
        deviceData.left_boundary_angle || 15.0,
        deviceData.right_boundary_distance || 5.0,
        deviceData.right_boundary_angle || -15.0,
        deviceData.hardware_version,
        deviceData.firmware_version
      ]);
      return { device_id: result.lastInsertRowid };
    } catch (error) {
      throw error;
    }
  }

  // 获取所有设备
  static async getAll() {
    try {
      return await db.all('SELECT * FROM devices');
    } catch (error) {
      throw error;
    }
  }

  // 根据ID获取设备
  static async getById(id) {
    try {
      return await db.get('SELECT * FROM devices WHERE device_id = ?', [id]);
    } catch (error) {
      throw error;
    }
  }

  // 更新设备
  static async update(id, deviceData) {
    try {
      const result = await db.run(`
        UPDATE devices SET
          device_name = ?,
          railway_location = ?,
          railway_direction = ?,
          distance_from_reference = ?,
          left_boundary_distance = ?,
          left_boundary_angle = ?,
          right_boundary_distance = ?,
          right_boundary_angle = ?
        WHERE device_id = ?
      `, [
        deviceData.device_name,
        deviceData.railway_location || '成渝铁路',
        deviceData.railway_direction || '下行线',
        deviceData.distance_from_reference || 0.0,
        deviceData.left_boundary_distance || 5.0,
        deviceData.left_boundary_angle || 15.0,
        deviceData.right_boundary_distance || 5.0,
        deviceData.right_boundary_angle || -15.0,
        id
      ]);
      return { changes: result.changes };
    } catch (error) {
      throw error;
    }
  }

  // 更新设备状态
  static async updateStatus(id, status) {
    try {
      const result = await db.run(
        'UPDATE devices SET status = ?, last_heartbeat = CURRENT_TIMESTAMP WHERE device_id = ?',
        [status, id]
      );
      return { changes: result.changes };
    } catch (error) {
      throw error;
    }
  }

  // 删除设备
  static async delete(id) {
    try {
      const result = await db.run('DELETE FROM devices WHERE device_id = ?', [id]);
      return { changes: result.changes };
    } catch (error) {
      throw error;
    }
  }

  // 获取设备位置字符串
  static getLocationString(device) {
    return `位于${device.railway_location}，${device.railway_direction}，${device.distance_from_reference}米处`;
  }
}

module.exports = Device;