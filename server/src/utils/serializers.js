import { centsToYuan } from './money.js';

/** 把数据库行（snake_case）转换成接口返回结构（camelCase），并隐藏密码等敏感字段 */

export function presentUser(u) {
  return {
    id: u.id,
    username: u.username,
    nickname: u.nickname,
    monthBudget: centsToYuan(u.month_budget_cents),
    createdAt: u.created_at,
  };
}

export function presentCategory(c) {
  const out = {
    id: c.id,
    name: c.name,
    type: c.type,
    color: c.color,
    createdAt: c.created_at,
  };
  if (c.bill_count !== undefined) out.billCount = c.bill_count;
  return out;
}

export function presentBill(b) {
  return {
    id: b.id,
    categoryId: b.category_id,
    categoryName: b.category_name,
    categoryColor: b.category_color,
    type: b.type,
    amount: centsToYuan(b.amount_cents),
    recordDate: b.record_date,
    remark: b.remark,
    createdAt: b.created_at,
    updatedAt: b.updated_at,
  };
}