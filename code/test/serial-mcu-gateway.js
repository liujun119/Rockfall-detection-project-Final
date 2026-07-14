const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data');
const SerialPort = require('serialport');
const Readline = require('@serialport/parser-readline');

const API_BASE_URL = 'http://8.137.167.163/api';

const DEFAULT_DEVICE_ID = 994156;
const DEFAULT_DEVICE_PINCODE = '27595831';
const DEFAULT_SERIAL_PORT = 'COM3';
const DEFAULT_BAUD_RATE = 115200;

let deviceToken = '';
let heartbeatInterval = null;
let deviceId = DEFAULT_DEVICE_ID;
let devicePincode = DEFAULT_DEVICE_PINCODE;
let serialPort = null;
let parser = null;

let receiveState = 'WAIT_HEADER';
let currentDetection = null;
let imageBuffer = [];
let expectedImageSize = 0;

async function connectDevice() {
  try {
    console.log('========================================');
    console.log('串口网关开始连接云端服务器...');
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

async function sendDetection(timestamp, distance, angle, width, height, severity) {
  try {
    const description = `Obstacle detected: distance=${distance}mm, angle=${angle}deg, width=${width}deg, height=${height}cm`;
    
    console.log(`\n[检测] 时间: ${new Date().toLocaleTimeString()} | 严重程度: ${severity} | 描述: ${description}`);

    const detectionResponse = await axios.post(`${API_BASE_URL}/mcu/detections`, {
      device_id: deviceId,
      event_time: timestamp,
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

async function uploadImage(eventId, imageData) {
  try {
    const formData = new FormData();
    formData.append('device_id', deviceId.toString());
    formData.append('event_id', eventId.toString());
    
    const buffer = Buffer.from(imageData);
    formData.append('image', buffer, {
      filename: `detection_${eventId}.jpg`,
      contentType: 'image/jpeg'
    });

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
  const rawData = data.toString('binary');
  
  for (let i = 0; i < rawData.length; i++) {
    const byte = rawData[i];
    
    if (receiveState === 'WAIT_HEADER') {
      if (imageBuffer.length >= 2 && imageBuffer[imageBuffer.length - 2] === '\r' && 
          imageBuffer[imageBuffer.length - 1] === '\n') {
        imageBuffer = [];
      }
      
      imageBuffer.push(byte);
      
      if (imageBuffer.length >= 4) {
        const header = imageBuffer.slice(-4).join('');
        if (header === 'RFD|') {
          receiveState = 'READ_HEADER';
        }
      }
    } else if (receiveState === 'READ_HEADER') {
      imageBuffer.push(byte);
      
      if (byte === '\n') {
        const headerStr = imageBuffer.join('');
        const match = headerStr.match(/RFD\|01\|(\d+)\|(\d+)\|([\d.]+)\|([\d.]+)\|([\d.]+)\|(\d+)\|(\d+)\r\n/);
        
        if (match) {
          currentDetection = {
            timestamp: parseInt(match[1]),
            distance: parseInt(match[2]),
            angle: parseFloat(match[3]),
            width: parseFloat(match[4]),
            height: parseFloat(match[5]),
            severity: parseInt(match[6]),
            imageSize: parseInt(match[7])
          };
          
          console.log(`\n[串口] 收到检测帧: timestamp=${currentDetection.timestamp}, distance=${currentDetection.distance}mm, severity=${currentDetection.severity}`);
          console.log(`[串口] 图片大小: ${currentDetection.imageSize} bytes`);
          
          imageBuffer = [];
          expectedImageSize = currentDetection.imageSize;
          receiveState = 'READ_IMAGE';
        } else {
          console.error('[串口] 无效的帧头格式:', headerStr);
          imageBuffer = [];
          receiveState = 'WAIT_HEADER';
        }
      }
    } else if (receiveState === 'READ_IMAGE') {
      imageBuffer.push(byte);
      
      if (imageBuffer.length >= expectedImageSize) {
        const imageData = imageBuffer.slice(0, expectedImageSize);
        
        console.log(`[串口] 图片数据接收完成，共 ${imageData.length} 字节`);
        
        processDetection(currentDetection, imageData);
        
        imageBuffer = [];
        currentDetection = null;
        receiveState = 'WAIT_HEADER';
      }
    }
  }
}

async function processDetection(detection, imageData) {
  if (!deviceToken) {
    console.error('❌ 设备未连接，无法上报数据');
    return;
  }
  
  const eventId = await sendDetection(
    detection.timestamp,
    detection.distance,
    detection.angle,
    detection.width,
    detection.height,
    detection.severity
  );
  
  if (eventId) {
    await uploadImage(eventId, imageData);
  }
}

function startSerialPort(portName, baudRate) {
  serialPort = new SerialPort({
    path: portName,
    baudRate: baudRate,
    dataBits: 8,
    parity: 'none',
    stopBits: 1,
    flowControl: false
  });

  parser = serialPort.pipe(new Readline({ delimiter: '\r\n', encoding: 'binary' }));

  serialPort.on('open', () => {
    console.log(`\n📡 串口 ${portName} 已打开，波特率: ${baudRate}`);
    console.log('========================================');
  });

  serialPort.on('data', (data) => {
    parseSerialData(data);
  });

  parser.on('data', (line) => {
    const cleanLine = line.trim();
    if (cleanLine && !cleanLine.startsWith('RFD|')) {
      console.log(`[串口日志] ${cleanLine}`);
    }
  });

  serialPort.on('error', (err) => {
    console.error('❌ 串口错误:', err.message);
  });

  serialPort.on('close', () => {
    console.log(`📴 串口 ${portName} 已关闭`);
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
  console.log('\n📴 所有定时器和串口已停止');
}

async function main() {
  const args = process.argv.slice(2);
  
  if (args.length >= 2) {
    deviceId = parseInt(args[0]);
    devicePincode = args[1];
    console.log(`使用自定义设备: ID=${deviceId}, PINCODE=${devicePincode}`);
  }
  
  const serialPortName = args[2] || DEFAULT_SERIAL_PORT;
  const baudRate = parseInt(args[3]) || DEFAULT_BAUD_RATE;
  
  console.log(`串口配置: ${serialPortName}, ${baudRate} bps`);

  const connected = await connectDevice();
  if (!connected) {
    console.error('连接失败，退出程序');
    process.exit(1);
  }

  startHeartbeat();
  startSerialPort(serialPortName, baudRate);

  console.log('\n========================================');
  console.log('串口MCU网关运行中...');
  console.log('========================================');
  console.log('服务器地址:', API_BASE_URL);
  console.log('设备状态: ✅ 在线');
  console.log('功能:');
  console.log('  • 监听串口接收MCU数据');
  console.log('  • 解析检测帧并上报到服务器');
  console.log('  • 自动上传JPEG图片');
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