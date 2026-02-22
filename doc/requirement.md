
# Railway Rockfall Detection System

## System Overview
The Railway Rockfall Detection System is designed to monitor railway tracks for potential rockfalls using lidar technology. The system consists of three main components:
1. **Hardware Layer**: MCU device, lidar sensor, and camera
2. **Server Layer**: Python-based backend with SQLite database
3. **Web Client Layer**: React-based frontend for system management and monitoring

## Hardware Components
### MCU Device
- Process lidar data to detect rockfalls on railway tracks
- Send detection results to the server in real-time
- Control camera to capture images when rockfalls are detected
- Upload captured images to the server
- Receive and execute commands from the server
- Maintain heartbeat connection with the server

### Lidar Sensor
- Collect point cloud data of railway track areas
- Provide high-precision distance measurements
- Operate reliably in various weather conditions

### Camera
- Capture clear images of detected rockfall events
- Support remote triggering via MCU commands
- Provide sufficient resolution for event verification

## Server Requirements
### Technical Stack
1. **Language**: Python
2. **Database**: SQLite

### Core Functions
1. **Device Management**
   - API for MCU device registration and authentication
   - API for maintaining heartbeat connections with MCU devices
   - API for querying MCU device status (online/offline, battery level, etc.)
   - API for web client to manage deployed MCU devices

2. **Data Processing**
   - API for receiving detection results from MCU devices
   - API for receiving and storing images uploaded by MCU devices
   - Database schema for storing detection events, device status, and user information

3. **Command & Control**
   - API for sending commands to MCU devices (e.g., trigger camera, adjust lidar parameters)
   - API for web client to send commands to MCU devices

4. **Web Client Integration**
   - User authentication API (login/logout/register)
   - User account management API
   - API for retrieving detection results and images
   - API for retrieving warning notifications
   - Real-time warning notification system for web clients

5. **Data Query**
   - API for querying detection history with filtering options (time range, location, severity)
   - API for querying image history associated with detection events

## Web Client Requirements
### Technical Stack
1. **Framework**: React

### Core Features
1. **User Interface**
   - Login page with authentication
   - Dashboard page displaying MCU device statuses and system overview
   - Detection history page with event list and image gallery
   - Warning notification page showing active and historical alerts
   - Device configuration page for managing MCU settings

2. **Functional Requirements**
   - Display real-time warnings when received from the server
   - Provide buttons to clear warnings or send commands to MCU devices
   - Support user account management (profile editing, password change)
   - Allow filtering and searching of detection history
   - Display system name "铁路落石检测系统" prominently
   - Include copyright information for "吉利学院"

3. **User Experience**
   - Responsive design for different screen sizes
   - Intuitive navigation between pages
   - Clear visual indicators for warning levels
   - Fast loading times for images and data

## System Workflow
1. **Detection Phase**: Lidar sensor collects data → MCU processes data → Rockfall detected
2. **Verification Phase**: MCU triggers camera → Camera captures image → MCU call AI to verify rockfall
3. **Alert Phase**: MCU sends detection result and image to server → Server stores data → Server sends warning to web client
4. **Response Phase**: User reviews alert and image on web client → User sends command to MCU (if needed)

## Security Considerations
- Implement secure authentication for all API endpoints
- Encrypt data transmission between MCU, server, and web client
- Implement access control for user accounts
- Regular database backups to prevent data loss

