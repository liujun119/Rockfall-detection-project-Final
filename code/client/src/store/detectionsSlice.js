import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

// API基础URL
const API_BASE_URL = 'http://localhost:8000/api';

// 获取所有检测事件
export const fetchDetections = createAsyncThunk(
  'detections/fetchAll',
  async (_, { rejectWithValue, getState }) => {
    try {
      const { user } = getState();
      const response = await axios.get(`${API_BASE_URL}/detections`, {
        headers: {
          Authorization: `Bearer ${user.token}`
        }
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: '获取检测事件失败' });
    }
  }
);

// 获取设备的检测事件
export const fetchDetectionsByDeviceId = createAsyncThunk(
  'detections/fetchByDeviceId',
  async (deviceId, { rejectWithValue, getState }) => {
    try {
      const { user } = getState();
      const response = await axios.get(`${API_BASE_URL}/detections/device/${deviceId}`, {
        headers: {
          Authorization: `Bearer ${user.token}`
        }
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: '获取设备检测事件失败' });
    }
  }
);

// 获取检测事件详情
export const fetchDetectionById = createAsyncThunk(
  'detections/fetchById',
  async (eventId, { rejectWithValue, getState }) => {
    try {
      const { user } = getState();
      const response = await axios.get(`${API_BASE_URL}/detections/${eventId}`, {
        headers: {
          Authorization: `Bearer ${user.token}`
        }
      });
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: '获取检测事件详情失败' });
    }
  }
);

const detectionsSlice = createSlice({
  name: 'detections',
  initialState: {
    detections: [],
    currentDetection: null,
    loading: false,
    error: null
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    addNewDetection: (state, action) => {
      // 添加新的检测事件到列表开头
      state.detections.unshift(action.payload);
    }
  },
  extraReducers: (builder) => {
    builder
      // 获取所有检测事件
      .addCase(fetchDetections.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDetections.fulfilled, (state, action) => {
        state.loading = false;
        state.detections = action.payload;
        state.error = null;
      })
      .addCase(fetchDetections.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || '获取检测事件失败';
      })
      // 获取设备的检测事件
      .addCase(fetchDetectionsByDeviceId.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDetectionsByDeviceId.fulfilled, (state, action) => {
        state.loading = false;
        state.detections = action.payload;
        state.error = null;
      })
      .addCase(fetchDetectionsByDeviceId.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || '获取设备检测事件失败';
      })
      // 获取检测事件详情
      .addCase(fetchDetectionById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDetectionById.fulfilled, (state, action) => {
        state.loading = false;
        state.currentDetection = action.payload;
        state.error = null;
      })
      .addCase(fetchDetectionById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.message || '获取检测事件详情失败';
      });
  }
});

export const { clearError, addNewDetection } = detectionsSlice.actions;
export default detectionsSlice.reducer;