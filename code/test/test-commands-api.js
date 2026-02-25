const axios = require('axios');

const API_BASE_URL = 'http://localhost:8000/api';
let userToken = '';
let deviceId = 0;
let commandId = 0;

// 测试用户登录，获取token
async function login() {
  try {
    const loginResponse = await axios.post(`${API_BASE_URL}/auth/login`, {
      username: 'admin',
      password: 'admin123'
    });
    
    if (loginResponse.data.success) {
      userToken = loginResponse.data.token;
      console.log('登录成功，获取到token');
      return true;
    } else {
      console.error('登录失败:', loginResponse.data.message);
      return false;
    }
  } catch (error) {
    console.error('登录过程中出现错误:', error.message);
    return false;
  }
}

// 先注册一个测试设备，获取deviceId
async function registerTestDevice() {
  try {
    const registerResponse = await axios.post(`${API_BASE_URL}/devices/register`, {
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
      console.log('注册测试设备成功，获取到device_id:', deviceId);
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

// 测试命令相关API
async function testCommandsAPI() {
  console.log('开始测试命令相关API...');
  
  // 先登录获取token
  const loginSuccess = await login();
  if (!loginSuccess) {
    return;
  }
  
  // 注册一个测试设备
  const registerSuccess = await registerTestDevice();
  if (!registerSuccess) {
    return;
  }
  
  try {
    // 1. 测试向设备发送命令
    console.log('\n1. 测试向设备发送命令...');
    const createCommandResponse = await axios.post(`${API_BASE_URL}/commands`, {
      device_id: deviceId,
      command_type: 'restart',
      command_data: '测试命令数据'
    }, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('向设备发送命令响应:', createCommandResponse.data);
    
    if (createCommandResponse.data.success) {
      commandId = createCommandResponse.data.command_id;
      console.log('创建命令成功，获取到command_id:', commandId);
    } else {
      console.error('创建命令失败:', createCommandResponse.data.message);
      return;
    }
    
    // 2. 测试获取命令状态
    console.log('\n2. 测试获取命令状态...');
    const getCommandResponse = await axios.get(`${API_BASE_URL}/commands/${commandId}`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('获取命令状态响应:', getCommandResponse.data);
    
    // 3. 测试将命令标记为已执行
    console.log('\n3. 测试将命令标记为已执行...');
    const executeCommandResponse = await axios.post(`${API_BASE_URL}/commands/${commandId}/execute`, {
      status: 'executed'
    }, {
      headers: {
        Authorization: `Bearer ${userToken}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
    console.log('将命令标记为已执行响应:', executeCommandResponse.data);
    
    // 4. 测试获取设备的命令
    console.log('\n4. 测试获取设备的命令...');
    const deviceCommandsResponse = await axios.get(`${API_BASE_URL}/commands/device/${deviceId}`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('获取设备的命令响应:', deviceCommandsResponse.data);
    
    // 清理测试设备
    console.log('\n5. 清理测试设备...');
    await axios.delete(`${API_BASE_URL}/devices/${deviceId}`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('清理测试设备成功');
    
    console.log('\n命令相关API测试完成！');
  } catch (error) {
    console.error('测试过程中出现错误:', error.message);
    if (error.response) {
      console.error('错误响应:', error.response.data);
    }
    
    // 清理测试设备
    if (deviceId) {
      try {
        await axios.delete(`${API_BASE_URL}/devices/${deviceId}`, {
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
testCommandsAPI();
