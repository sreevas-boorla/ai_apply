import { useState, useEffect } from 'react';
import { Users, Shield, Server, Terminal, Settings, AlertTriangle, CheckCircle, Search, RefreshCw, Loader2 } from 'lucide-react';
import api from '../services/api';

export default function AdminPage() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState({ scraping_logs: [], error_logs: [] });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  
  // Search and tabs states
  const [userQuery, setUserQuery] = useState('');
  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'logs' | 'health'

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const statsData = await api.getAdminStats();
      const usersData = await api.getAdminUsers();
      const logsData = await api.getAdminLogs();
      
      setStats(statsData);
      setUsers(usersData);
      setLogs(logsData);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load administrator dashboard data. Verify you are logged in with admin credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const statsData = await api.getAdminStats();
      const usersData = await api.getAdminUsers();
      const logsData = await api.getAdminLogs();
      setStats(statsData);
      setUsers(usersData);
      setLogs(logsData);
    } catch (err) {
      setError('Refresh failed: ' + err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const handleToggleStatus = async (userId, currentStatus) => {
    try {
      await api.toggleUserStatus(userId, !currentStatus);
      // Update local state
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, is_active: !currentStatus } : u));
    } catch (err) {
      alert('Error updating user status: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleTierChange = async (userId, newTier) => {
    try {
      await api.updateUserTier(userId, newTier);
      // Update local state
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, subscription_tier: newTier } : u));
    } catch (err) {
      alert('Error changing subscription tier: ' + (err.response?.data?.detail || err.message));
    }
  };

  const filteredUsers = users.filter(u => 
    u.email.toLowerCase().includes(userQuery.toLowerCase()) || 
    u.full_name.toLowerCase().includes(userQuery.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-40">
        <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-500/10 border border-red-500/20 text-red-500 rounded-xl flex flex-col gap-4 max-w-lg mx-auto mt-10">
        <div className="flex items-center gap-2 font-bold">
          <AlertTriangle className="w-5 h-5" /> Access Denied
        </div>
        <p className="text-sm">{error}</p>
        <button onClick={loadData} className="btn-secondary self-start py-2 px-4 text-xs font-semibold">
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Title Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800 dark:text-dark-50 flex items-center gap-2">
            <Shield className="w-6 h-6 text-primary-500" /> Admin Control Panel
          </h1>
          <p className="text-sm text-slate-500 dark:text-dark-400">Monitor system metrics, audit users, review scraper runs, and manage plans.</p>
        </div>
        <button onClick={handleRefresh} disabled={refreshing} className="btn-secondary p-2 flex.items-center gap-1.5 text-xs font-semibold">
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* KPI Cards Grid */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="card">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total User Profiles</p>
            <p className="text-2xl font-bold text-slate-800 dark:text-white mt-1">{stats.total_users}</p>
            <p className="text-[10px] text-emerald-500 mt-0.5">{stats.active_users} accounts active</p>
          </div>
          <div className="card">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Scraped Job Pool</p>
            <p className="text-2xl font-bold text-slate-800 dark:text-white mt-1">{stats.total_jobs}</p>
            <p className="text-[10px] text-slate-400 mt-0.5">Aggregator online</p>
          </div>
          <div className="card">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Forms AutoFilled</p>
            <p className="text-2xl font-bold text-slate-800 dark:text-white mt-1">{stats.total_applications}</p>
            <p className="text-[10px] text-primary-500 mt-0.5">All automation pipelines OK</p>
          </div>
          <div className="card">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Pro / Ent Subscribers</p>
            <p className="text-2xl font-bold text-slate-800 dark:text-white mt-1">
              {stats.subscriptions.pro + stats.subscriptions.enterprise}
            </p>
            <p className="text-[10px] text-purple-400 mt-0.5">{stats.subscriptions.free} on Free plan</p>
          </div>
        </div>
      )}

      {/* Navigation tabs */}
      <div className="flex border-b border-slate-200 dark:border-dark-700/50">
        <button
          onClick={() => setActiveTab('users')}
          className={`py-2.5 px-4 text-sm font-semibold border-b-2 -mb-[2px] transition-colors flex items-center gap-1.5 ${activeTab === 'users' ? 'border-primary-500 text-primary-500' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          <Users className="w-4 h-4" /> User Management
        </button>
        <button
          onClick={() => setActiveTab('logs')}
          className={`py-2.5 px-4 text-sm font-semibold border-b-2 -mb-[2px] transition-colors flex items-center gap-1.5 ${activeTab === 'logs' ? 'border-primary-500 text-primary-500' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          <Terminal className="w-4 h-4" /> System & Scraping Logs
        </button>
        <button
          onClick={() => setActiveTab('health')}
          className={`py-2.5 px-4 text-sm font-semibold border-b-2 -mb-[2px] transition-colors flex items-center gap-1.5 ${activeTab === 'health' ? 'border-primary-500 text-primary-500' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          <Server className="w-4 h-4" /> System Health
        </button>
      </div>

      {/* Tab Content 1: User Management */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex max-w-xs relative items-center">
            <Search className="w-4 h-4 text-slate-400 absolute left-3" />
            <input
              type="text"
              placeholder="Search by name or email..."
              className="w-full bg-transparent border border-slate-200 dark:border-dark-700 rounded-xl pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-primary-500"
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
            />
          </div>

          <div className="card overflow-x-auto p-0">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-dark-700 text-xs font-bold text-slate-400 uppercase bg-slate-50/50 dark:bg-dark-900/10">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Subscription Plan</th>
                  <th className="py-3 px-4">Account Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-dark-800 text-sm">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800 dark:text-dark-100">{u.full_name || 'No Name Set'}</div>
                      <div className="text-xs text-slate-400">{u.email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${u.is_admin ? 'bg-indigo-500/10 text-indigo-500' : 'bg-slate-500/10 text-slate-400'}`}>
                        {u.is_admin ? 'Admin' : 'User'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={u.subscription_tier}
                        onChange={(e) => handleTierChange(u.id, e.target.value)}
                        className="bg-transparent border border-slate-200 dark:border-dark-700 rounded-lg px-2 py-1 text-xs focus:outline-none"
                      >
                        <option value="free">Free Plan</option>
                        <option value="pro">Pro Plan</option>
                        <option value="enterprise">Enterprise</option>
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${u.is_active ? 'text-emerald-500' : 'text-red-500'}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${u.is_active ? 'bg-emerald-500' : 'bg-red-500'}`} />
                        {u.is_active ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleToggleStatus(u.id, u.is_active)}
                        className={`text-xs font-semibold py-1 px-3 rounded-lg border transition-all ${u.is_active ? 'bg-red-500/10 text-red-500 border-red-500/20 hover:bg-red-500/20' : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20 hover:bg-emerald-500/20'}`}
                      >
                        {u.is_active ? 'Suspend Account' : 'Activate Account'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab Content 2: System Logs */}
      {activeTab === 'logs' && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Scraping Runs */}
          <div className="card space-y-3">
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Terminal className="w-4 h-4 text-primary-500" /> Job Scraper Execution Logs
            </h2>
            <div className="bg-slate-950 text-slate-300 font-mono text-xs p-4 rounded-xl space-y-2.5 h-[360px] overflow-y-auto">
              {logs.scraping_logs.map((log, idx) => (
                <div key={idx} className="border-b border-slate-900 pb-2">
                  <span className="text-slate-500">[{new Date(log.timestamp).toLocaleTimeString()}]</span>{' '}
                  <span className="text-emerald-400">[{log.service}]</span>{' '}
                  <span className="text-slate-400">{log.message}</span>
                </div>
              ))}
            </div>
          </div>

          {/* System Errors */}
          <div className="card space-y-3 border-red-500/10 bg-red-500/[0.01]">
            <h2 className="text-sm font-bold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-red-500" /> System Errors & Alerts
            </h2>
            <div className="bg-slate-950 text-slate-300 font-mono text-xs p-4 rounded-xl space-y-2.5 h-[360px] overflow-y-auto">
              {logs.error_logs.map((log, idx) => (
                <div key={idx} className="border-b border-slate-900 pb-2">
                  <span className="text-slate-500">[{new Date(log.timestamp).toLocaleTimeString()}]</span>{' '}
                  <span className="text-red-400">[{log.service}]</span>{' '}
                  <span className="text-slate-400">{log.message}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab Content 3: System Health */}
      {activeTab === 'health' && stats && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Health Metrics */}
          <div className="card space-y-4">
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider">Performance Audit</h2>
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span>Server CPU Load</span>
                  <span>{stats.system_health.cpu_usage_pct}%</span>
                </div>
                <div className="w-full bg-slate-200 dark:bg-dark-800 rounded-full h-2">
                  <div className="bg-primary-500 h-2 rounded-full" style={{ width: `${stats.system_health.cpu_usage_pct}%` }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span>Memory Usage</span>
                  <span>{stats.system_health.memory_usage_pct}%</span>
                </div>
                <div className="w-full bg-slate-200 dark:bg-dark-800 rounded-full h-2">
                  <div className="bg-indigo-500 h-2 rounded-full" style={{ width: `${stats.system_health.memory_usage_pct}%` }} />
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-dark-750 pt-4 grid grid-cols-2 gap-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-500">
                  <CheckCircle className="w-4 h-4" /> DB Connection: OK
                </div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-500">
                  <CheckCircle className="w-4 h-4" /> Playwright Worker: OK
                </div>
              </div>
            </div>
          </div>

          {/* API Metrics */}
          <div className="card space-y-4">
            <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider">API Usage Metrics</h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-50 dark:bg-dark-900/35 p-3 rounded-lg border border-slate-100 dark:border-dark-850">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">24h HTTP Requests</p>
                <p className="text-lg font-bold text-slate-800 dark:text-white mt-0.5">{stats.api_usage_metrics.total_api_requests_24h}</p>
              </div>
              <div className="bg-slate-50 dark:bg-dark-900/35 p-3 rounded-lg border border-slate-100 dark:border-dark-850">
                <p className="text-[10px] text-slate-400 uppercase font-semibold">Average Response Time</p>
                <p className="text-lg font-bold text-slate-800 dark:text-white mt-0.5">{stats.api_usage_metrics.average_response_ms} ms</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
