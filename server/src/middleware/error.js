import { HttpError } from '../utils/httpError.js';

/** 未匹配到任何接口时返回统一的 JSON 404 */
export function notFoundHandler(req, res) {
  res.status(404).json({ code: 404, message: `接口不存在：${req.method} ${req.originalUrl}` });
}

/** 全局错误处理中间件：把各类异常转换成统一的 { code, message } 结构 */
export function errorHandler(err, _req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ code: err.status, message: err.message });
  }
  // express.json 解析失败
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ code: 400, message: '请求体不是合法的 JSON' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ code: 413, message: '请求内容过大' });
  }
  // SQLite 约束错误（兜底，正常应在业务层提前拦截）
  if (err?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({ code: 409, message: '数据已存在，请勿重复提交' });
  }
  if (err?.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    return res.status(409).json({ code: 409, message: '存在关联数据，无法完成该操作' });
  }
  console.error('[server error]', err);
  return res.status(500).json({ code: 500, message: '服务器开小差了，请稍后再试' });
}