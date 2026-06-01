import { useState, useEffect } from 'react';
import { Sparkles, MessageSquare, Mic, MicOff, AlertCircle, CheckCircle, ChevronRight, BookOpen, Star, Loader2, ArrowLeft } from 'lucide-react';
import api from '../services/api';

export default function InterviewPrepPage() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Creation Form states
  const [jobTitle, setJobTitle] = useState('');
  const [sessionType, setSessionType] = useState('mixed');
  const [creating, setCreating] = useState(false);

  // Active Session states
  const [activeSession, setActiveSession] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [recognition, setRecognition] = useState(null);

  // View state: 'list' | 'create' | 'session' | 'review'
  const [view, setView] = useState('list');

  useEffect(() => {
    loadSessions();
    setupSpeechRecognition();
  }, []);

  const loadSessions = async () => {
    setLoading(true);
    try {
      const data = await api.listInterviewSessions();
      setSessions(data);
    } catch (err) {
      setError('Failed to load interview history: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const setupSpeechRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = 'en-US';

      rec.onresult = (event) => {
        const transcript = event.results[event.results.length - 1][0].transcript;
        setUserAnswer((prev) => prev + (prev ? ' ' : '') + transcript);
      };

      rec.onerror = (e) => {
        console.error('Speech recognition error:', e.error);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      setRecognition(rec);
    }
  };

  const toggleListening = () => {
    if (!recognition) {
      alert('Speech Recognition is not supported in this browser. Please use Chrome.');
      return;
    }

    if (isListening) {
      recognition.stop();
      setIsListening(false);
    } else {
      recognition.start();
      setIsListening(true);
    }
  };

  const handleStartSession = async (e) => {
    e.preventDefault();
    if (!jobTitle.trim()) return;

    setCreating(true);
    setError('');
    try {
      const session = await api.createInterviewSession({
        job_title: jobTitle,
        session_type: sessionType
      });
      setActiveSession(session);
      setCurrentIndex(0);
      setUserAnswer('');
      setView('session');
    } catch (err) {
      setError('Could not start mock interview: ' + err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!userAnswer.trim()) return;

    setSubmittingAnswer(true);
    try {
      const activeQuestion = activeSession.questions[currentIndex];
      const updatedQuestion = await api.submitInterviewAnswer(activeQuestion.id, {
        user_answer: userAnswer
      });

      // Update local state with feedback response
      const updatedQuestions = [...activeSession.questions];
      updatedQuestions[currentIndex] = updatedQuestion;
      
      setActiveSession({
        ...activeSession,
        questions: updatedQuestions
      });
    } catch (err) {
      setError('Failed to submit answer feedback: ' + err.message);
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const handleNext = () => {
    if (currentIndex < activeSession.questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setUserAnswer('');
      setError('');
    } else {
      setView('review');
      loadSessions(); // refresh history
    }
  };

  const getAverageScore = (questions) => {
    if (!questions || questions.length === 0) return 0;
    const scores = questions.map(q => q.score || 0);
    return (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1);
  };

  return (
    <div className="space-y-6 animate-fadeIn max-w-4xl mx-auto">
      {/* View 1: History List */}
      {view === 'list' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800 dark:text-dark-50">AI Interview Copilot</h1>
              <p className="text-sm text-slate-500 dark:text-dark-400">Practice custom mock interviews with real-time feedback and voice responses.</p>
            </div>
            <button onClick={() => setView('create')} className="btn-primary py-2 px-4 flex items-center gap-2">
              <Sparkles className="w-4 h-4" /> Start Practice Session
            </button>
          </div>

          {error && (
            <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-500 text-sm rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4" /> {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="card text-center py-16 space-y-4">
              <div className="w-12 h-12 bg-primary-600/10 rounded-full flex items-center justify-center mx-auto text-primary-500">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-slate-800 dark:text-dark-100">No practice sessions found</h3>
              <p className="text-sm text-slate-500 dark:text-dark-400 max-w-md mx-auto">Generate tailored technical or behavioral interview questions and prepare answers before actual meetings.</p>
              <button onClick={() => setView('create')} className="btn-secondary py-2 px-4 inline-flex">
                Create First Session
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider">Practice History</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {sessions.map((s) => (
                  <div key={s.id} className="card hover:border-slate-300 dark:hover:border-dark-600 transition-colors flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-primary-500 dark:text-primary-400">{s.session_type} Prep</span>
                        <span className="text-xs text-slate-400">{new Date(s.created_at).toLocaleDateString()}</span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-800 dark:text-white mt-1">{s.job_title}</h3>
                      <p className="text-xs text-slate-400 mt-1">{s.questions.length} Questions Generated</p>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 dark:border-dark-750/50 mt-4 pt-3">
                      <div className="flex items-center gap-1.5">
                        <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                        <span className="text-sm font-bold text-slate-700 dark:text-dark-200">
                          {getAverageScore(s.questions)}/10 Average
                        </span>
                      </div>
                      <button onClick={() => { setActiveSession(s); setView('review'); }} className="text-xs font-semibold text-primary-500 hover:text-primary-600 flex items-center">
                        Review Details <ChevronRight className="w-3 h-3 ml-0.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* View 2: Create Session */}
      {view === 'create' && (
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setView('list')} className="p-2 hover:bg-slate-100 dark:hover:bg-dark-800 rounded-xl">
              <ArrowLeft className="w-4 h-4 text-slate-500" />
            </button>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-800 dark:text-dark-50">Create Practice Session</h1>
              <p className="text-sm text-slate-500 dark:text-dark-400">Configure parameters to customize the AI interview assistant.</p>
            </div>
          </div>

          <form onSubmit={handleStartSession} className="card max-w-md space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Target Job Title</label>
              <input
                type="text"
                className="w-full bg-transparent border border-slate-200 dark:border-dark-700 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-primary-500"
                placeholder="e.g., Senior Full-Stack Engineer"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Interview Type</label>
              <div className="grid grid-cols-3 gap-2">
                {['technical', 'behavioral', 'mixed'].map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setSessionType(type)}
                    className={`py-2 px-3 rounded-xl border text-xs font-medium capitalize transition-all ${sessionType === type ? 'border-primary-500 bg-primary-600/10 text-primary-500' : 'border-slate-200 dark:border-dark-700 text-slate-600 dark:text-dark-400 hover:bg-slate-50 dark:hover:bg-dark-800'}`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <button type="submit" disabled={creating || !jobTitle.trim()} className="btn-primary w-full py-2.5 flex items-center justify-center gap-2">
              {creating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Generating Questions...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" /> Start Mock Interview
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* View 3: Active Session Interview loop */}
      {view === 'session' && activeSession && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-primary-500 uppercase tracking-wider">{activeSession.job_title}</span>
              <h2 className="text-lg font-bold text-slate-800 dark:text-dark-100">
                Question {currentIndex + 1} of {activeSession.questions.length}
              </h2>
            </div>
            <button onClick={() => { if(confirm('Exit practice session?')) setView('list'); }} className="text-xs font-semibold text-slate-400 hover:text-red-500">
              Exit Session
            </button>
          </div>

          {/* Question Card */}
          <div className="card bg-gradient-to-r from-primary-600/5 to-purple-600/5 border-primary-500/20 py-6 px-6">
            <div className="flex items-start gap-3">
              <MessageSquare className="w-5 h-5 text-primary-500 shrink-0 mt-0.5" />
              <p className="text-base font-medium text-slate-800 dark:text-white leading-relaxed">
                {activeSession.questions[currentIndex].question_text}
              </p>
            </div>
          </div>

          {/* Answer Input Block */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Your Answer</label>
                <button
                  type="button"
                  onClick={toggleListening}
                  className={`flex items-center gap-1 text-xs font-semibold py-1 px-2.5 rounded-lg border transition-all ${isListening ? 'bg-red-500/10 text-red-500 border-red-500/20 animate-pulse' : 'bg-slate-100 dark:bg-dark-800 text-slate-600 dark:text-dark-300 border-slate-200 dark:border-dark-700 hover:bg-slate-200'}`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-3.5 h-3.5" /> Stop Listening
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" /> Voice Input (Speech)
                    </>
                  )}
                </button>
              </div>
              
              <textarea
                className="w-full bg-transparent border border-slate-200 dark:border-dark-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-primary-500 h-36 resize-none"
                placeholder="Type or dictate your response here..."
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                disabled={activeSession.questions[currentIndex].feedback !== ''}
              />
            </div>

            {activeSession.questions[currentIndex].feedback === '' ? (
              <button
                onClick={handleSubmitAnswer}
                disabled={submittingAnswer || !userAnswer.trim()}
                className="btn-primary py-2.5 px-6 flex items-center justify-center gap-2"
              >
                {submittingAnswer ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> AI grading...
                  </>
                ) : (
                  <>
                    Submit Answer for AI Grading
                  </>
                )}
              </button>
            ) : (
              <div className="space-y-6">
                {/* AI Review Details */}
                <div className="card space-y-4 border-emerald-500/20 bg-emerald-500/5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle className="w-4 h-4" /> AI Evaluation Feedback
                    </span>
                    <div className="flex items-center gap-1.5">
                      <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                      <span className="text-sm font-bold text-slate-800 dark:text-white">
                        {activeSession.questions[currentIndex].score || 7.0} / 10
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-dark-300 leading-relaxed">
                    {activeSession.questions[currentIndex].feedback}
                  </p>
                  
                  {activeSession.questions[currentIndex].model_answer && (
                    <div className="border-t border-slate-200 dark:border-dark-700/50 pt-3 mt-3">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">Tailored Ideal Answer</span>
                      <p className="text-xs text-slate-500 dark:text-dark-400 leading-relaxed bg-white dark:bg-dark-900 p-3 rounded-lg border border-slate-100 dark:border-dark-800">
                        {activeSession.questions[currentIndex].model_answer}
                      </p>
                    </div>
                  )}
                </div>

                <button onClick={handleNext} className="btn-primary py-2.5 px-6 flex items-center gap-2">
                  {currentIndex < activeSession.questions.length - 1 ? 'Next Question' : 'View Session Results'} <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* View 4: Session Review Summary */}
      {view === 'review' && activeSession && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-primary-500 uppercase tracking-wider">{activeSession.session_type} practice complete</span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-800 dark:text-dark-50">{activeSession.job_title}</h1>
            </div>
            <button onClick={() => setView('list')} className="btn-secondary py-2 px-4 text-xs font-semibold">
              Back to History
            </button>
          </div>

          {/* KPI Metrics */}
          <div className="grid grid-cols-2 gap-4">
            <div className="card flex items-center gap-3">
              <Star className="w-8 h-8 text-amber-500 fill-amber-500" />
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Overall Score</p>
                <p className="text-xl font-bold text-slate-800 dark:text-white">{getAverageScore(activeSession.questions)} / 10</p>
              </div>
            </div>
            <div className="card flex items-center gap-3">
              <MessageSquare className="w-8 h-8 text-primary-500" />
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Questions Answered</p>
                <p className="text-xl font-bold text-slate-800 dark:text-white">{activeSession.questions.length} / {activeSession.questions.length}</p>
              </div>
            </div>
          </div>

          {/* Complete breakdown */}
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-slate-500 uppercase tracking-wider">Evaluation Breakdown</h2>
            <div className="space-y-4">
              {activeSession.questions.map((q, idx) => (
                <div key={q.id} className="card space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <span className="text-xs font-bold text-slate-400 shrink-0">Q{idx + 1}</span>
                    <p className="text-sm font-semibold text-slate-800 dark:text-white leading-relaxed flex-1">
                      {q.question_text}
                    </p>
                    <div className="flex items-center gap-1.5 shrink-0 bg-slate-100 dark:bg-dark-800 py-1 px-2.5 rounded-lg border border-slate-200 dark:border-dark-700">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      <span className="text-xs font-bold text-slate-800 dark:text-white">{q.score || 7.0}</span>
                    </div>
                  </div>
                  
                  <div className="text-xs bg-slate-50 dark:bg-dark-900/40 p-3 rounded-lg border border-slate-100 dark:border-dark-800 space-y-1.5">
                    <p className="text-slate-600 dark:text-dark-300"><strong>Your Answer:</strong> {q.user_answer || '(No answer provided)'}</p>
                    <p className="text-slate-600 dark:text-dark-300"><strong>Feedback:</strong> {q.feedback}</p>
                    {q.model_answer && (
                      <p className="text-slate-400 mt-2 text-[11px] leading-relaxed italic border-t border-slate-200 dark:border-dark-700/50 pt-2">
                        <strong>Ideal Model Answer:</strong> {q.model_answer}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
