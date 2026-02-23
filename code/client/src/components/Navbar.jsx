import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logoutUser } from '../store/userSlice';

const Navbar = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isAuthenticated, username, role } = useSelector(state => state.user);

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/login');
  };

  return (
    <nav className="bg-blue-600 text-white shadow-md">
      <div className="container mx-auto px-4 py-3">
        <div className="flex justify-between items-center">
          {/* 左侧 Logo 和标题 */}
          <div className="flex items-center space-x-4">
            <div className="text-xl font-bold">铁路落石检测系统</div>
            <div className="text-sm bg-white text-blue-600 px-2 py-1 rounded">吉利学院</div>
            {isAuthenticated && (
              <div className="hidden md:flex space-x-6">
                <Link to="/dashboard" className="hover:text-blue-200">仪表盘</Link>
                <Link to="/devices" className="hover:text-blue-200">设备管理</Link>
                <Link to="/detections" className="hover:text-blue-200">检测记录</Link>
              </div>
            )}
          </div>

          {/* 右侧用户信息 */}
          <div className="flex items-center space-x-4">
            {isAuthenticated ? (
              <>
                <div className="flex items-center space-x-2">
                  <span>{username}</span>
                  {role === 'admin' && <span className="bg-yellow-500 text-xs px-2 py-1 rounded">管理员</span>}
                </div>
                <button 
                  onClick={handleLogout}
                  className="bg-red-500 hover:bg-red-600 px-3 py-1 rounded"
                >
                  退出
                </button>
              </>
            ) : (
              <Link to="/login" className="bg-blue-700 hover:bg-blue-800 px-3 py-1 rounded">
                登录
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;