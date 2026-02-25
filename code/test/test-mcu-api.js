const axios = require('axios');

const API_BASE_URL = 'http://localhost:8000/api/mcu';
let deviceToken = '';
let deviceId = 0;
let devicePincode = '';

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

// 测试MCU相关API
async function testMcuAPI() {
  console.log('开始测试MCU相关API...');
  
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
  
  try {
    // 1. 测试MCU设备连接
    console.log('\n1. 测试MCU设备连接...');
    const connectResponse = await axios.post(`${API_BASE_URL}/devices/connect`, {
      device_id: deviceId,
      device_pincode: devicePincode
    }, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
    console.log('MCU设备连接响应:', connectResponse.data);
    
    if (connectResponse.data) {
      // 解析响应，获取device token
      const responseParts = connectResponse.data.split('|');
      deviceToken = responseParts[0];
      console.log('设备连接成功，获取到device token:', deviceToken);
    } else {
      console.error('设备连接失败');
      return;
    }
    
    // 2. 测试更新设备心跳
    console.log('\n2. 测试更新设备心跳...');
    const heartbeatResponse = await axios.post(`${API_BASE_URL}/devices/${deviceId}/heartbeat`, {
      status: 'online'
    }, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
    console.log('更新设备心跳响应:', heartbeatResponse.data);
    
    // 3. 测试获取设备的待执行命令
    console.log('\n3. 测试获取设备的待执行命令...');
    const commandsResponse = await axios.get(`${API_BASE_URL}/devices/${deviceId}/commands`, {
      headers: {
        Authorization: `Bearer ${deviceToken}`
      }
    });
    console.log('获取设备的待执行命令响应:', commandsResponse.data);
    
    // 4. 测试发送检测结果
    console.log('\n4. 测试发送检测结果...');
    const detectionResponse = await axios.post(`${API_BASE_URL}/detections`, {
      device_id: deviceId,
      severity: 2,
      description: 'MCU测试检测事件',
      image_ids: ''
    }, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
    console.log('发送检测结果响应:', detectionResponse.data);
    
    // 5. 测试标记命令为已执行（如果有命令的话）
    console.log('\n5. 测试标记命令为已执行...');
    // 这里需要先创建一个命令，然后再标记为已执行
    // 先使用user token创建一个命令
    const createCommandResponse = await axios.post('http://localhost:8000/api/commands', {
      device_id: deviceId,
      command_type: 'restart',
      command_data: 'MCU测试命令'
    }, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('创建命令响应:', createCommandResponse.data);
    
    if (createCommandResponse.data.success) {
      const commandId = createCommandResponse.data.command_id;
      console.log('创建命令成功，获取到command_id:', commandId);
      
      // 再次获取设备的待执行命令
      const commandsResponse2 = await axios.get(`${API_BASE_URL}/devices/${deviceId}/commands`, {
        headers: {
          Authorization: `Bearer ${deviceToken}`
        }
      });
      console.log('再次获取设备的待执行命令响应:', commandsResponse2.data);
      
      // 标记命令为已执行
      const executeCommandResponse = await axios.post(`${API_BASE_URL}/commands/${commandId}/execute`, {
        status: 'executed'
      }, {
        headers: {
          Authorization: `Bearer ${deviceToken}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      });
      console.log('标记命令为已执行响应:', executeCommandResponse.data);
    }
    
    // 清理测试设备
    console.log('\n6. 清理测试设备...');
    await axios.delete(`http://localhost:8000/api/devices/${deviceId}`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('清理测试设备成功');
    
    console.log('\nMCU相关API测试完成！');
  } catch (error) {
    console.error('测试过程中出现错误:', error.message);
    if (error.response) {
      console.error('错误响应:', error.response.data);
    }
    
    // 清理测试设备
    if (deviceId && userToken) {
      try {
        await axios.delete(`http://localhost:8000/api/devices/${deviceId}`, {
          headers: {
            Authorization: `Bearer ${userToken}`
          }
        });
        console.log('清理测试设备成功');
      } catch (error) {
        console.error('清理测试设备失败:', error.message);
      }
    }
  }
}

// 运行测试
testMcuAPI();
