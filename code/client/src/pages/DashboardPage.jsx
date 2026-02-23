import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchDevices } from '../store/devicesSlice';
import { fetchDetections } from '../store/detectionsSlice';

const DashboardPage = () => {
  const dispatch = useDispatch();
  const { devices, loading: devicesLoading } = useSelector(state => state.devices);
  const { detections, loading: detectionsLoading } = useSelector(state => state.detections);

  useEffect(() => {
    dispatch(fetchDevices());
    dispatch(fetchDetections());
  }, [dispatch]);

  // 计算设备状态统计
  const deviceStatusCounts = devices.reduce((acc, device) => {
    acc[device.status] = (acc[device.status] || 0) + 1;
    return acc;
  }, {});

  // 获取最近的5个检测事件
  const recentDetections = [...detections].slice(0, 5);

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
      
      {/* 最近检测事件 */}
      <div className="bg-white p-6 border border-gray-200 rounded shadow-sm">
        <h2 className="text-lg font-semibold text-gray-700 mb-4 border-b border-gray-200 pb-2">最近检测事件</h2>
        
        {recentDetections.length > 0 ? (
          <div className="overflow-x-auto">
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
                    时间
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                    严重程度
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                    状态
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white">
                {recentDetections.map((detection) => (
                  <tr key={detection.event_id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 border border-gray-200">
                      {detection.event_id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 border border-gray-200">
                      {detection.device_name || '未知设备'}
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
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-gray-600 text-center py-4">暂无检测事件</p>
        )}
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
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 border border-gray-200">
                    {device.last_heartbeat ? new Date(device.last_heartbeat).toLocaleString() : '无'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;