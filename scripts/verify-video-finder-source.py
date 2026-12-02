"""Allow release plumbing and documentation changes, never untested product bytes."""
import subprocess,sys
qualified=sys.argv[1]
allowed={'scripts/verify-saved-actions-baseline.py','tests/evidence/errors-website-20261202.json','.github/workflows/video-finder-publish.yml','scripts/cloud-publish.ps1',
 'scripts/publish-linux-test.py','scripts/verify-video-finder-candidate.py',
 'scripts/require-video-finder-live-proof.py','scripts/verify-video-finder-source.py',
 'tests/test_video_finder_promotion.py','scripts/require-download-actions-proof.py',
 '.github/workflows/download-actions-desktop.yml','tests/check-download-open-desktop.cjs',
 'tests/desktop-open-receiver.py','tests/run-download-desktop-linux.sh','tests/download-desktop-request.json',
 'tests/test_download_actions_promotion.py','tests/evidence/download-actions-windows-20261130.json',
 'tests/evidence/download-actions-linux-20261130.json','tests/evidence/download-actions-flatpak-20261130.json','tests/evidence/video-finder-filenames-integrated-20261128.json'}
changed=subprocess.check_output(['git','diff','--name-only',qualified,'HEAD'],text=True).splitlines()
unexpected=[p for p in changed if p not in allowed and not p.startswith('docs/')]
if unexpected:raise SystemExit('Untested source changes: '+', '.join(unexpected))
print('All product source matches the qualified commit; only release checks/docs differ')
