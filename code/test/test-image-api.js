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
      device_name: '测试设备' + Date.now(),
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

// 发送检测结果，获取event_id
async function createDetection() {
  try {
    console.log('开始发送检测结果...');
    console.log('Device ID:', deviceId);
    console.log('Device Token:', deviceToken);
    
    const detectionResponse = await axios.post(`${API_BASE_URL}/mcu/detections`, {
      device_id: deviceId,
      severity: 2,
      description: '测试检测事件',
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
    
    console.log('发送检测结果响应状态码:', detectionResponse.status);
    console.log('发送检测结果响应数据:', detectionResponse.data);
    
    if (detectionResponse.status === 200) {
      eventId = detectionResponse.data;
      console.log('发送检测结果成功，获取到event_id:', eventId);
      return true;
    } else {
      console.error('发送检测结果失败，状态码:', detectionResponse.status);
      console.error('响应数据:', detectionResponse.data);
      return false;
    }
  } catch (error) {
    console.error('发送检测结果过程中出现错误:', error.message);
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
    return false;
  }
}

// 测试访问上传的图片
async function testImageAccess() {
  try {
    const imageUrl = `http://localhost:8000/uploads/${imageId}`;
    console.log('测试访问图片:', imageUrl);
    
    const imageResponse = await axios.get(imageUrl, {
      responseType: 'arraybuffer'
    });
    
    if (imageResponse.status === 200) {
      console.log('访问图片成功，图片大小:', imageResponse.data.length, 'bytes');
      return true;
    } else {
      console.error('访问图片失败，状态码:', imageResponse.status);
      return false;
    }
  } catch (error) {
    console.error('访问图片过程中出现错误:', error.message);
    return false;
  }
}

// 测试更新检测事件的image_path
async function updateDetectionImagePath(userToken) {
  try {
    // 先获取检测事件详情
    const detectionResponse = await axios.get(`${API_BASE_URL}/detections/${eventId}`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    
    if (detectionResponse.data) {
      console.log('获取检测事件详情成功');
      console.log('检测事件详情:', detectionResponse.data);
      return true;
    } else {
      console.error('获取检测事件详情失败');
      return false;
    }
  } catch (error) {
    console.error('获取检测事件详情过程中出现错误:', error.message);
    return false;
  }
}

// 清理测试资源
async function cleanup(userToken) {
  try {
    // 删除测试设备
    await axios.delete(`http://localhost:8000/api/devices/${deviceId}`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('清理测试设备成功');
    
    // 删除测试图片文件
    const testImagePath = './test-image.jpg';
    if (fs.existsSync(testImagePath)) {
      fs.unlinkSync(testImagePath);
      console.log('清理测试图片文件成功');
    }
    
    return true;
  } catch (error) {
    console.error('清理测试资源过程中出现错误:', error.message);
    return false;
  }
}

// 测试图片相关API
async function testImageAPI() {
  console.log('开始测试图片相关API...');
  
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
  
  // 发送检测结果，获取event_id
  const detectionSuccess = await createDetection();
  if (!detectionSuccess) {
    return;
  }
  
  // 上传测试图片
  const uploadSuccess = await uploadImage();
  if (!uploadSuccess) {
    return;
  }
  
  // 测试访问上传的图片
  const accessSuccess = await testImageAccess();
  if (!accessSuccess) {
    return;
  }
  
  // 测试更新检测事件的image_path
  const updateSuccess = await updateDetectionImagePath(userToken);
  if (!updateSuccess) {
    return;
  }
  
  // 清理测试资源
  await cleanup(userToken);
  
  console.log('\n图片相关API测试完成！');
}

// 运行测试
testImageAPI();
