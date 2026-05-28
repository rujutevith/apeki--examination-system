import React from 'react';
import { NavLink } from 'react-router-dom';
import { 
  HomeIcon, 
  UserGroupIcon, 
  AcademicCapIcon, 
  BookOpenIcon, 
  ClipboardDocumentListIcon,
  ArrowRightOnRectangleIcon,
  DocumentTextIcon,
  ChartBarIcon
} from '@heroicons/react/24/outline';
import { useAuth } from '../contexts/AuthContext.jsx';

const Sidebar = () => {
  const { logout, user } = useAuth();
  
  const menuItems = [
    { path: '/', name: 'Dashboard', icon: HomeIcon, roles: ['admin', 'teacher', 'student'] },
    { path: '/students', name: 'Students', icon: UserGroupIcon, roles: ['admin', 'teacher'] },
    { path: '/teachers', name: 'Teachers', icon: AcademicCapIcon, roles: ['admin'] },
    { path: '/courses', name: 'Courses', icon: BookOpenIcon, roles: ['admin', 'teacher', 'student'] },
    { path: '/examinations', name: 'Exams', icon: ClipboardDocumentListIcon, roles: ['admin', 'teacher'] },
    { path: '/online-exam', name: 'Take Exam', icon: DocumentTextIcon, roles: ['student'] },
    { path: '/results', name: 'Results', icon: ChartBarIcon, roles: ['admin', 'teacher', 'student'] },
  ];

  const filteredItems = menuItems.filter(item => 
    item.roles.includes(user?.role)
  );

  return (
    <div className="w-64 bg-blackblue text-white flex flex-col">
      <div className="p-6">
        <h1 className="text-xl font-bold">APEKI TUMBA TSS</h1>
        <p className="text-xs mt-1 opacity-75">Online Examination System</p>
        {user && (
          <p className="text-xs mt-2 opacity-75 capitalize">Role: {user.role}</p>
        )}
      </div>
      
      <nav className="flex-1 px-4 space-y-2">
        {filteredItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `flex items-center space-x-3 px-4 py-3 rounded-lg transition duration-200 ${
                isActive ? 'bg-blue-600' : 'hover:bg-gray-700'
              }`
            }
          >
            <item.icon className="h-5 w-5" />
            <span>{item.name}</span>
          </NavLink>
        ))}
      </nav>
      
      <div className="p-4 border-t border-gray-700">
        <div className="mb-4 px-4 py-2 bg-gray-800 rounded-lg">
          <p className="text-xs opacity-75">Logged in as</p>
          <p className="text-sm font-semibold truncate">{user?.full_name}</p>
          <p className="text-xs opacity-75 capitalize">{user?.role}</p>
        </div>
        <button
          onClick={logout}
          className="flex items-center space-x-3 px-4 py-3 w-full rounded-lg hover:bg-gray-700 transition duration-200"
        >
          <ArrowRightOnRectangleIcon className="h-5 w-5" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
};

export default Sidebar;