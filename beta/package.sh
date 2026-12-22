#!/usr/bin/env bash
set -euo pipefail
cd "$ROSAVIO_SOURCE"
version="$(tr -d '\r\n' < browser/config/version.txt)"
pkg="$PWD/obj-rose/dist/rosaviobeta"
test -f "$pkg/rosaviobeta.exe"
test ! -e "$pkg/rosavio.exe"
test -f "$pkg/precomplete"
test -f "$pkg/update-settings.ini"
"$ROSAVIO_PYTHON" "$ROSAVIO_PROJECT/scripts/write-large-mar.py" --patch "$PWD"
export ROSAVIO_MAR_WRITER="$ROSAVIO_PROJECT/beta/writer.py"
export MAR="$PWD/obj-rose/dist/host/bin/mar.exe"
export MOZ_PRODUCT_VERSION="$version" MAR_CHANNEL_ID=rosavio-beta
bash tools/update-packaging/make_full_update.sh D:/rv/beta.unsigned.mar "$pkg" rosaviobeta
test -s D:/rv/beta.unsigned.mar
