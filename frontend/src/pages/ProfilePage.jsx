import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { User, Save, Plus, X } from 'lucide-react';
import api from '../services/api';
import { useEffect } from 'react';

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ full_name: '', phone: '', linkedin_url: '', summary: '' });
  const [saving, setSaving] = useState(false);
  const [skills, setSkills] = useState([]);
  const [newSkill, setNewSkill] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (user) setForm({ full_name: user.full_name || '', phone: user.phone || '', linkedin_url: user.linkedin_url || '', summary: user.summary || '' });
    api.getSkills().then(setSkills).catch(() => {});
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault(); setSaving(true); setMsg('');
    try {
      const updated = await api.updateProfile(form);
      setUser(updated);
      setMsg('Profile updated!');
    } catch (err) { setMsg(err.message); }
    finally { setSaving(false); }
  };

  const addSkill = async () => {
    if (!newSkill.trim()) return;
    await api.addSkill({ name: newSkill.trim() });
    setNewSkill('');
    setSkills(await api.getSkills());
  };

  const removeSkill = async (id) => {
    await api.deleteSkill(id);
    setSkills(await api.getSkills());
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-white">Profile</h1>
        <p className="text-dark-400 mt-1">Manage your personal information</p>
      </div>

      <form onSubmit={handleSave} className="card space-y-5">
        {msg && <div className={`p-3 rounded-xl text-sm ${msg.includes('updated') ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>{msg}</div>}
        <div>
          <label className="text-sm font-medium text-dark-300 mb-1.5 block">Full Name</label>
          <input className="input-field" value={form.full_name} onChange={e => setForm({...form, full_name: e.target.value})} />
        </div>
        <div>
          <label className="text-sm font-medium text-dark-300 mb-1.5 block">Phone</label>
          <input className="input-field" value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} placeholder="+1 (555) 123-4567" />
        </div>
        <div>
          <label className="text-sm font-medium text-dark-300 mb-1.5 block">LinkedIn URL</label>
          <input className="input-field" value={form.linkedin_url} onChange={e => setForm({...form, linkedin_url: e.target.value})} placeholder="https://linkedin.com/in/yourname" />
        </div>
        <div>
          <label className="text-sm font-medium text-dark-300 mb-1.5 block">Professional Summary</label>
          <textarea className="input-field h-28" value={form.summary} onChange={e => setForm({...form, summary: e.target.value})} placeholder="Brief professional summary..." />
        </div>
        <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2 text-sm">
          <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>

      {/* Skills */}
      <div className="card space-y-4">
        <h2 className="text-lg font-bold text-white">Skills</h2>
        <div className="flex gap-2">
          <input className="input-field flex-1 py-2" placeholder="Add a skill..." value={newSkill} onChange={e => setNewSkill(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addSkill())} />
          <button onClick={addSkill} className="btn-primary py-2 px-4 text-sm"><Plus className="w-4 h-4" /></button>
        </div>
        <div className="flex flex-wrap gap-2">
          {skills.map(s => (
            <span key={s.id} className="badge badge-blue flex items-center gap-1.5 pr-1.5">
              {s.name}
              <button onClick={() => removeSkill(s.id)} className="hover:text-red-400 transition-colors"><X className="w-3 h-3" /></button>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
