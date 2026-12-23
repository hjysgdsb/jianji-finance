import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { db } from '../db/index.js';
import { asyncHandler, badRequest } from '../utils/httpError.js';
import { yuanToCents } from '../utils/money.js';
import { presentUser } from '../utils/serializers.js';

/** 修改昵称 */
export const updateProfile = asyncHandler(async (req, res) => {
  const nickname = req.body.nickname.trim();
  db.prepare("UPDATE users SET nickname = ?, updated_at = datetime('now', 'localtime') WHERE id = ?").run(
    nickname,
    req.user.id,
  );
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ code: 0, message: '昵称已更新', data: presentUser(user) });
});

/** 设置每月预算（传 0 表示不设置预算） */
export const updateBudget = asyncHandler(async (req, res) => {
  const cents = yuanToCents(req.body.monthBudget);
  db.prepare("UPDATE users SET month_budget_cents = ?, updated_at = datetime('now', 'localtime') WHERE id = ?").run(
    cents,
    req.user.id,
  );
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  res.json({ code: 0, message: '预算已保存', data: presentUser(user) });
});

/** 修改密码：先校验旧密码，再保存新密码的哈希 */
export const changePassword = asyncHandler(async (req, res) => {
  const { oldPassword, newPassword } = req.body;
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  const ok = await bcrypt.compare(oldPassword, row.password_hash);
  if (!ok) throw badRequest('当前密码不正确');

  const hash = await bcrypt.hash(newPassword, config.bcryptRounds);
  db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now', 'localtime') WHERE id = ?").run(
    hash,
    req.user.id,
  );
  res.json({ code: 0, message: '密码修改成功，请妥善保管', data: null });
});