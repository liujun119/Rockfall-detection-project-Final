const axios = require('axios');
const fs = require('fs');
const FormData = require('form-data');
const { SerialPort } = require('serialport');
const jpeg = require('jpeg-js');

const API_BASE_URL = 'http://8.137.167.163/api';

const DEFAULT_DEVICE_ID = 994156;
const DEFAULT_DEVICE_PINCODE = '27595831';
const DEFAULT_COM_PORT = 'COM3';
const DEFAULT_BAUD_RATE = 115200;

const FRAME_HEADER = Buffer.from('RFD|');
const FRAME_TRAILER = Buffer.from('\r\n');

let deviceToken = '';
let serialPort = null;
let deviceId = DEFAULT_DEVICE_ID;
let devicePincode = DEFAULT_DEVICE_PINCODE;

let state = 'WAITING_HEADER';
let headerBuffer = [];
let currentHeader = null;
let imageBuffer = [];
let expectedImageSize = 0;
let receivedImageSize = 0;

function rgb565ToRgba8888(rgb565Data, width, height) {
    const rgbaData = new Uint8Array(width * height * 4);
    for (let i = 0; i < rgb565Data.length; i += 2) {
        const rgb565 = (rgb565Data[i + 1] << 8) | rgb565Data[i];
        const r = ((rgb565 >> 11) & 0x1F) << 3;
        const g = ((rgb565 >> 5) & 0x3F) << 2;
        const b = (rgb565 & 0x1F) << 3;
        const idx = (i / 2) * 4;
        rgbaData[idx] = r;
        rgbaData[idx + 1] = g;
        rgbaData[idx + 2] = b;
        rgbaData[idx + 3] = 255;
    }
    return rgbaData;
}

function rgb565ToJpeg(rgb565Data, width, height) {
    const rgbaData = rgb565ToRgba8888(rgb565Data, width, height);
    const rawImageData = {
        data: rgbaData,
        width: width,
        height: height
    };
    return jpeg.encode(rawImageData, 70).data;
}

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

async function uploadImage(eventId, jpegData) {
    try {
        const tempFilePath = `./temp_image_${Date.now()}.jpg`;
        fs.writeFileSync(tempFilePath, jpegData);

        const formData = new FormData();
        formData.append('device_id', deviceId.toString());
        formData.append('event_id', eventId.toString());
        formData.append('image', fs.createReadStream(tempFilePath));

        const uploadResponse = await axios.post(`${API_BASE_URL}/mcu/uploads/image`, formData, {
            headers: {
                Authorization: `Bearer ${deviceToken}`,
                ...formData.getHeaders()
            }
        });

        fs.unlinkSync(tempFilePath);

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
        if (error.response) {
            console.error('错误响应状态码:', error.response.status);
            console.error('错误响应数据:', error.response.data);
        }
    }
    return false;
}

async function processDetection(header, imageData) {
    console.log('\n========================================');
    console.log('处理检测数据...');
    console.log('========================================');
    console.log('Header:', header);
    
    const parts = header.split('|');
    if (parts.length < 9) {
        console.error('❌ 无效的帧头格式');
        return;
    }
    
    const [marker, version, timestamp, distance, angle, width, height, severity, imageSize] = parts;
    
    const description = `Obstacle detected: distance=${distance}cm, angle=${angle}deg, width=${width}deg, height=${height}cm`;
    
    const eventId = await sendDetection(parseInt(severity), description);
    if (eventId) {
        const jpegData = rgb565ToJpeg(imageData, 200, 120);
        console.log(`图片转换完成，JPEG大小: ${jpegData.length} bytes`);
        await uploadImage(eventId, jpegData);
    }
    
    console.log('========================================');
}

function processByte(byte) {
    switch (state) {
        case 'WAITING_HEADER':
            headerBuffer.push(byte);
            
            if (headerBuffer.length >= FRAME_HEADER.length) {
                const potentialHeader = Buffer.from(headerBuffer.slice(-FRAME_HEADER.length));
                if (potentialHeader.equals(FRAME_HEADER)) {
                    if (headerBuffer.length > FRAME_HEADER.length) {
                        headerBuffer = headerBuffer.slice(-FRAME_HEADER.length);
                    }
                }
            }
            
            if (byte === 0x0D) {
                const headerStr = Buffer.from(headerBuffer).toString('ascii');
                if (headerStr.startsWith('RFD|')) {
                    currentHeader = headerStr.replace(/\r?\n?$/, '');
                    
                    const parts = currentHeader.split('|');
                    if (parts.length >= 9) {
                        expectedImageSize = parseInt(parts[8]);
                        receivedImageSize = 0;
                        imageBuffer = [];
                        state = 'RECEIVING_IMAGE';
                        console.log(`\n🔍 收到帧头: ${currentHeader}`);
                        console.log(`准备接收图片数据，期望大小: ${expectedImageSize} bytes`);
                    } else {
                        console.error('❌ 无效的帧头格式');
                    }
                }
                headerBuffer = [];
            } else if (headerBuffer.length > 256) {
                headerBuffer = [];
            }
            break;
            
        case 'RECEIVING_IMAGE':
            imageBuffer.push(byte);
            receivedImageSize++;
            
            if (receivedImageSize >= expectedImageSize) {
                console.log(`图片数据接收完成，实际大小: ${receivedImageSize} bytes`);
                
                const imageData = Buffer.from(imageBuffer);
                processDetection(currentHeader, imageData);
                
                state = 'WAITING_HEADER';
                currentHeader = null;
                imageBuffer = [];
                expectedImageSize = 0;
                receivedImageSize = 0;
            } else if (receivedImageSize % 1024 === 0) {
                console.log(`接收中: ${receivedImageSize}/${expectedImageSize} bytes (${Math.round(receivedImageSize / expectedImageSize * 100)}%)`);
            }
            break;
    }
}

function initSerialPort(comPort, baudRate) {
    serialPort = new SerialPort({
        path: comPort,
        baudRate: baudRate,
        dataBits: 8,
        parity: 'none',
        stopBits: 1,
        flowControl: false
    });

    serialPort.on('open', () => {
        console.log(`\n✅ 串口 ${comPort} 已打开，波特率: ${baudRate}`);
        console.log('等待MCU发送数据...');
    });

    serialPort.on('data', (data) => {
        for (let i = 0; i < data.length; i++) {
            processByte(data[i]);
        }
    });

    serialPort.on('error', (err) => {
        console.error('❌ 串口错误:', err.message);
    });

    serialPort.on('close', () => {
        console.log('\n📴 串口已关闭');
    });
}

function stopAll() {
    if (serialPort) {
        serialPort.close();
        serialPort = null;
    }
    console.log('\n📴 程序已停止');
}

async function main() {
    const args = process.argv.slice(2);
    
    if (args.length >= 2) {
        deviceId = parseInt(args[0]);
        devicePincode = args[1];
        console.log(`使用自定义设备: ID=${deviceId}, PINCODE=${devicePincode}`);
    }
    
    const comPort = args.length >= 3 ? args[2] : DEFAULT_COM_PORT;
    const baudRate = args.length >= 4 ? parseInt(args[3]) : DEFAULT_BAUD_RATE;

    const connected = await connectDevice();
    if (!connected) {
        console.error('连接失败，退出程序');
        process.exit(1);
    }

    initSerialPort(comPort, baudRate);

    console.log('\n========================================');
    console.log('MCU 串口数据转发器运行中...');
    console.log('========================================');
    console.log('服务器地址:', API_BASE_URL);
    console.log('串口配置:');
    console.log('  端口:', comPort);
    console.log('  波特率:', baudRate);
    console.log('功能:');
    console.log('  • 监听串口接收MCU数据');
    console.log('  • 解析检测信息并上报服务器');
    console.log('  • 转换RGB565图片为JPEG并上传');
    console.log('\n请连接MCU并触发检测');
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