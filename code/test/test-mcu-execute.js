const http = require('http');

// 测试标记命令为已执行API
const postData = 'status=executed&execution_result=命令执行成功';
const commandId = 1; // 使用一个示例命令ID

const options = {
  hostname: 'localhost',
  port: 8000,
  path: `/api/mcu/commands/${commandId}/execute`,
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Content-Length': Buffer.byteLength(postData),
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

// 写入请求体
req.write(postData);
req.end();
