import { db } from '../db/index.js';
import { asyncHandler } from '../utils/httpError.js';
import { currentYearMonth, getMonthRange, getYearRange } from '../utils/date.js';
import { centsToYuan } from '../utils/money.js';

/** 月度概览：本月收入、支出、结余、预算使用情况、今日支出、记账笔数 */
export const overview = asyncHandler(async (req, res) => {
  const now = currentYearMonth();
  const year = req.query.year ?? now.year;
  const month = req.query.month ?? now.month;
  const { start, end } = getMonthRange(year, month);

  const agg = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN type = 1 THEN amount_cents ELSE 0 END), 0) AS income_cents,
              COALESCE(SUM(CASE WHEN type = 2 THEN amount_cents ELSE 0 END), 0) AS expense_cents,
              COUNT(*) AS record_count
       FROM bills WHERE user_id = ? AND record_date BETWEEN ? AND ?`,
    )
    .get(req.user.id, start, end);

  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const todayRow = db
    .prepare('SELECT COALESCE(SUM(amount_cents), 0) AS cents FROM bills WHERE user_id = ? AND type = 2 AND record_date = ?')
    .get(req.user.id, todayStr);

  const budgetCents = req.user.month_budget_cents;
  const income = centsToYuan(agg.income_cents);
  const expense = centsToYuan(agg.expense_cents);
  const budget = centsToYuan(budgetCents);

  res.json({
    code: 0,
    message: 'ok',
    data: {
      year,
      month,
      income,
      expense,
      balance: centsToYuan(agg.income_cents - agg.expense_cents),
      recordCount: agg.record_count,
      todayExpense: centsToYuan(todayRow.cents),
      budget,
      budgetRemaining: budgetCents > 0 ? centsToYuan(budgetCents - agg.expense_cents) : null,
      budgetUsage: budgetCents > 0 ? Math.round((agg.expense_cents / budgetCents) * 1000) / 10 : null,
    },
  });
});

/** 分类占比：某月（或某年）收入/支出按分类聚合，用于饼图与排行 */
export const byCategory = asyncHandler(async (req, res) => {
  const now = currentYearMonth();
  const type = req.query.type ?? 2;
  const year = req.query.year ?? now.year;
  const { start, end } = req.query.month ? getMonthRange(year, req.query.month) : getYearRange(year);

  const rows = db
    .prepare(
      `SELECT b.category_id, c.name, c.color,
              SUM(b.amount_cents) AS amount_cents, COUNT(*) AS cnt
       FROM bills b JOIN categories c ON c.id = b.category_id
       WHERE b.user_id = ? AND b.type = ? AND b.record_date BETWEEN ? AND ?
       GROUP BY b.category_id
       ORDER BY amount_cents DESC`,
    )
    .all(req.user.id, type, start, end);

  const totalCents = rows.reduce((sum, r) => sum + r.amount_cents, 0);
  res.json({
    code: 0,
    message: 'ok',
    data: rows.map((r) => ({
      categoryId: r.category_id,
      name: r.name,
      color: r.color,
      amount: centsToYuan(r.amount_cents),
      count: r.cnt,
      percent: totalCents > 0 ? Math.round((r.amount_cents / totalCents) * 1000) / 10 : 0,
    })),
  });
});

/** 年度趋势：某年 12 个月每个月收入、支出（没有数据的月份补 0） */
export const trend = asyncHandler(async (req, res) => {
  const now = currentYearMonth();
  const year = req.query.year ?? now.year;
  const { start, end } = getYearRange(year);

  const rows = db
    .prepare(
      `SELECT substr(record_date, 6, 2) AS m, type, SUM(amount_cents) AS cents
       FROM bills WHERE user_id = ? AND record_date BETWEEN ? AND ?
       GROUP BY m, type`,
    )
    .all(req.user.id, start, end);

  const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, income: 0, expense: 0 }));
  for (const r of rows) {
    const idx = Number(r.m) - 1;
    if (idx >= 0 && idx < 12) {
      months[idx][r.type === 1 ? 'income' : 'expense'] = centsToYuan(r.cents);
    }
  }
  res.json({ code: 0, message: 'ok', data: { year, months } });
});

/** 每日支出：某月每天的收入、支出，用于「本月每日支出」柱状图 */
export const daily = asyncHandler(async (req, res) => {
  const now = currentYearMonth();
  const year = req.query.year ?? now.year;
  const month = req.query.month ?? now.month;
  const { start, end } = getMonthRange(year, month);

  const rows = db
    .prepare(
      `SELECT record_date, type, SUM(amount_cents) AS cents
       FROM bills WHERE user_id = ? AND record_date BETWEEN ? AND ?
       GROUP BY record_date, type`,
    )
    .all(req.user.id, start, end);

  const daysInMonth = Number(end.slice(8, 10));
  const days = Array.from({ length: daysInMonth }, (_, i) => ({
    day: i + 1,
    date: `${year}-${String(month).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`,
    income: 0,
    expense: 0,
  }));
  for (const r of rows) {
    const idx = Number(r.record_date.slice(8, 10)) - 1;
    if (idx >= 0 && idx < daysInMonth) {
      days[idx][r.type === 1 ? 'income' : 'expense'] = centsToYuan(r.cents);
    }
  }
  res.json({ code: 0, message: 'ok', data: { year, month, days } });
});