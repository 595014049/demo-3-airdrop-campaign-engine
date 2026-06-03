import axios from 'axios';

const base = import.meta.env.BASE_URL || '/';
// 确保 base 以 / 结尾，然后拼接 api
const apiBase = base.endsWith('/') ? `${base}api` : `${base}/api`;

const api = axios.create({
  baseURL: apiBase,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  const adminToken = localStorage.getItem('adminToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  } else if (adminToken) {
    config.headers.Authorization = `Bearer ${adminToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('adminToken');
      // 只在请求需要认证且非首页时才跳转，避免死循环
      const isAdminRoute = window.location.pathname.includes('/admin');
      if (isAdminRoute) {
        window.location.href = '/admin/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
