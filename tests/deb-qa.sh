#!/bin/bash
# Run only against an explicitly prepared disposable amd64 QA root.
set -euo pipefail
test "$#" = 4
root=$(realpath "$1")
test "$root" != / && test -f "$root/DEB-QA-ONLY"
test ! -e "$root/usr/bin/rosavio"
test ! -e "$root/home/tester/de"
test -d "$root/home/tester"
if [[ ! "$4" =~ ^[0-9]{4,5}$ ]] || (( $4 < 1024 || $4 > 65535 )); then exit 2;fi
if [[ $(readlink /proc/self/ns/mnt) = "$(readlink /proc/1/ns/mnt)" ]];then
  echo 'Use unshare --mount --propagation private' >&2
  exit 2
fi
mount --make-rprivate /
mount -t proc proc "$root/proc"
mount -t sysfs -o ro sysfs "$root/sys"
mount -t tmpfs tmpfs "$root/dev/shm"
mount -t devpts devpts "$root/dev/pts"
bash "$(dirname "$0")/deb-lifecycle.sh" "$@"
bash "$(dirname "$0")/deb-fresh.sh" "$root" "$3" "$4"
