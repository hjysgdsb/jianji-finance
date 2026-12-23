import { badRequest } from '../utils/httpError.js';

/**
 * 基于 zod 的请求校验中间件
 * 用法：router.post('/login', validate({ body: loginSchema }), controller)
 * 校验通过后用解析后的数据覆盖 req.body / req.query / req.params
 */
export function validate(schemas) {
  return (req, _res, next) => {
    try {
      for (const key of ['params', 'query', 'body']) {
        if (schemas[key]) {
          req[key] = schemas[key].parse(req[key] ?? {});
        }
      }
      next();
    } catch (err) {
      if (err?.issues?.length) {
        return next(badRequest(err.issues[0].message));
      }
      next(err);
    }
  };
}