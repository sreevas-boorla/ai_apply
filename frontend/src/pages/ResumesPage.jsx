import { useState, useEffect } from 'react';
import { Upload, FileText, Trash2, Star, CheckCircle } from 'lucide-react';
import api from '../services/api';

export default function ResumesPage() {
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [optimizing, setOptimizing] = useState(null);
  const [optimResult, setOptimResult] = useState(null);
  const [jobDesc, setJobDesc] = useState('');

  useEffect(() => { loadResumes(); }, []);
  const loadResumes = () => { api.getResumes().then(setResumes).catch(console.error).finally(() => setLoading(false)); };

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      await api.uploadResume(file);
      loadResumes();
    } catch (err) { alert(err.message); }
    finally { setUploading(false); e.target.value = ''; }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this resume?')) return;
    await api.deleteResume(id);
    loadResumes();
  };

  const handlePrimary = async (id) => {
    await api.setPrimary(id);
    loadResumes();
  };

  const handleOptimize = async (resume) => {
    if (!jobDesc.trim()) return alert('Paste a job description first');
    setOptimizing(resume.id);
    try {
      const result = await api.optimizeResume({ resume_id: resume.id, job_description: jobDesc });
      setOptimResult(result);
    } catch (err) { alert(err.message); }
    finally { setOptimizing(null); }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold text-white">Resumes</h1>
          <p className="text-dark-400 mt-1">Manage and optimize your resumes with AI</p>
        </div>
        <label className="btn-primary flex items-center gap-2 cursor-pointer text-sm">
          <Upload className="w-4 h-4" /> {uploading ? 'Uploading...' : 'Upload Resume'}
          <input type="file" accept=".pdf,.docx,.doc,.txt" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {/* Resume List */}
      {loading ? (
        <div className="space-y-4">{[...Array(3)].map((_, i) => <div key={i} className="h-24 bg-dark-800 rounded-2xl animate-pulse" />)}</div>
      ) : resumes.length === 0 ? (
        <div className="card text-center py-16">
          <FileText className="w-12 h-12 mx-auto mb-4 text-dark-500" />
          <h3 className="text-lg font-semibold text-dark-300">No resumes yet</h3>
          <p className="text-dark-500 mt-1">Upload your first resume to get started</p>
        </div>
      ) : (
        <div className="space-y-3">
          {resumes.map(r => (
            <div key={r.id} className="card flex items-center justify-between hover:border-primary-500/30 transition-all">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-primary-500/10 rounded-xl flex items-center justify-center">
                  <FileText className="w-5 h-5 text-primary-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-medium text-white">{r.title}</h3>
                    {r.is_primary && <span className="badge badge-green text-[10px]"><Star className="w-3 h-3 mr-1" />Primary</span>}
                  </div>
                  <p className="text-xs text-dark-400 mt-0.5">{r.raw_text ? `${r.raw_text.length} chars extracted` : 'No text extracted'} · {new Date(r.created_at).toLocaleDateString()}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {!r.is_primary && (
                  <button onClick={() => handlePrimary(r.id)} className="btn-secondary py-1.5 px-3 text-xs" title="Set as primary">
                    <Star className="w-3.5 h-3.5" />
                  </button>
                )}
                <button onClick={() => handleDelete(r.id)} className="btn-danger py-1.5 px-3 text-xs"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* AI Optimizer */}
      {resumes.length > 0 && (
        <div className="card space-y-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <span className="w-8 h-8 bg-gradient-to-br from-primary-500 to-purple-600 rounded-lg flex items-center justify-center"><CheckCircle className="w-4 h-4 text-white" /></span>
            AI Resume Optimizer
          </h2>
          <p className="text-sm text-dark-400">Paste a job description below and we'll optimize your primary resume for ATS compatibility.</p>
          <textarea className="input-field h-32 text-sm" placeholder="Paste the job description here..." value={jobDesc} onChange={e => setJobDesc(e.target.value)} />
          <button onClick={() => handleOptimize(resumes.find(r => r.is_primary) || resumes[0])} disabled={optimizing !== null} className="btn-primary text-sm">
            {optimizing !== null ? 'Optimizing...' : 'Optimize Resume'}
          </button>

          {optimResult && (
            <div className="space-y-4 mt-4 animate-fadeIn">
              <div className="flex items-center gap-4">
                <div className={`text-4xl font-bold ${optimResult.ats_score >= 80 ? 'text-emerald-400' : optimResult.ats_score >= 60 ? 'text-amber-400' : 'text-red-400'}`}>
                  {optimResult.ats_score}%
                </div>
                <div><p className="text-sm font-medium text-white">ATS Compatibility Score</p><p className="text-xs text-dark-400">How well your resume matches the job</p></div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-dark-700/50 rounded-xl p-4">
                  <h4 className="text-xs font-semibold text-emerald-400 uppercase mb-2">Matched Keywords</h4>
                  <div className="flex flex-wrap gap-1.5">{optimResult.keyword_matches?.map(k => <span key={k} className="badge badge-green text-[10px]">{k}</span>)}</div>
                </div>
                <div className="bg-dark-700/50 rounded-xl p-4">
                  <h4 className="text-xs font-semibold text-red-400 uppercase mb-2">Missing Keywords</h4>
                  <div className="flex flex-wrap gap-1.5">{optimResult.missing_keywords?.map(k => <span key={k} className="badge badge-red text-[10px]">{k}</span>)}</div>
                </div>
              </div>
              {optimResult.suggestions?.length > 0 && (
                <div className="bg-dark-700/50 rounded-xl p-4">
                  <h4 className="text-xs font-semibold text-amber-400 uppercase mb-2">Suggestions</h4>
                  <ul className="space-y-1.5">{optimResult.suggestions.map((s, i) => <li key={i} className="text-sm text-dark-300 flex gap-2"><span className="text-amber-400 mt-0.5">•</span>{s}</li>)}</ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
