import React from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from './Navbar';

const Layout = () => {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      {/* 主内容区域 */}
      <div className="w-full px-8 py-6">
        <Outlet />
      </div>
      {/* 页脚 */}
      <footer className="bg-gray-800 text-white py-6 mt-auto">
        <div className="w-full px-8">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="mb-4 md:mb-0">
              <div className="flex items-center space-x-3">
                <img 
                  src="https://www.guc.edu.cn/lib/template/scheme/images/bo-logo.png" 
                  alt="吉利学院" 
                  className="h-8 w-auto" 
                />
                <span className="font-medium">吉利学院</span>
              </div>
            </div>
            <div className="text-sm text-gray-400">
              <p>© 2026 铁路落石检测系统 | 版权所有</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Layout;