const db = require('./database');
const bcrypt = require('bcryptjs');

class User {
  // 创建用户
  static async create(userData) {
    try {
      const hashedPassword = bcrypt.hashSync(userData.password, 10);
      
      const result = await db.run(`
        INSERT INTO users (username, password_hash, email, role) VALUES (?, ?, ?, ?)
      `, [
        userData.username,
        hashedPassword,
        userData.email,
        userData.role || 'operator'
      ]);
      
      return { user_id: result.lastInsertRowid };
    } catch (error) {
      throw error;
    }
  }

  // 根据用户名获取用户
  static async getByUsername(username) {
    try {
      return await db.get('SELECT * FROM users WHERE username = ?', [username]);
    } catch (error) {
      throw error;
    }
  }

  // 根据ID获取用户
  static async getById(id) {
    try {
      return await db.get('SELECT * FROM users WHERE user_id = ?', [id]);
    } catch (error) {
      throw error;
    }
  }

  // 获取所有用户
  static async getAll() {
    try {
      return await db.all('SELECT * FROM users');
    } catch (error) {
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
      const result = await db.run('UPDATE users SET email = ? WHERE user_id = ?', [userData.email, id]);
      return { changes: result.changes };
    } catch (error) {
      throw error;
    }
  }

  // 更新密码
  static async updatePassword(id, newPassword) {
    try {
      const hashedPassword = bcrypt.hashSync(newPassword, 10);
      const result = await db.run('UPDATE users SET password_hash = ? WHERE user_id = ?', [hashedPassword, id]);
      return { changes: result.changes };
    } catch (error) {
      throw error;
    }
  }
}

module.exports = User;