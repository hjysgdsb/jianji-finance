/** 业务异常：携带 HTTP 状态码与给用户看的提示信息 */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export const badRequest = (msg = '请求参数有误') => new HttpError(400, msg);
export const unauthorized = (msg = '请先登录') => new HttpError(401, msg);
export const forbidden = (msg = '无权访问该资源') => new HttpError(403, msg);
export const notFound = (msg = '资源不存在') => new HttpError(404, msg);
export const conflict = (msg = '数据冲突') => new HttpError(409, msg);

/** 包装异步路由处理函数，统一把异常交给错误中间件 */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};