import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchDevices, fetchDevicesStatus, deleteDevice, createDevice, updateDevice } from '../store/devicesSlice';
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  X, 
  Wifi, 
  WifiOff, 
  Clock, 
  MapPin,
  Save,
  Settings,
  AlertCircle
} from 'lucide-react';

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
    dispatch(fetchDevices());

    const interval = setInterval(() => {
      dispatch(fetchDevicesStatus());
    }, 5000);

    return () => clearInterval(interval);
  }, [dispatch]);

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
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">设备配置</h1>
          <p className="text-gray-500 mt-1">铁路落石检测设备的配置和管理</p>
        </div>
        <div className="mt-4 md:mt-0">
          <button
            onClick={handleAddDevice}
            className="flex items-center space-x-2 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-medium transition-all duration-200 shadow-lg shadow-primary-200"
          >
            <Plus className="w-5 h-5" />
            <span>添加设备</span>
          </button>
        </div>
      </div>

      <div className="relative max-w-md">
        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
          <Search className="w-5 h-5" />
        </div>
        <input
          type="text"
          placeholder="搜索设备名称或位置..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-12 pr-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-gray-50 hover:bg-white transition-all duration-200"
        />
      </div>

      {error && (
        <div className="flex items-center space-x-3 bg-danger-50 border border-danger-200 text-danger-700 px-4 py-3 rounded-xl">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="p-6 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center space-x-2">
            <Settings className="w-5 h-5 text-primary-600" />
            <span>设备列表</span>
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
                  设备PIN码
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  位置
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  状态
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  最后心跳
                </th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredDevices.map((device) => (
                <tr key={device.device_id} className="hover:bg-gray-50 transition-colors duration-150">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm font-medium text-gray-900">#{device.device_id}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm text-gray-900">{device.device_name}</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm text-gray-500 font-mono">{device.device_pincode}</span>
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
                        <Wifi className="w-3.5 h-3.5 mr-1.5" />
                        在线
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium bg-danger-100 text-danger-700">
                        <WifiOff className="w-3.5 h-3.5 mr-1.5" />
                        离线
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center space-x-2 text-sm text-gray-500">
                      <Clock className="w-4 h-4" />
                      <span>{device.last_heartbeat ? new Date(device.last_heartbeat).toLocaleString() : '无'}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center space-x-2">
                      <button 
                        className="p-2 text-primary-600 hover:text-primary-700 hover:bg-primary-50 rounded-lg transition-colors duration-200"
                        onClick={() => handleEditDevice(device)}
                        title="编辑"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        className="p-2 text-danger-600 hover:text-danger-700 hover:bg-danger-50 rounded-lg transition-colors duration-200"
                        onClick={() => handleDeleteDevice(device.device_id)}
                        title="删除"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {filteredDevices.length === 0 && (
        <div className="card p-12 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gray-100 rounded-full mb-4">
            <Settings className="w-8 h-8 text-gray-400" />
          </div>
          <p className="text-gray-500">未找到设备</p>
        </div>
      )}

      {(isAddModalOpen || isEditModalOpen) && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-modal max-w-lg w-full max-h-[90vh] overflow-y-auto transform animate-scaleIn">
            <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-primary-50 to-white">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-gray-900">{isAddModalOpen ? '添加设备' : '编辑设备'}</h2>
                  <p className="text-sm text-gray-500">{isAddModalOpen ? '配置新设备参数' : '修改设备配置'}</p>
                </div>
                <button
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setIsEditModalOpen(false);
                    setCurrentDevice(null);
                  }}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-all duration-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            
            <form onSubmit={handleFormSubmit} className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">设备名称</label>
                <input
                  type="text"
                  name="device_name"
                  value={formData.device_name}
                  onChange={handleFormChange}
                  required
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-gray-50 hover:bg-white transition-all duration-200"
                  placeholder="请输入设备名称"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">铁路位置</label>
                  <select
                    name="railway_location"
                    value={formData.railway_location}
                    onChange={handleFormChange}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-gray-50 hover:bg-white transition-all duration-200 appearance-none cursor-pointer"
                  >
                    <option value="成渝铁路">成渝铁路</option>
                    <option value="成绵乐铁路">成绵乐铁路</option>
                    <option value="成贵铁路">成贵铁路</option>
                    <option value="成渝高铁">成渝高铁</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">铁路方向</label>
                  <select
                    name="railway_direction"
                    value={formData.railway_direction}
                    onChange={handleFormChange}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-gray-50 hover:bg-white transition-all duration-200 appearance-none cursor-pointer"
                  >
                    <option value="下行线">下行线</option>
                    <option value="上行线">上行线</option>
                  </select>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">里程（米）</label>
                <input
                  type="number"
                  name="distance_from_reference"
                  value={formData.distance_from_reference}
                  onChange={handleFormChange}
                  min="0"
                  step="0.1"
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-gray-50 hover:bg-white transition-all duration-200"
                  placeholder="请输入里程"
                />
              </div>
              
              <div className="border-t border-gray-100 pt-5">
                <h3 className="text-sm font-semibold text-gray-900 mb-4 flex items-center space-x-2">
                  <Settings className="w-4 h-4 text-primary-600" />
                  <span>设备参数</span>
                </h3>
                
                <div className="space-y-4">
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-3">左侧近轨边界</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-2">距离(m)</label>
                        <input
                          type="number"
                          name="left_boundary_distance"
                          value={formData.left_boundary_distance}
                          onChange={handleFormChange}
                          min="0"
                          step="0.1"
                          className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-gray-50 hover:bg-white transition-all duration-200"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-2">偏角(度)</label>
                        <input
                          type="number"
                          name="left_boundary_angle"
                          value={formData.left_boundary_angle}
                          onChange={handleFormChange}
                          min="0"
                          max="360"
                          step="0.1"
                          className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-gray-50 hover:bg-white transition-all duration-200"
                        />
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-3">右侧近轨边界</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-2">距离(m)</label>
                        <input
                          type="number"
                          name="right_boundary_distance"
                          value={formData.right_boundary_distance}
                          onChange={handleFormChange}
                          min="0"
                          step="0.1"
                          className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-gray-50 hover:bg-white transition-all duration-200"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-2">偏角(度)</label>
                        <input
                          type="number"
                          name="right_boundary_angle"
                          value={formData.right_boundary_angle}
                          onChange={handleFormChange}
                          min="0"
                          max="360"
                          step="0.1"
                          className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent bg-gray-50 hover:bg-white transition-all duration-200"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end space-x-3 pt-5 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddModalOpen(false);
                    setIsEditModalOpen(false);
                    setCurrentDevice(null);
                  }}
                  className="flex items-center space-x-2 px-5 py-2.5 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50 transition-all duration-200"
                >
                  <X className="w-4 h-4" />
                  <span>取消</span>
                </button>
                <button
                  type="submit"
                  className="flex items-center space-x-2 px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white rounded-xl font-medium transition-all duration-200 shadow-lg shadow-primary-200"
                >
                  <Save className="w-4 h-4" />
                  <span>{isAddModalOpen ? '添加' : '保存'}</span>
                </button>
              </div>
            </form>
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

export default DevicesPage;
