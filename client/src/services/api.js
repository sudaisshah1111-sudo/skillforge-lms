import axios from 'axios';

export const TOKEN_KEY = 'sf-token';

// All requests go to /api (Vite forwards them to the backend in development)
const api = axios.create({ baseURL: '/api', timeout: 20000 });

// Adds the login token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// An expired or suspended session is cleared, and the app is told to log out
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const suspended = status === 403 && String(error.response?.data?.message || '').includes('suspended');
    if ((status === 401 || suspended) && !url.startsWith('/auth/login')) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('sf-logout'));
    }
    return Promise.reject(error);
  }
);

// Turns any request error into a friendly message
export const errorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  if (error.response?.status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (error.response?.data?.message) return error.response.data.message;
  if (error.code === 'ERR_NETWORK') return 'Cannot reach the server. Is the backend running?';
  return fallback;
};

export default api;