import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { db } from '../db/index.js';
import { createDefaultCategories } from '../db/defaults.js';
import { signToken } from '../middleware/auth.js';
import { asyncHandler, conflict, unauthorized } from '../utils/httpError.js';
import { presentUser } from '../utils/serializers.js';

/** 注册 + 初始化默认分类，放在同一个事务里：要么全部成功，要么全部回滚 */
const registerTx = db.transaction((username, passwordHash, nickname) => {
  const info = db
    .prepare('INSERT INTO users (username, password_hash, nickname) VALUES (?, ?, ?)')
    .run(username, passwordHash, nickname);
  const userId = Number(info.lastInsertRowid);
  createDefaultCategories(userId);
  return db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
});

export const register = asyncHandler(async (req, res) => {
  const { username, password, nickname } = req.body;

  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (exists) throw conflict('用户名已被注册，换一个试试');

  // 密码只保存 bcrypt 哈希，永远不存明文
  const passwordHash = await bcrypt.hash(password, config.bcryptRounds);
  const user = registerTx(username, passwordHash, nickname?.trim() || username);

  res.status(201).json({
    code: 0,
    message: '注册成功',
    data: { token: signToken(user), user: presentUser(user) },
  });
});

export const login = asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  // 用户不存在与密码错误返回同一句提示，避免被用来探测账号是否注册
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw unauthorized('用户名或密码错误');
  }
  res.json({
    code: 0,
    message: '登录成功',
    data: { token: signToken(user), user: presentUser(user) },
  });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ code: 0, message: 'ok', data: presentUser(req.user) });
});