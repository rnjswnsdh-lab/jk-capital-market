# assets/mail — 캐마 투자자 메일 발송기 내장 자원 (2026-12-24)

원본: `deliverables/mail_templates_20261224/` (NAI Korea 메일 레이아웃 템플릿 4종)
캐마(`assets/dev/cm-mail.js` · `cm-mail.css`)가 이 폴더의 자원을 사용합니다.

| 파일 | 내용 |
|---|---|
| `templates-data.js` | 템플릿 4종(HTML 원문 + 기본 샘플 데이터)을 `window.NAI_MAIL_TEMPLATES` 로 내장한 빌드 산출물 |
| `render.js` | 플레이스홀더 렌더러 (`window.NAIMailTemplates.render`, 원본 그대로) |
| `templates.json` · `A~D_*.html` | 원본 정의·원문 (복사본) |
| `logo_white.png` · `logo_head.png` · `logo_dark.png` | 메일 본문 로고. 발송 HTML에는 공개 GitHub Pages 절대 URL(`https://rnjswnsdh-lab.github.io/jk-capital-market/assets/mail/...`)을 넣는다 |

- `templates-data.js`의 기본 샘플에서 D안 검수 대기 문구(「매수 시 기존 임대계약 중도해지 가능」)는 중립 문구로 바꿨습니다.
- `RECIPIENT`·`DATE`·로고 URL은 앱이 수신자·오늘 날짜(KST)·절대경로로 채웁니다.
- 계절·특정일 테마는 `cm-mail.js`에서 본문 기준색(NAI 네이비 `#00377B`, 레드 `#AF2D37` 등)의 역할별 색만 바꿔 입힙니다(원본 HTML은 변경 없음).
