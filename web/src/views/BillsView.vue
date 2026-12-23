<template>
  <div class="bills">
    <!-- 筛选区 -->
    <section class="card filters">
      <div class="filters__row">
        <div class="seg" role="tablist" aria-label="收支类型">
          <button
            v-for="t in TYPE_TABS"
            :key="t.value"
            type="button"
            class="seg__btn"
            :class="[{ active: filters.type === t.value }, `seg__btn--${t.cls}`]"
            @click="setType(t.value)"
          >
            {{ t.label }}
          </button>
        </div>

        <el-input
          v-model="keywordInput"
          class="f-keyword"
          placeholder="搜索备注关键词，如：奶茶、地铁"
          clearable
          :prefix-icon="Search"
          maxlength="30"
        />
      </div>

      <div class="filters__row filters__row--second">
        <el-select v-model="filters.categoryId" class="f-select" placeholder="全部分类" clearable>
          <el-option-group v-if="expenseOptions.length" label="支出分类">
            <el-option v-for="c in expenseOptions" :key="c.id" :label="c.name" :value="c.id">
              <span class="opt-dot" :style="{ background: c.color }" />{{ c.name }}
            </el-option>
          </el-option-group>
          <el-option-group v-if="incomeOptions.length" label="收入分类">
            <el-option v-for="c in incomeOptions" :key="c.id" :label="c.name" :value="c.id">
              <span class="opt-dot" :style="{ background: c.color }" />{{ c.name }}
            </el-option>
          </el-option-group>
        </el-select>

        <el-date-picker
          v-model="dateRange"
          class="f-date"
          type="daterange"
          value-format="YYYY-MM-DD"
          format="MM月DD日"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          range-separator="至"
          unlink-panels
        />

        <el-select v-model="sort" class="f-sort" placeholder="排序">
          <el-option label="最新优先" value="date_desc" />
          <el-option label="最早优先" value="date_asc" />
          <el-option label="金额从高到低" value="amount_desc" />
          <el-option label="金额从低到高" value="amount_asc" />
        </el-select>

        <button type="button" class="btn reset-btn" :disabled="!hasFilter" @click="resetFilters">
          <el-icon :size="14"><RefreshLeft /></el-icon>重置
        </button>
      </div>
    </section>

    <!-- 流水列表 -->
    <section class="card list-card">
      <header class="list-head">
        <div class="list-head__sum">
          <div class="sum-item">
            <span>支出合计</span>
            <strong class="num text-expense">¥{{ formatMoney(summary.expense) }}</strong>
          </div>
          <div class="sum-item">
            <span>收入合计</span>
            <strong class="num text-income">¥{{ formatMoney(summary.income) }}</strong>
          </div>
          <div class="sum-item">
            <span>结余</span>
            <strong class="num">¥{{ formatMoney(summary.balance) }}</strong>
          </div>
        </div>
        <div class="list-head__right">
          <span class="count">共 <b class="num">{{ pagination.total }}</b> 笔</span>
          <button type="button" class="btn btn-primary btn-sm only-desktop" @click="ui.openCreate()">
            <el-icon :size="14"><Plus /></el-icon>记一笔
          </button>
        </div>
      </header>

      <div v-if="loading && !list.length" class="loading-row">正在加载流水…</div>

      <template v-else-if="groups.length">
        <div v-for="g in groups" :key="g.date" class="day">
          <div class="day__head">
            <div class="day__date">
              <strong>{{ dayTitle(g.date).main }}</strong>
              <span>{{ dayTitle(g.date).sub }}</span>
            </div>
            <div class="day__sum num">
              <span v-if="g.expense > 0">支 ¥{{ formatMoney(g.expense) }}</span>
              <span v-if="g.income > 0">收 ¥{{ formatMoney(g.income) }}</span>
            </div>
          </div>

          <ul class="day__list">
            <li v-for="b in g.items" :key="b.id" class="bill">
              <CategoryBadge :name="b.categoryName" :color="b.categoryColor" :size="40" />
              <div class="bill__main">
                <div class="bill__name">{{ b.categoryName }}</div>
                <div class="bill__remark">{{ b.remark || '无备注' }}</div>
              </div>
              <div class="bill__amount num" :class="b.type === 1 ? 'text-income' : 'text-expense'">
                {{ signedMoney(b.amount, b.type) }}
              </div>
              <div class="bill__actions">
                <button type="button" class="icon-btn" aria-label="编辑" @click="ui.openEdit(b)">
                  <el-icon :size="16"><EditPen /></el-icon>
                </button>
                <button type="button" class="icon-btn is-danger" aria-label="删除" @click="removeBill(b)">
                  <el-icon :size="16"><Delete /></el-icon>
                </button>
              </div>
            </li>
          </ul>
        </div>

        <footer v-if="pagination.total > pagination.pageSize" class="list-foot">
          <el-pagination
            background
            layout="prev, pager, next"
            :total="pagination.total"
            :page-size="pagination.pageSize"
            :current-page="pagination.page"
            :pager-count="5"
            @current-change="onPageChange"
          />
        </footer>
      </template>

      <!-- 空状态 -->
      <div v-else class="empty">
        <span class="empty__icon">{{ hasFilter ? '🔍' : '🧾' }}</span>
        <div class="empty__title">{{ hasFilter ? '没有找到符合条件的账单' : '还没有一条记账记录' }}</div>
        <div class="empty__desc">
          {{ hasFilter ? '换个关键词或时间范围试试，或者清空筛选条件' : '从第一笔开始，慢慢养成记账的好习惯' }}
        </div>
        <div class="empty-actions">
          <button v-if="hasFilter" type="button" class="btn" @click="resetFilters">清空筛选</button>
          <button type="button" class="btn btn-primary" @click="ui.openCreate(filters.type ? { type: filters.type } : null)">
            <el-icon><Plus /></el-icon>记一笔
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Delete, EditPen, Plus, RefreshLeft, Search } from '@element-plus/icons-vue';
import { deleteBill, getBills } from '@/api/bills';
import { getCategories } from '@/api/categories';
import CategoryBadge from '@/components/CategoryBadge.vue';
import { useUiStore } from '@/stores/ui';
import { formatMoney, friendlyDate, monthDay, signedMoney, weekdayName } from '@/utils/format';

const TYPE_TABS = [
  { label: '全部', value: '', cls: 'all' },
  { label: '支出', value: 2, cls: 'expense' },
  { label: '收入', value: 1, cls: 'income' },
];

const ui = useUiStore();

const categories = ref([]);
const list = ref([]);
const loading = ref(false);

const pagination = reactive({ page: 1, pageSize: 10, total: 0, totalPages: 1 });
const summary = reactive({ income: 0, expense: 0, balance: 0 });

const filters = reactive({ type: '', categoryId: '', startDate: '', endDate: '', keyword: '' });
const keywordInput = ref('');
const dateRange = ref(null);
const sort = ref('date_desc');

// 分类下拉：若已选类型，只展示对应类型的分类
const expenseOptions = computed(() => categories.value.filter((c) => c.type === 2 && (filters.type === '' || filters.type === 2)));
const incomeOptions = computed(() => categories.value.filter((c) => c.type === 1 && (filters.type === '' || filters.type === 1)));

const hasFilter = computed(
  () => Boolean(filters.type || filters.categoryId || filters.startDate || filters.endDate || filters.keyword),
);

// 把当前页的账单按日期分组，并算出每天的小计
const groups = computed(() => {
  const map = new Map();
  for (const b of list.value) {
    if (!map.has(b.recordDate)) {
      map.set(b.recordDate, { date: b.recordDate, income: 0, expense: 0, items: [] });
    }
    const g = map.get(b.recordDate);
    g.items.push(b);
    if (b.type === 1) g.income += b.amount;
    else g.expense += b.amount;
  }
  return [...map.values()];
});

function dayTitle(date) {
  const friendly = friendlyDate(date);
  if (friendly === '今天' || friendly === '昨天' || friendly === '明天') {
    return { main: friendly, sub: `${monthDay(date)} · ${weekdayName(date)}` };
  }
  return { main: monthDay(date), sub: weekdayName(date) };
}

let requestSeq = 0;

async function fetchList() {
  const seq = ++requestSeq;
  loading.value = true;
  try {
    const params = { page: pagination.page, pageSize: pagination.pageSize, sort: sort.value };
    if (filters.type) params.type = filters.type;
    if (filters.categoryId) params.categoryId = filters.categoryId;
    if (filters.startDate) params.startDate = filters.startDate;
    if (filters.endDate) params.endDate = filters.endDate;
    if (filters.keyword) params.keyword = filters.keyword;

    const data = await getBills(params);
    if (seq !== requestSeq) return; // 只采用最后一次请求的结果，避免快速切换筛选时数据错乱

    // 删除最后一页的最后一条后，页码可能越界，自动回退到最后一页
    if (data.pagination.total > 0 && data.pagination.page > data.pagination.totalPages) {
      pagination.page = data.pagination.totalPages;
      fetchList();
      return;
    }

    list.value = data.list;
    Object.assign(pagination, data.pagination);
    Object.assign(summary, data.summary);
  } catch {
    if (seq === requestSeq) {
      list.value = [];
      Object.assign(pagination, { total: 0, totalPages: 1 });
      Object.assign(summary, { income: 0, expense: 0, balance: 0 });
    }
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
}

async function loadCategories() {
  try {
    categories.value = await getCategories();
  } catch {
    categories.value = [];
  }
}

function reloadFromFirstPage() {
  pagination.page = 1;
  fetchList();
}

function setType(type) {
  if (filters.type === type) return;
  filters.type = type;
  // 切换类型后，如果已选分类不属于该类型，自动清除
  if (filters.categoryId) {
    const cat = categories.value.find((c) => c.id === filters.categoryId);
    if (!cat || (type !== '' && cat.type !== type)) filters.categoryId = '';
  }
}

function resetFilters() {
  filters.type = '';
  filters.categoryId = '';
  filters.startDate = '';
  filters.endDate = '';
  filters.keyword = '';
  keywordInput.value = '';
  dateRange.value = null;
  sort.value = 'date_desc';
}

function onPageChange(page) {
  pagination.page = page;
  fetchList();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function removeBill(bill) {
  const sign = bill.type === 1 ? '收入' : '支出';
  try {
    await ElMessageBox.confirm(
      `确定要删除这笔${sign}「${bill.categoryName} ${signedMoney(bill.amount, bill.type)}」吗？删除后无法恢复。`,
      '删除账单',
      {
        confirmButtonText: '删除',
        cancelButtonText: '再想想',
        type: 'warning',
        confirmButtonClass: 'el-button--danger',
      },
    );
  } catch {
    return;
  }
  try {
    await deleteBill(bill.id);
    ElMessage.success('账单已删除');
    ui.notifyChanged();
  } catch {
    /* 错误已由拦截器提示 */
  }
}

// 关键词输入防抖：停止输入 350ms 后再查询
let keywordTimer = null;
watch(keywordInput, (val) => {
  clearTimeout(keywordTimer);
  keywordTimer = setTimeout(() => {
    const next = val.trim();
    if (next === filters.keyword) return;
    filters.keyword = next;
  }, 350);
});

watch(dateRange, (range) => {
  filters.startDate = range?.[0] || '';
  filters.endDate = range?.[1] || '';
});

watch([() => filters.type, () => filters.categoryId, () => filters.startDate, () => filters.endDate, () => filters.keyword, sort], reloadFromFirstPage);
watch(() => ui.dataVersion, fetchList);

onMounted(() => {
  loadCategories();
  fetchList();
});

onBeforeUnmount(() => clearTimeout(keywordTimer));
</script>

<style scoped>
.bills {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* ---------------- 筛选区 ---------------- */
.filters {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.filters__row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.filters__row--second {
  gap: 10px;
}

.seg {
  display: inline-flex;
  flex-shrink: 0;
  padding: 4px;
  gap: 2px;
  border-radius: 12px;
  background: #eef0f7;
}

.seg__btn {
  height: 34px;
  padding: 0 18px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-2);
  transition: all 0.18s ease;
}

.seg__btn:hover {
  color: var(--text);
}

.seg__btn.active {
  background: #fff;
  box-shadow: 0 3px 10px -3px rgba(20, 23, 46, 0.18);
}

.seg__btn--all.active { color: var(--primary); }
.seg__btn--expense.active { color: var(--expense); }
.seg__btn--income.active { color: var(--income); }

.f-keyword {
  flex: 1;
  min-width: 0;
  max-width: 420px;
}

.f-select {
  width: 150px;
  flex-shrink: 0;
}

/* el-date-picker 根节点不继承 scoped 标识，需要用 :deep 才能命中 */
:deep(.f-date) {
  flex: 1 1 240px;
  width: auto;
  min-width: 240px;
  max-width: 300px;
}

.f-sort {
  width: 148px;
  flex-shrink: 0;
}

.opt-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 8px;
  border-radius: 50%;
  vertical-align: 1px;
}

.reset-btn {
  height: 38px;
  padding: 0 14px;
  flex-shrink: 0;
  color: var(--text-2);
  font-weight: 500;
}

/* ---------------- 列表卡片 ---------------- */
.list-card {
  padding: 18px 22px 22px;
}

.list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 16px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--border);
}

.list-head__sum {
  display: flex;
  align-items: center;
  gap: 28px;
  flex-wrap: wrap;
}

.sum-item {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.sum-item span {
  font-size: 12px;
  color: var(--text-3);
}

.sum-item strong {
  font-size: 19px;
  font-weight: 800;
  line-height: 1.3;
}

.list-head__right {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-shrink: 0;
}

.count {
  font-size: 12.5px;
  color: var(--text-3);
}

.count b {
  color: var(--text-2);
}

.btn-sm {
  height: 36px;
  padding: 0 14px;
  font-size: 13px;
  border-radius: 10px;
}

.loading-row {
  padding: 48px 0;
  text-align: center;
  color: var(--text-3);
  font-size: 13px;
}

/* 日期分组 */
.day:not(:first-child) {
  margin-top: 6px;
  border-top: 1px solid var(--border);
}

.day__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 8px 4px;
}

.day__date strong {
  font-size: 14px;
  font-weight: 700;
  color: var(--text);
}

.day__date span {
  margin-left: 8px;
  font-size: 12px;
  color: var(--text-3);
}

.day__sum {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.day__list {
  padding: 2px 0 6px;
}

.bill {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 8px;
  border-radius: 12px;
  transition: background 0.15s ease;
}

.bill:hover {
  background: var(--surface-2);
}

.bill__main {
  flex: 1;
  min-width: 0;
}

.bill__name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  line-height: 1.4;
}

.bill__remark {
  margin-top: 1px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12.5px;
  color: var(--text-3);
}

.bill__amount {
  flex-shrink: 0;
  font-size: 15.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.bill__actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.bill__actions .icon-btn {
  width: 30px;
  height: 30px;
}

.list-foot {
  padding-top: 18px;
  border-top: 1px solid var(--border);
}

.empty-actions {
  display: flex;
  gap: 10px;
  margin-top: 18px;
}

.empty-actions .btn {
  height: 38px;
  padding: 0 16px;
  font-size: 13px;
}

/* ---------------- 响应式 ---------------- */
@media (max-width: 900px) {
  .filters {
    padding: 14px;
  }
  .filters__row {
    flex-wrap: wrap;
    gap: 10px;
  }
  .f-keyword {
    max-width: none;
    flex: 1 1 100%;
    min-width: 0;
  }
  .f-select,
  .f-sort {
    flex: 1;
    width: auto;
    min-width: 0;
  }
  :deep(.f-date) {
    flex: 1 1 100%;
    width: 100%;
    max-width: none;
    min-width: 0;
  }
  .reset-btn {
    flex: 0 0 auto;
  }
  .list-card {
    padding: 14px 14px 18px;
  }
  .list-head {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
    padding-bottom: 12px;
  }
  .list-head__sum {
    gap: 0;
    justify-content: space-between;
  }
  .sum-item strong {
    font-size: 17px;
  }
  .list-head__right {
    justify-content: flex-end;
  }
  .bill {
    gap: 10px;
    padding: 10px 4px;
  }
  .bill__amount {
    font-size: 14.5px;
  }
  .bill__actions .icon-btn {
    width: 28px;
    height: 28px;
  }
}

@media (max-width: 380px) {
  .seg__btn {
    padding: 0 13px;
  }
  .bill__actions {
    flex-direction: column;
    gap: 0;
  }
}
</style>