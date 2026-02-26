import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import Navbar from './Navbar';
import WebSocketService from '../services/WebSocketService';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

const Layout = () => {
  const userState = useSelector(state => state.user);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [currentDetection, setCurrentDetection] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const [audio, setAudio] = useState(null);
  const [audioTimeout, setAudioTimeout] = useState(null);

  useEffect(() => {
    console.log('Layout组件挂载，开始监听WebSocket事件...');
    // 监听新的检测事件
    const handleNewDetection = (detection) => {
      console.log('收到新的检测事件:', detection);
      openDetailModal(detection);
      playAlarmSound();
    };

    console.log('正在注册detection_created事件监听器...');
    WebSocketService.on('detection_created', handleNewDetection);
    console.log('已注册detection_created事件监听器');

    // 测试WebSocket连接
    console.log('测试WebSocket连接...');
    WebSocketService.emit('test', { message: 'Hello from client' });
    console.log('测试消息已发送');

    // 手动触发检测事件，测试模态框是否能正常显示
    console.log('手动触发检测事件，测试模态框是否能正常显示...');
    const testDetection = {
      event_id: 11,
      device_id: 710081,
      severity: 3,
      description: '检测到落石，请注意安全！',
      image_path: '',
      event_time: '2026-02-26T10:02:17.725Z',
      status: 'active',
      device_name: 'MCU测试设备1772100137638',
      location: '位于成渝铁路，下行线，1000米处'
    };
    handleNewDetection(testDetection);
    console.log('手动触发检测事件完成');

    return () => {
      console.log('Layout组件卸载，移除WebSocket事件监听器...');
      WebSocketService.off('detection_created', handleNewDetection);
      // 清理音频和超时
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      if (audioTimeout) {
        clearTimeout(audioTimeout);
      }
    };
  }, []);

  // 播放警告声
  const playAlarmSound = () => {
    // 停止之前的音频
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    if (audioTimeout) {
      clearTimeout(audioTimeout);
    }

    // 创建新的音频对象
    const newAudio = new Audio('https://assets.mixkit.co/sfx/preview/mixkit-alarm-digital-clock-beep-989.mp3');
    newAudio.loop = true;
    newAudio.volume = 0.5; // 设置音量为50%
    
    // 尝试播放音频
    newAudio.play().catch(error => {
      console.log('播放警告声失败:', error);
      // 尝试在用户交互后播放
      const playAfterInteraction = () => {
        newAudio.play().catch(error => {
          console.log('再次尝试播放警告声失败:', error);
        });
        document.removeEventListener('click', playAfterInteraction);
        document.removeEventListener('touchstart', playAfterInteraction);
      };
      document.addEventListener('click', playAfterInteraction);
      document.addEventListener('touchstart', playAfterInteraction);
    });

    setAudio(newAudio);

    // 15秒后停止警告声
    const timeout = setTimeout(() => {
      if (newAudio) {
        newAudio.pause();
        newAudio.currentTime = 0;
      }
    }, 15000);

    setAudioTimeout(timeout);
  };

  // 停止警告声
  const stopAlarmSound = () => {
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    if (audioTimeout) {
      clearTimeout(audioTimeout);
    }
  };

  // 打开详情模态框
  const openDetailModal = async (detection) => {
    console.log('开始打开详情模态框...');
    console.log('Detection:', detection);
    console.log('User state:', userState);
    console.log('User token:', userState?.token);
    console.log('User isAuthenticated:', userState?.isAuthenticated);
    
    setCurrentDetection(detection);
    setDetailLoading(true);
    setDetailError(null);
    
    try {
      // 检查用户是否已登录
      if (!userState || !userState.isAuthenticated || !userState.token) {
        console.log('用户未登录或token为空:', { userState, token: userState?.token, isAuthenticated: userState?.isAuthenticated });
        throw new Error('用户未登录');
      }
      
      // 检查detection和event_id是否存在
      if (!detection || !detection.event_id) {
        console.log('检测事件信息不完整:', { detection, event_id: detection?.event_id });
        throw new Error('检测事件信息不完整');
      }
      
      // 检查event_id是否有效
      if (detection.event_id === 0) {
        console.log('检测事件ID无效:', { event_id: detection.event_id });
        throw new Error('检测事件ID无效');
      }
      
      // 获取检测事件详情
      console.log('开始获取检测事件详情...');
      console.log('Event ID:', detection.event_id);
      console.log('API URL:', `${API_BASE_URL}/detections/${detection.event_id}`);
      console.log('Authorization header:', `Bearer ${userState.token}`);
      
      const response = await axios.get(`${API_BASE_URL}/detections/${detection.event_id}`, {
        headers: {
          Authorization: `Bearer ${userState.token}`
        }
      });
      
      console.log('获取检测事件详情成功:', response.data);
      setCurrentDetection(response.data);
    } catch (error) {
      console.log('获取检测事件详情失败:', error);
      console.log('错误响应:', error.response);
      console.log('错误消息:', error.message);
      console.log('错误代码:', error.code);
      
      // 检查错误是否为404
      if (error.response && error.response.status === 404) {
        console.log('检测事件不存在:', { event_id: detection.event_id });
        setDetailError('检测事件不存在，可能已被删除或ID无效');
      } else {
        setDetailError('获取检测事件详情失败: ' + error.message);
      }
    } finally {
      setDetailLoading(false);
    }
    
    setIsDetailModalOpen(true);
  };

  // 关闭详情模态框
  const closeDetailModal = () => {
    setIsDetailModalOpen(false);
    setCurrentDetection(null);
    setDetailError(null);
    stopAlarmSound();
  };

  // 取消报警
  const cancelAlarm = async () => {
    if (!currentDetection || !userState || !userState.isAuthenticated || !userState.token) return;
    
    try {
      console.log('开始取消报警...');
      console.log('Event ID:', currentDetection.event_id);
      console.log('API URL:', `${API_BASE_URL}/detections/${currentDetection.event_id}/status`);
      console.log('Authorization header:', `Bearer ${userState.token}`);
      
      const response = await axios.put(`${API_BASE_URL}/detections/${currentDetection.event_id}/status`, {
        status: 'inactive'
      }, {
        headers: {
          Authorization: `Bearer ${userState.token}`
        }
      });
      
      console.log('取消报警成功:', response.data);
      
      // 更新本地状态
      setCurrentDetection(prev => ({ ...prev, status: 'inactive' }));
      
      alert('报警已取消');
      stopAlarmSound();
    } catch (error) {
      console.error('取消报警失败:', error);
      console.error('错误响应:', error.response);
      console.error('错误消息:', error.message);
      alert('取消报警失败');
    }
  };

  // 下发命令给MCU触发现场警报
  const triggerAlarm = async () => {
    if (!currentDetection || !userState || !userState.isAuthenticated || !userState.token) {
      console.log('触发警报失败：缺少必要参数', { currentDetection, userState });
      return;
    }
    
    try {
      console.log('开始触发现场警报...');
      console.log('Device ID:', currentDetection.device_id);
      console.log('命令类型:', 'alarm');
      console.log('命令数据:', 'trigger');
      console.log('API URL:', `${API_BASE_URL}/commands`);
      console.log('Authorization header:', `Bearer ${userState.token}`);
      
      const response = await axios.post(`${API_BASE_URL}/commands`, {
        device_id: currentDetection.device_id,
        command_type: 'alarm',
        command_data: 'trigger'
      }, {
        headers: {
          Authorization: `Bearer ${userState.token}`
        }
      });
      
      console.log('触发现场警报成功:', response.data);
      alert('现场警报已触发');
    } catch (error) {
      console.log('触发现场警报失败:', error);
      console.log('错误响应:', error.response);
      console.log('错误消息:', error.message);
      alert('触发现场警报失败');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      {/* 主内容区域 */}
      <div className="w-full px-8 py-6">
        <Outlet />
      </div>
      {/* 页脚 */}
      <footer className="bg-gray-800 text-white py-6 mt-auto">
        <div className="w-full px-8">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="mb-4 md:mb-0">
              <div className="flex items-center space-x-3">
                <img 
                  src="https://www.guc.edu.cn/lib/template/scheme/images/bo-logo.png" 
                  alt="吉利学院" 
                  className="h-8 w-auto" 
                />
                <span className="font-medium">吉利学院</span>
              </div>
            </div>
            <div className="text-sm text-gray-400">
              <p>© 2026 铁路落石检测系统 | 版权所有</p>
            </div>
          </div>
        </div>
      </footer>

      {/* 详情模态框 */}
      {isDetailModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-800">检测事件详情</h2>
              <div className="flex items-center space-x-4">
                {/* 处理选项 - 放在顶端 */}
                {currentDetection && currentDetection.status === 'active' && (
                  <div className="flex space-x-2">
                    <button
                      onClick={cancelAlarm}
                      className="px-3 py-1 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-md font-medium text-sm"
                    >
                      取消报警
                    </button>
                    <button
                      onClick={triggerAlarm}
                      className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white rounded-md font-medium text-sm"
                    >
                      触发现场警报
                    </button>
                  </div>
                )}
                <button
                  onClick={closeDetailModal}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            
            {detailLoading ? (
              <div className="p-6 text-center">加载中...</div>
            ) : detailError ? (
              <div className="p-6 text-center text-red-600">{detailError}</div>
            ) : currentDetection ? (
              <div className="p-6 space-y-6">
                {/* 基本信息 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h3 className="text-sm font-medium text-gray-500">设备</h3>
                    <p className="text-gray-900">{currentDetection.device_name || '未知设备'}</p>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-medium text-gray-500">位置</h3>
                    <p className="text-gray-900">{currentDetection.location || '未知位置'}</p>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-medium text-gray-500">时间</h3>
                    <p className="text-gray-900">{new Date(currentDetection.event_time).toLocaleString()}</p>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-medium text-gray-500">严重程度</h3>
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded ${currentDetection.severity >= 3 ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>
                      {currentDetection.severity >= 3 ? '高' : '中'}
                    </span>
                  </div>
                </div>
                
                {/* 状态和描述 */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2 md:col-span-1">
                    <h3 className="text-sm font-medium text-gray-500">状态</h3>
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded ${currentDetection.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                      {currentDetection.status === 'active' ? '活跃' : '已处理'}
                    </span>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <h3 className="text-sm font-medium text-gray-500">描述</h3>
                    <p className="text-gray-900">{currentDetection.description || '无描述'}</p>
                  </div>
                </div>
                
                {/* 现场图片 */}
                {currentDetection.image_path && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-medium text-gray-500">现场图片</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {currentDetection.image_path.split(',').map((imageId, index) => (
                        <div key={index} className="border border-gray-200 rounded overflow-hidden">
                          <img 
                            src={`http://localhost:8000/uploads/${imageId}`} 
                            alt={`现场图片 ${index + 1}`} 
                            className="w-full h-48 object-cover"
                            onError={(e) => {
                              e.target.src = 'https://via.placeholder.com/300x200?text=图片未找到';
                              e.target.onerror = null;
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6 text-center">
                未找到检测事件详情
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Layout;