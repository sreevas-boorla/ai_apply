import { useState, useEffect } from 'react';
import { Briefcase, Trash2, Filter, Play, CheckCircle, XCircle, Eye, AlertCircle, Loader2, Download } from 'lucide-react';
import api from '../services/api';

const STATUS_OPTS = ['all', 'saved', 'filling', 'pending_approval', 'submitting', 'applied', 'interview', 'rejected', 'accepted', 'failed'];

export default function ApplicationsPage() {
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');
  
  // Screenshot modal states
  const [screenshotApp, setScreenshotApp] = useState(null);
  const [screenshotStage, setScreenshotStage] = useState('draft');

  // Background auto-refresh for active automation states (polling database every 3 seconds)
  useEffect(() => {
    loadApps(false); // Initial load with spinner
    const timer = setInterval(() => {
      loadApps(true); // Silent reload in background
    }, 3000);
    return () => clearInterval(timer);
  }, [filter]);

  const loadApps = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await api.getApps(filter === 'all' ? undefined : filter);
      setApps(data);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api.updateApp(id, { status });
      loadApps(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteApp = async (id) => {
    if (!confirm('Delete this application record?')) return;
    try {
      await api.deleteApp(id);
      loadApps(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAutofill = async (id) => {
    try {
      setError('');
      await api.triggerAutofill(id);
      loadApps(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleApprove = async (id) => {
    try {
      setError('');
      await api.approveSubmission(id);
      loadApps(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReject = async (id) => {
    try {
      setError('');
      await api.rejectSubmission(id);
      loadApps(true);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleShowScreenshot = (app, stage) => {
    setScreenshotApp(app);
    setScreenshotStage(stage);
  };

  const handleExportCSV = () => {
    const headers = ['ID', 'Job Title', 'Company', 'Location', 'Status', 'Match Score', 'Applied At'];
    const rows = apps.map(app => [
      app.id,
      `"${app.job?.title?.replace(/"/g, '""') || 'Unknown'}"`,
      `"${app.job?.company?.replace(/"/g, '""') || ''}"`,
      `"${app.job?.location?.replace(/"/g, '""') || 'Remote'}"`,
      app.status,
      app.match_score || 0,
      new Date(app.applied_at || app.updated_at).toLocaleString()
    ]);
    
    const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `applications_pipeline_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight dark:text-dark-50 text-slate-800">
            Applications Tracker
          </h1>
          <p className="text-sm dark:text-dark-400 text-slate-500">
            Track submission statuses and trigger Playwright autofills with human approval verification.
          </p>
        </div>
        <button
          onClick={handleExportCSV}
          className="btn-secondary py-2 px-4 flex items-center gap-2 text-xs"
        >
          <Download className="w-4 h-4" /> Export CSV Report
        </button>
      </div>

      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-dark-800 rounded-xl w-fit border border-slate-200 dark:border-dark-700/50">
        <Filter className="w-3.5 h-3.5 mx-2 text-slate-400" />
        {STATUS_OPTS.map(s => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
              filter === s 
                ? 'bg-primary-600 text-white shadow-md' 
                : 'text-slate-600 dark:text-dark-400 hover:text-slate-800 dark:hover:text-dark-200'
            }`}
          >
            {s.replace('_', ' ').charAt(0).toUpperCase() + s.replace('_', ' ').slice(1)}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-red-500 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-28 bg-white dark:bg-dark-800 rounded-2xl animate-pulse border border-slate-200 dark:border-dark-700/50" />
          ))}
        </div>
      ) : apps.length === 0 ? (
        <div className="card text-center py-16">
          <Briefcase className="w-12 h-12 mx-auto mb-4 text-slate-400 stroke-[1.2]" />
          <h3 className="text-lg font-semibold dark:text-dark-300 text-slate-700">No applications found</h3>
          <p className="text-sm text-slate-400 mt-1">
            {filter !== 'all' ? `No applications found with status: ${filter}` : 'Find job listings and apply!'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {apps.map(app => (
            <div
              key={app.id}
              className={`card flex flex-col md:flex-row md:items-center justify-between gap-4 border transition-all duration-200 ${
                app.status === 'pending_approval' 
                  ? 'border-amber-500/40 bg-amber-500/5 dark:bg-amber-500/5 shadow-lg shadow-amber-500/5' 
                  : 'hover:border-slate-300 dark:hover:border-dark-600'
              }`}
            >
              {/* Job & Details info */}
              <div className="flex items-start gap-4 flex-1 min-w-0">
                <div className="w-12 h-12 bg-slate-100 dark:bg-dark-900 rounded-xl flex items-center justify-center shrink-0 border border-slate-200 dark:border-dark-700/50">
                  <Briefcase className="w-6 h-6 text-primary-500" />
                </div>
                <div className="min-w-0 space-y-1">
                  <h3 className="font-bold text-slate-800 dark:text-dark-50 truncate">{app.job?.title || 'Unknown'}</h3>
                  <p className="text-xs text-slate-400">
                    {app.job?.company || ''} · {app.job?.location || 'Remote'}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Updated: {new Date(app.updated_at).toLocaleString()}
                  </p>
                  
                  {/* Automation Status Notes Banner */}
                  {app.notes && (
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-dark-400 mt-2 bg-slate-50 dark:bg-dark-900/60 p-2 rounded-lg w-fit">
                      <AlertCircle className="w-3.5 h-3.5 text-primary-400" />
                      <span>{app.notes}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Controls Side */}
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {/* Semantic Match Indicator */}
                {app.match_score > 0 && (
                  <div className="text-right mr-2">
                    <p className={`text-sm font-extrabold ${
                      app.match_score >= 75 ? 'text-emerald-500' : app.match_score >= 50 ? 'text-amber-500' : 'text-red-500'
                    }`}>
                      {app.match_score}%
                    </p>
                    <p className="text-[9px] uppercase tracking-wider text-slate-400 font-bold">Match</p>
                  </div>
                )}

                {/* Automation trigger button for Playwright */}
                {app.status === 'saved' && (
                  <button
                    onClick={() => handleAutofill(app.id)}
                    className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1.5 bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-700 hover:to-indigo-700 border-none"
                  >
                    <Play className="w-3.5 h-3.5" /> Autofill with Playwright
                  </button>
                )}

                {/* Human Approval UI Controls */}
                {app.status === 'pending_approval' && (
                  <div className="flex items-center gap-2 bg-amber-500/10 p-2 rounded-xl border border-amber-500/20">
                    <button
                      onClick={() => handleShowScreenshot(app, 'draft')}
                      className="btn-secondary py-1 px-2.5 text-[11px] flex items-center gap-1 bg-white border-amber-500/20 text-amber-700 hover:bg-amber-50"
                    >
                      <Eye className="w-3.5 h-3.5" /> Review Form
                    </button>
                    <button
                      onClick={() => handleApprove(app.id)}
                      className="btn-primary py-1 px-2.5 text-[11px] flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/10"
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> Approve Submission
                    </button>
                    <button
                      onClick={() => handleReject(app.id)}
                      className="btn-danger py-1 px-2.5 text-[11px] flex items-center gap-1 hover:bg-red-700/20 text-red-500"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Cancel
                    </button>
                  </div>
                )}

                {/* Loading Spinners for in-flight tasks */}
                {['filling', 'submitting'].includes(app.status) && (
                  <div className="flex items-center gap-1.5 text-xs text-primary-500 font-semibold bg-primary-500/5 py-2 px-3 rounded-lg border border-primary-500/10 animate-pulse">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Executing Playwright...</span>
                  </div>
                )}

                {/* View Submission Confirmation Screen */}
                {app.status === 'applied' && (
                  <button
                    onClick={() => handleShowScreenshot(app, 'success')}
                    className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5 bg-emerald-500/5 dark:bg-emerald-500/5 hover:bg-emerald-500/15 text-emerald-500 border-emerald-500/20"
                  >
                    <Eye className="w-3.5 h-3.5" /> View Receipt Screen
                  </button>
                )}

                {/* Manual Status Select dropdown */}
                <select
                  value={app.status}
                  onChange={e => updateStatus(app.id, e.target.value)}
                  className="input-field py-1.5 px-2 text-xs w-28 rounded-lg dark:bg-dark-800 bg-white"
                  disabled={['filling', 'submitting', 'pending_approval'].includes(app.status)}
                >
                  {['saved', 'applied', 'interview', 'rejected', 'accepted', 'failed'].map(s => (
                    <option key={s} value={s}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </select>

                <button
                  onClick={() => deleteApp(app.id)}
                  className="btn-danger py-1.5 px-2 text-xs"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Screen Capture Review Modal */}
      {screenshotApp && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-dark-800 border border-slate-200 dark:border-dark-700/50 rounded-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl animate-fadeIn">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-dark-700">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-800 dark:text-dark-50">
                  {screenshotStage === 'draft' ? 'Review Filled Application Form' : 'Submission Receipt Screen'}
                </h3>
                <p className="text-xs text-slate-500">
                  {screenshotApp.job?.title} at {screenshotApp.job?.company}
                </p>
              </div>
              <button
                onClick={() => setScreenshotApp(null)}
                className="btn-secondary py-1 px-3 text-xs"
              >
                Close View
              </button>
            </div>
            
            {/* Modal Screenshot Body */}
            <div className="flex-1 overflow-auto bg-slate-900 p-4 flex items-center justify-center">
              <img
                src={api.getScreenshotUrl(screenshotApp.id, screenshotStage)}
                alt="Playwright Captured Screen"
                className="max-w-full h-auto rounded-lg shadow-lg border border-dark-700"
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = "https://images.unsplash.com/photo-1546074177-3a152748a60a?auto=format&fit=crop&w=800&q=80"; // Fallback demo
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
