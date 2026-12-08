#!/usr/bin/env bash
# AWS 서버에서 한 번 실행한다. 새 폴더와 새 nginx 사이트만 만들고, 기존 서비스는 건드리지 않는다.
# 사용: bash setup.sh   (같은 폴더에 docker-compose.yml, schema.sql, main.cjs, nginx.conf 가 있어야 한다)
set -euo pipefail

APP_DIR=/app/launch-check
HERE="$(cd "$(dirname "$0")" && pwd)"

sudo install -d -o "$USER" "$APP_DIR" "$APP_DIR/dist"
cp "$HERE/docker-compose.yml" "$HERE/schema.sql" "$APP_DIR/"
cp "$HERE/main.cjs" "$APP_DIR/dist/main.cjs"

# 비밀값은 서버에서 만들고 서버에만 둔다. 이미 있으면 그대로 쓴다.
if [ ! -f "$APP_DIR/.env" ]; then
  printf 'POSTGRES_PASSWORD=%s\nADMIN_KEY=%s\nAPPLY_WEBHOOK_URL=\n' \
    "$(openssl rand -hex 16)" "$(openssl rand -hex 24)" > "$APP_DIR/.env"
  chmod 600 "$APP_DIR/.env"
  echo "새 비밀값을 $APP_DIR/.env 에 만들었습니다. 관리 열쇠는 이 파일의 ADMIN_KEY 입니다."
fi

cd "$APP_DIR"
docker compose up -d
docker compose restart api

if [ ! -f /etc/nginx/sites-available/launch-check ]; then
  sudo cp "$HERE/nginx.conf" /etc/nginx/sites-available/launch-check
  sudo ln -sf /etc/nginx/sites-available/launch-check /etc/nginx/sites-enabled/launch-check
  sudo nginx -t
  sudo systemctl reload nginx
fi

sleep 3
curl -fsS http://127.0.0.1:4011/health && echo " ← 서버 응답 정상"
echo "다음: DNS 가 연결된 뒤  sudo certbot --nginx -d launch-check-api.aico-app.com"
