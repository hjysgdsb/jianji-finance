#!/usr/bin/env bash
# ============================================================
# 简记 · Cloudflare 临时隧道（没有域名时的 HTTPS 方案）
#
# 作用：把本机 127.0.0.1:3000 的简记后端，通过 Cloudflare 免费临时隧道
#       暴露成一个受信任的 https://xxx.trycloudflare.com 地址，
#       满足浏览器安装 PWA 所要求的 HTTPS 安全上下文。
#
# 用法（root）：
#   sudo bash deploy/cloudflared-tunnel.sh
#
# 注意：
#   1. 临时隧道地址是随机的，cloudflared 每次重启后地址都会变；
#      已安装到桌面的旧图标会失效，需要用新地址重新安装一次。
#   2. 这是临时演示方案；长期正式使用请绑已备案域名并签正式证书。
#   3. 脚本幂等：重复执行只会更新 systemd 配置并重启隧道服务。
# ============================================================
set -Eeuo pipefail

UPSTREAM="${UPSTREAM:-http://127.0.0.1:3000}"
UNIT=/etc/systemd/system/cloudflared-tunnel.service

[ "$(id -u)" -eq 0 ] || { echo "请用 root 运行：sudo bash deploy/cloudflared-tunnel.sh" >&2; exit 1; }

# ---------- 1. 安装 cloudflared ----------
if ! command -v cloudflared >/dev/null 2>&1; then
  case "$(uname -m)" in
    x86_64|amd64)  DEB="cloudflared-linux-amd64.deb" ;;
    aarch64|arm64) DEB="cloudflared-linux-arm64.deb" ;;
    *) echo "不支持的 CPU 架构：$(uname -m)" >&2; exit 1 ;;
  esac
  echo "[隧道] 下载 $DEB"
  curl -fL --retry 3 --connect-timeout 15 -o "/tmp/$DEB" \
    "https://github.com/cloudflare/cloudflared/releases/latest/download/$DEB"
  apt-get install -y -qq --no-install-recommends "/tmp/$DEB"
  rm -f "/tmp/$DEB"
else
  echo "[隧道] 已检测到 cloudflared：$(cloudflared --version 2>/dev/null || true)"
fi

# ---------- 2. 写入 systemd 服务 ----------
echo "[隧道] 写入 $UNIT"
cat > "$UNIT" <<EOF
[Unit]
Description=Cloudflare Quick Tunnel for Jianji
After=network-online.target jianji.service
Wants=network-online.target

[Service]
Type=simple
ExecStart=/usr/bin/cloudflared tunnel --no-autoupdate --url ${UPSTREAM}
Restart=on-failure
RestartSec=5
Environment=NO_AUTOUPDATE=true

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable cloudflared-tunnel
systemctl restart cloudflared-tunnel

# ---------- 3. 等待并输出 HTTPS 地址 ----------
echo "[隧道] 等待地址分配……"
sleep 5

URL="$(journalctl -u cloudflared-tunnel -n 80 --no-pager 2>/dev/null \
  | grep -oE 'https://[A-Za-z0-9.-]+\.trycloudflare\.com' | head -n1 || true)"

if [ -n "$URL" ]; then
  echo
  echo "================ 隧道已就绪 ================"
  echo "HTTPS 地址：$URL"
  echo "体验账号：demo / 123456"
  echo "==========================================="
  echo
  echo "在手机浏览器打开上面的地址 → 登录「我的」→「安装到桌面」，"
  echo "或浏览器菜单选择「添加到主屏幕 / 安装应用」。"
else
  echo "[注意] 还没取到隧道地址，查看日志："
  echo "  journalctl -u cloudflared-tunnel -n 50 --no-pager"
  exit 1
fi
