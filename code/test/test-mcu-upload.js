const http = require('http');
const fs = require('fs');
const path = require('path');

// 测试上传检测图像API
const boundary = '----WebKitFormBoundary7MA4YWxkTrZu0gW';
const fileContent = fs.readFileSync(path.join(__dirname, 'test-image.txt'), 'utf8');

const postData = `--${boundary}\r\n` +
  `Content-Disposition: form-data; name="image"; filename="test-image.txt"\r\n` +
  `Content-Type: text/plain\r\n\r\n` +
  `${fileContent}\r\n` +
  `--${boundary}--\r\n`;

const options = {
  hostname: 'localhost',
  port: 8000,
  path: '/api/mcu/uploads/image',
  method: 'POST',
  headers: {
    'Content-Type': `multipart/form-data; boundary=${boundary}`,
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
