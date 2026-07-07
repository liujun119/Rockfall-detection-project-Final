const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data');

const API_BASE_URL = 'http://localhost:8000/api';
let deviceToken = '';
let deviceId = 0;
let devicePincode = '';
let eventId = 0;
let imageId = '';

// 测试用户登录，获取token
async function login() {
  try {
    const loginResponse = await axios.post('http://localhost:8000/api/auth/login', {
      username: 'admin',
      password: 'admin123'
    });
    
    if (loginResponse.data.success) {
      const userToken = loginResponse.data.token;
      console.log('登录成功，获取到user token');
      return userToken;
    } else {
      console.error('登录失败:', loginResponse.data.message);
      return null;
    }
  } catch (error) {
    console.error('登录过程中出现错误:', error.message);
    return null;
  }
}

// 注册一个测试设备
async function registerTestDevice(userToken) {
  try {
    const registerResponse = await axios.post('http://localhost:8000/api/devices/register', {
      device_name: 'MCU测试设备' + Date.now(),
      railway_location: '成渝铁路',
      railway_direction: '下行线',
      distance_from_reference: 1000,
      left_boundary_distance: 5.0,
      left_boundary_angle: 15.0,
      right_boundary_distance: 5.0,
      right_boundary_angle: -15.0
    }, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    
    if (registerResponse.data.success) {
      deviceId = registerResponse.data.device_id;
      devicePincode = registerResponse.data.device_pincode;
      console.log('注册测试设备成功，获取到device_id:', deviceId, 'device_pincode:', devicePincode);
      return true;
    } else {
      console.error('注册测试设备失败:', registerResponse.data.message);
      return false;
    }
  } catch (error) {
    console.error('注册测试设备过程中出现错误:', error.message);
    return false;
  }
}

// MCU设备连接，获取device token
async function connectDevice() {
  try {
    console.log('开始连接服务器...');
    console.log('Device ID:', deviceId);
    console.log('Device Pincode:', devicePincode);
    
    const connectResponse = await axios.post(`${API_BASE_URL}/mcu/devices/connect`, {
      device_id: deviceId,
      device_pincode: devicePincode
    }, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
    
    if (connectResponse.data) {
      const responseParts = connectResponse.data.split('|');
      deviceToken = responseParts[0];
      console.log('设备连接成功，获取到device token');
      console.log('设备配置信息:', {
        railway_location: responseParts[1],
        railway_direction: responseParts[2],
        distance_from_reference: responseParts[3],
        left_boundary_distance: responseParts[4],
        left_boundary_angle: responseParts[5],
        right_boundary_distance: responseParts[6]
      });
      return true;
    } else {
      console.error('设备连接失败');
      return false;
    }
  } catch (error) {
    console.error('设备连接过程中出现错误:', error.message);
    return false;
  }
}

// 发送检测结果（报警），获取event_id
async function sendAlarm() {
  try {
    console.log('开始发送报警...');
    console.log('Device ID:', deviceId);
    console.log('Device Token:', deviceToken);
    
    const detectionResponse = await axios.post(`${API_BASE_URL}/mcu/detections`, {
      device_id: deviceId,
      severity: 3, // 高严重程度
      description: '检测到落石，请注意安全！',
      image_ids: ''
    }, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      validateStatus: function (status) {
        return status < 500; // 只拒绝500及以上的状态码
      }
    });
    
    console.log('发送报警响应状态码:', detectionResponse.status);
    console.log('发送报警响应数据:', detectionResponse.data);
    
    if (detectionResponse.status === 200) {
      eventId = detectionResponse.data;
      console.log('发送报警成功，获取到event_id:', eventId);
      return true;
    } else {
      console.error('发送报警失败，状态码:', detectionResponse.status);
      console.error('响应数据:', detectionResponse.data);
      return false;
    }
  } catch (error) {
    console.error('发送报警过程中出现错误:', error.message);
    if (error.response) {
      console.error('错误响应状态码:', error.response.status);
      console.error('错误响应数据:', error.response.data);
    }
    return false;
  }
}

// 上传测试图片
async function uploadImage() {
  try {
    console.log('开始上传图片...');
    console.log('Device ID:', deviceId);
    console.log('Event ID:', eventId);
    console.log('Device Token:', deviceToken);
    
    // 创建FormData对象
    const formData = new FormData();
    formData.append('device_id', deviceId.toString());
    formData.append('event_id', eventId.toString());
    
    // 读取测试图片文件
    // 注意：请确保当前目录下有一个test-image.jpg文件
    const testImagePath = './test-image.jpg';
    if (!fs.existsSync(testImagePath)) {
      // 如果没有测试图片，创建一个最小但有效的JPEG图片
      const minJpeg = Buffer.from([
        0xFF, 0xD8, // SOI - Start of Image
        0xFF, 0xE0, // APP0
        0x00, 0x10, // Length
        0x4A, 0x46, 0x49, 0x46, 0x00, // "JFIF\0"
        0x01, 0x01, // Version
        0x01, // Density units
        0x00, 0x48, 0x00, 0x48, // Width/Height (72x72)
        0x00, 0x00, // X/Y density
        0xFF, 0xDB, // DQT - Define Quantization Table
        0x00, 0x43, // Length
        0x00, // Precision
        // Quantization table for Y channel
        0x03, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01,
        0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01,
        0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01,
        0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01,
        0xFF, 0xC0, // SOF0 - Start of Frame
        0x00, 0x11, // Length
        0x08, // Precision
        0x00, 0x48, 0x00, 0x48, // Width/Height (72x72)
        0x01, // Number of components
        0x01, 0x00, 0x11, 0x00, // Y component
        0xFF, 0xC4, // DHT - Define Huffman Table
        0x00, 0x1F, // Length
        0x00, // Table class and ID
        // Huffman table data
        0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07,
        0x08, 0x09, 0x0A, 0x0B, 0x00, 0x00, 0x00, 0x00,
        0x00, 0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05,
        0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61,
        0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xA1,
        0x08, 0x23, 0x42, 0xB1, 0xC1, 0x15, 0x52, 0xD1,
        0x09, 0x33, 0x62, 0xE1, 0x72, 0xF1, 0x82, 0x0A,
        0x43, 0x92, 0xA2, 0xB2, 0xC2, 0x16, 0x17, 0x18,
        0x19, 0x1A, 0x24, 0x25, 0x26, 0x27, 0x28, 0x29,
        0x2A, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3A,
        0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4A, 0x53,
        0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5A, 0x63,
        0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6A, 0x73,
        0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7A, 0x83,
        0x84, 0x85, 0x86, 0x87, 0x88, 0x89, 0x8A, 0x93,
        0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9A, 0xA3,
        0xA4, 0xA5, 0xA6, 0xA7, 0xA8, 0xA9, 0xAA, 0xB3,
        0xB4, 0xB5, 0xB6, 0xB7, 0xB8, 0xB9, 0xBA, 0xC3,
        0xC4, 0xC5, 0xC6, 0xC7, 0xC8, 0xC9, 0xCA, 0xD2,
        0xD3, 0xD4, 0xD5, 0xD6, 0xD7, 0xD8, 0xD9, 0xDA,
        0xE2, 0xE3, 0xE4, 0xE5, 0xE6, 0xE7, 0xE8, 0xE9,
        0xEA, 0xF2, 0xF3, 0xF4, 0xF5, 0xF6, 0xF7, 0xF8,
        0xF9, 0xFA, 0x00, 0x00, // End of Huffman table
        0xFF, 0xDA, // SOS - Start of Scan
        0x00, 0x0C, // Length
        0x01, // Number of components
        0x01, 0x00, // Component 1
        0x00, 0x00, // Spectral selection
        0x00, 0x3F, // Successive approximation
        0x00, 0x00, // Restart interval
        0xFF, 0xD9 // EOI - End of Image
      ]);
      fs.writeFileSync(testImagePath, minJpeg);
    }
    
    formData.append('image', fs.createReadStream(testImagePath));
    
    // 上传图片
    const uploadResponse = await axios.post(`${API_BASE_URL}/mcu/uploads/image`, formData, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        ...formData.getHeaders()
      }
    });
    
    if (uploadResponse.data) {
      const responseParts = uploadResponse.data.split('|');
      imageId = responseParts[0];
      const imagePath = responseParts[1];
      console.log('上传图片成功，获取到image_id:', imageId);
      console.log('图片存储路径:', imagePath);
      return true;
    } else {
      console.error('上传图片失败');
      return false;
    }
  } catch (error) {
    console.error('上传图片过程中出现错误:', error.message);
    if (error.response) {
      console.error('错误响应状态码:', error.response.status);
      console.error('错误响应数据:', error.response.data);
    }
    return false;
  }
}

// 更新检测事件的image_path
async function updateDetectionImagePath() {
  try {
    console.log('开始更新检测事件的image_path...');
    console.log('Event ID:', eventId);
    console.log('Image ID:', imageId);
    
    // 调用服务器端的API来更新检测事件的image_path
    const updateResponse = await axios.put(`${API_BASE_URL}/detections/${eventId}/image`, {
      image_path: imageId
    }, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        'Content-Type': 'application/json'
      },
      validateStatus: function (status) {
        return status < 500; // 只拒绝500及以上的状态码
      }
    });
    
    console.log('更新检测事件的image_path响应状态码:', updateResponse.status);
    console.log('更新检测事件的image_path响应数据:', updateResponse.data);
    
    if (updateResponse.status === 200) {
      console.log('更新检测事件的image_path成功');
      return true;
    } else {
      console.error('更新检测事件的image_path失败，状态码:', updateResponse.status);
      console.error('响应数据:', updateResponse.data);
      return false;
    }
  } catch (error) {
    console.error('更新检测事件的image_path过程中出现错误:', error.message);
    if (error.response) {
      console.error('错误响应状态码:', error.response.status);
      console.error('错误响应数据:', error.response.data);
    }
    return false;
  }
}

// 发送心跳
async function sendHeartbeat() {
  try {
    console.log('开始发送心跳...');
    console.log('Device ID:', deviceId);
    console.log('Device Token:', deviceToken);
    
    const heartbeatResponse = await axios.post(`${API_BASE_URL}/mcu/devices/${deviceId}/heartbeat`, {
      status: 'online'
    }, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
    
    console.log('发送心跳响应:', heartbeatResponse.data);
    console.log('发送心跳成功');
    return true;
  } catch (error) {
    console.error('发送心跳过程中出现错误:', error.message);
    if (error.response) {
      console.error('错误响应状态码:', error.response.status);
      console.error('错误响应数据:', error.response.data);
    }
    return false;
  }
}

// 获取命令（长轮询）
async function getCommands() {
  try {
    console.log('开始获取命令（长轮询）...');
    console.log('Device ID:', deviceId);
    console.log('Device Token:', deviceToken);
    
    // 设置超时时间为35秒，比服务器端的30秒超时多5秒
    const commandResponse = await axios.get(`${API_BASE_URL}/mcu/devices/${deviceId}/commands`, {
      headers: {
        Authorization: `Bearer ${deviceToken}`
      },
      timeout: 35000
    });
    
    console.log('获取命令响应:', commandResponse.data);
    console.log('获取命令成功');
    return true;
  } catch (error) {
    console.error('获取命令过程中出现错误:', error.message);
    if (error.response) {
      console.error('错误响应状态码:', error.response.status);
      console.error('错误响应数据:', error.response.data);
    }
    return false;
  }
}

// 模拟MCU设备的行为
async function simulateMCU() {
  console.log('开始模拟MCU设备...');
  
  // 先登录获取user token
  const userToken = await login();
  if (!userToken) {
    return;
  }
  
  // 注册一个测试设备
  const registerSuccess = await registerTestDevice(userToken);
  if (!registerSuccess) {
    return;
  }
  
  // MCU设备连接，获取device token
  const connectSuccess = await connectDevice();
  if (!connectSuccess) {
    return;
  }
  
  // 发送心跳
  await sendHeartbeat();
  
  // 发送检测结果（报警）
  const alarmSuccess = await sendAlarm();
  if (!alarmSuccess) {
    return;
  }
  
  // 上传测试图片
  const uploadSuccess = await uploadImage();
  if (!uploadSuccess) {
    return;
  }
  
  // 更新检测事件的image_path
  await updateDetectionImagePath();
  
  // 持续获取命令（长轮询）
  console.log('开始持续获取命令...');
  while (true) {
    await getCommands();
    // 等待1秒后再次获取命令
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  
  console.log('\nMCU设备模拟完成！');
  console.log('以下是模拟结果：');
  console.log('- 设备ID:', deviceId);
  console.log('- 设备PIN码:', devicePincode);
  console.log('- 设备Token:', deviceToken);
  console.log('- 报警事件ID:', eventId);
  console.log('- 上传图片ID:', imageId);
  console.log('\n现在你可以在客户端查看这个报警事件和图片了！');
}

// 运行模拟
simulateMCU();
