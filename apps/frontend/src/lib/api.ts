import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 - try refresh token
api.interceptors.response.use(
  response => response,
  async error => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const { data } = await axios.post('/api/auth/refresh', { refreshToken });
          localStorage.setItem('accessToken', data.accessToken);
          originalRequest.headers.Authorization = `Bearer ${data.accessToken}`;
          return api(originalRequest);
        } catch {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  },
);

export default api;

// Auth API
export const authApi = {
  register: (data: { email: string; password: string; name: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  me: () => api.get('/auth/me'),
};

// Repositories API
export const reposApi = {
  list: () => api.get('/repositories'),
  create: (githubUrl: string) => api.post('/repositories', { githubUrl }),
  get: (id: string) => api.get(`/repositories/${id}`),
  delete: (id: string) => api.delete(`/repositories/${id}`),
};

// Chat API
export const chatApi = {
  listConversations: (repositoryId: string) =>
    api.get(`/chat/conversations?repositoryId=${repositoryId}`),
  createConversation: (repositoryId: string, title?: string) =>
    api.post('/chat/conversations', { repositoryId, title }),
  getConversation: (id: string) => api.get(`/chat/conversations/${id}`),
};
