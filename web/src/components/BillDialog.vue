<template>
  <el-dialog
    v-model="visible"
    :show-close="false"
    :close-on-click-modal="false"
    class="bill-dialog"
    modal-class="bill-dialog-overlay"
    width="484px"
    align-center
    append-to-body
  >
    <div class="bd">
      <!-- 头部 -->
      <header class="bd-head">
        <div>
          <div class="bd-title">{{ isEdit ? '编辑账单' : '记一笔' }}</div>
          <div class="bd-sub">{{ isEdit ? '修改金额、分类或备注' : '一点点记录，让每一笔都有迹可循' }}</div>
        </div>
        <button type="button" class="bd-close" aria-label="关闭" @click="visible = false">
          <el-icon :size="18"><Close /></el-icon>
        </button>
      </header>

      <!-- 支出 / 收入 切换 -->
      <div class="type-switch" :class="form.type === 1 ? 'is-income' : 'is-expense'">
        <span class="type-switch__thumb" />
        <button type="button" :class="{ active: form.type === 2 }" @click="switchType(2)">支出</button>
        <button type="button" :class="{ active: form.type === 1 }" @click="switchType(1)">收入</button>
      </div>

      <!-- 金额输入 -->
      <div class="amount-box" :class="[{ 'has-error': amountError }, form.type === 1 ? 'is-income' : 'is-expense']">
        <span class="amount-box__symbol">¥</span>
        <input
          ref="amountInputRef"
          class="amount-box__input num"
          type="text"
          inputmode="decimal"
          autocomplete="off"
          placeholder="0.00"
          :value="form.amount"
          @input="onAmountInput($event.target.value)"
          @keyup.enter="submit"
        />
        <span v-if="amountError" class="amount-box__error">{{ amountError }}</span>
      </div>

      <div class="quick-amounts">
        <span class="quick-amounts__label">快捷金额</span>
        <button v-for="q in QUICK_AMOUNTS" :key="q" type="button" class="quick-chip num" @click="setQuick(q)">
          ¥{{ q }}
        </button>
      </div>

      <!-- 分类选择 -->
      <div class="bd-label">
        选择分类
        <span v-if="isEdit && categoryLocked" class="bd-label__hint">分类类型由所选分类决定</span>
      </div>
      <div class="cat-grid">
        <button
          v-for="c in currentCats"
          :key="c.id"
          type="button"
          class="cat-item"
          :class="{ active: form.categoryId === c.id }"
          :style="{ '--cat': c.color, '--cat-soft': hexToRgba(c.color, 0.1), '--cat-ring': hexToRgba(c.color, 0.35) }"
          @click="form.categoryId = c.id"
        >
          <CategoryBadge :name="c.name" :color="c.color" :size="38" />
          <span class="cat-item__name">{{ c.name }}</span>
        </button>
        <router-link to="/categories" class="cat-item cat-item--manage" @click="visible = false">
          <span class="cat-badge-plus"><el-icon :size="16"><Plus /></el-icon></span>
          <span class="cat-item__name">管理分类</span>
        </router-link>
      </div>

      <!-- 日期与备注 -->
      <div class="bd-row">
        <div class="bd-field bd-field--date">
          <div class="bd-label">日期</div>
          <el-date-picker
            v-model="form.recordDate"
            type="date"
            value-format="YYYY-MM-DD"
            format="YYYY-MM-DD"
            :clearable="false"
            placeholder="选择日期"
            style="width: 100%"
          />
        </div>
        <div class="bd-field bd-field--grow">
          <div class="bd-label">备注 <span class="bd-label__hint">选填</span></div>
          <el-input v-model="form.remark" maxlength="60" placeholder="例如：食堂午饭" clearable />
        </div>
      </div>

      <!-- 底部操作 -->
      <footer class="bd-foot">
        <button v-if="isEdit" type="button" class="btn btn-danger-ghost" :disabled="saving" @click="remove">删除这笔</button>
        <span class="bd-foot__spacer" />
        <button type="button" class="btn" @click="visible = false">取消</button>
        <button type="button" class="btn btn-primary bd-save" :disabled="saving" @click="submit">
          <el-icon v-if="!saving"><Check /></el-icon>
          {{ saving ? '保存中…' : isEdit ? '保存修改' : '保存' }}
        </button>
      </footer>
    </div>
  </el-dialog>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Check, Close, Plus } from '@element-plus/icons-vue';
import { useUiStore } from '@/stores/ui';
import { getCategories } from '@/api/categories';
import { createBill, deleteBill, updateBill } from '@/api/bills';
import { hexToRgba, todayStr } from '@/utils/format';
import CategoryBadge from './CategoryBadge.vue';

const QUICK_AMOUNTS = [10, 20, 30, 50, 100];

const ui = useUiStore();

const visible = computed({
  get: () => ui.billDialog.visible,
  set: (v) => {
    if (!v) ui.closeBillDialog();
  },
});

const isEdit = computed(() => Boolean(ui.billDialog.bill));
const categoryLocked = ref(false);

const categories = ref([]);
const saving = ref(false);
const amountInputRef = ref(null);
const amountError = ref('');

const form = reactive({
  type: 2,
  amount: '',
  categoryId: null,
  recordDate: todayStr(),
  remark: '',
});

const expenseCats = computed(() => categories.value.filter((c) => c.type === 2));
const incomeCats = computed(() => categories.value.filter((c) => c.type === 1));
const currentCats = computed(() => (form.type === 2 ? expenseCats.value : incomeCats.value));

async function loadCategories() {
  categories.value = await getCategories();
}

function ensureCategorySelected() {
  const list = currentCats.value;
  if (!list.length) {
    form.categoryId = null;
    return;
  }
  if (!list.some((c) => c.id === form.categoryId)) {
    form.categoryId = list[0].id;
  }
}

function switchType(type) {
  if (form.type === type) return;
  form.type = type;
  ensureCategorySelected();
}

function setQuick(value) {
  form.amount = form.amount === String(value) ? form.amount : String(value);
  amountError.value = '';
  amountInputRef.value?.focus();
}

/** 金额输入清洗：只允许数字与一个小数点，最多两位小数、最长 10 位 */
function onAmountInput(raw) {
  let v = String(raw).replace(/[^\d.]/g, '');
  const firstDot = v.indexOf('.');
  if (firstDot !== -1) {
    v = v.slice(0, firstDot + 1) + v.slice(firstDot + 1).replace(/\./g, '');
  }
  if (v.startsWith('.')) v = `0${v}`;
  v = v.replace(/^0+(\d)/, '$1');
  const [intPart, decPart] = v.split('.');
  if (decPart !== undefined) v = `${intPart}.${decPart.slice(0, 2)}`;
  if (v.length > 10) v = v.slice(0, 10);
  form.amount = v;
  amountError.value = '';
}

// 弹窗打开时：编辑回填 / 新增清空，并加载最新分类列表
watch(
  () => ui.billDialog.visible,
  async (open) => {
    if (!open) return;
    amountError.value = '';
    const bill = ui.billDialog.bill;
    const prefill = ui.billDialog.prefill;

    if (bill) {
      form.type = bill.type;
      form.amount = String(bill.amount);
      form.categoryId = bill.categoryId;
      form.recordDate = bill.recordDate;
      form.remark = bill.remark || '';
    } else {
      form.type = prefill?.type || 2;
      form.amount = '';
      form.categoryId = null;
      form.recordDate = prefill?.recordDate || todayStr();
      form.remark = '';
    }
    categoryLocked.value = Boolean(bill);

    try {
      await loadCategories();
    } catch {
      categories.value = [];
    }
    ensureCategorySelected();
    nextTick(() => amountInputRef.value?.focus());
  },
);

async function submit() {
  if (saving.value) return;

  const amount = Number(form.amount);
  if (!form.amount) {
    amountError.value = '请输入金额';
    amountInputRef.value?.focus();
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    amountError.value = '金额必须大于 0';
    amountInputRef.value?.focus();
    return;
  }
  if (!form.categoryId) {
    ElMessage.warning('请先选择分类');
    return;
  }
  if (!form.recordDate) {
    ElMessage.warning('请选择日期');
    return;
  }

  const payload = {
    categoryId: form.categoryId,
    amount,
    recordDate: form.recordDate,
    remark: form.remark.trim(),
  };

  saving.value = true;
  try {
    if (isEdit.value) {
      await updateBill(ui.billDialog.bill.id, payload);
      ElMessage.success('账单已更新');
    } else {
      await createBill(payload);
      ElMessage.success('已记下这一笔');
    }
    ui.notifyChanged();
    ui.closeBillDialog();
  } catch {
    // 错误提示已由 axios 拦截器统一弹出
  } finally {
    saving.value = false;
  }
}

async function remove() {
  try {
    await ElMessageBox.confirm('删除后无法恢复，确定要删除这笔账单吗？', '删除账单', {
      confirmButtonText: '删除',
      cancelButtonText: '再想想',
      type: 'warning',
      confirmButtonClass: 'el-button--danger',
    });
  } catch {
    return; // 用户取消
  }
  saving.value = true;
  try {
    await deleteBill(ui.billDialog.bill.id);
    ElMessage.success('账单已删除');
    ui.notifyChanged();
    ui.closeBillDialog();
  } catch {
    /* 已提示 */
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped>
.bd {
  padding: 24px 24px 20px;
}

.bd-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.bd-title {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.01em;
}

.bd-sub {
  margin-top: 2px;
  font-size: 12.5px;
  color: var(--text-3);
}

.bd-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border: 0;
  border-radius: 50%;
  color: var(--text-2);
  background: var(--surface-2);
  transition: all 0.16s ease;
}

.bd-close:hover {
  color: var(--text);
  background: var(--border);
}

/* 支出 / 收入 分段切换 */
.type-switch {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  padding: 4px;
  margin-bottom: 16px;
  border-radius: 14px;
  background: var(--surface-2);
  border: 1px solid var(--border);
}

.type-switch__thumb {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  width: calc(50% - 4px);
  border-radius: 11px;
  background: #fff;
  box-shadow: 0 4px 12px -4px rgba(20, 23, 46, 0.18);
  transition: transform 0.26s cubic-bezier(0.32, 0.72, 0.25, 1);
}

.type-switch.is-income .type-switch__thumb {
  transform: translateX(100%);
}

.type-switch button {
  position: relative;
  z-index: 1;
  height: 36px;
  border: 0;
  border-radius: 11px;
  background: transparent;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-3);
  transition: color 0.2s ease;
}

.type-switch.is-expense button.active {
  color: var(--expense);
}

.type-switch.is-income button.active {
  color: var(--income);
}

/* 金额输入 */
.amount-box {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px 12px 18px;
  border-radius: 16px;
  background: var(--surface-2);
  border: 1.5px solid var(--border);
  transition: all 0.18s ease;
}

.amount-box:focus-within {
  background: #fff;
  border-color: var(--expense);
  box-shadow: 0 0 0 4px rgba(244, 63, 94, 0.1);
}

.amount-box.is-income:focus-within {
  border-color: var(--income);
  box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.12);
}

.amount-box.has-error {
  border-color: var(--expense);
}

.amount-box__symbol {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-2);
}

.amount-box__input {
  flex: 1;
  width: 100%;
  min-width: 0;
  border: 0;
  outline: none;
  background: transparent;
  font-size: 34px;
  font-weight: 800;
  line-height: 1.2;
  color: var(--text);
}

.amount-box__input::placeholder {
  color: #c6cade;
  font-weight: 700;
}

.amount-box.is-expense .amount-box__input:not(:placeholder-shown) {
  color: var(--expense);
}

.amount-box.is-income .amount-box__input:not(:placeholder-shown) {
  color: var(--income);
}

.amount-box__error {
  position: absolute;
  right: 14px;
  bottom: -19px;
  font-size: 12px;
  font-weight: 600;
  color: var(--expense);
}

.quick-amounts {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 12px 0 16px;
}

.quick-amounts__label {
  font-size: 12px;
  color: var(--text-3);
}

.quick-chip {
  height: 28px;
  padding: 0 11px;
  border: 1px solid var(--border);
  border-radius: 99px;
  background: #fff;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
  transition: all 0.15s ease;
}

.quick-chip:hover {
  color: var(--primary);
  border-color: #c7c9f5;
  background: var(--primary-soft);
}

.bd-label {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-2);
}

.bd-label__hint {
  font-size: 11.5px;
  font-weight: 400;
  color: var(--text-3);
}

/* 分类九宫格 */
.cat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  max-height: 264px;
  margin: 0 -4px 16px;
  padding: 2px 4px;
  overflow-y: auto;
}

.cat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 2px 8px;
  border: 1.5px solid transparent;
  border-radius: 14px;
  background: transparent;
  transition: all 0.16s ease;
}

.cat-item:hover {
  background: var(--surface-2);
}

.cat-item.active {
  background: var(--cat-soft, var(--primary-soft));
  border-color: var(--cat, var(--primary));
}

.cat-item__name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
}

.cat-item.active .cat-item__name {
  color: var(--cat, var(--primary));
  font-weight: 700;
}

.cat-item--manage {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding-top: 10px;
}

.cat-badge-plus {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  border: 1.5px dashed var(--border-strong);
  color: var(--text-3);
  transition: all 0.16s ease;
}

.cat-item--manage:hover .cat-badge-plus {
  color: var(--primary);
  border-color: var(--primary);
  background: var(--primary-soft);
}

/* 日期 + 备注 */
.bd-row {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
}

.bd-field--date {
  width: 156px;
  flex-shrink: 0;
}

.bd-field--grow {
  flex: 1;
  min-width: 0;
}

.bd-foot {
  display: flex;
  align-items: center;
  gap: 10px;
}

.bd-foot__spacer {
  flex: 1;
}

.bd-save {
  min-width: 128px;
  height: 42px;
}

@media (max-width: 640px) {
  .bd {
    padding: 20px 18px 16px;
  }
  .bd-row {
    flex-direction: column;
  }
  .bd-field--date {
    width: 100%;
  }
}
</style>