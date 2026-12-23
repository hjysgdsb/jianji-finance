import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const serverRoot = path.resolve(__dirname, '..');

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret =
  process.env.JWT_SECRET || (nodeEnv === 'production' ? '' : 'jianji-dev-secret-change-me');

if (!jwtSecret) {
  throw new Error('生产环境必须通过环境变量 JWT_SECRET 配置密钥，请参考 .env.example');
}

export const config = {
  env: nodeEnv,
  port: Number(process.env.PORT) || 3000,
  // SQLite 数据库文件位置（相对 server 目录或绝对路径）
  dbFile: process.env.DB_FILE
    ? path.resolve(serverRoot, process.env.DB_FILE)
    : path.join(serverRoot, 'data', 'finance.db'),
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  // 允许跨域的前端地址，多个用英文逗号分隔；* 表示不限制
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  // 前端构建产物目录，存在时由后端一并托管（单服务部署）
  webDist: process.env.WEB_DIST
    ? path.resolve(serverRoot, process.env.WEB_DIST)
    : path.resolve(serverRoot, '../web/dist'),
  bcryptRounds: 10,
};