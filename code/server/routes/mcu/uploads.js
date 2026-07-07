const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { authenticateToken } = require('../../middleware/auth');
const Detection = require('../../models/detection');

// 配置文件存储
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    // 根据设备ID和事件ID创建子目录
    const deviceId = req.body.device_id || 'unknown';
    const eventId = req.body.event_id || 'unknown';
    const subDir = `./uploads/${deviceId}/${eventId}`;
    
    // 确保子目录存在
    const fs = require('fs');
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

module.exports = router;