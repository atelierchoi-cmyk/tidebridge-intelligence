# TIDE BRIDGE INTELLIGENCE — V7.1

독립 저장소: `atelierchoi-cmyk/tidebridge-intelligence` (기존 Claude DealDesk와 별개)

## 웹 UI
GitHub Pages: https://atelierchoi-cmyk.github.io/tidebridge-intelligence/

- Research: Wikipedia 공개 API 후보 조회 + 원출처 조사 링크
- Artist / Events / Venue / Boxoffice / Evidence / IP Radar / Briefing: 수동 입력, 브라우저 저장, CSV 다운로드
- FX: Frankfurter 공식 공개 API의 최신 이용 가능 기준환율 (기준일 표시)
- Valuation: 가정 기반 간이 USD/KRW 손익 및 BEP
- Settings: JSON 백업/복원, 실제 Google Sheet 이동

**현재 GitHub Pages는 비공개 Google Sheets의 데이터를 직접 읽거나 쓰지 않습니다.** 브라우저 입력은 localStorage에 저장되며 해당 브라우저에서만 보입니다. 실제 권한 있는 Google 클라우드 데이터 동기화는 설정 전까지 미연결입니다.

## Google Cloud Master DB
https://docs.google.com/spreadsheets/d/1PxQ3Scs2W5ZJFhACXss1tGoCeXvjv08zDp7Ov5vy4zU/edit

10개 탭: ARTISTS, EVENTS, VENUES, TICKET_TIERS, BOXOFFICE, EVIDENCE, OPPORTUNITIES, FX_DAILY, BRIEFINGS, AUDIT_LOG.

## Google Apps Script — 최초 소유자 설정 (필수)
1. 마스터 시트를 열고 **확장 프로그램 > Apps Script**를 클릭
2. 기본 파일 Code.gs에 본 저장소의 `backend/Code.gs` 전체 내용을 붙여넣고 저장
3. 함수 메뉴에서 `tbiSummary`를 한 번 실행하고 Google 권한 승인
4. `tbiRefreshFx`를 실행해 FX_DAILY 기록 확인
5. `tbiCollectSignals` 실행 → EVIDENCE에 `PENDING` 상태의 미확인 뉴스 검색 결과가 기록되는지 확인
6. `tbiInstallDailyTrigger` 실행 → 실행 기록에서 트리거 성공 확인

서비스 실행 제한, RSS 원본 접속 정책 및 계정 권한에 따라 실행 성공 여부는 달라집니다. **자동 신호 수집은 기사 제목 발견 기능일 뿐 공연 실증 및 판권 확정을 뜻하지 않습니다.**

## 데이터 품질
- 최대 건물 수용인원 ≠ 해당 공연 판매 가능 케파 ≠ 유료 판매량 ≠ 현장 입장객.
- 실증값은 원출처 URL, 원문 항목 및 날짜 없이는 APPROVED 처리 금지.
- 판권 여부를 추정으로 확정 처리하지 않음.
- 환율은 공시 기준환율의 최신 이용 가능 날짜를 표시; 실시간 시장 환율과 다를 수 있음.
- 공개 저장소에는 API 키, 비공개 MG, 프로모터 개인정보를 저장하지 말 것.

## 미완료 / 보안 제약
- Apps Script 배포 및 트리거 활성화는 Google 계정 소유자 승인 필요
- GitHub Pages ↔ 개인 Google Sheet 실시간 양방향 연결 미구축. 아무나 쓰기 가능한 공개 Apps Script 엔드포인트는 개인정보와 사업비 노출 위험이 있으므로 제공하지 않음
- Pollstar/Billboard 유료 Boxoffice 사용권 연결 전
- 자동적인 공식 티켓 판매량·판매 가능 케파 데이터 수집은 아직 미구축
- 전체 브라우저 E2E 및 Google 서버 측 실행 테스트는 미완료

프로젝트 완료 판정은 Google 저장소 인증 및 실데이터 검증 후에만 가능함.
