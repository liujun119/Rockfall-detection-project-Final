const axios = require('axios');

const API_BASE_URL = 'http://localhost:8000/api';
let userToken = '';
let deviceId = 0;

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

// 测试设备管理相关API
async function testDevicesAPI() {
  console.log('开始测试设备管理相关API...');
  
  // 先登录获取token
  const loginSuccess = await login();
  if (!loginSuccess) {
    return;
  }
  
  try {
    // 1. 测试注册新设备
    console.log('\n1. 测试注册新设备...');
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
    console.log('注册新设备响应:', registerResponse.data);
    
    if (registerResponse.data.success) {
      deviceId = registerResponse.data.device_id;
      console.log('注册设备成功，获取到device_id:', deviceId);
    } else {
      console.error('注册设备失败:', registerResponse.data.message);
      return;
    }
    
    // 2. 测试获取所有设备
    console.log('\n2. 测试获取所有设备...');
    const devicesResponse = await axios.get(`${API_BASE_URL}/devices`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('获取所有设备响应:', devicesResponse.data);
    
    // 3. 测试获取特定设备的详细信息
    console.log('\n3. 测试获取特定设备的详细信息...');
    const deviceDetailResponse = await axios.get(`${API_BASE_URL}/devices/${deviceId}`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('获取特定设备的详细信息响应:', deviceDetailResponse.data);
    
    // 4. 测试更新设备信息
    console.log('\n4. 测试更新设备信息...');
    const updateDeviceResponse = await axios.put(`${API_BASE_URL}/devices/${deviceId}`, {
      device_name: '更新后的测试设备' + Date.now(),
      railway_location: '成渝铁路',
      railway_direction: '上行线',
      distance_from_reference: 1500
    }, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('更新设备信息响应:', updateDeviceResponse.data);
    
    // 5. 测试更新设备心跳
    console.log('\n5. 测试更新设备心跳...');
    const heartbeatResponse = await axios.post(`${API_BASE_URL}/devices/${deviceId}/heartbeat`, {
      status: 'online'
    }, {
      headers: {
        Authorization: `Bearer ${userToken}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
    console.log('更新设备心跳响应:', heartbeatResponse.data);
    
    // 6. 测试移除设备
    console.log('\n6. 测试移除设备...');
    const deleteDeviceResponse = await axios.delete(`${API_BASE_URL}/devices/${deviceId}`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('移除设备响应:', deleteDeviceResponse.data);
    
    console.log('\n设备管理相关API测试完成！');
  } catch (error) {
    console.error('测试过程中出现错误:', error.message);
    if (error.response) {
      console.error('错误响应:', error.response.data);
    }
  }
}

// 运行测试
testDevicesAPI();
