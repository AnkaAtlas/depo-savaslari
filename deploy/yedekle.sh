#!/bin/sh
# Günlük kayıt yedeği: son 14 gün saklanır. kur.sh bunu /etc/cron.daily içine koyar.
set -eu
KAYIT=${KAYIT:-/var/lib/depo-savaslari}
YEDEK=${YEDEK:-/var/backups/depo-savaslari}
[ -f "$KAYIT/save.json" ] || exit 0
mkdir -p "$YEDEK"
chmod 700 "$YEDEK"
cp "$KAYIT/save.json" "$YEDEK/save-$(date +%F).json"
find "$YEDEK" -name 'save-*.json' -mtime +14 -delete
