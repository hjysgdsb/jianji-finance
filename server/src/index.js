import app from './app.js';
import { config } from './config.js';
import { db, migrate } from './db/index.js';
import { seedDemo } from './db/seed.js';

// 启动时确保表结构存在；空库自动写入演示账号（demo / 123456），重复启动不会覆盖已有数据
migrate();
const userCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
if (userCount === 0) {
  seedDemo({ silent: true });
}

const server = app.listen(config.port, () => {
  console.log(`[简记] 服务已启动：http://localhost:${config.port} （环境：${config.env}）`);
});

// 优雅退出：收到终止信号时先停止接收新请求
const shutdown = (signal) => {
  console.log(`[简记] 收到 ${signal}，正在关闭服务...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));