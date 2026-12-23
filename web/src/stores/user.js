import { defineStore } from 'pinia';
import { getMe, login as loginApi, register as registerApi } from '@/api/auth';

const TOKEN_KEY = 'jianji_token';

/**
 * 用户登录态（Pinia）
 * token 持久化到 localStorage，刷新页面后仍保持登录；用户信息由 /auth/me 拉取。
 */
export const useUserStore = defineStore('user', {
  state: () => ({
    token: localStorage.getItem(TOKEN_KEY) || '',
    user: null,
    loaded: false,
  }),

  getters: {
    isLoggedIn: (state) => Boolean(state.token),
    displayName: (state) => state.user?.nickname || state.user?.username || '',
    initial: (state) => (state.user?.nickname || state.user?.username || '简').trim().slice(0, 1).toUpperCase(),
  },

  actions: {
    setSession({ token, user }) {
      this.token = token;
      this.user = user;
      this.loaded = true;
      localStorage.setItem(TOKEN_KEY, token);
    },

    async login(payload) {
      const data = await loginApi(payload);
      this.setSession(data);
      return data;
    },

    async register(payload) {
      const data = await registerApi(payload);
      this.setSession(data);
      return data;
    },

    /** 应用启动或进入受保护路由时，确保用户信息已加载 */
    async ensureUser() {
      if (!this.token) return null;
      if (this.user) return this.user;
      this.user = await getMe();
      this.loaded = true;
      return this.user;
    },

    setUser(user) {
      this.user = user;
    },

    logout() {
      this.token = '';
      this.user = null;
      this.loaded = false;
      localStorage.removeItem(TOKEN_KEY);
    },
  },
});