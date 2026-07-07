# 铁路落石检测系统
吉利学院，电子信息工程，实践项目。

## 介绍
铁路落石检测系统是一个基于激光雷达技术的监控系统，用于实时检测铁路轨道上的潜在落石威胁。系统由硬件层（MCU设备）、服务器层（Node.js后端）和Web客户端层（React前端）组成。

## 软件架构
- **硬件层**：MCU设备、激光雷达传感器和摄像头
- **服务器层**：基于Node.js的后端，使用SQLite数据库
- **Web客户端层**：基于React的前端，用于系统管理和监控

## 目录结构
```
railway-rockfall-detection/
├── code/             # 代码目录
│   ├── server/       # Node.js服务器代码
│   └── client/       # React客户端代码
│   └── MCU/          # MCU端代码
├── doc/              # 文档目录
│   ├── design.md     # 设计文档
│   └── requirement.md # 需求文档
├── extern/           
│   └── 雷达相关的参考库
│   └── 实验性代码
├── .gitignore
├── LICENSE
└── README.md
```

## 安装教程

### 前置要求

#### 安装 Node.js 和 npm

1. **下载 Node.js**
   - 访问 [Node.js 官方网站](https://nodejs.org/zh-cn/download/)
   - 下载并安装 LTS 版本（推荐 18.0+）
   - 按照安装向导完成安装

2. **验证安装**
   ```bash
   # 检查 Node.js 版本
   node -v
   
   # 检查 npm 版本
   npm -v
   如果执行npm版本的错误如下：
   无法加载文件 D:\Program Files\Node js\npm.ps1，因为在此系统上禁止运行脚本。有关详细信息，请参阅 https:/go.microsoft.com/fwlink/?LinkID=135170 中的 about_Execution_Policies。
   请参考下面命令永久更改系统执行策略：
   1.以管理员身份打开PowerShell
   2.运行如下命令：
   Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope LocalMachine

3. **更新 npm（可选）**
   ```bash
   npm install -g npm@latest
   ```

### 1. 服务器端安装

#### 1.1 安装依赖
```bash
# 进入服务器目录
cd code/server

# 安装依赖
npm install
```

#### 1.2 启动服务器
```bash
# 开发模式
npm run dev

# 生产模式
npm start
```
执行完npm start成功后，命令行终端窗口不要关闭

API调试窗口如下:
http://localhost:8000/api-docs

### 2. 客户端安装
另外新建一个命令行终端窗口：
#### 2.1 安装依赖
```bash
# 进入客户端目录
cd code/client

# 安装依赖
npm install
```

#### 2.2 启动客户端
```bash
# 开发模式
npm run dev

```

客户端默认运行在 `http://localhost:5173`

## 使用说明

### 1. 登录系统
- 打开浏览器，访问 `http://localhost:5173`
- 使用默认管理员账号登录：
  - 用户名：admin
  - 密码：admin123

### 2. 系统功能
- **仪表盘**：查看系统状态概览，包括设备状态和最近的检测事件
- **设备管理**：查看、编辑和删除设备
- **检测记录**：查看所有检测事件，包括事件详情和处理状态

进入“设备配置”，新增设备，其中需要填写的参数如下：
- 设备名称：本地为MCU的命名
- 上行线/下行线：表示雷达监测的成渝铁路的方向，上行为成都到重庆，下行行为重庆到成都，可以默认
- 里程:表示雷达距离监测铁路起始站的距离，需要根据实际情况填写，单位为米
- 设备参数(雷达姿态标定时测量出的实际参数)，请参照标定说明文档（在共享文件：https://www.kdocs.cn/l/ceOEeF94q274 详细设计方案最后一部分）
- 添加设备成功后，会在设备配置页面出现设备相关信息
**请注意**：设备ID和设备PIN码后续将用于MCU和服务器进行通信


### 3. API文档
服务器提供了完整的API文档，可通过以下地址访问：
```
http://localhost:8000/api-docs
```

### 4. 设备注册
MCU设备可以通过以下API端点注册：
```
POST http://localhost:8000/api/devices/register
```

参数：
- device_name: 设备名称
- railway_location: 铁路位置（默认：成渝铁路）
- railway_direction: 铁路方向（默认：下行线）
- distance_from_reference: 距离参考点的距离

## 技术栈

### 服务器端
- Node.js 18.0+
- Express.js
- SQLite
- JWT认证
- Socket.io（WebSocket实时通信）
- Swagger/OpenAPI（API文档）

### 客户端
- React 18+
- Redux Toolkit（状态管理）
- React Router（路由）
- Axios（HTTP请求）
- Socket.io-client（WebSocket客户端）
- Tailwind CSS（样式）

## 注意事项
- 确保Node.js版本不低于14.0
- 服务器和客户端需要在不同的端口运行
- 首次运行时，服务器会自动创建SQLite数据库和默认管理员账号
- 设备位置格式："位于成渝铁路，下行线，xxxx米处"

## 故障排除

### 1. 服务器启动失败
- 检查端口是否被占用
- 检查依赖是否正确安装
- 查看控制台错误信息

### 2. 客户端无法连接服务器
- 检查服务器是否运行
- 检查服务器地址和端口是否正确
- 检查网络连接

### 3. 设备注册失败
- 检查设备信息是否正确
- 检查网络连接
- 查看服务器日志

## 许可证
MIT License