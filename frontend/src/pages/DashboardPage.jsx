import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Briefcase, CheckCircle, Clock, TrendingUp, Target, Sparkles, Plus, Loader2, ArrowUpRight } from 'lucide-react';
import api from '../services/api';

const COLORS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#ef4444', '#10b981'];

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [apps, setApps] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [statsData, appsData, recsData] = await Promise.all([
        api.getStats(),
        api.getApps(),
        api.getRecommendations(3).catch(() => []) // Fallback to empty array if no resumes/embeddings exist yet
      ]);
      setStats(statsData);
      setApps(appsData);
      setRecommendations(recsData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveRecommendation = async (jobId) => {
    try {
      setActionLoading(jobId);
      await api.createApp({
        job_id: jobId,
        status: 'saved',
        notes: 'Saved from AI semantic recommendations panel.'
      });
      alert('Job successfully saved to your application tracking pipeline!');
      // Reload applications list and stats
      const [updatedApps, updatedStats] = await Promise.all([api.getApps(), api.getStats()]);
      setApps(updatedApps);
      setStats(updatedStats);
    } catch (err) {
      alert(err.message);
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <LoadingSkeleton />;

  const pieData = ['saved', 'applied', 'interview', 'rejected', 'accepted']
    .map(s => ({
      name: s.charAt(0).toUpperCase() + s.slice(1),
      value: stats?.[s] || 0
    }))
    .filter(d => d.value > 0);

  const recentApps = apps.slice(0, 5);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-800 dark:text-dark-50">
          Dashboard Overview
        </h1>
        <p className="text-sm text-slate-500 dark:text-dark-400">
          Monitor your job hunt, semantic match stats, and automated applications queue.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-red-500 text-sm">
          {error}
        </div>
      )}

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard icon={<Briefcase className="w-5 h-5" />} label="Total Pipeline" value={stats?.total || 0} color="text-primary-500" />
        <StatCard icon={<Clock className="w-5 h-5" />} label="Saved Drafts" value={stats?.saved || 0} color="text-blue-500" />
        <StatCard icon={<TrendingUp className="w-5 h-5" />} label="Form Submissions" value={stats?.applied || 0} color="text-purple-500" />
        <StatCard icon={<CheckCircle className="w-5 h-5" />} label="Callbacks" value={stats?.interview || 0} color="text-amber-500" />
        <StatCard icon={<Target className="w-5 h-5" />} label="Avg Match Score" value={`${stats?.avg_match || 0}%`} color="text-emerald-500" />
      </div>

      {/* Charts & AI Panels Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pie Distribution Chart */}
        <div className="card lg:col-span-1 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-700 dark:text-dark-300 uppercase tracking-wider mb-4">Application Distribution</h3>
            {pieData.length > 0 ? (
              <div className="h-[220px] w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={4} stroke="none">
                      {pieData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '12px', color: '#f8fafc' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[220px] flex flex-col items-center justify-center text-slate-400 text-sm">
                <Briefcase className="w-8 h-8 opacity-40 mb-2" />
                <span>No distribution data yet</span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2.5 mt-2">
            {pieData.map((d, i) => (
              <div key={d.name} className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-dark-400">
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                <span>{d.name}: {d.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Bar Activity Chart */}
        <div className="card lg:col-span-1">
          <h3 className="text-sm font-bold text-slate-700 dark:text-dark-300 uppercase tracking-wider mb-4">Volume breakdown</h3>
          {pieData.length > 0 ? (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pieData} margin={{ left: -25, right: 5 }}>
                  <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '12px', color: '#f8fafc' }} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={35}>
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[250px] flex items-center justify-center text-slate-400 text-sm">
              No breakdown charts available
            </div>
          )}
        </div>

        {/* AI Recommendations Panel */}
        <div className="card lg:col-span-1 space-y-4">
          <div className="flex items-center justify-between border-b dark:border-dark-700 border-slate-200 pb-3">
            <h3 className="text-sm font-bold text-slate-700 dark:text-dark-300 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-primary-500" /> Recommended for You
            </h3>
          </div>
          
          {recommendations.length === 0 ? (
            <div className="text-center py-10 text-slate-400 space-y-2">
              <Sparkles className="w-8 h-8 mx-auto stroke-[1.2] opacity-50" />
              <p className="text-xs">No AI matching recommendations available.</p>
              <p className="text-[10px] text-slate-500">Ensure you have uploaded a resume to parse and generate embeddings.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recommendations.map(rec => (
                <div
                  key={rec.job.id}
                  className="p-3 bg-slate-50 dark:bg-dark-900/40 border border-slate-200 dark:border-dark-700/50 rounded-xl hover:border-primary-500 transition-all flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <h4 className="font-semibold text-xs text-slate-800 dark:text-dark-100 truncate flex items-center gap-1">
                      {rec.job.title}
                      {rec.job.url && (
                        <a href={rec.job.url} target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-primary-500">
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </h4>
                    <p className="text-[10px] text-slate-400 truncate">{rec.job.company} · {rec.job.location}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                        rec.match_score >= 75 ? 'bg-emerald-500/10 text-emerald-500' : rec.match_score >= 50 ? 'bg-amber-500/10 text-amber-500' : 'bg-red-500/10 text-red-500'
                      }`}>
                        {rec.match_score}% Match
                      </span>
                    </div>
                  </div>
                  
                  <button
                    onClick={() => handleSaveRecommendation(rec.job.id)}
                    disabled={actionLoading === rec.job.id}
                    className="btn-primary p-2 flex items-center justify-center rounded-lg text-xs"
                    title="Save to Application Tracker"
                  >
                    {actionLoading === rec.job.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Applications Table */}
      <div className="card">
        <h3 className="text-sm font-bold text-slate-700 dark:text-dark-300 uppercase tracking-wider mb-4">Recent Applications</h3>
        {recentApps.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-dark-700/60 text-slate-400 text-xs">
                  <th className="pb-3 font-semibold">Vacancy / Company</th>
                  <th className="pb-3 font-semibold">Match Score</th>
                  <th className="pb-3 font-semibold">Tracking Status</th>
                  <th className="pb-3 font-semibold text-right">Applied Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-150 dark:divide-dark-700/50 text-xs">
                {recentApps.map(app => (
                  <tr key={app.id} className="hover:bg-slate-50/40 dark:hover:bg-dark-900/20">
                    <td className="py-3">
                      <p className="font-semibold text-slate-800 dark:text-dark-100">{app.job?.title || 'Unknown Job'}</p>
                      <p className="text-[10px] text-slate-400">{app.job?.company || ''}</p>
                    </td>
                    <td className="py-3">
                      {app.match_score > 0 ? (
                        <span className={`font-bold ${
                          app.match_score >= 75 ? 'text-emerald-500' : app.match_score >= 50 ? 'text-amber-500' : 'text-red-500'
                        }`}>
                          {app.match_score}%
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={app.status} />
                    </td>
                    <td className="py-3 text-right text-slate-400">
                      {new Date(app.updated_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-12 text-slate-400">
            <Briefcase className="w-10 h-10 mx-auto mb-3 stroke-[1.2] opacity-50" />
            <p className="font-medium">No application tracked yet</p>
            <p className="text-xs mt-1">Aggregate postings, find recommendation lists, and submit!</p>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, color }) {
  return (
    <div className="card flex items-start justify-between gap-4">
      <div className="space-y-2">
        <span className="text-xs font-semibold text-slate-400 dark:text-dark-400 uppercase tracking-wider">{label}</span>
        <h4 className="text-2xl font-extrabold text-slate-800 dark:text-dark-50">{value}</h4>
      </div>
      <div className={`p-2.5 rounded-xl bg-slate-100 dark:bg-dark-900 border border-slate-200 dark:border-dark-700/50 ${color}`}>
        {icon}
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  const badgeClasses = {
    saved: 'badge-blue',
    filling: 'badge-blue',
    pending_approval: 'badge-yellow',
    submitting: 'badge-blue',
    applied: 'badge-purple',
    interview: 'badge-yellow',
    rejected: 'badge-red',
    accepted: 'badge-green',
    failed: 'badge-red'
  };
  return (
    <span className={`badge ${badgeClasses[status] || 'badge-gray'} capitalize`}>
      {status.replace('_', ' ')}
    </span>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 bg-slate-200 dark:bg-dark-800 rounded-lg w-48" />
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="h-24 bg-slate-200 dark:bg-dark-800 rounded-2xl border border-slate-200 dark:border-dark-700/50" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="h-80 bg-slate-200 dark:bg-dark-800 rounded-2xl lg:col-span-2 border border-slate-200 dark:border-dark-700/50" />
        <div className="h-80 bg-slate-200 dark:bg-dark-800 rounded-2xl lg:col-span-1 border border-slate-200 dark:border-dark-700/50" />
      </div>
    </div>
  );
}
