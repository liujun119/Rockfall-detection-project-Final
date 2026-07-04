import React, { useEffect, useState, useMemo } from 'react';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import { fetchDevices, fetchDevicesStatus } from '../store/devicesSlice';
import { fetchDetections, fetchDetectionsStatus } from '../store/detectionsSlice';
import axios from 'axios';
import { 
  Server, 
  Wifi, 
  WifiOff, 
  AlertTriangle, 
  CheckCircle, 
  Clock,
  MapPin,
  Camera,
  X,
  Info
} from 'lucide-react';

const API_BASE_URL = 'http://localhost:8000/api';

const DashboardPage = () => {
  const dispatch = useDispatch();
  const { devices, loading: devicesLoading } = useSelector(state => state.devices, shallowEqual);
  const { detections, loading: detectionsLoading } = useSelector(state => state.detections, shallowEqual);
  const userState = useSelector(state => state.user, shallowEqual);
  
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [currentDetection, setCurrentDetection] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);

  useEffect(() => {
    dispatch(fetchDevices());
    dispatch(fetchDetections());

    const interval = setInterval(() => {
      dispatch(fetchDevicesStatus());
      dispatch(fetchDetectionsStatus());
    }, 5000);

    return () => clearInterval(interval);
  }, [dispatch]);

  const deviceStatusCounts = useMemo(() => {
    return devices.reduce((acc, device) => {
      acc[device.status] = (acc[device.status] || 0) + 1;
      return acc;
    }, {});
  }, [devices]);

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
      setDetailError('获取检测事件详情失败: ' + error.message);
    } finally {
      setDetailLoading(false);
    }
    
    setIsDetailModalOpen(true);
  };

  const closeDetailModal = () => {
    setIsDetailModalOpen(false);
    setCurrentDetection(null);
    setDetailError(null);
  };

  const cancelAlarm = async () => {
    if (!currentDetection) return;
    
    try {
      await axios.put(`${API_BASE_URL}/detections/${currentDetection.event_id}/status`, {
        status: 'inactive'
      }, {
        headers: {
          Authorization: `Bearer ${userState.token}`
        }
      });
      
      setCurrentDetection(prev => ({ ...prev, status: 'inactive' }));
      dispatch(fetchDetections());
      
      alert('报警已取消');
    } catch (error) {
      console.error('取消报警失败:', error);
      alert('取消报警失败');
    }
  };

  const triggerAlarm = async () => {
    if (!currentDetection) return;
    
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
      console.error('触发现场警报失败:', error);
      alert('触发现场警报失败');
    }
  };

  if (devicesLoading || detectionsLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex flex-col items-center">
          <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin"></div>
          <p className="mt-4 text-gray-500">加载中...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">系统仪表盘</h1>
          <p className="text-gray-500 mt-1">铁路落石检测系统运行状态概览</p>
        </div>
        <div className="mt-4 md:mt-0">
          <div className="inline-flex items-center space-x-2 px-4 py-2 bg-success-50 text-success-700 rounded-xl">
            <span className="w-2 h-2 bg-success-500 rounded-full animate-pulse"></span>
            <span className="text-sm font-medium">系统运行正常</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card p-6 hover:shadow-lg transition-shadow duration-300">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">设备总数</p>
              <p className="text-3xl font-bold text-gray-900">{devices.length}</p>
            </div>
            <div className="flex items-center justify-center w-12 h-12 bg-primary-100 rounded-xl">
              <Server className="w-6 h-6 text-primary-600" />
            </div>
          </div>
        </div>

        <div className="card p-6 hover:shadow-lg transition-shadow duration-300">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">在线设备</p>
              <p className="text-3xl font-bold text-success-600">{deviceStatusCounts.online || 0}</p>
            </div>
            <div className="flex items-center justify-center w-12 h-12 bg-success-100 rounded-xl">
              <Wifi className="w-6 h-6 text-success-600" />
            </div>
          </div>
        </div>

        <div className="card p-6 hover:shadow-lg transition-shadow duration-300">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500 mb-1">离线设备</p>
              <p className="text-3xl font-bold text-danger-600">{deviceStatusCounts.offline || 0}</p>
            </div>
            <div className="flex items-center justify-center w-12 h-12 bg-danger-100 rounded-xl">
              <WifiOff className="w-6 h-6 text-danger-600" />
            </div>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
            <Server className="w-5 h-5 text-primary-600" />
            <span>设备状态</span>
          </h2>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  设备ID
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  设备名称
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  位置
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  状态
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  报警情况
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  最后心跳
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {devices.map((device) => {
                const deviceDetections = detections.filter(d => d.device_id === device.device_id);
                const hasActiveAlarm = deviceDetections.some(d => d.status === 'active');
                
                return (
                  <tr key={device.device_id} className="hover:bg-gray-50 transition-colors duration-150">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-medium text-gray-900">#{device.device_id}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-3">
                        <div className="flex items-center justify-center w-8 h-8 bg-gray-100 rounded-lg">
                          <Camera className="w-4 h-4 text-gray-500" />
                        </div>
                        <span className="text-sm text-gray-900">{device.device_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-2 text-sm text-gray-600">
                        <MapPin className="w-4 h-4" />
                        <span>{device.location}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {device.status === 'online' ? (
                        <span className="inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium bg-success-100 text-success-700">
                          <span className="w-1.5 h-1.5 bg-success-500 rounded-full mr-2"></span>
                          在线
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium bg-danger-100 text-danger-700">
                          <span className="w-1.5 h-1.5 bg-danger-500 rounded-full mr-2"></span>
                          离线
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <button
                        onClick={() => {
                          if (deviceDetections.length > 0) {
                            const latestDetection = [...deviceDetections]
                              .sort((a, b) => new Date(b.event_time) - new Date(a.event_time))[0];
                            openDetailModal(latestDetection);
                          } else {
                            alert('该设备暂无报警记录');
                          }
                        }}
                        className={`inline-flex items-center justify-center w-8 h-8 rounded-full ${
                          hasActiveAlarm 
                            ? 'bg-danger-100 text-danger-600 hover:bg-danger-200' 
                            : 'bg-success-100 text-success-600 hover:bg-success-200'
                        } transition-colors duration-200`}
                        title="点击查看最新报警详情"
                      >
                        {hasActiveAlarm ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
                      </button>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-2 text-sm text-gray-500">
                        <Clock className="w-4 h-4" />
                        <span>{device.last_heartbeat ? new Date(device.last_heartbeat).toLocaleString() : '无'}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
                            src={`http://localhost:8000/uploads/${imageId}`} 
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

export default DashboardPage;
