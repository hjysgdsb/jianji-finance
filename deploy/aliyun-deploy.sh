#!/usr/bin/env bash
# ============================================================
# 简记 · 个人收支记账系统 —— 阿里云 ECS 一键部署脚本
#
# 适用系统：Ubuntu 20.04/22.04/24.04、Debian 11/12、Alibaba Cloud Linux 3、CentOS Stream 8+
# 架构：x86_64 / aarch64
# 用法（在项目根目录执行，需要 root）：
#   sudo bash deploy/aliyun-deploy.sh
#   sudo DOMAIN=app.example.com bash deploy/aliyun-deploy.sh    # 绑定域名（大陆地域 80/443 绑定域名需先完成 ICP 备案）
#   sudo SKIP_SEED=1 bash deploy/aliyun-deploy.sh               # 不写入演示数据
#
# 脚本做了什么（全部幂等，重复执行 = 更新发布代码，不会覆盖 .env 和数据库）：
#   1. 安装基础工具 + Nginx
#   2. 若本机没有 Node 22+，从 npmmirror 镜像下载 Node 24 官方二进制（校验 sha256）安装到 /usr/local
#   3. 创建专用系统用户 jianji，把代码同步到 /opt/jianji（排除 node_modules / dist / data / .env）
#   4. 生成 server/.env（NODE_ENV=production + 随机 JWT_SECRET），用 npmmirror 安装依赖并构建前端
#   5. 初始化演示数据（demo / 123456）
#   6. 写入 systemd 服务 jianji.service 并启动
#   7. 写入 Nginx 站点配置（静态资源直出 + /api 反向代理到 127.0.0.1:3000），重载 Nginx
#   8. 本机健康检查
#
# 部署完成后还需要你做的唯一一步：在阿里云控制台 → ECS 实例 → 安全组 → 入方向放行 TCP 80（以及 443）。
# ============================================================
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/jianji}"
APP_USER="${APP_USER:-jianji}"
APP_PORT="${APP_PORT:-3000}"
DOMAIN="${DOMAIN:-_}"
SKIP_SEED="${SKIP_SEED:-0}"
NPM_REGISTRY="${NPM_REGISTRY:-https://registry.npmmirror.com}"
NODE_MIRROR="${NODE_MIRROR:-https://registry.npmmirror.com/-/binary/node}"
NODE_MAJOR=24

C_OK=$'\033[1;35m'; C_WARN=$'\033[1;33m'; C_ERR=$'\033[1;31m'; C_OFF=$'\033[0m'
log()  { printf '%s[简记部署]%s %s\n' "$C_OK" "$C_OFF" "$*"; }
warn() { printf '%s[注意]%s %s\n' "$C_WARN" "$C_OFF" "$*"; }
die()  { printf '%s[失败]%s %s\n' "$C_ERR" "$C_OFF" "$*" >&2; exit 1; }

# ---------- 0. 基本检查 ----------
[ "$(id -u)" -eq 0 ] || die "请用 root 运行：sudo bash deploy/aliyun-deploy.sh"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
[ -f "$SRC_DIR/server/package.json" ] && [ -f "$SRC_DIR/web/package.json" ] \
  || die "没找到项目源码，请在解压后的项目根目录里执行本脚本"
command -v systemctl >/dev/null 2>&1 || die "未检测到 systemd，本脚本适用于 Ubuntu / Debian / Alibaba Cloud Linux / CentOS"

if command -v ldd >/dev/null 2>&1; then
  glibc="$(ldd --version 2>/dev/null | head -n1 | grep -oE '[0-9]+\.[0-9]+$' || true)"
  if [ -n "$glibc" ] && awk -v v="$glibc" 'BEGIN{exit !(v+0 < 2.28)}'; then
    die "系统 glibc 版本为 $glibc，过低（Node 22/24 需要 >= 2.28）。请在阿里云控制台更换为 Ubuntu 22.04/24.04 或 Alibaba Cloud Linux 3 镜像"
  fi
fi

# ---------- 1. 安装基础工具 + Nginx ----------
log "安装基础依赖（nginx / curl / rsync / 编译工具等）"
export DEBIAN_FRONTEND=noninteractive
if command -v apt-get >/dev/null 2>&1; then
  apt-get update -y -qq
  apt-get install -y -qq --no-install-recommends \
    curl ca-certificates xz-utils tar rsync nginx openssl python3 make g++ iproute2 >/dev/null
elif command -v dnf >/dev/null 2>&1; then
  dnf install -y -q curl ca-certificates xz tar rsync nginx openssl python3 make gcc-c++ iproute >/dev/null
elif command -v yum >/dev/null 2>&1; then
  yum install -y -q curl ca-certificates xz tar rsync nginx openssl python3 make gcc-c++ iproute >/dev/null
else
  die "未识别的包管理器（需要 apt / dnf / yum）"
fi

# ---------- 2. Node 24（当前 LTS）----------
node_ok() {
  command -v node >/dev/null 2>&1 || return 1
  local major
  major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
  [ "$major" -ge "$NODE_MAJOR" ]
}
if node_ok; then
  log "已检测到 Node $(node -v)，跳过安装"
else
  case "$(uname -m)" in
    x86_64|amd64)  NARCH="x64" ;;
    aarch64|arm64) NARCH="arm64" ;;
    *) die "不支持的 CPU 架构：$(uname -m)" ;;
  esac
  log "从 npmmirror 获取 Node ${NODE_MAJOR}.x 版本信息"
  SUMS="$(curl -fsSL --retry 3 --connect-timeout 15 "$NODE_MIRROR/latest-v${NODE_MAJOR}.x/SHASUMS256.txt")"
  FILE="$(printf '%s\n' "$SUMS" | grep -oE "node-v${NODE_MAJOR}\.[0-9.]+-linux-${NARCH}\.tar\.xz" | head -n1 || true)"
  [ -n "$FILE" ] || die "无法从镜像解析到 Node ${NODE_MAJOR} 安装包"
  log "下载 $FILE"
  curl -fL --retry 3 --connect-timeout 15 -o "/tmp/$FILE" "$NODE_MIRROR/latest-v${NODE_MAJOR}.x/$FILE"
  WANT="$(printf '%s\n' "$SUMS" | awk -v f="$FILE" '$2==f{print $1}')"
  GOT="$(sha256sum "/tmp/$FILE" | awk '{print $1}')"
  [ -n "$WANT" ] && [ "$WANT" = "$GOT" ] || die "Node 安装包 sha256 校验失败，请重试"
  mkdir -p /usr/local/lib/nodejs
  tar -xJf "/tmp/$FILE" -C /usr/local/lib/nodejs
  ln -sfn "/usr/local/lib/nodejs/${FILE%.tar.xz}" /usr/local/lib/nodejs/current
  ln -sf /usr/local/lib/nodejs/current/bin/node /usr/local/bin/node
  ln -sf /usr/local/lib/nodejs/current/bin/npm  /usr/local/bin/npm
  ln -sf /usr/local/lib/nodejs/current/bin/npx  /usr/local/bin/npx
  rm -f "/tmp/$FILE"
  log "Node 安装完成：$(/usr/local/bin/node -v)"
fi
NODE_BIN="$(command -v node)"
log "使用 Node：$NODE_BIN ($($NODE_BIN -v))"

# ---------- 3. 专用用户 + 同步代码 ----------
if ! id "$APP_USER" >/dev/null 2>&1; then
  log "创建系统用户 $APP_USER"
  useradd -r -M -d "$APP_DIR" -s /sbin/nologin "$APP_USER" 2>/dev/null \
    || useradd --system --no-create-home --home-dir "$APP_DIR" --shell /usr/sbin/nologin "$APP_USER"
fi
mkdir -p "$APP_DIR"
log "同步代码到 $APP_DIR"
rsync -a --delete \
  --exclude 'node_modules' \
  --exclude 'web/dist' \
  --exclude 'server/data' \
  --exclude '.git' \
  --exclude '.tmp-tool-results' \
  --exclude '*.zip' \
  --exclude '*.log' \
  --exclude '.env' \
  --exclude 'web/.env.local' \
  --exclude 'web/.env.production' \
  --exclude 'server/.env' \
  "$SRC_DIR"/ "$APP_DIR"/

# ---------- 4. 环境变量 + 依赖 + 构建 ----------
ENV_FILE="$APP_DIR/server/.env"
if [ ! -f "$ENV_FILE" ]; then
  JWT_SECRET_VALUE="$(openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  cat > "$ENV_FILE" <<EOF
# 由 deploy/aliyun-deploy.sh 生成；更新部署不会覆盖本文件
NODE_ENV=production
PORT=$APP_PORT
JWT_SECRET=$JWT_SECRET_VALUE
JWT_EXPIRES_IN=7d
DB_FILE=./data/finance.db
CORS_ORIGIN=*
WEB_DIST=../web/dist
EOF
  chmod 600 "$ENV_FILE"
  log "已生成 $ENV_FILE（含随机 JWT_SECRET）"
else
  log "保留已有 $ENV_FILE"
fi

export npm_config_registry="$NPM_REGISTRY"
export npm_config_better_sqlite3_binary_host="https://registry.npmmirror.com/-/binary/better-sqlite3"
export npm_config_audit=false
export npm_config_fund=false

log "安装后端生产依赖（registry: $NPM_REGISTRY）"
( cd "$APP_DIR/server" && npm ci --omit=dev --no-audit --no-fund )
log "安装前端依赖并构建（Vite）"
( cd "$APP_DIR/web" && npm ci --include=dev --no-audit --no-fund && npm run build )
[ -f "$APP_DIR/web/dist/index.html" ] || die "前端构建失败：未生成 web/dist/index.html"

# ---------- 5. 演示数据 ----------
mkdir -p "$APP_DIR/server/data"
if [ "$SKIP_SEED" != "1" ]; then
  log "初始化演示数据（demo / 123456）"
  ( cd "$APP_DIR/server" && node src/db/seed.js )
else
  log "SKIP_SEED=1，跳过演示数据初始化"
fi
chown -R "$APP_USER":"$APP_USER" "$APP_DIR"
chmod 600 "$ENV_FILE" || true

# ---------- 6. systemd 服务 ----------
log "写入 systemd 服务 /etc/systemd/system/jianji.service"
cat > /etc/systemd/system/jianji.service <<EOF
[Unit]
Description=Jianji Personal Finance Tracker (Express + SQLite)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$APP_USER
Group=$APP_USER
WorkingDirectory=$APP_DIR/server
EnvironmentFile=$APP_DIR/server/.env
ExecStart=$NODE_BIN src/index.js
Restart=on-failure
RestartSec=3
KillSignal=SIGTERM
TimeoutStopSec=10
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ReadWritePaths=$APP_DIR/server/data

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable jianji >/dev/null 2>&1 || true
systemctl restart jianji

health_ok=0
for _ in $(seq 1 20); do
  if curl -fsS --max-time 2 "http://127.0.0.1:$APP_PORT/api/health" >/dev/null 2>&1; then health_ok=1; break; fi
  sleep 1
done
if [ "$health_ok" != "1" ]; then
  warn "后端未在 20 秒内就绪，最近日志如下："
  journalctl -u jianji -n 60 --no-pager || true
  die "后端启动失败，请根据上面的日志排查（常见原因：端口被占用、server/.env 配置错误）"
fi
log "后端已启动：http://127.0.0.1:$APP_PORT/api/health 正常"

# ---------- 7. Nginx ----------
log "写入 Nginx 配置 /etc/nginx/conf.d/jianji.conf"
# 停用发行版自带的默认站点，避免和本站点抢占 80 端口（只备份改名，不删除）
if [ -L /etc/nginx/sites-enabled/default ]; then rm -f /etc/nginx/sites-enabled/default; fi
if [ -f /etc/nginx/conf.d/default.conf ]; then mv /etc/nginx/conf.d/default.conf /etc/nginx/conf.d/default.conf.bak; fi

# 仅在系统启用了 IPv6 时监听 [::]:80（部分阿里云 ECS 默认关闭 IPv6，监听会报错）
LISTEN6=""
if [ -f /proc/net/if_inet6 ]; then LISTEN6="    listen [::]:80 default_server;"; fi

cat > /etc/nginx/conf.d/jianji.conf <<EOF
# 简记 · 个人收支记账系统（由 deploy/aliyun-deploy.sh 生成）
upstream jianji_api {
    server 127.0.0.1:$APP_PORT;
    keepalive 32;
}

server {
    listen 80 default_server;
$LISTEN6
    server_name $DOMAIN;

    root $APP_DIR/web/dist;
    index index.html;

    gzip on;
    gzip_min_length 1k;
    gzip_comp_level 5;
    gzip_vary on;
    gzip_types text/plain text/css application/javascript application/json image/svg+xml;

    add_header X-Content-Type-Options nosniff always;
    add_header X-Frame-Options SAMEORIGIN always;
    add_header Referrer-Policy strict-origin-when-cross-origin always;

    # 带 hash 的构建产物长期缓存
    location /assets/ {
        expires 30d;
        add_header Cache-Control "public, immutable";
        try_files \$uri =404;
    }

    # index.html 不缓存，保证发版立即生效
    location = /index.html {
        add_header Cache-Control "no-cache, no-store, must-revalidate";
    }

    # PWA Service Worker 不缓存，保证发版后客户端能拿到新版本
    location = /sw.js {
        add_header Cache-Control "no-cache, no-store, must-revalidate";
    }

    # API 反向代理到本机 Node 后端
    location /api/ {
        proxy_pass http://jianji_api;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Connection "";
        proxy_connect_timeout 5s;
        proxy_read_timeout 30s;
        client_max_body_size 1m;
    }

    # SPA History 路由回退
    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
EOF

# SELinux 开启时允许 Nginx 反向代理到本机端口
if command -v getenforce >/dev/null 2>&1 && [ "$(getenforce 2>/dev/null || echo Disabled)" = "Enforcing" ]; then
  setsebool -P httpd_can_network_connect 1 >/dev/null 2>&1 || warn "setsebool 执行失败，如遇 502 请手动执行 setsebool -P httpd_can_network_connect 1"
fi

nginx -t
systemctl enable nginx >/dev/null 2>&1 || true
systemctl reload nginx 2>/dev/null || systemctl restart nginx

# ---------- 8. 系统防火墙（如启用） ----------
if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q "Status: active"; then
  ufw allow 80/tcp >/dev/null 2>&1 || true
  ufw allow 443/tcp >/dev/null 2>&1 || true
  log "ufw 已放行 80 / 443"
fi
if command -v firewall-cmd >/dev/null 2>&1 && firewall-cmd --state >/dev/null 2>&1; then
  firewall-cmd --permanent --add-service=http >/dev/null 2>&1 || true
  firewall-cmd --permanent --add-service=https >/dev/null 2>&1 || true
  firewall-cmd --reload >/dev/null 2>&1 || true
  log "firewalld 已放行 http / https"
fi

# ---------- 9. 验收输出 ----------
PUBLIC_IP="$(curl -fsS --max-time 2 http://100.100.100.200/latest/meta-data/eipv4 2>/dev/null || true)"
if [ -z "$PUBLIC_IP" ]; then
  PUBLIC_IP="$(curl -fsS --max-time 2 http://100.100.100.200/latest/meta-data/public-ipv4 2>/dev/null || true)"
fi
[ -n "$PUBLIC_IP" ] || PUBLIC_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"

echo
log "================== 部署完成 =================="
log "本机 Nginx 健康检查：$(curl -fsS --max-time 3 http://127.0.0.1/api/health || echo '异常，请查看 nginx -t 与 journalctl -u jianji')"
if [ "$DOMAIN" = "_" ]; then
  log "访问地址：http://${PUBLIC_IP}     （体验账号 demo / 123456）"
else
  log "访问地址：http://${DOMAIN}  → DNS 解析到 ${PUBLIC_IP}（体验账号 demo / 123456）"
fi
echo
warn "如果浏览器打不开，请去 阿里云控制台 → ECS 实例 → 安全组 → 入方向 放行 TCP 80（以及 443）"
warn "申请 HTTPS 证书：sudo apt-get install -y certbot python3-certbot-nginx && sudo certbot --nginx -d 你的域名"
log "常用命令：systemctl status jianji | journalctl -u jianji -f | nginx -t && systemctl reload nginx"
log "更新发布：在服务器上进入项目新版本目录，重新执行 sudo bash deploy/aliyun-deploy.sh 即可（数据库与 .env 不受影响）"