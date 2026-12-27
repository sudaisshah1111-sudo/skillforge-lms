import axios from 'axios';

export const TOKEN_KEY = 'sf-token';


const api = axios.create({ baseURL: '/api', timeout: 20000 });


api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});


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


export const errorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  if (error.response?.status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (error.response?.data?.message) return error.response.data.message;
  if (error.code === 'ERR_NETWORK') return 'Cannot reach the server. Is the backend running?';
  return fallback;
};


export async function downloadFile(url, filename) {
  try {
    const res = await api.get(url, { responseType: 'blob' });
    const blobUrl = URL.createObjectURL(res.data);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
  } catch (err) {
    
    let message = 'Download failed. Please try again.';
    const data = err.response?.data;
    if (data instanceof Blob) {
      try {
        message = JSON.parse(await data.text()).message || message;
      } catch (e) {
       
      }
    }
    const error = new Error(message);
    error.response = { status: err.response?.status, data: { message } };
    throw error;
  }
}

export default api;