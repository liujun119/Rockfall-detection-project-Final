import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchDetections } from '../store/detectionsSlice';

const DetectionsPage = () => {
  const dispatch = useDispatch();
  const { detections, loading } = useSelector(state => state.detections);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');

  useEffect(() => {
    dispatch(fetchDetections());
  }, [dispatch]);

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
                  <button className="text-blue-600 hover:text-blue-800 mr-4">查看</button>
                  {detection.status === 'active' && (
                    <button className="text-green-600 hover:text-green-800">处理</button>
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
    </div>
  );
};

export default DetectionsPage;