const pad = (n) => String(n).padStart(2, '0');

/** 当前本地日期 YYYY-MM-DD */
export function todayStr(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** 校验 YYYY-MM-DD 是否为真实存在的日期（排除 2026-02-31 这类） */
export function isValidDateStr(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** 某年某月的起止日期（含首尾），month 为 1-12 */
export function getMonthRange(year, month) {
  const start = `${year}-${pad(month)}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const end = `${year}-${pad(month)}-${pad(lastDay)}`;
  return { start, end };
}

/** 某年的起止日期 */
export function getYearRange(year) {
  return { start: `${year}-01-01`, end: `${year}-12-31` };
}

/** 当前年月（本地时间） */
export function currentYearMonth(now = new Date()) {
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}