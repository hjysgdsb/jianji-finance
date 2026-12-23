<template>
  <div class="dash">
    <!-- 加载态 -->
    <div v-if="!overview" class="loading-card card">
      <span class="loading-dot" />
      正在翻开你的账本…
    </div>

    <template v-else>
      <!-- 顶部渐变概览卡 -->
      <section class="hero">
        <div class="hero__deco" aria-hidden="true">
          <i class="d1" /><i class="d2" /><i class="d3" />
        </div>

        <div class="hero__main">
          <div class="hero__top">
            <span class="hero__label">{{ overview.month }} 月支出</span>
            <span v-if="budgetState" class="hero__pill" :class="budgetState.cls">{{ budgetState.text }}</span>
          </div>

          <div class="hero__amount num">
            <span class="hero__yen">¥</span>{{ formatMoney(overview.expense) }}
          </div>

          <div class="hero__meta">
            <div class="hero__meta-item">
              <span>本月收入</span>
              <strong class="num">¥{{ formatMoney(overview.income) }}</strong>
            </div>
            <i class="hero__divider" />
            <div class="hero__meta-item">
              <span>本月结余</span>
              <strong class="num">¥{{ formatMoney(overview.balance) }}</strong>
            </div>
          </div>

          <div v-if="overview.budget > 0" class="hero__budget">
            <div class="hero__budget-row">
              <span>月度预算 ¥{{ formatMoney(overview.budget) }}</span>
              <span>已用 {{ overview.budgetUsage }}%</span>
            </div>
            <div class="hero__bar">
              <i :class="budgetState.cls" :style="{ width: `${budgetPct}%` }" />
            </div>
            <div class="hero__budget-hint">
              {{
                overview.budgetRemaining >= 0
                  ? `还能花 ¥${formatMoney(overview.budgetRemaining)}`
                  : `已超出预算 ¥${formatMoney(-overview.budgetRemaining)}`
              }}
            </div>
          </div>
          <div v-else class="hero__budget hero__budget--empty">
            <span>还没有设置月度预算，设一个帮你管住手</span>
            <router-link to="/profile" class="hero__link">去设置 →</router-link>
          </div>
        </div>

        <!-- 右侧预算进度环 -->
        <div v-if="overview.budget > 0" class="hero__ring">
          <svg viewBox="0 0 120 120" width="140" height="140">
            <circle cx="60" cy="60" r="50" class="ring-track" />
            <circle
              cx="60"
              cy="60"
              r="50"
              class="ring-value"
              :class="budgetState.cls"
              :stroke-dasharray="RING_C"
              :stroke-dashoffset="RING_C * (1 - budgetPct / 100)"
              transform="rotate(-90 60 60)"
            />
          </svg>
          <div class="hero__ring-text">
            <strong class="num">{{ Math.round(overview.budgetUsage) }}<small>%</small></strong>
            <span>预算已用</span>
          </div>
        </div>
      </section>

      <!-- 三个小指标卡 -->
      <section class="stat-grid">
        <div class="stat-card card">
          <span class="stat-icon is-expense"><el-icon :size="20"><Wallet /></el-icon></span>
          <div class="stat-body">
            <span class="stat-label">今日支出</span>
            <strong class="stat-value num">¥{{ formatMoney(overview.todayExpense) }}</strong>
            <span class="stat-sub">今天也要理性消费呀</span>
          </div>
        </div>
        <div class="stat-card card">
          <span class="stat-icon is-income"><el-icon :size="20"><TrendCharts /></el-icon></span>
          <div class="stat-body">
            <span class="stat-label">本月收入</span>
            <strong class="stat-value num">¥{{ formatMoney(overview.income) }}</strong>
            <span class="stat-sub">本月共 {{ overview.recordCount }} 笔收支记录</span>
          </div>
        </div>
        <div class="stat-card card">
          <span class="stat-icon is-primary"><el-icon :size="20"><Coin /></el-icon></span>
          <div class="stat-body">
            <span class="stat-label">本月结余</span>
            <strong class="stat-value num" :class="overview.balance < 0 ? 'text-expense' : ''">
              {{ overview.balance < 0 ? '-' : '' }}¥{{ formatMoney(Math.abs(overview.balance)) }}
            </strong>
            <span class="stat-sub">{{ overview.balance >= 0 ? '收入大于支出，继续保持' : '支出超过了收入，注意节流' }}</span>
          </div>
        </div>
      </section>

      <!-- 支出构成 + 最近流水 -->
      <section class="dash-grid">
        <div class="card card-pad">
          <div class="card-head">
            <h3 class="card-title">本月支出构成</h3>
            <router-link to="/stats" class="more-link">详细统计 <el-icon :size="12"><ArrowRight /></el-icon></router-link>
          </div>

          <div v-if="categories.length" class="donut-wrap">
            <div class="donut-chart">
              <div ref="donutRef" class="donut-canvas" />
              <div class="donut-center">
                <span>总支出</span>
                <strong class="num">¥{{ formatMoney(categoryTotal) }}</strong>
              </div>
            </div>

            <ul class="rank">
              <li v-for="c in topCategories" :key="c.categoryId" class="rank__item">
                <CategoryBadge :name="c.name" :color="c.color" :size="34" />
                <div class="rank__main">
                  <div class="rank__row">
                    <span class="rank__name">{{ c.name }}</span>
                    <span class="rank__amount num">¥{{ formatMoney(c.amount) }}</span>
                  </div>
                  <div class="rank__bar">
                    <i :style="{ width: `${Math.max(c.percent, 3)}%`, background: c.color }" />
                  </div>
                </div>
                <span class="rank__pct num">{{ c.percent }}%</span>
              </li>
            </ul>
          </div>

          <div v-else class="empty">
            <span class="empty__icon">🧾</span>
            <div class="empty__title">本月还没有支出记录</div>
            <div class="empty__desc">记下第一笔，这里就会显示你的消费构成</div>
            <button type="button" class="btn btn-primary empty-btn" @click="ui.openCreate({ type: 2 })">
              <el-icon><Plus /></el-icon>记一笔
            </button>
          </div>
        </div>

        <div class="card card-pad">
          <div class="card-head">
            <h3 class="card-title">最近流水</h3>
            <router-link to="/bills" class="more-link">全部流水 <el-icon :size="12"><ArrowRight /></el-icon></router-link>
          </div>

          <ul v-if="recent.length" class="recent">
            <li v-for="b in recent" :key="b.id" class="recent__item" @click="ui.openEdit(b)">
              <CategoryBadge :name="b.categoryName" :color="b.categoryColor" :size="38" />
              <div class="recent__main">
                <div class="recent__name">{{ b.categoryName }}</div>
                <div class="recent__sub">{{ b.remark || '无备注' }} · {{ friendlyDate(b.recordDate) }}</div>
              </div>
              <span class="recent__amount num" :class="b.type === 1 ? 'text-income' : 'text-expense'">
                {{ signedMoney(b.amount, b.type) }}
              </span>
            </li>
          </ul>

          <div v-else class="empty">
            <span class="empty__icon">✏️</span>
            <div class="empty__title">账本还是空的</div>
            <div class="empty__desc">从今天的第一笔开始，慢慢养成记账习惯</div>
            <button type="button" class="btn btn-primary empty-btn" @click="ui.openCreate()">
              <el-icon><Plus /></el-icon>记一笔
            </button>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { ArrowRight, Coin, Plus, TrendCharts, Wallet } from '@element-plus/icons-vue';
import { getBills } from '@/api/bills';
import { getCategoryStats, getOverview } from '@/api/stats';
import CategoryBadge from '@/components/CategoryBadge.vue';
import { useChart, tooltipStyle } from '@/composables/useChart';
import { useUiStore } from '@/stores/ui';
import { formatMoney, friendlyDate, signedMoney } from '@/utils/format';

const ui = useUiStore();

const overview = ref(null);
const categories = ref([]);
const recent = ref([]);

const donutRef = ref(null);
const { render: renderDonut } = useChart(donutRef);

const RING_C = 2 * Math.PI * 50; // 进度环周长

const budgetPct = computed(() => {
  if (!overview.value?.budget) return 0;
  return Math.min(100, Math.max(0, overview.value.budgetUsage || 0));
});

const budgetState = computed(() => {
  const o = overview.value;
  if (!o || !o.budget) return null;
  if (o.budgetUsage > 100) return { text: '已超预算', cls: 'over' };
  if (o.budgetUsage >= 80) return { text: '注意节奏', cls: 'warn' };
  return { text: '预算内', cls: 'ok' };
});

const categoryTotal = computed(() => categories.value.reduce((sum, c) => sum + Number(c.amount || 0), 0));
const topCategories = computed(() => categories.value.slice(0, 5));

function drawDonut() {
  if (!categories.value.length) return;
  renderDonut({
    tooltip: {
      trigger: 'item',
      ...tooltipStyle,
      formatter: (p) => `${p.marker} ${p.name}<br/>¥${formatMoney(p.value)} · ${p.percent}%`,
    },
    series: [
      {
        type: 'pie',
        radius: ['64%', '88%'],
        center: ['50%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: { borderColor: '#fff', borderWidth: 3, borderRadius: 6 },
        label: { show: false },
        labelLine: { show: false },
        emphasis: { scale: true, scaleSize: 5 },
        data: categories.value.map((c) => ({
          name: c.name,
          value: c.amount,
          itemStyle: { color: c.color },
        })),
      },
    ],
  });
}

async function fetchAll() {
  const now = new Date();
  try {
    const [ov, cats, bills] = await Promise.all([
      getOverview(),
      getCategoryStats({ year: now.getFullYear(), month: now.getMonth() + 1, type: 2 }),
      getBills({ page: 1, pageSize: 6 }),
    ]);
    overview.value = ov;
    categories.value = cats;
    recent.value = bills.list;
    await nextTick();
    drawDonut();
  } catch {
    // 拦截器已提示错误，页面保持加载态由用户手动刷新
  }
}

onMounted(fetchAll);
watch(() => ui.dataVersion, fetchAll);
</script>

<style scoped>
.dash {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.loading-card {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 60px 20px;
  color: var(--text-3);
  font-size: 14px;
}

.loading-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--primary);
  animation: pulse 1s ease-in-out infinite alternate;
}

@keyframes pulse {
  from { opacity: 0.3; transform: scale(0.8); }
  to { opacity: 1; transform: scale(1.1); }
}

/* ---------------- 顶部概览卡 ---------------- */
.hero {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  padding: 30px 36px 28px;
  border-radius: var(--radius-xl);
  color: #fff;
  background: linear-gradient(135deg, #1e1b4b 0%, #312e81 38%, #4f46e5 78%, #7c3aed 100%);
  box-shadow: 0 24px 48px -24px rgba(49, 46, 129, 0.75);
  overflow: hidden;
}

.hero__deco i {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}

.hero__deco .d1 {
  top: -110px;
  right: -60px;
  width: 300px;
  height: 300px;
  background: radial-gradient(circle, rgba(167, 139, 250, 0.5) 0%, rgba(167, 139, 250, 0) 68%);
}

.hero__deco .d2 {
  bottom: -150px;
  left: 28%;
  width: 320px;
  height: 320px;
  background: radial-gradient(circle, rgba(56, 189, 248, 0.26) 0%, rgba(56, 189, 248, 0) 68%);
}

.hero__deco .d3 {
  top: 18px;
  left: -70px;
  width: 200px;
  height: 200px;
  background: radial-gradient(circle, rgba(244, 114, 182, 0.2) 0%, rgba(244, 114, 182, 0) 66%);
}

.hero__main {
  position: relative;
  flex: 1;
  min-width: 0;
}

.hero__top {
  display: flex;
  align-items: center;
  gap: 10px;
}

.hero__label {
  font-size: 14px;
  font-weight: 600;
  color: rgba(255, 255, 255, 0.74);
  letter-spacing: 0.03em;
}

.hero__pill {
  padding: 2px 10px;
  border-radius: 99px;
  font-size: 11.5px;
  font-weight: 700;
}

.hero__pill.ok {
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.22);
}

.hero__pill.warn {
  color: #fcd34d;
  background: rgba(245, 158, 11, 0.24);
}

.hero__pill.over {
  color: #fda4af;
  background: rgba(244, 63, 94, 0.26);
}

.hero__amount {
  display: flex;
  align-items: baseline;
  gap: 4px;
  margin: 6px 0 14px;
  font-size: 48px;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.01em;
}

.hero__yen {
  font-size: 26px;
  font-weight: 700;
  opacity: 0.86;
}

.hero__meta {
  display: flex;
  align-items: center;
  gap: 18px;
}

.hero__meta-item {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.hero__meta-item span {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.62);
}

.hero__meta-item strong {
  font-size: 17px;
  font-weight: 700;
}

.hero__divider {
  width: 1px;
  height: 28px;
  background: rgba(255, 255, 255, 0.18);
}

.hero__budget {
  max-width: 420px;
  margin-top: 18px;
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.09);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.hero__budget-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.82);
  margin-bottom: 7px;
}

.hero__bar {
  height: 7px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.18);
  overflow: hidden;
}

.hero__bar i {
  display: block;
  height: 100%;
  border-radius: 99px;
  transition: width 0.6s ease;
}

.hero__bar i.ok {
  background: linear-gradient(90deg, #34d399, #6ee7b7);
}

.hero__bar i.warn {
  background: linear-gradient(90deg, #fbbf24, #fde68a);
}

.hero__bar i.over {
  background: linear-gradient(90deg, #fb7185, #fda4af);
}

.hero__budget-hint {
  margin-top: 7px;
  font-size: 11.5px;
  color: rgba(255, 255, 255, 0.66);
}

.hero__budget--empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.76);
}

.hero__link {
  flex-shrink: 0;
  font-weight: 700;
  color: #c7d2fe;
}

/* 进度环 */
.hero__ring {
  position: relative;
  flex-shrink: 0;
  width: 140px;
  height: 140px;
}

.hero__ring svg {
  display: block;
}

.ring-track {
  fill: none;
  stroke: rgba(255, 255, 255, 0.16);
  stroke-width: 10;
}

.ring-value {
  fill: none;
  stroke-width: 10;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.7s ease;
}

.ring-value.ok { stroke: #6ee7b7; }
.ring-value.warn { stroke: #fcd34d; }
.ring-value.over { stroke: #fda4af; }

.hero__ring-text {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
}

.hero__ring-text strong {
  font-size: 28px;
  font-weight: 800;
  line-height: 1;
}

.hero__ring-text small {
  font-size: 14px;
  font-weight: 700;
  margin-left: 1px;
}

.hero__ring-text span {
  font-size: 11.5px;
  color: rgba(255, 255, 255, 0.66);
}

/* ---------------- 小指标卡 ---------------- */
.stat-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.stat-card {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 18px 20px;
}

.stat-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  border-radius: 13px;
}

.stat-icon.is-expense {
  color: var(--expense);
  background: var(--expense-soft);
}

.stat-icon.is-income {
  color: var(--income);
  background: var(--income-soft);
}

.stat-icon.is-primary {
  color: var(--primary);
  background: var(--primary-soft);
}

.stat-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.stat-label {
  font-size: 12.5px;
  color: var(--text-3);
  font-weight: 600;
}

.stat-value {
  margin: 2px 0 2px;
  font-size: 22px;
  font-weight: 800;
  color: var(--text);
  line-height: 1.3;
}

.stat-sub {
  font-size: 11.5px;
  color: var(--text-3);
}

/* ---------------- 下方两栏 ---------------- */
.dash-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.06fr) minmax(0, 0.94fr);
  gap: 18px;
}

.more-link {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-3);
  transition: color 0.16s ease;
}

.more-link:hover {
  color: var(--primary);
}

/* 环形图 */
.donut-wrap {
  display: flex;
  align-items: center;
  gap: 16px;
}

.donut-chart {
  position: relative;
  width: 196px;
  height: 196px;
  flex-shrink: 0;
}

.donut-canvas {
  position: absolute;
  inset: 0;
}

.donut-center {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  pointer-events: none;
}

.donut-center span {
  font-size: 11.5px;
  color: var(--text-3);
}

.donut-center strong {
  font-size: 17px;
  font-weight: 800;
  color: var(--text);
}

.rank {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.rank__item {
  display: flex;
  align-items: center;
  gap: 10px;
}

.rank__main {
  flex: 1;
  min-width: 0;
}

.rank__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 5px;
}

.rank__name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
}

.rank__amount {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--text);
}

.rank__bar {
  height: 5px;
  border-radius: 99px;
  background: var(--surface-2);
  overflow: hidden;
}

.rank__bar i {
  display: block;
  height: 100%;
  border-radius: 99px;
  transition: width 0.5s ease;
}

.rank__pct {
  width: 46px;
  text-align: right;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-3);
}

/* 最近流水 */
.recent {
  display: flex;
  flex-direction: column;
  margin: -4px -8px;
}

.recent__item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 8px;
  border-radius: 14px;
  cursor: pointer;
  transition: background 0.15s ease;
}

.recent__item:hover {
  background: var(--surface-2);
}

.recent__item + .recent__item {
  margin-top: 2px;
}

.recent__main {
  flex: 1;
  min-width: 0;
}

.recent__name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
}

.recent__sub {
  margin-top: 1px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--text-3);
}

.recent__amount {
  flex-shrink: 0;
  font-size: 14.5px;
  font-weight: 700;
}

.empty-btn {
  margin-top: 16px;
  height: 36px;
  padding: 0 16px;
  font-size: 13px;
}

/* ---------------- 响应式 ---------------- */
@media (max-width: 1100px) {
  .dash-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 900px) {
  .hero {
    padding: 22px 20px 20px;
    flex-wrap: wrap;
    gap: 16px;
  }
  .hero__amount {
    font-size: 40px;
  }
  .stat-grid {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .stat-card {
    padding: 14px 16px;
    align-items: center;
  }
}

@media (max-width: 560px) {
  .hero__ring {
    width: 104px;
    height: 104px;
  }
  .hero__ring svg {
    width: 104px;
    height: 104px;
  }
  .hero__ring-text strong {
    font-size: 20px;
  }
  .hero__ring-text small {
    font-size: 11px;
  }
  .hero__ring-text span {
    font-size: 10px;
  }
  .hero__amount {
    font-size: 36px;
  }
  .hero__yen {
    font-size: 20px;
  }
  .hero__meta {
    gap: 14px;
  }
  .hero__meta-item strong {
    font-size: 15px;
  }
  .hero__budget {
    max-width: none;
  }
  .donut-wrap {
    flex-direction: column;
    align-items: stretch;
  }
  .donut-chart {
    margin: 0 auto;
  }
  .rank {
    margin-top: 4px;
  }
}
</style>