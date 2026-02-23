const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

async function checkUsers() {
  try {
    const SQL = await initSqlJs();
    
    // 读取数据库文件
    const dbPath = path.resolve(__dirname, 'database.db');
    let dbBuffer;
    
    if (fs.existsSync(dbPath)) {
      dbBuffer = fs.readFileSync(dbPath);
    } else {
      console.log('数据库文件不存在');
      return;
    }
    
    // 加载数据库
    const db = new SQL.Database(dbBuffer);
    
    // 查询所有用户
    const users = db.exec('SELECT * FROM users');
    console.log('数据库中的用户：');
    console.log(users);
    
    // 检查admin用户
    const adminResult = db.exec('SELECT * FROM users WHERE username = "admin"');
    const admin = adminResult[0]?.values[0] || null;
    console.log('\nAdmin用户原始数据：');
    console.log(adminResult);
    
    console.log('\nAdmin用户详情：');
    console.log(admin);
    
    if (admin) {
      console.log('\nAdmin用户的password_hash是否存在：', !!admin.password_hash);
      if (admin.password_hash) {
        console.log('password_hash长度：', admin.password_hash.length);
      }
    }
    
  } catch (error) {
    console.error('错误：', error);
  }
}

checkUsers();