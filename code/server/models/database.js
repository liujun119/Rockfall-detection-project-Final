const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const config = require('../config');

let db = null;

// 初始化数据库
async function initDatabase() {
  try {
    const SQL = await initSqlJs();
    
    // 尝试读取现有数据库文件
    let dbBuffer;
    const dbPath = path.resolve(__dirname, '..', config.database.path);
    
    try {
      if (fs.existsSync(dbPath)) {
        dbBuffer = fs.readFileSync(dbPath);
      }
    } catch (err) {
      console.error('Error reading database file:', err);
    }
    
    // 创建或加载数据库
    if (dbBuffer) {
      db = new SQL.Database(dbBuffer);
    } else {
      db = new SQL.Database();
    }
    
    console.log('Connected to the SQLite database.');
    
    // 创建设备表
    db.run(`
      CREATE TABLE IF NOT EXISTS devices (
        device_id INTEGER PRIMARY KEY AUTOINCREMENT,
        device_name TEXT NOT NULL,
        device_ip TEXT,
        railway_location TEXT NOT NULL DEFAULT '成渝铁路',
        railway_direction TEXT NOT NULL DEFAULT '下行线',
        distance_from_reference REAL NOT NULL DEFAULT 0.0,
        left_boundary_distance REAL NOT NULL DEFAULT 5.0,
        left_boundary_angle REAL NOT NULL DEFAULT 15.0,
        right_boundary_distance REAL NOT NULL DEFAULT 5.0,
        right_boundary_angle REAL NOT NULL DEFAULT -15.0,
        status TEXT DEFAULT 'offline',
        last_heartbeat TIMESTAMP,
        registered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        hardware_version TEXT,
        firmware_version TEXT,
        device_pincode TEXT
      )
    `);

    // 创建检测事件表
    db.run(`
      CREATE TABLE IF NOT EXISTS detections (
        event_id INTEGER PRIMARY KEY AUTOINCREMENT,
        device_id INTEGER NOT NULL,
        event_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        severity INTEGER NOT NULL,
        status TEXT DEFAULT 'active',
        description TEXT,
        image_path TEXT,
        FOREIGN KEY (device_id) REFERENCES devices (device_id)
      )
    `);

    // 创建用户表
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        user_id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        role TEXT DEFAULT 'operator',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 创建命令表
    db.run(`
      CREATE TABLE IF NOT EXISTS commands (
        command_id INTEGER PRIMARY KEY AUTOINCREMENT,
        device_id INTEGER NOT NULL,
        command_type TEXT NOT NULL,
        command_data TEXT,
        status TEXT DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        executed_at TIMESTAMP,
        FOREIGN KEY (device_id) REFERENCES devices (device_id)
      )
    `);

    // 创建默认管理员用户
    const bcrypt = require('bcryptjs');
    const adminPassword = bcrypt.hashSync('admin123', 10);
    
    // 强制删除并重新创建管理员用户
    db.exec('DELETE FROM users WHERE username = "admin"');
    db.exec(`INSERT INTO users (username, password_hash, email, role) VALUES ('admin', '${adminPassword}', 'admin@example.com', 'admin')`);
    console.log('Admin user created.');
    
    // 检查用户表中的所有用户
    const users = db.exec('SELECT * FROM users');
    if (users.length > 0 && users[0].values.length > 0) {
      console.log('Users in database:', users[0].values.length);
      console.log('First user:', users[0].values[0]);
    } else {
      console.log('No users in database.');
    }
    
    // 保存数据库到文件
    saveDatabase();
    
  } catch (error) {
    console.error('Error initializing database:', error);
  }
}

// 保存数据库到文件
function saveDatabase() {
  try {
    if (db) {
      const dbPath = path.resolve(__dirname, '..', config.database.path);
      const data = db.export();
      const buffer = Buffer.from(data);
      fs.writeFileSync(dbPath, buffer);
      // console.log('Database saved to file.');
    }
  } catch (error) {
    console.error('Error saving database:', error);
  }
}

// 包装数据库操作函数
class Database {
  // 执行SQL语句（无返回结果）
  static run(sql, params = []) {
    return new Promise((resolve, reject) => {
      try {
        // 处理参数化查询
        let processedSql = sql;
        if (params && params.length > 0) {
          for (const param of params) {
            let value;
            if (param === null || param === undefined) {
              value = 'NULL';
            } else if (typeof param === 'string') {
              value = `'${param.replace(/'/g, "''")}'`;
            } else {
              value = param;
            }
            processedSql = processedSql.replace(/\?/, value);
          }
        }
        
        // 使用exec方法执行SQL语句
        db.exec(processedSql);
        saveDatabase();
        
        // 获取最后插入的行ID
        const lastInsertRowid = db.exec('SELECT last_insert_rowid()')[0].values[0][0];
        resolve({ success: true, lastInsertRowid });
      } catch (error) {
        reject(error);
      }
    });
  }
  
  // 执行SQL语句（返回单个结果）
  static get(sql, params = []) {
    return new Promise((resolve, reject) => {
      try {
        // 使用exec方法执行查询
        const result = db.exec(sql);
        
        // 处理结果
        if (result.length > 0 && result[0].values.length > 0) {
          const row = result[0].values[0];
          const columns = result[0].columns;
          const rowObj = {};
          
          // 将结果转换为对象
          for (let i = 0; i < columns.length; i++) {
            rowObj[columns[i]] = row[i];
          }
          
          resolve(rowObj);
        } else {
          resolve(null);
        }
      } catch (error) {
        reject(error);
      }
    });
  }
  
  // 执行SQL语句（返回多个结果）
  static all(sql, params = []) {
    return new Promise((resolve, reject) => {
      try {
        // 使用exec方法执行查询
        const result = db.exec(sql);
        
        // 处理结果
        if (result.length > 0 && result[0].values.length > 0) {
          const rows = result[0].values;
          const columns = result[0].columns;
          const resultArray = [];
          
          // 将结果转换为对象数组
          for (const row of rows) {
            const rowObj = {};
            for (let i = 0; i < columns.length; i++) {
              rowObj[columns[i]] = row[i];
            }
            resultArray.push(rowObj);
          }
          
          resolve(resultArray);
        } else {
          resolve([]);
        }
      } catch (error) {
        reject(error);
      }
    });
  }
  
  // 执行SQL语句（返回迭代器）
  static each(sql, params = []) {
    return new Promise((resolve, reject) => {
      try {
        // 使用exec方法执行查询
        const result = db.exec(sql);
        
        // 处理结果
        if (result.length > 0 && result[0].values.length > 0) {
          const rows = result[0].values;
          const columns = result[0].columns;
          const resultArray = [];
          
          // 将结果转换为对象数组
          for (const row of rows) {
            const rowObj = {};
            for (let i = 0; i < columns.length; i++) {
              rowObj[columns[i]] = row[i];
            }
            resultArray.push(rowObj);
          }
          
          // 返回一个简单的迭代器
          let index = 0;
          const iterator = {
            next: () => {
              if (index < resultArray.length) {
                return { value: resultArray[index++], done: false };
              } else {
                return { done: true };
              }
            }
          };
          
          resolve(iterator);
        } else {
          // 返回一个空迭代器
          const iterator = {
            next: () => ({ done: true })
          };
          resolve(iterator);
        }
      } catch (error) {
        reject(error);
      }
    });
  }
}

// 初始化数据库
initDatabase();

// 导出数据库实例
module.exports = Database;