import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchDevices, fetchDevicesStatus, deleteDevice, createDevice, updateDevice } from '../store/devicesSlice';

const DevicesPage = () => {
  const dispatch = useDispatch();
  const { devices, loading, error } = useSelector(state => state.devices);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [currentDevice, setCurrentDevice] = useState(null);
  const [formData, setFormData] = useState({
    device_name: '',
    railway_location: '成渝铁路',
    railway_direction: '下行线',
    distance_from_reference: 0,
    left_boundary_distance: 5.0,
    left_boundary_angle: 15.0,
    right_boundary_distance: 5.0,
    right_boundary_angle: -15.0
  });

  useEffect(() => {
    // 首次加载完整数据
    dispatch(fetchDevices());

    // 每5秒自动刷新设备状态（仅状态字段，不刷新整个列表）
    const interval = setInterval(() => {
      dispatch(fetchDevicesStatus());
    }, 5000);

    return () => clearInterval(interval);
  }, [dispatch]);

  // 过滤设备
  const filteredDevices = devices.filter(device => 
    device.device_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    device.location.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDeleteDevice = (deviceId) => {
    if (window.confirm('确定要删除此设备吗？')) {
      dispatch(deleteDevice(deviceId));
    }
  };

  const handleAddDevice = () => {
    setFormData({
      device_name: '',
      railway_location: '成渝铁路',
      railway_direction: '下行线',
      distance_from_reference: 0,
      left_boundary_distance: 5.0,
      left_boundary_angle: 75.1,
      right_boundary_distance: 5.0,
      right_boundary_angle: 285.1
    });
    setIsAddModalOpen(true);
  };

  const handleEditDevice = (device) => {
    setCurrentDevice(device);
    setFormData({
      device_name: device.device_name,
      railway_location: device.railway_location || '成渝铁路',
      railway_direction: device.railway_direction || '下行线',
      distance_from_reference: device.distance_from_reference || 0,
      left_boundary_distance: device.left_boundary_distance || 5.0,
      left_boundary_angle: device.left_boundary_angle || 75.1,
      right_boundary_distance: device.right_boundary_distance || 5.0,
      right_boundary_angle: device.right_boundary_angle || 285.1
    });
    setIsEditModalOpen(true);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: ['distance_from_reference', 'left_boundary_distance', 'left_boundary_angle', 'right_boundary_distance', 'right_boundary_angle'].includes(name) ? parseFloat(value) || 0 : value
    }));
  };

  const handleFormSubmit = (e) => {
    e.preventDefault();
    
    if (isAddModalOpen) {
      dispatch(createDevice(formData));
      setIsAddModalOpen(false);
    } else if (isEditModalOpen && currentDevice) {
      dispatch(updateDevice({ deviceId: currentDevice.device_id, deviceData: formData }));
      setIsEditModalOpen(false);
      setCurrentDevice(null);
    }
  };

  if (loading) {
    return <div className="text-center py-12">加载中...</div>;
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-gray-200 pb-4">
        <h1 className="text-2xl font-bold text-gray-800">设备配置</h1>
        <p className="text-gray-600 mt-1">铁路落石检测设备的配置和管理</p>
      </div>

      <div className="flex justify-between items-center">
        <div className="relative w-64">
          <input
            type="text"
            placeholder="搜索设备..."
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
        <button
          onClick={handleAddDevice}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded flex items-center space-x-2 transition duration-300"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          <span>添加设备</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      <div className="bg-white p-6 border border-gray-200 rounded shadow-sm overflow-x-auto">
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
                设备PIN码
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
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-600 uppercase tracking-wider border border-gray-200">
                操作
              </th>
            </tr>
          </thead>
          <tbody className="bg-white">
            {filteredDevices.map((device) => (
              <tr key={device.device_id} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 border border-gray-200">
                  {device.device_id}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 border border-gray-200">
                  {device.device_name}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 border border-gray-200">
                  {device.device_pincode}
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
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium border border-gray-200">
                  <button 
                    className="text-blue-600 hover:text-blue-800 mr-4"
                    onClick={() => handleEditDevice(device)}
                  >
                    编辑
                  </button>
                  <button 
                    className="text-red-600 hover:text-red-800"
                    onClick={() => handleDeleteDevice(device.device_id)}
                  >
                    删除
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredDevices.length === 0 && (
        <div className="text-center py-12 text-gray-600 bg-white border border-gray-200 rounded shadow-sm">
          未找到设备
        </div>
      )}

      {/* 添加/编辑设备模态框 */}
      {(isAddModalOpen || isEditModalOpen) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded shadow-xl max-w-md w-full p-6 border border-gray-200">
            <h2 className="text-xl font-bold text-gray-800 mb-4 border-b border-gray-200 pb-2">
              {isAddModalOpen ? '添加设备' : '编辑设备'}
            </h2>
            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  设备名称
                </label>
                <input
                  type="text"
                  name="device_name"
                  value={formData.device_name}
                  onChange={handleFormChange}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  铁路位置
                </label>
                <select
                  name="railway_location"
                  value={formData.railway_location}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="成渝铁路">成渝铁路</option>
                  <option value="成绵乐铁路">成绵乐铁路</option>
                  <option value="成贵铁路">成贵铁路</option>
                  <option value="成渝高铁">成渝高铁</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  铁路方向
                </label>
                <select
                  name="railway_direction"
                  value={formData.railway_direction}
                  onChange={handleFormChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="下行线">下行线</option>
                  <option value="上行线">上行线</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  里程（米）
                </label>
                <input
                  type="number"
                  name="distance_from_reference"
                  value={formData.distance_from_reference}
                  onChange={handleFormChange}
                  min="0"
                  step="0.1"
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>
              <div className="border-t border-gray-200 pt-4">
                <h3 className="text-md font-medium text-gray-700 mb-3">设备参数</h3>
                
                <div className="space-y-4">
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">左侧近轨边界</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          距离(m)
                        </label>
                        <input
                          type="number"
                          name="left_boundary_distance"
                          value={formData.left_boundary_distance}
                          onChange={handleFormChange}
                          min="0"
                          step="0.1"
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          偏角(度)
                        </label>
                        <input
                          type="number"
                          name="left_boundary_angle"
                          value={formData.left_boundary_angle}
                          onChange={handleFormChange}
                          min="0"
                          max="360"
                          step="0.1"
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">右侧近轨边界</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          距离(m)
                        </label>
                        <input
                          type="number"
                          name="right_boundary_distance"
                          value={formData.right_boundary_distance}
                          onChange={handleFormChange}
                          min="0"
                          step="0.1"
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          偏角(度)
                        </label>
                        <input
                          type="number"
                          name="right_boundary_angle"
                          value={formData.right_boundary_angle}
                          onChange={handleFormChange}
                          min="0"
                          max="360"
                          step="0.1"
                          className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setIsEditModalOpen(false);
                    setCurrentDevice(null);
                  }}
                  className="px-4 py-2 border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  {isAddModalOpen ? '添加' : '保存'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DevicesPage;