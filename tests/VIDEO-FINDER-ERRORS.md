# Understandable download errors

Existing: login requirement, unavailable video, changed quality, connection failure,
missing helper, and interruption already had localized messages.

Added: disk full, write failure, HTTP access refusal, rate limiting, incomplete media,
missing processing components and failed certificate verification. Seven messages in
all 20 interface languages. HTTP 403 does not by itself claim that login will solve
the problem. Unknown errors remain generic. No login, cookies or TLS policy changes.

The native helper emits allowlisted codes rather than exception paths/URLs. OS error
numbers take priority over message matching. A specific error survives a subsequent
helper disconnect. Direct downloads retain the browser interruption reason; HLS HTTP
errors receive the same explanations without changing retry limits or DRM handling.

Local validation, 1 December 2026:
- 83 JavaScript tests, including all 20 locale/sidebar/error mappings.
- 11 native bridge, 13 worker, 3 filename and 3 saved-action regression tests.
- 4 classification/framing/storage tests and 1 real yt-dlp loopback HTTP test
  exercising 403 and 429. These deliberately generate server errors; they are not
  live YouTube success tests.
- 20/20 actual DOM sidebar previews at 320px with simulated extension APIs;
  every new message, hidden progress/success panel, RTL and text overflow checked.
- Native package qualification requires detailedErrors capability, seven localized
  labels and exact bundled sidebar/controller/queue/localization sources.

Windows/Linux/Flatpak package qualification remains pending until its run finishes.
No public release, website change or personal installation authorized by this change.
