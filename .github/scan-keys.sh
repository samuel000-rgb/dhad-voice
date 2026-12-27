#!/usr/bin/env bash
# يوقف النشر إذا وُجد ما يشبه مفتاح Google API. يطبع أسماء الملفات فقط، لا المفتاح نفسه.
# الاستخدام: bash .github/scan-keys.sh <مسار> [مسار…]
set -uo pipefail
[ $# -gt 0 ] || { echo "usage: scan-keys.sh PATH..."; exit 2; }
hits=$(grep -rlaE --exclude-dir=node_modules --exclude-dir=.git 'AIza[0-9A-Za-z_-]{35}|AQ\.[0-9A-Za-z_-]{30,}' "$@")
rc=$?
if [ $rc -eq 0 ]; then echo "STOP: possible API key in:"; echo "$hits"; exit 1; fi
if [ $rc -ne 1 ]; then echo "STOP: scan failed"; exit 2; fi
echo "OK: no API keys found"
