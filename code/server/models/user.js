const db = require('./database');
const bcrypt = require('bcryptjs');

class User {
  // 创建用户
  static async create(userData) {
    try {
      const hashedPassword = bcrypt.hashSync(userData.password, 10);
      
      // 直接执行INSERT语句，不使用参数数组
      await db.run(`
        INSERT INTO users (username, password_hash, email, role) VALUES (
          '${userData.username}',
          '${hashedPassword}',
          '${userData.email}',
          '${userData.role || 'operator'}'
        )
      `);
      
      // 获取最新创建的用户
      const users = await db.all('SELECT * FROM users ORDER BY user_id DESC LIMIT 1');
      return { user_id: users[0].user_id };
    } catch (error) {
      console.error('Error creating user:', error);
      throw error;
    }
  }

  // 根据用户名获取用户
  static async getByUsername(username) {
    try {
      return await db.get(`SELECT * FROM users WHERE username = '${username}'`);
    } catch (error) {
      console.error('Error getting user by username:', error);
      throw error;
    }
  }

  // 根据ID获取用户
  static async getById(id) {
    try {
      return await db.get(`SELECT * FROM users WHERE user_id = ${id}`);
    } catch (error) {
      console.error('Error getting user by ID:', error);
      throw error;
    }
  }

  // 获取所有用户
  static async getAll() {
    try {
      return await db.all('SELECT * FROM users');
    } catch (error) {
      console.error('Error getting all users:', error);
      throw error;
    }
  }

  // 验证密码
  static verifyPassword(user, password) {
    if (!user || !user.password_hash) {
      return false;
    }
    return bcrypt.compareSync(password, user.password_hash);
  }

  // 更新用户信息
  static async update(id, userData) {
    try {
      await db.run(`UPDATE users SET email = '${userData.email}' WHERE user_id = ${id}`);
      return { changes: 1 };
    } catch (error) {
      console.error('Error updating user:', error);
      throw error;
    }
  }

  // 更新密码
  static async updatePassword(id, newPassword) {
    try {
      const hashedPassword = bcrypt.hashSync(newPassword, 10);
      await db.run(`UPDATE users SET password_hash = '${hashedPassword}' WHERE user_id = ${id}`);
      return { changes: 1 };
    } catch (error) {
      console.error('Error updating password:', error);
      throw error;
    }
  }
}

module.exports = User;