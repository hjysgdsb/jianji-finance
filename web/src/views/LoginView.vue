<template>
  <div class="login">
    <!-- 左侧品牌展示区（桌面端） -->
    <section class="hero">
      <div class="hero__glow hero__glow--1" />
      <div class="hero__glow hero__glow--2" />

      <div class="hero__brand">
        <AppLogo :size="42" />
        <span>简记</span>
      </div>

      <div class="hero__copy">
        <h1>把每一笔，<br />都记清楚。</h1>
        <p>给学生党用的轻量记账本。记收支、看分类、控预算，一个月花了多少，心里有数。</p>
      </div>

      <ul class="hero__points">
        <li>
          <span class="point-icon"><el-icon :size="16"><EditPen /></el-icon></span>
          <div><strong>随手记一笔</strong><small>金额、分类、备注，几秒记完</small></div>
        </li>
        <li>
          <span class="point-icon"><el-icon :size="16"><PieChart /></el-icon></span>
          <div><strong>图表看消费</strong><small>分类占比、每日支出、年度趋势</small></div>
        </li>
        <li>
          <span class="point-icon"><el-icon :size="16"><Bell /></el-icon></span>
          <div><strong>预算心里有数</strong><small>设置月度预算，随时看还能花多少</small></div>
        </li>
      </ul>

      <!-- 产品预览装饰卡片 -->
      <div class="preview">
        <div class="preview__head">
          <span>本月支出</span>
          <span class="preview__pill">预算内</span>
        </div>
        <div class="preview__num num">¥1,286.50</div>
        <div class="preview__bar"><i /></div>
        <div class="preview__foot">月度预算 ¥2,000 · 已用 64%</div>
        <div class="preview__rows">
          <div class="preview__row">
            <span class="preview__emoji">🍜</span>
            <span class="preview__cat">餐饮</span>
            <span class="preview__amt num">-¥32.50</span>
          </div>
          <div class="preview__row">
            <span class="preview__emoji">💰</span>
            <span class="preview__cat">生活费</span>
            <span class="preview__amt num is-income">+¥1,800.00</span>
          </div>
        </div>
      </div>
    </section>

    <!-- 右侧表单区 -->
    <section class="panel">
      <div class="panel__inner">
        <div class="panel__brand only-mobile">
          <AppLogo :size="40" />
          <div>
            <strong>简记</strong>
            <span>个人收支记账</span>
          </div>
        </div>

        <h2 class="panel__title">{{ mode === 'login' ? '欢迎回来 👋' : '创建你的账本 ✨' }}</h2>
        <p class="panel__sub">
          {{ mode === 'login' ? '登录后继续记录今天的收支' : '注册只需几秒，系统会自动准备好常用收支分类' }}
        </p>

        <div class="tabs">
          <button type="button" :class="{ active: mode === 'login' }" @click="switchMode('login')">登录</button>
          <button type="button" :class="{ active: mode === 'register' }" @click="switchMode('register')">注册</button>
          <span class="tabs__line" :class="{ right: mode === 'register' }" />
        </div>

        <el-form
          ref="formRef"
          class="form"
          :model="form"
          :rules="rules"
          label-position="top"
          size="large"
          hide-required-asterisk
          @submit.prevent="submit"
        >
          <el-form-item label="用户名" prop="username">
            <el-input
              v-model.trim="form.username"
              :prefix-icon="User"
              :placeholder="mode === 'login' ? '请输入用户名' : '字母、数字或下划线，3-20 位'"
              autocomplete="username"
              clearable
            />
          </el-form-item>

          <el-form-item v-if="mode === 'register'" label="昵称（选填）" prop="nickname">
            <el-input
              v-model.trim="form.nickname"
              :prefix-icon="Star"
              placeholder="想让我们怎么称呼你"
              maxlength="20"
            />
          </el-form-item>

          <el-form-item label="密码" prop="password">
            <el-input
              v-model="form.password"
              type="password"
              show-password
              :prefix-icon="Lock"
              :placeholder="mode === 'login' ? '请输入密码' : '6-32 位密码'"
              :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
              @keyup.enter="mode === 'login' && submit()"
            />
          </el-form-item>

          <el-form-item v-if="mode === 'register'" label="确认密码" prop="confirmPassword">
            <el-input
              v-model="form.confirmPassword"
              type="password"
              show-password
              :prefix-icon="Lock"
              placeholder="再输入一次密码"
              autocomplete="new-password"
              @keyup.enter="submit"
            />
          </el-form-item>

          <button type="submit" class="btn btn-primary submit-btn" :disabled="loading">
            <el-icon v-if="loading" class="is-loading"><Loading /></el-icon>
            {{ loading ? '请稍候…' : mode === 'login' ? '登 录' : '注册并进入' }}
          </button>
        </el-form>

        <div class="demo">
          <div class="demo__info">
            <strong>想直接体验？</strong>
            <span>演示账号 <b>demo</b> · 密码 <b>123456</b></span>
          </div>
          <button type="button" class="btn btn-soft demo__btn" @click="fillDemo">一键填入</button>
        </div>

        <p class="panel__foot">数据只属于你自己的账号，登录后仅你本人可见</p>
      </div>
    </section>
  </div>
</template>

<script setup>
import { nextTick, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { Bell, EditPen, Loading, Lock, PieChart, Star, User } from '@element-plus/icons-vue';
import AppLogo from '@/components/AppLogo.vue';
import { useUserStore } from '@/stores/user';

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();

const mode = ref('login');
const loading = ref(false);
const formRef = ref(null);

const form = reactive({
  username: '',
  nickname: '',
  password: '',
  confirmPassword: '',
});

const rules = {
  username: [
    { required: true, message: '请输入用户名', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (mode.value !== 'register') return callback();
        if (value.length < 3 || value.length > 20) return callback(new Error('用户名长度需为 3-20 位'));
        if (!/^[a-zA-Z0-9_]+$/.test(value)) return callback(new Error('只能包含字母、数字和下划线'));
        return callback();
      },
      trigger: 'blur',
    },
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (mode.value !== 'register') return callback();
        if (value.length < 6 || value.length > 32) return callback(new Error('密码长度需为 6-32 位'));
        return callback();
      },
      trigger: 'blur',
    },
  ],
  confirmPassword: [
    { required: true, message: '请再输入一次密码', trigger: 'blur' },
    {
      validator: (_rule, value, callback) => {
        if (value !== form.password) return callback(new Error('两次输入的密码不一致'));
        return callback();
      },
      trigger: 'blur',
    },
  ],
};

function switchMode(next) {
  if (mode.value === next) return;
  mode.value = next;
  nextTick(() => formRef.value?.clearValidate());
}

function fillDemo() {
  mode.value = 'login';
  form.username = 'demo';
  form.password = '123456';
  form.confirmPassword = '';
  nextTick(() => formRef.value?.clearValidate());
}

async function submit() {
  if (loading.value) return;
  try {
    await formRef.value.validate();
  } catch {
    return;
  }

  loading.value = true;
  try {
    if (mode.value === 'login') {
      await userStore.login({ username: form.username, password: form.password });
      ElMessage.success(`欢迎回来，${userStore.displayName}`);
    } else {
      await userStore.register({
        username: form.username,
        password: form.password,
        nickname: form.nickname || undefined,
      });
      ElMessage.success('注册成功，已为你准备好默认分类');
    }
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
      ? route.query.redirect
      : '/dashboard';
    router.replace(redirect);
  } catch {
    // 错误提示由 axios 拦截器统一处理
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr);
  min-height: 100vh;
  background: #fff;
}

/* ---------------- 左侧品牌区 ---------------- */
.hero {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 28px;
  padding: 48px 56px 44px;
  border-radius: 0 36px 36px 0;
  color: #fff;
  background: linear-gradient(150deg, #17153f 0%, #2a2378 42%, #4338ca 78%, #6d4ae0 100%);
  overflow: hidden;
}

.hero__glow {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
  filter: blur(10px);
}

.hero__glow--1 {
  top: -160px;
  right: -120px;
  width: 460px;
  height: 460px;
  background: radial-gradient(circle, rgba(139, 92, 246, 0.55) 0%, rgba(139, 92, 246, 0) 68%);
}

.hero__glow--2 {
  bottom: -180px;
  left: -140px;
  width: 480px;
  height: 480px;
  background: radial-gradient(circle, rgba(56, 189, 248, 0.32) 0%, rgba(56, 189, 248, 0) 68%);
}

.hero__brand {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0.08em;
}

.hero__copy {
  position: relative;
  max-width: 460px;
}

.hero__copy h1 {
  font-size: 46px;
  font-weight: 800;
  line-height: 1.22;
  letter-spacing: 0.02em;
}

.hero__copy p {
  margin-top: 16px;
  font-size: 15px;
  line-height: 1.75;
  color: rgba(255, 255, 255, 0.76);
}

.hero__points {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.hero__points li {
  display: flex;
  align-items: center;
  gap: 12px;
}

.point-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #c7d2fe;
}

.hero__points strong {
  display: block;
  font-size: 14px;
  font-weight: 700;
}

.hero__points small {
  display: block;
  margin-top: 1px;
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.62);
}

/* 产品预览卡片 */
.preview {
  position: relative;
  width: 100%;
  max-width: 340px;
  padding: 20px 20px 16px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.11);
  border: 1px solid rgba(255, 255, 255, 0.18);
  box-shadow: 0 24px 50px -24px rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  transform: rotate(-1.5deg);
  animation: floaty 6s ease-in-out infinite alternate;
}

@keyframes floaty {
  from {
    transform: rotate(-1.5deg) translateY(0);
  }
  to {
    transform: rotate(-0.6deg) translateY(-8px);
  }
}

.preview__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.72);
}

.preview__pill {
  padding: 2px 9px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 600;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.2);
}

.preview__num {
  margin: 6px 0 12px;
  font-size: 30px;
  font-weight: 800;
  letter-spacing: -0.01em;
}

.preview__bar {
  height: 6px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.18);
  overflow: hidden;
}

.preview__bar i {
  display: block;
  width: 64%;
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, #34d399, #6ee7b7);
}

.preview__foot {
  margin-top: 8px;
  font-size: 11.5px;
  color: rgba(255, 255, 255, 0.62);
}

.preview__rows {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
}

.preview__row {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 10px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.08);
  font-size: 12.5px;
}

.preview__emoji {
  font-size: 15px;
}

.preview__cat {
  flex: 1;
  font-weight: 600;
}

.preview__amt {
  font-weight: 700;
  color: #fda4af;
}

.preview__amt.is-income {
  color: #6ee7b7;
}

/* ---------------- 右侧表单区 ---------------- */
.panel {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px 32px;
  background:
    radial-gradient(circle at 100% 0%, #eef2ff 0%, rgba(238, 242, 255, 0) 42%),
    #fff;
  overflow-y: auto;
}

.panel__inner {
  width: 100%;
  max-width: 380px;
}

.panel__brand {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-bottom: 28px;
}

.panel__brand strong {
  display: block;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: 0.04em;
  line-height: 1.2;
}

.panel__brand span {
  font-size: 11.5px;
  color: var(--text-3);
}

.panel__title {
  font-size: 26px;
  font-weight: 800;
  letter-spacing: 0.01em;
}

.panel__sub {
  margin-top: 8px;
  font-size: 13.5px;
  color: var(--text-3);
}

.tabs {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  margin: 26px 0 22px;
  border-bottom: 1px solid var(--border);
}

.tabs button {
  height: 42px;
  border: 0;
  background: transparent;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-3);
  transition: color 0.18s ease;
}

.tabs button.active {
  color: var(--primary);
  font-weight: 700;
}

.tabs__line {
  position: absolute;
  bottom: -1px;
  left: 0;
  width: 50%;
  height: 2.5px;
  border-radius: 99px;
  background: var(--primary-grad);
  transition: transform 0.26s cubic-bezier(0.32, 0.72, 0.25, 1);
}

.tabs__line.right {
  transform: translateX(100%);
}

.form :deep(.el-form-item) {
  margin-bottom: 18px;
}

.form :deep(.el-form-item__label) {
  margin-bottom: 4px;
  padding: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
  line-height: 20px;
}

.form :deep(.el-input__wrapper) {
  padding: 1px 14px;
  min-height: 46px;
  border-radius: 13px !important;
  background: var(--surface-2);
  box-shadow: 0 0 0 1px var(--border) inset !important;
}

.form :deep(.el-input__wrapper.is-focus) {
  background: #fff;
  box-shadow: 0 0 0 1.5px var(--primary) inset, 0 0 0 4px rgba(79, 70, 229, 0.1) !important;
}

.form :deep(.el-form-item__error) {
  padding-top: 3px;
  font-size: 12px;
}

.submit-btn {
  width: 100%;
  height: 48px;
  margin-top: 6px;
  border-radius: 14px;
  font-size: 15px;
  letter-spacing: 0.04em;
}

.submit-btn .el-icon {
  margin-right: 4px;
}

.demo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 22px;
  padding: 12px 14px;
  border-radius: 14px;
  background: #f6f7fd;
  border: 1px dashed #d3d8ee;
}

.demo__info {
  display: flex;
  flex-direction: column;
  gap: 1px;
  font-size: 12.5px;
  color: var(--text-3);
  line-height: 1.5;
}

.demo__info strong {
  font-size: 13px;
  color: var(--text);
}

.demo__info b {
  color: var(--primary);
  font-weight: 700;
}

.demo__btn {
  height: 34px;
  padding: 0 14px;
  font-size: 12.5px;
  border-radius: 10px;
  flex-shrink: 0;
}

.panel__foot {
  margin-top: 20px;
  text-align: center;
  font-size: 11.5px;
  color: var(--text-3);
}

@media (max-width: 1100px) {
  .hero {
    padding: 40px 40px 36px;
  }
  .hero__copy h1 {
    font-size: 38px;
  }
  .preview {
    max-width: 300px;
  }
}

@media (max-width: 900px) {
  .login {
    grid-template-columns: 1fr;
    min-height: 100vh;
    background:
      radial-gradient(circle at 8% 4%, #e0e7ff 0%, rgba(224, 231, 255, 0) 46%),
      radial-gradient(circle at 96% 96%, #ede9fe 0%, rgba(237, 233, 254, 0) 44%),
      #f6f7fc;
  }
  .hero {
    display: none;
  }
  .panel {
    align-items: flex-start;
    padding: 36px 22px 40px;
    background: transparent;
  }
  .panel__inner {
    max-width: 420px;
    margin: 0 auto;
  }
  .panel__title {
    font-size: 24px;
  }
  /* 覆盖 .only-mobile 的 display:initial，保持 logo 与文字横向排列 */
  .panel__brand.only-mobile {
    display: flex !important;
  }
}
</style>