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
      // 如果没有测试图片，创建一个简单的文本文件作为测试
      fs.writeFileSync(testImagePath, 'This is a test image file');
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
