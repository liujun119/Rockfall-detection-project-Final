const axios = require('axios');
const fs = require('fs');
const SerialPort = require('serialport');
const Readline = require('@serialport/parser-readline');
const FormData = require('form-data');

const API_BASE_URL = 'http://8.137.167.163/api';

const DEFAULT_DEVICE_ID = 994156;
const DEFAULT_DEVICE_PINCODE = '27595831';
const DEFAULT_SERIAL_PORT = 'COM3';
const DEFAULT_BAUD_RATE = 115200;
const DEFAULT_TEST_IMAGE_PATH = './test-image.jpg';

let deviceToken = '';
let deviceId = DEFAULT_DEVICE_ID;
let devicePincode = DEFAULT_DEVICE_PINCODE;
let serialPort = null;
let heartbeatInterval = null;

async function connectDevice() {
  try {
    console.log('========================================');
    console.log('网关开始连接云端服务器...');
    console.log('========================================');
    console.log('Device ID:', deviceId);
    console.log('Device Pincode:', devicePincode);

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
      console.log('\n✅ 设备连接成功！');
      console.log('Device Token:', deviceToken.substring(0, 50) + '...');
      console.log('\n设备配置信息:');
      console.log('  铁路位置:', responseParts[1]);
      console.log('  方向:', responseParts[2]);
      console.log('  距离参考点:', responseParts[3], '米');
      return true;
    } else {
      console.error('❌ 设备连接失败');
      return false;
    }
  } catch (error) {
    console.error('❌ 设备连接过程中出现错误:', error.message);
    if (error.response) {
      console.error('错误响应状态码:', error.response.status);
      console.error('错误响应数据:', error.response.data);
    }
    return false;
  }
}

async function sendHeartbeat() {
  try {
    const heartbeatResponse = await axios.post(`${API_BASE_URL}/mcu/devices/${deviceId}/heartbeat`, {
      status: 'online'
    }, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });

    const responseParts = heartbeatResponse.data.split('|');
    console.log(`[心跳] 时间: ${new Date().toLocaleTimeString()} | 状态: ✅ | 待处理命令: ${responseParts[1] || 0}`);
    return true;
  } catch (error) {
    console.error('❌ 发送心跳失败:', error.message);
    if (error.response) {
      console.error('错误响应状态码:', error.response.status);
    }
    return false;
  }
}

async function sendDetection(severity, description) {
  try {
    console.log(`\n[检测] 时间: ${new Date().toLocaleTimeString()} | 严重程度: ${severity} | 描述: ${description}`);

    const detectionResponse = await axios.post(`${API_BASE_URL}/mcu/detections`, {
      device_id: deviceId,
      severity: severity,
      description: description,
      image_ids: ''
    }, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      validateStatus: function (status) {
        return status < 500;
      }
    });

    if (detectionResponse.status === 200) {
      const eventId = detectionResponse.data;
      console.log(`✅ 检测数据上报成功！Event ID: ${eventId}`);
      
      await uploadTestImage(eventId);
      
      return eventId;
    } else {
      console.error('❌ 检测数据上报失败，状态码:', detectionResponse.status);
      return null;
    }
  } catch (error) {
    console.error('❌ 发送检测数据失败:', error.message);
    if (error.response) {
      console.error('错误响应状态码:', error.response.status);
      console.error('错误响应数据:', error.response.data);
    }
    return null;
  }
}

async function uploadTestImage(eventId) {
  try {
    const testImagePath = DEFAULT_TEST_IMAGE_PATH;
    if (!fs.existsSync(testImagePath)) {
      console.log('⚠️ 未找到测试图片，跳过图片上传');
      return false;
    }

    const formData = new FormData();
    formData.append('device_id', deviceId.toString());
    formData.append('event_id', eventId.toString());
    formData.append('image', fs.createReadStream(testImagePath));

    const uploadResponse = await axios.post(`${API_BASE_URL}/mcu/uploads/image`, formData, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        ...formData.getHeaders()
      }
    });

    if (uploadResponse.data) {
      const responseParts = uploadResponse.data.split('|');
      const imageId = responseParts[0];
      console.log(`📷 图片上传成功！Image ID: ${imageId}`);
      
      await axios.put(`${API_BASE_URL}/detections/${eventId}/image`, {
        image_path: imageId
      }, {
        headers: {
          Authorization: `Bearer ${deviceToken}`,
          'Content-Type': 'application/json'
        }
      });
      
      return true;
    }
  } catch (error) {
    console.error('⚠️ 图片上传失败:', error.message);
  }
  return false;
}

function parseSerialData(data) {
  try {
    const parts = data.split('|');
    if (parts.length < 9) {
      console.log('⚠️ 无效的数据格式:', data);
      return null;
    }

    const header = parts[0];
    const version = parts[1];
    
    if (header !== 'RFD') {
      console.log('⚠️ 无效的协议头:', header);
      return null;
    }

    const timestamp = parseInt(parts[2]);
    const distance = parseFloat(parts[3]);
    const angle = parseFloat(parts[4]);
    const width = parseFloat(parts[5]);
    const height = parseFloat(parts[6]);
    const severity = parseInt(parts[7]);
    const imageSize = parseInt(parts[8]);

    return {
      header,
      version,
      timestamp,
      distance,
      angle,
      width,
      height,
      severity,
      imageSize
    };
  } catch (error) {
    console.error('❌ 解析串口数据失败:', error.message);
    return null;
  }
}

function startSerialListener(portName, baudRate) {
  serialPort = new SerialPort({
    path: portName,
    baudRate: baudRate,
    dataBits: 8,
    stopBits: 1,
    parity: 'none',
    autoOpen: false
  });

  const parser = serialPort.pipe(new Readline({ delimiter: '\r\n' }));

  parser.on('data', (data) => {
    console.log(`\n[串口接收] 原始数据: ${data}`);
    
    const parsed = parseSerialData(data);
    if (parsed) {
      console.log('[串口解析]');
      console.log('  协议版本:', parsed.version);
      console.log('  时间戳:', parsed.timestamp);
      console.log('  距离:', parsed.distance, 'cm');
      console.log('  角度:', parsed.angle, 'deg');
      console.log('  宽度:', parsed.width, 'deg');
      console.log('  高度:', parsed.height, 'cm');
      console.log('  严重程度:', parsed.severity);
      
      const description = `Obstacle detected: distance=${parsed.distance.toFixed(1)}cm, angle=${parsed.angle.toFixed(1)}deg, width=${parsed.width.toFixed(1)}deg, height=${parsed.height.toFixed(1)}cm`;
      sendDetection(parsed.severity, description);
    }
  });

  serialPort.on('open', () => {
    console.log(`\n✅ 串口连接成功: ${portName} @ ${baudRate} baud`);
  });

  serialPort.on('close', () => {
    console.log('\n❌ 串口连接已关闭');
  });

  serialPort.on('error', (err) => {
    console.error('\n❌ 串口错误:', err.message);
  });

  serialPort.open((err) => {
    if (err) {
      console.error('❌ 无法打开串口:', err.message);
      process.exit(1);
    }
  });
}

function startHeartbeat() {
  sendHeartbeat();
  
  heartbeatInterval = setInterval(() => {
    sendHeartbeat();
  }, 30000);
  
  console.log('\n💓 心跳定时器已启动 (每30秒)');
}

function stopAll() {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }
  if (serialPort) {
    serialPort.close();
    serialPort = null;
  }
  console.log('\n📴 所有定时器已停止');
}

async function main() {
  const args = process.argv.slice(2);
  
  if (args.length >= 1) {
    deviceId = parseInt(args[0]);
  }
  if (args.length >= 2) {
    devicePincode = args[1];
  }
  const serialPortName = args.length >= 3 ? args[2] : DEFAULT_SERIAL_PORT;
  const baudRate = args.length >= 4 ? parseInt(args[3]) : DEFAULT_BAUD_RATE;

  console.log(`使用设备: ID=${deviceId}, PINCODE=${devicePincode}`);
  console.log(`串口配置: ${serialPortName} @ ${baudRate} baud`);

  const connected = await connectDevice();
  if (!connected) {
    console.error('连接失败，退出程序');
    process.exit(1);
  }

  startHeartbeat();
  startSerialListener(serialPortName, baudRate);

  console.log('\n========================================');
  console.log('MCU串口网关运行中...');
  console.log('========================================');
  console.log('服务器地址:', API_BASE_URL);
  console.log('串口端口:', serialPortName);
  console.log('波特率:', baudRate);
  console.log('设备状态: ✅ 在线');
  console.log('功能:');
  console.log('  • 监听串口接收MCU上报的障碍物信息');
  console.log('  • 将检测数据转发到云端服务器');
  console.log('  • 自动上传本地测试图片');
  console.log('  • 每30秒发送心跳');
  console.log('\n请在客户端查看实时更新的检测数据');
  console.log('按 Ctrl+C 停止程序');

  process.on('SIGINT', () => {
    console.log('\n\n收到退出信号，正在清理...');
    stopAll();
    process.exit(0);
  });
}

main().catch(error => {
  console.error('运行错误:', error);
  process.exit(1);
});