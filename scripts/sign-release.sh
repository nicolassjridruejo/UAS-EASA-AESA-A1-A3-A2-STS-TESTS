#!/usr/bin/env bash
set -euo pipefail
umask 077
dir="$(mktemp -d)"
trap 'rm -f -- "$dir/key.p12"; rmdir -- "$dir"' EXIT
printf '%s' "$AULA_SIGN_P12" | base64 -d > "$dir/key.p12"
export STORE_PASSWORD
STORE_PASSWORD="$(printf '%s' "$AULA_SIGN_PASSWORD" | base64 -d)"
unset AULA_SIGN_PASSWORD AULA_SIGN_P12
sign="$ANDROID_SDK_ROOT/build-tools/35.0.0/apksigner"
"$sign" sign --ks "$dir/key.p12" --ks-type PKCS12 --ks-pass env:STORE_PASSWORD --key-pass env:STORE_PASSWORD --out "$2" "$1"
unset STORE_PASSWORD
"$sign" verify --verbose "$2"

