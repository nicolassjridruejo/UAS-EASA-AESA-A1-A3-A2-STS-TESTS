#!/usr/bin/env bash
# Usage: bash scripts/verify-update.sh installed.apk candidate.apk sha256 [migrate]
set -euo pipefail
tools="$ANDROID_SDK_ROOT/build-tools/35.0.0"
legacy=aedbf0c697b338532050938af90605561b8c75ab73ffa15dcc5a6ea28202c9b8
cert() {
  "$tools/apksigner" verify --print-certs "$1" | sed -n 's/^Signer #[0-9]* certificate SHA-256 digest: //p'
}
version() {
  "$tools/aapt" dump badging "$1" | sed -n "s/^package: name='com[.]aulauas[.]hangar' versionCode='\\([0-9]*\\)'.*/\\1/p"
}
old=$(cert "$1")
new=$(cert "$2")
v1=$(version "$1")
v2=$(version "$2")
[[ "$old" =~ ^[0-9a-f]{64}$ && "$new" =~ ^[0-9a-f]{64}$ && "$new" == "$3" && "$new" != "$legacy" ]] || { echo "Certificado no autorizado"; exit 1; }
[[ "$v1" =~ ^[0-9]+$ && "$v2" =~ ^[0-9]+$ && "$v2" -gt "$v1" ]] || { echo "Paquete o version incompatible"; exit 1; }
if [[ "$old" != "$new" ]]; then
  [[ "$old" == "$legacy" && "$v1" == 8 && "${4:-}" == migrate ]] || { echo "Cambio de firma bloqueado"; exit 1; }
  echo "::warning::Primera migracion desde v8 debug: exporta los datos antes de desinstalar."
fi
echo "com.aulauas.hangar $v1 -> $v2, SHA256 $new"

