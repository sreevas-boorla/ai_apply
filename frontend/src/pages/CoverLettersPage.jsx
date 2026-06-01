import { useState, useEffect, useRef } from 'react';
import { FileText, Trash2, Edit2, Save, Sparkles, Loader2, ClipboardCheck, ArrowLeft, Download, Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight, List } from 'lucide-react';
import api from '../services/api';

export default function CoverLettersPage() {
  const [coverLetters, setCoverLetters] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  
  // Selection state for generation
  const [selectedResume, setSelectedResume] = useState('');
  const [selectedJob, setSelectedJob] = useState('');
  const [customTitle, setCustomTitle] = useState('My Cover Letter');
  
  // Active editing state
  const [editingLetter, setEditingLetter] = useState(null);
  const [editBody, setEditBody] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [copied, setCopied] = useState(false);
  const editorRef = useRef(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [cls, resList, jobsList] = await Promise.all([
        api.listCoverLetters(),
        api.getResumes(),
        api.getJobs()
      ]);
      setCoverLetters(cls);
      setResumes(resList);
      setJobs(jobsList);
      if (resList.length > 0) {
        const primary = resList.find(r => r.is_primary) || resList[0];
        setSelectedResume(primary.id);
      }
      if (jobsList.length > 0) {
        setSelectedJob(jobsList[0].id);
      }
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!selectedResume || !selectedJob) {
      setError('Please select both a resume and a job opening.');
      return;
    }
    try {
      setActionLoading(true);
      setError('');
      const newCl = await api.generateCoverLetterDb({
        resume_id: parseInt(selectedResume),
        job_id: parseInt(selectedJob),
        title: customTitle
      });
      // Convert newlines to HTML paragraphs for the rich editor
      const formattedBody = newCl.body.split('\n').map(p => p ? `<p>${p}</p>` : '<p><br></p>').join('');
      newCl.body = formattedBody;
      
      setCoverLetters([newCl, ...coverLetters]);
      setEditingLetter(newCl);
      setEditBody(formattedBody);
      setEditTitle(newCl.title);
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdate = async () => {
    if (!editingLetter) return;
    const bodyContent = editorRef.current ? editorRef.current.innerHTML : editBody;
    try {
      setActionLoading(true);
      const updated = await api.updateCoverLetter(editingLetter.id, {
        title: editTitle,
        body: bodyContent
      });
      setCoverLetters(coverLetters.map(cl => cl.id === updated.id ? updated : cl));
      setEditingLetter(updated);
      setError('');
      alert('Cover letter saved successfully!');
    } catch (err) {
      setError(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (id, e) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this cover letter?')) return;
    try {
      await api.deleteCoverLetter(id);
      setCoverLetters(coverLetters.filter(cl => cl.id !== id));
      if (editingLetter?.id === id) {
        setEditingLetter(null);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCopy = () => {
    const textContent = editorRef.current ? editorRef.current.innerText : editBody.replace(/<[^>]*>/g, '\n');
    navigator.clipboard.writeText(textContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Rich Text Editor Commands
  const execCommand = (command, value = null) => {
    document.execCommand(command, false, value);
    if (editorRef.current) {
      setEditBody(editorRef.current.innerHTML);
    }
  };

  // Download Letter as TXT file
  const downloadAsTxt = () => {
    const textContent = editorRef.current ? editorRef.current.innerText : editBody.replace(/<[^>]*>/g, '\n');
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${editTitle.replace(/\s+/g, '_')}.txt`;
    link.click();
  };

  // Download Letter as HTML file
  const downloadAsHtml = () => {
    const htmlContent = editorRef.current ? editorRef.current.innerHTML : editBody;
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${editTitle.replace(/\s+/g, '_')}.html`;
    link.click();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight dark:text-dark-50 text-slate-800">
          Cover Letter Generator
        </h1>
        <p className="text-sm dark:text-dark-400 text-slate-500">
          AI-generated, tailored cover letters matching your resume to vacancy requirements.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-red-500 text-sm">
          {error}
        </div>
      )}

      {editingLetter ? (
        /* Rich Text Editor pane */
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b dark:border-dark-700 border-slate-200 pb-4">
            <button
              onClick={() => setEditingLetter(null)}
              className="btn-secondary py-2 px-4 flex items-center gap-2 text-xs"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Dashboard
            </button>
            
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleCopy}
                className="btn-secondary py-2 px-4 flex items-center gap-2 text-xs"
              >
                <ClipboardCheck className="w-4 h-4" /> {copied ? 'Copied!' : 'Copy Text'}
              </button>
              
              {/* Download actions */}
              <div className="relative group">
                <button className="btn-secondary py-2 px-4 flex items-center gap-2 text-xs">
                  <Download className="w-4 h-4" /> Download
                </button>
                <div className="absolute right-0 top-full mt-1 bg-white dark:bg-dark-800 border border-slate-200 dark:border-dark-700 rounded-xl shadow-lg py-1 w-32 hidden group-hover:block z-10">
                  <button
                    onClick={downloadAsTxt}
                    className="w-full text-left px-4 py-2 text-xs hover:bg-slate-100 dark:hover:bg-dark-700 text-slate-700 dark:text-dark-200"
                  >
                    As Text (.txt)
                  </button>
                  <button
                    onClick={downloadAsHtml}
                    className="w-full text-left px-4 py-2 text-xs hover:bg-slate-100 dark:hover:bg-dark-700 text-slate-700 dark:text-dark-200"
                  >
                    As HTML (.html)
                  </button>
                </div>
              </div>

              <button
                onClick={handleUpdate}
                disabled={actionLoading}
                className="btn-primary py-2 px-4 flex items-center gap-2 text-xs"
              >
                {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>
          </div>

          {/* Letter Title Input */}
          <div className="space-y-2">
            <label className="text-xs font-semibold dark:text-dark-300 text-slate-600">Letter Title</label>
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="input-field py-2"
            />
          </div>

          {/* WYSIWYG Editor Toolbar */}
          <div className="flex flex-wrap items-center gap-1.5 p-2 bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-dark-700 rounded-xl">
            <button onClick={() => execCommand('bold')} className="p-2 hover:bg-slate-200 dark:hover:bg-dark-800 rounded-lg text-slate-600 dark:text-dark-400" title="Bold"><Bold className="w-4 h-4" /></button>
            <button onClick={() => execCommand('italic')} className="p-2 hover:bg-slate-200 dark:hover:bg-dark-800 rounded-lg text-slate-600 dark:text-dark-400" title="Italic"><Italic className="w-4 h-4" /></button>
            <button onClick={() => execCommand('underline')} className="p-2 hover:bg-slate-200 dark:hover:bg-dark-800 rounded-lg text-slate-600 dark:text-dark-400" title="Underline"><Underline className="w-4 h-4" /></button>
            <div className="w-px h-5 bg-slate-200 dark:bg-dark-700 mx-1" />
            <button onClick={() => execCommand('justifyLeft')} className="p-2 hover:bg-slate-200 dark:hover:bg-dark-800 rounded-lg text-slate-600 dark:text-dark-400" title="Align Left"><AlignLeft className="w-4 h-4" /></button>
            <button onClick={() => execCommand('justifyCenter')} className="p-2 hover:bg-slate-200 dark:hover:bg-dark-800 rounded-lg text-slate-600 dark:text-dark-400" title="Align Center"><AlignCenter className="w-4 h-4" /></button>
            <button onClick={() => execCommand('justifyRight')} className="p-2 hover:bg-slate-200 dark:hover:bg-dark-800 rounded-lg text-slate-600 dark:text-dark-400" title="Align Right"><AlignRight className="w-4 h-4" /></button>
            <div className="w-px h-5 bg-slate-200 dark:bg-dark-700 mx-1" />
            <button onClick={() => execCommand('insertUnorderedList')} className="p-2 hover:bg-slate-200 dark:hover:bg-dark-800 rounded-lg text-slate-600 dark:text-dark-400" title="Unordered List"><List className="w-4 h-4" /></button>
          </div>

          {/* contentEditable editor panel */}
          <div className="space-y-2">
            <label className="text-xs font-semibold dark:text-dark-300 text-slate-600">Letter Body (Rich Editor)</label>
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              className="w-full min-h-[400px] p-6 bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-700 rounded-xl text-slate-800 dark:text-dark-100 focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-all font-serif leading-relaxed text-sm overflow-y-auto space-y-4"
              dangerouslySetInnerHTML={{ __html: editBody }}
              onBlur={() => {
                if (editorRef.current) {
                  setEditBody(editorRef.current.innerHTML);
                }
              }}
            />
          </div>
        </div>
      ) : (
        /* List & Generate Pane */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Generator Form */}
          <div className="card lg:col-span-1 space-y-4 h-fit">
            <h2 className="text-lg font-bold flex items-center gap-2 dark:text-dark-50 text-slate-800">
              <Sparkles className="w-5 h-5 text-primary-500" /> New AI Letter
            </h2>
            <form onSubmit={handleGenerate} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium dark:text-dark-300 text-slate-600">1. Select User Resume</label>
                <select
                  value={selectedResume}
                  onChange={(e) => setSelectedResume(e.target.value)}
                  className="input-field py-2.5 text-sm dark:bg-dark-800 bg-white"
                >
                  {resumes.length === 0 ? (
                    <option value="">No resumes found. Upload one first!</option>
                  ) : (
                    resumes.map(r => (
                      <option key={r.id} value={r.id}>
                        {r.title} {r.is_primary && '(Primary)'}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium dark:text-dark-300 text-slate-600">2. Select Job Listing</label>
                <select
                  value={selectedJob}
                  onChange={(e) => setSelectedJob(e.target.value)}
                  className="input-field py-2.5 text-sm dark:bg-dark-800 bg-white"
                >
                  {jobs.length === 0 ? (
                    <option value="">No jobs found. Aggregate some!</option>
                  ) : (
                    jobs.map(j => (
                      <option key={j.id} value={j.id}>
                        {j.title} — {j.company}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium dark:text-dark-300 text-slate-600">3. Title Prefix</label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="input-field py-2.5 text-sm"
                  placeholder="e.g. Stripe Application"
                />
              </div>

              <button
                type="submit"
                disabled={actionLoading || resumes.length === 0 || jobs.length === 0}
                className="w-full btn-primary py-3 flex items-center justify-center gap-2 text-sm mt-2"
              >
                {actionLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" /> AI Generate & Save
                  </>
                )}
              </button>
            </form>
          </div>

          {/* History List */}
          <div className="card lg:col-span-2 space-y-4">
            <h2 className="text-lg font-bold flex items-center gap-2 dark:text-dark-50 text-slate-800">
              <FileText className="w-5 h-5 text-primary-500" /> Saved Cover Letters
            </h2>
            
            {coverLetters.length === 0 ? (
              <div className="text-center py-12 dark:text-dark-400 text-slate-500">
                <FileText className="w-12 h-12 mx-auto stroke-[1.2] mb-3 opacity-60" />
                <p className="text-sm">No cover letters generated yet.</p>
                <p className="text-xs mt-1">Select a profile and a target job to craft one.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {coverLetters.map(cl => (
                  <div
                    key={cl.id}
                    onClick={() => {
                      // Convert linebreaks to paragraphs if not already in HTML format
                      const bodyHtml = cl.body.includes('<p>') 
                        ? cl.body 
                        : cl.body.split('\n').map(p => p ? `<p>${p}</p>` : '<p><br></p>').join('');
                      setEditingLetter(cl);
                      setEditBody(bodyHtml);
                      setEditTitle(cl.title);
                    }}
                    className="group border border-slate-200 dark:border-dark-700/50 hover:border-primary-500 dark:hover:border-primary-500 rounded-xl p-4 bg-slate-50/40 dark:bg-dark-800/40 cursor-pointer transition-all duration-200"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <h3 className="font-semibold text-sm text-slate-800 dark:text-dark-100 group-hover:text-primary-500 transition-colors truncate max-w-[200px]">
                          {cl.title}
                        </h3>
                        <p className="text-xs text-slate-400">
                          Created: {new Date(cl.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const bodyHtml = cl.body.includes('<p>') 
                              ? cl.body 
                              : cl.body.split('\n').map(p => p ? `<p>${p}</p>` : '<p><br></p>').join('');
                            setEditingLetter(cl);
                            setEditBody(bodyHtml);
                            setEditTitle(cl.title);
                          }}
                          className="p-1.5 hover:bg-slate-200 dark:hover:bg-dark-700 rounded-lg text-slate-500 dark:text-dark-400"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => handleDelete(cl.id, e)}
                          className="p-1.5 hover:bg-red-500/10 rounded-lg text-red-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {/* Render plain snippet text strip tags */}
                    <p className="text-xs text-slate-500 dark:text-dark-400 mt-2 line-clamp-4 leading-relaxed font-serif">
                      {cl.body.replace(/<[^>]*>/g, ' ')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
