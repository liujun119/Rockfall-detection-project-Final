import { io } from 'socket.io-client';

class WebSocketService {
  constructor() {
    this.socket = null;
    this.listeners = {};
  }

  // 连接到WebSocket服务器
  connect() {
    if (!this.socket) {
      try {
        const apiUrl = import.meta.env.VITE_API_URL || '';
        this.socket = io(apiUrl, {
          transports: ['polling', 'websocket'],
          reconnection: true,
          reconnectionAttempts: 5,
          reconnectionDelay: 1000
        });

        this.socket.on('connect', () => {
          // 重新注册之前添加的监听器
          for (const event in this.listeners) {
            if (this.listeners.hasOwnProperty(event)) {
              const callbacks = this.listeners[event];
              callbacks.forEach(callback => {
                this.socket.on(event, callback);
              });
            }
          }
        });

        this.socket.on('disconnect', (reason) => {
        });

        this.socket.on('error', (error) => {
        });

        this.socket.on('connect_error', (error) => {
        });

        this.socket.on('reconnect', (attemptNumber) => {
          // 重新注册之前添加的监听器
          for (const event in this.listeners) {
            if (this.listeners.hasOwnProperty(event)) {
              const callbacks = this.listeners[event];
              callbacks.forEach(callback => {
                this.socket.on(event, callback);
              });
            }
          }
        });

        this.socket.on('reconnect_error', (error) => {
        });

        this.socket.on('reconnect_failed', () => {
        });

        // 监听detection_created事件
        this.socket.on('detection_created', (data) => {
        });
      } catch (error) {
      }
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