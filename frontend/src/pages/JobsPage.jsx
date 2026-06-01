import { useState, useEffect, useRef } from 'react';
import { Search, MapPin, DollarSign, Briefcase, Building2, ExternalLink, Sparkles, Send, Target, Bookmark, Clock, Award, Calendar, Globe, Loader2, CheckCircle2, XCircle } from 'lucide-react';

import api from '../services/api';

const getRelativeTime = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const now = new Date();
  const diffTime = Math.abs(now - date);
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  const diffHours = Math.floor(diffTime / (1000 * 60 * 60));
  
  if (diffDays === 0) {
    if (diffHours === 0) return 'Just now';
    return `${diffHours}h ago`;
  }
  return `${diffDays}d ago`;
};

const formatExactDate = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const renderSalary = (job, isIndianUser) => {
  if (!job.salary_min || !job.salary_max) return 'Not Disclosed';

  if (isIndianUser && job.original_currency === 'USD' && job.converted_salary_min) {
    const originalText = `$${(job.salary_min / 1000).toFixed(0)}k–$${(job.salary_max / 1000).toFixed(0)}k`;
    const minLpa = (job.converted_salary_min / 100000).toFixed(0);
    const maxLpa = (job.converted_salary_max / 100000).toFixed(0);
    return `${originalText} (₹${minLpa}–₹${maxLpa} LPA)`;
  }

  if (job.original_currency === 'INR' || job.salary_min >= 150000) {
    const minLpa = (job.salary_min / 100000).toFixed(1);
    const maxLpa = (job.salary_max / 100000).toFixed(1);
    return `₹${Number(minLpa)}L - ₹${Number(maxLpa)}L LPA`;
  }

  return `$${(job.salary_min / 1000).toFixed(0)}k–$${(job.salary_max / 1000).toFixed(0)}k`;
};

const getCompanyLogo = (companyName) => {
  const char = companyName ? companyName.charAt(0).toUpperCase() : 'J';
  const gradients = [
    'from-blue-600 to-indigo-600',
    'from-emerald-500 to-teal-600',
    'from-orange-500 to-amber-600',
    'from-pink-500 to-rose-600',
    'from-purple-600 to-violet-700',
    'from-cyan-500 to-blue-500',
  ];
  const code = char.charCodeAt(0) || 0;
  const grad = gradients[code % gradients.length];
  return (
    <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${grad} flex items-center justify-center font-bold text-white text-lg shadow-md group-hover:scale-105 transition-all duration-300 ring-2 ring-dark-700/50`}>
      {char}
    </div>
  );
};

export default function JobsPage() {
  const [isIndianUser, setIsIndianUser] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [filters, setFilters] = useState({ role: '', location: '', work_mode: '', min_salary: '', experience_level: '', date_posted: '', sort_by: 'latest' });
  const [selected, setSelected] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [apps, setApps] = useState([]);
  const [actionLoading, setActionLoading] = useState({});
  const [coverLetter, setCoverLetter] = useState('');
  const [genLoading, setGenLoading] = useState(false);
  const [matchResult, setMatchResult] = useState(null);
  const [applyLoading, setApplyLoading] = useState(false);
  
  const observerTarget = useRef(null);

  useEffect(() => {
    // Detect timezone first (instantaneous & offline)
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz === 'Asia/Kolkata' || tz.includes('Calcutta') || tz.includes('India')) {
      setIsIndianUser(true);
    }
    
    // Supplement with IP Geolocation API to handle VPN / proxy changes
    fetch('https://ipapi.co/json/')
      .then(res => res.json())
      .then(data => {
        if (data.country_code === 'IN') {
          setIsIndianUser(true);
        } else if (data.country_code && data.country_code !== 'IN') {
          setIsIndianUser(false);
        }
      })
      .catch(() => {});

    fetchJobs(filters, 0, false);
    api.getResumes().then(setResumes).catch(() => {});
    fetchApps();
  }, []);

  useEffect(() => {
    if (page > 0) {
      fetchJobs(filters, page, true);
    }
  }, [page]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMore && !loading && !loadingMore) {
          setPage(prev => prev + 1);
        }
      },
      { threshold: 0.1 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => {
      if (observerTarget.current) {
        observer.unobserve(observerTarget.current);
      }
    };
  }, [observerTarget.current, hasMore, loading, loadingMore]);

  const fetchApps = () => {
    api.getApps().then(setApps).catch(() => {});
  };

  const handleSaveJob = async (job) => {
    const resume = resumes.find(r => r.is_primary) || resumes[0];
    setActionLoading(prev => ({ ...prev, [job.id]: 'saving' }));
    try {
      await api.createApp({ job_id: job.id, resume_id: resume?.id });
      fetchApps();
      alert('Job saved to your tracker!');
    } catch (err) {
      alert(err.message || 'Already saved or error saving job');
    } finally {
      setActionLoading(prev => ({ ...prev, [job.id]: null }));
    }
  };

  const handleApplyNow = async (job) => {
    // Open in a new tab safely
    window.open(job.url, '_blank', 'noopener,noreferrer');
    
    // In background, log this to the application history
    try {
      const resume = resumes.find(r => r.is_primary) || resumes[0];
      await api.createApp({ 
        job_id: job.id, 
        resume_id: resume?.id || null,
        status: 'applied',
        notes: 'Applied via direct portal link'
      });
      fetchApps();
    } catch (err) {
      console.error("Error logging application click:", err);
    }
  };

  const fetchJobs = async (f = filters, pageNum = 0, append = false) => {
    if (pageNum === 0) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }
    try {
      const params = {
        skip: pageNum * 10,
        limit: 10
      };
      if (f.role) params.role = f.role;
      if (f.location) params.location = f.location;
      if (f.work_mode) params.work_mode = f.work_mode;
      if (f.min_salary) params.min_salary = f.min_salary;
      if (f.experience_level) params.experience_level = f.experience_level;
      if (f.date_posted) params.date_posted = f.date_posted;
      if (f.sort_by) params.sort_by = f.sort_by;

      const newJobs = await api.getJobs(params);
      
      if (append) {
        setJobs(prev => {
          const existingIds = new Set(prev.map(j => j.id));
          const filtered = newJobs.filter(j => !existingIds.has(j.id));
          return [...prev, ...filtered];
        });
      } else {
        setJobs(newJobs);
      }
      setHasMore(newJobs.length === 10);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const handleFilter = (e) => {
    if (e) e.preventDefault();
    setPage(0);
    fetchJobs(filters, 0, false);
  };

  const generateCL = async (job) => {
    const resume = resumes.find(r => r.is_primary) || resumes[0];
    if (!resume) return alert('Upload a resume first!');
    setGenLoading(true);
    try {
      const { cover_letter } = await api.generateCoverLetter({
        job_description: job.description + '\n' + job.requirements,
        resume_text: resume.raw_text, company_name: job.company, job_title: job.title
      });
      setCoverLetter(cover_letter);
    } catch (err) { alert(err.message); }
    finally { setGenLoading(false); }
  };

  const getMatch = async (job) => {
    const resume = resumes.find(r => r.is_primary) || resumes[0];
    if (!resume) return alert('Upload a resume first!');
    setGenLoading(true);
    try {
      const result = await api.getMatchScore({ resume_text: resume.raw_text, job_description: job.description + '\n' + job.requirements });
      setMatchResult(result);
    } catch (err) { alert(err.message); }
    finally { setGenLoading(false); }
  };

  const applyToJob = async (job) => {
    const resume = resumes.find(r => r.is_primary) || resumes[0];
    setApplyLoading(true);
    try {
      await api.createApp({ job_id: job.id, resume_id: resume?.id, cover_letter: coverLetter });
      setApplyModal(null); setCoverLetter(''); setMatchResult(null);
      alert('Application saved!');
    } catch (err) { alert(err.message); }
    finally { setApplyLoading(false); }
  };

  const quickFilters = [
    { label: 'Remote Only', key: 'work_mode', value: 'Remote', icon: Globe },
    { label: 'Posted Today', key: 'date_posted', value: 'today', icon: Clock },
    { label: 'Last 3 Days', key: 'date_posted', value: '3days', icon: Calendar },
    { label: 'Last 7 Days', key: 'date_posted', value: 'week', icon: Calendar },
    { label: 'Internships', key: 'experience_level', value: 'Internship', icon: Briefcase },
    { label: 'Fresher Roles', key: 'experience_level', value: 'Fresher', icon: Award },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Job Board</h1>
          <p className="text-dark-400 mt-1">Discover dynamic vacancies and automate your applications queue</p>
        </div>
      </div>

      {/* Filters Form */}
      <form onSubmit={handleFilter} className="card space-y-4">
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs text-dark-400 font-medium mb-1.5 block">Role Search</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-400" />
              <input className="input-field pl-9 py-2.5 text-sm" placeholder="e.g. Frontend Developer" value={filters.role} onChange={e => setFilters({...filters, role: e.target.value})} />
            </div>
          </div>
          <div className="flex-1 min-w-[150px]">
            <label className="text-xs text-dark-400 font-medium mb-1.5 block">Location</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-400" />
              <input className="input-field pl-9 py-2.5 text-sm" placeholder="e.g. Remote or Mumbai" value={filters.location} onChange={e => setFilters({...filters, location: e.target.value})} />
            </div>
          </div>
          <div className="min-w-[120px]">
            <label className="text-xs text-dark-400 font-medium mb-1.5 block">Work Mode</label>
            <select className="input-field py-2.5 text-sm" value={filters.work_mode} onChange={e => setFilters({...filters, work_mode: e.target.value})}>
              <option value="">All Modes</option>
              <option value="Remote">Remote</option>
              <option value="Hybrid">Hybrid</option>
              <option value="Onsite">Onsite</option>
            </select>
          </div>
          <div className="min-w-[130px]">
            <label className="text-xs text-dark-400 font-medium mb-1.5 block">Experience</label>
            <select className="input-field py-2.5 text-sm" value={filters.experience_level} onChange={e => {
              const updated = {...filters, experience_level: e.target.value};
              setFilters(updated);
              setPage(0);
              fetchJobs(updated, 0, false);
            }}>
              <option value="">All Levels</option>
              <option value="Internship">Internship</option>
              <option value="Fresher">Fresher (Entry Level)</option>
              <option value="Mid Level">Mid Level</option>
              <option value="Senior Level">Senior Level</option>
            </select>
          </div>
          <div className="min-w-[130px]">
            <label className="text-xs text-dark-400 font-medium mb-1.5 block">Date Posted</label>
            <select className="input-field py-2.5 text-sm" value={filters.date_posted || ""} onChange={e => {
              const updated = {...filters, date_posted: e.target.value};
              setFilters(updated);
              setPage(0);
              fetchJobs(updated, 0, false);
            }}>
              <option value="">Any Time</option>
              <option value="today">Last 24 Hours</option>
              <option value="3days">Last 3 Days</option>
              <option value="week">Last 7 Days</option>
            </select>
          </div>
          <div className="min-w-[130px]">
            <label className="text-xs text-dark-400 font-medium mb-1.5 block">Sort By</label>
            <select className="input-field py-2.5 text-sm" value={filters.sort_by} onChange={e => {
              const updated = {...filters, sort_by: e.target.value};
              setFilters(updated);
              setPage(0);
              fetchJobs(updated, 0, false);
            }}>
              <option value="latest">Latest Jobs</option>
              <option value="highest_salary">Highest Salary</option>
              <option value="best_match">Best Match</option>
            </select>
          </div>
          <button type="submit" className="btn-primary py-2.5 text-sm px-6">Search</button>
        </div>

        {/* Quick Filter Pills Row */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-dark-700/40 items-center">
          <span className="text-xs text-dark-400 font-medium mr-1">Quick Filters:</span>
          {quickFilters.map(q => {
            const isActive = filters[q.key] === q.value;
            return (
              <button
                key={q.label}
                type="button"
                onClick={() => {
                  const updated = {
                    ...filters,
                    [q.key]: isActive ? '' : q.value
                  };
                  setFilters(updated);
                  setPage(0);
                  fetchJobs(updated, 0, false);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                  isActive
                    ? 'bg-primary-500/20 text-primary-400 border-primary-500/50 shadow-inner'
                    : 'bg-dark-800 text-dark-400 border-dark-700/60 hover:bg-dark-700/60 hover:text-white'
                }`}
              >
                <q.icon className="w-3.5 h-3.5" />
                {q.label}
              </button>
            );
          })}
        </div>
      </form>

      {/* Loading Skeletons */}
      {loading && jobs.length === 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-60 bg-dark-800 rounded-2xl animate-pulse border border-dark-700/30 flex flex-col justify-between p-6">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <div className="h-4 w-28 bg-dark-700 rounded-lg"></div>
                  <div className="h-4 w-20 bg-dark-700 rounded-lg"></div>
                </div>
                <div className="flex items-start gap-4 mb-4">
                  <div className="h-12 w-12 rounded-2xl bg-dark-700"></div>
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-40 bg-dark-700 rounded-lg"></div>
                    <div className="h-3.5 w-24 bg-dark-700 rounded-lg"></div>
                  </div>
                </div>
                <div className="flex gap-2 mb-4">
                  <div className="h-5 w-16 bg-dark-700 rounded-lg"></div>
                  <div className="h-5 w-20 bg-dark-700 rounded-lg"></div>
                  <div className="h-5 w-24 bg-dark-700 rounded-lg"></div>
                </div>
              </div>
              <div className="h-10 bg-dark-700 rounded-xl w-full"></div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!loading && jobs.length === 0 && (
        <div className="card text-center py-16 flex flex-col items-center justify-center max-w-md mx-auto">
          <Briefcase className="w-12 h-12 text-dark-500 mb-4 stroke-[1.2] opacity-60" />
          <h3 className="font-bold text-white text-lg">No Vacancies Found</h3>
          <p className="text-dark-400 text-xs mt-1.5 leading-relaxed">
            We couldn't find any fresher jobs matching your filters. Try adjusting your query or resetting filters.
          </p>
          <button
            onClick={() => {
              const reset = { role: '', location: '', work_mode: '', min_salary: '', experience_level: '', date_posted: '', sort_by: 'latest' };
              setFilters(reset);
              setPage(0);
              fetchJobs(reset, 0, false);
            }}
            className="btn-primary mt-5 text-xs px-5 py-2"
          >
            Reset All Filters
          </button>
        </div>
      )}

      {/* Jobs Grid */}
      {jobs.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {jobs.map(job => {
            const savedApp = apps.find(a => a.job_id === job.id);
            const isApplying = savedApp && ['filling', 'pending_approval', 'submitting'].includes(savedApp.status);

            const postedDate = new Date(job.posted_at);
            const now = new Date();
            const diffHours = Math.abs(now - postedDate) / (1000 * 60 * 60);
            const isNew = diffHours <= 24;
            const isRecentlyPosted = diffHours > 24 && diffHours <= 72;

            return (
              <div 
                key={job.id} 
                className="card hover:border-primary-500/40 hover:shadow-lg hover:shadow-primary-950/15 transition-all duration-300 cursor-pointer group flex flex-col justify-between h-full min-h-[250px] relative overflow-hidden" 
                onClick={() => { setSelected(job); setMatchResult(null); setCoverLetter(''); }}
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary-500/5 rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-dark-500 mb-3.5">
                    <span className="flex items-center gap-1.5 font-medium">
                      <Clock className="w-3.5 h-3.5 text-primary-400" />
                      {getRelativeTime(job.posted_at)} <span className="text-dark-600">•</span> {formatExactDate(job.posted_at)}
                    </span>
                    
                    <div className="flex flex-wrap items-center gap-1.5 justify-end">
                      {isNew && (
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold text-[10px] uppercase tracking-wider animate-pulse">
                          New
                        </span>
                      )}

                      {isRecentlyPosted && (
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 font-semibold text-[10px] uppercase tracking-wider">
                          Recently Posted
                        </span>
                      )}

                      {job.verification_status === "verified" && (
                        <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 font-semibold text-[10px] uppercase tracking-wider">
                          <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
                          Verified Job
                        </span>
                      )}

                      {job.is_active && (
                        <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-semibold text-[10px] uppercase tracking-wider">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          Active Link
                        </span>
                      )}
                      
                      {(!job.is_active || job.verification_status === "expired") && (
                        <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 font-semibold text-[10px] uppercase tracking-wider">
                          <XCircle className="w-3.5 h-3.5 text-rose-400" />
                          Expired Job
                        </span>
                      )}
                      
                      {job.match_score > 0 && (
                        <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold text-[10px] uppercase tracking-wider animate-pulse">
                          <Target className="w-3 h-3 text-emerald-400" />
                          {job.match_score}% Match
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-4 mb-4">
                    {getCompanyLogo(job.company)}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-white text-base group-hover:text-primary-400 transition-colors truncate">{job.title}</h3>
                      <div className="flex items-center gap-1.5 text-dark-400 text-sm mt-1 font-medium">
                        <Building2 className="w-4 h-4 text-dark-500" /> 
                        <span>{job.company}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-4">
                    <span className={`badge ${
                      job.work_mode === 'Remote' 
                        ? 'badge-green' 
                        : job.work_mode === 'Hybrid' 
                          ? 'badge-blue' 
                          : 'badge-yellow'
                    } flex items-center gap-1.5`}>
                      {job.work_mode === 'Remote' && (
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </span>
                      )}
                      {job.work_mode}
                    </span>

                    <span className="badge bg-dark-700/60 text-dark-300 border border-dark-600/40">
                      {job.job_type}
                    </span>

                    <span className="badge bg-dark-700/60 text-dark-300 border border-dark-600/40 flex items-center gap-1">
                      <Award className="w-3 h-3 text-dark-400" />
                      {job.experience_level || 'Entry Level'}
                    </span>

                    <span className="badge bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center gap-1 font-mono font-bold">
                      <DollarSign className="w-3 h-3 text-amber-400" />
                      {renderSalary(job, isIndianUser)}
                    </span>
                  </div>

                  <p className="text-xs text-dark-400 line-clamp-2 leading-relaxed mb-4">{job.description}</p>
                </div>

                <div className="flex flex-wrap gap-2 pt-3.5 border-t border-dark-750/70 mt-auto" onClick={e => e.stopPropagation()}>
                  <button 
                    onClick={() => handleSaveJob(job)} 
                    disabled={!!savedApp || actionLoading[job.id] === 'saving'}
                    className={`flex items-center justify-center p-2.5 rounded-xl border transition-all ${
                      savedApp 
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25' 
                        : 'bg-dark-750 text-dark-300 hover:text-white border-dark-700 hover:bg-dark-700'
                    }`}
                    title={savedApp ? 'Saved' : 'Save Job'}
                  >
                    <Bookmark className={`w-4 h-4 ${savedApp ? 'fill-emerald-400' : ''}`} />
                  </button>

                  {savedApp && savedApp.status === 'applied' ? (
                    <button 
                      onClick={() => {
                        if (job.verification_status === "expired" || !job.is_active) {
                          const fallbackUrl = job.fallback_url || `https://${job.company.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
                          if (window.confirm(`This job listing has expired or was removed by the employer. Would you like to visit ${job.company}'s general careers page at ${fallbackUrl} instead?`)) {
                            window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
                          }
                        } else {
                          handleApplyNow(job);
                        }
                      }}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold rounded-xl bg-dark-700 text-emerald-400 hover:text-emerald-300 border border-emerald-500/20 hover:bg-dark-600 transition-all"
                    >
                      <ExternalLink className="w-4 h-4 text-emerald-400" />
                      Open Application
                    </button>
                  ) : (
                    <button 
                      onClick={() => {
                        if (job.verification_status === "expired" || !job.is_active) {
                          const fallbackUrl = job.fallback_url || `https://${job.company.toLowerCase().replace(/[^a-z0-9]/g, '')}.com`;
                          if (window.confirm(`This job listing has expired or was removed by the employer. Would you like to visit ${job.company}'s general careers page at ${fallbackUrl} instead?`)) {
                            window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
                          }
                        } else {
                          handleApplyNow(job);
                        }
                      }}
                      className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold rounded-xl bg-gradient-to-r from-primary-600 to-indigo-600 text-white hover:from-primary-500 hover:to-indigo-500 shadow-md shadow-primary-950/20 transition-all"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Apply Now
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Infinite Scroll Trigger & Load More */}
      {jobs.length > 0 && (
        <div ref={observerTarget} className="flex flex-col items-center justify-center py-8 gap-4">
          {loadingMore ? (
            <div className="flex items-center gap-2 text-dark-400 text-sm">
              <Loader2 className="w-5 h-5 animate-spin text-primary-500" />
              <span>Scanning more vacancies...</span>
            </div>
          ) : hasMore ? (
            <button
              onClick={() => setPage(prev => prev + 1)}
              className="px-6 py-2 rounded-xl bg-dark-800 hover:bg-dark-700 border border-dark-700/60 text-dark-200 hover:text-white text-xs font-semibold shadow transition-all"
            >
              Load More Jobs
            </button>
          ) : (
            <div className="text-center text-xs text-dark-500">
              🎉 You've caught up! No more fresher roles found.
            </div>
          )}
        </div>
      )}

      {/* Job Detail Modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="bg-dark-800 border border-dark-700 rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto shadow-2xl animate-fadeIn" onClick={e => e.stopPropagation()}>
            <div className="p-6 border-b border-dark-700">
              <div className="flex gap-4 items-start">
                {getCompanyLogo(selected.company)}
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-start">
                    <h2 className="text-xl font-bold text-white truncate">{selected.title}</h2>
                    <button onClick={() => setSelected(null)} className="text-dark-400 hover:text-white text-xl ml-2">×</button>
                  </div>
                  <p className="text-dark-400 mt-1 font-semibold">{selected.company} · {selected.location}</p>
                </div>
              </div>
              
              <div className="flex flex-wrap gap-2 mt-4 items-center">
                <span className="badge badge-green flex items-center gap-1">
                  {selected.work_mode === 'Remote' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>}
                  {selected.work_mode}
                </span>
                <span className="badge badge-blue">{selected.job_type}</span>
                <span className="badge badge-yellow">{renderSalary(selected, isIndianUser)}</span>
                <span className="badge badge-purple">{selected.experience_level || 'Entry Level'}</span>
                <span className="badge bg-dark-700 text-dark-300">via {selected.source}</span>
                {selected.verification_status === "verified" && (
                  <span className="badge bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified Job
                  </span>
                )}
                {selected.verification_status === "expired" && (
                  <span className="badge bg-rose-500/10 text-rose-400 border border-rose-500/20 flex items-center gap-1">
                    <XCircle className="w-3.5 h-3.5" />
                    Expired Job
                  </span>
                )}
                <span className="text-xs text-dark-500 flex items-center gap-1 ml-auto">
                  <Calendar className="w-3.5 h-3.5 text-primary-400" />
                  Posted: {formatExactDate(selected.posted_at)}
                </span>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-dark-300 uppercase mb-2">Description</h3>
                <p className="text-sm text-dark-200 leading-relaxed whitespace-pre-line">{selected.description}</p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-dark-300 uppercase mb-2">Requirements</h3>
                <p className="text-sm text-dark-200 leading-relaxed whitespace-pre-line">{selected.requirements}</p>
              </div>

              {/* Match Result */}
              {matchResult && (
                <div className="bg-dark-700/50 rounded-xl p-4 space-y-3 animate-fadeIn">
                  <div className="flex items-center gap-3">
                    <div className={`text-3xl font-bold ${matchResult.overall_score >= 70 ? 'text-emerald-400' : matchResult.overall_score >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                      {matchResult.overall_score}%
                    </div>
                    <div className="text-sm text-dark-300">Match Score</div>
                  </div>
                  {matchResult.skill_matches?.length > 0 && (
                    <div><span className="text-xs text-dark-400">Matched:</span> <span className="text-xs text-emerald-400">{matchResult.skill_matches.join(', ')}</span></div>
                  )}
                  {matchResult.missing_skills?.length > 0 && (
                    <div><span className="text-xs text-dark-400">Missing:</span> <span className="text-xs text-red-400">{matchResult.missing_skills.join(', ')}</span></div>
                  )}
                </div>
              )}

              {/* Cover Letter */}
              {coverLetter && (
                <div className="animate-fadeIn">
                  <h3 className="text-sm font-semibold text-dark-300 uppercase mb-2">Generated Cover Letter</h3>
                  <textarea className="input-field h-48 text-sm" value={coverLetter} onChange={e => setCoverLetter(e.target.value)} />
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap gap-3 pt-2">
                <button onClick={() => getMatch(selected)} disabled={genLoading} className="btn-secondary flex items-center gap-2 text-sm">
                  <Target className="w-4 h-4" /> {genLoading ? 'Analyzing...' : 'Check Match'}
                </button>
                <button onClick={() => generateCL(selected)} disabled={genLoading} className="btn-secondary flex items-center gap-2 text-sm">
                  <Sparkles className="w-4 h-4" /> {genLoading ? 'Generating...' : 'Generate Cover Letter'}
                </button>
                <button 
                  onClick={() => {
                    handleApplyNow(selected);
                    setSelected(null);
                  }}
                  className="btn-primary flex items-center gap-2 text-sm"
                >
                  <ExternalLink className="w-4 h-4" /> Apply Now
                </button>
                <button onClick={() => applyToJob(selected)} disabled={applyLoading} className="btn-secondary flex items-center gap-2 text-sm">
                  <Bookmark className="w-4 h-4" /> {applyLoading ? 'Saving...' : 'Save Job'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
