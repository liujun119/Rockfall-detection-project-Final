const db = require('./database');

class Device {
  // 创建设备
  static async create(deviceData) {
    try {
      console.log('Creating device with data:', deviceData);
      
      // 检查设备名称是否已存在
      const existingDeviceByName = await db.get(`SELECT * FROM devices WHERE device_name = '${deviceData.device_name}'`);
      if (existingDeviceByName) {
        throw new Error('设备名称已存在');
      }
      
      // 生成一个唯一的设备ID
      let deviceId;
      let isUnique = false;
      
      while (!isUnique) {
        deviceId = Math.floor(Math.random() * 1000000);
        const existingDeviceById = await db.get(`SELECT * FROM devices WHERE device_id = ${deviceId}`);
        if (!existingDeviceById) {
          isUnique = true;
        }
      }
      
      console.log('Generated unique device ID:', deviceId);
      
      // 生成device_pincode（根据设备名和device_id加密生成）
      const crypto = require('crypto');
      let devicePincode;
      try {
        devicePincode = crypto.createHash('sha256')
          .update(`${deviceData.device_name}${deviceId}`)
          .digest('hex')
          .substring(0, 8); // 取前8位作为pincode
      } catch (error) {
        console.error('生成device_pincode失败:', error);
        // 如果生成device_pincode失败，使用默认值
        devicePincode = '00000000';
      }
      
      // 直接执行INSERT语句，包含设备ID和device_pincode
      const insertSql = `
        INSERT INTO devices (
          device_id, device_name, device_ip, railway_location, railway_direction, 
          distance_from_reference, left_boundary_distance, left_boundary_angle, 
          right_boundary_distance, right_boundary_angle, hardware_version, firmware_version, device_pincode
        ) VALUES (
          ${deviceId},
          '${deviceData.device_name}',
          ${deviceData.device_ip ? `'${deviceData.device_ip}'` : 'NULL'},
          '${deviceData.railway_location || '成渝铁路'}',
          ${deviceData.railway_direction ? `'${deviceData.railway_direction}'` : `'下行线'`},
          ${deviceData.distance_from_reference || 0.0},
          ${deviceData.left_boundary_distance || 5.0},
          ${deviceData.left_boundary_angle || 15.0},
          ${deviceData.right_boundary_distance || 5.0},
          ${deviceData.right_boundary_angle || -15.0},
          ${deviceData.hardware_version ? `'${deviceData.hardware_version}'` : 'NULL'},
          ${deviceData.firmware_version ? `'${deviceData.firmware_version}'` : 'NULL'},
          '${devicePincode}'
        )
      `;
      
      console.log('Executing SQL:', insertSql);
      await db.run(insertSql);
      console.log('Device created successfully with ID:', deviceId);
      
      return { device_id: deviceId, device_pincode: devicePincode };
    } catch (error) {
      console.error('Error creating device:', error);
      throw error;
    }
  }
  
  // 更新设备
  static async update(id, deviceData) {
    try {
      console.log('Updating device with ID:', id, 'data:', deviceData);
      
      // 检查设备名称是否已存在（排除当前设备）
      const existingDeviceByName = await db.get(`SELECT * FROM devices WHERE device_name = '${deviceData.device_name}' AND device_id != ${id}`);
      if (existingDeviceByName) {
        throw new Error('设备名称已存在');
      }
      
      // 直接执行UPDATE语句
      const updateSql = `
        UPDATE devices SET
          device_name = '${deviceData.device_name}',
          device_ip = ${deviceData.device_ip ? `'${deviceData.device_ip}'` : 'NULL'},
          railway_location = '${deviceData.railway_location || '成渝铁路'}',
          railway_direction = ${deviceData.railway_direction ? `'${deviceData.railway_direction}'` : `'下行线'`},
          distance_from_reference = ${deviceData.distance_from_reference || 0.0},
          left_boundary_distance = ${deviceData.left_boundary_distance || 5.0},
          left_boundary_angle = ${deviceData.left_boundary_angle || 15.0},
          right_boundary_distance = ${deviceData.right_boundary_distance || 5.0},
          right_boundary_angle = ${deviceData.right_boundary_angle || -15.0},
          hardware_version = ${deviceData.hardware_version ? `'${deviceData.hardware_version}'` : 'NULL'},
          firmware_version = ${deviceData.firmware_version ? `'${deviceData.firmware_version}'` : 'NULL'}
        WHERE device_id = ${id}
      `;
      
      console.log('Executing SQL:', updateSql);
      await db.run(updateSql);
      console.log('Device updated successfully with ID:', id);
      
      return { success: true };
    } catch (error) {
      console.error('Error updating device:', error);
      throw error;
    }
  }

  // 获取所有设备，并检查设备状态
  static async getAll() {
    try {
      console.log('Getting all devices...');
      const devices = await db.all('SELECT * FROM devices');
      console.log('Devices found:', devices.length);
      console.log('First device:', devices[0]);
      
      // 检查设备是否离线
      const offlineDevices = [];
      for (const device of devices) {
        if (device.last_heartbeat) {
          const lastHeartbeat = new Date(device.last_heartbeat);
          const now = new Date();
          const timeDiff = now - lastHeartbeat;
          const minutesDiff = timeDiff / (1000 * 60);
          
          // 如果设备超过100秒没有发送心跳，将其状态更新为离线
          if (minutesDiff > (100/60) && device.status === 'online') {
            offlineDevices.push(device.device_id);
            await db.run(`UPDATE devices SET status = 'offline' WHERE device_id = ${device.device_id}`);
            console.log(`Device ${device.device_id} marked as offline`);
          }
        } else if (device.status === 'online') {
          // 如果设备没有心跳记录，但状态是在线，将其状态更新为离线
          offlineDevices.push(device.device_id);
          await db.run(`UPDATE devices SET status = 'offline' WHERE device_id = ${device.device_id}`);
          console.log(`Device ${device.device_id} marked as offline (no heartbeat)`);
        }
      }
      
      // 如果有设备被标记为离线，重新获取设备列表
      if (offlineDevices.length > 0) {
        console.log('Regetting devices after marking offline');
        return await db.all('SELECT * FROM devices');
      }
      
      return devices;
    } catch (error) {
      console.error('Error getting all devices:', error);
      throw error;
    }
  }

  // 根据ID获取设备，并检查设备状态
  static async getById(id) {
    try {
      const device = await db.get(`SELECT * FROM devices WHERE device_id = ${id}`);
      
      // 检查设备是否离线
      if (device) {
        if (device.last_heartbeat) {
          const lastHeartbeat = new Date(device.last_heartbeat);
          const now = new Date();
          const timeDiff = now - lastHeartbeat;
          const minutesDiff = timeDiff / (1000 * 60);
          
          // 如果设备超过100秒没有发送心跳，将其状态更新为离线
          if (minutesDiff > (100/60) && device.status === 'online') {
            await db.run(`UPDATE devices SET status = 'offline' WHERE device_id = ${id}`);
            console.log(`Device ${id} marked as offline`);
            // 重新获取设备信息
            return await db.get(`SELECT * FROM devices WHERE device_id = ${id}`);
          }
        } else if (device.status === 'online') {
          // 如果设备没有心跳记录，但状态是在线，将其状态更新为离线
          await db.run(`UPDATE devices SET status = 'offline' WHERE device_id = ${id}`);
          console.log(`Device ${id} marked as offline (no heartbeat)`);
          // 重新获取设备信息
          return await db.get(`SELECT * FROM devices WHERE device_id = ${id}`);
        }
      }
      
      return device;
    } catch (error) {
      console.error('Error getting device by ID:', error);
      throw error;
    }
  }

  // 更新设备状态
  static async updateStatus(id, status) {
    try {
      const now = new Date().toISOString();
      await db.run(`UPDATE devices SET status = '${status}', last_heartbeat = '${now}' WHERE device_id = ${id}`);
      return { changes: 1 };
    } catch (error) {
      console.error('Error updating device status:', error);
      throw error;
    }
  }

  // 获取所有设备状态（仅返回状态相关字段）
  static async getAllStatus() {
    try {
      const devices = await db.all('SELECT device_id, status, last_heartbeat FROM devices');

      // 检查设备是否离线
      const result = [];
      for (const device of devices) {
        let status = device.status;

        if (device.last_heartbeat) {
          const lastHeartbeat = new Date(device.last_heartbeat);
          const now = new Date();
          const timeDiff = now - lastHeartbeat;
          const minutesDiff = timeDiff / (1000 * 60);

          // 如果设备超过100秒没有发送心跳，将其状态更新为离线
          if (minutesDiff > (100/60) && device.status === 'online') {
            await db.run(`UPDATE devices SET status = 'offline' WHERE device_id = ${device.device_id}`);
            status = 'offline';
          }
        } else if (device.status === 'online') {
          // 如果设备没有心跳记录，但状态是在线，将其状态更新为离线
          await db.run(`UPDATE devices SET status = 'offline' WHERE device_id = ${device.device_id}`);
          status = 'offline';
        }

        result.push({
          device_id: device.device_id,
          status: status,
          last_heartbeat: device.last_heartbeat
        });
      }

      return result;
    } catch (error) {
      console.error('Error getting all device status:', error);
      throw error;
    }
  }

  // 删除设备
  static async delete(id) {
    try {
      await db.run(`DELETE FROM devices WHERE device_id = ${id}`);
      return { changes: 1 };
    } catch (error) {
      console.error('Error deleting device:', error);
      throw error;
    }
  }
  
  // 更新设备PIN码
  static async updatePincode(deviceId, devicePincode) {
    try {
      await db.run(`UPDATE devices SET device_pincode = '${devicePincode}' WHERE device_id = ${deviceId}`);
      return { changes: 1 };
    } catch (error) {
      console.error('更新设备PIN码失败:', error);
      throw error;
    }
  }

  // 获取设备位置字符串
  static getLocationString(device) {
    if (!device) {
      return '未知位置';
    }
    return `位于${device.railway_location}，${device.railway_direction}，${device.distance_from_reference}米处`;
  }
}

module.exports = Device;