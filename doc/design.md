# 铁路落石检测系统设计文档

## 1. 引言

### 1.1 文档目的
本文档概述了铁路落石检测系统的技术架构和实现细节。它作为开发人员和利益相关者理解系统组件、交互和实现方法的蓝图。

### 1.2 系统概述
铁路落石检测系统旨在使用激光雷达技术监控铁路轨道上的潜在落石。该系统由三个主要组件组成：
1. **硬件层**：MCU设备、激光雷达传感器和摄像头
2. **服务器层**：基于Node.js的后端，使用SQLite数据库
3. **Web客户端层**：基于React的前端，用于系统管理和监控

## 2. 系统架构

### 2.1 总体架构
系统采用分层架构设计，硬件、服务器和客户端组件之间有明确的职责分离。

```
+------------------+
|  Web Client Layer  |
|  (React Frontend)   |
+------------------+
         |
         v
+------------------+
|   Server Layer     |
|  (Node.js/SQLite)  |
+------------------+
         |
         v
+------------------+
|  Hardware Layer    |
| (MCU/Lidar/Camera) |
+------------------+
```

### 2.2 组件交互
1. **硬件到服务器**：检测结果和图像的实时数据传输
2. **服务器到硬件**：设备控制的命令传输
3. **服务器到Web客户端**：数据同步和警告通知
4. **Web客户端到服务器**：用户命令和配置请求

## 3. 硬件层设计

### 3.1 MCU设备

#### 3.1.1 硬件规格
- **微控制器**：STM32N647
- **处理能力**：Cortex-M33内核，180 MHz
- **内存**：1MB闪存，384KB SRAM
- **连接性**：WiFi/以太网用于服务器通信
- **电源**：太阳能供电，带电池备份
- **外设**：UART、SPI、I2C、以太网MAC
- **工作温度**：-40°C至125°C

#### 3.1.2 软件架构
- **固件**：Keil，集成FreeRTOS
- **RTOS**：FreeRTOS用于任务调度和资源管理
- **数据处理模块**：处理激光雷达数据分析以检测落石（FreeRTOS任务）
- **AI模块**：执行图像识别以验证落石检测（FreeRTOS任务）
- **通信模块**：管理服务器连接和数据传输（FreeRTOS任务）
- **摄像头控制模块**：控制摄像头触发和图像捕获（FreeRTOS任务）
- **命令执行模块**：处理和执行服务器命令（FreeRTOS任务）
- **心跳模块**：与服务器保持定期连接（FreeRTOS任务）
- **安全模块**：处理认证和数据加密

#### 3.1.3 核心功能
1. **激光雷达数据处理**：检测铁路轨道区域变化的算法
2. **摄像头触发**：当检测到落石时激活摄像头
3. **AI图像识别**：执行图像识别以验证落石检测
4. **图像上传**：将捕获的图像发送到服务器
5. **命令执行**：执行来自服务器的远程命令
6. **心跳传输**：向服务器发送定期状态更新

#### 3.1.4 FreeRTOS配置

##### 3.1.4.1 任务优先级
| 任务 | 优先级 | 堆栈大小 | 描述 |
|------|----------|------------|-------------|
| **数据处理任务** | 高 (4) | 2048字节 | 处理实时激光雷达数据 |
| **AI验证任务** | 高 (3) | 4096字节 | 执行落石验证的图像识别 |
| **通信任务** | 中 (2) | 3072字节 | 管理服务器通信 |
| **摄像头控制任务** | 中 (2) | 1024字节 | 控制摄像头操作 |
| **命令执行任务** | 中 (2) | 1024字节 | 处理服务器命令 |
| **心跳任务** | 低 (1) | 512字节 | 维护服务器连接 |

##### 3.1.4.2 内存管理
- **堆配置**：FreeRTOS heap_4用于动态内存分配
- **内存保护**：启用MPU（内存保护单元）用于任务隔离
- **堆栈溢出保护**：为所有任务启用

##### 3.1.4.3 任务间通信
- **队列**：用于任务间的数据传输
- **信号量**：用于资源同步
- **事件组**：用于任务协调

##### 3.1.4.4 系统时钟
- **时钟频率**：1000 Hz（1ms时钟周期）
- **调度器**：带时间分片的抢占式调度器

#### 3.1.5 通信接口

##### 3.1.5.1 服务器通信
- **协议**：HTTP
- **认证**：Bearer令牌（设备特定的JWT）
- **数据格式**：`application/x-www-form-urlencoded`（轻量级表单数据）
- **轮询间隔**：可配置，正常操作默认5秒
- **快速命令传递**：为关键命令实现长轮询（超时25秒）


##### 3.1.5.5 错误处理
- **连接错误**：使用指数退避重试
- **认证错误**：如果令牌过期，重新注册设备
- **服务器错误**：在本地存储数据并稍后重试
- **超时处理**：为不同操作配置适当的超时

##### 3.1.5.6 数据存储
- **本地缓冲区**：当服务器不可用时存储检测数据和图像
- **缓冲区大小**：基于可用内存可配置
- **缓冲区管理**：FIFO队列，当满时丢弃最旧数据

### 3.2 激光雷达传感器

#### 3.2.1 规格
- **型号**：乐动D800 STL27L
- **类型**：飞行时间（ToF）激光雷达
- **范围**：0.1m至80m
- **精度**：±2cm
- **视场角**：水平120°，垂直30°
- **扫描速率**：10Hz
- **功耗**：<5W
- **输出**：点云数据
- **接口**：UART/USB

#### 3.2.2 集成
- **连接**：通过串行接口（UART）连接到MCU
- **数据格式**：带XYZ坐标的点云数据
- **校准**：工厂校准，具有定期重新校准能力
- **安装**：带稳定安装支架的防风雨外壳

### 3.3 摄像头

#### 3.3.1 规格
- **分辨率**：最低5MP
- **触发方式**：通过MCU的电子触发
- **图像格式**：JPEG
- **视场角**：水平90°
- **低光性能**：支持夜间操作的IR功能

#### 3.3.2 集成
- **连接**：USB或串行接口连接到MCU
- **电源控制**：MCU控制的电源管理
- **图像传输**：通过MCU直接上传到服务器

## 4. 服务器层设计

### 4.1 技术栈
- **语言**：Node.js 14.0+
- **Web框架**：Express.js
- **数据库**：SQLite（使用sqlite3或better-sqlite3模块）
- **认证**：基于JWT（使用jsonwebtoken模块）
- **文件存储**：本地文件系统用于图像
- **API文档**：Swagger/OpenAPI（使用swagger-ui-express和openapi-jsdoc模块）
- **其他模块**：
  - **cors**：处理跨域请求
  - **multer**：处理文件上传
  - **bcrypt**：密码哈希
  - **socket.io**：WebSocket实时通信

### 4.2 数据库架构

#### 4.2.1 设备表
| 字段名 | 数据类型 | 描述 |
|------------|-----------|-------------|
| device_id | INTEGER | 主键 |
| device_name | TEXT | 设备名称 |
| device_ip | TEXT | 设备IP地址 |
| railway_location | TEXT | 铁路名称（例如，"成渝铁路"） |
| railway_direction | TEXT | 铁路线路方向（"上行线"或"下行线"） |
| distance_from_reference | REAL | 距参考点的距离（米） |
| left_boundary_distance | REAL | 左侧轨道边界距离（m） |
| left_boundary_angle | REAL | 左侧轨道边界角度（度） |
| right_boundary_distance | REAL | 右侧轨道边界距离（m） |
| right_boundary_angle | REAL | 右侧轨道边界角度（度） |
| status | TEXT | 在线/离线状态 |
| last_heartbeat | TIMESTAMP | 最后通信时间 |
| registered_at | TIMESTAMP | 注册时间戳 |

#### 4.2.2 检测事件表
| 字段名 | 数据类型 | 描述 |
|------------|-----------|-------------|
| event_id | INTEGER | 主键 |
| device_id | INTEGER | 外键，关联到设备表 |
| event_time | TIMESTAMP | 检测时间戳 |
| severity | INTEGER | 1-5级严重程度 |
| status | TEXT | 事件状态（活动/已解决） |
| description | TEXT | 事件描述 |
| image_path | TEXT | 捕获图像的路径 |

#### 4.2.3 用户表
| 字段名 | 数据类型 | 描述 |
|------------|-----------|-------------|
| user_id | INTEGER | 主键 |
| username | TEXT | 用户登录名 |
| password_hash | TEXT | 哈希密码 |
| email | TEXT | 用户邮箱 |
| role | TEXT | 用户角色（admin/operator） |
| created_at | TIMESTAMP | 账户创建时间 |

#### 4.2.4 命令表
| 字段名 | 数据类型 | 描述 |
|------------|-----------|-------------|
| command_id | INTEGER | 主键 |
| device_id | INTEGER | 外键，关联到设备表 |
| command_type | TEXT | 命令类型 |
| command_data | TEXT | 命令参数 |
| status | TEXT | 命令状态（待处理/已发送/已执行） |
| created_at | TIMESTAMP | 命令创建时间 |
| executed_at | TIMESTAMP | 命令执行时间 |

### 4.3 API端点

#### 4.3.1 Web客户端API

##### 4.3.1.1 设备管理API
- `POST /api/devices/register` - 注册新MCU设备
  - **头部**：`Authorization: Bearer {user_token}`
  - **请求格式**：`application/json`
  - **请求主体**：`{"device_name": "string", "railway_location": "成渝铁路", "railway_direction": "下行线", "distance_from_reference": 1234.5, "left_boundary_distance": 5.0, "left_boundary_angle": 15.0, "right_boundary_distance": 5.0}`
  - **参数说明**：所有字段均为必填，不允许为空
  - **响应**：`{"success": true, "device_id": "number", "device_name": "string", "device_pincode": "string"}`
  - **说明**：设备名、device_id、device_pincode后续不允许修改。device_pincode根据设备名和device_id加密生成。注册成功后，以上信息均需要显示给用户。
- `GET /api/devices` - 获取所有设备及其状态
  - **头部**：`Authorization: Bearer {user_token}`
  - **响应**：`[{"device_id": "string", "device_name": "string", "location": "位于成渝铁路，下行线，1234.5米处", "railway_location": "成渝铁路", "status": "online/offline", "last_heartbeat": "timestamp"}]`
- `GET /api/devices/{id}` - 获取特定设备详细信息
  - **头部**：`Authorization: Bearer {user_token}`
  - **响应**：`{"device_id": "string", "device_name": "string", "location": "位于成渝铁路，下行线，1234.5米处", "railway_location": "成渝铁路", "railway_direction": "下行线", "distance_from_reference": 1234.5, "left_boundary_distance": 5.0, "left_boundary_angle": 15.0, "right_boundary_distance": 5.0, "right_boundary_angle": -15.0, "status": "online/offline", "last_heartbeat": "timestamp", "hardware_version": "string", "firmware_version": "string"}`
- `PUT /api/devices/{id}` - 更新设备信息
  - **头部**：`Authorization: Bearer {user_token}`
  - **请求主体**：`{"device_name": "string", "railway_location": "成渝铁路", "railway_direction": "下行线", "distance_from_reference": 1234.5, "left_boundary_distance": 5.0, "left_boundary_angle": 15.0, "right_boundary_distance": 5.0, "right_boundary_angle": -15.0}`
  - **响应**：`{"success": true, "device": {"location": "位于成渝铁路，下行线，1234.5米处", ...}}`
- `DELETE /api/devices/{id}` - 移除设备
  - **头部**：`Authorization: Bearer {user_token}`
  - **响应**：`{"success": true}`

##### 4.3.1.2 检测数据API
- `GET /api/detections` - 获取所有检测事件
  - **头部**：`Authorization: Bearer {user_token}`
  - **查询参数**：`?limit=10&offset=0&status=active`
  - **响应**：`[{"event_id": "string", "device_id": "string", "event_time": "timestamp", "severity": 3, "status": "active", "description": "Rockfall detected", "image_path": "string"}]`
- `GET /api/detections/{id}` - 获取特定检测详细信息
  - **头部**：`Authorization: Bearer {user_token}`
  - **响应**：`{"event_id": "string", "device_id": "string", "event_time": "timestamp", "severity": 3, "status": "active", "description": "Rockfall detected", "image_path": "string", "device_name": "string", "location": "string"}`
- `GET /api/detections/device/{device_id}` - 获取设备的检测事件
  - **头部**：`Authorization: Bearer {user_token}`
  - **查询参数**：`?start_time=timestamp&end_time=timestamp`
  - **响应**：`[{"event_id": "string", "event_time": "timestamp", "severity": 3, "status": "active", "description": "Rockfall detected"}]`
- `GET /api/detections/filter` - 按时间范围、严重程度等过滤检测事件
  - **头部**：`Authorization: Bearer {user_token}`
  - **查询参数**：`?start_time=timestamp&end_time=timestamp&severity_min=2&status=active`
  - **响应**：`[{"event_id": "string", "device_id": "string", "event_time": "timestamp", "severity": 3, "status": "active", "description": "Rockfall detected"}]`

##### 4.3.1.3 图像管理API
- `GET /api/images/{id}` - 通过ID获取图像
  - **头部**：`Authorization: Bearer {user_token}`
  - **响应**：图像文件（JPEG）
- `GET /api/images/detection/{detection_id}` - 获取检测事件的图像
  - **头部**：`Authorization: Bearer {user_token}`
  - **响应**：`[{"image_id": "string", "image_path": "string", "timestamp": "string"}]`

##### 4.3.1.4 命令API
- `POST /api/commands` - 向设备发送命令
  - **头部**：`Authorization: Bearer {user_token}`
  - **请求主体**：`{"device_id": "string", "command_type": "camera_trigger", "command_data": {"duration": 5000}}`
  - **响应**：`{"success": true, "command_id": "string"}`
- `GET /api/commands/{id}` - 获取命令状态
  - **头部**：`Authorization: Bearer {user_token}`
  - **响应**：`{"command_id": "string", "device_id": "string", "command_type": "camera_trigger", "status": "executed", "created_at": "timestamp", "executed_at": "timestamp"}`
- `GET /api/commands/device/{device_id}` - 获取设备的命令
  - **头部**：`Authorization: Bearer {user_token}`
  - **查询参数**：`?status=pending`
  - **响应**：`[{"command_id": "string", "command_type": "camera_trigger", "status": "pending", "created_at": "timestamp"}]`

##### 4.3.1.5 用户管理API
- `POST /api/auth/login` - 用户登录
  - **请求主体**：`{"username": "string", "password": "string"}`
  - **响应**：`{"success": true, "user_id": "string", "username": "string", "token": "string", "role": "admin/operator"}`
- `POST /api/auth/register` - 用户注册
  - **请求主体**：`{"username": "string", "password": "string", "email": "string", "role": "operator"}`
  - **响应**：`{"success": true, "user_id": "string"}`
- `POST /api/auth/logout` - 用户注销
  - **头部**：`Authorization: Bearer {user_token}`
  - **响应**：`{"success": true}`
- `GET /api/users` - 获取所有用户（仅限管理员）
  - **头部**：`Authorization: Bearer {user_token}`
  - **响应**：`[{"user_id": "string", "username": "string", "email": "string", "role": "admin/operator", "created_at": "timestamp"}]`
- `GET /api/users/{id}` - 获取用户资料
  - **头部**：`Authorization: Bearer {user_token}`
  - **响应**：`{"user_id": "string", "username": "string", "email": "string", "role": "admin/operator", "created_at": "timestamp"}`
- `PUT /api/users/{id}` - 更新用户资料
  - **头部**：`Authorization: Bearer {user_token}`
  - **请求主体**：`{"email": "string"}`
  - **响应**：`{"success": true, "user": {...}}`
- `PUT /api/users/{id}/password` - 更改密码
  - **头部**：`Authorization: Bearer {user_token}`
  - **请求主体**：`{"old_password": "string", "new_password": "string"}`
  - **响应**：`{"success": true}`

#### 4.3.2 MCU设备API

##### 4.3.2.1 设备管理API

- `POST /api/mcu/devices/connect` - 连接服务器并获取认证令牌
  - **请求格式**：`application/x-www-form-urlencoded`
  - **表单字段**：`device_id`、`device_pincode`
  - **响应**：`device_auth_token|railway_location|railway_direction|distance_from_reference|left_boundary_distance|left_boundary_angle|right_boundary_distance`（文本格式）
- `POST /api/mcu/devices/{id}/heartbeat` - 更新设备心跳
  - **头部**：`Authorization: Bearer {device_auth_token}`
  - **请求格式**：`application/x-www-form-urlencoded`
  - **表单字段**：`status`、`signal_strength`、`firmware_version`
  - **响应**：`commands_pending`（文本格式）
- `GET /api/mcu/devices/{id}/commands` - 获取设备的待执行命令
  - **头部**：`Authorization: Bearer {device_auth_token}`
  - **响应**：命令字符串列表，每行一个命令（文本格式）

##### 4.3.2.2 检测数据API
- `POST /api/mcu/detections` - 发送检测结果
  - **头部**：`Authorization: Bearer {device_auth_token}`
  - **请求格式**：`application/x-www-form-urlencoded`
  - **表单字段**：`device_id`、`event_time`、`severity`、`description`、`image_ids`（逗号分隔）
  - **响应**：`event_id`（文本格式）

##### 4.3.2.3 图像管理API
- `POST /api/mcu/uploads/image` - 上传检测图像
  - **头部**：`Authorization: Bearer {device_auth_token}, Content-Type: multipart/form-data`
  - **表单数据**：`image: file, device_id: string, timestamp: string`
  - **响应**：`image_id|image_path`（文本格式）

##### 4.3.2.4 命令API
- `POST /api/mcu/commands/{id}/execute` - 标记命令为已执行
  - **头部**：`Authorization: Bearer {device_auth_token}`
  - **请求格式**：`application/x-www-form-urlencoded`
  - **表单字段**：`status`、`execution_result`
  - **响应**：`OK`（文本格式）

### 4.4 API文档

#### 4.4.1 Swagger集成
- **Express.js实现**：使用swagger-ui-express和openapi-jsdoc模块在`/api-docs`端点实现Swagger UI
- **OpenAPI规范**：使用JSDoc注释自动生成
- **交互式测试**：允许用户直接从Swagger UI测试API端点

#### 4.4.2 Swagger UI功能
- **端点文档**：所有API端点的综合文档
- **请求/响应示例**：每个端点的示例请求和响应
- **认证支持**：受保护端点的JWT令牌输入
- **参数验证**：请求参数的自动验证
- **响应代码**：所有可能的HTTP响应代码的文档

#### 4.4.3 访问控制
- **公共访问**：Swagger UI无需认证即可访问
- **API测试**：测试受保护端点需要有效的JWT令牌
- **生产模式**：为了安全，生产环境中可以禁用Swagger UI

### 4.5 服务器逻辑

#### 4.5.1 实时数据处理
- **检测处理器**：处理传入的检测事件并存储到数据库
- **图像处理器**：接收和存储图像，与检测事件关联
- **心跳处理器**：基于心跳信号更新设备状态

#### 4.5.2 命令处理
- **命令队列**：管理设备的待处理命令
- **命令传递**：确保命令可靠传输到设备
- **执行验证**：确认命令执行状态

#### 4.5.3 通知系统
- **WebSocket服务器**：向Web客户端提供实时通知
- **警报生成器**：基于检测严重程度创建警报
- **通知过滤器**：向适当的用户传递相关通知

#### 4.5.4 WebSocket接口

##### 4.5.4.1 连接建立
- **端点**：`ws://{server_address}/ws/notifications`
- **头部**：`Authorization: Bearer {user_token}`
- **连接生命周期**：在用户会话期间保持持久连接

##### 4.5.4.2 消息格式

**服务器到客户端消息：**

1. **检测警报**
   ```json
   {
     "type": "detection_alert",
     "data": {
       "event_id": "string",
       "device_id": "string",
       "device_name": "string",
       "location": "string",
       "event_time": "timestamp",
       "severity": 3,
       "description": "Rockfall detected",
       "image_url": "string"
     }
   }
   ```

2. **设备状态更新**
   ```json
   {
     "type": "device_status",
     "data": {
       "device_id": "string",
       "device_name": "string",
       "status": "online/offline",
       "last_heartbeat": "timestamp"
     }
   }
   ```

3. **命令执行状态**
   ```json
   {
     "type": "command_status",
     "data": {
       "command_id": "string",
       "device_id": "string",
       "command_type": "camera_trigger",
       "status": "executed",
       "executed_at": "timestamp"
     }
   }
   ```

4. **系统通知**
   ```json
   {
     "type": "system_notification",
     "data": {
       "message": "System maintenance scheduled",
       "severity": "info",
       "timestamp": "string"
     }
   }
   ```

##### 4.5.4.3 重连策略
- **自动重连**：Web客户端在连接丢失时应尝试重连
- **退避策略**：重连尝试的指数退避
- **消息队列**：服务器在短暂断开连接期间维护待处理通知

#### 4.5.5 命令传递接口

##### 4.5.5.1 命令轮询
- **端点**：`GET /api/devices/{id}/commands`
- **头部**：`Authorization: Bearer {device_auth_token}`
- **查询参数**：`?mode=long`（用于长轮询）
- **响应**：
  - 正常模式：带命令的简单文本格式
  - 长模式：服务器保持连接直到有命令可用或超时
- **超时**：长轮询25秒
- **快速路径**：关键命令（如警报确认）优先立即传递

##### 4.5.5.2 命令执行确认
- **端点**：`POST /api/commands/{id}/execute`
- **头部**：`Authorization: Bearer {device_auth_token}`
- **请求主体**：`{"status": "executed", "execution_result": "success"}`
- **响应**：`{"success": true}`

##### 4.5.5.3 快速命令传递
- **实现**：带服务器端事件通知的长轮询
- **响应时间**：关键命令<2秒
- **优先级**：警报确认命令获得最高优先级
- **可扩展性**：处理最多100个并发长轮询连接

#### 4.5.6 设备注册与配置流程

##### 4.5.6.1 Web客户端注册新MCU设备流程
1. **用户登录**：Web客户端用户登录系统，获取认证令牌（token）
2. **用户操作**：Web客户端用户填写设备注册表单，包括设备名称、铁路位置、铁路方向、里程、边界参数等信息，所有字段不允许为空
3. **API调用**：Web客户端发送`POST /api/devices/register`请求到服务器，携带认证令牌
4. **服务器处理**：
   - 验证请求参数
   - 生成唯一的`device_id`
   - 根据设备名和device_id加密生成`device_pincode`
   - 创建设备记录到数据库
   - 构建设备位置描述
5. **响应返回**：服务器返回`device_id`、`device_name`和`device_pincode`给Web客户端
6. **用户记录**：Web客户端显示注册成功信息，并提示用户记录`device_id`、`device_name`和`device_pincode`，用于后续MCU设备的配置

##### 4.5.6.2 MCU设备连接与配置流程
1. **MCU启动**：MCU设备通电启动，进入初始化状态
2. **设备配置**：MCU设备读取本地存储的`device_id`和`device_auth_token`
3. **连接服务器**：
   - 如果本地没有存储`device_auth_token`，MCU设备进入连接模式
   - MCU设备发送`POST /api/mcu/devices/connect`请求到服务器，携带`device_id`和`device_pincode`（用户手动配置）
   - 服务器验证`device_id`和`device_pincode`是否匹配
   - 服务器生成`device_auth_token`
   - 服务器返回`device_auth_token`和设备配置参数给MCU设备
   - MCU设备存储`device_auth_token`到本地
4. **应用配置**：
   - MCU设备应用返回的配置参数，初始化传感器参数
5. **建立连接**：
   - MCU设备发送`POST /api/mcu/devices/{id}/heartbeat`请求到服务器，携带`device_auth_token`
   - 服务器更新设备状态为`online`
   - 服务器返回待处理命令数量
6. **正常运行**：
   - MCU设备开始正常运行，定期发送心跳
   - MCU设备定期轮询获取待执行命令
   - MCU设备在检测到落石时发送检测结果和图像

##### 4.5.6.3 配置更新流程
1. **用户登录**：Web客户端用户登录系统，获取认证令牌（token）
2. **用户操作**：Web客户端用户修改设备配置信息（不包括设备名、device_id、device_pincode）
3. **API调用**：Web客户端发送`PUT /api/devices/{id}`请求到服务器，携带认证令牌
4. **服务器处理**：
   - 验证请求参数
   - 更新设备配置到数据库
   - 生成配置更新命令
5. **命令传递**：
   - 服务器将配置更新命令添加到设备的命令队列
   - MCU设备下次轮询时获取到配置更新命令
   - MCU设备执行配置更新命令，应用新配置
   - MCU设备发送命令执行确认到服务器
6. **状态同步**：服务器更新设备状态，Web客户端实时显示更新后的配置信息

## 5. Web客户端层设计

### 5.1 技术栈
- **框架**：React 18+
- **状态管理**：Redux Toolkit
- **路由**：React Router
- **UI组件**：Material-UI或Ant Design（支持中文）
- **HTTP客户端**：Axios
- **WebSocket客户端**：Socket.io-client
- **认证**：基于JWT，带令牌刷新
- **错误处理**：全面的错误边界和错误消息
- **语言**：中文（简体）
  - **UI文本**：所有界面元素为中文
  - **错误消息**：中文错误消息
  - **文档**：中文工具提示和帮助文本

### 5.1.1 WebSocket客户端实现
- **连接管理**：带有自动重连的持久WebSocket连接
- **消息处理**：不同消息类型的专用处理器
- **状态同步**：基于WebSocket消息更新Redux存储
- **重连策略**：带最大重试次数的指数退避
- **令牌认证**：WebSocket握手期间传递JWT令牌

### 5.1.2 HTTP客户端配置
- **基础URL**：可配置的API端点
- **请求拦截器**：向请求添加认证令牌
- **响应拦截器**：处理常见错误响应
- **超时设置**：不同请求类型的可配置超时
- **错误处理**：API请求的统一错误处理

### 5.2 用户界面

#### 5.2.1 全局UI元素
- **Logo**：吉利学院logo在所有页面的头部突出显示
  - **位置**：头部左上角
  - **来源**：来自`https://www.guc.edu.cn/`的官方logo
  - **大小**：响应式，约80px高度
- **项目名称**："铁路落石检测系统"在头部突出显示
  - **位置**：头部中央，logo旁边
  - **字体大小**：桌面端20px
  - **字体粗细**：粗体
- **头部**：包含logo和项目名称的所有页面一致头部
- **页脚**：包含"吉利学院"的版权信息

#### 5.2.2 登录页面
- **组件**：吉利学院logo、项目名称"铁路落石检测系统"、用户名输入、密码输入、登录按钮、注册链接
- **布局**：垂直居中，顶部有logo和项目名称
- **功能**：表单验证、错误处理、加载状态

#### 5.2.3 仪表板页面
- **组件**：带logo和项目名称的头部、设备状态卡片、系统概览指标、警告通知
- **功能**：实时更新、设备过滤、快速操作按钮

#### 5.2.4 检测历史页面
- **组件**：带logo和项目名称的头部、事件列表表格、图像库、过滤控件
- **功能**：分页、排序、事件详情模态框

#### 5.2.5 警告通知页面
- **组件**：带logo和项目名称的头部、活动警报列表、历史警报时间线、警报严重程度指示器
- **功能**：警报确认、警报过滤

#### 5.2.6 设备配置页面
- **组件**：
  - 带logo和项目名称的头部
  - 设备列表
  - 配置表单，包含以下字段：
    - **Railway Location**：下拉选择，默认"成渝铁路"
    - **Railway Direction**：下拉选择，选项为"上行线"和"下行线"
    - **Distance from Reference**：距离（米）的数字输入
    - **Device Name**：设备标识符的文本输入
    - **Device Parameters**：
      - **左侧近轨边界** (Left Track Boundary)：
        - **距离(m)** (Distance)：数字输入
        - **偏角(度)** (Angle)：数字输入
      - **右侧近轨边界** (Right Track Boundary)：
        - **距离(m)** (Distance)：数字输入
        - **偏角(度)** (Angle)：数字输入
  - 命令发送器
- **功能**：
  - 实时配置更新
  - 命令历史
  - 所有配置字段的表单验证
  - 铁路位置的默认值（"成渝铁路"）
  - 基于铁路位置、方向和距离的自动位置字符串生成
  - 位置格式："位于成渝铁路，下行线，xxxx米处"

### 5.3 用户流程

#### 5.3.1 正常操作流程
1. 用户登录Web客户端
2. 用户查看仪表板了解系统状态
3. 用户监控检测事件和警告
4. 用户根据需要响应警报

#### 5.3.2 设备管理流程
1. 用户导航到设备配置页面
2. 用户选择目标设备
3. 用户调整设备参数
4. 系统将配置发送到服务器
5. 服务器将配置转发到设备

#### 5.3.3 警报响应流程
1. 系统检测到落石并生成警报
2. Web客户端接收实时通知
3. 用户查看警报详情和图像
4. 用户根据需要向设备发送适当的命令
5. 系统更新警报状态

## 6. 数据流图

### 6.1 落石检测流程
```
Lidar Sensor → MCU Data Processing → Rockfall Detected → Camera Trigger → Image Capture → AI Verification → Data Transmission to Server → Server Storage → Web Client Notification
```

### 6.2 命令执行流程
```
Web Client → Server Command Queue → Device Polling → Command Delivery → Command Execution → Status Update → Server Sync → Web Client Update
```

### 6.3 心跳流程
```
MCU → Heartbeat Packet → Server → Status Update → Database → Web Client Sync
```

## 7. 安全考虑

### 7.1 认证
- **设备认证**：硬件设备的唯一设备ID和共享密钥
- **用户认证**：Web客户端用户的JWT令牌
- **令牌过期**：带刷新机制的短期令牌

### 7.2 授权
- **基于角色的访问控制**：具有不同权限的管理员和操作员角色
- **设备访问控制**：用户只能访问他们有权管理的设备

### 7.3 数据保护
- **加密**：所有服务器-客户端通信使用HTTP（仅演示）
- **密码哈希**：用户密码存储使用bcrypt
- **敏感数据**：不存储不必要的敏感信息

### 7.4 网络安全
- **防火墙配置**：将设备通信限制为特定服务器端口
- **WiFi安全**：设备WiFi连接使用WPA2加密
- **网络隔离**：考虑为关键设备设置单独的网络

### 7.5 物理安全
- **防篡改保护**：硬件安装的物理安全措施
- **环境保护**：户外设备的防风雨外壳

## 8. 实施计划

### 8.1 开发阶段

#### 阶段1：硬件原型
- 选择并集成MCU、激光雷达传感器和摄像头
- 实现基本激光雷达数据处理
- 开发与服务器的通信协议

#### 阶段2：服务器后端
- 设置带有API端点的Node.js后端
- 实现数据库架构和数据模型
- 开发设备管理和数据处理逻辑

#### 阶段3：Web客户端
- 创建带有核心UI组件的React前端
- 实现用户认证和授权
- 开发实时通知系统

#### 阶段4：集成测试
- 测试端到端系统功能
- 验证检测准确性和可靠性
- 优化性能和安全性

#### 阶段5：部署
- 部署服务器基础设施
- 安装和配置硬件设备
- 培训用户系统操作

### 8.2 测试策略

#### 硬件测试
- **单元测试**：测试单个硬件组件
- **集成测试**：测试组件交互
- **现场测试**：在真实铁路环境中测试

#### 服务器测试
- **API测试**：验证所有API端点
- **数据库测试**：确保数据完整性和性能
- **负载测试**：在高设备数量下测试系统

#### Web客户端测试
- **UI测试**：验证用户界面功能
- **性能测试**：测试加载时间和实时更新

### 8.3 维护计划

#### 定期维护
- **固件更新**：MCU固件的定期更新
- **软件更新**：服务器和客户端软件的定期更新
- **硬件检查**：设备的定期物理检查

#### 故障排除
- **监控系统**：设备健康的持续监控
- **日志系统**：用于调试的全面日志记录
- **警报系统**：系统问题的主动警报

## 9. 雷达标定工具设计

### 9.1 工具概述
雷达标定工具是铁路落石检测系统的重要组成部分，用于校准2D激光雷达传感器的姿态和参数，确保其能够准确检测铁路轨道上的落石。该工具运行于Windows平台，提供直观的图形用户界面，帮助用户完成激光雷达的安装和校准过程。

### 9.2 技术栈
- **开发平台**：Windows
- **开发语言**：C++
- **GUI框架**：Qt
- **数据可视化**：Opencv

### 9.3 核心功能

#### 9.3.1 界面功能
- **串口选择**：下拉菜单选择连接激光雷达的串口
- **控制按钮**：开始、停止、数据采集、数据保存、数据回放
- **实时可视化**：显示激光雷达扫描的点云数据
- **参数配置**：调整激光雷达的扫描参数
- **校准界面**：显示铁轨和防区范围的可视化界面

#### 9.3.2 数据处理
- **点云数据采集**：从激光雷达获取原始扫描数据
- **数据过滤**：去除噪声和异常点
- **标识物识别**：识别现场放置的标识物
- **铁轨检测**：基于标识物确定铁轨位置
- **防区计算**：根据铁轨位置计算防区范围

#### 9.3.3 校准流程
1. **设备连接**：通过串口连接2D激光雷达到计算机
2. **参数设置**：配置串口参数
3. **数据采集**：开始采集激光雷达扫描数据
4. **标识物识别**：识别现场放置的标识物
5. **铁轨定位**：基于标识物确定铁轨的位置
6. **防区设置**：计算并设置防区范围
7. **姿态调整**：指导用户调整激光雷达姿态
8. **数据验证**：验证校准结果是否准确
9. **参数导出**：导出校准参数

### 9.4 界面设计
界面概念如图所示![alt text](image.png)
#### 9.4.1 主界面布局
- **顶部**：工具栏。包含串口选择、控制按钮和参数设置
- **中央**：数据可视化区域，显示激光雷达扫描数据和校准结果

#### 9.4.2 可视化界面
- **点云显示**：以2D方式显示激光雷达扫描的点云数据
- **铁轨标记**：在界面上标记识别出的铁轨位置
- **防区范围**：显示计算出的防区范围
- **坐标系统**：显示雷达坐标系。以雷达为中心的极化坐标
- **实时更新**：实时更新扫描数据和校准结果

### 9.5 校准算法

#### 9.5.1 标识物识别
- **特征提取**：从点云数据中提取标识物的特征
- **模式匹配**：使用模式匹配算法识别标识物
- **位置计算**：计算标识物的精确位置

#### 9.5.2 铁轨检测
- **位置确定**：确定两根铁轨的位置和方向

#### 9.5.3 防区计算
- **边界计算**：根据铁轨位置计算防区的左右边界
- **距离设置**：设置防区的距离范围
- **角度计算**：计算防区的角度范围


### 9.6 数据存储与导出

#### 9.6.1 数据格式
- **原始数据**：存储原始激光雷达扫描数据
- **校准数据**：存储校准参数和结果

## 10. 结论

### 10.1 系统优势
- **早期检测**：提供潜在落石的早期预警
- **准确监控**：高精度激光雷达技术确保可靠检测
- **实时响应**：即时警报和图像验证
- **远程管理**：基于Web的控制和监控
- **成本效益**：太阳能供电硬件降低运营成本
- **精确校准**：雷达标定工具确保激光雷达的准确安装和校准

### 10.2 未来增强
- **AI集成**：机器学习提高检测准确性
- **预测分析**：预测潜在落石风险
- **扩展覆盖**：额外传感器实现全面监控
- **移动应用**：用于移动监控的智能手机应用
- **自动校准**：开发自动校准功能，减少人工干预

### 10.3 成功标准
- **检测准确性**：落石检测准确率≥95%
- **响应时间**：从检测到警报≤5秒
- **系统可靠性**：正常条件下≥99%的正常运行时间
- **用户满意度**：铁路运营商的积极反馈
- **校准精度**：激光雷达校准误差≤1°

## 11. 附录

### 11.1 术语表
- **MCU**：微控制器单元
- **Lidar**：激光检测与测距
- **JWT**：JSON Web令牌
- **API**：应用程序编程接口
- **WebSocket**：实时通信协议

### 11.2 参考资料
- 需求文档：`d:\liujun\Lidar\railway-rockfall-detection\doc\requirement.md`
- 激光雷达传感器 datasheet：[制造商文档]
- MCU技术规格：[制造商文档]
- 摄像头技术规格：[制造商文档]

### 11.3 联系信息
- 系统架构师：[姓名]
- 硬件工程师：[姓名]
- 软件开发者：[姓名]
- 项目经理：[姓名]