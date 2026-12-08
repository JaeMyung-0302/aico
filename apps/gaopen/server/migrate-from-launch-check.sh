#!/usr/bin/env bash
# 서버를 /app/launch-check 에서 /app/gaopen 으로 한 번 옮긴다.
# 옛 DB 를 백업한 뒤 새 이름(gaopen)의 DB 에 데이터를 옮겨 담고, 줄 수가 같은지 대조한다.
# 옛 DB 와 백업 파일은 지우지 않는다. 도중에 실패하면 옛 서버를 다시 켠다.
# 사용: bash migrate-from-launch-check.sh   (같은 폴더에 docker-compose.yml, schema.sql, main.cjs, nginx.conf)
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
OLD="${OLD_DIR:-/app/launch-check}"
NEW="${NEW_DIR:-/app/gaopen}"
SITE="${NEW_SITE_URL:-https://gaopen.vercel.app}"
API_HOST="${NEW_API_HOST:-gaopen-api.aico-app.com}"
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_DIR="${BACKUP_DIR:-$HOME/gaopen-backup}"
DATA_DUMP="$BACKUP_DIR/launch-check-data-$STAMP.sql"
FULL_DUMP="$BACKUP_DIR/launch-check-full-$STAMP.sql"

[ -f "$OLD/.env" ] || { echo "$OLD/.env 가 없습니다. 이미 옮겼는지 확인해 주세요."; exit 1; }
[ -f "$NEW/.env" ] && { echo "$NEW/.env 가 이미 있습니다. 두 번 옮기지 않도록 멈춥니다."; exit 1; }

old_compose() { (cd "$OLD" && docker compose "$@"); }
new_compose() { (cd "$NEW" && docker compose "$@"); }

# 표마다 줄 수를 "users=1 sessions=2 listings=3" 처럼 적는다.
counts() {
  local run=$1 user=$2
  $run exec -T db psql -qAt -U "$user" -d "$user" -c \
    "select 'users=' || (select count(*) from users) || ' sessions=' || (select count(*) from sessions) || ' listings=' || (select count(*) from listings)"
}

# 손님이 들어올 수 있게 바깥(TCP)으로 열린 뒤에야 준비된 것으로 본다. 처음 만들 때의 임시 서버는 바깥으로 열리지 않는다.
wait_db() {
  local run=$1 user=$2
  for _ in $(seq 1 60); do
    $run exec -T db pg_isready -h 127.0.0.1 -U "$user" -d "$user" >/dev/null 2>&1 && return 0
    sleep 2
  done
  echo "DB 가 2분 안에 준비되지 않았습니다."
  return 1
}

echo "1/6 옛 DB 백업"
mkdir -p "$BACKUP_DIR" && chmod 700 "$BACKUP_DIR"
old_compose up -d db >/dev/null
wait_db old_compose launchcheck
old_compose exec -T db pg_dump -U launchcheck -d launchcheck --no-owner --no-privileges > "$FULL_DUMP"
old_compose exec -T db pg_dump -U launchcheck -d launchcheck --data-only --disable-triggers \
  --no-owner --no-privileges -t users -t sessions -t listings > "$DATA_DUMP"
chmod 600 "$FULL_DUMP" "$DATA_DUMP"
test -s "$DATA_DUMP"
OLD_COUNTS="$(counts old_compose launchcheck)"
echo "   옛 DB: $OLD_COUNTS"
echo "   백업: $FULL_DUMP"

echo "2/6 새 폴더 준비 ($NEW)"
mkdir -p "$NEW/dist" 2>/dev/null || sudo install -d -o "$USER" "$NEW" "$NEW/dist"
cp "$HERE/docker-compose.yml" "$HERE/schema.sql" "$NEW/"
cp "$HERE/main.cjs" "$NEW/dist/main.cjs"
# 비밀값은 그대로 가져오고, 손님이 여는 주소만 새 주소로 바꾼다.
grep -v '^SITE_URL=' "$OLD/.env" > "$NEW/.env"
echo "SITE_URL=$SITE" >> "$NEW/.env"
chmod 600 "$NEW/.env"

# 옛 서버를 멈춘 뒤부터는 명령마다 "|| fail" 을 붙인다.
# 함수 안이나 괄호 안에서 난 실패는 자동 감지(set -e, trap)로 잡히지 않을 때가 있어서, 직접 확인한다.
fail() {
  echo "!! 실패했습니다: $1"
  echo "   새 서버를 멈추고 옛 서버를 다시 켭니다. 옛 DB 는 그대로입니다."
  new_compose stop >/dev/null 2>&1 || true
  if old_compose up -d; then
    echo "   옛 서버를 다시 켰습니다. 사이트는 이전처럼 동작합니다."
  else
    echo "!! 옛 서버도 켜지 못했습니다. cd $OLD && docker compose up -d 를 직접 실행해 주세요."
  fi
  exit 1
}

echo "3/6 옛 서버 멈춤"
old_compose stop || fail "옛 서버를 멈추지 못함"

echo "4/6 새 DB 를 켜고 데이터를 옮김"
new_compose up -d db || fail "새 DB 를 켜지 못함"
wait_db new_compose gaopen || fail "새 DB 가 준비되지 않음"
# 한 묶음으로 넣는다. 중간에 실패하면 아무것도 들어가지 않는다.
new_compose exec -T db psql -v ON_ERROR_STOP=1 --single-transaction -q -U gaopen -d gaopen < "$DATA_DUMP" \
  || fail "데이터를 옮기지 못함"
NEW_COUNTS="$(counts new_compose gaopen)" || fail "새 DB 줄 수를 세지 못함"
echo "   새 DB: $NEW_COUNTS"
[ "$OLD_COUNTS" = "$NEW_COUNTS" ] || fail "줄 수가 다름 (옛 $OLD_COUNTS / 새 $NEW_COUNTS)"

echo "5/6 새 서버 켜기"
new_compose up -d api || fail "새 서버를 켜지 못함"
for _ in $(seq 1 20); do curl -fsS http://127.0.0.1:4011/health >/dev/null 2>&1 && break; sleep 1; done
curl -fsS http://127.0.0.1:4011/health >/dev/null || fail "새 서버가 응답하지 않음"
echo "   서버 응답 정상"

if [ "${SKIP_NGINX:-}" = "1" ]; then
  echo "6/6 nginx 는 건너뜀 (SKIP_NGINX=1)"
else
  echo "6/6 새 주소 $API_HOST 연결"
  # 옛 주소(launch-check-api) 사이트는 그대로 둔다. 같은 서버(4011)로 가므로 새 화면이 배포될 때까지 계속 쓰인다.
  if [ ! -f /etc/nginx/sites-available/gaopen ]; then
    sudo cp "$HERE/nginx.conf" /etc/nginx/sites-available/gaopen
    sudo ln -sf /etc/nginx/sites-available/gaopen /etc/nginx/sites-enabled/gaopen
    sudo nginx -t
    sudo systemctl reload nginx
  fi
  sudo certbot --nginx -d "$API_HOST" --non-interactive --redirect \
    || echo "!! 인증서를 받지 못했습니다. DNS 를 확인한 뒤: sudo certbot --nginx -d $API_HOST"
  curl -fsS "https://$API_HOST/api/listings" >/dev/null && echo "   https://$API_HOST 응답 정상"
fi

echo
echo "끝났습니다. 서버: $NEW, 옛 DB 는 멈춘 채 남아 있고 백업은 $BACKUP_DIR 에 있습니다."
