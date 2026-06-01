import { useState, useEffect } from 'react';
import { User, Shield, Moon, Sun, Plus, Trash2, Key, CheckCircle, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  
  // Profile form state
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [linkedinUrl, setLinkedinUrl] = useState(user?.linkedin_url || '');
  const [summary, setSummary] = useState(user?.summary || '');
  
  // Skills state
  const [skills, setSkills] = useState([]);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillProf, setNewSkillProf] = useState('intermediate');
  
  // Settings view states
  const [darkMode, setDarkMode] = useState(
    document.documentElement.classList.contains('dark') || 
    localStorage.getItem('theme') === 'dark'
  );
  const [loading, setLoading] = useState(false);
  const [skillsLoading, setSkillsLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchSkills();
    // Sync UI with current class list
    setDarkMode(document.documentElement.classList.contains('dark'));
  }, []);

  const fetchSkills = async () => {
    try {
      setSkillsLoading(true);
      const data = await api.getSkills();
      setSkills(data);
    } catch (err) {
      console.error('Failed to fetch skills:', err.message);
    } finally {
      setSkillsLoading(false);
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError('');
      setMessage('');
      const updated = await api.updateProfile({
        full_name: fullName,
        phone,
        linkedin_url: linkedinUrl,
        summary
      });
      setUser(updated);
      setMessage('Profile settings updated successfully!');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleTheme = () => {
    const isDark = !darkMode;
    setDarkMode(isDark);
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  const handleAddSkill = async (e) => {
    e.preventDefault();
    if (!newSkillName.trim()) return;
    try {
      setSkillsLoading(true);
      const added = await api.addSkill({
        name: newSkillName.trim(),
        proficiency: newSkillProf
      });
      setSkills([...skills, added]);
      setNewSkillName('');
      setNewSkillProf('intermediate');
    } catch (err) {
      setError(err.message);
    } finally {
      setSkillsLoading(false);
    }
  };

  const handleDeleteSkill = async (id) => {
    try {
      setSkillsLoading(true);
      await api.deleteSkill(id);
      setSkills(skills.filter(s => s.id !== id));
    } catch (err) {
      setError(err.message);
    } finally {
      setSkillsLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight dark:text-dark-50 text-slate-800">
          User Settings
        </h1>
        <p className="text-sm dark:text-dark-400 text-slate-500">
          Configure your personal details, developer profile, preferences, and workspace UI theme.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-red-500 text-sm">
          {error}
        </div>
      )}

      {message && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-500 text-sm flex items-center gap-2">
          <CheckCircle className="w-4 h-4" /> {message}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Side: General Profile Form */}
        <div className="card lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2 dark:text-dark-50 text-slate-800">
            <User className="w-5 h-5 text-primary-500" /> Professional Profile
          </h2>
          <form onSubmit={handleProfileSave} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold dark:text-dark-300 text-slate-600">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="input-field py-2.5 text-sm"
                  placeholder="e.g. John Doe"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold dark:text-dark-300 text-slate-600">Contact Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="input-field py-2.5 text-sm"
                  placeholder="e.g. +1 (555) 000-0000"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold dark:text-dark-300 text-slate-600">LinkedIn Profile Link</label>
              <input
                type="url"
                value={linkedinUrl}
                onChange={(e) => setlinkedinUrl(e.target.value)}
                className="input-field py-2.5 text-sm"
                placeholder="e.g. https://www.linkedin.com/in/username"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold dark:text-dark-300 text-slate-600">Short Summary</label>
              <textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="input-field text-sm"
                rows={5}
                placeholder="A brief professional intro that AI models can use as custom templates..."
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary py-2.5 px-6 flex items-center justify-center gap-2 text-sm ml-auto"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Profile Changes'}
            </button>
          </form>
        </div>

        {/* Right Side: Preference & Skills Sidebar */}
        <div className="space-y-6 lg:col-span-1">
          {/* Preferences Widget */}
          <div className="card space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2 dark:text-dark-50 text-slate-800">
              <Shield className="w-4 h-4 text-primary-500" /> Preferences
            </h2>
            <div className="flex items-center justify-between border-t dark:border-dark-700 border-slate-200 pt-3">
              <span className="text-xs font-medium dark:text-dark-300 text-slate-600">Interface Theme</span>
              <button
                onClick={handleToggleTheme}
                className="btn-secondary py-1.5 px-3 flex items-center gap-2 text-xs"
              >
                {darkMode ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-500" /> Light Mode
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-indigo-500" /> Dark Mode
                  </>
                )}
              </button>
            </div>
          </div>

          {/* User Skills Profile Manager Widget */}
          <div className="card space-y-4">
            <h2 className="text-base font-bold flex items-center gap-2 dark:text-dark-50 text-slate-800">
              <Key className="w-4 h-4 text-primary-500" /> Skill Profile
            </h2>
            
            {/* New Skill Form */}
            <form onSubmit={handleAddSkill} className="flex gap-2">
              <input
                type="text"
                value={newSkillName}
                onChange={(e) => setNewSkillName(e.target.value)}
                className="input-field py-1.5 px-3 text-xs flex-1"
                placeholder="e.g. Docker"
              />
              <select
                value={newSkillProf}
                onChange={(e) => setNewSkillProf(e.target.value)}
                className="input-field py-1.5 px-2 text-xs w-[100px] dark:bg-dark-800 bg-white"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="expert">Expert</option>
              </select>
              <button
                type="submit"
                disabled={skillsLoading}
                className="btn-primary p-2 flex items-center justify-center rounded-xl"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </form>

            {/* Skills List */}
            <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
              {skillsLoading && skills.length === 0 ? (
                <div className="text-center py-4">
                  <Loader2 className="w-5 h-5 text-primary-500 animate-spin mx-auto" />
                </div>
              ) : skills.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">No skills registered yet.</p>
              ) : (
                skills.map(s => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-dark-700/50"
                  >
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold dark:text-dark-100 text-slate-800">{s.name}</span>
                      <span className="text-[10px] text-slate-400 capitalize">{s.proficiency}</span>
                    </div>
                    <button
                      onClick={() => handleDeleteSkill(s.id)}
                      className="p-1 hover:bg-red-500/10 rounded-lg text-red-500 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
