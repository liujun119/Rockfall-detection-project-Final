import { configureStore } from '@reduxjs/toolkit';
import userReducer from './userSlice';
import devicesReducer from './devicesSlice';
import detectionsReducer from './detectionsSlice';

export const store = configureStore({
  reducer: {
    user: userReducer,
    devices: devicesReducer,
    detections: detectionsReducer,
  },
});