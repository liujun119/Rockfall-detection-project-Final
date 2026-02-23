import { io } from 'socket.io-client';

class WebSocketService {
  constructor() {
    this.socket = null;
    this.listeners = {};
  }

  // 连接到WebSocket服务器
  connect() {
    if (!this.socket) {
      this.socket = io('http://localhost:8000', {
        transports: ['websocket']
      });

      this.socket.on('connect', () => {
        console.log('WebSocket连接成功');
      });

      this.socket.on('disconnect', () => {
        console.log('WebSocket连接断开');
      });

      this.socket.on('error', (error) => {
        console.error('WebSocket错误:', error);
      });

      // 监听设备状态更新
      this.socket.on('device_status_updated', (data) => {
        this.emit('device_status_updated', data);
      });

      // 监听新的检测事件
      this.socket.on('detection_created', (data) => {
        this.emit('detection_created', data);
      });
    }
  }

  // 断开WebSocket连接
  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  // 发送消息
  emit(event, data) {
    if (this.socket) {
      this.socket.emit(event, data);
    }
  }

  // 监听消息
  on(event, callback) {
    if (!this.listeners[event]) {
      this.listeners[event] = [];
    }
    this.listeners[event].push(callback);

    // 如果socket存在，直接监听
    if (this.socket) {
      this.socket.on(event, callback);
    }
  }

  // 取消监听
  off(event, callback) {
    if (this.listeners[event]) {
      this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
    }

    // 如果socket存在，取消监听
    if (this.socket) {
      this.socket.off(event, callback);
    }
  }
}

// 导出单例
const webSocketService = new WebSocketService();
export default webSocketService;