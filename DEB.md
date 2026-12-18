# Rosavio for Debian-family systems (amd64)

The signed DEB workflow consumes the verified Linux release and skips unchanged builds.
The local helpers below do not publish or build the browser.

Use a previously verified Rosavio Linux x64 archive and the corresponding immutable
GitHub release tag. The metadata check requires the public update and Video Finder
reports, the exact version, BuildID and GitHub asset digest. Run on Ubuntu 24.04 with
Python 3.12+, dpkg-deb and desktop-file-utils as an ordinary user.

    python3 scripts/deb-from-release.py v162.0.1-rosavio-linux-x64.50177018889 Rosavio-Linux-x64.tar.xz out

Add --check-only to verify the source without packaging. The offline packaging helper
scripts/package-deb.py requires an independently verified digest, version and BuildID.
A newer Linux BuildID sorts later even if the browser version stays the same.

The package installs under /usr/lib/rosavio and registers rosavio-deb.desktop.
It does not set a default browser or migrate user data. The package manager owns
the binaries. Browser self-update is disabled for this copy only. The DEB registers the rosavio-deb-apt channel with a scoped Signed-By key.
APT can then update Rosavio through the system update manager. Never distribute QA keys or enable the QA source on a personal device.

## Isolated test

Use three separate, disposable amd64 roots with the distribution's signed packages,
a test-only non-root account tester with empty home, /DEB-QA-ONLY marker,
Xvfb, xauth, dbus-x11, desktop-file-utils, apt and an initialized /dev.
On the host install Python 3, util-linux, apt-utils, GnuPG and dpkg.
With root privileges in the test machine, supply two local packages and a free port.

    unshare --mount --propagation private bash tests/deb-qa.sh /path/to/qa-root old.deb new.deb 28320

Use a distinct port per concurrent system. The first test installs the prior build,
opens 20 isolated profiles on Xvfb, rejects a changed file using a signed local APT
index and upgrades the original profiles. It verifies removal and purge by checking
all profile file hashes. The second test installs the new file directly, checks the
launcher, libraries and tools, opens 20 fresh profiles and verifies purge again.
Discard the test roots after collecting the logs. The QA source is temporary.
No public repository or production key is required. This is not a hardware graphics,
full desktop integration or simultaneous use of personal profiles test.
