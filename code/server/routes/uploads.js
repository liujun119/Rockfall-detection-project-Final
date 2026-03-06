const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { authenticateToken } = require('../middleware/auth');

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
 * /api/uploads/image:
 *   post:
 *     summary: 上传图像
 *     tags: [文件上传]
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
      return res.status(400).json({ success: false, message: '未上传文件' });
    }
    
    const imagePath = req.file.path;
    res.json({ success: true, image_id: req.file.filename, image_path: imagePath });
  } catch (error) {
    res.status(500).json({ success: false, message: '上传失败' });
  }
});

/**
 * @openapi
 * /api/uploads/{filename}:
 *   get:
 *     summary: 获取上传的文件
 *     tags: [文件上传]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: filename
 *         required: true
 *         schema: { type: "string" }
 *     responses:
 *       200:
 *         description: 成功
 */
router.get('/:filename', authenticateToken, async (req, res) => {
  try {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, '..', 'uploads', filename);
    res.sendFile(filePath);
  } catch (error) {
    res.status(500).json({ success: false, message: '获取文件失败' });
  }
});

module.exports = router;