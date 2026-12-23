import { db } from './index.js';

/** 默认收支分类（注册时为新用户自动初始化） */
export const DEFAULT_CATEGORIES = [
  // 支出
  { name: '餐饮', type: 2, color: '#f97316' },
  { name: '交通', type: 2, color: '#3b82f6' },
  { name: '购物', type: 2, color: '#ec4899' },
  { name: '娱乐', type: 2, color: '#8b5cf6' },
  { name: '学习', type: 2, color: '#14b8a6' },
  { name: '居住', type: 2, color: '#eab308' },
  { name: '医疗', type: 2, color: '#ef4444' },
  { name: '其他', type: 2, color: '#94a3b8' },
  // 收入
  { name: '生活费', type: 1, color: '#10b981' },
  { name: '兼职', type: 1, color: '#0ea5e9' },
  { name: '奖学金', type: 1, color: '#f59e0b' },
  { name: '红包', type: 1, color: '#fb7185' },
  { name: '其他', type: 1, color: '#94a3b8' },
];

/** 分类可选颜色（前端色板与后端校验共用） */
export const CATEGORY_COLORS = [
  '#f97316', '#ef4444', '#ec4899', '#8b5cf6', '#6366f1',
  '#3b82f6', '#0ea5e9', '#14b8a6', '#10b981', '#eab308', '#94a3b8',
];

/** 为新用户初始化默认分类 */
export function createDefaultCategories(userId) {
  const stmt = db.prepare('INSERT INTO categories (user_id, name, type, color) VALUES (?, ?, ?, ?)');
  for (const c of DEFAULT_CATEGORIES) {
    stmt.run(userId, c.name, c.type, c.color);
  }
}