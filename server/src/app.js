import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { migrate } from './db/index.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import categoryRoutes from './routes/category.routes.js';
import billRoutes from './routes/bill.routes.js';
import statsRoutes from './routes/stats.routes.js';

// 启动时自动建表（幂等），保证首次运行无需手动初始化
migrate();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// 安全响应头（本项目为纯 JSON API + 静态资源，关闭 CSP 以免影响前端内联样式）
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));

// 跨域：开发时前端在 5173 端口，生产环境同源部署时可把 CORS_ORIGIN 设为实际域名
const origins = config.corsOrigin === '*'
  ? true
  : config.corsOrigin.split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({ origin: origins }));

app.use(express.json({ limit: '100kb' }));

// 登录 / 注册接口限流，防止暴力破解
const authLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { code: 429, message: '操作太频繁，请稍后再试' },
});

app.get('/api/health', (_req, res) => {
  res.json({ code: 0, message: 'ok', data: { status: 'up', time: new Date().toISOString() } });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/bills', billRoutes);
app.use('/api/stats', statsRoutes);

// 未匹配到的 /api 请求统一返回 JSON 404
app.use('/api', notFoundHandler);

// 生产环境：如果前端已构建（web/dist 存在），由后端一并托管，实现单服务部署
const indexHtml = path.join(config.webDist, 'index.html');
if (fs.existsSync(indexHtml)) {
  app.use(express.static(config.webDist, { index: false, maxAge: '7d' }));
  app.get('*', (_req, res) => res.sendFile(indexHtml));
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;