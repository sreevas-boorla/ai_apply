import axios from 'axios';

// Create configured Axios instance
const apiClient = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Inject JWT token into headers
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Variables for managing token refresh queues
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Response Interceptor: Handle auth failures and token refresh rotation globally
apiClient.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const originalRequest = error.config;

    // Check if error is 401 Unauthorized, and request has not been retried yet
    if (error.response && error.response.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers['Authorization'] = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = localStorage.getItem('refresh_token');
      if (refreshToken) {
        try {
          // Request new tokens from rotation endpoint
          const response = await axios.post('/api/auth/refresh', { refresh_token: refreshToken });
          const { access_token, refresh_token: new_refresh_token } = response.data;

          localStorage.setItem('token', access_token);
          if (new_refresh_token) {
            localStorage.setItem('refresh_token', new_refresh_token);
          }

          apiClient.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
          originalRequest.headers['Authorization'] = `Bearer ${access_token}`;

          processQueue(null, access_token);
          return apiClient(originalRequest);
        } catch (refreshError) {
          processQueue(refreshError, null);
          localStorage.removeItem('token');
          localStorage.removeItem('refresh_token');
          if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/register')) {
            window.location.href = '/login';
          }
          return Promise.reject(refreshError);
        } finally {
          isRefreshing = false;
        }
      } else {
        localStorage.removeItem('token');
        localStorage.removeItem('refresh_token');
        if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/register')) {
          window.location.href = '/login';
        }
      }
    }

    const message = error.response?.data?.detail || error.message || 'Request failed';
    return Promise.reject(new Error(message));
  }
);

const api = {
  // Auth Modules
  register: (data) => apiClient.post('/auth/register', data),
  login: (data) => apiClient.post('/auth/login', data),
  refresh: (data) => apiClient.post('/auth/refresh', data),
  logout: (data) => apiClient.post('/auth/logout', data),
  getProfile: () => apiClient.get('/auth/me'),
  updateProfile: (data) => apiClient.patch('/auth/me', data),
  addSkill: (data) => apiClient.post('/auth/skills', data),
  getSkills: () => apiClient.get('/auth/skills'),
  deleteSkill: (id) => apiClient.delete(`/auth/skills/${id}`),

  // Job Aggregator & Matching Modules
  getJobs: (params = {}) => apiClient.get('/jobs', { params }),
  getJob: (id) => apiClient.get(`/jobs/${id}`),
  getRecommendations: (limit = 10) => apiClient.get('/jobs/recommendations', { params: { limit } }),
  triggerAggregation: () => apiClient.post('/jobs/trigger-aggregation'),

  // Resume Modules
  uploadResume: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post('/resumes/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  },
  getResumes: () => apiClient.get('/resumes'),
  deleteResume: (id) => apiClient.delete(`/resumes/${id}`),
  setPrimary: (id) => apiClient.patch(`/resumes/${id}/primary`),

  // Application Tracker & Browser Automation Modules
  createApp: (data) => apiClient.post('/applications', data),
  autoApply: (data) => apiClient.post('/applications/auto-apply', data),
  getApps: (status) => apiClient.get('/applications', { params: status ? { status } : {} }),
  updateApp: (id, data) => apiClient.patch(`/applications/${id}`, data),
  deleteApp: (id) => apiClient.delete(`/applications/${id}`),
  getStats: () => apiClient.get('/applications/stats'),

  // Playwright Actions
  triggerAutofill: (id) => apiClient.post(`/applications/${id}/autofill`),
  approveSubmission: (id) => apiClient.post(`/applications/${id}/approve`),
  rejectSubmission: (id) => apiClient.post(`/applications/${id}/reject`),
  getScreenshotUrl: (id, stage = 'draft') => `/api/applications/${id}/screenshot?stage=${stage}`,

  // AI & Cover Letter Generation Modules
  generateCoverLetter: (data) => apiClient.post('/ai/cover-letter', data),
  getMatchScore: (data) => apiClient.post('/ai/match-score', data),
  getInterviewPrep: (data) => apiClient.post('/ai/interview-prep', data),

  // Cover Letter Database CRUD
  listCoverLetters: () => apiClient.get('/cover-letters'),
  createCoverLetter: (data) => apiClient.post('/cover-letters', data),
  getCoverLetter: (id) => apiClient.get(`/cover-letters/${id}`),
  updateCoverLetter: (id, data) => apiClient.put(`/cover-letters/${id}`, data),
  deleteCoverLetter: (id) => apiClient.delete(`/cover-letters/${id}`),
  generateCoverLetterDb: (data) => apiClient.post('/cover-letters/generate', data),

  // Notifications
  getNotifications: () => apiClient.get('/notifications'),
  clearNotifications: () => apiClient.post('/notifications/clear'),
  markNotificationRead: (id) => apiClient.post(`/notifications/${id}/read`),

  // AI Interview Prep
  createInterviewSession: (data) => apiClient.post('/interviews/sessions', data),
  listInterviewSessions: () => apiClient.get('/interviews/sessions'),
  getInterviewSession: (id) => apiClient.get(`/interviews/sessions/${id}`),
  submitInterviewAnswer: (qId, answerData) => apiClient.post(`/interviews/questions/${qId}/answer`, answerData),

  // Admin Portal
  getAdminStats: () => apiClient.get('/admin/stats'),
  getAdminUsers: () => apiClient.get('/admin/users'),
  toggleUserStatus: (id, isActive) => apiClient.post(`/admin/users/${id}/status`, { is_active: isActive }),
  updateUserTier: (id, tier) => apiClient.post(`/admin/users/${id}/tier`, { subscription_tier: tier }),
  getAdminLogs: () => apiClient.get('/admin/logs'),
};

export default api;
export { apiClient };
