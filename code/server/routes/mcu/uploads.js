const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const { authenticateToken } = require('../../middleware/auth');
const Detection = require('../../models/detection');

// 配置文件存储
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const deviceId = req.body.device_id || 'unknown';
    const eventId = req.body.event_id || 'unknown';
    const subDir = `./uploads/${deviceId}/${eventId}`;
    
    if (!fs.existsSync('./uploads')) {
      fs.mkdirSync('./uploads', { recursive: true });
    }
    if (!fs.existsSync(`./uploads/${deviceId}`)) {
      fs.mkdirSync(`./uploads/${deviceId}`, { recursive: true });
    }
    if (!fs.existsSync(subDir)) {
      fs.mkdirSync(subDir, { recursive: true });
    }
    
    cb(null, subDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ storage: storage });

// 用于接收原始RGB565数据的multer配置（不自动保存到磁盘）
const uploadRaw = multer({ storage: multer.memoryStorage() });

/**
 * @openapi
 * /api/mcu/uploads/image:
 *   post:
 *     summary: 上传检测图像
 *     tags: [MCU设备]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               device_id: { type: "integer" }
 *               event_id: { type: "integer" }
 *               image: { type: "string", format: "binary" }
 *     responses:
 *       200:
 *         description: 上传成功
 */
router.post('/image', authenticateToken, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).send('未上传文件');
    }

    const imagePath = req.file.path;
    const eventId = req.body.event_id;

    console.log('Original imagePath:', imagePath);
    console.log('Event ID:', eventId);

    // 从imagePath中提取相对路径（去掉uploads前缀）作为imageId
    // 并将反斜杠替换为正斜杠，确保URL格式正确
    let imageId = imagePath;
    // 移除开头的任何路径，只保留uploads之后的部分
    const uploadsIndex = imageId.indexOf('uploads');
    if (uploadsIndex !== -1) {
      imageId = imageId.substring(uploadsIndex + 7); // 7是'uploads'的长度
    }
    // 将反斜杠替换为正斜杠
    imageId = imageId.replace(/\\/g, '/');
    // 移除开头的斜杠
    imageId = imageId.replace(/^\//, '');
    console.log('Processed imageId:', imageId);

    // 如果提供了event_id，自动更新检测事件的image_path
    if (eventId) {
      try {
        await Detection.updateImagePath(parseInt(eventId), imageId);
        console.log(`已更新检测事件 ${eventId} 的图片路径: ${imageId}`);
        
        const { io } = require('../../app');
        io.emit('detection_image_updated', {
          event_id: parseInt(eventId),
          image_path: imageId
        });
        console.log('WebSocket event emitted: detection_image_updated', { event_id: parseInt(eventId), image_path: imageId });
      } catch (updateError) {
        console.error('更新检测事件图片路径失败:', updateError);
      }
    }

    // 返回文本格式响应
    res.send(`${imageId}|${imagePath}`);
  } catch (error) {
    console.error('上传失败:', error);
    res.status(500).send('上传失败');
  }
});

/**
 * @openapi
 * /api/mcu/uploads/rgb565:
 *   post:
 *     summary: 上传RGB565格式原始图像数据（MCU专用）
 *     tags: [MCU设备]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               device_id: { type: "integer" }
 *               event_id: { type: "integer" }
 *               image_width: { type: "integer" }
 *               image_height: { type: "integer" }
 *               image: { type: "string", format: "binary" }
 *     responses:
 *       200:
 *         description: 上传成功，返回图片ID
 */
router.post('/rgb565', authenticateToken, uploadRaw.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).send('未上传文件');
    }

    const deviceId = req.body.device_id || 'unknown';
    const eventId = req.body.event_id || 'unknown';
    const imageWidth = parseInt(req.body.image_width) || 640;
    const imageHeight = parseInt(req.body.image_height) || 480;
    
    console.log('RGB565 Upload - device_id:', deviceId, ', event_id:', eventId);
    console.log('RGB565 Upload - width:', imageWidth, ', height:', imageHeight);
    console.log('RGB565 Upload - data size:', req.file.buffer.length);

    const expectedSize = imageWidth * imageHeight * 2;
    if (req.file.buffer.length !== expectedSize) {
      console.warn(`RGB565 data size mismatch: expected ${expectedSize}, got ${req.file.buffer.length}`);
    }

    const subDir = `./uploads/${deviceId}/${eventId}`;
    if (!fs.existsSync('./uploads')) {
      fs.mkdirSync('./uploads', { recursive: true });
    }
    if (!fs.existsSync(`./uploads/${deviceId}`)) {
      fs.mkdirSync(`./uploads/${deviceId}`, { recursive: true });
    }
    if (!fs.existsSync(subDir)) {
      fs.mkdirSync(subDir, { recursive: true });
    }

    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const jpegFilename = `image-${uniqueSuffix}.jpg`;
    const jpegFilePath = path.join(subDir, jpegFilename);

    const rgb565Buffer = req.file.buffer;
    const rgbBuffer = Buffer.alloc(imageWidth * imageHeight * 3);

    for (let i = 0; i < imageHeight; i++) {
      for (let j = 0; j < imageWidth; j++) {
        const pixelIndex = (i * imageWidth + j) * 2;
        const rgb565 = rgb565Buffer.readUInt16LE(pixelIndex);
        
        const r = ((rgb565 >> 11) & 0x1F) << 3;
        const g = ((rgb565 >> 5) & 0x3F) << 2;
        const b = (rgb565 & 0x1F) << 3;
        
        const rgbIndex = (i * imageWidth + j) * 3;
        rgbBuffer[rgbIndex] = r;
        rgbBuffer[rgbIndex + 1] = g;
        rgbBuffer[rgbIndex + 2] = b;
      }
    }

    await sharp(rgbBuffer, {
      raw: {
        width: imageWidth,
        height: imageHeight,
        channels: 3
      }
    })
    .jpeg({ quality: 80 })
    .toFile(jpegFilePath);

    let imageId = jpegFilePath;
    const uploadsIndex = imageId.indexOf('uploads');
    if (uploadsIndex !== -1) {
      imageId = imageId.substring(uploadsIndex + 7);
    }
    imageId = imageId.replace(/\\/g, '/');
    imageId = imageId.replace(/^\//, '');
    console.log('RGB565 Upload - processed imageId:', imageId);

    if (eventId) {
      try {
        await Detection.updateImagePath(parseInt(eventId), imageId);
        console.log(`已更新检测事件 ${eventId} 的图片路径: ${imageId}`);
        
        const { io } = require('../../app');
        io.emit('detection_image_updated', {
          event_id: parseInt(eventId),
          image_path: imageId
        });
      } catch (updateError) {
        console.error('更新检测事件图片路径失败:', updateError);
      }
    }

    res.send(`${imageId}|${jpegFilePath}`);
  } catch (error) {
    console.error('RGB565上传失败:', error);
    res.status(500).send('上传失败');
  }
});

module.exports = router;