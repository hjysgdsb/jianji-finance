import { Router } from 'express';
import { z } from 'zod';
import {
  createBill,
  getBill,
  listBills,
  removeBill,
  updateBill,
} from '../controllers/bill.controller.js';
import { authRequired } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { isValidDateStr } from '../utils/date.js';

const router = Router();
router.use(authRequired);

/** 查询参数里的空字符串统一当作「未传」处理 */
const optionalQuery = (schema) =>
  z.preprocess((v) => (v === '' || v === null ? undefined : v), schema.optional());

const dateStr = z.string().refine(isValidDateStr, '日期格式应为 YYYY-MM-DD');

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1, '页码不合法').default(1),
  pageSize: z.coerce.number().int().min(1, '每页条数不合法').max(100, '每页最多 100 条').default(10),
  type: optionalQuery(z.coerce.number().int().refine((v) => v === 1 || v === 2, '类型不合法')),
  categoryId: optionalQuery(z.coerce.number().int().positive('分类不合法')),
  startDate: optionalQuery(dateStr),
  endDate: optionalQuery(dateStr),
  keyword: optionalQuery(z.string().trim().max(30, '关键词最多 30 个字')),
  sort: optionalQuery(z.enum(['date_desc', 'date_asc', 'amount_desc', 'amount_asc'], { message: '排序方式不合法' })),
});

const billBodySchema = z.object({
  categoryId: z.coerce.number({ required_error: '请选择分类', invalid_type_error: '请选择分类' }).int('请选择分类').positive('请选择分类'),
  amount: z.coerce
    .number({ required_error: '请输入金额', invalid_type_error: '金额格式不正确' })
    .positive('金额必须大于 0')
    .max(99_999_999, '金额过大')
    .refine((v) => Math.round(v * 100) >= 1, '金额至少为 0.01 元'),
  recordDate: dateStr,
  remark: z.string().trim().max(60, '备注最多 60 个字').optional().default(''),
});

const idParamSchema = z.object({ id: z.coerce.number().int().positive('账单 id 不合法') });

router.get('/', validate({ query: listQuerySchema }), listBills);
router.get('/:id', validate({ params: idParamSchema }), getBill);
router.post('/', validate({ body: billBodySchema }), createBill);
router.put('/:id', validate({ params: idParamSchema, body: billBodySchema }), updateBill);
router.delete('/:id', validate({ params: idParamSchema }), removeBill);

export default router;