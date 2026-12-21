"""Wait for a signed public deployment to reach the installed Flatpak revision."""
import time
import re
import subprocess
from urllib.error import HTTPError


def require_public_revision(expected, installed, update, *, phase,
                            attempts=73, interval=10, sleep=time.sleep, log=print):
    # GitHub Pages repository metadata is served with max-age=600. Allow that
    # cache lifetime plus two minutes of propagation, while remaining bounded.
    # The exact revision and signed update checks are still mandatory.
    if attempts < 1:
        raise ValueError('At least one revision check required')
    for attempt in range(attempts):
        actual = installed()
        log(f'Public Flatpak {phase}: expected={expected}, installed={actual}, '
            f'check={attempt + 1}/{attempts}', flush=True)
        if actual == expected:
            return
        if attempt + 1 < attempts:
            sleep(interval)
            # Keep the real HTTPS remote and its GPG checks. Any update error,
            # including a signature failure, is fatal rather than suppressed.
            update()
    raise SystemExit(f'Wrong public Flatpak commit after bounded {phase} wait: '
                     f'expected={expected}, installed={actual}')

def public_transfer(operation, *, sleep=time.sleep, log=print):
    """Retry only HTTP availability errors during Pages propagation."""
    delays = (15, 30, 45, 60, 90, 120, 120, 120, 120)
    for attempt in range(len(delays)+1):
        try:
            return operation()
        except (HTTPError, subprocess.CalledProcessError) as error:
            if isinstance(error, HTTPError):
                code = error.code
            else:
                detail = error.stderr or ""
                log(detail, flush=True)
                lines = [line.strip() for line in detail.splitlines() if line.strip()]
                match = re.search(r"Server returned HTTP (\d{3})$", lines[-1]) if lines else None
                if not match or re.search(r"gpg|signature|certificate|checksum|tls|permission denied",detail,re.I):
                    raise
                code = int(match[1])
            if code not in (404, 502, 503, 504) or attempt == len(delays):
                raise
            delay = delays[attempt]
            log(f"Public Flatpak HTTP {code}, retry {attempt+1}/{len(delays)} in {delay}s",flush=True)
            sleep(delay)
