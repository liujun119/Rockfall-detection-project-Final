/**
 * com_server_bridge.js
 * 串口桥接服务：监听USART3串口数据，接收MCU自动停止信号，
 * 提取RGB565画面数据，转为JPEG并上报Web服务器。
 *
 * 协议:
 *   MCU -> PC:  byte '0' (开始标记) + 4字节frame_size(LE) + RGB565数据
 *
 * 用法:
 *   node com_server_bridge.js [COM_PORT] [DEVICE_ID] [DEVICE_PINCODE]
 *   默认: COM3, 994156, 27595831
 */

const { SerialPort } = require('serialport');
const { ReadlineParser } = require('@serialport/parser-readline');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const FormData = require('form-data');
const sharp = require('sharp');

/* ============ 配置 ============ */
const API_BASE_URL = 'http://8.137.167.163/api';
const COM_PORT = process.argv[2] || 'COM3';
const DEVICE_ID = parseInt(process.argv[3]) || 994156;
const DEVICE_PINCODE = process.argv[4] || '27595831';
const BAUD_RATE = 115200;
const FRAME_WIDTH = 800;
const FRAME_HEIGHT = 480;
const EXPECTED_FRAME_SIZE = FRAME_WIDTH * FRAME_HEIGHT * 2; // 768000

/* ============ 全局状态 ============ */
let deviceToken = '';
let serialPort = null;
let parseState = 'IDLE';       // IDLE | WAIT_SIZE | WAIT_DATA
let frameSize = 0;
let frameBuffer = null;
let frameOffset = 0;
let sizeBuffer = Buffer.alloc(0);
const debugLogBuf = Buffer.alloc(4096);
let debugLogLen = 0;

/* ============ 辅助函数 ============ */
function log(msg) {
  const ts = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  console.log(`[${ts}] ${msg}`);
}

function logErr(msg) {
  const ts = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  console.error(`[${ts}] ${msg}`);
}

/**
 * RGB565 转 JPEG（使用 sharp）
 * @param {Buffer} rgb565Buf - RGB565 原始数据
 * @param {number} width
 * @param {number} height
 * @returns {Promise<Buffer>} JPEG 数据
 */
async function rgb565ToJpeg(rgb565Buf, width, height) {
  const rgbBuf = Buffer.alloc(width * height * 3);

  for (let i = 0; i < height; i++) {
    for (let j = 0; j < width; j++) {
      const pixelIdx = (i * width + j) * 2;
      const rgb565 = rgb565Buf.readUInt16LE(pixelIdx);

      const r = ((rgb565 >> 11) & 0x1F) << 3;
      const g = ((rgb565 >> 5) & 0x3F) << 2;
      const b = (rgb565 & 0x1F) << 3;

      const rgbIdx = (i * width + j) * 3;
      rgbBuf[rgbIdx] = r;
      rgbBuf[rgbIdx + 1] = g;
      rgbBuf[rgbIdx + 2] = b;
    }
  }

  const jpegBuf = await sharp(rgbBuf, {
    raw: { width, height, channels: 3 }
  })
  .jpeg({ quality: 80 })
  .toBuffer();

  return jpegBuf;
}

/**
 * 设备连接认证
 */
async function connectDevice() {
  try {
    log('正在连接云端服务器...');
    log(`Device ID: ${DEVICE_ID}, Pincode: ${DEVICE_PINCODE}`);

    const resp = await axios.post(`${API_BASE_URL}/mcu/devices/connect`, {
      device_id: DEVICE_ID,
      device_pincode: DEVICE_PINCODE
    }, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: 10000
    });

    if (resp.data) {
      const parts = resp.data.split('|');
      deviceToken = parts[0];
      log('设备连接成功');
      log(`  Token: ${deviceToken.substring(0, 50)}...`);
      log(`  铁路位置: ${parts[1] || 'N/A'}`);
      return true;
    }
    logErr('设备连接失败: 返回数据为空');
    return false;
  } catch (err) {
    logErr(`设备连接失败: ${err.message}`);
    return false;
  }
}

/**
 * 上报检测事件 + 上传JPEG图片
 */
async function reportDetection(jpegBuf) {
  try {
    // 1. 上报检测事件
    log('上报检测事件...');
    const detResp = await axios.post(`${API_BASE_URL}/mcu/detections`, {
      device_id: DEVICE_ID,
      severity: 2,
      description: '自动检测停止: 连续30帧未检测到人员',
      image_ids: ''
    }, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      timeout: 10000,
      validateStatus: s => s < 500
    });

    if (detResp.status !== 200) {
      logErr(`检测上报失败: HTTP ${detResp.status}`);
      return;
    }

    const eventId = parseInt(detResp.data) || 0;
    log(`检测上报成功, Event ID: ${eventId}`);

    // 2. 上传JPEG图片
    log('上传抓拍图片...');
    const formData = new FormData();
    formData.append('device_id', DEVICE_ID.toString());
    formData.append('event_id', eventId.toString());
    formData.append('image', jpegBuf, {
      filename: `capture-${Date.now()}.jpg`,
      contentType: 'image/jpeg'
    });

    const uploadResp = await axios.post(`${API_BASE_URL}/mcu/uploads/image`, formData, {
      headers: {
        Authorization: `Bearer ${deviceToken}`,
        ...formData.getHeaders()
      },
      timeout: 30000,
      validateStatus: s => s < 500
    });

    if (uploadResp.status === 200) {
      const parts = uploadResp.data.split('|');
      log(`图片上传成功, Image ID: ${parts[0]}`);
    } else {
      logErr(`图片上传失败: HTTP ${uploadResp.status}`);
    }
  } catch (err) {
    logErr(`上报流程出错: ${err.message}`);
  }
}

/**
 * 处理接收到的完整帧
 */
async function handleCompleteFrame(rgb565Buf) {
  log(`收到完整帧数据: ${rgb565Buf.length} 字节`);

  try {
    log('开始 RGB565 -> JPEG 转换...');
    const startMs = Date.now();
    const jpegBuf = await rgb565ToJpeg(rgb565Buf, FRAME_WIDTH, FRAME_HEIGHT);
    const elapsed = Date.now() - startMs;
    log(`转换完成: ${(jpegBuf.length / 1024).toFixed(1)} KB (耗时 ${elapsed}ms)`);

    await reportDetection(jpegBuf);
  } catch (err) {
    logErr(`帧处理失败: ${err.message}`);
  }
}

/**
 * 串口数据解析状态机
 */
function processByte(byte) {
  switch (parseState) {
    case 'IDLE':
      if (byte === 0x30) { // '0' = 0x30
        parseState = 'WAIT_SIZE';
        sizeBuffer = Buffer.alloc(0);
        log('检测到停止信号 (0x30)，等待帧大小...');
      } else {
        // 调试日志字符
        if (debugLogLen < debugLogBuf.length - 1) {
          debugLogBuf[debugLogLen++] = byte;
          if (byte === 0x0A) { // 换行 = 完整一行日志
            const line = debugLogBuf.toString('utf8', 0, debugLogLen).trim();
            if (line.length > 0) {
              console.log(`  [MCU] ${line}`);
            }
            debugLogLen = 0;
          }
        }
      }
      break;

    case 'WAIT_SIZE':
      sizeBuffer = Buffer.concat([sizeBuffer, Buffer.from([byte])]);
      if (sizeBuffer.length >= 4) {
        frameSize = sizeBuffer.readUInt32LE(0);
        log(`帧大小: ${frameSize} 字节`);
        if (frameSize === EXPECTED_FRAME_SIZE || frameSize > 0) {
          parseState = 'WAIT_DATA';
          frameBuffer = Buffer.alloc(frameSize);
          frameOffset = 0;
          log(`开始接收帧数据 (${frameSize} 字节)...`);
        } else {
          logErr(`无效帧大小: ${frameSize}，重置状态机`);
          parseState = 'IDLE';
        }
      }
      break;

    case 'WAIT_DATA':
      frameBuffer[frameOffset++] = byte;
      if (frameOffset >= frameSize) {
        log(`帧数据接收完成`);
        handleCompleteFrame(frameBuffer);
        parseState = 'IDLE';
        frameBuffer = null;
        frameOffset = 0;
      } else if (frameOffset % 76800 === 0) {
        // 每10%打印进度
        log(`  接收进度: ${((frameOffset / frameSize) * 100).toFixed(0)}%`);
      }
      break;
  }
}

/* ============ 主流程 ============ */
async function main() {
  log('========================================');
  log('串口桥接服务启动');
  log('========================================');
  log(`串口: ${COM_PORT}, 波特率: ${BAUD_RATE}`);
  log(`设备ID: ${DEVICE_ID}`);
  log(`服务器: ${API_BASE_URL}`);
  log('========================================');

  // 1. 连接服务器获取Token
  const connected = await connectDevice();
  if (!connected) {
    logErr('无法连接服务器，将以离线模式运行（仅转换保存）');
  }

  // 2. 打开串口
  log(`正在打开串口 ${COM_PORT}...`);

  serialPort = new SerialPort({
    path: COM_PORT,
    baudRate: BAUD_RATE,
    dataBits: 8,
    stopBits: 1,
    parity: 'none',
    autoOpen: false
  });

  serialPort.on('open', () => {
    log('串口已打开，等待MCU数据...');
    log('========================================');
    log('按 Ctrl+C 停止程序');
    log('========================================');
  });

  serialPort.on('data', (data) => {
    for (let i = 0; i < data.length; i++) {
      try {
        processByte(data[i]);
      } catch (err) {
        logErr(`数据处理异常: ${err.message}`);
        parseState = 'IDLE';
      }
    }
  });

  serialPort.on('error', (err) => {
    logErr(`串口错误: ${err.message}`);
  });

  serialPort.on('close', () => {
    log('串口已关闭');
    process.exit(0);
  });

  serialPort.open();

  // 优雅退出
  process.on('SIGINT', () => {
    log('\n收到退出信号...');
    if (serialPort && serialPort.isOpen) {
      serialPort.close();
    }
    process.exit(0);
  });
}

main().catch(err => {
  logErr(`启动失败: ${err.message}`);
  console.error(err);
  process.exit(1);
});
