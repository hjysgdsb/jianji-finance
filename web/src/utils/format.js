/** 通用格式化工具 */

export const pad = (n) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' -> 本地时区的 Date 对象（避免 new Date('YYYY-MM-DD') 被当成 UTC） */
export function parseDate(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** 本地日期 -> 'YYYY-MM-DD' */
export function toDateStr(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 今天（本地日期）'YYYY-MM-DD'，toDateStr 的语义化别名 */
export const todayStr = () => toDateStr();

/** 本地日期 -> 'YYYY-MM' */
export function toMonthStr(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

/** 金额格式化：1280 -> '1,280.00' */
export function formatMoney(value) {
  const num = Number(value) || 0;
  return num.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 带正负号的金额：收入 +¥xx，支出 -¥xx */
export function signedMoney(value, type) {
  return `${type === 1 ? '+' : '-'}¥${formatMoney(Math.abs(Number(value) || 0))}`;
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** 星期：'2026-12-22' -> '周二' */
export function weekdayName(dateStr) {
  return WEEKDAYS[parseDate(dateStr).getDay()];
}

/** 相对日期：今天 / 昨天 / 明天，其余返回 'M月D日' */
export function friendlyDate(dateStr) {
  const today = toDateStr();
  if (dateStr === today) return '今天';
  const d = parseDate(today);
  d.setDate(d.getDate() - 1);
  if (dateStr === toDateStr(d)) return '昨天';
  d.setDate(d.getDate() + 2);
  if (dateStr === toDateStr(d)) return '明天';
  const [, m, day] = dateStr.split('-').map(Number);
  return `${m}月${day}日`;
}

/** '2026-12-22' -> '12月22日' */
export function monthDay(dateStr) {
  const [, m, d] = String(dateStr).split('-').map(Number);
  return `${m}月${d}日`;
}

/** 'YYYY-MM-DD HH:mm:ss' -> 'YYYY-MM-DD' */
export function dateOnly(datetime) {
  return String(datetime || '').slice(0, 10);
}

/** 根据小时返回问候语 */
export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 6) return '夜深了';
  if (h < 9) return '早上好';
  if (h < 12) return '上午好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
}

/** 颜色 hex -> rgba，用于分类图标的浅色底 */
export function hexToRgba(hex, alpha = 0.14) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return `rgba(99, 102, 241, ${alpha})`;
  const int = parseInt(m[1], 16);
  return `rgba(${(int >> 16) & 255}, ${(int >> 8) & 255}, ${int & 255}, ${alpha})`;
}