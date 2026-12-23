import { Router } from 'express';
import { z } from 'zod';
import { byCategory, daily, overview, trend } from '../controllers/stats.controller.js';
import { authRequired } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authRequired);

const optionalQuery = (schema) =>
  z.preprocess((v) => (v === '' || v === null ? undefined : v), schema.optional());

const yearSchema = optionalQuery(z.coerce.number().int().min(2000, '年份不合法').max(2100, '年份不合法'));
const monthSchema = optionalQuery(z.coerce.number().int().min(1, '月份不合法').max(12, '月份不合法'));
const typeSchema = optionalQuery(z.coerce.number().int().refine((v) => v === 1 || v === 2, '类型不合法'));

router.get('/overview', validate({ query: z.object({ year: yearSchema, month: monthSchema }) }), overview);
router.get(
  '/by-category',
  validate({ query: z.object({ year: yearSchema, month: monthSchema, type: typeSchema }) }),
  byCategory,
);
router.get('/trend', validate({ query: z.object({ year: yearSchema }) }), trend);
router.get('/daily', validate({ query: z.object({ year: yearSchema, month: monthSchema }) }), daily);

export default router;