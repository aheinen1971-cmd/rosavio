#!/bin/bash
set -euo pipefail
d=$(realpath "$1")
test "$d" != / && test -f "$d/DEB-QA-ONLY"
test ! -e "$d/usr/bin/rosavio"
test ! -e "$d/usr/lib/rosavio"
test ! -e "$d/usr/share/applications/rosavio-deb.desktop"
cd "$d/home/tester"
sha256sum --quiet -c "$d/tmp/all.sha256"
grep -vF '  ./.cache/fontconfig/' "$d/tmp/profile.sha256" | sha256sum --quiet -c -
test "$(find . -type f -name qa-marker | wc -l)" = 40
echo "PASS $d fresh + purge + all profiles"
