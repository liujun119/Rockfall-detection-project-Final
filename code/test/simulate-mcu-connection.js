const axios = require('axios');

const API_BASE_URL = 'http://localhost:8000/api';

// 使用已知的测试设备信息
const DEVICE_ID = 220865;
const DEVICE_PINCODE = 'dd53fdca';

let deviceToken = '';
let heartbeatInterval = null;

// MCU设备连接，获取device token
async function connectDevice() {
  try {
    console.log('========================================');
    console.log('MCU 开始连接服务器...');
    console.log('========================================');
    console.log('Device ID:', DEVICE_ID);
    console.log('Device Pincode:', DEVICE_PINCODE);

    const connectResponse = await axios.post(`${API_BASE_URL}/mcu/devices/connect`, {
      device_id: DEVICE_ID,
      device_pincode: DEVICE_PINCODE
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
      console.log('  左边界距离:', responseParts[4], '米');
      console.log('  左边界角度:', responseParts[5], '度');
      console.log('  右边界距离:', responseParts[6], '米');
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

// 发送心跳
async function sendHeartbeat() {
  try {
    console.log('\n[心跳] 发送心跳信号...');
    console.log('Device ID:', DEVICE_ID);

    const heartbeatResponse = await axios.post(`${API_BASE_URL}/mcu/devices/${DEVICE_ID}/heartbeat`, {
      status: 'online'
    }, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });

    console.log('[心跳] 响应:', heartbeatResponse.data);
    console.log('✅ 心跳发送成功');
    return true;
  } catch (error) {
    console.error('❌ 发送心跳失败:', error.message);
    if (error.response) {
      console.error('错误响应状态码:', error.response.status);
      console.error('错误响应数据:', error.response.data);
    }
    return false;
  }
}

// 获取命令（长轮询）
async function getCommands() {
  try {
    console.log('\n[命令] 获取待处理命令...');

    const commandResponse = await axios.get(`${API_BASE_URL}/mcu/devices/${DEVICE_ID}/commands`, {
      headers: {
        Authorization: `Bearer ${deviceToken}`
      },
      timeout: 35000
    });

    console.log('[命令] 响应:', commandResponse.data);
    
    if (commandResponse.data && commandResponse.data.length > 0) {
      console.log('✅ 收到', commandResponse.data.length, '个命令');
    } else {
      console.log('ℹ️ 没有待处理命令');
    }
    
    return true;
  } catch (error) {
    if (error.code === 'ECONNABORTED') {
      console.log('ℹ️ 长轮询超时，没有新命令');
      return true;
    }
    console.error('❌ 获取命令失败:', error.message);
    return false;
  }
}

// 开始心跳定时器
function startHeartbeat() {
  console.log('\n========================================');
  console.log('启动心跳定时器 (每30秒发送一次)');
  console.log('========================================');
  
  // 立即发送一次心跳
  sendHeartbeat();
  
  // 每30秒发送一次心跳
  heartbeatInterval = setInterval(() => {
    sendHeartbeat();
  }, 30000);
}

// 停止心跳定时器
function stopHeartbeat() {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
    console.log('\n心跳定时器已停止');
  }
}

// 主函数
async function main() {
  // 连接设备
  const connected = await connectDevice();
  if (!connected) {
    console.error('连接失败，退出程序');
    process.exit(1);
  }

  // 启动心跳
  startHeartbeat();

  console.log('\n========================================');
  console.log('MCU 模拟器运行中...');
  console.log('========================================');
  console.log('设备将保持在线状态，每30秒发送一次心跳');
  console.log('请检查客户端，设备状态应该显示为"在线"');
  console.log('\n按 Ctrl+C 停止程序');

  // 保持程序运行
  process.on('SIGINT', () => {
    console.log('\n\n收到退出信号，正在清理...');
    stopHeartbeat();
    process.exit(0);
  });
}

// 运行主函数
main().catch(error => {
  console.error('运行错误:', error);
  process.exit(1);
});
