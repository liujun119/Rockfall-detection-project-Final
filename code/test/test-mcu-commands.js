const http = require('http');

// 测试获取设备待执行命令API
const deviceId = 29670; // 使用之前注册的设备ID

const options = {
  hostname: 'localhost',
  port: 8000,
  path: `/api/mcu/devices/${deviceId}/commands`,
  method: 'GET',
  headers: {
    'Authorization': 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJkZXZpY2VfaWQiOjI5NjcwLCJ0eXBlIjoiZGV2aWNlIiwiaWF0IjoxNzcxOTQ0NjAzLCJleHAiOjE3NzIwMzEwMDN9.eOlU8d4d0ENj5Eyk_Zc1m9lEwm1vfrJC6puqzfQLq0c' // 使用之前获取的认证令牌
  }
};

const req = http.request(options, (res) => {
  console.log(`状态码: ${res.statusCode}`);
  console.log(`响应头: ${JSON.stringify(res.headers)}`);
  res.setEncoding('utf8');
  res.on('data', (chunk) => {
    console.log(`响应体: ${chunk}`);
  });
  res.on('end', () => {
    console.log('响应结束');
  });
});

req.on('error', (e) => {
  console.error(`请求遇到问题: ${e.message}`);
});

req.end();
