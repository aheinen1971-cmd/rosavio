#!/bin/bash
# Follow deb-lifecycle.sh in the same disposable QA system.
set -euo pipefail
d=$(realpath "$1")
test "$d" != / && test -f "$d/DEB-QA-ONLY"
test ! -e "$d/usr/bin/rosavio"
test -s "$d/tmp/profile.sha256"
export DEBIAN_FRONTEND=noninteractive
cp "$2" "$d/tmp/current.deb"
chroot "$d" apt-get -y --no-install-recommends install /tmp/current.deb
test -x "$d/usr/lib/rosavio/gfxtest"
chroot "$d" desktop-file-validate /usr/share/applications/rosavio-deb.desktop
for tool in node ffmpeg ffprobe video-finder-host;do
  test -x "$d/usr/lib/rosavio/video-finder/$tool"
done
for executable in rosavio libxul.so gfxtest video-finder/ffmpeg video-finder/ffprobe video-finder/node;do
  # libxul is loaded by the launcher alongside the bundled NSS and Gecko libraries.
  opts=()
  if [ "$executable" = libxul.so ];then opts=(env LD_LIBRARY_PATH=/usr/lib/rosavio);fi
  chroot "$d" "${opts[@]}" ldd "/usr/lib/rosavio/$executable" > "$d/tmp/ldd.log" 2>&1
  if grep 'not found' "$d/tmp/ldd.log";then exit 1;fi
done
version=$(dpkg-deb -f "$2" Version)
python3 "$(dirname "$0")/deb-locales.py" "$d" fresh "$3" "${version##*-}"
(cd "$d/home/tester"; find . -type f -print0 |sort -z|xargs -0 sha256sum > "$d/tmp/all.sha256")
chroot "$d" apt-get -y purge rosavio
test ! -e "$d/usr/lib/rosavio"
test ! -e "$d/usr/bin/rosavio"
test ! -e "$d/usr/share/applications/rosavio-deb.desktop"
# Check the entire home across purge. Fontconfig rebuilds its global per-user
# cache on browser launch, so compare only profiles across separate sessions.
bash "$(dirname "$0")/deb-verify-removal.sh" "$d"
