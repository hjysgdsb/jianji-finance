import { Router } from 'express';
import { z } from 'zod';
import { changePassword, updateBudget, updateProfile } from '../controllers/user.controller.js';
import { authRequired } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authRequired);

const profileSchema = z.object({
  nickname: z.string({ required_error: '请输入昵称' }).trim().min(1, '昵称不能为空').max(20, '昵称最多 20 个字'),
});

const budgetSchema = z.object({
  monthBudget: z
    .number({ required_error: '请输入预算金额', invalid_type_error: '预算金额格式不正确' })
    .min(0, '预算不能为负数')
    .max(10_000_000, '预算金额过大'),
});

const passwordSchema = z
  .object({
    oldPassword: z.string({ required_error: '请输入当前密码' }).min(1, '请输入当前密码'),
    newPassword: z.string({ required_error: '请输入新密码' }).min(6, '新密码长度需为 6-32 位').max(32, '新密码长度需为 6-32 位'),
  })
  .refine((v) => v.oldPassword !== v.newPassword, { message: '新密码不能与当前密码相同' });

router.put('/profile', validate({ body: profileSchema }), updateProfile);
router.put('/budget', validate({ body: budgetSchema }), updateBudget);
router.put('/password', validate({ body: passwordSchema }), changePassword);

export default router;