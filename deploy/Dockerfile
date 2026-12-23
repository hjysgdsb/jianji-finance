# syntax=docker/dockerfile:1
# ============================================================
# 简记 · 个人收支记账系统 多阶段构建
# 用法（在项目根目录执行）：
#   docker build -f deploy/Dockerfile -t jianji-finance .
#   docker run -d -p 3000:3000 -e JWT_SECRET=$(openssl rand -hex 32) -v jianji-data:/data --name jianji jianji-finance
# ============================================================

# ---------- 阶段 1：构建前端（Vue3 + Vite） ----------
FROM node:24-bookworm-slim AS web-build
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npm run build

# ---------- 阶段 2：安装后端生产依赖（含 better-sqlite3 原生模块编译兜底） ----------
FROM node:24-bookworm-slim AS server-deps
WORKDIR /app/server
# 预编译二进制下载失败时需要本地编译：python3 + make + g++
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*
COPY server/package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# ---------- 阶段 3：运行时镜像 ----------
FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    DB_FILE=/data/finance.db \
    WEB_DIST=/app/web/dist
WORKDIR /app

# 后端代码与依赖
COPY --from=server-deps /app/server/node_modules ./server/node_modules
COPY server/package.json ./server/package.json
COPY server/src ./server/src
# 前端构建产物
COPY --from=web-build /app/web/dist ./web/dist

# 数据目录（SQLite 文件），以非 root 用户运行
RUN mkdir -p /data && chown -R node:node /data
USER node
VOLUME ["/data"]
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# 启动（同源单服务：/api 接口 + 前端静态资源）
CMD ["node", "server/src/index.js"]