const axios = require('axios');

const API_BASE_URL = 'http://localhost:8000/api';

// 管理员登录获取token
async function login() {
  try {
    console.log('登录获取token...');
    const response = await axios.post(`${API_BASE_URL}/auth/login`, {
      username: 'admin',
      password: 'admin123'
    });
    return response.data.token;
  } catch (error) {
    console.error('登录失败:', error.message);
    return null;
  }
}

// 测试设备状态API
async function testDevicesStatus(token) {
  try {
    console.log('\n测试 /api/devices/status API...');
    const response = await axios.get(`${API_BASE_URL}/devices/status`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    console.log('API返回的设备状态:');
    const devices220865 = response.data.find(d => d.device_id === 220865);
    const devices250264 = response.data.find(d => d.device_id === 250264);

    console.log('设备 220865:', devices220865);
    console.log('设备 250264:', devices250264);

    return response.data;
  } catch (error) {
    console.error('API调用失败:', error.message);
    if (error.response) {
      console.error('错误响应:', error.response.data);
    }
    return null;
  }
}

// 测试完整设备列表API
async function testDevices(token) {
  try {
    console.log('\n测试 /api/devices API...');
    const response = await axios.get(`${API_BASE_URL}/devices`, {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    console.log('API返回的设备列表 (前5个):');
    response.data.slice(0, 5).forEach(device => {
      console.log(`  ID: ${device.device_id}, 名称: ${device.device_name}, 状态: ${device.status}`);
    });

    const devices220865 = response.data.find(d => d.device_id === 220865);
    const devices250264 = response.data.find(d => d.device_id === 250264);

    console.log('\n目标设备状态:');
    console.log('设备 220865:', devices220865 ? { id: devices220865.device_id, status: devices220865.status, last_heartbeat: devices220865.last_heartbeat } : '未找到');
    console.log('设备 250264:', devices250264 ? { id: devices250264.device_id, status: devices250264.status, last_heartbeat: devices250264.last_heartbeat } : '未找到');

    return response.data;
  } catch (error) {
    console.error('API调用失败:', error.message);
    return null;
  }
}

// 主函数
async function main() {
  const token = await login();
  if (!token) {
    console.error('无法获取token，退出');
    return;
  }

  console.log('Token获取成功');

  // 测试状态API
  await testDevicesStatus(token);

  // 测试完整设备列表API
  await testDevices(token);
}

main().catch(console.error);
