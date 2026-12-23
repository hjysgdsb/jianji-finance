/**
 * 金额工具：数据库统一存「分」（整数），接口层对前端暴露「元」。
 * 这样可以避免 0.1 + 0.2 !== 0.3 这类浮点误差。
 */

/** 元 -> 分，四舍五入到整数分；非法输入返回 NaN */
export function yuanToCents(yuan) {
  const n = Number(yuan);
  if (!Number.isFinite(n)) return NaN;
  return Math.round((n + Number.EPSILON) * 100);
}

/** 分 -> 元（保留两位小数的数字） */
export function centsToYuan(cents) {
  return Math.round(Number(cents || 0)) / 100;
}

/** 分 -> 两位小数字符串，用于 SQL 聚合结果整形 */
export function formatCents(cents) {
  return (Math.round(Number(cents || 0)) / 100).toFixed(2);
}