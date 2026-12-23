<template>
  <div class="profile">
    <!-- 个人信息卡 -->
    <section class="card hero-card">
      <div class="hero-card__deco" aria-hidden="true" />
      <div class="hero-card__row">
        <div class="big-avatar">{{ userStore.initial }}</div>
        <div class="hero-card__info">
          <div class="hero-card__name">
            <span>{{ userStore.displayName }}</span>
            <button type="button" class="edit-name" @click="openNickname">
              <el-icon :size="13"><EditPen /></el-icon>编辑昵称
            </button>
          </div>
          <div class="hero-card__meta">
            <span>@{{ user?.username }}</span>
            <i />
            <span>加入于 {{ joinedText }}</span>
          </div>
        </div>
        <div class="hero-card__badge">
          <span class="badge-dot" />
          数据仅自己可见
        </div>
      </div>
    </section>

    <div class="profile-grid">
      <!-- 月度预算 -->
      <section class="card card-pad">
        <div class="card-head">
          <h3 class="card-title">月度预算</h3>
          <span class="card-extra">仅做提醒，不会限制消费</span>
        </div>
        <p class="tip-text">设置每月预算后，概览页和侧栏会显示预算使用进度，帮你随时心里有数。设为 0 表示不设置预算。</p>

        <div class="budget-input" :class="{ 'is-empty': !budgetInput }">
          <span class="budget-input__yen">¥</span>
          <input
            v-model="budgetInput"
            class="budget-input__field num"
            type="text"
            inputmode="decimal"
            placeholder="0"
            @input="sanitizeBudget($event.target.value)"
            @keyup.enter="saveBudget"
          />
          <span class="budget-input__unit">/ 月</span>
        </div>

        <div class="presets">
          <button
            v-for="p in PRESETS"
            :key="p"
            type="button"
            class="preset num"
            :class="{ active: Number(budgetInput) === p }"
            @click="budgetInput = String(p)"
          >
            ¥{{ p.toLocaleString('zh-CN') }}
          </button>
        </div>

        <div v-if="overview && overview.budget > 0" class="budget-usage">
          <div class="budget-usage__row">
            <span>{{ overview.month }} 月已支出 <b class="num">¥{{ formatMoney(overview.expense) }}</b></span>
            <span class="num">已用 {{ overview.budgetUsage }}%</span>
          </div>
          <div class="budget-usage__bar">
            <i :class="{ over: overview.budgetUsage > 100 }" :style="{ width: `${Math.min(100, overview.budgetUsage)}%` }" />
          </div>
        </div>

        <button type="button" class="btn btn-primary save-btn" :disabled="budgetSaving" @click="saveBudget">
          {{ budgetSaving ? '保存中…' : '保存预算' }}
        </button>
      </section>

      <!-- 修改密码 -->
      <section class="card card-pad">
        <div class="card-head">
          <h3 class="card-title">修改密码</h3>
          <span class="card-extra">密码经加密后保存</span>
        </div>

        <el-form ref="pwdFormRef" class="pwd-form" :model="pwd" :rules="pwdRules" label-position="top" hide-required-asterisk @submit.prevent="submitPwd">
          <el-form-item label="当前密码" prop="oldPassword">
            <el-input v-model="pwd.oldPassword" type="password" show-password placeholder="请输入当前密码" autocomplete="current-password" />
          </el-form-item>
          <el-form-item label="新密码" prop="newPassword">
            <el-input v-model="pwd.newPassword" type="password" show-password placeholder="6-32 位新密码" autocomplete="new-password" />
          </el-form-item>
          <el-form-item label="确认新密码" prop="confirmPassword">
            <el-input v-model="pwd.confirmPassword" type="password" show-password placeholder="再输入一次新密码" autocomplete="new-password" @keyup.enter="submitPwd" />
          </el-form-item>
          <button type="submit" class="btn btn-primary save-btn" :disabled="pwdSaving">
            {{ pwdSaving ? '提交中…' : '修改密码' }}
          </button>
        </el-form>
      </section>
    </div>

    <!-- 更多入口 -->
    <section class="card links">
      <router-link to="/categories" class="link-row">
        <span class="link-icon"><el-icon :size="18"><CollectionTag /></el-icon></span>
        <span class="link-text">
          <strong>分类管理</strong>
          <small>新增、编辑或删除你的收支分类</small>
        </span>
        <el-icon class="link-arrow" :size="15"><ArrowRight /></el-icon>
      </router-link>
      <button v-if="!isStandalone" type="button" class="link-row" @click="installApp">
        <span class="link-icon"><el-icon :size="18"><Download /></el-icon></span>
        <span class="link-text">
          <strong>安装到桌面</strong>
          <small>把简记装成手机 / 电脑上的独立 App</small>
        </span>
        <el-icon class="link-arrow" :size="15"><ArrowRight /></el-icon>
      </button>
      <button type="button" class="link-row link-row--danger" @click="logout">
        <span class="link-icon"><el-icon :size="18"><SwitchButton /></el-icon></span>
        <span class="link-text">
          <strong>退出登录</strong>
          <small>退出当前账号，回到登录页</small>
        </span>
        <el-icon class="link-arrow" :size="15"><ArrowRight /></el-icon>
      </button>
    </section>

    <!-- 编辑昵称弹窗 -->
    <el-dialog v-model="nicknameDialog.visible" class="nick-dialog" width="380px" align-center append-to-body :show-close="false" :close-on-click-modal="false">
      <div class="nd">
        <div class="nd__title">编辑昵称</div>
        <div class="nd__sub">昵称会显示在页面右上角和欢迎语中</div>
        <el-input
          v-model="nicknameDialog.value"
          size="large"
          maxlength="20"
          show-word-limit
          placeholder="输入新的昵称"
          @keyup.enter="saveNickname"
        />
        <div class="nd__foot">
          <button type="button" class="btn" @click="nicknameDialog.visible = false">取消</button>
          <button type="button" class="btn btn-primary nd__save" :disabled="nickSaving" @click="saveNickname">
            {{ nickSaving ? '保存中…' : '保存' }}
          </button>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { ArrowRight, CollectionTag, Download, EditPen, SwitchButton } from '@element-plus/icons-vue';
import { getOverview } from '@/api/stats';
import { changePassword, updateBudget, updateProfile } from '@/api/user';
import { useUiStore } from '@/stores/ui';
import { useUserStore } from '@/stores/user';
import { formatMoney } from '@/utils/format';
import { getInstallPrompt, isStandaloneApp, onInstallStateChange, promptInstall } from '@/utils/pwa';

const PRESETS = [1000, 1500, 2000, 3000];

const router = useRouter();
const userStore = useUserStore();
const ui = useUiStore();

const user = computed(() => userStore.user);
const overview = ref(null);

const joinedText = computed(() => {
  const raw = user.value?.createdAt || '';
  const m = /^(\d{4})-(\d{2})/.exec(raw);
  return m ? `${m[1]} 年 ${Number(m[2])} 月` : '—';
});

/* ---------------- 月度预算 ---------------- */
const budgetInput = ref('');
const budgetSaving = ref(false);

function sanitizeBudget(raw) {
  let v = String(raw).replace(/[^\d.]/g, '');
  const firstDot = v.indexOf('.');
  if (firstDot !== -1) v = v.slice(0, firstDot + 1) + v.slice(firstDot + 1).replace(/\./g, '');
  if (v.startsWith('.')) v = `0${v}`;
  v = v.replace(/^0+(\d)/, '$1');
  const [intPart, decPart] = v.split('.');
  if (decPart !== undefined) v = `${intPart}.${decPart.slice(0, 2)}`;
  if (v.length > 10) v = v.slice(0, 10);
  budgetInput.value = v;
}

async function saveBudget() {
  if (budgetSaving.value) return;
  const value = budgetInput.value === '' ? 0 : Number(budgetInput.value);
  if (!Number.isFinite(value) || value < 0) {
    ElMessage.warning('请输入正确的预算金额');
    return;
  }
  if (value > 10_000_000) {
    ElMessage.warning('预算金额过大');
    return;
  }
  budgetSaving.value = true;
  try {
    const updated = await updateBudget({ monthBudget: Math.round(value * 100) / 100 });
    userStore.setUser(updated);
    budgetInput.value = updated.monthBudget > 0 ? String(updated.monthBudget) : '';
    ElMessage.success(updated.monthBudget > 0 ? '月度预算已保存' : '已取消月度预算');
    ui.notifyChanged();
    await loadOverview();
  } catch {
    /* 已提示 */
  } finally {
    budgetSaving.value = false;
  }
}

async function loadOverview() {
  try {
    overview.value = await getOverview();
  } catch {
    /* 忽略 */
  }
}

/* ---------------- 修改密码 ---------------- */
const pwdFormRef = ref(null);
const pwdSaving = ref(false);
const pwd = reactive({ oldPassword: '', newPassword: '', confirmPassword: '' });

const pwdRules = {
  oldPassword: [{ required: true, message: '请输入当前密码', trigger: 'blur' }],
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    { min: 6, max: 32, message: '新密码长度需为 6-32 位', trigger: 'blur' },
    {
      validator: (_r, value, cb) => {
        if (value && value === pwd.oldPassword) return cb(new Error('新密码不能与当前密码相同'));
        return cb();
      },
      trigger: 'blur',
    },
  ],
  confirmPassword: [
    { required: true, message: '请再输入一次新密码', trigger: 'blur' },
    {
      validator: (_r, value, cb) => {
        if (value !== pwd.newPassword) return cb(new Error('两次输入的新密码不一致'));
        return cb();
      },
      trigger: 'blur',
    },
  ],
};

async function submitPwd() {
  if (pwdSaving.value) return;
  try {
    await pwdFormRef.value.validate();
  } catch {
    return;
  }
  pwdSaving.value = true;
  try {
    await changePassword({ oldPassword: pwd.oldPassword, newPassword: pwd.newPassword });
    ElMessage.success('密码修改成功，下次请用新密码登录');
    pwd.oldPassword = '';
    pwd.newPassword = '';
    pwd.confirmPassword = '';
    pwdFormRef.value?.clearValidate();
  } catch {
    /* 已提示 */
  } finally {
    pwdSaving.value = false;
  }
}

/* ---------------- 昵称 ---------------- */
const nicknameDialog = reactive({ visible: false, value: '' });
const nickSaving = ref(false);

function openNickname() {
  nicknameDialog.value = userStore.displayName;
  nicknameDialog.visible = true;
}

async function saveNickname() {
  if (nickSaving.value) return;
  const nickname = nicknameDialog.value.trim();
  if (!nickname) {
    ElMessage.warning('昵称不能为空');
    return;
  }
  if (nickname.length > 20) {
    ElMessage.warning('昵称最多 20 个字');
    return;
  }
  nickSaving.value = true;
  try {
    const updated = await updateProfile({ nickname });
    userStore.setUser(updated);
    nicknameDialog.visible = false;
    ElMessage.success('昵称已更新');
  } catch {
    /* 已提示 */
  } finally {
    nickSaving.value = false;
  }
}

/* ---------------- PWA 安装到桌面 ---------------- */
const installAvailable = ref(Boolean(getInstallPrompt()));
const isStandalone = ref(isStandaloneApp());
let offInstallState = null;

async function installApp() {
  if (!getInstallPrompt()) {
    ElMessage.info('没捕捉到安装事件：电脑端点右上角「…」→ 应用 → 将此站点作为应用安装；手机端浏览器菜单里选「添加到主屏幕 / 安装应用」。也可以刷新页面后再试一次。');
    return;
  }
  const { outcome } = await promptInstall();
  installAvailable.value = false;
  if (outcome === 'accepted') ElMessage.success('正在安装到桌面…');
}

/* ---------------- 退出登录 ---------------- */
async function logout() {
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

onMounted(() => {
  loadOverview();
  budgetInput.value = userStore.user?.monthBudget > 0 ? String(userStore.user.monthBudget) : '';
  offInstallState = onInstallStateChange((available) => {
    installAvailable.value = available;
  });
  isStandalone.value = isStandaloneApp();
});

onBeforeUnmount(() => {
  if (offInstallState) offInstallState();
});

watch(
  () => ui.dataVersion,
  () => {
    loadOverview();
  },
);
</script>

<style scoped>
.profile {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 个人信息卡 */
.hero-card {
  position: relative;
  padding: 24px 26px;
  overflow: hidden;
  background: linear-gradient(120deg, #ffffff 0%, #f5f5ff 55%, #faf3ff 100%);
}

.hero-card__deco {
  position: absolute;
  top: -90px;
  right: -70px;
  width: 260px;
  height: 260px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(139, 92, 246, 0.16) 0%, rgba(139, 92, 246, 0) 68%);
  pointer-events: none;
}

.hero-card__row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 18px;
}

.big-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 68px;
  height: 68px;
  flex-shrink: 0;
  border-radius: 22px;
  font-size: 28px;
  font-weight: 800;
  color: #fff;
  background: var(--primary-grad);
  box-shadow: 0 14px 26px -12px rgba(79, 70, 229, 0.65);
}

.hero-card__info {
  flex: 1;
  min-width: 0;
}

.hero-card__name {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 22px;
  font-weight: 800;
  line-height: 1.3;
}

.edit-name {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--border-strong);
  border-radius: 99px;
  background: #fff;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  transition: all 0.16s ease;
}

.edit-name:hover {
  color: var(--primary);
  border-color: #c7c9f5;
  background: var(--primary-soft);
}

.hero-card__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 6px;
  font-size: 13px;
  color: var(--text-3);
}

.hero-card__meta i {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--text-3);
}

.hero-card__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding: 6px 12px;
  border-radius: 99px;
  font-size: 12px;
  font-weight: 600;
  color: var(--income);
  background: var(--income-soft);
}

.badge-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--income);
}

/* 两栏 */
.profile-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.tip-text {
  margin-bottom: 14px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--text-3);
}

.budget-input {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 6px 16px;
  border-radius: 16px;
  background: var(--surface-2);
  border: 1.5px solid var(--border);
  transition: all 0.18s ease;
}

.budget-input:focus-within {
  background: #fff;
  border-color: var(--primary);
  box-shadow: 0 0 0 4px rgba(79, 70, 229, 0.1);
}

.budget-input__yen {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-2);
}

.budget-input__field {
  flex: 1;
  min-width: 0;
  height: 46px;
  border: 0;
  outline: none;
  background: transparent;
  font-size: 28px;
  font-weight: 800;
  color: var(--text);
}

.budget-input__field::placeholder {
  color: #c6cade;
}

.budget-input__unit {
  font-size: 13px;
  color: var(--text-3);
}

.presets {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 12px 0 16px;
}

.preset {
  height: 32px;
  padding: 0 13px;
  border: 1px solid var(--border);
  border-radius: 99px;
  background: #fff;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
  transition: all 0.16s ease;
}

.preset:hover {
  color: var(--primary);
  border-color: #c7c9f5;
  background: var(--primary-soft);
}

.preset.active {
  color: #fff;
  border-color: transparent;
  background: var(--primary);
  box-shadow: 0 6px 14px -6px rgba(79, 70, 229, 0.6);
}

.budget-usage {
  padding: 12px 14px;
  margin-bottom: 16px;
  border-radius: 14px;
  background: var(--surface-2);
}

.budget-usage__row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
  font-size: 12.5px;
  color: var(--text-2);
}

.budget-usage__row b {
  color: var(--text);
}

.budget-usage__bar {
  height: 6px;
  border-radius: 99px;
  background: #e6e8f2;
  overflow: hidden;
}

.budget-usage__bar i {
  display: block;
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, #6366f1, #8b5cf6);
  transition: width 0.5s ease;
}

.budget-usage__bar i.over {
  background: linear-gradient(90deg, #fb7185, #f43f5e);
}

.save-btn {
  height: 42px;
  padding: 0 22px;
  font-size: 14px;
}

/* 修改密码表单 */
.pwd-form :deep(.el-form-item) {
  margin-bottom: 16px;
}

.pwd-form :deep(.el-form-item__label) {
  margin-bottom: 4px;
  padding: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
  line-height: 20px;
}

.pwd-form :deep(.el-input__wrapper) {
  min-height: 42px;
  padding: 1px 14px;
  background: var(--surface-2);
  box-shadow: 0 0 0 1px var(--border) inset !important;
}

.pwd-form :deep(.el-input__wrapper.is-focus) {
  background: #fff;
  box-shadow: 0 0 0 1.5px var(--primary) inset, 0 0 0 4px rgba(79, 70, 229, 0.1) !important;
}

/* 更多入口 */
.links {
  padding: 6px 10px;
}

.link-row {
  display: flex;
  align-items: center;
  gap: 13px;
  width: 100%;
  padding: 13px 12px;
  border: 0;
  border-radius: 14px;
  background: transparent;
  text-align: left;
  transition: background 0.15s ease;
}

.link-row:hover {
  background: var(--surface-2);
}

.link-row + .link-row {
  border-top: 1px solid var(--border);
  border-radius: 0 0 14px 14px;
}

.link-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border-radius: 12px;
  color: var(--primary);
  background: var(--primary-soft);
}

.link-text {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.link-text strong {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
}

.link-text small {
  margin-top: 1px;
  font-size: 12px;
  color: var(--text-3);
}

.link-arrow {
  color: var(--text-3);
}

.link-row--danger .link-icon {
  color: var(--expense);
  background: var(--expense-soft);
}

.link-row--danger .link-text strong {
  color: var(--expense);
}

/* 昵称弹窗 */
.nd {
  padding: 24px 24px 20px;
}

.nd__title {
  font-size: 19px;
  font-weight: 800;
}

.nd__sub {
  margin: 4px 0 16px;
  font-size: 12.5px;
  color: var(--text-3);
}

.nd__foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 18px;
}

.nd__save {
  min-width: 96px;
  height: 40px;
}

@media (max-width: 900px) {
  .profile-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .profile-grid > .card {
    min-width: 0;
  }
  .hero-card {
    padding: 18px 16px;
  }
  .hero-card__row {
    flex-wrap: wrap;
    gap: 14px;
  }
  .hero-card__info {
    flex: 1 1 calc(100% - 72px);
  }
  .big-avatar {
    width: 56px;
    height: 56px;
    border-radius: 18px;
    font-size: 23px;
  }
  .hero-card__name {
    font-size: 19px;
  }
  .hero-card__badge {
    margin-left: 70px;
  }
}
</style>
