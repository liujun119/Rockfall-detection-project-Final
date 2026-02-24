const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { authenticateToken } = require('../../middleware/auth');

// 配置文件存储
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, './uploads');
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
 *               device_id: { type: integer }
 *               event_id: { type: integer }
 *               image: { type: string, format: binary }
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
    const imageId = req.file.filename;
    
    // 返回文本格式响应
    res.send(`${imageId}|${imagePath}`);
  } catch (error) {
    console.error('上传失败:', error);
    res.status(500).send('上传失败');
  }
});

module.exports = router;