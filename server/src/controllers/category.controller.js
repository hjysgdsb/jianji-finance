import { db } from '../db/index.js';
import { asyncHandler, conflict, notFound } from '../utils/httpError.js';
import { presentCategory } from '../utils/serializers.js';

/** 查询当前用户自己的分类（附带每个分类已被多少笔账单使用） */
export const listCategories = asyncHandler(async (req, res) => {
  const type = req.query.type;
  const params = [req.user.id];
  let sql = `
    SELECT c.*, (SELECT COUNT(*) FROM bills b WHERE b.category_id = c.id) AS bill_count
    FROM categories c
    WHERE c.user_id = ?`;
  if (type) {
    sql += ' AND c.type = ?';
    params.push(type);
  }
  sql += ' ORDER BY c.type ASC, c.id ASC';
  const rows = db.prepare(sql).all(...params);
  res.json({ code: 0, message: 'ok', data: rows.map(presentCategory) });
});

/** 新增自定义分类 */
export const createCategory = asyncHandler(async (req, res) => {
  const { name, type, color } = req.body;
  const dup = db
    .prepare('SELECT id FROM categories WHERE user_id = ? AND type = ? AND name = ?')
    .get(req.user.id, type, name);
  if (dup) throw conflict('同类型下已存在同名分类');

  const info = db
    .prepare('INSERT INTO categories (user_id, name, type, color) VALUES (?, ?, ?, ?)')
    .run(req.user.id, name, type, color);
  const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(info.lastInsertRowid));
  res.status(201).json({ code: 0, message: '分类已添加', data: presentCategory({ ...row, bill_count: 0 }) });
});

/** 修改分类名称 / 颜色（类型不允许修改，避免与历史账单冲突） */
export const updateCategory = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM categories WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!row) throw notFound('分类不存在');

  const { name, color } = req.body;
  const dup = db
    .prepare('SELECT id FROM categories WHERE user_id = ? AND type = ? AND name = ? AND id != ?')
    .get(req.user.id, row.type, name, id);
  if (dup) throw conflict('同类型下已存在同名分类');

  db.prepare('UPDATE categories SET name = ?, color = ? WHERE id = ? AND user_id = ?').run(
    name,
    color,
    id,
    req.user.id,
  );
  const updated = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  res.json({ code: 0, message: '分类已更新', data: presentCategory(updated) });
});

/** 删除分类：如果分类下还有账单，禁止删除，提示用户先处理账单 */
export const removeCategory = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM categories WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!row) throw notFound('分类不存在');

  const { cnt } = db.prepare('SELECT COUNT(*) AS cnt FROM bills WHERE category_id = ?').get(id);
  if (cnt > 0) throw conflict(`该分类下还有 ${cnt} 笔账单，请先修改或删除这些账单`);

  db.prepare('DELETE FROM categories WHERE id = ? AND user_id = ?').run(id, req.user.id);
  res.json({ code: 0, message: '分类已删除', data: null });
});