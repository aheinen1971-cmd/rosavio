#!/bin/bash
set -euo pipefail
export XDG_CURRENT_DESKTOP=GNOME
export ROSAVIO_DESKTOP_RECEIPTS="$PWD/desktop-receipts.jsonl"
export XDG_DOWNLOAD_DIR="$HOME/Downloads"
mkdir -p "$HOME/Downloads" "$HOME/.config" "$HOME/.local/share/applications"
printf 'XDG_DOWNLOAD_DIR="$HOME/Downloads"\n' > "$HOME/.config/user-dirs.dirs"
cat > "$HOME/.local/share/applications/rosavio-qa-open.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Rosavio QA desktop receiver
Exec=/usr/bin/python3 $PWD/tests/desktop-open-receiver.py %u
MimeType=video/mp4;video/mp2t;video/x-matroska;inode/directory;
Terminal=false
EOF
update-desktop-database "$HOME/.local/share/applications"
for mime in video/mp4 video/mp2t video/x-matroska inode/directory; do xdg-mime default rosavio-qa-open.desktop "$mime"; done
dbus-update-activation-environment DISPLAY XAUTHORITY XDG_CURRENT_DESKTOP ROSAVIO_DESKTOP_RECEIPTS
/usr/libexec/xdg-desktop-portal-gtk > portal-gtk.log 2>&1 &
/usr/libexec/xdg-desktop-portal > portal.log 2>&1 &
gdbus wait --session org.freedesktop.portal.Desktop
mkdir -p desktop-evidence
tar -xf flatpak-results/native-candidate.tar.xz -C desktop-evidence
native=$(find "$PWD/desktop-evidence" -name application.ini -printf '%h\n')
chmod u+x "$native/rosavio" "$native/rosavio-bin" "$native/video-finder/"{video-finder-host,node,ffmpeg,ffprobe}
python3 - "$native" <<'PY'
import json,pathlib,sys
p=pathlib.Path(sys.argv[1])/'distribution/policies.json'
p.parent.mkdir(exist_ok=True)
d=json.loads(p.read_text()) if p.exists() else {'policies':{}}
d['policies']['DisableAppUpdate']=True
p.write_text(json.dumps(d))
PY
linux_result=0
node tests/check-download-open-desktop.cjs "$native/rosavio" desktop-evidence/linux 20261130145709 || linux_result=$?
# Import the retained bundle, then use the same signed repository installation
# path as the original successful qualification. No rebuild or new signing key.
ostree --repo="$PWD/desktop-evidence/retained-repo" init --mode=archive-z2
flatpak build-import-bundle "$PWD/desktop-evidence/retained-repo" flatpak-results/Rosavio-Linux-x64-Test.flatpak
# The bundle preserves its signed commit, but not the original signed summary.
# Verify that original signature first; sign ONLY the new disposable summary.
# This key never leaves the runner and is not used for product publication.
qa_keys=$(mktemp -d "$RUNNER_TEMP/rosavio-desktop-keys.XXXXXX")
chmod 700 "$qa_keys"
gpg --homedir "$qa_keys" --batch --quiet --import flatpak-results/test-repository-public-key.gpg
expected_commit=$(python3 -c "import json; print(json.load(open('flatpak-results/report.json'))['newCommit'])")
ostree --repo="$PWD/desktop-evidence/retained-repo" remote add --gpg-import=flatpak-results/test-repository-public-key.gpg original-candidate "file://$PWD/desktop-evidence/retained-repo"
LC_ALL=C ostree --repo="$PWD/desktop-evidence/retained-repo" show --gpg-verify-remote=original-candidate "$expected_commit" | tee desktop-evidence/original-commit-signature.log
grep -F 'Good signature from' desktop-evidence/original-commit-signature.log
gpg --homedir "$qa_keys" --batch --quiet --pinentry-mode loopback --passphrase '' --quick-generate-key 'Rosavio disposable desktop summary <qa@local.invalid>' ed25519 sign 1d
summary_key=$(gpg --homedir "$qa_keys" --batch --with-colons --list-secret-keys | awk -F: '$1=="fpr" {print $10; exit}')
flatpak build-update-repo --gpg-homedir="$qa_keys" --gpg-sign="$summary_key" "$PWD/desktop-evidence/retained-repo"
gpg --homedir "$qa_keys" --batch --export > "$RUNNER_TEMP/rosavio-desktop-public.gpg"
flatpak remote-add --user --gpg-import="$RUNNER_TEMP/rosavio-desktop-public.gpg" rosavio-desktop-retained "file://$PWD/desktop-evidence/retained-repo"
flatpak install --user --noninteractive rosavio-desktop-retained io.github.aheinen1971_cmd.Rosavio
python3 - <<'PY'
import json,subprocess,pathlib
expected=json.loads(pathlib.Path('flatpak-results/report.json').read_text())
actual=subprocess.check_output(['flatpak','info','--user','--show-commit','io.github.aheinen1971_cmd.Rosavio'],text=True).strip()
assert actual==expected['newCommit'], 'Installed Flatpak differs from qualified candidate'
pathlib.Path('desktop-evidence/installation-report.json').write_text(json.dumps({'passed':True,'installedCommit':actual,'expectedCommit':expected['newCommit'],'signedRepositoryInstall':True,'originalCommitSignatureVerified':True,'summarySignedWithDisposableRunnerKey':True}))
PY
printf '#!/bin/sh\nexec flatpak run --user --filesystem="%s" io.github.aheinen1971_cmd.Rosavio "$@"\n' "$PWD/desktop-evidence/flatpak" > desktop-evidence/flatpak-launcher
chmod u+x desktop-evidence/flatpak-launcher
flatpak_result=0
node tests/check-download-open-desktop.cjs desktop-evidence/flatpak-launcher desktop-evidence/flatpak 20261130145709 || flatpak_result=$?
if (( linux_result != 0 || flatpak_result != 0 )); then exit 1; fi
