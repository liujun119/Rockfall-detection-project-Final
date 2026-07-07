import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import Navbar from './Navbar';
import WebSocketService from '../services/WebSocketService';
import axios from 'axios';
import { X, Camera, MapPin, Clock, AlertTriangle, CheckCircle, Info } from 'lucide-react';

const API_BASE_URL = '/api';

const Layout = () => {
  const userState = useSelector(state => state.user);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [currentDetection, setCurrentDetection] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const [audio, setAudio] = useState(null);
  const [audioTimeout, setAudioTimeout] = useState(null);

  useEffect(() => {
    const handleNewDetection = (detection) => {
      openDetailModal(detection);
      playAlarmSound();
    };

    const handleImageUpdated = (data) => {
      if (currentDetection && currentDetection.event_id === data.event_id) {
        setCurrentDetection(prev => ({
          ...prev,
          image_path: data.image_path
        }));
      }
    };

    WebSocketService.on('detection_created', handleNewDetection);
    WebSocketService.on('detection_image_updated', handleImageUpdated);

    return () => {
      WebSocketService.off('detection_created', handleNewDetection);
      WebSocketService.off('detection_image_updated', handleImageUpdated);
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      if (audioTimeout) {
        clearTimeout(audioTimeout);
      }
    };
  }, [currentDetection]);

  const playAlarmSound = () => {
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    if (audioTimeout) {
      clearTimeout(audioTimeout);
    }

    const newAudio = new Audio('https://assets.mixkit.co/sfx/preview/mixkit-alarm-digital-clock-beep-989.mp3');
    newAudio.loop = true;
    newAudio.volume = 0.5;
    
    newAudio.play().catch(error => {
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

    const timeout = setTimeout(() => {
      if (newAudio) {
        newAudio.pause();
        newAudio.currentTime = 0;
      }
    }, 15000);

    setAudioTimeout(timeout);
  };

  const stopAlarmSound = () => {
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    if (audioTimeout) {
      clearTimeout(audioTimeout);
    }
  };

  const openDetailModal = async (detection) => {
    setCurrentDetection(detection);
    setDetailLoading(true);
    setDetailError(null);
    
    try {
      if (!userState || !userState.isAuthenticated || !userState.token) {
        throw new Error('用户未登录');
      }
      
      if (!detection || !detection.event_id) {
        throw new Error('检测事件信息不完整');
      }
      
      if (detection.event_id === 0) {
        throw new Error('检测事件ID无效');
      }
      
      const response = await axios.get(`${API_BASE_URL}/detections/${detection.event_id}`, {
        headers: {
          Authorization: `Bearer ${userState.token}`
        }
      });
      
      setCurrentDetection(response.data);
    } catch (error) {
      if (error.response && error.response.status === 404) {
        setDetailError('检测事件不存在，可能已被删除或ID无效');
      } else {
        setDetailError('获取检测事件详情失败: ' + error.message);
      }
    } finally {
      setDetailLoading(false);
    }
    
    setIsDetailModalOpen(true);
  };

  const closeDetailModal = () => {
    setIsDetailModalOpen(false);
    setCurrentDetection(null);
    setDetailError(null);
    stopAlarmSound();
  };

  const cancelAlarm = async () => {
    if (!currentDetection || !userState || !userState.isAuthenticated || !userState.token) return;
    
    try {
      await axios.put(`${API_BASE_URL}/detections/${currentDetection.event_id}/status`, {
        status: 'inactive'
      }, {
        headers: {
          Authorization: `Bearer ${userState.token}`
        }
      });
      
      setCurrentDetection(prev => ({ ...prev, status: 'inactive' }));
      alert('报警已取消');
      stopAlarmSound();
    } catch (error) {
      console.error('取消报警失败:', error);
      alert('取消报警失败');
    }
  };

  const triggerAlarm = async () => {
    if (!currentDetection || !userState || !userState.isAuthenticated || !userState.token) return;
    
    try {
      await axios.post(`${API_BASE_URL}/commands`, {
        device_id: currentDetection.device_id,
        command_type: 'alarm',
        command_data: 'trigger'
      }, {
        headers: {
          Authorization: `Bearer ${userState.token}`
        }
      });
      
      alert('现场警报已触发');
    } catch (error) {
      console.log('触发现场警报失败:', error);
      alert('触发现场警报失败');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <div className="pt-16 min-h-screen flex flex-col">
        <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
          <Outlet />
        </main>
        <footer className="bg-white border-t border-gray-100 py-6 mt-auto">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row justify-between items-center">
              <div className="flex items-center space-x-3 mb-4 md:mb-0">
                <div className="flex items-center justify-center w-8 h-8 bg-gradient-to-br from-primary-500 to-primary-700 rounded-lg">
                  <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 15v2a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-2" />
                    <path d="M16 10l-2-2-6 6-4-4-4 8" />
                  </svg>
                </div>
                <span className="font-medium text-gray-700">吉利学院</span>
              </div>
              <div className="text-sm text-gray-500">
                <p>© 2026 铁路落石检测系统 | 版权所有</p>
              </div>
            </div>
          </div>
        </footer>
      </div>

      {isDetailModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-modal max-w-4xl w-full max-h-[90vh] overflow-hidden transform animate-scaleIn">
            <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-primary-50 to-white">
              <div className="flex justify-between items-center">
                <div className="flex items-center space-x-3">
                  <div className="flex items-center justify-center w-10 h-10 bg-danger-100 rounded-xl">
                    <AlertTriangle className="w-5 h-5 text-danger-600" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">检测事件详情</h2>
                    <p className="text-sm text-gray-500">落石检测警报信息</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3">
                  {currentDetection && currentDetection.status === 'active' && (
                    <div className="flex space-x-2">
                      <button
                        onClick={cancelAlarm}
                        className="flex items-center space-x-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-medium text-sm transition-all duration-200"
                      >
                        <CheckCircle className="w-4 h-4" />
                        <span>取消报警</span>
                      </button>
                      <button
                        onClick={triggerAlarm}
                        className="flex items-center space-x-2 px-4 py-2 bg-danger-600 hover:bg-danger-700 text-white rounded-xl font-medium text-sm transition-all duration-200 shadow-lg shadow-danger-200"
                      >
                        <AlertTriangle className="w-4 h-4" />
                        <span>触发现场警报</span>
                      </button>
                    </div>
                  )}
                  <button
                    onClick={closeDetailModal}
                    className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-all duration-200"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
            
            {detailLoading ? (
              <div className="p-12 text-center">
                <div className="inline-flex items-center justify-center w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin"></div>
                <p className="mt-4 text-gray-500">加载中...</p>
              </div>
            ) : detailError ? (
              <div className="p-8 text-center">
                <div className="inline-flex items-center justify-center w-12 h-12 bg-danger-100 rounded-full mb-4">
                  <Info className="w-6 h-6 text-danger-600" />
                </div>
                <p className="text-danger-600">{detailError}</p>
              </div>
            ) : currentDetection ? (
              <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                  <div className="card p-4">
                    <div className="flex items-center space-x-3">
                      <div className="flex items-center justify-center w-10 h-10 bg-primary-100 rounded-lg">
                        <Camera className="w-5 h-5 text-primary-600" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">设备名称</p>
                        <p className="font-semibold text-gray-900">{currentDetection.device_name || '未知设备'}</p>
                      </div>
                    </div>
                  </div>
                  <div className="card p-4">
                    <div className="flex items-center space-x-3">
                      <div className="flex items-center justify-center w-10 h-10 bg-blue-100 rounded-lg">
                        <MapPin className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">位置</p>
                        <p className="font-semibold text-gray-900">{currentDetection.location || '未知位置'}</p>
                      </div>
                    </div>
                  </div>
                  <div className="card p-4">
                    <div className="flex items-center space-x-3">
                      <div className="flex items-center justify-center w-10 h-10 bg-purple-100 rounded-lg">
                        <Clock className="w-5 h-5 text-purple-600" />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">检测时间</p>
                        <p className="font-semibold text-gray-900">{new Date(currentDetection.event_time).toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                  <div className="card p-4">
                    <div className="flex items-center space-x-3">
                      <div className={`flex items-center justify-center w-10 h-10 rounded-lg ${currentDetection.severity >= 3 ? 'bg-danger-100' : 'bg-warning-100'}`}>
                        <AlertTriangle className={`w-5 h-5 ${currentDetection.severity >= 3 ? 'text-danger-600' : 'text-warning-600'}`} />
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">严重程度</p>
                        <span className={`font-semibold ${currentDetection.severity >= 3 ? 'text-danger-600' : 'text-warning-600'}`}>
                          {currentDetection.severity >= 3 ? '高' : '中'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                  <div className="card p-4">
                    <p className="text-xs text-gray-500 mb-2">状态</p>
                    <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium ${
                      currentDetection.status === 'active' 
                        ? 'bg-success-100 text-success-700' 
                        : 'bg-gray-100 text-gray-700'
                    }`}>
                      {currentDetection.status === 'active' ? '活跃' : '已处理'}
                    </span>
                  </div>
                  <div className="card p-4 md:col-span-2">
                    <p className="text-xs text-gray-500 mb-2">描述</p>
                    <p className="text-gray-700">{currentDetection.description || '无描述'}</p>
                  </div>
                </div>

                {currentDetection.image_path && (
                  <div className="card p-4">
                    <p className="text-xs text-gray-500 mb-3">现场图片</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {currentDetection.image_path.split(',').map((imageId, index) => (
                        <div key={index} className="relative rounded-xl overflow-hidden border border-gray-100 hover:shadow-lg transition-shadow duration-200 group">
                          <img 
                            src={`/uploads/${imageId}`} 
                            alt={`现场图片 ${index + 1}`} 
                            className="w-full h-48 object-cover"
                            onError={(e) => {
                              e.target.src = 'https://via.placeholder.com/300x200?text=图片未找到';
                              e.target.onerror = null;
                            }}
                          />
                          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-200"></div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-8 text-center text-gray-500">
                未找到检测事件详情
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes scaleIn {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.2s ease-out;
        }
        .animate-scaleIn {
          animation: scaleIn 0.2s ease-out;
        }
      `}</style>
    </div>
  );
};

export default Layout;
