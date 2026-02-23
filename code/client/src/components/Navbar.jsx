import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logoutUser } from '../store/userSlice';

const Navbar = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, username, role } = useSelector(state => state.user);

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/login');
  };

  // 获取当前路径
  const currentPath = location.pathname;

  // 导航项配置
  const navItems = [
    { path: '/dashboard', label: '仪表盘' },
    { path: '/devices', label: '设备配置' },
    { path: '/detections', label: '检测记录' }
  ];

  return (
    <nav className="bg-blue-600 text-white shadow-lg">
      <div className="w-full px-6 py-3">
        <div className="flex justify-between items-center">
          {/* 左侧 Logo 和标题 */}
          <div className="flex items-center space-x-4">
            <div className="flex items-center">
              <img 
                src="https://www.guc.edu.cn/lib/template/scheme/images/bo-logo.png" 
                alt="吉利学院" 
                className="h-10 w-auto" 
              />
            </div>
            <div className="text-xl font-bold">铁路落石检测系统</div>
          </div>

          {/* 中间导航 */}
          {isAuthenticated && (
            <div className="flex space-x-8">
              {navItems.map((item) => (
                <Link 
                  key={item.path}
                  to={item.path}
                  className={`px-4 py-2 transition-all duration-300 ${currentPath === item.path ? 'text-white font-bold border-b-2 border-white' : 'text-white hover:text-blue-200'}`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          )}

          {/* 右侧用户信息 */}
          <div className="flex items-center space-x-4">
            {isAuthenticated ? (
              <>
                <div className="flex items-center space-x-2">
                  <span className="text-sm">{username}</span>
                  {role === 'admin' && <span className="bg-yellow-500 text-xs px-2 py-1 rounded font-medium">管理员</span>}
                </div>
                <button 
                  onClick={handleLogout}
                  className="bg-transparent hover:bg-red-700 text-white border border-white px-4 py-1 rounded transition-all duration-300"
                >
                  退出
                </button>
              </>
            ) : (
              <Link to="/login" className="bg-transparent hover:bg-blue-700 text-white border border-white px-4 py-1 rounded transition-all duration-300">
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