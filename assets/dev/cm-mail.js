/* =============================================================================
   JK 캐피탈마켓 — 캐마 투자자 메일 발송기 (cm-mail.js · 2026-12-24)
   -----------------------------------------------------------------------------
   사용자 지시(2026-12-24 19:03~19:26):
     · 네이버웍스 메일 양식으로 송부 · 로그는 다 남긴다
     · 수신 대상자 그룹핑 · 그룹 메일은 수신자별 개별 메일
     · NAI 레이아웃 4종 샘플을 선택 옵션으로 · 내용은 작성자가 수정
     · 봄여름가을겨울·특정일 테마를 살짝 변화
     · 단체메일 수신자 이름·직급 자동 표기

   구성
     · 레이아웃 4종 : assets/mail/templates-data.js (window.NAI_MAIL_TEMPLATES) + assets/mail/render.js
     · 계절 5 + 특정일 4 테마, 오늘 날짜(KST) 기준 자동 기본값
     · 서명(프로파일 2-A 원문) 포함 / 네이버웍스 자동서명 사용(제외) 토글
     · 수신자 그룹(localStorage) · 수신자별 개별 큐 · {{RECIPIENT}} 자동 치환
     · HTML 서식 복사(ClipboardItem text/html + plain fallback) · 네이버웍스 열기 · mailto 보조
     · 발송 로그(localStorage) · 상태 변경 · CSV 내보내기
     · 관리자 전용 — 팀 열람 모드(?view=team, role=member) 차단
   실제 외부 메일 발송은 하지 않는다. 네이버웍스 작성창에서 사용자가 직접 보낸다.
   ========================================================================== */
(function () {
  'use strict';

  var LSK = 'jkcm:mail:v1';
  var NW_URL = 'https://mail.worksmobile.com';
  var GH_PAGES = 'https://rnjswnsdh-lab.github.io/jk-capital-market/';
  var ABS_W = GH_PAGES + 'assets/mail/logo_white.png';
  var ABS_D = GH_PAGES + 'assets/mail/logo_head.png';
  var REL_W = 'assets/mail/logo_white.png';
  var REL_D = 'assets/mail/logo_head.png';
  var FONT = "'Malgun Gothic','맑은 고딕','Apple SD Gothic Neo','Noto Sans KR','NanumGothic',sans-serif";

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ── 날짜 (KST) ── */
  function kstParts() {
    var t = new Date(Date.now() + 9 * 3600 * 1000);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() { var k = kstParts(); return k.y + '. ' + k.m + '. ' + k.d; }
  function kstNow() { return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace('T', ' '); }
  function ymdCompact() { var k = kstParts(); return '' + k.y + pad2(k.m) + pad2(k.d); }
  function mdToday() { var k = kstParts(); return k.m + '/' + k.d; }

  /* ── 계절 · 특정일 테마 ──
     이메일 본문의 기준색(NAI 네이비 #00377B / 레드 #AF2D37 등)만 같은 역할의 톤으로 바꾸고,
     헤더 바 아래 가는 배지 한 줄을 더한다. 과하게 꾸미지 않고 격식을 유지한다. */
  var THEMES = {
    base: { key: 'base', kind: 'season', label: '기본(NAI 네이비)', short: '기본', sub: 'NAI 네이비', badge: '',
      header: '#00377B', accent: '#AF2D37', hMuted: '#A9BDD8', hSub: '#9FB6D6', hBody: '#C9D6E8', hSub2: '#8FA9CB',
      hLine: '#2B5589', pageBg: '#EEF1F5', chipBg: '#EAF0F8', soft: '#F4F6F9', footerBg: '#F5F7FA', lineSoft: '#E3E7EE', line: '#D9DEE7' },
    spring: { key: 'spring', kind: 'season', label: '봄', short: '봄', sub: '은은한 세이지·벚꽃', badge: '✦ SPRING',
      header: '#4F6F64', accent: '#C0707F', hMuted: '#D2DED8', hSub: '#DDE9E3', hBody: '#EAF2EE', hSub2: '#BFD2CA',
      hLine: '#6B8B7F', pageBg: '#F5F0F1', chipBg: '#EDF3EF', soft: '#F4F7F5', footerBg: '#F7F4F5', lineSoft: '#E3E4E1', line: '#D9DEDB' },
    summer: { key: 'summer', kind: 'season', label: '여름', short: '여름', sub: '시원한 오션·민트', badge: '✦ SUMMER',
      header: '#0B5B73', accent: '#128A8A', hMuted: '#BCE0E8', hSub: '#CDEAF0', hBody: '#E0F2F6', hSub2: '#A8D2DC',
      hLine: '#2A7A90', pageBg: '#EDF5F7', chipBg: '#E4F2F4', soft: '#F1F7F8', footerBg: '#F3F8F9', lineSoft: '#DDECEF', line: '#D4E4E8' },
    autumn: { key: 'autumn', kind: 'season', label: '가을', short: '가을', sub: '테라코타·앰버', badge: '✦ AUTUMN',
      header: '#7A4326', accent: '#C07A2C', hMuted: '#ECD3BF', hSub: '#F1DFCF', hBody: '#F7EAE0', hSub2: '#DDBFA6',
      hLine: '#9A5D3D', pageBg: '#F7F1EA', chipBg: '#F8EEE2', soft: '#F8F4EF', footerBg: '#F9F5F0', lineSoft: '#EFE5DA', line: '#E5D8CA' },
    winter: { key: 'winter', kind: 'season', label: '겨울', short: '겨울', sub: '슬레이트·눈꽃', badge: '❄ WINTER',
      header: '#2F4258', accent: '#4E7399', hMuted: '#C7D3E0', hSub: '#D7E1EC', hBody: '#E7EEF5', hSub2: '#B9C9DA',
      hLine: '#4A6079', pageBg: '#EEF1F6', chipBg: '#E9EEF5', soft: '#F4F6FA', footerBg: '#F5F7FA', lineSoft: '#E2E7EE', line: '#D7DEE8' },
    xmas: { key: 'xmas', kind: 'day', label: '크리스마스', short: '크리스마스', sub: '딥그린·버건디', window: '12/20~26', badge: '✦ SEASON’S GREETINGS',
      header: '#0F4A2E', accent: '#A32A35', hMuted: '#C2DBC9', hSub: '#D5E8DA', hBody: '#E6F2E9', hSub2: '#B2D0BF',
      hLine: '#2F6B4A', pageBg: '#F1F3EF', chipBg: '#EAF3EC', soft: '#F3F6F2', footerBg: '#F5F7F4', lineSoft: '#E2E8E2', line: '#D8DFD8' },
    newyear: { key: 'newyear', kind: 'day', label: '연말·신년', short: '연말·신년', sub: '딥네이비·골드', window: '12/27~1/10', badge: '✦ HAPPY NEW YEAR',
      header: '#14294A', accent: '#A9872F', hMuted: '#C6CEDF', hSub: '#D6DBE8', hBody: '#E7EAF3', hSub2: '#B6C0D6',
      hLine: '#35507A', pageBg: '#F3F1EB', chipBg: '#F3EEDF', soft: '#F6F4EE', footerBg: '#F7F5F0', lineSoft: '#E7E3D8', line: '#DDD7C8' },
    seollal: { key: 'seollal', kind: 'day', label: '설날', short: '설날', sub: '한지·담청·금', window: '음력 1/1 전후', badge: '✦ 새해 복 많이 받으세요',
      header: '#2F5D62', accent: '#A67C2E', hMuted: '#CCDCD9', hSub: '#D9E7E3', hBody: '#E8F1EE', hSub2: '#BCD3D0',
      hLine: '#4B7A7E', pageBg: '#F6F2E8', chipBg: '#F1EEE2', soft: '#F8F5EE', footerBg: '#F9F6F0', lineSoft: '#EAE4D6', line: '#E0D9C7' },
    chuseok: { key: 'chuseok', kind: 'day', label: '추석', short: '추석', sub: '밤하늘·골드·감색', window: '음력 8/15 전후', badge: '✦ 풍요로운 한가위 보내십시오',
      header: '#1E2A4A', accent: '#B98C2E', hMuted: '#CBD0E0', hSub: '#DADDE9', hBody: '#E9ECF3', hSub2: '#B9C0D8',
      hLine: '#3B496E', pageBg: '#F4F1EA', chipBg: '#F2EEE0', soft: '#F7F5EF', footerBg: '#F8F6F1', lineSoft: '#E9E4D8', line: '#DFD8C8' }
  };
  var SEASON_KEYS = ['base', 'spring', 'summer', 'autumn', 'winter'];
  var DAY_KEYS = ['xmas', 'newyear', 'seollal', 'chuseok'];
  /* 음력 설날(1/1)·추석(8/15) 양력 날짜 — 2025~2031 */
  var LUNAR = {
    2025: { seollal: '01-29', chuseok: '10-06' },
    2026: { seollal: '02-17', chuseok: '09-25' },
    2027: { seollal: '02-06', chuseok: '09-15' },
    2028: { seollal: '01-26', chuseok: '10-03' },
    2029: { seollal: '02-13', chuseok: '09-22' },
    2030: { seollal: '02-03', chuseok: '09-12' },
    2031: { seollal: '01-23', chuseok: '10-01' }
  };
  function dayDiff(k, md) {
    var p = md.split('-');
    return Math.round((Date.UTC(k.y, k.m - 1, k.d) - Date.UTC(k.y, +p[0] - 1, +p[1])) / 86400000);
  }
  function autoTheme() {
    var k = kstParts();
    if (k.m === 12 && k.d >= 20 && k.d <= 26) return 'xmas';
    if ((k.m === 12 && k.d >= 27) || (k.m === 1 && k.d <= 10)) return 'newyear';
    var l = LUNAR[k.y];
    if (l) {
      if (Math.abs(dayDiff(k, l.seollal)) <= 3) return 'seollal';
      if (Math.abs(dayDiff(k, l.chuseok)) <= 3) return 'chuseok';
    }
    if (k.m >= 3 && k.m <= 5) return 'spring';
    if (k.m >= 6 && k.m <= 8) return 'summer';
    if (k.m >= 9 && k.m <= 11) return 'autumn';
    return 'winter';
  }

  /* ── 기준색 → 테마 역할 ── */
  var ROLEMAP = {
    '00377B': 'header', 'AF2D37': 'accent', 'A9BDD8': 'hMuted', '9FB6D6': 'hSub', 'C9D6E8': 'hBody', '8FA9CB': 'hSub2',
    '2B5589': 'hLine', 'EEF1F5': 'pageBg', 'EAF0F8': 'chipBg', 'F4F6F9': 'soft', 'F5F7FA': 'footerBg', 'E3E7EE': 'lineSoft', 'D9DEE7': 'line'
  };
  var COLOR_RE = /#(00377B|AF2D37|A9BDD8|9FB6D6|C9D6E8|8FA9CB|2B5589|EEF1F5|EAF0F8|F4F6F9|F5F7FA|E3E7EE|D9DEE7)/gi;
  function applyTheme(html, th) {
    if (!th || th.key === 'base') return html;
    var out = html.replace(COLOR_RE, function (m, h) {
      var role = ROLEMAP[h.toUpperCase()];
      return (role && th[role]) ? th[role] : m;
    });
    if (th.badge) {
      var ribbon = '<tr><td style="padding:7px 34px;background-color:' + th.soft + ';border-bottom:1px solid ' + th.lineSoft +
        ';font-family:' + FONT + ';font-size:10px;letter-spacing:1.6px;color:' + th.accent + ';font-weight:bold;text-align:right;">' +
        esc(th.badge) + '</td></tr>';
      out = out.replace(/(<tr><td height="4"[^>]*>&nbsp;<\/td><\/tr>)/, '$1' + ribbon);
    }
    return out;
  }
  function stripSig(html) {
    return html.replace(/<!-- SIGNATURE -->[\s\S]*?(?=\s*<!-- FOOTER)/, '');
  }

  /* ── 공통 값 (프로파일 2-A 서명 원문 · 회사 표준 문구) ── */
  var COMMON = {
    SENDER_NAME: '권준오 JK Kwon',
    SENDER_TITLE: '상무, Managing Director',
    SENDER_EMAIL: 'jk@naikorea.com',
    SENDER_MOBILE: '+82 10 7731 4316',
    SENDER_OFFICE: '+82 2 508 1180',
    SENDER_FAX: '+82 2 508 1184',
    OFFICE_ADDRESS_EN: '10F Jung-Hun Bldg., 516 Teheran-ro, Gangnam-gu, Seoul, Korea',
    OFFICE_ADDRESS_KR: '서울시 강남구 테헤란로 516 정헌빌딩 10층',
    WEBSITE: 'www.naikorea.com',
    NAI_GLOBAL_DISCLAIMER: 'NAI Global is a leading global commercial real estate brokerage firm. NAI Global offices are leaders in their local markets and work in unison to provide clients with exceptional solutions to their commercial real estate needs. NAI Global has more than 325 offices strategically located throughout North America, Latin America, Europe, Africa and Asia Pacific, with over 5,800 local market professionals, managing in excess of 1.1 billion square feet of property and facilities. Annually, NAI Global completes in excess of $20 billion in commercial real estate transactions throughout the world.',
    CONFIDENTIALITY: '본 메일과 첨부자료는 수신인만을 위한 대외비 정보입니다. 사전 서면 동의 없이 제3자에게 공개·배포·복제할 수 없으며, 오발송된 경우 즉시 삭제하시고 발신인에게 알려 주시기 바랍니다.',
    DISCLAIMER: '본 자료의 수치는 매도인·매각주관사 제공자료와 공개 자료를 기준으로 하며, 투자에 관한 최종 판단과 책임은 투자자에게 있습니다.'
  };

  /* ── 템플릿별 편집 필드 ──  [key, label, type, span(1|2|3), cols]
     type: text | textarea | rows */
  var FIELDS = {
    classic_brief: [
      ['SUBJECT', '제목', 'text'],
      ['PREHEADER', '미리보기 문구 (제목 옆 안내)', 'text'],
      ['GREETING', '인사', 'text'],
      ['SELF_INTRO', '자기소개', 'text'],
      ['KICKER', '상단 캡션 (KICKER)', 'text'],
      ['DEAL_NAME', '딜 이름', 'text'],
      ['HEADLINE', '헤드라인', 'text'],
      ['HERO_LOC', '지역', 'text', 3],
      ['HERO_SIZE', '규모', 'text', 3],
      ['HERO_PRICE', '가격', 'text', 3],
      ['INTRO', '용건 (도입 문단)', 'textarea'],
      ['FACTS', '자산 개요 표', 'rows', null, [['label', '항목', '118px'], ['value', '내용', '1fr']]],
      ['FACTS_NOTE', '표 주석', 'text'],
      ['HIGHLIGHTS', '투자 포인트', 'rows', null, [['text', '포인트', '1fr']]],
      ['CTA_TITLE', '다음 단계 제목', 'text', 2],
      ['CTA', '다음 단계 문구', 'textarea']
    ],
    deal_cards: [
      ['SUBJECT', '제목', 'text'],
      ['PREHEADER', '미리보기 문구 (제목 옆 안내)', 'text'],
      ['GREETING', '인사', 'text'],
      ['SELF_INTRO', '자기소개', 'text'],
      ['INTRO', '용건 (도입 문단)', 'textarea'],
      ['SECTION_TITLE', '섹션 제목', 'text'],
      ['DEALS', '딜 카드', 'rows', null, [['no', 'No', '52px'], ['name', '딜 이름', '1.2fr'], ['tag', '태그', '1fr'], ['loc', '입지', '1fr'], ['size', '규모', '1fr'], ['tenancy', '임차 현황', '1fr'], ['price', '가격', '1fr'], ['note', '일정·비고', '1fr']]],
      ['CTA_TITLE', '다음 단계 제목', 'text', 2],
      ['CTA', '다음 단계 문구', 'textarea']
    ],
    deal_list: [
      ['SUBJECT', '제목', 'text'],
      ['PREHEADER', '미리보기 문구 (제목 옆 안내)', 'text'],
      ['GREETING', '인사', 'text'],
      ['SELF_INTRO', '자기소개', 'text'],
      ['EYEBROW', '상단 캡션', 'text', 2],
      ['LIST_TITLE', '리스트 제목', 'text'],
      ['LIST_SUBTITLE', '리스트 부제', 'text'],
      ['INTRO', '용건 (도입 문단)', 'textarea'],
      ['ROWS', '리스트 행', 'rows', null, [['no', 'No', '46px'], ['name', '딜명', '1.2fr'], ['area', '지역', '1fr'], ['size', '규모', '1fr'], ['size2', '규모2', '1fr'], ['price', '금액', '.8fr'], ['schedule', '일정', '.8fr'], ['status', '진행', '.8fr']]],
      ['TABLE_NOTE', '표 주석', 'text'],
      ['CTA_TITLE', '다음 단계 제목', 'text', 2],
      ['CTA', '다음 단계 문구', 'textarea']
    ],
    radar_alert: [
      ['SUBJECT', '제목', 'text'],
      ['PREHEADER', '미리보기 문구 (제목 옆 안내)', 'text'],
      ['GREETING', '인사', 'text'],
      ['SELF_INTRO', '자기소개', 'text'],
      ['EYEBROW', '상단 캡션', 'text', 2],
      ['KICKER', 'KICKER', 'text', 2],
      ['TITLE', '한 줄 제목', 'text'],
      ['SUBTITLE', '부제', 'text'],
      ['POINTS', '핵심 포인트', 'rows', null, [['text', '포인트', '1fr']]],
      ['CTA_TITLE', '문의 박스 제목', 'text', 2],
      ['CTA', '문의 문구', 'textarea'],
      ['CONTACT_LINE', '연락처 줄', 'text']
    ]
  };
  var LONGCOLS = { value: 1, text: 1, note: 1, tenancy: 1, size: 1 };

  var SELF_INTRO_DEF = 'NAI Korea 권준오 상무입니다.';
  var SELF_INTRO_DEF_D = 'NAI Korea 권준오 상무입니다. 간단히 소개드릴 건이 있어 짧게 정리했습니다.';
  var GREETING_DEF = '안녕하세요, {{RECIPIENT}},';

  /* ── 인사 프리셋 (바로 연말·새해 인사 메일로) ── */
  var PRESETS = {
    xmas: {
      label: '크리스마스 인사', tpl: 'radar_alert', theme: 'xmas',
      fields: {
        SUBJECT: '[NAI Korea] 성탄절 인사 드립니다',
        PREHEADER: '메리 크리스마스 — NAI Korea 권준오 상무',
        EYEBROW: 'WITH BEST WISHES',
        KICKER: 'SEASON’S GREETINGS  |  2026',
        TITLE: '성탄절 인사를 드립니다',
        SUBTITLE: '한 해 동안 보여 주신 관심과 신뢰에 감사드립니다',
        POINTS: [
          { text: '2026년 한 해 함께해 주셔서 감사합니다.' },
          { text: '남은 연말 따뜻하고 평안하게 보내시기 바랍니다.' },
          { text: '2027년에도 좋은 기회로 자주 뵙겠습니다.' }
        ],
        CTA_TITLE: '감사 인사',
        CTA: '연휴 기간 편히 쉬시고, 새해에 건강한 모습으로 뵙겠습니다.',
        CONTACT_LINE: 'NAI Korea 권준오 상무 · jk@naikorea.com · Mobile +82 10 7731 4316',
        SELF_INTRO: 'NAI Korea 권준오 상무입니다.',
        GREETING: GREETING_DEF
      }
    },
    newyear: {
      label: '연말·신년 인사', tpl: 'radar_alert', theme: 'newyear',
      fields: {
        SUBJECT: '[NAI Korea] 새해 인사 드립니다',
        PREHEADER: '2027년 새해 복 많이 받으세요 — NAI Korea 권준오 상무',
        EYEBROW: 'HAPPY NEW YEAR 2027',
        KICKER: 'HAPPY NEW YEAR  |  2027',
        TITLE: '새해 인사를 드립니다',
        SUBTITLE: '2026년 한 해 감사드리며, 2027년에도 좋은 인연 이어가겠습니다',
        POINTS: [
          { text: '2026년 한 해 보내주신 관심과 신뢰에 감사드립니다.' },
          { text: '2027년에도 좋은 물건과 기회로 자주 뵙겠습니다.' },
          { text: '새해 복 많이 받으시고, 하시는 사업이 번창하시길 바랍니다.' }
        ],
        CTA_TITLE: '새해 인사',
        CTA: '2027년에도 변함없는 신뢰로 보답하겠습니다. 새해에도 건강하고 뜻깊은 한 해 되시기 바랍니다.',
        CONTACT_LINE: 'NAI Korea 권준오 상무 · jk@naikorea.com · Mobile +82 10 7731 4316',
        SELF_INTRO: 'NAI Korea 권준오 상무입니다.',
        GREETING: GREETING_DEF
      }
    }
  };

  /* ── 저장소 ── */
  function loadDB() {
    var d = { groups: [], log: [] };
    try {
      var o = JSON.parse(localStorage.getItem(LSK) || 'null');
      if (o && typeof o === 'object') {
        if (Array.isArray(o.groups)) d.groups = o.groups;
        if (Array.isArray(o.log)) d.log = o.log;
      }
    } catch (e) { /* noop */ }
    return d;
  }
  function saveDB() { try { localStorage.setItem(LSK, JSON.stringify(DB)); } catch (e) { /* noop */ } }

  var DB = loadDB();
  var TPL = {}, PREPL = {}, TPL_ORDER = [];

  function initTpl() {
    var src = window.NAI_MAIL_TEMPLATES;
    if (!src || !src.templates || !src.templates.length) return false;
    src.templates.forEach(function (t) {
      TPL[t.id] = t;
      TPL_ORDER.push(t.id);
      var h = t.html;
      /* 인사줄·자기소개줄을 편집 가능한 자리표시자로 바꿉니다(원본 템플릿 파일은 그대로 둡니다). */
      h = h.replace(/<p style="margin:0 0 2px 0;">안녕하세요,\s*\{\{RECIPIENT\}\},<\/p>/, '<p style="margin:0 0 2px 0;">{{GREETING_LINE}}</p>');
      h = h.replace(/<p style="margin:0 0 (\d+)px 0;">NAI Korea 권준오 상무입니다\.[^<]*<\/p>/, '<p style="margin:0 0 $1px 0;">{{SELF_INTRO}}</p>');
      PREPL[t.id] = h;
    });
    return TPL_ORDER.length > 0;
  }
  initTpl();

  /* ── 상태 ── */
  var S = {
    tab: 'compose',
    tpl: 'classic_brief',
    theme: '',          /* '' = 자동(오늘 기준) */
    sig: true,
    drafts: {},
    queue: [], qi: 0, qst: {}, group: ''
  };
  var GED = null;        /* group editor */
  var GQ = { q: '', kind: 'ALL' };
  var GRES = [];         /* group search result cache */
  var LOGF = { st: 'ALL', q: '' };
  var root = null, gqT = null, lqT = null, prevT = null;

  function HOOKS() { return window.JKCM_MAIL_HOOKS || {}; }
  function isTeam() {
    if (/(\?|&)view=team/.test(location.search)) return true;
    /* 2026-12-25 — 관리자 「일반 모드」 미리보기 중에도 팀 열람 모드와 같게 막습니다. */
    try { if (sessionStorage.getItem('jkcm_preview_member') === '1') return true; } catch (e0) { /* noop */ }
    try {
      var s = JSON.parse(localStorage.getItem('jkcm:session:v1') || 'null');
      if (s && s.role === 'member') return true;
    } catch (e) { /* noop */ }
    try { var h = HOOKS(); if (h.isTeam && h.isTeam()) return true; } catch (e2) { /* noop */ }
    return false;
  }
  function mailOf(own, n) {
    try { var h = HOOKS(); if (h.mailOf) return h.mailOf(own, n) || ''; } catch (e) { /* noop */ }
    return '';
  }

  /* ── 수신자 표기: 이름 + 직급 + '님' ── */
  function titleOf(t) { return String(t || '').split(/[\/,·|]/)[0].trim(); }
  function rcptLabel(r) {
    if (!r) return '대표님';
    var n = String(r.n || '').trim(), t = titleOf(r.t);
    if (n && /님$/.test(n)) return n;
    if (n && t) return n + ' ' + t + '님';
    if (n) return n + '님';
    if (t) return t + '님';
    return '대표님';
  }
  function tok(s, r) {
    s = String(s == null ? '' : s);
    var label = rcptLabel(r), name = r ? (r.n || '') : '', title = r ? titleOf(r.t) : '';
    var comp = r ? (r.own || '') : '', mail = r ? (r.e || '') : '';
    return s.replace(/\{\{RECIPIENT\}\}/g, label).replace(/\{\{NAME\}\}/g, name).replace(/\{\{TITLE\}\}/g, title)
      .replace(/\{\{COMPANY\}\}/g, comp).replace(/\{\{EMAIL\}\}/g, mail)
      .replace(/\{호칭\}/g, label).replace(/\{이름\}/g, name).replace(/\{직급\}/g, title).replace(/\{회사\}/g, comp);
  }
  function blankRec() { return { own: '', n: '', t: '', dept: '', e: '', group: '직접 선택' }; }
  function curRecipient() { return S.queue[S.qi] || null; }
  function themeKey() { return S.theme || autoTheme(); }

  function draftOf(tpl) {
    if (S.drafts[tpl]) return S.drafts[tpl];
    var t = TPL[tpl] || { default_data: {} };
    var src = t.default_data || {}, d = {};
    Object.keys(src).forEach(function (k) { d[k] = clone(src[k]); });
    d.GREETING = GREETING_DEF;
    d.SELF_INTRO = tpl === 'radar_alert' ? SELF_INTRO_DEF_D : SELF_INTRO_DEF;
    S.drafts[tpl] = d;
    return d;
  }

  function buildHTML(opts) {
    var tplId = S.tpl, t = TPL[tplId], d0 = draftOf(tplId);
    if (!t || !window.NAIMailTemplates) return '<p>템플릿을 불러오지 못했습니다.</p>';
    var r = curRecipient();
    var data = {};
    Object.keys(COMMON).forEach(function (k) { data[k] = COMMON[k]; });
    data.DATE = todayStr();
    data.COPYRIGHT = '© ' + kstParts().y + ' NAI Korea. All rights reserved.';
    data.SUBJECT = tok(d0.SUBJECT || '', r);
    data.PREHEADER = tok(d0.PREHEADER || '', r);
    data.RECIPIENT = rcptLabel(r);
    data.GREETING_LINE = tok(d0.GREETING || GREETING_DEF, r);
    data.SELF_INTRO = tok(d0.SELF_INTRO || SELF_INTRO_DEF, r);
    data.LOGO_WHITE = opts && opts.abs ? ABS_W : REL_W;
    data.LOGO_DARK = opts && opts.abs ? ABS_D : REL_D;
    (FIELDS[tplId] || []).forEach(function (f) {
      var k = f[0];
      if (k === 'SUBJECT' || k === 'PREHEADER' || k === 'GREETING' || k === 'SELF_INTRO') return;
      var v = d0[k];
      if (Array.isArray(v)) {
        var arr = v.map(function (row) {
          var o = {};
          Object.keys(row).forEach(function (rk) { o[rk] = tok(row[rk], r); });
          return o;
        });
        if (tplId === 'deal_list' && k === 'ROWS') arr.forEach(function (o, i) { o.bg = i % 2 ? '#FAFBFD' : '#FFFFFF'; });
        data[k] = arr;
      } else if (v != null) {
        data[k] = tok(v, r);
      }
    });
    var html = window.NAIMailTemplates.render(PREPL[tplId], data);
    html = applyTheme(html, THEMES[themeKey()]);
    if (!S.sig) html = stripSig(html);
    return html;
  }
  function toPlain(html) {
    var s = String(html || '');
    s = s.replace(/<head[\s\S]*?<\/head>/i, '').replace(/<style[\s\S]*?<\/style>/gi, '');
    s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|h\d|li)>/gi, '\n').replace(/<\/td>/gi, '  ');
    s = s.replace(/<[^>]+>/g, '');
    try { var ta = document.createElement('textarea'); ta.innerHTML = s; s = ta.value; } catch (e) { /* noop */ }
    return s.replace(/\n{3,}/g, '\n\n').replace(/[ \t]+\n/g, '\n').trim();
  }

  /* ── 모달 ── */
  function onKey(e) { if (e.key === 'Escape' && root) { e.stopPropagation(); close(); } }
  function close() {
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null;
    document.removeEventListener('keydown', onKey, true);
  }
  function blockMsg() {
    close();
    var d = document.createElement('div');
    d.className = 'mm-modal'; d.id = 'jkMailModal';
    d.innerHTML = '<div class="mm-card mm-block" role="dialog" aria-modal="true" aria-label="메일 발송기 사용 불가">' +
      '<div class="mm-head"><strong>✉ 캐마 투자자 메일 발송기</strong><button class="mm-x" type="button" aria-label="닫기">×</button></div>' +
      '<p class="mm-blockmsg">팀 열람 모드에서는 사용할 수 없습니다.<br>메일 발송기·발송 로그·이메일 주소는 관리자 전용입니다.</p></div>';
    document.body.appendChild(d);
    d.addEventListener('click', function (e) { if (e.target === d || (e.target.closest && e.target.closest('.mm-x'))) { if (d.parentNode) d.parentNode.removeChild(d); } });
  }
  function mount() {
    close();
    root = document.createElement('div');
    root.className = 'mm-modal'; root.id = 'jkMailModal';
    root.innerHTML = '<div class="mm-card" role="dialog" aria-modal="true" aria-label="캐마 투자자 메일 발송기">' +
      '<div class="mm-head"><strong>✉ 캐마 투자자 메일 발송기</strong>' +
      '<span class="mm-sub">NAI Korea 레이아웃 4종 · 계절·특별일 테마 · 수신자별 개별 메일 · 네이버웍스 서식 복사 · 발송 로그 (관리자 전용)</span>' +
      '<div class="mm-tabs"><button type="button" data-mmtab="compose">작성</button><button type="button" data-mmtab="groups">수신자 그룹</button><button type="button" data-mmtab="log">발송 로그</button></div>' +
      '<button class="mm-x" type="button" aria-label="닫기">×</button></div>' +
      '<div class="mm-body" id="mmBody"></div></div>';
    document.body.appendChild(root);
    root.addEventListener('click', onClick);
    root.addEventListener('input', onInput);
    root.addEventListener('change', onChange);
    document.addEventListener('keydown', onKey, true);
    renderTab();
  }

  function composeHTML() {
    var th = THEMES[themeKey()], auto = autoTheme(), eff = themeKey();
    var h = '';
    if (S.queue.length > 1 || S.group) h += '<div id="mmQueueHost">' + queueHTML() + '</div>';
    else h += '<div id="mmQueueHost"></div>';
    h += '<div class="mm-opts">' +
      '<div class="mm-optrow"><span class="k">레이아웃</span>' + TPL_ORDER.map(function (id) {
        var t = TPL[id];
        return '<button type="button" class="mm-tpl' + (S.tpl === id ? ' on' : '') + '" data-mmtpl="' + esc(id) + '" title="' + esc(t.description || '') + '"><b>' + esc(t.code) + '</b><span>' + esc(String(t.name || '').replace(/^[A-D]안\s*·\s*/, '')) + '</span></button>';
      }).join('') + '<span class="mm-auto">' + esc((TPL[S.tpl] || {}).use_when || '') + '</span></div>' +
      '<div class="mm-optrow"><span class="k">계절 테마</span>' + SEASON_KEYS.map(function (k) {
        return '<button type="button" class="mm-chip' + (eff === k ? ' on' : '') + '" data-mmseason="' + k + '" title="' + esc(THEMES[k].sub) + '">' + esc(THEMES[k].short) + '</button>';
      }).join('') + '<span class="mm-auto">' + (eff === 'base' ? '기본 NAI 네이비' : esc(THEMES[eff].sub)) + '</span></div>' +
      '<div class="mm-optrow"><span class="k">특정일</span>' + DAY_KEYS.map(function (k) {
        return '<button type="button" class="mm-chip' + (eff === k ? ' on' : '') + '" data-mmday="' + k + '" title="' + esc(THEMES[k].sub + ' · ' + (THEMES[k].window || '')) + '">' + esc(THEMES[k].short) + '</button>';
      }).join('') +
      '<button type="button" class="mm-chip' + (S.theme ? '' : ' auto-on') + '" data-mmthemeauto="1" title="오늘 날짜 기준 자동 선택으로 돌리기">자동</button>' +
      '<span class="mm-auto">오늘(' + esc(mdToday()) + ') 자동: <b>' + esc(THEMES[auto].label) + '</b>' + (S.theme ? ' · 수동: ' + esc(th.label) : ' · 자동 선택됨') + '</span></div>' +
      '<div class="mm-optrow"><span class="k">인사 프리셋</span>' +
      '<button type="button" class="mm-chip" data-mmpreset="xmas">✦ 크리스마스 인사</button>' +
      '<button type="button" class="mm-chip" data-mmpreset="newyear">✦ 연말·신년 인사</button>' +
      '<span class="mm-auto">누르면 인사 전용 문구·테마(D안 레이아웃)가 채워집니다</span></div>' +
      '<div class="mm-optrow"><span class="k">서명</span>' +
      '<button type="button" class="mm-chip' + (S.sig ? ' on' : '') + '" data-mmsig="1">서명 포함</button>' +
      '<button type="button" class="mm-chip' + (!S.sig ? ' on' : '') + '" data-mmsig="0">네이버웍스 자동서명 사용(제외)</button>' +
      '<span class="mm-auto">네이버웍스에 서명이 이미 붙어 있으면 「제외」 — 두 번 들어가지 않게</span></div>' +
      '</div>';
    h += '<div class="mm-split"><div class="mm-edit">' + editHTML() + '</div>' +
      '<div class="mm-prev"><div class="mm-prev-h"><b>미리보기</b><span id="mmPrevLabel">' + esc((TPL[S.tpl] || {}).label || '') + ' · ' + esc(th.label) + (S.sig ? ' · 서명 포함' : ' · 서명 제외') + '</span></div>' +
      '<iframe id="mmPrev" title="메일 미리보기" sandbox=""></iframe></div></div>';
    return h;
  }

  function queueHTML() {
    if (!(S.queue.length > 1 || S.group) || !S.queue.length) return '';
    var r = curRecipient() || {};
    var st = S.qst[S.qi] || '';
    return '<div class="mm-queue" id="mmQueue">' +
      '<button type="button" class="mm-qbtn" data-mmqprev="1"' + (S.qi <= 0 ? ' disabled' : '') + '>◀</button>' +
      '<span class="mm-qpos"><b>' + (S.qi + 1) + '</b> / ' + S.queue.length + '</span>' +
      '<span class="mm-qwho"><b>' + esc(rcptLabel(r)) + '</b>' + (r.own ? ' · ' + esc(r.own) : '') +
      (st ? ' <span class="mm-st st-' + stCls(st) + '">' + esc(st) + '</span>' : '') + '</span>' +
      '<span class="mm-qgrp">' + (S.group ? '그룹: ' + esc(S.group) : '개별 선택') + ' · 수신자별 개별 메일</span>' +
      '<span class="mm-sp"></span><span class="mm-qdots">' + S.queue.map(function (q, i) {
        var qs = S.qst[i] || '';
        return '<button type="button" class="mm-qdot' + (i === S.qi ? ' on' : '') + (qs ? ' ' + stCls(qs) : '') + '" data-mmqgo="' + i + '" title="' + esc(rcptLabel(q) + (qs ? ' · ' + qs : '')) + '">' + (i + 1) + '</button>';
      }).join('') + '</span>' +
      '<button type="button" class="mm-qbtn" data-mmqnext="1"' + (S.qi >= S.queue.length - 1 ? ' disabled' : '') + '>▶</button></div>';
  }

  function editHTML() {
    var r = curRecipient(), d = draftOf(S.tpl), specs = FIELDS[S.tpl] || [];
    var h = '<div class="mm-recip"><div class="mm-recip-l"><span class="mm-rk">받는 사람 호칭 (자동 표기)</span><b id="mmRcptLabel">' + esc(rcptLabel(r)) + '</b>' +
      (r && r.own ? '<span class="mm-rsub">' + esc(r.own) + (r.t ? ' · ' + esc(r.t) : '') + (r.dept ? ' · ' + esc(r.dept) : '') + '</span>'
        : '<span class="mm-rsub">담당자를 고르거나 아래 이메일을 직접 적으십시오.</span>') + '</div>' +
      '<label class="mm-fld mm-mailf"><span>받는 사람 이메일 (이 창에서만 표시)</span><input type="email" id="mmTo" data-mmqmail="1" placeholder="name@company.com" value="' + esc(r ? (r.e || '') : '') + '"></label></div>';
    h += '<p class="mm-tokhint">본문 어디든 <code>{{RECIPIENT}}</code> → <b>' + esc(rcptLabel(r)) + '</b> · <code>{{NAME}}</code> 이름 · <code>{{TITLE}}</code> 직급 · <code>{{COMPANY}}</code> 회사 로 자동 치환됩니다.</p>';
    h += '<div class="mm-fields">' + specs.map(fieldHTML).join('') + '</div>';
    h += '<div class="mm-actions">' +
      '<button type="button" class="mm-btn pri" id="mmCopy" data-mmaction="copy">📋 HTML 서식 복사</button>' +
      '<button type="button" class="mm-btn" id="mmOpenNW" data-mmaction="open">네이버웍스 열기 ↗</button>' +
      '<button type="button" class="mm-btn sec" id="mmSent" data-mmaction="sent">✓ 발송 완료 표시</button>' +
      '<button type="button" class="mm-btn sec" id="mmHold" data-mmaction="hold">보류</button>' +
      '<button type="button" class="mm-btn sec" id="mmMailto" data-mmaction="mailto" title="HTML을 보낼 수 없는 경우 보조용">mailto 보조</button>' +
      '</div><div class="mm-msg" id="mmMsg"></div>' +
      '<p class="mm-note">실제 발송은 네이버웍스 작성창에서 직접 합니다 — 이 화면은 자동으로 메일을 보내지 않습니다. 「HTML 서식 복사」 → 네이버웍스 새 메일 본문에 붙여넣기(Ctrl+V) → 받는 사람·제목 확인 후 발송 → 「발송 완료 표시」. 발송 완료를 누르면 로그에 남고 다음 수신자로 넘어갑니다.</p>';
    return h;
  }

  function fieldHTML(f) {
    var d = draftOf(S.tpl), k = f[0], label = f[1], type = f[2], span = f[3] || 1, cols = f[4];
    if (type === 'rows') {
      var arr = d[k] || [];
      var tcol = cols.map(function (c) { return c[2]; }).join(' ');
      var h = '<div class="mm-rows" data-mmrows="' + esc(k) + '"><div class="mm-rows-h"><span>' + esc(label) + ' <em>' + arr.length + '개</em></span>' +
        '<button type="button" class="mm-mini" data-mmrowadd="' + esc(k) + '">＋ 추가</button></div>';
      arr.forEach(function (row, i) {
        h += '<div class="mm-row"><div class="mm-row-top"><span class="mm-rn">' + (i + 1) + '</span><span class="mm-rbtns">' +
          '<button type="button" class="mm-mini" data-mmrowup="' + esc(k) + '|' + i + '" title="위로">↑</button>' +
          '<button type="button" class="mm-mini" data-mmrowdown="' + esc(k) + '|' + i + '" title="아래로">↓</button>' +
          '<button type="button" class="mm-mini" data-mmrowdel="' + esc(k) + '|' + i + '" title="삭제">✕</button></span></div>' +
          '<div class="mm-rowgrid" style="grid-template-columns:' + tcol + '">';
        cols.forEach(function (c) {
          var val = row[c[0]] == null ? '' : row[c[0]];
          h += LONGCOLS[c[0]]
            ? '<label class="mm-fld sm"><span>' + esc(c[1]) + '</span><textarea rows="2" data-mmrowf="' + esc(k) + '|' + i + '|' + esc(c[0]) + '">' + esc(val) + '</textarea></label>'
            : '<label class="mm-fld sm"><span>' + esc(c[1]) + '</span><input type="text" data-mmrowf="' + esc(k) + '|' + i + '|' + esc(c[0]) + '" value="' + esc(val) + '"></label>';
        });
        h += '</div></div>';
      });
      h += '</div>';
      return h;
    }
    var cls = span === 3 ? ' third' : (span === 2 ? ' half' : '');
    var v = d[k] == null ? '' : d[k];
    if (type === 'textarea') {
      return '<label class="mm-fld' + cls + '"><span>' + esc(label) + '</span><textarea rows="3" data-mmf="' + esc(k) + '">' + esc(v) + '</textarea></label>';
    }
    return '<label class="mm-fld' + cls + '"><span>' + esc(label) + '</span><input type="text" id="mmF_' + esc(k) + '" data-mmf="' + esc(k) + '" value="' + esc(v) + '"></label>';
  }

  function stCls(st) { return st === '발송 완료' ? 'sent' : st === '보류' ? 'hold' : st === '복사됨' ? 'copy' : st === '열림' ? 'open' : 'hold'; }

  /* ── 미리보기 ── */
  function paintPreview() {
    var fr = $('#mmPrev');
    if (!fr) return;
    var html;
    try { html = buildHTML({ abs: false }); } catch (e) { html = '<p style="font-family:sans-serif;padding:16px;color:#a33">미리보기 오류: ' + esc(e.message) + '</p>'; }
    fr.srcdoc = html;
    var lab = $('#mmPrevLabel');
    if (lab) lab.textContent = (TPL[S.tpl] || {}).label + ' · ' + THEMES[themeKey()].label + (S.sig ? ' · 서명 포함' : ' · 서명 제외');
  }
  function markPreview() { clearTimeout(prevT); prevT = setTimeout(paintPreview, 120); }

  /* ── 탭 렌더 ── */
  function renderTab() {
    if (!root) return;
    var body = $('#mmBody', root);
    if (!body) return;
    $$('.mm-tabs button', root).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-mmtab') === S.tab); });
    if (S.tab === 'compose') {
      body.innerHTML = composeHTML();
      paintPreview();
      doLookupCurrent();
    } else if (S.tab === 'groups') {
      body.innerHTML = GED ? editorHTML() : groupsHTML();
      if (GED) paintGroupResults();
    } else {
      body.innerHTML = logHTML();
    }
  }
  function paintQueue() {
    var host = $('#mmQueueHost');
    if (host) host.innerHTML = (S.queue.length > 1 || S.group) ? queueHTML() : '';
  }
  function setMsg(t) { var el = $('#mmMsg'); if (el) el.textContent = t || ''; }

  /* ── 수신자 큐 ── */
  function doLookupCurrent() {
    var r = curRecipient();
    if (!r || r.e || !r.own || !r.n) return;
    var h = HOOKS();
    if (!h.lookupMail) return;
    var qi = S.qi;
    try {
      h.lookupMail(r.own, r.n).then(function (m) {
        if (!m || !S.queue[qi]) return;
        S.queue[qi].e = m;
        if (S.qi === qi) { var inp = $('#mmTo'); if (inp && !inp.value) inp.value = m; }
      }).catch(function () { /* noop */ });
    } catch (e) { /* noop */ }
  }
  function qSwitch(i) {
    if (i < 0 || i >= S.queue.length) return;
    S.qi = i; renderTab();
  }
  function nextPending() {
    for (var k = 1; k <= S.queue.length; k++) {
      var j = (S.qi + k) % S.queue.length;
      if (S.qst[j] !== '발송 완료') return j;
    }
    return -1;
  }
  function markQ(st) { S.qst[S.qi] = st; paintQueue(); }

  function addLog(status, action) {
    var r = curRecipient(), d = draftOf(S.tpl), th = THEMES[themeKey()];
    DB.log = DB.log || [];
    DB.log.push({
      id: 'l' + Date.now() + Math.floor(Math.random() * 1000),
      at: kstNow(),
      name: r ? (r.n || '') : '', title: r ? titleOf(r.t) : '', company: r ? (r.own || '') : '',
      email: r ? (r.e || '') : '', group: (r && r.group) || S.group || '직접 선택',
      subject: tok(d.SUBJECT || '', r), tpl: S.tpl, tplName: (TPL[S.tpl] || {}).name || '',
      theme: themeKey(), themeLabel: th.label, sig: S.sig ? 1 : 0, status: status, action: action
    });
    if (DB.log.length > 3000) DB.log = DB.log.slice(-3000);
    saveDB();
  }

  function copyRich(html, plain) {
    return new Promise(function (resolve) {
      function fallback() {
        try {
          var box = document.createElement('div');
          box.setAttribute('contenteditable', 'true');
          box.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none;';
          box.innerHTML = html;
          document.body.appendChild(box);
          var range = document.createRange(); range.selectNodeContents(box);
          var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
          var ok = document.execCommand('copy');
          sel.removeAllRanges(); document.body.removeChild(box);
          resolve(!!ok);
        } catch (e) { resolve(false); }
      }
      try {
        if (navigator.clipboard && typeof window.ClipboardItem === 'function' && typeof Blob === 'function') {
          var item = new ClipboardItem({
            'text/html': new Blob([html], { type: 'text/html' }),
            'text/plain': new Blob([plain], { type: 'text/plain' })
          });
          navigator.clipboard.write([item]).then(function () { resolve(true); }).catch(function () { fallback(); });
        } else fallback();
      } catch (e) { fallback(); }
    });
  }

  function doAction(act) {
    if (act === 'copy') {
      var html = buildHTML({ abs: true });
      copyRich(html, toPlain(html)).then(function (ok) {
        if (ok) {
          setMsg('✅ HTML 서식 복사 완료 — 네이버웍스 새 메일 본문에 붙여넣기(Ctrl+V) 하십시오.');
          addLog('복사됨', '복사'); markQ('복사됨');
        } else {
          setMsg('⚠ 복사에 실패했습니다. 브라우저 클립보드 권한을 확인하거나 미리보기에서 복사하십시오.');
        }
      });
      return;
    }
    if (act === 'open') {
      var w = window.open(NW_URL, '_blank', 'noopener');
      setMsg('네이버웍스 메일을 새 탭에서 열었습니다. 새 메일을 눌러 본문에 붙여넣으십시오.' + (w ? '' : ' (새 탭이 막히면 ' + NW_URL + ' 를 직접 여십시오)'));
      addLog('열림', '열기'); markQ('열림');
      return;
    }
    if (act === 'sent') {
      var lbl = rcptLabel(curRecipient());
      addLog('발송 완료', '발송 완료 표시'); markQ('발송 완료');
      var nxt = S.queue.length > 1 ? nextPending() : -1;
      if (nxt >= 0) { setMsg('✓ ' + lbl + ' — 발송 완료로 기록했습니다. 다음 수신자로 넘어갑니다.'); S.qi = nxt; renderTab(); }
      else setMsg('✓ ' + lbl + ' — 발송 완료로 기록했습니다.');
      return;
    }
    if (act === 'hold') {
      addLog('보류', '보류'); markQ('보류'); setMsg('보류로 기록했습니다.');
      return;
    }
    if (act === 'mailto') {
      var r = curRecipient(), subj = tok(draftOf(S.tpl).SUBJECT || '', r);
      var url = 'mailto:' + encodeURIComponent(r && r.e ? r.e : '').replace(/%40/g, '@') +
        '?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(toPlain(buildHTML({ abs: false })));
      addLog('열림', 'mailto'); markQ('열림');
      location.href = url;
      return;
    }
  }

  /* ── 행 편집 ── */
  function rowOp(op, spec) {
    var p = spec.split('|'), k = p[0], i = parseInt(p[1], 10), arr = draftOf(S.tpl)[k] || [];
    if (op === 'del') {
      if (arr.length <= 1) { setMsg('행이 하나만 남아 지울 수 없습니다.'); return; }
      arr.splice(i, 1);
    } else if (op === 'up' && i > 0) {
      var a = arr.splice(i, 1)[0]; arr.splice(i - 1, 0, a);
    } else if (op === 'down' && i < arr.length - 1) {
      var b = arr.splice(i, 1)[0]; arr.splice(i + 1, 0, b);
    }
    draftOf(S.tpl)[k] = arr;
    renderTab();
  }
  function rowAdd(k) {
    var spec = (FIELDS[S.tpl] || []).filter(function (f) { return f[0] === k; })[0];
    if (!spec || !spec[4]) return;
    var row = {};
    spec[4].forEach(function (c) { row[c[0]] = ''; });
    var arr = draftOf(S.tpl)[k] || [];
    arr.push(row);
    if (k === 'ROWS' || k === 'DEALS') row.no = pad2(arr.length);
    draftOf(S.tpl)[k] = arr;
    renderTab();
    var rowsEl = $$('.mm-rows[data-mmrows="' + k + '"] .mm-row');
    if (rowsEl.length) rowsEl[rowsEl.length - 1].scrollIntoView({ block: 'nearest' });
  }

  function applyPreset(pr) {
    var p = PRESETS[pr];
    if (!p) return;
    S.tpl = p.tpl;
    var d = draftOf(p.tpl);
    Object.keys(p.fields).forEach(function (k) { d[k] = clone(p.fields[k]); });
    S.theme = p.theme;
    S.tab = 'compose';
    renderTab();
    setMsg('「' + p.label + '」 프리셋을 넣었습니다. 받는 사람에게 맞게 문구를 다듬어 보십시오.');
  }

  /* ── 그룹 ── */
  function contacts() {
    /* 사내 세션에서 서버 이메일이 붙기 전에 열렸을 수 있어 캐시하지 않고 매번 읽습니다(3천여 건, 가볍습니다). */
    var h = HOOKS();
    try { return (h.contacts && h.contacts()) || []; } catch (e) { return []; }
  }
  function findGroup(id) { return DB.groups.filter(function (g) { return g.id === id; })[0] || null; }
  function groupsHTML() {
    var h = '<div class="mm-ghead"><button type="button" class="mm-btn pri" id="mmGroupNew" data-mmgrpnew="1">＋ 새 그룹 만들기</button>' +
      '<span class="mm-auto">고객 담당자(이름·직급·회사)를 묶어 두면, 그룹으로 메일을 보낼 때 수신자마다 <b>개별 메일</b>로 이름·직급이 자동 치환됩니다(CC 일괄 아님).</span></div>';
    if (!DB.groups.length) {
      h += '<p class="mm-empty">아직 만든 그룹이 없습니다. 「새 그룹 만들기」로 담당자를 골라 보십시오. 예: AMC·운용사 / 자주 연락하는 파트너</p>';
    } else {
      h += '<div class="mm-glist">' + DB.groups.map(function (g) {
        return '<div class="mm-gcard" data-mmgrp="' + esc(g.id) + '">' +
          '<div class="mm-gc-top"><b>' + esc(g.name) + '</b><span class="mm-gc-n">' + g.members.length + '명</span></div>' +
          '<div class="mm-gc-mem">' + (g.members.slice(0, 4).map(function (m) { return esc(rcptLabel(m)); }).join(' · ') || '담당자 없음') +
          (g.members.length > 4 ? ' 외 ' + (g.members.length - 4) + '명' : '') + '</div>' +
          '<div class="mm-gc-btns"><button type="button" class="mm-btn pri sm2" data-mmgrpuse="' + esc(g.id) + '">이 그룹으로 메일 작성</button>' +
          '<button type="button" class="mm-btn sec sm2" data-mmgrpedit="' + esc(g.id) + '">편집</button>' +
          '<button type="button" class="mm-btn sec sm2" data-mmgrpdel="' + esc(g.id) + '">삭제</button></div></div>';
      }).join('') + '</div>';
    }
    h += '<p class="mm-note">그룹과 발송 로그는 이 브라우저(localStorage)에만 저장됩니다. 담당자 이메일은 서버에서 받은 사내 세션 값이 있을 때만 자동으로 채워집니다.</p>';
    return h;
  }
  function editorHTML() {
    var members = GED.members || [];
    var h = '<div class="mm-gedit"><div class="mm-gedit-top"><button type="button" class="mm-btn sec sm2" data-mmgrpcancel="1">← 그룹 목록</button>' +
      '<span class="mm-auto">' + (GED.id ? '그룹 편집' : '새 그룹 만들기') + '</span></div>' +
      '<label class="mm-fld"><span>그룹 이름</span><input type="text" id="mmgName" data-mmgname="1" placeholder="예: AMC·운용사 / 자주 연락하는 파트너" value="' + esc(GED.name || '') + '"></label>' +
      '<div class="mm-gedit-cols"><div class="mm-gedit-l"><div class="mm-rows-h"><span>이 그룹의 수신자 <em id="mmgCount">' + members.length + '명</em></span></div>';
    if (members.length) {
      h += '<div class="mm-gmemlist" id="mmgMemList">' + members.map(function (m, i) {
        return '<div class="mm-gmem"><span class="mm-gm-who"><b>' + esc(rcptLabel(m)) + '</b><span class="mm-gm-sub">' +
          esc([m.own, m.t, m.dept].filter(Boolean).join(' · ')) + (m.e ? ' · ' + esc(m.e) : '') + '</span></span>' +
          '<button type="button" class="mm-mini" data-mmgmemdel="' + i + '" title="빼기">✕</button></div>';
      }).join('') + '</div>';
    } else {
      h += '<p class="mm-empty">아직 담은 담당자가 없습니다. 오른쪽에서 담당자를 골라 담으십시오.</p>';
    }
    h += '</div><div class="mm-gedit-r"><div class="mm-rows-h"><span>담당자 찾기</span><em>이름·직급·회사·부서</em></div>' +
      '<div class="mm-gpick"><input type="search" id="mmgLook" data-mmglook="1" placeholder="이름·회사·부서 검색" value="' + esc(GQ.q) + '">' +
      '<select id="mmgKind" data-mmgkind="1">' + [['ALL', '전체'], ['amc', '자산운용사'], ['reit', '리츠운용'], ['trust', '신탁'], ['pe', 'PE·투자사'], ['other', '기타']].map(function (x) {
        return '<option value="' + x[0] + '"' + (GQ.kind === x[0] ? ' selected' : '') + '>' + x[1] + '</option>';
      }).join('') + '</select></div>' +
      '<div class="mm-gres" id="mmgRes"></div>' +
      '<div class="mm-manual"><div class="mm-rows-h"><span>직접 입력으로 추가</span><em>명부에 없는 사람</em></div>' +
      '<div class="mm-rowgrid" style="grid-template-columns:1fr 1fr 1fr 1.3fr">' +
      '<label class="mm-fld sm"><span>이름</span><input type="text" id="mmgManN" placeholder="홍길동"></label>' +
      '<label class="mm-fld sm"><span>직급</span><input type="text" id="mmgManT" placeholder="상무"></label>' +
      '<label class="mm-fld sm"><span>회사</span><input type="text" id="mmgManC" placeholder="회사명"></label>' +
      '<label class="mm-fld sm"><span>이메일 (선택)</span><input type="text" id="mmgManE" placeholder="name@company.com"></label></div>' +
      '<button type="button" class="mm-btn sec sm2" data-mmgmanadd="1">＋ 담기</button></div></div></div>' +
      '<div class="mm-gedit-foot"><button type="button" class="mm-btn pri" id="mmgSave" data-mmgrpsave="1">그룹 저장</button>' +
      '<button type="button" class="mm-btn sec" data-mmgrpcancel="1">취소</button><span class="mm-msg" id="mmMsg"></span></div></div>';
    return h;
  }
  function paintGroupResults() {
    var box = $('#mmgRes');
    if (!box || !GED) return;
    var all = contacts(), q = (GQ.q || '').trim().toLowerCase(), kind = GQ.kind || 'ALL';
    var has = {};
    (GED.members || []).forEach(function (m) { has[(m.own || '') + '|' + m.n] = 1; });
    var list = [];
    for (var i = 0; i < all.length; i++) {
      var c = all[i];
      if (kind !== 'ALL' && c.kind !== kind) continue;
      if (q && (c.n + ' ' + c.own + ' ' + (c.dept || '') + ' ' + (c.t || '')).toLowerCase().indexOf(q) < 0) continue;
      list.push(c);
      if (list.length >= 80) break;
    }
    GRES = list;
    if (!list.length) { box.innerHTML = '<p class="mm-logempty">조건에 맞는 담당자가 없습니다.</p>'; return; }
    box.innerHTML = list.map(function (c, i) {
      var key = (c.own || '') + '|' + c.n, added = has[key];
      return '<div class="mm-gitem"><span class="mm-gi-who"><b>' + esc(c.n) + '</b><span>' + esc([titleOf(c.t), c.dept].filter(Boolean).join(' · ')) + '</span>' +
        '<span class="mm-gi-own">' + esc(c.own) + '</span>' + (c.mail || c.hasMail ? '<span class="mm-gi-in">메일 보유</span>' : '') + '</span>' +
        (added ? '<span class="mm-auto">담김</span>' : '<button type="button" class="mm-mini" data-mmgaddr="' + i + '">＋ 담기</button>') + '</div>';
    }).join('');
  }
  function addMemberFromContact(i) {
    var c = GRES[i];
    if (!c || !GED) return;
    var has = (GED.members || []).some(function (m) { return m.own === c.own && m.n === c.n; });
    if (has) return;
    /* 서버에서 받은 이메일(c.mail)은 저장하지 않습니다 — 그룹에는 이름·직급·회사만. 직접 입력한 이메일만 저장됩니다. */
    GED.members.push({ own: c.own, n: c.n, t: c.t || '', dept: c.dept || '' });
    renderTab();
  }
  function addManualMember() {
    if (!GED) return;
    var n = (($('#mmgManN') || {}).value || '').trim(), t = (($('#mmgManT') || {}).value || '').trim();
    var co = (($('#mmgManC') || {}).value || '').trim(), e = (($('#mmgManE') || {}).value || '').trim();
    if (!n && !t) { var m0 = $('#mmMsg'); if (m0) m0.textContent = '이름 또는 직급을 적어 주십시오.'; return; }
    if (e && e.indexOf('@') < 0) { var m1 = $('#mmMsg'); if (m1) m1.textContent = '이메일 형식을 확인해 주십시오.'; return; }
    GED.members.push({ own: co, n: n, t: t, dept: '', e: e });
    renderTab();
  }
  function saveGroup() {
    if (!GED) return;
    var nm = (($('#mmgName') || {}).value || '').trim();
    var msg = $('#mmMsg');
    if (!nm) { if (msg) msg.textContent = '그룹 이름을 적어 주십시오.'; return; }
    if (!GED.members.length) { if (msg) msg.textContent = '담당자를 한 명 이상 담아 주십시오.'; return; }
    if (GED.id) {
      var g = findGroup(GED.id);
      if (g) { g.name = nm; g.members = clone(GED.members); g.at = kstNow(); }
    } else {
      DB.groups.push({ id: 'g' + Date.now(), name: nm, members: clone(GED.members), at: kstNow() });
    }
    saveDB(); GED = null; renderTab();
  }
  function delGroup(id) {
    var g = findGroup(id);
    if (!g) return;
    if (!window.confirm('「' + g.name + '」 그룹을 지울까요? (발송 로그는 남습니다)')) return;
    DB.groups = DB.groups.filter(function (x) { return x.id !== id; });
    saveDB(); renderTab();
  }
  function useGroup(id) {
    var g = findGroup(id);
    if (!g || !g.members.length) return;
    S.queue = g.members.map(function (m) {
      return { own: m.own || '', n: m.n || '', t: m.t || '', dept: m.dept || '', e: m.e || mailOf(m.own, m.n) || '', group: g.name };
    });
    S.qi = 0; S.qst = {}; S.group = g.name; S.tab = 'compose';
    renderTab();
    setMsg('「' + g.name + '」 ' + S.queue.length + '명 — 수신자별 개별 메일 큐를 만들었습니다. 한 명씩 복사·발송 완료 표시를 누르면 다음 사람으로 넘어갑니다.');
  }

  /* ── 발송 로그 ── */
  function logRows(list) {
    return list.map(function (l) {
      var id = l.id;
      return '<tr data-mmlogid="' + esc(id) + '"><td>' + esc(l.at || '') + '</td>' +
        '<td><b>' + esc((l.name || '') + (l.title ? ' ' + l.title : '')) + '</b></td>' +
        '<td>' + esc(l.company || '') + '</td><td class="em">' + esc(l.email || '') + '</td>' +
        '<td>' + esc(l.group || '') + '</td><td class="sub">' + esc(l.subject || '') + '</td>' +
        '<td>' + esc(l.tplName || l.tpl || '') + '</td><td>' + esc(l.themeLabel || l.theme || '') + '</td>' +
        '<td>' + (l.sig ? '포함' : '제외') + '</td>' +
        '<td><span class="mm-st st-' + stCls(l.status) + '">' + esc(l.status || '') + '</span></td>' +
        '<td><span class="mm-logbtns"><button type="button" class="mm-mini" data-mmlogstatus="' + esc(id) + ':sent">발송 완료</button>' +
        '<button type="button" class="mm-mini" data-mmlogstatus="' + esc(id) + ':hold">보류</button>' +
        '<button type="button" class="mm-mini" data-mmlogstatus="' + esc(id) + ':copy">복사됨</button></span></td></tr>';
    }).join('');
  }
  function logFilter() {
    var q = (LOGF.q || '').trim().toLowerCase();
    return (DB.log || []).slice().reverse().filter(function (l) {
      if (LOGF.st !== 'ALL' && l.status !== LOGF.st) return false;
      if (q && [l.name, l.title, l.company, l.email, l.group, l.subject].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }
  function logHTML() {
    var rows = logFilter();
    var h = '<div class="mm-logbar">' + ['ALL', '발송 완료', '복사됨', '열림', '보류'].map(function (s) {
      return '<button type="button" class="mm-chip' + (LOGF.st === s ? ' on' : '') + '" data-mmlogfilter="' + esc(s) + '">' + (s === 'ALL' ? '전체' : s) + '</button>';
    }).join('') +
      '<input type="search" id="mmLogQ" data-mmlogq="1" placeholder="수신자·회사·제목 검색" value="' + esc(LOGF.q) + '">' +
      '<span class="mm-sp"></span><span class="mm-auto" id="mmLogCount">' + rows.length + '건</span>' +
      '<button type="button" class="mm-btn sec sm2" id="mmLogCsv" data-mmlogcsv="1">CSV 내보내기</button>' +
      '<button type="button" class="mm-btn sec sm2" data-mmlogclear="1">로그 비우기</button></div>' +
      '<div class="mm-logwrap"><table class="mm-logtbl"><thead><tr><th>일시</th><th>수신자</th><th>회사</th><th>이메일</th><th>그룹</th><th>제목</th><th>템플릿</th><th>테마</th><th>서명</th><th>상태</th><th>변경</th></tr></thead>' +
      '<tbody id="mmLogBody">' + (rows.length ? logRows(rows) : '<tr><td colspan="11" class="mm-logempty">아직 발송 로그가 없습니다. 「복사」·「열기」·「발송 완료 표시」를 누르면 여기에 기록됩니다.</td></tr>') +
      '</tbody></table></div>';
    return h;
  }
  function paintLogRows() {
    var body = $('#mmLogBody');
    if (!body) return;
    var rows = logFilter();
    body.innerHTML = rows.length ? logRows(rows) : '<tr><td colspan="11" class="mm-logempty">조건에 맞는 로그가 없습니다.</td></tr>';
    var c = $('#mmLogCount'); if (c) c.textContent = rows.length + '건';
  }
  function setLogStatus(v) {
    var p = String(v).split(':'), id = p[0];
    var st = { sent: '발송 완료', hold: '보류', copy: '복사됨', open: '열림' }[p[1]];
    if (!st) return;
    (DB.log || []).forEach(function (l) { if (l.id === id) { l.status = st; l.updatedAt = kstNow(); } });
    saveDB(); renderTab();
  }
  function exportCSV() {
    var cols = [['at', '일시'], ['name', '수신자명'], ['title', '직급'], ['company', '회사'], ['email', '이메일'], ['group', '그룹'],
      ['subject', '제목'], ['tplName', '템플릿'], ['tpl', '템플릿ID'], ['themeLabel', '테마'], ['theme', '테마키'], ['sig', '서명포함'], ['status', '상태'], ['action', '동작']];
    var lines = [cols.map(function (c) { return c[1]; }).join(',')];
    (DB.log || []).forEach(function (l) {
      lines.push(cols.map(function (c) {
        var v = l[c[0]];
        if (c[0] === 'sig') v = v ? 'Y' : 'N';
        return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      }).join(','));
    });
    var csv = '\ufeff' + lines.join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = '캐마_메일_발송로그_' + ymdCompact() + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); }, 600);
  }

  /* ── 이벤트 ── */
  function onClick(e) {
    var t = e.target.closest ? e.target.closest('button') : null;
    if (!t) return;
    if (t.classList.contains('mm-x')) { close(); return; }
    var v;
    if ((v = t.getAttribute('data-mmtab'))) { S.tab = v; GED = null; renderTab(); return; }
    if ((v = t.getAttribute('data-mmtpl'))) { S.tpl = v; S.tab = 'compose'; renderTab(); return; }
    if ((v = t.getAttribute('data-mmseason'))) { S.theme = v; renderTab(); return; }
    if ((v = t.getAttribute('data-mmday'))) { S.theme = v; renderTab(); return; }
    if (t.hasAttribute('data-mmthemeauto')) { S.theme = ''; renderTab(); return; }
    if ((v = t.getAttribute('data-mmpreset'))) { applyPreset(v); return; }
    if ((v = t.getAttribute('data-mmsig')) != null) { S.sig = v === '1'; renderTab(); return; }
    if (t.hasAttribute('data-mmqprev')) { qSwitch(S.qi - 1); return; }
    if (t.hasAttribute('data-mmqnext')) { qSwitch(S.qi + 1); return; }
    if ((v = t.getAttribute('data-mmqgo')) != null) { qSwitch(parseInt(v, 10)); return; }
    if ((v = t.getAttribute('data-mmaction'))) { doAction(v); return; }
    if ((v = t.getAttribute('data-mmrowadd'))) { rowAdd(v); return; }
    if ((v = t.getAttribute('data-mmrowdel'))) { rowOp('del', v); return; }
    if ((v = t.getAttribute('data-mmrowup'))) { rowOp('up', v); return; }
    if ((v = t.getAttribute('data-mmrowdown'))) { rowOp('down', v); return; }
    /* 그룹 */
    if (t.hasAttribute('data-mmgrpnew')) { GED = { id: '', name: '', members: [] }; GQ = { q: '', kind: 'ALL' }; renderTab(); var gl = $('#mmgLook'); if (gl) gl.focus(); return; }
    if ((v = t.getAttribute('data-mmgrpedit')) != null) { var g = findGroup(v); if (g) { GED = { id: g.id, name: g.name, members: clone(g.members || []) }; GQ = { q: '', kind: 'ALL' }; renderTab(); } return; }
    if ((v = t.getAttribute('data-mmgrpdel')) != null) { delGroup(v); return; }
    if ((v = t.getAttribute('data-mmgrpuse')) != null) { useGroup(v); return; }
    if (t.hasAttribute('data-mmgrpsave')) { saveGroup(); return; }
    if (t.hasAttribute('data-mmgrpcancel')) { GED = null; renderTab(); return; }
    if ((v = t.getAttribute('data-mmgmemdel')) != null) { if (GED) { GED.members.splice(parseInt(v, 10), 1); renderTab(); } return; }
    if ((v = t.getAttribute('data-mmgaddr')) != null) { addMemberFromContact(parseInt(v, 10)); return; }
    if (t.hasAttribute('data-mmgmanadd')) { addManualMember(); return; }
    /* 로그 */
    if ((v = t.getAttribute('data-mmlogstatus'))) { setLogStatus(v); return; }
    if (t.hasAttribute('data-mmlogcsv')) { exportCSV(); return; }
    if ((v = t.getAttribute('data-mmlogfilter')) != null) { LOGF.st = v; renderTab(); return; }
    if (t.hasAttribute('data-mmlogclear')) {
      if (window.confirm('발송 로그를 모두 지울까요? 되돌릴 수 없습니다.')) { DB.log = []; saveDB(); renderTab(); }
      return;
    }
  }
  function onInput(e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    var v;
    if ((v = t.getAttribute('data-mmf')) != null) { draftOf(S.tpl)[v] = t.value; markPreview(); return; }
    if ((v = t.getAttribute('data-mmrowf')) != null) {
      var p = v.split('|'), arr = draftOf(S.tpl)[p[0]] || [];
      if (arr[+p[1]]) arr[+p[1]][p[2]] = t.value;
      markPreview(); return;
    }
    if (t.hasAttribute('data-mmqmail')) {
      var r = curRecipient();
      if (!r) { S.queue = [blankRec()]; r = S.queue[0]; S.qi = 0; }
      r.e = t.value.trim(); return;
    }
    if (t.hasAttribute('data-mmgname')) { if (GED) GED.name = t.value; return; }
    if (t.hasAttribute('data-mmglook')) {
      GQ.q = t.value; clearTimeout(gqT); gqT = setTimeout(paintGroupResults, 160); return;
    }
    if (t.hasAttribute('data-mmlogq')) {
      LOGF.q = t.value; clearTimeout(lqT); lqT = setTimeout(paintLogRows, 160); return;
    }
  }
  function onChange(e) {
    var t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.hasAttribute('data-mmgkind')) { GQ.kind = t.value; paintGroupResults(); return; }
  }

  /* ── 열기 ── */
  function open() {
    if (isTeam()) { blockMsg(); return; }
    if (!TPL_ORDER.length) { window.alert('메일 템플릿을 불러오지 못했습니다.'); return; }
    if (!S.queue.length) { S.queue = [blankRec()]; S.qi = 0; }
    if (root) { close(); }
    mount();
  }
  function openRecipient(o) {
    if (isTeam()) { blockMsg(); return; }
    if (!TPL_ORDER.length) { window.alert('메일 템플릿을 불러오지 못했습니다.'); return; }
    o = o || {};
    S.queue = [{ own: o.owner || '', n: o.n || o.who || '', t: o.t || '', dept: o.dept || '', e: o.email || '', group: '직접 선택' }];
    S.qi = 0; S.qst = {}; S.group = ''; S.tab = 'compose';
    if (root) close();
    mount();
  }
  function openGroup(id) {
    if (isTeam()) { blockMsg(); return; }
    GED = null; S.tab = 'compose'; useGroup(id);
    if (!root) mount();
  }

  window.JKCM_MAIL = {
    open: open,
    openRecipient: openRecipient,
    openGroup: openGroup,
    close: close,
    _state: S,
    _db: DB,
    _autoTheme: autoTheme,
    _themes: THEMES,
    _themeKey: function () { return themeKey(); },
    _rcptLabel: rcptLabel,
    _buildHTML: function (abs) { return buildHTML({ abs: !!abs }); },
    _resetDrafts: function () { S.drafts = {}; }
  };
})();
