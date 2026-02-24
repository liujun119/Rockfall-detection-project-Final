const http = require('http');

// 测试设备注册API
const postData = 'device_name=测试设备10&railway_location=成渝铁路&railway_direction=下行线&distance_from_reference=10000';

const options = {
  hostname: 'localhost',
  port: 8000,
  path: '/api/mcu/devices/register',
  method: 'POST',
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
    'Content-Length': Buffer.byteLength(postData)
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
