const express = require('express');
const router = express.Router();
const User = require('../models/user');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const jwt = require('jsonwebtoken');
const config = require('../config');

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     summary: 用户登录
 *     tags: [认证]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               username: { type: "string" }
 *               password: { type: "string" }
 *     responses:
 *       200:
 *         description: 登录成功
 */
router.post('/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    const user = await User.getByUsername(username);
    
    if (!user) {
      return res.status(401).json({ success: false, message: '用户名或密码错误' });
    }
    
    if (!User.verifyPassword(user, password)) {
      return res.status(401).json({ success: false, message: '用户名或密码错误' });
    }
    
    // 生成用户认证令牌
    const userToken = jwt.sign(
      { user_id: user.user_id, username: user.username, role: user.role, type: 'user' },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );
    
    res.json({ 
      success: true, 
      user_id: user.user_id, 
      username: user.username, 
      token: userToken, 
      role: user.role 
    });
  } catch (error) {
    res.status(500).json({ success: false, message: '登录失败' });
  }
});

/**
 * @openapi
 * /api/auth/register:
 *   post:
 *     summary: 用户注册
 *     tags: [认证]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               username: { type: "string" }
 *               password: { type: "string" }
 *               email: { type: "string" }
 *     responses:
 *       200:
 *         description: 注册成功
 */
router.post('/auth/register', async (req, res) => {
  try {
    const result = await User.create(req.body);
    res.json({ success: true, user_id: result.user_id });
  } catch (error) {
    res.status(500).json({ success: false, message: '注册失败' });
  }
});

/**
 * @openapi
 * /api/auth/logout:
 *   post:
 *     summary: 用户注销
 *     tags: [认证]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 注销成功
 */
router.post('/auth/logout', authenticateToken, async (req, res) => {
  // 客户端删除令牌即可
  res.json({ success: true });
});

/**
 * @openapi
 * /api/users:
 *   get:
 *     summary: 获取所有用户
 *     tags: [用户管理]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 成功
 */
router.get('/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const users = await User.getAll();
    res.json(users);
  } catch (error) {
    res.status(500).json({ success: false, message: '获取用户失败' });
  }
});

/**
 * @openapi
 * /api/users/{id}:
 *   get:
 *     summary: 获取用户资料
 *     tags: [用户管理]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: "integer" }
 *     responses:
 *       200:
 *         description: 成功
 */
router.get('/users/:id', authenticateToken, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    // 普通用户只能查看自己的资料
    if (req.user.role !== 'admin' && req.user.user_id !== userId) {
      return res.status(403).json({ success: false, message: '无权限' });
    }
    
    const user = await User.getById(userId);
    res.json(user);
  } catch (error) {
    res.status(500).json({ success: false, message: '获取用户资料失败' });
  }
});

/**
 * @openapi
 * /api/users/{id}:
 *   put:
 *     summary: 更新用户资料
 *     tags: [用户管理]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: "integer" }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               email: { type: "string" }
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.put('/users/:id', authenticateToken, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    // 普通用户只能更新自己的资料
    if (req.user.role !== 'admin' && req.user.user_id !== userId) {
      return res.status(403).json({ success: false, message: '无权限' });
    }
    
    await User.update(userId, req.body);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: '更新失败' });
  }
});

/**
 * @openapi
 * /api/users/{id}/password:
 *   put:
 *     summary: 更改密码
 *     tags: [用户管理]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: "integer" }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               new_password: { type: "string" }
 *     responses:
 *       200:
 *         description: 更新成功
 */
router.put('/users/:id/password', authenticateToken, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    
    // 普通用户只能更改自己的密码
    if (req.user.role !== 'admin' && req.user.user_id !== userId) {
      return res.status(403).json({ success: false, message: '无权限' });
    }
    
    await User.updatePassword(userId, req.body.new_password);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, message: '更新密码失败' });
  }
});

module.exports = router;