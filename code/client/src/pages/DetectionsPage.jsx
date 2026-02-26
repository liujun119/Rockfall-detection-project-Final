import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchDetections } from '../store/detectionsSlice';
import axios from 'axios';

const API_BASE_URL = 'http://localhost:8000/api';

console.log('DetectionsPage.jsx loaded');
console.log('API_BASE_URL:', API_BASE_URL);

const DetectionsPage = () => {
  const dispatch = useDispatch();
  const { detections, loading } = useSelector(state => state.detections);
  const userState = useSelector(state => state.user);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [currentDetection, setCurrentDetection] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);

  useEffect(() => {
    dispatch(fetchDetections());
  }, [dispatch]);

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
      
      // 检查错误是否为404
      if (error.response && error.response.status === 404) {
        console.error('检测事件不存在:', { event_id: detection.event_id });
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

  // 过滤检测事件
  const filteredDetections = detections.filter(detection => {
    const matchesSearch = 
      (detection.device_name && detection.device_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (detection.location && detection.location.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (detection.description && detection.description.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesStatus = filterStatus === 'all' || detection.status === filterStatus;
    
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return <div className="text-center py-12">加载中...</div>;
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-gray-200 pb-4">
        <h1 className="text-2xl font-bold text-gray-800">检测事件</h1>
        <p className="text-gray-600 mt-1">铁路落石检测系统的事件记录和管理</p>
      </div>

      <div className="flex justify-between items-center">
        <div className="relative w-64">
          <input
            type="text"
            placeholder="搜索事件..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <div className="absolute left-3 top-2.5 text-gray-400">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>
        
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className="w-40 px-4 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
        >
          <option value="all">全部状态</option>
          <option value="active">活跃</option>
          <option value="inactive">已处理</option>
        </select>
      </div>

      <div className="bg-white p-6 border border-gray-200 rounded shadow-sm overflow-x-auto">
        <table className="min-w-full border-collapse">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                事件ID
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                设备
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                位置
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                时间
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                严重程度
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                状态
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                操作
              </th>
            </tr>
          </thead>
          <tbody className="bg-white">
            {filteredDetections.map((detection) => (
              <tr key={detection.event_id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 border border-gray-200">
                  {detection.event_id}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 border border-gray-200">
                  {detection.device_name || '未知设备'}
                </td>
                <td className="px-6 py-4 text-sm text-gray-600 border border-gray-200">
                  {detection.location || '未知位置'}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 border border-gray-200">
                  {new Date(detection.event_time).toLocaleString()}
                </td>
                <td className="px-6 py-4 whitespace-nowrap border border-gray-200">
                  <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded ${detection.severity >= 3 ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}`}>
                    {detection.severity >= 3 ? '高' : '中'}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap border border-gray-200">
                  <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded ${detection.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                    {detection.status === 'active' ? '活跃' : '已处理'}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium border border-gray-200">
                  <button className="text-blue-600 hover:text-blue-800 mr-4" onClick={() => openDetailModal(detection)}>查看</button>
                  {detection.status === 'active' && (
                    <button className="text-green-600 hover:text-green-800" onClick={() => openDetailModal(detection)}>处理</button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredDetections.length === 0 && (
        <div className="text-center py-12 text-gray-600 bg-white border border-gray-200 rounded shadow-sm">
          未找到检测事件
        </div>
      )}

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

export default DetectionsPage;