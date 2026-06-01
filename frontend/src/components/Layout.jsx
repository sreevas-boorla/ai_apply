import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { LayoutDashboard, Briefcase, FileText, Send, User, LogOut, Zap, Menu, BarChart2, Sparkles, Settings, Bell, RefreshCw, Trash, BookOpen, Shield } from 'lucide-react';
import { useState, useEffect } from 'react';
import api from '../services/api';

const NAV = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/jobs', icon: Briefcase, label: 'Jobs' },
  { to: '/resumes', icon: FileText, label: 'Resumes' },
  { to: '/cover-letters', icon: Sparkles, label: 'Cover Letters' },
  { to: '/applications', icon: Send, label: 'Applications' },
  { to: '/interview-prep', icon: BookOpen, label: 'Interview Prep' },
  { to: '/analytics', icon: BarChart2, label: 'Analytics' },
  { to: '/profile', icon: User, label: 'Profile' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Notifications State
  const [notifications, setNotifications] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 5000); // Poll notifications every 5 seconds
    return () => clearInterval(interval);
  }, []);

  const loadNotifications = async () => {
    try {
      const list = await api.getNotifications();
      setNotifications(list);
    } catch (err) {
      console.warn('Failed to load notifications:', err.message);
    }
  };

  const handleClearNotifications = async () => {
    try {
      await api.clearNotifications();
      setNotifications([]);
    } catch (err) {
      console.error(err.message);
    }
  };

  const handleOpenDropdown = async () => {
    const nextState = !notifOpen;
    setNotifOpen(nextState);
    if (nextState && notifications.some(n => !n.is_read)) {
      for (const n of notifications) {
        if (!n.is_read) {
          try {
            await api.markNotificationRead(n.id);
          } catch (e) {
            console.error(e);
          }
        }
      }
      loadNotifications();
    }
  };

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-dark-900 text-slate-900 dark:text-dark-50 flex">
      {/* Mobile overlay */}
      {sidebarOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Sidebar */}
      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white dark:bg-dark-800/80 backdrop-blur-xl border-r border-slate-200 dark:border-dark-700/50 flex flex-col transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        {/* Logo */}
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200 dark:border-dark-700/50">
          <div className="w-8 h-8 bg-gradient-to-br from-primary-500 to-purple-600 rounded-lg flex items-center justify-center">
            <Zap className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-bold bg-gradient-to-r from-slate-800 to-slate-600 dark:from-white dark:to-dark-300 bg-clip-text text-transparent">AutoApply AI</span>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {NAV.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${isActive ? 'bg-primary-600/15 text-primary-600 dark:text-primary-400 shadow-sm' : 'text-slate-500 dark:text-dark-400 hover:text-slate-800 dark:hover:text-dark-200 hover:bg-slate-100 dark:hover:bg-dark-700/50'}`}>
              <Icon className="w-4.5 h-4.5" />
              {label}
            </NavLink>
          ))}
          {user?.is_admin && (
            <NavLink to="/admin" onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${isActive ? 'bg-indigo-600/15 text-indigo-600 dark:text-indigo-400 shadow-sm' : 'text-slate-500 dark:text-dark-400 hover:text-slate-800 dark:hover:text-dark-200 hover:bg-slate-100 dark:hover:bg-dark-700/50'}`}>
              <Shield className="w-4.5 h-4.5" />
              Admin Panel
            </NavLink>
          )}
        </nav>

        {/* User */}
        <div className="p-3 border-t border-slate-200 dark:border-dark-700/50">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-lg flex items-center justify-center text-white text-xs font-bold">
              {(user?.full_name || user?.email || '?')[0].toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-800 dark:text-white truncate">{user?.full_name || 'User'}</p>
              <p className="text-[11px] text-slate-400 dark:text-dark-400 truncate">{user?.email}</p>
            </div>
            <button onClick={handleLogout} className="text-slate-400 hover:text-red-500 dark:text-dark-400 dark:hover:text-red-400 transition-colors" title="Logout">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Main Container */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Row (Global Header Bar) */}
        <header className="h-16 bg-white dark:bg-dark-800/60 backdrop-blur-xl border-b border-slate-200 dark:border-dark-700/50 flex items-center justify-between px-6 z-30">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="text-slate-500 dark:text-dark-400 hover:text-slate-800 dark:hover:text-white lg:hidden">
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-semibold text-slate-800 dark:text-white hidden lg:inline">Welcome Back, {user?.full_name || 'User'}</span>
            <span className="font-semibold text-slate-800 dark:text-white lg:hidden">AutoApply AI</span>
          </div>

          <div className="flex items-center gap-4">
            {/* Notifications Alert Dropdown */}
            <div className="relative">
              <button
                onClick={handleOpenDropdown}
                className="relative p-2 rounded-xl bg-slate-100 dark:bg-dark-900 border border-slate-200 dark:border-dark-700 text-slate-600 dark:text-dark-300 hover:bg-slate-200 dark:hover:bg-dark-800 transition-all"
              >
                <Bell className="w-4 h-4" />
                {notifications.filter(n => !n.is_read).length > 0 && (
                  <span className="absolute -top-1 -right-1 w-3 h-3 bg-primary-500 rounded-full border-2 border-white dark:border-dark-900 animate-pulse" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2.5 w-80 bg-white dark:bg-dark-800 border border-slate-200 dark:border-dark-700 rounded-2xl shadow-xl z-50 overflow-hidden animate-fadeIn">
                  <div className="flex items-center justify-between p-3.5 border-b border-slate-100 dark:border-dark-700">
                    <span className="text-xs font-bold text-slate-700 dark:text-dark-200 uppercase tracking-wider flex items-center gap-1.5">
                      Notifications ({notifications.filter(n => !n.is_read).length} unread)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button onClick={loadNotifications} className="p-1 hover:bg-slate-100 dark:hover:bg-dark-700 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-dark-200">
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      {notifications.length > 0 && (
                        <button onClick={handleClearNotifications} className="p-1 hover:bg-red-500/10 rounded-lg text-slate-400 hover:text-red-500">
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-dark-750">
                    {notifications.length === 0 ? (
                      <div className="py-10 text-center text-xs text-slate-400">
                        No new notifications
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className={`p-3 hover:bg-slate-50 dark:hover:bg-dark-900/40 transition-colors space-y-1 ${!n.is_read ? 'bg-primary-500/5 dark:bg-primary-500/5 border-l-2 border-primary-500' : ''}`}>
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-bold text-slate-800 dark:text-dark-100">{n.title}</span>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-dark-400 leading-normal">{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Avatar badge */}
            <div className="w-9.5 h-9.5 bg-gradient-to-br from-primary-500 to-indigo-600 rounded-xl flex items-center justify-center text-white text-xs font-bold shadow-md shadow-primary-500/10">
              {(user?.full_name || user?.email || '?')[0].toUpperCase()}
            </div>
          </div>
        </header>

        {/* Child Router Target */}
        <main className="flex-1 p-6 lg:p-8 overflow-y-auto bg-slate-50 dark:bg-dark-900">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
