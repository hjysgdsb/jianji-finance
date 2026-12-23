import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db/index.js';
import { unauthorized } from '../utils/httpError.js';

/** 签发 JWT：载荷只放用户 id 与用户名，不放敏感信息 */
export function signToken(user) {
  return jwt.sign({ sub: String(user.id), username: user.username }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

/**
 * 登录校验中间件：
 *   1. 从 Authorization: Bearer <token> 中取出 token 并验签
 *   2. 回查数据库确认用户仍然存在
 *   3. 把用户挂到 req.user，后续所有业务接口都只使用 req.user.id 过滤数据
 */
export function authRequired(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return next(unauthorized('请先登录'));

  try {
    const payload = jwt.verify(token, config.jwtSecret);
    const user = db
      .prepare('SELECT id, username, nickname, month_budget_cents, created_at FROM users WHERE id = ?')
      .get(Number(payload.sub));
    if (!user) return next(unauthorized('登录状态已失效，请重新登录'));
    req.user = user;
    return next();
  } catch {
    return next(unauthorized('登录已过期，请重新登录'));
  }
}