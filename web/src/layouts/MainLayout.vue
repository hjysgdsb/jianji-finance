<template>
  <div class="layout">
    <!-- 桌面端侧边栏 -->
    <aside class="sidebar">
      <router-link to="/dashboard" class="brand">
        <AppLogo :size="40" />
        <div class="brand__text">
          <strong>简记</strong>
          <span>个人收支记账</span>
        </div>
      </router-link>

      <div class="nav-label">我的账本</div>
      <nav class="nav">
        <router-link v-for="item in NAVS" :key="item.path" :to="item.path" class="nav-item">
          <el-icon :size="18"><component :is="item.icon" /></el-icon>
          <span>{{ item.label }}</span>
        </router-link>
      </nav>

      <!-- 侧栏底部的本月预算小卡片 -->
      <div v-if="overview" class="side-card">
        <div class="side-card__top">
          <span>本月预算</span>
          <span class="side-card__month">{{ Number(monthStr.slice(5)) }} 月</span>
        </div>
        <template v-if="overview.budget > 0">
          <div class="side-card__num num">¥{{ formatMoney(overview.budget) }}</div>
          <div class="side-card__bar">
            <i :class="{ over: budgetOver }" :style="{ width: `${budgetPct}%` }" />
          </div>
          <div class="side-card__hint">
            {{ budgetOver ? '本月已超出预算' : `还可用 ¥${formatMoney(overview.budgetRemaining)}` }} · 已用 {{ overview.budgetUsage }}%
          </div>
        </template>
        <template v-else>
          <div class="side-card__num num">¥{{ formatMoney(overview.expense) }}</div>
          <div class="side-card__hint">本月支出 · 暂未设置月度预算</div>
          <router-link to="/profile" class="side-card__link">去设置预算 →</router-link>
        </template>
      </div>

      <div class="sidebar__foot">把每一笔，都记清楚</div>
    </aside>

    <!-- 右侧主区域 -->
    <div class="main">
      <header class="topbar">
        <div class="topbar__inner">
          <div class="topbar__left">
            <router-link to="/dashboard" class="topbar__brand only-mobile" aria-label="回到概览">
              <AppLogo :size="32" />
            </router-link>
            <div>
              <h1 class="topbar__title">{{ route.meta.title }}</h1>
              <p class="topbar__sub only-desktop">{{ greetingText }} · {{ route.meta.subtitle }}</p>
            </div>
          </div>

          <div class="topbar__right">
            <button type="button" class="add-btn only-desktop" @click="ui.openCreate()">
              <el-icon :size="15"><Plus /></el-icon>
              <span>记一笔</span>
            </button>

            <el-dropdown trigger="click" @command="onCommand">
              <button type="button" class="user-chip" aria-label="账号菜单">
                <span class="avatar">{{ userStore.initial }}</span>
                <span class="user-chip__name only-desktop">{{ userStore.displayName }}</span>
                <el-icon class="only-desktop user-chip__arrow" :size="12"><ArrowDown /></el-icon>
              </button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="profile">
                    <el-icon><User /></el-icon>个人中心
                  </el-dropdown-item>
                  <el-dropdown-item command="logout" divided>
                    <el-icon><SwitchButton /></el-icon>退出登录
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
        </div>
      </header>

      <main class="content">
        <router-view v-slot="{ Component }">
          <transition name="page" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>

    <!-- 移动端底部导航 -->
    <nav class="tabbar">
      <router-link
        v-for="item in MOBILE_NAVS"
        :key="item.path"
        :to="item.path"
        class="tabbar__item"
        :class="{ 'is-active': route.path === item.path }"
      >
        <el-icon :size="21"><component :is="item.icon" /></el-icon>
        <span>{{ item.label }}</span>
      </router-link>

      <button type="button" class="tabbar__add" aria-label="记一笔" @click="ui.openCreate()">
        <span class="tabbar__add-btn"><el-icon :size="25"><Plus /></el-icon></span>
      </button>

      <router-link
        v-for="item in MOBILE_NAVS_RIGHT"
        :key="item.path"
        :to="item.path"
        class="tabbar__item"
        :class="{ 'is-active': route.path === item.path }"
      >
        <el-icon :size="21"><component :is="item.icon" /></el-icon>
        <span>{{ item.label }}</span>
      </router-link>
    </nav>

    <!-- 全局「记一笔 / 编辑账单」弹窗 -->
    <BillDialog />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  ArrowDown,
  CollectionTag,
  Odometer,
  PieChart,
  Plus,
  SwitchButton,
  Tickets,
  User,
} from '@element-plus/icons-vue';
import AppLogo from '@/components/AppLogo.vue';
import BillDialog from '@/components/BillDialog.vue';
import { getOverview } from '@/api/stats';
import { useUiStore } from '@/stores/ui';
import { useUserStore } from '@/stores/user';
import { formatMoney, greeting, toMonthStr } from '@/utils/format';

const NAVS = [
  { path: '/dashboard', label: '概览', icon: Odometer },
  { path: '/bills', label: '流水', icon: Tickets },
  { path: '/stats', label: '统计', icon: PieChart },
  { path: '/categories', label: '分类', icon: CollectionTag },
  { path: '/profile', label: '我的', icon: User },
];

// 移动端底部导航：概览 / 流水 / [+] / 统计 / 我的（分类入口放在「我的」页面里）
const MOBILE_NAVS = NAVS.slice(0, 2);
const MOBILE_NAVS_RIGHT = NAVS.slice(2).filter((n) => n.path !== '/categories');

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const ui = useUiStore();

const monthStr = toMonthStr();
const overview = ref(null);

async function loadOverview() {
  try {
    overview.value = await getOverview();
  } catch {
    // 侧栏卡片属于辅助信息，加载失败不打断页面
  }
}

onMounted(loadOverview);
watch(() => ui.dataVersion, loadOverview);

const budgetPct = computed(() => {
  if (!overview.value?.budget) return 0;
  return Math.min(100, Math.max(0, overview.value.budgetUsage || 0));
});
const budgetOver = computed(() => (overview.value?.budgetUsage ?? 0) > 100);

const greetingText = computed(() => `${greeting()}，${userStore.displayName}`);

async function onCommand(cmd) {
  if (cmd === 'profile') {
    router.push('/profile');
    return;
  }
  if (cmd === 'logout') {
    try {
      await ElMessageBox.confirm('确定要退出当前账号吗？', '退出登录', {
        confirmButtonText: '退出登录',
        cancelButtonText: '取消',
        type: 'warning',
      });
    } catch {
      return;
    }
    userStore.logout();
    ElMessage.success('已退出登录');
    router.replace('/login');
  }
}
</script>

<style scoped>
.layout {
  min-height: 100vh;
}

/* ---------------- 侧边栏 ---------------- */
.sidebar {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  z-index: 20;
  display: flex;
  flex-direction: column;
  width: var(--sidebar-w);
  padding: 26px 16px 18px;
  background: #fff;
  border-right: 1px solid var(--border);
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 0 8px;
  margin-bottom: 30px;
}

.brand__text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}

.brand__text strong {
  font-size: 19px;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.brand__text span {
  margin-top: 3px;
  font-size: 11px;
  color: var(--text-3);
  letter-spacing: 0.04em;
}

.nav-label {
  padding: 0 12px;
  margin-bottom: 8px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--text-3);
}

.nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 11px;
  height: 44px;
  padding: 0 13px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-2);
  transition: all 0.16s ease;
}

.nav-item:hover {
  color: var(--text);
  background: var(--surface-2);
}

.nav-item.router-link-active {
  color: var(--primary);
  background: linear-gradient(90deg, #eef2ff 0%, #f3f1ff 100%);
}

/* 侧栏底部预算卡片 */
.side-card {
  position: relative;
  margin-top: auto;
  padding: 16px 16px 15px;
  border-radius: 18px;
  color: #fff;
  background: linear-gradient(155deg, #1e1b4b 0%, #312e81 52%, #4338ca 100%);
  overflow: hidden;
}

.side-card::after {
  content: '';
  position: absolute;
  top: -46px;
  right: -46px;
  width: 130px;
  height: 130px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(139, 92, 246, 0.55) 0%, rgba(139, 92, 246, 0) 70%);
  pointer-events: none;
}

.side-card__top {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.72);
}

.side-card__month {
  padding: 1px 7px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.14);
  font-size: 11px;
}

.side-card__num {
  position: relative;
  margin: 8px 0 10px;
  font-size: 23px;
  font-weight: 800;
  letter-spacing: -0.01em;
}

.side-card__bar {
  position: relative;
  height: 6px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.18);
  overflow: hidden;
}

.side-card__bar i {
  display: block;
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, #34d399, #6ee7b7);
  transition: width 0.5s ease;
}

.side-card__bar i.over {
  background: linear-gradient(90deg, #fb7185, #fda4af);
}

.side-card__hint {
  position: relative;
  margin-top: 9px;
  font-size: 11.5px;
  line-height: 1.5;
  color: rgba(255, 255, 255, 0.74);
}

.side-card__link {
  position: relative;
  display: inline-block;
  margin-top: 8px;
  font-size: 12px;
  font-weight: 600;
  color: #c7d2fe;
}

.sidebar__foot {
  margin-top: 14px;
  text-align: center;
  font-size: 11px;
  color: var(--text-3);
  letter-spacing: 0.04em;
}

/* ---------------- 主区域 ---------------- */
.main {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  margin-left: var(--sidebar-w);
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 15;
  background: rgba(243, 244, 250, 0.88);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.topbar__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  max-width: 1220px;
  margin: 0 auto;
  padding: 22px 32px 12px;
}

.topbar__left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.topbar__title {
  font-size: 24px;
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: 0.01em;
}

.topbar__sub {
  margin-top: 3px;
  font-size: 13px;
  color: var(--text-3);
}

.topbar__right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.add-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 40px;
  padding: 0 18px;
  border: 0;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 600;
  color: #fff;
  background: var(--primary-grad);
  box-shadow: 0 8px 18px -8px rgba(79, 70, 229, 0.7);
  transition: all 0.18s ease;
}

.add-btn:hover {
  filter: brightness(1.06);
  transform: translateY(-1px);
}

.add-btn:active {
  transform: translateY(0);
}

.user-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 10px 0 4px;
  border: 1px solid var(--border);
  border-radius: 99px;
  background: #fff;
  transition: all 0.16s ease;
}

.user-chip:hover {
  border-color: #cfd3e6;
  box-shadow: var(--shadow-sm);
}

.avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  font-size: 13px;
  font-weight: 800;
  color: #fff;
  background: var(--primary-grad);
}

.user-chip__name {
  max-width: 92px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.user-chip__arrow {
  color: var(--text-3);
}

.content {
  flex: 1;
  width: 100%;
  max-width: 1220px;
  margin: 0 auto;
  padding: 10px 32px 56px;
}

/* ---------------- 移动端底部导航 ---------------- */
.tabbar {
  display: none;
}

@media (max-width: 900px) {
  .sidebar {
    display: none;
  }

  .main {
    margin-left: 0;
  }

  .topbar__inner {
    padding: 14px 16px 8px;
  }

  .topbar__title {
    font-size: 20px;
  }

  .content {
    padding: 10px 16px calc(96px + env(safe-area-inset-bottom, 0px));
  }

  .tabbar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 30;
    display: flex;
    align-items: flex-end;
    justify-content: space-around;
    height: calc(62px + env(safe-area-inset-bottom, 0px));
    padding-bottom: env(safe-area-inset-bottom, 0px);
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-top: 1px solid var(--border);
    box-shadow: 0 -10px 30px -22px rgba(20, 23, 46, 0.35);
  }

  .tabbar__item {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    height: 62px;
    font-size: 11px;
    font-weight: 600;
    color: var(--text-3);
    transition: color 0.16s ease;
  }

  .tabbar__item.is-active {
    color: var(--primary);
  }

  .tabbar__add {
    flex: 0 0 66px;
    display: flex;
    justify-content: center;
    height: 62px;
    padding: 0;
    border: 0;
    background: transparent;
  }

  .tabbar__add-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 52px;
    height: 52px;
    margin-top: -24px;
    border-radius: 50%;
    color: #fff;
    background: var(--primary-grad);
    box-shadow: 0 10px 22px -8px rgba(79, 70, 229, 0.75), 0 0 0 5px #fff;
    transition: transform 0.16s ease;
  }

  .tabbar__add:active .tabbar__add-btn {
    transform: scale(0.94);
  }
}
</style>