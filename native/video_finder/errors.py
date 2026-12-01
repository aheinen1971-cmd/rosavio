"""Stable user-facing error codes; never forward paths, URLs or server diagnostics."""
import errno
import re

ERROR_CODES = frozenset({
    'youtubeLogin', 'youtubeQualityChanged', 'youtubeUnavailable', 'youtubeNetwork',
    'youtubeFailed', 'downloadDiskFull', 'downloadSaveDenied', 'downloadBlocked',
    'downloadRateLimited', 'downloadIncomplete', 'downloadToolsMissing', 'downloadSecure',
})


def error_code(error):
    # Prefer OS error numbers: filenames may themselves contain diagnostic words.
    number = getattr(error, 'errno', None)
    if number in (errno.ENOSPC, getattr(errno, 'EDQUOT', -1)):
        return 'downloadDiskFull'
    if number in (errno.EACCES, errno.EPERM, errno.EROFS):
        return 'downloadSaveDenied'
    text = re.sub(r'https?://\S+', '', str(error)).lower()
    if any(x in text for x in ('no space left on device', 'disk full', 'disk quota exceeded', '[errno 28]', '[winerror 112]')):
        return 'downloadDiskFull'
    if any(x in text for x in ('permission denied', 'access is denied', 'read-only file system', '[errno 13]', '[winerror 5]', '[winerror 32]', 'downloads folder unavailable', 'no free filename')):
        return 'downloadSaveDenied'
    if any(x in text for x in ('certificate verify failed', 'certificate_verify_failed', 'sslcertverificationerror', 'certificate has expired')):
        return 'downloadSecure'
    if any(x in text for x in ('bundled video tools are missing', 'ffmpeg not found', 'ffprobe not found')):
        return 'downloadToolsMissing'
    if any(x in text for x in ('sign in', 'sign-in', 'login required', 'not a bot', 'private video', 'age-restricted')):
        return 'youtubeLogin'
    if 'requested format' in text or 'keine herunterladbare qualität' in text:
        return 'youtubeQualityChanged'
    if re.search(r'(?:http(?: error)?\s*|status(?: code)?[: ]+)(?:429)\b', text) or 'too many requests' in text:
        return 'downloadRateLimited'
    if re.search(r'(?:http(?: error)?\s*|status(?: code)?[: ]+)(?:401|403)\b', text):
        return 'downloadBlocked'
    if any(x in text for x in ('video unavailable', 'video is unavailable', 'video has been removed', 'video not available')):
        return 'youtubeUnavailable'
    if any(x in text for x in ('incomplete media', 'incomplete read', 'incomplete fragment', 'bytes read', 'no complete media output', 'kein vollständiges video', 'keinen vollständigen abschluss')):
        return 'downloadIncomplete'
    if any(x in text for x in ('connection', 'timed out', 'timeout', 'name resolution', 'network is unreachable', 'remote end closed')):
        return 'youtubeNetwork'
    return 'youtubeFailed'
