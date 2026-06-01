import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { BarChart2, TrendingUp, Award, CheckCircle, RefreshCw, Loader2 } from 'lucide-react';
import api from '../services/api';

export default function AnalyticsPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      setRefreshing(true);
      const data = await api.getStats();
      setStats(data);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
      </div>
    );
  }

  const statusColors = {
    saved: '#3b82f6',
    applied: '#8b5cf6',
    interview: '#f59e0b',
    rejected: '#ef4444',
    accepted: '#10b981',
  };

  const chartData = stats
    ? [
        { name: 'Saved', count: stats.saved, color: statusColors.saved },
        { name: 'Applied', count: stats.applied, color: statusColors.applied },
        { name: 'Interviews', count: stats.interview, color: statusColors.interview },
        { name: 'Rejected', count: stats.rejected, color: statusColors.rejected },
        { name: 'Offers', count: stats.accepted, color: statusColors.accepted },
      ]
    : [];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight dark:text-dark-50 text-slate-800">
            Analytics Dashboard
          </h1>
          <p className="text-sm dark:text-dark-400 text-slate-500">
            Performance metrics, job match trends, and application pipeline status.
          </p>
        </div>
        <button
          onClick={fetchStats}
          disabled={refreshing}
          className="btn-secondary py-2 px-4 flex items-center gap-2 text-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Stats
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-red-500 text-sm">
          {error}
        </div>
      )}

      {/* Grid of Key KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="card flex flex-col gap-1.5 border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total Pipeline</span>
            <BarChart2 className="w-4 h-4 text-blue-500" />
          </div>
          <span className="text-3xl font-extrabold text-slate-800 dark:text-dark-50">{stats?.total || 0}</span>
          <span className="text-xs text-slate-500">Total registered submissions</span>
        </div>

        <div className="card flex flex-col gap-1.5 border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Active Applied</span>
            <TrendingUp className="w-4 h-4 text-purple-500" />
          </div>
          <span className="text-3xl font-extrabold text-slate-800 dark:text-dark-50">{stats?.applied || 0}</span>
          <span className="text-xs text-slate-500">Form submissions triggered</span>
        </div>

        <div className="card flex flex-col gap-1.5 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Interviews</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <span className="text-3xl font-extrabold text-slate-800 dark:text-dark-50">{stats?.interview || 0}</span>
          <span className="text-xs text-slate-500">Pending callbacks</span>
        </div>

        <div className="card flex flex-col gap-1.5 border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Avg Job Match</span>
            <CheckCircle className="w-4 h-4 text-emerald-500" />
          </div>
          <span className="text-3xl font-extrabold text-slate-800 dark:text-dark-50">{stats?.avg_match || 0}%</span>
          <span className="text-xs text-slate-500">Semantic resume score average</span>
        </div>
      </div>

      {/* Main Analytics Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recharts Bar Chart Card */}
        <div className="card lg:col-span-2 space-y-4">
          <h3 className="text-base font-bold dark:text-dark-50 text-slate-800">Pipeline Stages Volume</h3>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={11} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                  contentStyle={{
                    backgroundColor: '#1e293b',
                    borderColor: '#334155',
                    borderRadius: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={45}>
                  {chartData.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Breakdowns & Info Card */}
        <div className="card space-y-4">
          <h3 className="text-base font-bold dark:text-dark-50 text-slate-800">Pipeline Ratio</h3>
          <div className="space-y-4">
            {chartData.map((item, idx) => {
              const percentage = stats?.total
                ? Math.round((item.count / stats.total) * 100)
                : 0;
              return (
                <div key={idx} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-500 dark:text-dark-300">{item.name}</span>
                    <span className="font-bold dark:text-dark-100 text-slate-700">
                      {item.count} ({percentage}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-dark-700 h-2.5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${percentage}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
