# Contextual error actions

Existing localized error explanations, HLS prepare-again action and saved-file
actions are preserved. Added explicit retry where supported and an HTTP(S) source
page link. YouTube retry preserves the edited title; explicit new detection still
resets it. Busy states prevent duplicate requests. Rate limits, login/access
refusals, certificate errors and missing components offer no retry button.
Direct download retry uses the browser's resumable-download state. HLS keeps its
existing preparation action, restricted according to the actual error. No cookies,
account access, extra permissions, automatic retries or TLS changes were added.

Local validation, 5 December 2026:
- 82 JS regression tests passed.
- 20 actual DOM sidebar tests at 320px: translated actions, RTL, title preservation,
  changed-quality reinspection, busy guards, forbidden/certificate/login states,
  safe links, direct resume and neutral loopback HLS 403.
- Existing 20-language DOM tests for edited names and open-video/open-folder actions
  passed for YouTube, direct files and HLS using simulated extension APIs.
- Source-to-package copy test passed byte-for-byte, repeatable installation;
  stale permission expectation corrected to include existing downloads.open.
  The manifest itself and permissions were not changed.

Evidence: tests/evidence/error-actions-ui and download-actions-ui;
work/everyday-improvements-20261205/rosavio-regression.log.
These are local UI/source packaging checks, not new Windows/Linux/Flatpak browser
package qualifications or live YouTube success tests. Not published.
