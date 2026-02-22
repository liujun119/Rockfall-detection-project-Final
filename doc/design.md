# Railway Rockfall Detection System Design Document

## 1. Introduction

### 1.1 Document Purpose
This design document outlines the technical architecture and implementation details for the Railway Rockfall Detection System. It serves as a blueprint for developers and stakeholders to understand the system components, interactions, and implementation approach.

### 1.2 System Overview
The Railway Rockfall Detection System is designed to monitor railway tracks for potential rockfalls using lidar technology. The system consists of three main components:
1. **Hardware Layer**: MCU device, lidar sensor, and camera
2. **Server Layer**: Python-based backend with SQLite database
3. **Web Client Layer**: React-based frontend for system management and monitoring

## 2. System Architecture

### 2.1 Overall Architecture
The system follows a layered architecture design with clear separation of concerns between hardware, server, and client components.

```
+------------------+
|  Web Client Layer  |
|  (React Frontend)   |
+------------------+
         |
         v
+------------------+
|   Server Layer     |
|  (Python/SQLite)   |
+------------------+
         |
         v
+------------------+
|  Hardware Layer    |
| (MCU/Lidar/Camera) |
+------------------+
```

### 2.2 Component Interactions
1. **Hardware to Server**: Real-time data transmission of detection results and images
2. **Server to Hardware**: Command transmission for device control
3. **Server to Web Client**: Data synchronization and warning notifications
4. **Web Client to Server**: User commands and configuration requests

## 3. Hardware Layer Design

### 3.1 MCU Device

#### 3.1.1 Hardware Specifications
- **Microcontroller**: STM32N647
- **Processing Power**: Cortex-M33 core, 180 MHz
- **Memory**: 1MB flash, 384KB SRAM
- **Connectivity**: WiFi/ Ethernet for server communication
- **Power Supply**: Solar-powered with battery backup
- **Peripherals**: UART, SPI, I2C, Ethernet MAC
- **Operating Temperature**: -40°C to 125°C

#### 3.1.2 Software Architecture
- **Firmware**: STM32CubeIDE with FreeRTOS integration
- **RTOS**: FreeRTOS for task scheduling and resource management
- **Data Processing Module**: Handles lidar data analysis for rockfall detection (FreeRTOS task)
- **AI Module**: Performs image recognition for rockfall verification (FreeRTOS task)
- **Communication Module**: Manages server connection and data transmission (FreeRTOS task)
- **Camera Control Module**: Controls camera triggering and image capture (FreeRTOS task)
- **Command Execution Module**: Processes and executes server commands (FreeRTOS task)
- **Heartbeat Module**: Maintains regular connection with server (FreeRTOS task)
- **Security Module**: Handles authentication and data encryption

#### 3.1.3 Core Functions
1. **Lidar Data Processing**: Algorithm to detect changes in the railway track area
2. **Camera Triggering**: Activate camera when rockfall is detected
3. **AI Image Recognition**: Perform image recognition to verify rockfall detection
4. **Image Upload**: Send captured images to server
5. **Command Execution**: Execute remote commands from server
6. **Heartbeat Transmission**: Send periodic status updates to server

#### 3.1.4 FreeRTOS Configuration

##### 3.1.4.1 Task Priorities
| Task | Priority | Stack Size | Description |
|------|----------|------------|-------------|
| **Data Processing Task** | High (4) | 2048 bytes | Handles real-time lidar data processing |
| **AI Verification Task** | High (3) | 4096 bytes | Performs image recognition for rockfall verification |
| **Communication Task** | Medium (2) | 3072 bytes | Manages server communication |
| **Camera Control Task** | Medium (2) | 1024 bytes | Controls camera operations |
| **Command Execution Task** | Medium (2) | 1024 bytes | Processes server commands |
| **Heartbeat Task** | Low (1) | 512 bytes | Maintains server connection |

##### 3.1.4.2 Memory Management
- **Heap Configuration**: FreeRTOS heap_4 for dynamic memory allocation
- **Memory Protection**: MPU (Memory Protection Unit) enabled for task isolation
- **Stack Overflow Protection**: Enabled for all tasks

##### 3.1.4.3 Inter-Task Communication
- **Queues**: For data transfer between tasks
- **Semaphores**: For resource synchronization
- **Event Groups**: For task coordination

##### 3.1.4.4 System Tick
- **Tick Rate**: 1000 Hz (1ms tick period)
- **Scheduler**: Preemptive scheduler with time slicing

#### 3.1.5 Communication Interface

##### 3.1.5.1 Server Communication
- **Protocol**: HTTP
- **Authentication**: Bearer token (device-specific JWT)
- **Data Format**: `application/x-www-form-urlencoded` (lightweight form data)
- **Polling Interval**: Configurable, default 5 seconds for normal operation
- **Fast Command Delivery**: Implement long-polling for critical commands (timeout 25 seconds)

##### 3.1.5.2 Data Transmission Endpoints

1. **Detection Results**
   - **Endpoint**: `POST /api/detections`
   - **Format**: `application/x-www-form-urlencoded`
   - **Fields**: `device_id`, `event_time`, `severity`, `description`, `image_ids` (comma-separated)
   - **Example**: `device_id=dev123&event_time=2026-02-22T12:00:00&severity=3&description=Rockfall+detected&image_ids=img1,img2`
   - **Response Handling**: Store event_id from plain text response

2. **Image Upload**
   - **Endpoint**: `POST /api/images/upload`
   - **Format**: `multipart/form-data`
   - **Fields**: `image` (file), `device_id`, `timestamp`
   - **Response Handling**: Store returned image_id from plain text response

3. **Heartbeat**
   - **Endpoint**: `POST /api/devices/{id}/heartbeat`
   - **Format**: `application/x-www-form-urlencoded`
   - **Fields**: `status`, `signal_strength`, `firmware_version`
   - **Example**: `status=online&signal_strength=-75&firmware_version=1.0.0`
   - **Response Handling**: Check for pending commands in simple text format

##### 3.1.5.3 Command Reception

1. **Command Polling**
   - **Endpoint**: `GET /api/devices/{id}/commands`
   - **Headers**: `Authorization: Bearer {device_auth_token}`
   - **Query Parameters**: `?mode=long` (for long-polling)
   - **Response Format**: Simple text format, one command per line
   - **Example Response**: 
     ```
     camera_trigger|duration=5000|resolution=1920x1080
     lidar_config|scan_rate=10|range=50
     ```
   - **Response Handling**: Parse commands using simple string splitting
   - **Long-Polling Behavior**: Server holds the connection open until commands are available or timeout (25 seconds)
   - **Fast Command Delivery**: When web client confirms alarm, server immediately sends command to MCU via long-polling connection

2. **Command Execution**
   - **Endpoint**: `POST /api/commands/{id}/execute`
   - **Format**: `application/x-www-form-urlencoded`
   - **Fields**: `status`, `execution_result`
   - **Example**: `status=executed&execution_result=success`

##### 3.1.5.4 Command Types

| Command Type | Description | Parameters |
|-------------|-------------|-------------|
| `lidar_config` | Configure lidar sensor parameters | `scan_rate` (Hz), `range` (m) |
| `heartbeat_interval` | Set heartbeat interval | `interval` (seconds) |
| `restart` | Restart the MCU device | N/A |


##### 3.1.5.5 Error Handling
- **Connection Errors**: Retry with exponential backoff
- **Authentication Errors**: Re-register device if token expired
- **Server Errors**: Store data locally and retry later
- **Timeout Handling**: Configure appropriate timeouts for different operations

##### 3.1.5.6 Data Storage
- **Local Buffer**: Store detection data and images when server is unavailable
- **Buffer Size**: Configurable based on available memory
- **Buffer Management**: FIFO queue with oldest data discarded when full

### 3.2 Lidar Sensor

#### 3.2.1 Specifications
- **Model**: 乐动D800 STL27L
- **Type**: Time-of-Flight (ToF) lidar
- **Range**: 0.1m to 80m
- **Accuracy**: ±2cm
- **Field of View**: 120° horizontal, 30° vertical
- **Scan Rate**: 10Hz
- **Power Consumption**: <5W
- **Output**: Point cloud data
- **Interface**: UART/USB

#### 3.2.2 Integration
- **Connection**: Serial interface (UART) to MCU
- **Data Format**: Point cloud data with XYZ coordinates
- **Calibration**: Factory-calibrated with periodic recalibration capability
- **Mounting**: Weatherproof enclosure with stable mounting bracket

### 3.3 Camera

#### 3.3.1 Specifications
- **Resolution**: Minimum 5MP
- **Trigger Method**: Electronic trigger via MCU
- **Image Format**: JPEG
- **Field of View**: 90° horizontal
- **Low Light Performance**: IR-capable for night operation

#### 3.3.2 Integration
- **Connection**: USB or serial interface to MCU
- **Power Control**: MCU-controlled power management
- **Image Transfer**: Direct upload to server via MCU

## 4. Server Layer Design

### 4.1 Technical Stack
- **Language**: Python 3.9+
- **Web Framework**: Flask or FastAPI
- **Database**: SQLite
- **Authentication**: JWT-based
- **File Storage**: Local filesystem for images
- **API Documentation**: Swagger/OpenAPI
  - **FastAPI**: Built-in Swagger UI
  - **Flask**: Flasgger or Flask-RESTPlus for Swagger integration

### 4.2 Database Schema

#### 4.2.1 Devices Table
| Field Name | Data Type | Description |
|------------|-----------|-------------|
| device_id | INTEGER | Primary key |
| device_name | TEXT | Device name |
| device_ip | TEXT | Device IP address |
| railway_location | TEXT | Railway name (e.g., "成渝铁路") |
| railway_direction | TEXT | Railway line direction ("上行线" or "下行线") |
| distance_from_reference | REAL | Distance from reference point (meters) |
| left_boundary_distance | REAL | Left track boundary distance (m) |
| left_boundary_angle | REAL | Left track boundary angle (degrees) |
| right_boundary_distance | REAL | Right track boundary distance (m) |
| right_boundary_angle | REAL | Right track boundary angle (degrees) |
| status | TEXT | Online/offline status |
| last_heartbeat | TIMESTAMP | Last communication time |
| registered_at | TIMESTAMP | Registration timestamp |

#### 4.2.2 Detection Events Table
| Field Name | Data Type | Description |
|------------|-----------|-------------|
| event_id | INTEGER | Primary key |
| device_id | INTEGER | Foreign key to Devices |
| event_time | TIMESTAMP | Detection timestamp |
| severity | INTEGER | 1-5 scale of severity |
| status | TEXT | Event status (active/resolved) |
| description | TEXT | Event description |
| image_path | TEXT | Path to captured image |

#### 4.2.3 Users Table
| Field Name | Data Type | Description |
|------------|-----------|-------------|
| user_id | INTEGER | Primary key |
| username | TEXT | User login name |
| password_hash | TEXT | Hashed password |
| email | TEXT | User email |
| role | TEXT | User role (admin/operator) |
| created_at | TIMESTAMP | Account creation time |

#### 4.2.4 Commands Table
| Field Name | Data Type | Description |
|------------|-----------|-------------|
| command_id | INTEGER | Primary key |
| device_id | INTEGER | Foreign key to Devices |
| command_type | TEXT | Type of command |
| command_data | TEXT | Command parameters |
| status | TEXT | Command status (pending/sent/executed) |
| created_at | TIMESTAMP | Command creation time |
| executed_at | TIMESTAMP | Command execution time |

### 4.3 API Endpoints

#### 4.3.1 Device Management APIs
- `POST /api/devices/register` - Register new MCU device
  - **Request Format**: `application/x-www-form-urlencoded` (for MCU) or `application/json` (for web)
  - **Form Fields**: `device_id`, `device_name`, `railway_location`, `railway_direction`, `distance_from_reference`, `left_boundary_distance`, `left_boundary_angle`, `right_boundary_distance`, `right_boundary_angle`, `hardware_version`, `firmware_version`
  - **JSON Body**: `{"device_id": "string", "device_name": "string", "railway_location": "成渝铁路", "railway_direction": "下行线", "distance_from_reference": 1234.5, "left_boundary_distance": 5.0, "left_boundary_angle": 15.0, "right_boundary_distance": 5.0, "right_boundary_angle": -15.0, "hardware_version": "string", "firmware_version": "string"}`
  - **Response**: `{"success": true, "device_id": "string", "auth_token": "string", "location": "位于成渝铁路，下行线，1234.5米处"}` (JSON) or `device_id|auth_token|location` (text for MCU)
- `GET /api/devices` - Get all devices with status
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Response**: `[{"device_id": "string", "device_name": "string", "location": "位于成渝铁路，下行线，1234.5米处", "railway_location": "成渝铁路", "status": "online/offline", "last_heartbeat": "timestamp"}]`
- `GET /api/devices/{id}` - Get specific device details
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Response**: `{"device_id": "string", "device_name": "string", "location": "位于成渝铁路，下行线，1234.5米处", "railway_location": "成渝铁路", "railway_direction": "下行线", "distance_from_reference": 1234.5, "left_boundary_distance": 5.0, "left_boundary_angle": 15.0, "right_boundary_distance": 5.0, "right_boundary_angle": -15.0, "status": "online/offline", "last_heartbeat": "timestamp", "hardware_version": "string", "firmware_version": "string"}`
- `PUT /api/devices/{id}` - Update device information
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Request Body**: `{"device_name": "string", "railway_location": "成渝铁路", "railway_direction": "下行线", "distance_from_reference": 1234.5, "left_boundary_distance": 5.0, "left_boundary_angle": 15.0, "right_boundary_distance": 5.0, "right_boundary_angle": -15.0}`
  - **Response**: `{"success": true, "device": {"location": "位于成渝铁路，下行线，1234.5米处", ...}}`
- `DELETE /api/devices/{id}` - Remove device
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Response**: `{"success": true}`
- `POST /api/devices/{id}/heartbeat` - Update device heartbeat
  - **Headers**: `Authorization: Bearer {device_auth_token}`
  - **Request Format**: `application/x-www-form-urlencoded` (for MCU) or `application/json` (for web)
  - **Form Fields**: `status`, `signal_strength`, `firmware_version`
  - **JSON Body**: `{"status": "online", "signal_strength": -75, "firmware_version": "1.0.0"}`
  - **Response**: `{"success": true, "commands_pending": 2}` (JSON) or `commands_pending` (text for MCU)

#### 4.3.2 Detection Data APIs
- `POST /api/detections` - Receive detection results from device
  - **Headers**: `Authorization: Bearer {device_auth_token}`
  - **Request Format**: `application/x-www-form-urlencoded` (for MCU) or `application/json` (for web)
  - **Form Fields**: `device_id`, `event_time`, `severity`, `description`, `image_ids` (comma-separated)
  - **JSON Body**: `{"device_id": "string", "event_time": "timestamp", "severity": 3, "description": "Rockfall detected", "image_ids": ["string"]}`
  - **Response**: `{"success": true, "event_id": "string"}` (JSON) or `event_id` (text for MCU)
- `GET /api/detections` - Get all detection events
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Query Params**: `?limit=10&offset=0&status=active`
  - **Response**: `[{"event_id": "string", "device_id": "string", "event_time": "timestamp", "severity": 3, "status": "active", "description": "Rockfall detected", "image_path": "string"}]`
- `GET /api/detections/{id}` - Get specific detection details
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Response**: `{"event_id": "string", "device_id": "string", "event_time": "timestamp", "severity": 3, "status": "active", "description": "Rockfall detected", "image_path": "string", "device_name": "string", "location": "string"}`
- `GET /api/detections/device/{device_id}` - Get detections by device
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Query Params**: `?start_time=timestamp&end_time=timestamp`
  - **Response**: `[{"event_id": "string", "event_time": "timestamp", "severity": 3, "status": "active", "description": "Rockfall detected"}]`
- `GET /api/detections/filter` - Filter detections by time range, severity, etc.
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Query Params**: `?start_time=timestamp&end_time=timestamp&severity_min=2&status=active`
  - **Response**: `[{"event_id": "string", "device_id": "string", "event_time": "timestamp", "severity": 3, "status": "active", "description": "Rockfall detected"}]`

#### 4.3.3 Image Management APIs
- `POST /api/images/upload` - Receive image upload from device
  - **Headers**: `Authorization: Bearer {device_auth_token}, Content-Type: multipart/form-data`
  - **Form Data**: `image: file, device_id: string, timestamp: string`
  - **Response**: `{"success": true, "image_id": "string", "image_path": "string"}` (JSON) or `image_id|image_path` (text for MCU)
- `GET /api/images/{id}` - Get image by ID
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Response**: Image file (JPEG)
- `GET /api/images/detection/{detection_id}` - Get images by detection event
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Response**: `[{"image_id": "string", "image_path": "string", "timestamp": "string"}]`

#### 4.3.4 Command APIs
- `POST /api/commands` - Send command to device
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Request Body**: `{"device_id": "string", "command_type": "camera_trigger", "command_data": {"duration": 5000}}`
  - **Response**: `{"success": true, "command_id": "string"}`
- `GET /api/commands/{id}` - Get command status
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Response**: `{"command_id": "string", "device_id": "string", "command_type": "camera_trigger", "status": "executed", "created_at": "timestamp", "executed_at": "timestamp"}`
- `GET /api/commands/device/{device_id}` - Get commands for device
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Query Params**: `?status=pending`
  - **Response**: `[{"command_id": "string", "command_type": "camera_trigger", "status": "pending", "created_at": "timestamp"}]`
- `POST /api/commands/{id}/execute` - Mark command as executed
  - **Headers**: `Authorization: Bearer {device_auth_token}`
  - **Request Format**: `application/x-www-form-urlencoded` (for MCU) or `application/json` (for web)
  - **Form Fields**: `status`, `execution_result`
  - **JSON Body**: `{"status": "executed", "execution_result": "success"}`
  - **Response**: `{"success": true}` (JSON) or `OK` (text for MCU)

#### 4.3.5 User Management APIs
- `POST /api/auth/login` - User login
  - **Request Body**: `{"username": "string", "password": "string"}`
  - **Response**: `{"success": true, "user_id": "string", "username": "string", "token": "string", "role": "admin/operator"}`
- `POST /api/auth/register` - User registration
  - **Request Body**: `{"username": "string", "password": "string", "email": "string", "role": "operator"}`
  - **Response**: `{"success": true, "user_id": "string"}`
- `POST /api/auth/logout` - User logout
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Response**: `{"success": true}`
- `GET /api/users` - Get all users (admin only)
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Response**: `[{"user_id": "string", "username": "string", "email": "string", "role": "admin/operator", "created_at": "timestamp"}]`
- `GET /api/users/{id}` - Get user profile
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Response**: `{"user_id": "string", "username": "string", "email": "string", "role": "admin/operator", "created_at": "timestamp"}`
- `PUT /api/users/{id}` - Update user profile
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Request Body**: `{"email": "string"}`
  - **Response**: `{"success": true, "user": {...}}`
- `PUT /api/users/{id}/password` - Change password
  - **Headers**: `Authorization: Bearer {user_token}`
  - **Request Body**: `{"old_password": "string", "new_password": "string"}`
  - **Response**: `{"success": true}`

### 4.4 API Documentation

#### 4.4.1 Swagger Integration
- **FastAPI Implementation**: Utilizes built-in Swagger UI at `/docs` endpoint
- **Flask Implementation**: Uses Flasgger library for Swagger UI at `/apidocs` endpoint
- **OpenAPI Specification**: Automatically generated from API route definitions
- **Interactive Testing**: Allows users to test API endpoints directly from the Swagger UI

#### 4.4.2 Swagger UI Features
- **Endpoint Documentation**: Comprehensive documentation for all API endpoints
- **Request/Response Examples**: Sample requests and responses for each endpoint
- **Authentication Support**: JWT token input for protected endpoints
- **Parameter Validation**: Automatic validation of request parameters
- **Response Codes**: Documentation of all possible HTTP response codes

#### 4.4.3 Access Control
- **Public Access**: Swagger UI is accessible without authentication
- **API Testing**: Requires valid JWT token for testing protected endpoints
- **Production Mode**: Swagger UI can be disabled in production for security

### 4.5 Server Logic

#### 4.5.1 Real-time Data Processing
- **Detection Handler**: Process incoming detection events and store in database
- **Image Handler**: Receive and store images, associate with detection events
- **Heartbeat Handler**: Update device status based on heartbeat signals

#### 4.5.2 Command Processing
- **Command Queue**: Manage pending commands for devices
- **Command Delivery**: Ensure reliable command transmission to devices
- **Execution Verification**: Confirm command execution status

#### 4.5.3 Notification System
- **WebSocket Server**: Provide real-time notifications to web clients
- **Alert Generator**: Create alerts based on detection severity
- **Notification Filter**: Deliver relevant notifications to appropriate users

#### 4.5.4 WebSocket Interface

##### 4.5.4.1 Connection Establishment
- **Endpoint**: `ws://{server_address}/ws/notifications`
- **Headers**: `Authorization: Bearer {user_token}`
- **Connection Lifecycle**: Persistent connection maintained during user session

##### 4.5.4.2 Message Formats

**Server to Client Messages:**

1. **Detection Alert**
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

2. **Device Status Update**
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

3. **Command Execution Status**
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

4. **System Notification**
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

##### 4.5.4.3 Reconnection Strategy
- **Automatic Reconnection**: Web client should attempt to reconnect on connection loss
- **Backoff Strategy**: Exponential backoff for reconnection attempts
- **Message Queue**: Server maintains pending notifications during brief disconnections

#### 4.5.5 Command Delivery Interface

##### 4.5.5.1 Command Polling
- **Endpoint**: `GET /api/devices/{id}/commands`
- **Headers**: `Authorization: Bearer {device_auth_token}`
- **Query Parameters**: `?mode=long` (for long-polling)
- **Response**: 
  - Normal mode: Simple text format with commands
  - Long mode: Server holds connection until commands available or timeout
- **Timeout**: 25 seconds for long-polling
- **Fast Path**: Critical commands (e.g., alarm confirmation) are prioritized for immediate delivery

##### 4.5.5.2 Command Execution Confirmation
- **Endpoint**: `POST /api/commands/{id}/execute`
- **Headers**: `Authorization: Bearer {device_auth_token}`
- **Request Body**: `{"status": "executed", "execution_result": "success"}`
- **Response**: `{"success": true}`

##### 4.5.5.3 Fast Command Delivery
- **Implementation**: Long-polling with server-side event notification
- **Response Time**: <2 seconds for critical commands
- **Prioritization**: Alarm confirmation commands get highest priority
- **Scalability**: Handle up to 100 concurrent long-polling connections

## 5. Web Client Layer Design

### 5.1 Technical Stack
- **Framework**: React 18+
- **State Management**: Redux Toolkit
- **Routing**: React Router
- **UI Components**: Material-UI or Ant Design (with Chinese language support)
- **HTTP Client**: Axios
- **WebSocket Client**: Socket.io-client
- **Authentication**: JWT-based with token refresh
- **Error Handling**: Comprehensive error boundaries and error messages
- **Language**: Chinese (Simplified)
  - **UI Text**: All interface elements in Chinese
  - **Error Messages**: Chinese language error messages
  - **Documentation**: Chinese language tooltips and help text

### 5.1.1 WebSocket Client Implementation
- **Connection Management**: Persistent WebSocket connection with automatic reconnection
- **Message Handling**: Dedicated handlers for different message types
- **State Synchronization**: Update Redux store based on WebSocket messages
- **Reconnection Strategy**: Exponential backoff with max retries
- **Token Authentication**: Pass JWT token during WebSocket handshake

### 5.1.2 HTTP Client Configuration
- **Base URL**: Configurable API endpoint
- **Request Interceptors**: Add authentication tokens to requests
- **Response Interceptors**: Handle common error responses
- **Timeout Settings**: Configurable timeouts for different request types
- **Error Handling**: Unified error handling for API requests

### 5.2 User Interface

#### 5.2.1 Global UI Elements
- **Logo**: 吉利学院 logo displayed prominently in the header of all pages
  - **Location**: Top left corner of the header
  - **Source**: Official logo from `https://www.guc.edu.cn/`
  - **Size**: Responsive, approximately 80px height
- **Project Name**: "铁路落石检测系统" displayed prominently in the header
  - **Location**: Center of the header, next to the logo
  - **Font Size**: 20px for desktop, responsive for mobile
  - **Font Weight**: Bold
- **Header**: Consistent header across all pages containing logo and project name
- **Footer**: Contains copyright information for "吉利学院"

#### 5.2.2 Login Page
- **Components**: 吉利学院 logo, project name "铁路落石检测系统", username input, password input, login button, registration link
- **Layout**: Vertical centering with logo and project name at the top
- **Features**: Form validation, error handling, loading state

#### 5.2.3 Dashboard Page
- **Components**: Header with logo and project name, device status cards, system overview metrics, warning notifications
- **Features**: Real-time updates, device filtering, quick action buttons

#### 5.2.4 Detection History Page
- **Components**: Header with logo and project name, event list table, image gallery, filter controls
- **Features**: Pagination, sorting, event details modal

#### 5.2.5 Warning Notification Page
- **Components**: Header with logo and project name, active alerts list, historical alerts timeline, alert severity indicators
- **Features**: Alert acknowledgment, alert filtering

#### 5.2.6 Device Configuration Page
- **Components**: 
  - Header with logo and project name
  - Device list
  - Configuration form with the following fields:
    - **Railway Location**: Dropdown selection with "成渝铁路" as default
    - **Railway Direction**: Dropdown selection with options "上行线" and "下行线"
    - **Distance from Reference**: Numeric input for distance in meters
    - **Device Name**: Text input for device identifier
    - **Device Parameters**:
      - **左侧近轨边界** (Left Track Boundary):
        - **距离(m)** (Distance): Numeric input
        - **偏角(度)** (Angle): Numeric input
      - **右侧近轨边界** (Right Track Boundary):
        - **距离(m)** (Distance): Numeric input
        - **偏角(度)** (Angle): Numeric input
  - Command sender
- **Features**: 
  - Real-time configuration updates
  - Command history
  - Form validation for all configuration fields
  - Default values for railway location ("成渝铁路")
  - Automatic location string generation based on railway location, direction, and distance
  - Location format: "位于成渝铁路，下行线，xxxx米处"

### 5.3 User Flows

#### 5.3.1 Normal Operation Flow
1. User logs in to web client
2. User views dashboard for system status
3. User monitors detection events and warnings
4. User responds to alerts as needed

#### 5.3.2 Device Management Flow
1. User navigates to device configuration page
2. User selects target device
3. User adjusts device parameters
4. System sends configuration to server
5. Server forwards configuration to device

#### 5.3.3 Alert Response Flow
1. System detects rockfall and generates alert
2. Web client receives real-time notification
3. User reviews alert details and images
4. User sends appropriate command to device if needed
5. System updates alert status

## 6. Data Flow Diagrams

### 6.1 Rockfall Detection Flow
```
Lidar Sensor → MCU Data Processing → Rockfall Detected → Camera Trigger → Image Capture → AI Verification → Data Transmission to Server → Server Storage → Web Client Notification
```

### 6.2 Command Execution Flow
```
Web Client → Server Command Queue → Device Polling → Command Delivery → Command Execution → Status Update → Server Sync → Web Client Update
```

### 6.3 Heartbeat Flow
```
MCU → Heartbeat Packet → Server → Status Update → Database → Web Client Sync
```

## 7. Security Considerations

### 7.1 Authentication
- **Device Authentication**: Unique device ID and shared secret for hardware devices
- **User Authentication**: JWT tokens for web client users
- **Token Expiration**: Short-lived tokens with refresh mechanism

### 7.2 Authorization
- **Role-Based Access Control**: Admin and operator roles with different permissions
- **Device Access Control**: Users can only access devices they are authorized to manage

### 7.3 Data Protection
- **Encryption**: HTTP for all server-client communications (demo only)
- **Password Hashing**: bcrypt for user password storage
- **Sensitive Data**: No storage of unnecessary sensitive information

### 7.4 Network Security
- **Firewall Configuration**: Restrict device communication to specific server ports
- **WiFi Security**: WPA2 encryption for device WiFi connections
- **Network Isolation**: Consider separate network for critical devices

### 7.5 Physical Security
- **Tamper Protection**: Physical security measures for hardware installations
- **Environmental Protection**: Weatherproof enclosures for outdoor devices

## 8. Implementation Plan

### 8.1 Development Phases

#### Phase 1: Hardware Prototype
- Select and integrate MCU, lidar sensor, and camera
- Implement basic lidar data processing
- Develop communication protocol with server

#### Phase 2: Server Backend
- Set up Python backend with API endpoints
- Implement database schema and data models
- Develop device management and data processing logic

#### Phase 3: Web Client
- Create React frontend with core UI components
- Implement user authentication and authorization
- Develop real-time notification system

#### Phase 4: Integration Testing
- Test end-to-end system functionality
- Validate detection accuracy and reliability
- Optimize performance and security

#### Phase 5: Deployment
- Deploy server infrastructure
- Install and configure hardware devices
- Train users on system operation

### 8.2 Testing Strategy

#### Hardware Testing
- **Unit Tests**: Test individual hardware components
- **Integration Tests**: Test component interactions
- **Field Tests**: Test in real-world railway environments

#### Server Testing
- **API Tests**: Validate all API endpoints
- **Database Tests**: Ensure data integrity and performance
- **Load Tests**: Test system under high device count

#### Web Client Testing
- **UI Tests**: Validate user interface functionality
- **Responsiveness Tests**: Test on different screen sizes
- **Performance Tests**: Test loading times and real-time updates

### 8.3 Maintenance Plan

#### Regular Maintenance
- **Firmware Updates**: Periodic updates for MCU firmware
- **Software Updates**: Regular updates for server and client software
- **Hardware Inspection**: Scheduled physical inspections of devices

#### Troubleshooting
- **Monitoring System**: Continuous monitoring of device health
- **Logging System**: Comprehensive logging for debugging
- **Alerting System**: Proactive alerts for system issues

## 9. Conclusion

### 9.1 System Benefits
- **Early Detection**: Provides early warning of potential rockfalls
- **Accurate Monitoring**: High-precision lidar technology ensures reliable detection
- **Real-time Response**: Immediate alerts and image verification
- **Remote Management**: Web-based control and monitoring
- **Cost-effective**: Solar-powered hardware reduces operational costs

### 9.2 Future Enhancements
- **AI Integration**: Machine learning for improved detection accuracy
- **Predictive Analytics**: Forecasting potential rockfall risks
- **Expanded Coverage**: Additional sensors for comprehensive monitoring
- **Mobile App**: Smartphone application for on-the-go monitoring

### 9.3 Success Criteria
- **Detection Accuracy**: ≥95% accuracy in rockfall detection
- **Response Time**: ≤5 seconds from detection to alert
- **System Reliability**: ≥99% uptime under normal conditions
- **User Satisfaction**: Positive feedback from railway operators

## 10. Appendices

### 10.1 Glossary
- **MCU**: Microcontroller Unit
- **Lidar**: Light Detection and Ranging
- **JWT**: JSON Web Token
- **API**: Application Programming Interface
- **WebSocket**: Real-time communication protocol

### 10.2 References
- Requirements Document: `d:\liujun\Lidar\project\doc\requirement.md`
- Lidar Sensor Datasheet: [Manufacturer Documentation]
- MCU Technical Specifications: [Manufacturer Documentation]
- Camera Technical Specifications: [Manufacturer Documentation]

### 10.3 Contact Information
- System Architect: [Name]
- Hardware Engineer: [Name]
- Software Developer: [Name]
- Project Manager: [Name]
