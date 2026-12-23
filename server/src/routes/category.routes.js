import { Router } from 'express';
import { z } from 'zod';
import {
  createCategory,
  listCategories,
  removeCategory,
  updateCategory,
} from '../controllers/category.controller.js';
import { authRequired } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authRequired);

const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, '颜色格式不正确')
  .default('#6366f1');

const createSchema = z.object({
  name: z.string({ required_error: '请输入分类名称' }).trim().min(1, '请输入分类名称').max(8, '分类名称最多 8 个字'),
  type: z.coerce.number().refine((v) => v === 1 || v === 2, '分类类型只能是收入或支出'),
  color: colorSchema.optional(),
});

const updateSchema = z.object({
  name: z.string({ required_error: '请输入分类名称' }).trim().min(1, '请输入分类名称').max(8, '分类名称最多 8 个字'),
  color: colorSchema.optional(),
});

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('分类 id 不合法'),
});

router.get('/', validate({ query: z.object({ type: z.coerce.number().int().refine((v) => v === 1 || v === 2, '类型不合法').optional() }) }), listCategories);
router.post('/', validate({ body: createSchema }), createCategory);
router.put('/:id', validate({ params: idParamSchema, body: updateSchema }), updateCategory);
router.delete('/:id', validate({ params: idParamSchema }), removeCategory);

export default router;