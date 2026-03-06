import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';
import { logoutUser } from './userSlice';

// API基础URL
const API_BASE_URL = 'http://localhost:8000/api';

// 获取所有设备
export const fetchDevices = createAsyncThunk(
  'devices/fetchAll',
  async (_, { rejectWithValue, getState, dispatch }) => {
    try {
      const { user } = getState();

      // 检查用户是否已认证
      if (!user.token) {
        return rejectWithValue({ message: '用户未认证，请重新登录' });
      }

      const response = await axios.get(`${API_BASE_URL}/devices`, {
        headers: {
          Authorization: `Bearer ${user.token}`
        }
      });
      return response.data;
    } catch (error) {
      // 检查是否是无效的令牌错误
      if (error.response?.data?.message === '无效的令牌') {
        // 注销用户，导航将在组件中处理
        dispatch(logoutUser());
      }
      return rejectWithValue(error.response?.data || { message: '获取设备失败' });
    }
  }
);

// 获取所有设备状态（仅状态字段，用于定时刷新）
export const fetchDevicesStatus = createAsyncThunk(
  'devices/fetchStatus',
  async (_, { rejectWithValue, getState, dispatch }) => {
    try {
      const { user } = getState();

      // 检查用户是否已认证
      if (!user.token) {
        return rejectWithValue({ message: '用户未认证，请重新登录' });
      }

      const response = await axios.get(`${API_BASE_URL}/devices/status`, {
        headers: {
          Authorization: `Bearer ${user.token}`
        }
      });
      return response.data;
    } catch (error) {
      // 检查是否是无效的令牌错误
      if (error.response?.data?.message === '无效的令牌') {
        // 注销用户，导航将在组件中处理
        dispatch(logoutUser());
      }
      return rejectWithValue(error.response?.data || { message: '获取设备状态失败' });
    }
  }
);

// 获取设备详情
export const fetchDeviceById = createAsyncThunk(
  'devices/fetchById',
  async (deviceId, { rejectWithValue, getState, dispatch }) => {
    try {
      const { user } = getState();
      
      // 检查用户是否已认证
      if (!user.token) {
        return rejectWithValue({ message: '用户未认证，请重新登录' });
      }
      
      const response = await axios.get(`${API_BASE_URL}/devices/${deviceId}`, {
        headers: {
          Authorization: `Bearer ${user.token}`
        }
      });
      return response.data;
    } catch (error) {
      // 检查是否是无效的令牌错误
      if (error.response?.data?.message === '无效的令牌') {
        // 注销用户，导航将在组件中处理
        dispatch(logoutUser());
      }
      return rejectWithValue(error.response?.data || { message: '获取设备详情失败' });
    }
  }
);

// 更新设备信息
export const updateDevice = createAsyncThunk(
  'devices/update',
  async ({ deviceId, deviceData }, { rejectWithValue, getState, dispatch }) => {
    try {
      const { user } = getState();
      
      // 检查用户是否已认证
      if (!user.token) {
        return rejectWithValue({ message: '用户未认证，请重新登录' });
      }
      
      const response = await axios.put(`${API_BASE_URL}/devices/${deviceId}`, deviceData, {
        headers: {
          Authorization: `Bearer ${user.token}`
        }
      });
      return response.data;
    } catch (error) {
      // 检查是否是无效的令牌错误
      if (error.response?.data?.message === '无效的令牌') {
        // 注销用户，导航将在组件中处理
        dispatch(logoutUser());
      }
      return rejectWithValue(error.response?.data || { message: '更新设备失败' });
    }
  }
);

// 删除设备
export const deleteDevice = createAsyncThunk(
  'devices/delete',
  async (deviceId, { rejectWithValue, getState, dispatch }) => {
    try {
      const { user } = getState();
      
      // 检查用户是否已认证
      if (!user.token) {
        return rejectWithValue({ message: '用户未认证，请重新登录' });
      }
      
      const response = await axios.delete(`${API_BASE_URL}/devices/${deviceId}`, {
        headers: {
          Authorization: `Bearer ${user.token}`
        }
      });
      return { success: response.data.success, deviceId };
    } catch (error) {
      // 检查是否是无效的令牌错误
      if (error.response?.data?.message === '无效的令牌') {
        // 注销用户，导航将在组件中处理
        dispatch(logoutUser());
      }
      return rejectWithValue(error.response?.data || { message: '删除设备失败' });
    }
  }
);

// 添加设备
export const createDevice = createAsyncThunk(
  'devices/create',
  async (deviceData, { rejectWithValue, getState, dispatch }) => {
    try {
      const { user } = getState();
      
      // 检查用户是否已认证
      if (!user.token) {
        return rejectWithValue({ message: '用户未认证，请重新登录' });
      }
      
      const response = await axios.post(`${API_BASE_URL}/devices/register`, deviceData, {
        headers: {
          Authorization: `Bearer ${user.token}`,
          'Content-Type': 'application/json'
        }
      });
      
      // 显示注册成功信息，包括device_id、device_name和device_pincode
      if (response.data.success) {
        alert(`设备注册成功！\n设备ID: ${response.data.device_id}\n设备名称: ${response.data.device_name}\n设备PIN码: ${response.data.device_pincode}\n\n请记录以上信息，用于后续MCU设备的配置。`);
        return response.data;
      } else {
        return rejectWithValue(response.data || { message: '添加设备失败' });
      }
    } catch (error) {
      // 检查是否是无效的令牌错误
      if (error.response?.data?.message === '无效的令牌') {
        // 注销用户，导航将在组件中处理
        dispatch(logoutUser());
      }
      return rejectWithValue(error.response?.data || { message: '添加设备失败' });
    }
  }
);

const devicesSlice = createSlice({
  name: 'devices',
  initialState: {
    devices: [],
    currentDevice: null,
    loading: false,
    error: null
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    updateDeviceStatus: (state, action) => {
      const { device_id, status } = action.payload;
      const device = state.devices.find(d => d.device_id === device_id);
      if (device) {
        device.status = status;
      }
    }
  },
  extraReducers: (builder) => {
    builder
      // 获取所有设备
      .addCase(fetchDevices.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDevices.fulfilled, (state, action) => {
        state.loading = false;
        state.devices = action.payload;
        state.error = null;
      })
      .addCase(fetchDevices.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || '获取设备失败';
      })
      // 获取所有设备状态（仅更新状态字段，不触发loading）
      .addCase(fetchDevicesStatus.fulfilled, (state, action) => {
        // 只更新设备状态，不替换整个设备列表
        const statusMap = new Map(action.payload.map(d => [d.device_id, d]));
        state.devices.forEach(device => {
          const statusInfo = statusMap.get(device.device_id);
          if (statusInfo) {
            device.status = statusInfo.status;
            device.last_heartbeat = statusInfo.last_heartbeat;
          }
        });
      })
      // 获取设备详情
      .addCase(fetchDeviceById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDeviceById.fulfilled, (state, action) => {
        state.loading = false;
        state.currentDevice = action.payload;
        state.error = null;
      })
      .addCase(fetchDeviceById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || '获取设备详情失败';
      })
      // 更新设备
      .addCase(updateDevice.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateDevice.fulfilled, (state, action) => {
        state.loading = false;
        // 更新当前设备
        if (state.currentDevice && state.currentDevice.device_id === action.payload.device.device_id) {
          state.currentDevice = action.payload.device;
        }
        // 更新设备列表中的设备
        const index = state.devices.findIndex(d => d.device_id === action.payload.device.device_id);
        if (index !== -1) {
          state.devices[index] = action.payload.device;
        }
        state.error = null;
      })
      .addCase(updateDevice.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || '更新设备失败';
      })
      // 删除设备
      .addCase(deleteDevice.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteDevice.fulfilled, (state, action) => {
        state.loading = false;
        // 从设备列表中移除删除的设备
        state.devices = state.devices.filter(d => d.device_id !== action.payload.deviceId);
        // 如果当前设备被删除，清空当前设备
        if (state.currentDevice && state.currentDevice.device_id === action.payload.deviceId) {
          state.currentDevice = null;
        }
        state.error = null;
      })
      .addCase(deleteDevice.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || '删除设备失败';
      })
      // 添加设备
      .addCase(createDevice.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(createDevice.fulfilled, (state, action) => {
        state.loading = false;
        // 添加新设备到列表，确保数据格式一致
        const newDevice = {
          device_id: action.payload.device_id,
          device_name: action.payload.device_name,
          device_pincode: action.payload.device_pincode,
          location: `位于${action.meta.arg.railway_location || '成渝铁路'}，${action.meta.arg.railway_direction || '下行线'}，${action.meta.arg.distance_from_reference || 0}米处`,
          railway_location: action.meta.arg.railway_location,
          railway_direction: action.meta.arg.railway_direction,
          distance_from_reference: action.meta.arg.distance_from_reference,
          left_boundary_distance: action.meta.arg.left_boundary_distance,
          left_boundary_angle: action.meta.arg.left_boundary_angle,
          right_boundary_distance: action.meta.arg.right_boundary_distance,
          right_boundary_angle: action.meta.arg.right_boundary_angle,
          status: 'offline',
          last_heartbeat: null
        };
        state.devices.push(newDevice);
        state.error = null;
      })
      .addCase(createDevice.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || '添加设备失败';
      });
  }
});

export const { clearError, updateDeviceStatus } = devicesSlice.actions;
export default devicesSlice.reducer;