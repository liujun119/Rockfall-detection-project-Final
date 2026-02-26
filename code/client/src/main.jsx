// 直接输出日志，不依赖于任何函数调用
console.log('main.jsx模块加载 - 测试日志');

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

console.log('开始渲染App组件...');

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

console.log('App组件渲染完成...');
