# Changes since last view

Existing: minute-level visible-page refresh with separate snapshot freshness.
Added: localized row badges for changed versions, published builds, error states,
run IDs for failures and download totals. Timestamps, progress percentages and
routine detail text do not trigger badges. Acknowledgement clears the current
visit's badges. First visit establishes a baseline without invented news.

Only bounded public summaries are stored in this browser's localStorage. No URLs,
detail text, personal data or network telemetry are stored. Storage denial falls
back to this session with an explicit localized notice. Failed, malformed, stale
or future observations do not replace the comparison baseline. This is a local
view comparison, not a notification service or a new schedule.

Local validation, 5 December 2026:
- Unit checks: first visit, reload, acknowledgement, versions/errors/downloads,
  timestamp noise, stale/malformed/storage-denied data.
- 20-language real DOM checks: badges, persistence, failed/malformed responses,
  acknowledgement and RTL; screenshot evidence in tests/evidence/status-events-ui.
- Existing language, refresh and live-status tests passed.

Not published. The removed Rosenpfad card remains removed; existing links,
snapshot/live refresh, Cloudflare and browser build workflows are unchanged.

## Local status checks
Run both suites with `node --test tests/status-events-ui.cjs tests/status-rose-mode.cjs`.
They use Playwright from the project or the local Node runtime and isolated
browser contexts. On Windows, installed Edge is selected automatically.
Otherwise install Playwright and its Chromium browser. QA_BROWSER can
override the channel. The complete docs tree is served through request
interception. No public server or network access is required.
