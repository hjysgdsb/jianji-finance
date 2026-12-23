import { createRouter, createWebHistory } from 'vue-router';
import { useUserStore } from '@/stores/user';
import MainLayout from '@/layouts/MainLayout.vue';

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { title: '登录', public: true },
  },
  {
    path: '/',
    component: MainLayout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('@/views/DashboardView.vue'),
        meta: { title: '概览', subtitle: '本月收支一目了然' },
      },
      {
        path: 'bills',
        name: 'bills',
        component: () => import('@/views/BillsView.vue'),
        meta: { title: '流水', subtitle: '每一笔收入与支出都在这里' },
      },
      {
        path: 'stats',
        name: 'stats',
        component: () => import('@/views/StatsView.vue'),
        meta: { title: '统计', subtitle: '看看钱都花到哪里去了' },
      },
      {
        path: 'categories',
        name: 'categories',
        component: () => import('@/views/CategoriesView.vue'),
        meta: { title: '分类', subtitle: '管理属于你的收支分类' },
      },
      {
        path: 'profile',
        name: 'profile',
        component: () => import('@/views/ProfileView.vue'),
        meta: { title: '我的', subtitle: '账号、预算与安全设置' },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
    meta: { title: '页面不存在', public: true },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
});

// 全局前置守卫：未登录只能访问公开页面；已登录访问登录页时自动回概览
router.beforeEach(async (to) => {
  const userStore = useUserStore();

  if (to.meta.public) {
    if (to.name === 'login' && userStore.isLoggedIn) return { path: '/dashboard' };
    return true;
  }

  if (!userStore.isLoggedIn) {
    return { path: '/login', query: to.fullPath !== '/dashboard' ? { redirect: to.fullPath } : {} };
  }

  // 刷新页面后 user 为空，先拉取用户信息；token 失效时自动登出回到登录页
  if (!userStore.user) {
    try {
      await userStore.ensureUser();
    } catch {
      userStore.logout();
      return { path: '/login', query: { redirect: to.fullPath } };
    }
  }
  return true;
});

router.afterEach((to) => {
  document.title = to.name === 'login' ? '登录 · 简记' : `${to.meta.title || ''} · 简记`;
});

export default router;