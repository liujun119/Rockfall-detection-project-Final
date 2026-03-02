# FreeRTOS Windows Demo for STL-27L Radar

## 项目简介

本项目是一个基于FreeRTOS的Windows演示程序，用于接收和解析STL-27L雷达的串口数据。程序实现了两个任务：

- **Task 1**：从COM5串口读取数据，放入全局缓冲区，并在检测到完整数据包时通知Task 2
- **Task 2**：收到通知后解析数据，打印出测量点信息

## 编译步骤

### 前提条件

- Visual Studio （microsoft store中选择安装Visual Studio Community）安装过程中
![alt text](image.png)
- Windows操作系统
- FreeRTOS-LTS库（已包含在项目中）

### 编译过程

1. 打开Visual Studio (跳过并稍后添加账户)
![alt text](image-1.png)
2. 选择"打开项目或解决方案（P）" ,
3. 选择本地下载的项目文件夹->railway-rockfall-detection->extern->win_demo->win_demo.sln
等待解决方案加载完成
4. 安装组件：
![alt text](467ff083-a879-434b-952a-b0dac5f24ad6.png) 
![alt text](7062ef3f-6985-451b-a853-1dfb1baeebb7.png)
5. 通过Visual Studio打开实例项目
![alt text](6cb55bed-a482-4c01-8b05-1db075f029a1.png)
![alt text](image-2.png)

![alt text](image-3.png)
![alt text](image-4.png)
![alt text](540c90a6-261b-4391-b3c1-ba978097d1e9.png)
![alt text](0b614991-0a0d-4b00-904e-9a741a1081e0.png)
![alt text](5b8a9232-9c1b-4e74-b00d-3df27ac51ef5.png)

6. 编译成功后，可执行文件将生成在`Debug`目录中

## 运行步骤

1. 确保STL-27L雷达已连接到计算机的COM5端口
2. 确保雷达已正确供电并正常工作
3. 导航到项目的`Debug`目录
4. 双击`win_demo.exe`文件运行程序
5. 程序将开始接收和解析雷达数据，并在控制台中显示测量点信息

## 设计实现概述

### 目录结构

```
win_demo/
├── main.c          # 主文件，包含全局变量和主函数
├── task1.h         # Task 1相关函数声明
├── task1.c         # Task 1实现（雷达串口读取）
├── task2.h         # Task 2相关函数声明
├── task2.c         # Task 2实现（雷达数据解析）
├── task_server.c   # MCU连接服务器实现
├── task_server.h   # MCU连接服务器相关函数声明
├── FreeRTOSConfig.h # FreeRTOS配置文件
├── win_demo.vcxproj # Visual Studio项目文件
└── README.md       # 本说明文件
```

### 核心功能

1. **串口通信**：
   - 使用Windows API实现串口通信
   - 配置串口参数：波特率921600，数据位8，无校验，停止位1
   - 实时读取串口数据并存储到全局缓冲区

2. **任务管理**：
   - 使用FreeRTOS创建两个任务
   - Task 1负责串口读取，优先级较低
   - Task 2负责数据解析，优先级较高
   - 使用任务通知机制实现任务间通信

3. **数据解析**：
   - 基于STL-27L雷达数据协议解析数据包
   - 计算测量点的角度、距离和强度
   - 处理角度环绕问题，确保角度在0-360度范围内
   - 打印出解析后的测量点信息

4. **同步机制**：
   - 使用临界区（CRITICAL_SECTION）保护全局缓冲区的访问
   - 使用标志位（g_isProcessing）确保Task 1在Task 2处理数据时停止写入

### 技术要点

- **FreeRTOS任务管理**：使用xTaskCreate创建任务，使用ulTaskNotifyTake和xTaskNotify实现任务通知
- **Windows串口编程**：使用CreateFile、SetCommState、SetCommTimeouts等API配置和操作串口
- **数据解析**：根据STL-27L雷达数据协议解析数据包，计算测量点信息
- **同步机制**：使用临界区和标志位确保共享资源的安全访问

## 注意事项

- 确保雷达正确连接到COM5端口
- 确保雷达的波特率设置为921600
- 程序运行时会在控制台输出详细的调试信息
- 如果需要修改串口参数，请修改task1.h中的相关宏定义
