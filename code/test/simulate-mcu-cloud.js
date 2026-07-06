const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data');

const API_BASE_URL = 'http://8.137.167.163/api';

const DEFAULT_DEVICE_ID = 807833;
const DEFAULT_DEVICE_PINCODE = '4ef9858a';

let deviceToken = '';
let heartbeatInterval = null;
let detectionInterval = null;
let deviceId = DEFAULT_DEVICE_ID;
let devicePincode = DEFAULT_DEVICE_PINCODE;

async function connectDevice() {
  try {
    console.log('========================================');
    console.log('MCU 开始连接云端服务器...');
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

async function sendDetection(severity = 3, description = '') {
  try {
    const defaultDescriptions = {
      1: '检测到疑似物体，建议观察',
      2: '检测到中等大小落石，请注意',
      3: '检测到大型落石，立即处理！'
    };

    const detDesc = description || defaultDescriptions[severity] || defaultDescriptions[3];
    
    console.log(`\n[检测] 时间: ${new Date().toLocaleTimeString()} | 严重程度: ${severity} | 描述: ${detDesc}`);

    const detectionResponse = await axios.post(`${API_BASE_URL}/mcu/detections`, {
      device_id: deviceId,
      severity: severity,
      description: detDesc,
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
    const testImagePath = './test-image.jpg';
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

function startHeartbeat() {
  sendHeartbeat();
  
  heartbeatInterval = setInterval(() => {
    sendHeartbeat();
  }, 30000);
  
  console.log('\n💓 心跳定时器已启动 (每30秒)');
}

function startDetectionSimulation(intervalSeconds = 10) {
  console.log(`\n🔍 检测模拟已启动 (每${intervalSeconds}秒上报一次)`);
  console.log('========================================');
  
  const sendNextDetection = async () => {
    const severity = Math.floor(Math.random() * 3) + 1;
    await sendDetection(severity);
  };

  sendNextDetection();
  
  detectionInterval = setInterval(() => {
    sendNextDetection();
  }, intervalSeconds * 1000);
}

function stopAll() {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
  }
  if (detectionInterval) {
    clearInterval(detectionInterval);
    detectionInterval = null;
  }
  console.log('\n📴 所有定时器已停止');
}

async function main() {
  const args = process.argv.slice(2);
  
  if (args.length >= 2) {
    deviceId = parseInt(args[0]);
    devicePincode = args[1];
    console.log(`使用自定义设备: ID=${deviceId}, PINCODE=${devicePincode}`);
  }

  const connected = await connectDevice();
  if (!connected) {
    console.error('连接失败，退出程序');
    process.exit(1);
  }

  startHeartbeat();
  startDetectionSimulation(10);

  console.log('\n========================================');
  console.log('MCU 云端检测模拟器运行中...');
  console.log('========================================');
  console.log('服务器地址:', API_BASE_URL);
  console.log('设备状态: ✅ 在线');
  console.log('功能:');
  console.log('  • 每30秒发送心跳');
  console.log('  • 每10秒随机上报检测数据');
  console.log('  • 自动上传测试图片');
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
