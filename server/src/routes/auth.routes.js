import { Router } from 'express';
import { z } from 'zod';
import { login, me, register } from '../controllers/auth.controller.js';
import { authRequired } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const usernameSchema = z
  .string({ required_error: '请输入用户名' })
  .trim()
  .min(3, '用户名长度需为 3-20 位')
  .max(20, '用户名长度需为 3-20 位')
  .regex(/^[a-zA-Z0-9_]+$/, '用户名只能包含字母、数字和下划线');

const passwordSchema = z
  .string({ required_error: '请输入密码' })
  .min(6, '密码长度需为 6-32 位')
  .max(32, '密码长度需为 6-32 位');

const registerSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  nickname: z.string().trim().max(20, '昵称最多 20 个字').optional(),
});

const loginSchema = z.object({
  username: z.string({ required_error: '请输入用户名' }).trim().min(1, '请输入用户名'),
  password: z.string({ required_error: '请输入密码' }).min(1, '请输入密码'),
});

router.post('/register', validate({ body: registerSchema }), register);
router.post('/login', validate({ body: loginSchema }), login);
router.get('/me', authRequired, me);

export default router;