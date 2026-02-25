const axios = require('axios');

const API_BASE_URL = 'http://localhost:8000/api';
let userToken = '';
let userId = 0;

// 测试用户认证相关API
async function testAuthAPI() {
  console.log('开始测试用户认证相关API...');
  
  try {
    // 1. 测试用户登录
    console.log('\n1. 测试用户登录...');
    const loginResponse = await axios.post(`${API_BASE_URL}/auth/login`, {
      username: 'admin',
      password: 'admin123'
    });
    console.log('登录响应:', loginResponse.data);
    
    if (loginResponse.data.success) {
      userToken = loginResponse.data.token;
      userId = loginResponse.data.user_id;
      console.log('登录成功，获取到token:', userToken);
    } else {
      console.error('登录失败:', loginResponse.data.message);
      return;
    }
    
    // 2. 测试获取用户资料
    console.log('\n2. 测试获取用户资料...');
    const userProfileResponse = await axios.get(`${API_BASE_URL}/users/${userId}`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('获取用户资料响应:', userProfileResponse.data);
    
    // 3. 测试更新用户资料
    console.log('\n3. 测试更新用户资料...');
    const updateProfileResponse = await axios.put(`${API_BASE_URL}/users/${userId}`, {
      email: 'admin@example.com'
    }, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('更新用户资料响应:', updateProfileResponse.data);
    
    // 4. 测试更改密码
    console.log('\n4. 测试更改密码...');
    const changePasswordResponse = await axios.put(`${API_BASE_URL}/users/${userId}/password`, {
      new_password: 'password'
    }, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('更改密码响应:', changePasswordResponse.data);
    
    // 5. 测试获取所有用户（需要管理员权限）
    console.log('\n5. 测试获取所有用户...');
    const usersResponse = await axios.get(`${API_BASE_URL}/users`, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('获取所有用户响应:', usersResponse.data);
    
    // 6. 测试用户注销
    console.log('\n6. 测试用户注销...');
    const logoutResponse = await axios.post(`${API_BASE_URL}/auth/logout`, {}, {
      headers: {
        Authorization: `Bearer ${userToken}`
      }
    });
    console.log('注销响应:', logoutResponse.data);
    
    console.log('\n用户认证相关API测试完成！');
  } catch (error) {
    console.error('测试过程中出现错误:', error.message);
    if (error.response) {
      console.error('错误响应:', error.response.data);
    }
  }
}

// 运行测试
testAuthAPI();
