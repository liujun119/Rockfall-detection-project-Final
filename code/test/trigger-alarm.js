const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data');
const path = require('path');

const API_BASE_URL = 'http://localhost:8000/api';

// 使用已知的测试设备信息
const DEVICE_ID = 220865;
const DEVICE_PINCODE = 'dd53fdca';

let deviceToken = '';
let eventId = 0;
let imageId = '';

// MCU设备连接，获取device token
async function connectDevice() {
  try {
    console.log('开始连接服务器...');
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
      console.log('设备连接成功，获取到device token');
      console.log('设备配置信息:', {
        railway_location: responseParts[1],
        railway_direction: responseParts[2],
        distance_from_reference: responseParts[3],
        left_boundary_distance: responseParts[4],
        left_boundary_angle: responseParts[5],
        right_boundary_distance: responseParts[6]
      });
      return true;
    } else {
      console.error('设备连接失败');
      return false;
    }
  } catch (error) {
    console.error('设备连接过程中出现错误:', error.message);
    if (error.response) {
      console.error('错误响应状态码:', error.response.status);
      console.error('错误响应数据:', error.response.data);
    }
    return false;
  }
}

// 发送检测结果（报警），获取event_id
async function sendAlarm() {
  try {
    console.log('\n开始发送报警...');
    console.log('Device ID:', DEVICE_ID);
    console.log('Device Token:', deviceToken);

    const detectionResponse = await axios.post(`${API_BASE_URL}/mcu/detections`, {
      device_id: DEVICE_ID,
      severity: 3, // 高严重程度
      description: '检测到落石，请注意安全！',
      image_ids: ''
    }, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      validateStatus: function (status) {
        return status < 500; // 只拒绝500及以上的状态码
      }
    });

    console.log('发送报警响应状态码:', detectionResponse.status);
    console.log('发送报警响应数据:', detectionResponse.data);

    if (detectionResponse.status === 200) {
      eventId = detectionResponse.data;
      console.log('发送报警成功，获取到event_id:', eventId);
      return true;
    } else {
      console.error('发送报警失败，状态码:', detectionResponse.status);
      console.error('响应数据:', detectionResponse.data);
      return false;
    }
  } catch (error) {
    console.error('发送报警过程中出现错误:', error.message);
    if (error.response) {
      console.error('错误响应状态码:', error.response.status);
      console.error('错误响应数据:', error.response.data);
    }
    return false;
  }
}

// 上传测试图片
async function uploadImage() {
  try {
    console.log('\n开始上传图片...');
    console.log('Device ID:', DEVICE_ID);
    console.log('Event ID:', eventId);
    console.log('Device Token:', deviceToken);

    // 创建FormData对象
    const formData = new FormData();
    formData.append('device_id', DEVICE_ID.toString());
    formData.append('event_id', eventId.toString());

    // 查找一个已存在的图片作为测试
    const uploadsDir = path.join(__dirname, '../server/uploads');
    let testImagePath = null;

    // 尝试查找已存在的图片
    const deviceDirs = fs.readdirSync(uploadsDir);
    for (const deviceDir of deviceDirs) {
      const devicePath = path.join(uploadsDir, deviceDir);
      if (fs.statSync(devicePath).isDirectory()) {
        const eventDirs = fs.readdirSync(devicePath);
        for (const eventDir of eventDirs) {
          const eventPath = path.join(devicePath, eventDir);
          if (fs.statSync(eventPath).isDirectory()) {
            const files = fs.readdirSync(eventPath);
            for (const file of files) {
              if (file.endsWith('.jpg') || file.endsWith('.png')) {
                testImagePath = path.join(eventPath, file);
                break;
              }
            }
          }
          if (testImagePath) break;
        }
      }
      if (testImagePath) break;
    }

    if (!testImagePath) {
      console.error('找不到可用的测试图片');
      return false;
    }

    console.log('使用测试图片:', testImagePath);
    formData.append('image', fs.createReadStream(testImagePath));

    // 上传图片
    const uploadResponse = await axios.post(`${API_BASE_URL}/mcu/uploads/image`, formData, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        ...formData.getHeaders()
      }
    });

    if (uploadResponse.data) {
      const responseParts = uploadResponse.data.split('|');
      imageId = responseParts[0];
      const imagePath = responseParts[1];
      console.log('上传图片成功，获取到image_id:', imageId);
      console.log('图片存储路径:', imagePath);
      return true;
    } else {
      console.error('上传图片失败');
      return false;
    }
  } catch (error) {
    console.error('上传图片过程中出现错误:', error.message);
    if (error.response) {
      console.error('错误响应状态码:', error.response.status);
      console.error('错误响应数据:', error.response.data);
    }
    return false;
  }
}

// 触发报警流程
async function triggerAlarm() {
  console.log('========================================');
  console.log('开始模拟报警上传测试');
  console.log('========================================\n');

  // 连接设备获取token
  const connectSuccess = await connectDevice();
  if (!connectSuccess) {
    console.error('设备连接失败，终止测试');
    return;
  }

  // 发送报警
  const alarmSuccess = await sendAlarm();
  if (!alarmSuccess) {
    console.error('发送报警失败，终止测试');
    return;
  }

  // 上传图片
  const uploadSuccess = await uploadImage();
  if (!uploadSuccess) {
    console.error('上传图片失败，但报警已发送');
  }

  console.log('\n========================================');
  console.log('报警模拟完成！');
  console.log('========================================');
  console.log('Event ID:', eventId);
  console.log('Image ID:', imageId);
  console.log('\n请检查客户端是否弹出"检测事件详情"对话框！');
}

// 运行测试
triggerAlarm().catch(error => {
  console.error('运行测试时发生错误:', error);
});
