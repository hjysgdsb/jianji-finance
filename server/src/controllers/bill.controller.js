import { db } from '../db/index.js';
import { asyncHandler, notFound } from '../utils/httpError.js';
import { centsToYuan, yuanToCents } from '../utils/money.js';
import { presentBill } from '../utils/serializers.js';

/** 转义 LIKE 通配符，避免用户输入的 % _ 被当成通配符 */
const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');

const SORT_MAP = {
  date_desc: 'b.record_date DESC, b.id DESC',
  date_asc: 'b.record_date ASC, b.id ASC',
  amount_desc: 'b.amount_cents DESC, b.id DESC',
  amount_asc: 'b.amount_cents ASC, b.id ASC',
};

/**
 * 账单列表（核心查询）：
 *   支持 类型 / 分类 / 日期范围 / 关键词 筛选 + 排序 + 分页，
 *   同时返回本次筛选条件下的收入、支出合计。所有条件都以 user_id = 当前用户 为前提。
 */
export const listBills = asyncHandler(async (req, res) => {
  const { page, pageSize, type, categoryId, startDate, endDate, keyword, sort } = req.query;

  const where = ['b.user_id = ?'];
  const params = [req.user.id];
  if (type) {
    where.push('b.type = ?');
    params.push(type);
  }
  if (categoryId) {
    where.push('b.category_id = ?');
    params.push(categoryId);
  }
  if (startDate) {
    where.push('b.record_date >= ?');
    params.push(startDate);
  }
  if (endDate) {
    where.push('b.record_date <= ?');
    params.push(endDate);
  }
  if (keyword) {
    where.push("b.remark LIKE ? ESCAPE '\\'");
    params.push(`%${escapeLike(keyword)}%`);
  }
  const whereSql = where.join(' AND ');
  const orderBy = SORT_MAP[sort] || SORT_MAP.date_desc;

  const agg = db
    .prepare(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(CASE WHEN b.type = 1 THEN b.amount_cents ELSE 0 END), 0) AS income_cents,
              COALESCE(SUM(CASE WHEN b.type = 2 THEN b.amount_cents ELSE 0 END), 0) AS expense_cents
       FROM bills b WHERE ${whereSql}`,
    )
    .get(...params);

  const offset = (page - 1) * pageSize;
  const rows = db
    .prepare(
      `SELECT b.*, c.name AS category_name, c.color AS category_color
       FROM bills b JOIN categories c ON c.id = b.category_id
       WHERE ${whereSql}
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
    )
    .all(...params, pageSize, offset);

  const income = centsToYuan(agg.income_cents);
  const expense = centsToYuan(agg.expense_cents);
  res.json({
    code: 0,
    message: 'ok',
    data: {
      list: rows.map(presentBill),
      pagination: {
        page,
        pageSize,
        total: agg.total,
        totalPages: Math.max(1, Math.ceil(agg.total / pageSize)),
      },
      summary: { income, expense, balance: centsToYuan(agg.income_cents - agg.expense_cents) },
    },
  });
});

/** 账单详情（只能查看自己的） */
export const getBill = asyncHandler(async (req, res) => {
  const row = db
    .prepare(
      `SELECT b.*, c.name AS category_name, c.color AS category_color
       FROM bills b JOIN categories c ON c.id = b.category_id
       WHERE b.id = ? AND b.user_id = ?`,
    )
    .get(Number(req.params.id), req.user.id);
  if (!row) throw notFound('账单不存在');
  res.json({ code: 0, message: 'ok', data: presentBill(row) });
});

/** 取出当前用户拥有的分类，并据此确定账单的收入/支出类型（不信任前端传来的 type） */
function getOwnedCategory(userId, categoryId) {
  return db.prepare('SELECT * FROM categories WHERE id = ? AND user_id = ?').get(categoryId, userId);
}

/** 新增一笔收支 */
export const createBill = asyncHandler(async (req, res) => {
  const { categoryId, amount, recordDate, remark } = req.body;
  const category = getOwnedCategory(req.user.id, categoryId);
  if (!category) throw notFound('所选分类不存在');

  const info = db
    .prepare(
      'INSERT INTO bills (user_id, category_id, type, amount_cents, record_date, remark) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(req.user.id, category.id, category.type, yuanToCents(amount), recordDate, remark || '');

  const row = db
    .prepare(
      `SELECT b.*, c.name AS category_name, c.color AS category_color
       FROM bills b JOIN categories c ON c.id = b.category_id WHERE b.id = ?`,
    )
    .get(Number(info.lastInsertRowid));
  res.status(201).json({ code: 0, message: '已记下这一笔', data: presentBill(row) });
});

/** 修改一笔收支 */
export const updateBill = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const bill = db.prepare('SELECT * FROM bills WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!bill) throw notFound('账单不存在');

  const { categoryId, amount, recordDate, remark } = req.body;
  const category = getOwnedCategory(req.user.id, categoryId);
  if (!category) throw notFound('所选分类不存在');

  db.prepare(
    `UPDATE bills SET category_id = ?, type = ?, amount_cents = ?, record_date = ?, remark = ?,
                      updated_at = datetime('now', 'localtime')
     WHERE id = ? AND user_id = ?`,
  ).run(category.id, category.type, yuanToCents(amount), recordDate, remark || '', id, req.user.id);

  const row = db
    .prepare(
      `SELECT b.*, c.name AS category_name, c.color AS category_color
       FROM bills b JOIN categories c ON c.id = b.category_id WHERE b.id = ?`,
    )
    .get(id);
  res.json({ code: 0, message: '账单已更新', data: presentBill(row) });
});

/** 删除一笔收支 */
export const removeBill = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const info = db.prepare('DELETE FROM bills WHERE id = ? AND user_id = ?').run(id, req.user.id);
  if (info.changes === 0) throw notFound('账单不存在');
  res.json({ code: 0, message: '账单已删除', data: null });
});