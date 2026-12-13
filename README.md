# jk-capital-market

정적 조회 화면입니다. 링크를 받은 사람만 여는 내부용 페이지로, 검색 노출은 막아 두었습니다.

- `index.html` — 화면 진입점
- `assets/style.css` — 스타일
- `assets/app.js` — 화면 동작
- `assets/data.js` — 화면에 쓰는 데이터(물건·AMC·SI·DC·사업계획)
- `assets/market/` — **시장분석 공통 모듈**(딜브릿지에서 동기화, 아래 참고)
- `scripts/sync_from_dealbridge.sh` — 딜브릿지 → CM 시장분석 동기화
- `robots.txt` — 검색 수집 차단

배포: GitHub Pages (main 브랜치 루트)

## 시장분석 (`#/market`) — 딜브릿지와 한 벌로 관리

시장분석 탭은 CM에서 직접 만들지 않고, 딜브릿지(Jk-asset--map)의 시장분석 구현을 그대로 받아 씁니다.
12-08에 코드를 한 번 복사한 뒤 끊겨서 뒤처졌던 일을 되풀이하지 않기 위한 구조입니다.

| 파일 | 원본(딜브릿지) |
|---|---|
| `assets/market/market-analytics.js` | `shell.js` 의 `MK-MODULE:BEGIN`~`MK-MODULE:END` 구간(렌더 코드) |
| `assets/market/market-analytics.css` | `shell.css` 의 `MK-CSS:BEGIN`~`MK-CSS:END` 구간 + 화면이 쓰는 공통 클래스 |
| `assets/market/market_dash_2026q3.js` | 같은 이름의 공개 데이터 파일(섹터 6 · 시계열 12종 · 거래사례 286건) |
| `assets/market/VERSION.json` | 원본 저장소·커밋·생성시각·파일 해시·검사 결과 |

`assets/market/` 은 **자동 생성 파일**입니다. 손으로 고치지 마세요(고쳐도 다음 동기화에 덮어써집니다).
같은 원본이면 몇 번을 돌려도 JS·CSS·데이터는 같은 바이트가 나오고, `VERSION.json` 의 생성시각·수집경로만 바뀝니다.

### 딜브릿지 시장분석이 바뀌면

```bash
# 1) 최신 딜브릿지에서 다시 받아 생성 (GitHub main 기준)
./scripts/sync_from_dealbridge.sh

# 로컬에 딜브릿지 저장소가 있으면 그쪽에서 바로
./scripts/sync_from_dealbridge.sh --source ~/repos/Jk-asset--map

# 파일을 쓰지 않고 검사만
./scripts/sync_from_dealbridge.sh --check
```

그다음 `index.html` 의 `?v=` 값을 오늘 날짜로 올려 커밋·푸시하고, 라이브에서 시장분석 탭이 뜨는지 확인합니다.

### 동기화가 보장하는 것 / 멈추는 조건

- 옮기는 코드는 구간 그대로입니다. 딜브릿지에서 그 구간을 고치면 CM도 같은 화면이 됩니다.
- 옮긴 코드가 `esc()`·`pageHead()` 말고 다른 딜브릿지 내부 함수를 쓰기 시작하면 **실패로 멈춥니다**
  (모듈 어댑터를 같이 고쳐야 한다는 뜻).
- 데이터 검사: 거래사례 컴프에 허용 키(`name·addr·py·sqm·price·ppp·date·status·src·grade…`) 밖의 항목이
  하나라도 있으면 실패합니다. 매도인·매수인 실명, Cap rate 개별값, 평당 임대료, NOC, 렌트프리, 대출금리는
  **공개 파일에 넣지 않는 것**이 원칙이고, 권한자에게는 서버(Apps Script) 경유로만 내려갑니다.
- 공개 파일에 `NAI Korea` 등 사내 식별 표기가 남아 있으면 실패합니다.

### 화면 구성

- `#/` 홈 — 6개 섹터 최신 지표(`MarketAnalytics.summaries()`), 시장분석 탭과 같은 원본
- `#/market` — 섹터 탭 7개(전체·오피스·물류·호텔·리테일·DC·골프), 시계열 차트 12종,
  거래사례 286건 표(행 클릭 인라인 상세), 등급·출처·기준일 배지, 권한 필요 셀 잠금
- 리테일·DC·골프는 임대료·공실·Cap 원본이 없어 차트 없이 "원본 미확보"로 표시하고 거래사례만 둡니다.
