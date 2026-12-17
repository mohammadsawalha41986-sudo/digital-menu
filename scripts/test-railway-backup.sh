#!/bin/bash
# Isolated contract test for failure/retention gates. No network, actual DB,
# /backup directory, credentials or production services are used.
set -euo pipefail
ROOT=$(mktemp -d)
trap 'rm -rf "$ROOT"' EXIT
mkdir "$ROOT/bin"
cat > "$ROOT/bin/mock" <<'MOCK'
#!/bin/bash
set -eu
case "${0##*/}" in
  pg_dump) while [ "$1" != "-f" ]; do shift; done; printf 'test dump\n' > "$2";;
  psql) case "$*" in
    *"select tablename"*) printf 'businesses\n';;
    *"select count(*)"*) printf '1\n';;
    *"sourceUrl"*"b.status"*) printf 'photo.webp|4\n';;
    *"sourceUrl"*) [ "$SCENARIO" != "sql-error" ] || exit 7; printf 'photo.webp|\n';;
    *) printf 'AUDIT test\n';;
  esac;;
  rclone) case "$1" in
    copy) mkdir -p "$3"; printf 'seed' > "$3/seed.webp"; if [ "$SCENARIO" != "missing-media" ]; then printf 'dish' > "$3/photo.webp"; fi;;
    check) :;;
    size) echo '{"count":2}';;
  esac;;
  curl) if [ "$SCENARIO" = "unserved" ]; then printf '404 0'; else printf '200 4'; fi;;
  df) printf 'pcent\n 20%%\n';;
  *) :;;
esac
MOCK
chmod +x "$ROOT/bin/mock"
for cmd in pg_dump psql gosu createdb pg_restore chown apt-get rclone curl df sleep; do ln -s mock "$ROOT/bin/$cmd"; done
SOURCE="$(dirname "$0")/railway-backup.sh"
for scenario in success sql-error missing-media unserved; do
  dir="$ROOT/$scenario"
  mkdir -p "$dir/backup"
  # Seed 15 previous complete backups, so success can prove retention,
  # while failure must prove no pruning has taken place.
  for n in $(seq -w 1 15); do mkdir "$dir/backup/200001${n}T000000Z"; touch "$dir/backup/200001${n}T000000Z/BACKUP_OK"; done
  sed -e "s|/backup|$dir/backup|g" -e "s|/tmp/verify|$dir/verify|g" "$SOURCE" > "$dir/test.sh"
  status=0
  PATH="$ROOT/bin:$PATH" SCENARIO="$scenario" DATABASE_URL=mock BASE=https://invalid.example S3_BUCKET=mock S3_ENDPOINT=mock S3_KEY=mock S3_SECRET=mock bash "$dir/test.sh" > "$dir/output" 2>&1 || status=$?
  markers=$(find "$dir/backup" -name BACKUP_OK | wc -l)
  if [ "$scenario" = success ]; then
    if [ "$status" -ne 0 ] || [ "$markers" -ne 14 ] || ! grep -q BACKUP_DONE "$dir/output"; then cat "$dir/output"; exit 1; fi
  else
    if [ "$status" -eq 0 ] || [ "$markers" -ne 15 ] || grep -q BACKUP_DONE "$dir/output"; then cat "$dir/output"; exit 1; fi
  fi
  echo "PASS $scenario (exit=$status, complete=$markers)"
done
