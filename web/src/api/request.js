import axios from 'axios';
import { ElMessage } from 'element-plus';

const TOKEN_KEY = 'jianji_token';

/**
 * 统一封装的 axios 实例：
 *   - 请求拦截：自动携带 Authorization: Bearer <token>
 *   - 响应拦截：后端统一返回 { code, message, data }，这里直接解包出 data；
 *              出错时弹出后端返回的提示，并在 401 时清理登录态、跳回登录页
 */
const request = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
});

request.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let lastAuthRedirectAt = 0;

request.interceptors.response.use(
  (response) => response.data?.data,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    const status = error.response?.status;
    const message =
      error.response?.data?.message ||
      (error.code === 'ECONNABORTED' ? '请求超时，请稍后重试' : '网络异常，请检查网络连接');

    if (status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      ElMessage.error(message);
      // 登录接口本身返回 401（账号密码错误）时不跳转；登录过期则跳回登录页
      const isAuthApi = String(error.config?.url || '').includes('/auth/login');
      if (!isAuthApi && window.location.pathname !== '/login') {
        const now = Date.now();
        if (now - lastAuthRedirectAt > 1500) {
          lastAuthRedirectAt = now;
          const redirect = encodeURIComponent(window.location.pathname + window.location.search);
          window.location.href = `/login?redirect=${redirect}`;
        }
      }
    } else {
      ElMessage.error(message);
    }
    return Promise.reject(new Error(message));
  },
);

export default request;