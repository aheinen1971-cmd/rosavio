#!/bin/bash
# Host: disposable Linux chroot with proc, dev/shm and dev/pts mounted.
set -euo pipefail
d=$(realpath "$1")
old=$(realpath "$2")
new=$(realpath "$3")
port=$4
test "$d" != / && test -f "$d/DEB-QA-ONLY"
test ! -e "$d/home/tester/de"
test ! -e "$d/usr/bin/rosavio"
export DEBIAN_FRONTEND=noninteractive
oldver=$(dpkg-deb -f "$old" Version)
newver=$(dpkg-deb -f "$new" Version)
dpkg --compare-versions "$oldver" lt "$newver"
aptqa() {
  chroot "$d" apt-get -o Dir::Etc::sourcelist=/etc/apt/sources.list.d/rosavio-qa.list -o Dir::Etc::sourceparts=- -o APT::Update::Error-Mode=any "$@"
}
check() {
  test "$(chroot "$d" dpkg-query -W -f='${Version}' rosavio)" = "$2"
  chroot "$d" desktop-file-validate /usr/share/applications/rosavio-deb.desktop
  test -x "$d/usr/bin/rosavio"
  test -s "$d/usr/share/icons/hicolor/128x128/apps/rosavio-deb.png"
  python3 "$(dirname "$0")/deb-locales.py" "$d" "$1" "$port" "${2##*-}"
}
cp "$old" "$d/tmp/old.deb"
chroot "$d" apt-get -y --no-install-recommends install /tmp/old.deb
check install "$oldver"
mkdir "$d/rosavio-qa"
cp "$new" "$d/rosavio-qa/rosavio.deb"
export GNUPGHOME=$(mktemp -d)
trap 'gpgconf --kill gpg-agent; rm -rf -- "$GNUPGHOME"' EXIT
gpg --batch --passphrase '' --quick-generate-key 'Rosavio isolated QA' ed25519 sign 1d
gpg --export > "$d/usr/share/keyrings/rosavio-qa.gpg"
echo 'deb [signed-by=/usr/share/keyrings/rosavio-qa.gpg] file:/rosavio-qa ./' > "$d/etc/apt/sources.list.d/rosavio-qa.list"
(
  cd "$d/rosavio-qa"
  apt-ftparchive packages . > Packages
  apt-ftparchive release . > Release
  gpg --batch --clearsign -o InRelease Release
)
aptqa update
printf X >> "$d/rosavio-qa/rosavio.deb"
if aptqa -y --no-install-recommends install --only-upgrade rosavio > "$d/tmp/reject.log" 2>&1;then exit 1;fi
grep -Ei 'Hash Sum mismatch|unexpected size' "$d/tmp/reject.log"
cp "$new" "$d/rosavio-qa/rosavio.deb"
aptqa -y --no-install-recommends install --only-upgrade rosavio
test -x "$d/usr/lib/rosavio/gfxtest"
check upgrade "$newver"
if grep -F 'gfxtest” (Permission denied)' "$d"/home/tester/*/upgrade.log;then exit 1;fi
(cd "$d/home/tester"; find . -type f -print0 |sort -z|xargs -0 sha256sum > "$d/tmp/profile.sha256")
aptqa -y remove rosavio
for p in usr/bin/rosavio usr/lib/rosavio usr/share/applications/rosavio-deb.desktop usr/share/icons/hicolor/128x128/apps/rosavio-deb.png; do test ! -e "$d/$p";done
aptqa -y purge rosavio
(cd "$d/home/tester"; sha256sum -c --quiet "$d/tmp/profile.sha256")
echo "PASS $d install, corrupted update rejected, upgrade, remove, purge, profiles"
