# TIDE BRIDGE INTELLIGENCE · V8.1

**실제 실행 웹페이지:** https://atelierchoi-cmyk.github.io/tidebridge-intelligence/

## Research-first behavior

1. Type any artist or IP in the search box, e.g., `JISOO`, `이동욱`, `SEVENTEEN`.
2. `research-engine.js` fetches encyclopedic artist profile candidates via Wikimedia Action API using CORS (`origin=*`).
3. Searches current media coverage through GDELT DOC 2.0 browser API; also checks the repository's daily GitHub Actions public-news feed for matching entries.
4. Merges reviewed event and ticket facts from `data/artist-research.json` when available.
5. Creates a date-stamped, per-IP evidence dossier and **automatically saves it in the browser's localStorage** (`tbi-research-dossiers-v1`).
6. Presents artist overview, source URLs, event history when actually available, news signals, hypothetical city capacity / ticket prices, production costs, live financial simulation, and target-margin MG ceilings.
7. `IP 리서치 DB` table lists researched IPs; export all dossiers with the JSON download button.

**Known limitation:** a browser-local dossier DB is not the shared Google Sheets DB. Cross-device authenticated Google Sheets read/write is NOT connected. Existing Google Sheet database and Apps Script template are not deployed as a safe authenticated runtime API.

## Evidence quality

- Encyclopedic summaries: context only, not official agency announcements.
- GDELT and Google News articles: `UNVERIFIED_SIGNAL`, not verified rights/box-office data.
- Curated original ticket / promoter / agency links: clearly attached to their source.
- Paid attendance, actual event sellable capacity, realized gross, and rights availability remain `null / UNKNOWN` without original primary evidence.
- Scenario capacity and average ticket price are **editable assumptions** and are **not presented as demand forecasts**.
- New artists are automatically classified `ACTOR / MUSIC / UNKNOWN` from encyclopedic text as a heuristic; any classification needs review.
- Previously used JISOO `168,000` attendance is an **unverified historical example**, not independently substantiated paid attendance.

## Automatic centralized public collection

- `.github/workflows/public-intelligence.yml` runs daily at 17:17 KST.
- `scripts/collect_public.py` saves public discovery signals and FX reference rates in `data/public-intelligence.json`.
- This does **not** automatically enroll arbitrary browser-search IPs for global monitoring (a secure authenticated write API is needed).

## Tests

- `.github/workflows/studio-qa.yml` runs Playwright Chromium E2E tests on push, including generic IP research + local persistence.
- `.github/workflows/validate.yml` checks preservation of unknown-source evidence fields.
- `.github/workflows/public-intelligence.yml` checks scheduled public-news data collection and FX.

## Privacy & security

This is a public GitHub Pages repository. **Never upload confidential guarantees, royalty rates, promoter terms, personal contacts, or API tokens** to the public site repository or public data JSON. Keep private deal records in secured Google Drive/Sheets.
