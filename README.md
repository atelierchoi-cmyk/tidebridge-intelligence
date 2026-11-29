# TIDE BRIDGE INTELLIGENCE V7.2

**전용 독립 플랫폼** (기존 Claude DealDesk와 분리)

- [웹사이트](https://atelierchoi-cmyk.github.io/tidebridge-intelligence/)
- [자동 실행 기록](https://github.com/atelierchoi-cmyk/tidebridge-intelligence/actions/workflows/public-intelligence.yml)
- [공개 데이터 JSON](https://raw.githubusercontent.com/atelierchoi-cmyk/tidebridge-intelligence/main/data/public-intelligence.json)
- [Google Sheets 마스터 DB](https://docs.google.com/spreadsheets/d/1PxQ3Scs2W5ZJFhACXss1tGoCeXvjv08zDp7Ov5vy4zU/edit)

## VERIFIED OPERATIONS (2026-11-29)
- GitHub Actions workflow `Public IP Intelligence Collector` first run **completed: success**
- RSS 5/5 successful, public article signals 129 entries
- Frankfurter published reference FX 9/9 currencies
- GitHub Actions schedule: daily at 08:17 UTC (17:17 KST); actual start can be delayed by GitHub
- Results at `data/public-intelligence.json`, referenced by website through raw GitHub to avoid Pages rebuild delays
- Live Radar and Live FX UI present in `public-feed.js`

## Important limitations
- Discovery headlines are **PENDING / C_PRESS**, not officially verified shows, tickets, rights, sales, attendance, or boxoffice.
- The source links are Google News RSS links, not guaranteed to be final promoter/agency documents.
- Private Google Sheets currently **not automatically connected to public GitHub Pages**. Website manual records reside in browser localStorage; not cross-device synced.
- Apps Script backend source exists but authorization and deployment not verified.
- No Pollstar/Billboard licensed ingestion, sellable seat proof, or complete MG/ROI investor waterfall.
- Public repository must never hold proprietary contract MG or API secrets.

## Security
Keep all privileged API keys, identifiable contact details, unpublished guarantees and investment financials out of this public repository. Do not publish an unauthenticated Sheets write endpoint.
