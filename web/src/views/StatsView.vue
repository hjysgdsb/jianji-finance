<template>
  <div class="stats">
    <!-- 月份选择 -->
    <div class="stats-toolbar">
      <div class="toolbar-left">
        <el-date-picker
          v-model="monthStr"
          class="month-picker"
          type="month"
          value-format="YYYY-MM"
          format="YYYY 年 M 月"
          :clearable="false"
          :disabled-date="disableFuture"
          placeholder="选择月份"
        />
        <button v-if="!isCurrentMonth" type="button" class="btn btn-soft back-btn" @click="monthStr = currentMonth">
          回到本月
        </button>
      </div>
      <span class="toolbar-hint">数据实时统计自你的账本</span>
    </div>

    <div v-if="!overview" class="loading-card card">正在计算统计数据…</div>

    <template v-else>
      <!-- 三个汇总卡片 -->
      <section class="sum-grid">
        <div class="sum-card card">
          <div class="sum-card__top">
            <span class="sum-card__label">收入</span>
            <span class="sum-card__icon is-income"><el-icon :size="17"><Top /></el-icon></span>
          </div>
          <div class="sum-card__value num text-income">+¥{{ formatMoney(overview.income) }}</div>
          <div class="sum-card__sub">{{ year }} 年 {{ overview.month }} 月 · 共 {{ overview.recordCount }} 笔收支</div>
        </div>

        <div class="sum-card card">
          <div class="sum-card__top">
            <span class="sum-card__label">支出</span>
            <span class="sum-card__icon is-expense"><el-icon :size="17"><Bottom /></el-icon></span>
          </div>
          <div class="sum-card__value num text-expense">-¥{{ formatMoney(overview.expense) }}</div>
          <div class="sum-card__sub">
            {{ overview.budget > 0 ? `占月度预算 ¥${formatMoney(overview.budget)} 的 ${overview.budgetUsage}%` : '尚未设置月度预算' }}
          </div>
        </div>

        <div class="sum-card card">
          <div class="sum-card__top">
            <span class="sum-card__label">结余</span>
            <span class="sum-card__icon is-primary"><el-icon :size="17"><Coin /></el-icon></span>
          </div>
          <div class="sum-card__value num" :class="overview.balance < 0 ? 'text-expense' : ''">
            {{ overview.balance < 0 ? '-' : '' }}¥{{ formatMoney(Math.abs(overview.balance)) }}
          </div>
          <div class="sum-card__sub">{{ balanceHint }}</div>
        </div>
      </section>

      <!-- 支出构成 + 每日支出 -->
      <section class="chart-grid">
        <div class="card card-pad">
          <div class="card-head">
            <h3 class="card-title">支出分类占比</h3>
            <span class="card-extra">共 {{ expenseCount }} 笔支出</span>
          </div>

          <div v-if="categoryStats.length" class="donut-wrap">
            <div class="donut-chart">
              <div ref="donutRef" class="donut-canvas" />
              <div class="donut-center">
                <span>总支出</span>
                <strong class="num">¥{{ formatMoney(overview.expense) }}</strong>
              </div>
            </div>

            <ul class="legend">
              <li v-for="c in categoryStats" :key="c.categoryId" class="legend__item">
                <CategoryBadge :name="c.name" :color="c.color" :size="32" />
                <div class="legend__main">
                  <div class="legend__row">
                    <span class="legend__name">{{ c.name }} <i>{{ c.count }} 笔</i></span>
                    <span class="legend__amount num">¥{{ formatMoney(c.amount) }}</span>
                  </div>
                  <div class="legend__bar">
                    <i :style="{ width: `${Math.max(c.percent, 3)}%`, background: c.color }" />
                  </div>
                </div>
                <span class="legend__pct num">{{ c.percent }}%</span>
              </li>
            </ul>
          </div>

          <div v-else class="empty">
            <span class="empty__icon">📊</span>
            <div class="empty__title">{{ overview.month }} 月还没有支出记录</div>
            <div class="empty__desc">记下几笔支出后，这里会显示每个分类花了多少钱</div>
          </div>
        </div>

        <div class="card card-pad">
          <div class="card-head">
            <h3 class="card-title">每日支出</h3>
            <span v-if="peakDay" class="card-extra">最高单日 ¥{{ formatMoney(peakDay.expense) }} · {{ peakDay.day }} 日</span>
          </div>

          <div v-if="hasDailyExpense" class="daily-chart-wrap">
            <div ref="dailyRef" class="daily-canvas" />
          </div>
          <div v-else class="empty">
            <span class="empty__icon">📅</span>
            <div class="empty__title">这个月还没有支出</div>
            <div class="empty__desc">每一天的支出柱状图会出现在这里</div>
          </div>
        </div>
      </section>

      <!-- 年度收支趋势 -->
      <section class="card card-pad trend-card">
        <div class="card-head">
          <h3 class="card-title">{{ year }} 年度收支趋势</h3>
          <span class="card-extra">全年收入 ¥{{ formatMoney(yearIncome) }} · 支出 ¥{{ formatMoney(yearExpense) }}</span>
        </div>

        <div v-if="yearExpense > 0 || yearIncome > 0" class="trend-wrap">
          <div ref="trendRef" class="trend-canvas" />
        </div>
        <div v-else class="empty">
          <span class="empty__icon">📈</span>
          <div class="empty__title">{{ year }} 年还没有任何记账数据</div>
          <div class="empty__desc">开始记账后，这里会对比每个月的收入和支出</div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { Bottom, Coin, Top } from '@element-plus/icons-vue';
import { getCategoryStats, getDailyStats, getOverview, getYearTrend } from '@/api/stats';
import CategoryBadge from '@/components/CategoryBadge.vue';
import { tooltipStyle, useChart } from '@/composables/useChart';
import { useUiStore } from '@/stores/ui';
import { formatMoney, toMonthStr } from '@/utils/format';

const ui = useUiStore();

const currentMonth = toMonthStr();
const monthStr = ref(currentMonth);
const isCurrentMonth = computed(() => monthStr.value === currentMonth);
const year = computed(() => Number(monthStr.value.slice(0, 4)));

const overview = ref(null);
const categoryStats = ref([]);
const daily = ref(null);
const trend = ref(null);

const donutRef = ref(null);
const dailyRef = ref(null);
const trendRef = ref(null);
const { render: renderDonut } = useChart(donutRef);
const { render: renderDaily } = useChart(dailyRef);
const { render: renderTrend } = useChart(trendRef);

function disableFuture(date) {
  // 只允许选择当前月及以前的月份
  const now = new Date();
  return date.getTime() > new Date(now.getFullYear(), now.getMonth() + 1, 0).getTime();
}

const expenseCount = computed(() => categoryStats.value.reduce((s, c) => s + c.count, 0));
const hasDailyExpense = computed(() => Boolean(daily.value?.days?.some((d) => d.expense > 0)));
const peakDay = computed(() => {
  const days = daily.value?.days || [];
  let best = null;
  for (const d of days) {
    if (d.expense > 0 && (!best || d.expense > best.expense)) best = d;
  }
  return best;
});

const yearIncome = computed(() => (trend.value?.months || []).reduce((s, m) => s + m.income, 0));
const yearExpense = computed(() => (trend.value?.months || []).reduce((s, m) => s + m.expense, 0));

const balanceHint = computed(() => {
  const o = overview.value;
  if (!o) return '';
  if (o.income <= 0) return '本月暂时没有收入记录';
  const rate = Math.round((o.balance / o.income) * 1000) / 10;
  return `结余率 ${rate}%${rate >= 30 ? '，存下了不少' : rate >= 0 ? '，收支还算平衡' : '，本月入不敷出'}`;
});

/* ---------------- 图表绘制 ---------------- */

function drawDonut() {
  if (!categoryStats.value.length) return;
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
        padAngle: 1.5,
        itemStyle: { borderColor: '#fff', borderWidth: 2, borderRadius: 6 },
        label: { show: false },
        labelLine: { show: false },
        emphasis: { scale: true, scaleSize: 5 },
        data: categoryStats.value.map((c) => ({
          name: c.name,
          value: c.amount,
          itemStyle: { color: c.color },
        })),
      },
    ],
  });
}

function drawDaily() {
  const days = daily.value?.days || [];
  if (!days.length) return;
  renderDaily({
    grid: { left: 4, right: 8, top: 16, bottom: 2, containLabel: true },
    tooltip: {
      trigger: 'axis',
      ...tooltipStyle,
      axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(99, 102, 241, 0.06)' } },
      formatter: (params) => {
        const d = days[params[0].dataIndex];
        const lines = [`${d.day} 日`];
        if (d.expense > 0) lines.push(`支出 ¥${formatMoney(d.expense)}`);
        if (d.income > 0) lines.push(`收入 ¥${formatMoney(d.income)}`);
        if (d.expense === 0 && d.income === 0) lines.push('当天没有记账');
        return lines.join('<br/>');
      },
    },
    xAxis: {
      type: 'category',
      data: days.map((d) => d.day),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#e9ebf3' } },
      axisLabel: { color: '#99a0b8', fontSize: 11, margin: 10, interval: days.length > 20 ? 4 : 2 },
    },
    yAxis: {
      type: 'value',
      splitNumber: 4,
      axisLabel: {
        color: '#99a0b8',
        fontSize: 11,
        formatter: (v) => (v >= 1000 ? `${v / 1000}k` : v),
      },
      splitLine: { lineStyle: { color: '#eef0f6', type: 'dashed' } },
    },
    series: [
      {
        type: 'bar',
        data: days.map((d) => d.expense),
        barMaxWidth: 12,
        itemStyle: {
          borderRadius: [5, 5, 0, 0],
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: '#fb7185' },
              { offset: 1, color: '#fecdd3' },
            ],
          },
        },
        emphasis: { itemStyle: { color: '#f43f5e' } },
      },
    ],
  });
}

function drawTrend() {
  const months = trend.value?.months || [];
  if (!months.length) return;
  const gradient = (from, to) => ({
    type: 'linear',
    x: 0,
    y: 0,
    x2: 0,
    y2: 1,
    colorStops: [
      { offset: 0, color: from },
      { offset: 1, color: to },
    ],
  });
  renderTrend({
    grid: { left: 4, right: 8, top: 38, bottom: 2, containLabel: true },
    legend: {
      top: 0,
      right: 0,
      icon: 'circle',
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 18,
      textStyle: { color: '#5a6079', fontSize: 12 },
      data: ['收入', '支出'],
    },
    tooltip: {
      trigger: 'axis',
      ...tooltipStyle,
      axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(99, 102, 241, 0.05)' } },
      formatter: (params) => {
        const m = months[params[0].dataIndex];
        return [`${m.month} 月`, ...params.map((p) => `${p.marker} ${p.seriesName} ¥${formatMoney(p.value)}`)].join('<br/>');
      },
    },
    xAxis: {
      type: 'category',
      data: months.map((m) => `${m.month}月`),
      axisTick: { show: false },
      axisLine: { lineStyle: { color: '#e9ebf3' } },
      axisLabel: { color: '#99a0b8', fontSize: 11, margin: 10 },
    },
    yAxis: {
      type: 'value',
      splitNumber: 4,
      axisLabel: {
        color: '#99a0b8',
        fontSize: 11,
        formatter: (v) => (v >= 1000 ? `${v / 1000}k` : v),
      },
      splitLine: { lineStyle: { color: '#eef0f6', type: 'dashed' } },
    },
    series: [
      {
        name: '收入',
        type: 'bar',
        barMaxWidth: 12,
        barGap: '24%',
        data: months.map((m) => m.income),
        itemStyle: { color: gradient('#34d399', '#a7f3d0'), borderRadius: [5, 5, 0, 0] },
      },
      {
        name: '支出',
        type: 'bar',
        barMaxWidth: 12,
        data: months.map((m) => m.expense),
        itemStyle: { color: gradient('#fb7185', '#fecdd3'), borderRadius: [5, 5, 0, 0] },
      },
    ],
  });
}

/* ---------------- 数据加载 ---------------- */

let requestSeq = 0;

async function fetchAll() {
  const seq = ++requestSeq;
  const y = Number(monthStr.value.slice(0, 4));
  const m = Number(monthStr.value.slice(5, 7));

  try {
    const [ov, cats, tr, dl] = await Promise.all([
      getOverview({ year: y, month: m }),
      getCategoryStats({ year: y, month: m, type: 2 }),
      getYearTrend({ year: y }),
      getDailyStats({ year: y, month: m }),
    ]);
    if (seq !== requestSeq) return;

    overview.value = ov;
    categoryStats.value = cats;
    trend.value = tr;
    daily.value = dl;

    await nextTick();
    if (seq !== requestSeq) return;
    drawDonut();
    drawDaily();
    drawTrend();
  } catch {
    /* 拦截器已提示 */
  }
}

watch(monthStr, fetchAll);
watch(() => ui.dataVersion, fetchAll);
onMounted(fetchAll);
</script>

<style scoped>
.stats {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.stats-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.month-picker {
  width: 190px;
}

.month-picker :deep(.el-input__wrapper) {
  background: #fff;
  min-height: 40px;
  font-weight: 600;
}

.back-btn {
  height: 40px;
  padding: 0 14px;
  font-size: 13px;
}

.toolbar-hint {
  font-size: 12.5px;
  color: var(--text-3);
}

.loading-card {
  padding: 60px 20px;
  text-align: center;
  color: var(--text-3);
}

/* 汇总卡片 */
.sum-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

.sum-card {
  padding: 18px 20px 16px;
}

.sum-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.sum-card__label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-3);
}

.sum-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
}

.sum-card__icon.is-income {
  color: var(--income);
  background: var(--income-soft);
}

.sum-card__icon.is-expense {
  color: var(--expense);
  background: var(--expense-soft);
}

.sum-card__icon.is-primary {
  color: var(--primary);
  background: var(--primary-soft);
}

.sum-card__value {
  font-size: 27px;
  font-weight: 800;
  line-height: 1.3;
  color: var(--text);
}

.sum-card__sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
}

/* 图表区域 */
.chart-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
  gap: 16px;
}

.chart-grid > .card {
  display: flex;
  flex-direction: column;
}

.donut-wrap {
  display: flex;
  align-items: center;
  gap: 16px;
}

.donut-chart {
  position: relative;
  width: 200px;
  height: 200px;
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

.legend {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.legend__item {
  display: flex;
  align-items: center;
  gap: 10px;
}

.legend__main {
  flex: 1;
  min-width: 0;
}

.legend__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 5px;
}

.legend__name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
}

.legend__name i {
  margin-left: 3px;
  font-style: normal;
  font-size: 11px;
  font-weight: 400;
  color: var(--text-3);
}

.legend__amount {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--text);
}

.legend__bar {
  height: 5px;
  border-radius: 99px;
  background: var(--surface-2);
  overflow: hidden;
}

.legend__bar i {
  display: block;
  height: 100%;
  border-radius: 99px;
  transition: width 0.5s ease;
}

.legend__pct {
  width: 44px;
  text-align: right;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-3);
}

.daily-chart-wrap {
  flex: 1;
  min-height: 232px;
}

.daily-canvas {
  width: 100%;
  height: 100%;
}

.trend-wrap {
  height: 280px;
}

.trend-canvas {
  width: 100%;
  height: 100%;
}

@media (max-width: 1100px) {
  .chart-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 900px) {
  .sum-grid {
    grid-template-columns: 1fr;
    gap: 10px;
  }
  .sum-card {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    column-gap: 12px;
    padding: 14px 16px;
  }
  .sum-card__top {
    display: contents;
  }
  .sum-card__label {
    grid-column: 1;
    grid-row: 1;
    align-self: end;
  }
  .sum-card__value {
    grid-column: 1;
    grid-row: 2;
    font-size: 23px;
  }
  .sum-card__icon {
    grid-column: 2;
    grid-row: 1 / span 2;
  }
  .sum-card__sub {
    grid-column: 1 / -1;
    grid-row: 3;
    margin-top: 4px;
  }
  .toolbar-hint {
    display: none;
  }
}

@media (max-width: 640px) {
  .donut-wrap {
    flex-direction: column;
    align-items: stretch;
  }
  .donut-chart {
    margin: 0 auto;
  }
  .legend {
    gap: 12px;
  }
  .daily-chart-wrap {
    flex: none;
    min-height: 0;
    height: 210px;
  }
  .trend-wrap {
    height: 240px;
  }
  .trend-card .card-head {
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
  }
}
</style>