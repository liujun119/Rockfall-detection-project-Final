import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import axios from 'axios';

// API基础URL
const API_BASE_URL = 'http://localhost:8000/api';

// 登录异步操作
export const loginUser = createAsyncThunk(
  'user/login',
  async (userData, { rejectWithValue }) => {
    try {
      const response = await axios.post(`${API_BASE_URL}/auth/login`, userData);
      
      // 保存认证令牌到本地存储
      if (response.data.success && response.data.token) {
        localStorage.setItem('authToken', response.data.token);
        localStorage.setItem('user', JSON.stringify({
          user_id: response.data.user_id,
          username: response.data.username,
          role: response.data.role
        }));
      }
      
      return response.data;
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: '登录失败' });
    }
  }
);

// 注销异步操作
export const logoutUser = createAsyncThunk(
  'user/logout',
  async (_, { rejectWithValue }) => {
    try {
      // 清除本地存储中的认证信息
      localStorage.removeItem('authToken');
      localStorage.removeItem('user');
      return { success: true };
    } catch (error) {
      return rejectWithValue(error.response?.data || { message: '注销失败' });
    }
  }
);

// 从本地存储初始化用户状态
const initializeUserFromStorage = () => {
  const userStr = localStorage.getItem('user');
  const token = localStorage.getItem('authToken');
  
  if (userStr && token) {
    try {
      const user = JSON.parse(userStr);
      return {
        user_id: user.user_id,
        username: user.username,
        role: user.role,
        token,
        isAuthenticated: true,
        loading: false,
        error: null
      };
    } catch (error) {
      // 清除无效的本地存储数据
      localStorage.removeItem('user');
      localStorage.removeItem('authToken');
    }
  }
  
  return {
    user_id: null,
    username: null,
    role: null,
    token: null,
    isAuthenticated: false,
    loading: false,
    error: null
  };
};

const userSlice = createSlice({
  name: 'user',
  initialState: initializeUserFromStorage(),
  reducers: {
    clearError: (state) => {
      state.error = null;
    }
  },
  extraReducers: (builder) => {
    builder
      // 登录操作
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.isAuthenticated = true;
        state.user_id = action.payload.user_id;
        state.username = action.payload.username;
        state.role = action.payload.role;
        state.token = action.payload.token;
        state.error = null;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.isAuthenticated = false;
        state.error = action.payload?.message || '登录失败';
      })
      // 注销操作
      .addCase(logoutUser.fulfilled, (state) => {
        state.user_id = null;
        state.username = null;
        state.role = null;
        state.token = null;
        state.isAuthenticated = false;
        state.loading = false;
        state.error = null;
      });
  }
});

export const { clearError } = userSlice.actions;
export default userSlice.reducer;