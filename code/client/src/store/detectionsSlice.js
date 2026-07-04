import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

// API基础URL
const API_BASE_URL = 'http://localhost:8000/api';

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

export const fetchDetectionsStatus = createAsyncThunk(
  'detections/fetchStatus',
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
      return rejectWithValue(error.response?.data || { message: '获取检测事件状态失败' });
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
      .addCase(fetchDetectionsStatus.pending, (state) => {
        state.error = null;
      })
      .addCase(fetchDetectionsStatus.fulfilled, (state, action) => {
        const newDetections = action.payload;
        if (!newDetections || newDetections.length === 0) return;
        
        const newMap = new Map(newDetections.map(d => [d.event_id, d]));
        const hasChanges = state.detections.length !== newDetections.length || 
          state.detections.some(d => {
            const newD = newMap.get(d.event_id);
            if (!newD) return true;
            return d.status !== newD.status || 
                   d.severity !== newD.severity ||
                   d.event_time !== newD.event_time;
          });
        
        if (hasChanges) {
          state.detections = newDetections;
        }
      })
      .addCase(fetchDetectionsStatus.rejected, (state, action) => {
        state.error = action.payload?.message || '获取检测事件状态失败';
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