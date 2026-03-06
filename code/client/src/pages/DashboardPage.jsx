import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchDevices, fetchDevicesStatus } from '../store/devicesSlice';
import { fetchDetections } from '../store/detectionsSlice';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

const DashboardPage = () => {
  const dispatch = useDispatch();
  const { devices, loading: devicesLoading } = useSelector(state => state.devices);
  const { detections, loading: detectionsLoading } = useSelector(state => state.detections);
  const userState = useSelector(state => state.user);
  
  // 详情模态框状态
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [currentDetection, setCurrentDetection] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);

  useEffect(() => {
    // 首次加载完整数据
    dispatch(fetchDevices());
    dispatch(fetchDetections());

    // 每5秒自动刷新设备状态（仅状态字段，不刷新整个列表）
    const interval = setInterval(() => {
      dispatch(fetchDevicesStatus());
      dispatch(fetchDetections());
    }, 5000);

    return () => clearInterval(interval);
  }, [dispatch]);

  // 计算设备状态统计
  const deviceStatusCounts = devices.reduce((acc, device) => {
    acc[device.status] = (acc[device.status] || 0) + 1;
    return acc;
  }, {});

  // 打开详情模态框
  const openDetailModal = async (detection) => {
    console.log('开始打开详情模态框...');
    console.log('Detection:', detection);
    console.log('User state:', userState);
    
    setCurrentDetection(detection);
    setDetailLoading(true);
    setDetailError(null);
    
    try {
      // 检查用户是否已登录
      if (!userState || !userState.isAuthenticated || !userState.token) {
        console.error('用户未登录或token为空:', { userState, token: userState?.token, isAuthenticated: userState?.isAuthenticated });
        throw new Error('用户未登录');
      }
      
      // 检查detection和event_id是否存在
      if (!detection || !detection.event_id) {
        console.error('检测事件信息不完整:', { detection, event_id: detection?.event_id });
        throw new Error('检测事件信息不完整');
      }
      
      // 检查event_id是否有效
      if (detection.event_id === 0) {
        console.error('检测事件ID无效:', { event_id: detection.event_id });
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
      console.error('获取检测事件详情失败:', error);
      console.error('错误响应:', error.response);
      console.error('错误消息:', error.message);
      console.error('错误代码:', error.code);
      setDetailError('获取检测事件详情失败: ' + error.message);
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
  };

  // 取消报警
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
      
      // 更新本地状态
      setCurrentDetection(prev => ({ ...prev, status: 'inactive' }));
      // 重新获取检测事件列表
      dispatch(fetchDetections());
      
      alert('报警已取消');
    } catch (error) {
      console.error('取消报警失败:', error);
      alert('取消报警失败');
    }
  };

  // 下发命令给MCU触发现场警报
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
    return <div className="text-center py-12">加载中...</div>;
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-gray-200 pb-4">
        <h1 className="text-2xl font-bold text-gray-800">系统仪表盘</h1>
        <p className="text-gray-600 mt-1">铁路落石检测系统运行状态概览</p>
      </div>
      
      {/* 设备状态卡片 */}
      <div className="grid grid-cols-3 gap-8">
        <div className="bg-white p-6 border border-gray-200 rounded shadow-sm">
          <h2 className="text-lg font-semibold text-gray-700 mb-3">设备总数</h2>
          <p className="text-3xl font-bold text-blue-700">{devices.length}</p>
        </div>
        
        <div className="bg-white p-6 border border-gray-200 rounded shadow-sm">
          <h2 className="text-lg font-semibold text-gray-700 mb-3">在线设备</h2>
          <p className="text-3xl font-bold text-green-700">{deviceStatusCounts.online || 0}</p>
        </div>
        
        <div className="bg-white p-6 border border-gray-200 rounded shadow-sm">
          <h2 className="text-lg font-semibold text-gray-700 mb-3">离线设备</h2>
          <p className="text-3xl font-bold text-red-700">{deviceStatusCounts.offline || 0}</p>
        </div>
      </div>
      

      
      {/* 设备列表概览 */}
      <div className="bg-white p-6 border border-gray-200 rounded shadow-sm">
        <h2 className="text-lg font-semibold text-gray-700 mb-4 border-b border-gray-200 pb-2">设备状态</h2>
        
        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                  设备ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                  设备名称
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                  位置
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                  状态
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                  报警情况
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                  最后心跳
                </th>
              </tr>
            </thead>
            <tbody className="bg-white">
              {devices.map((device) => (
                <tr key={device.device_id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 border border-gray-200">
                    {device.device_id}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 border border-gray-200">
                    {device.device_name}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600 border border-gray-200">
                    {device.location}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap border border-gray-200">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded ${device.status === 'online' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {device.status === 'online' ? '在线' : '离线'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap border border-gray-200">
                    {/* 报警情况 - 红点或绿点显示 */}
                    {(() => {
                      // 查找该设备的最近检测事件
                      const deviceDetections = detections.filter(d => d.device_id === device.device_id);
                      const hasActiveAlarm = deviceDetections.some(d => d.status === 'active');
                      
                      return (
                        <button
                          onClick={() => {
                            if (deviceDetections.length > 0) {
                              // 按时间排序，获取最新的报警
                              const latestDetection = [...deviceDetections]
                                .sort((a, b) => new Date(b.event_time) - new Date(a.event_time))[0];
                              // 打开详情模态框
                              openDetailModal(latestDetection);
                            } else {
                              alert('该设备暂无报警记录');
                            }
                          }}
                          className="cursor-pointer"
                          title="点击查看最新报警详情"
                        >
                          <span className={`w-4 h-4 rounded-full inline-block ${hasActiveAlarm ? 'bg-red-500' : 'bg-green-500'}`}></span>
                        </button>
                      );
                    })()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 border border-gray-200">
                    {device.last_heartbeat ? new Date(device.last_heartbeat).toLocaleString() : '无'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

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

export default DashboardPage;