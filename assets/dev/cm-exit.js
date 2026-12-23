/* =============================================================================
   JK 캐피탈마켓 — 역산 매각가 · 매도인 IRR 우선순위 (cm-exit.js · 2026-12-23)
   -----------------------------------------------------------------------------
   2026-12-23 지시(원문):
     "물건 기준으로 core, core+ COC/IRR 을 역산해서 매각가를 뽑더라도 기존에
      매도인 매입가(부대비용 포함 원본)은 지금처럼 하단에 표시해주고,
      value add(증축, 호텔,데이터센터 컨버전) IRR 기준 역산한 매각가로 뽑아주고
      전체적으로 매도인의 매입원본 대비 매각가의 IRR이 높은 물건을 우선순위로
      적용해줘 141개 대상으로 다 뽑고 자문사선정 또는 거래완료는 회색톤으로 낮춰주고"

   · 대상: window.JKCM.props 전체(141건) — 오피스 87 · 물류 30 · 호텔 10 · 골프 7 · 데이터센터 7.
   · 2026-12-23 정상화: 임대면적 100%(props.area 연면적 그대로 — 관리수익 별도) · 순 OPEX 오피스 5%·물류 10%
     (이전 70% 환산 × 운영비 25% 이중 할인 → 매입원본 대비 40~50%로 무너졌던 것을 잣대 v2와 같이 바로잡음).
   · 역산 매각가 = "이 물건을 사려는 매수자가 요구수익률을 맞추는 최대 매수 가능 가격".
       Core/Core+  : 사내 요구수익률 프로필 NAI_VAL_CORE.VA_PROFILE['코어 앤 코어플러스']
                     = IRR 7.0% · CoC 5.5% (2026-12-23 통합 — 코어·코어플러스 7% · CoC 5.5%)
                     · IRR 기준 역산(레버드 IRR 7.0%)과 CoC 기준 역산(평균 CoC 5.5%)을 각각 풀고
                       보수적(작은 값)을 Core/Core+ 역산 매각가로 씁니다.
       Value-Add   : 밸류애드 IRR 12.0% (같은 프로필) · 전략 가정은 valuation.js VA_STRAT
                     (증축 · 오피스→호텔 · 오피스→데이터센터 · 물류→데이터센터) 기본값을 그대로 씁니다.
   · 매도인 IRR = (적용 매각가 ÷ 매도인 매입원본)^(1/보유연수) − 1
       매입원본(부대비용 포함) = 매입가 × (1 + 취득 부대비율) — 부대비율은 사이트 밸류에이션
       관행(오피스 6.4% · 물류 4.6% 가정)이며 그 외 섹터는 가정이 없어 미반영(0%).
       보유연수 = 매입시점 → 2026.4Q(현재) · 분기 단위(연도만 확인된 건 2분기 기준).
       운영 현금흐름 제외 — '가격 차익 기준 연환산'임을 화면에 그대로 씁니다.
   · 적용 매각가 = 산출 가능한 전략(Core/Core+ · Value-Add 각 전략) 중 가장 높은 역산 매각가.
   · 정렬 = 매도인 IRR 높은 순 1위 → N위 · 매입시점이 없어 IRR 산출 불가 → 뒤로(시점 미확인),
     매입원본 자체가 없는 물건 → 맨 뒤(원본 미확인).
   · 회색톤 = 거래 완료(매각 완료·종결) 또는 자문사 선정·매각 주관 진행(티저·마케팅 이후 단계).
       목록 행·카드·배지는 grayscale·저채도로 낮추고 상태 배지를 붙입니다. 클릭·상세·자료실은 그대로.
   · 값이 없는 물건은 추정하지 않고 '산출 제외/검토 불가/비적합'과 사유를 그대로 보입니다.
   · 2026-12-24 지구단위계획 고시 검증(VA_ZONING_VERIFIED) — 매도인 IRR 상위 오피스 20건의
     지구단위계획구역·고시번호, 용도지역, 숙박/데이터센터 허용 여부, 건축물대장 용적률(현황) 대비
     허용·상한 용적률을 실제 고시·공공자료로 확인해 반영. 숙박 불허 → 호텔 컨버전 비적합 ·
     DC 불허 → DC 비적합 · 용적률 포화 → 증축 비적합 · 허용/조건부 → 전략 유지 + 근거 배지 ·
     미확인·20건 외 121건 → '고시 미확인(일괄 가정)' 표시. 요구수익률·임대면적·OPEX 산식은 변경 없음.
   · 2026-12-24 통합 정리(지구단위 고시 + 렌트롤 + 케펠 CF 모델):
     지구단위계획 고시 검증에서 숙박이 '조건부·미확인'인 검증 대상 오피스는 호텔 컨버전 가격을
     '조건부·참고'로만 표시하고 적용 매각가·순위·매도인 IRR 산정에서 제외합니다(숙박 '허용'만 적용).
     INNO88(off-061)은 적용 전략이 렌트롤 실적 Effective 102,975원/평·월·현행 공실 10.85% 기반
     Core/Core+ 역산 매각가(2,321억)로 다시 잡히고, 호텔 컨버전(3,062억)은 조건부·참고로 남습니다.
     케펠자산운용 자체 CF 모델(2026-06-10, 평당 3,500·3,300)은 외부 모델 가정으로 병기합니다.
     서울숲 GC스퀘어(off-051) 호텔 전환은 적용 제외·검토 시나리오로만 표시합니다.
   ========================================================================== */
(function () {
  'use strict';

  var VER = 'v1';
  var NOW_POS = 2026 * 4 + 4;   /* 기준 2026.4Q */
  var PY = 3.305785;

  /* ─────────────── 관리자 모드 — 기존 가드(8b9903f·cm-score)와 같은 규칙 ───────────────
     산출 가정(요구수익률 상수·임대료 기준·CapEx 단가·VA_STRAT)은 관리자만,
     결과(역산 매각가·매도인 IRR·순위·적용 전략)는 팀원도 봅니다. */
  function isAdminMode() {
    try {
      if (/(\?|&)view=team/.test(String(window.location && window.location.search || ''))) return false;
      var raw = window.localStorage ? window.localStorage.getItem('jkcm:session:v1') : null;
      if (!raw) return true;
      var s = JSON.parse(raw);
      if (!s) return true;
      return s.role === 'admin';
    } catch (e) { return true; }
  }

  /* ─────────────── 표시 유틸 ─────────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function comma(n) {
    if (n == null || !isFinite(n)) return '—';
    var s = String(Math.round(n));
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s;
  }
  function n1(v) { return (v == null || !isFinite(v)) ? '—' : (Math.round(v * 10) / 10).toFixed(1); }
  function n2(v) { return (v == null || !isFinite(v)) ? '—' : (Math.round(v * 100) / 100).toFixed(2); }
  function sgn(v, d) { if (v == null || !isFinite(v)) return '—'; return (v > 0 ? '+' : '') + (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d) + '%'; }
  function pctp(h) { if (h == null || !isFinite(h)) return '—'; var a = Math.abs(h); return (h > 0 ? '+' : '') + (a < 1 ? n2(h) : n1(h)) + '%p'; }

  /* ─────────────── 데이터 접근 ─────────────── */
  function propsAll() { return (window.JKCM && window.JKCM.props) || []; }
  function assetsMap() { return (window.JKCM_DATA && window.JKCM_DATA.assets) || {}; }
  function assetOf(id) { return assetsMap()[id] || {}; }
  function factsOf(id) {
    var o = {};
    (assetOf(id).facts || []).forEach(function (f) { o[String(f.l || '')] = String(f.v || ''); });
    return o;
  }
  function SC() { return window.JKCM_SCORE || null; }
  function VC() { return window.NAI_VAL_CORE || null; }
  function propById(id) {
    var a = propsAll();
    for (var i = 0; i < a.length; i++) if (String(a[i].id) === String(id)) return a[i];
    return null;
  }

  /* ─────────────── 요구수익률 프로필 ─────────────── */
  function profile() {
    var P = VC() && VC().VA_PROFILE;
    var core = (P && P['코어 앤 코어플러스']) || { irr: 7.0, coc: 5.5 };
    var va = (P && P['밸류애드']) || { irr: 12.0, coc: 7.5 };
    return { coreIrr: Number(core.irr), coreCoc: Number(core.coc), vaIrr: Number(va.irr) };
  }
  function vaStrat(name) {
    var T = VC() && VC().VA_STRAT;
    return (T && T[name]) ? T[name] : null;
  }

  /* ─────────────── 회색톤 — 자문사 선정 · 거래 완료 ─────────────── */
  var STAGE_TXT = { tf: '티저·마케팅', rfp: 'RFP·입찰', ex: '우협', spa: '매매계약', done: '종결' };
  function grayOf(p) {
    var a = assetOf(p.id);
    var st = String(p.status || '');
    var ast = String(a.status || '');
    var txt = st + ' ' + ast;
    var stage = String(p.stage || '');
    var an = String(p.advNote || '');
    if (/매각\s*완료|매각완료|거래\s*완료|거래완료|클린|closed/i.test(txt)) return { tone: 'done', label: '거래 완료', note: st || ast };
    if (/종결/.test(txt) && !/미종결|종결\s*(목표|예정|전망)/.test(txt)) return { tone: 'done', label: '거래 완료', note: st };
    if (stage === 'done') return { tone: 'done', label: '거래 완료', note: st || STAGE_TXT.done };
    if (/^(tf|rfp|ex|spa)$/.test(stage)) {
      if (/자문사\s*미정|미선정|RFP\s*예정|RFP\s*재발송|RFP\s*진행|선정\s*예정|선정\s*착수|원매자\s*물색/.test(st + ' ' + an)) return { tone: '', label: '' };
      return { tone: 'adv', label: '자문사 선정', note: STAGE_TXT[stage] || stage };
    }
    if (/자문사\s*선정|선정\s*완료|매각\s*주관|공동수임|컨소시엄\s*선정|주관\s*진행/.test(st)) return { tone: 'adv', label: '자문사 선정', note: st };
    return { tone: '', label: '' };
  }

  /* ─────────────── 매도인 매입원본 (부대비용 포함) ───────────────
     기존 cm-score.js KNOWN_BUY 와 같은 값(조사·공시·시트 facts) · 추가로 시트 facts 의
     매입가·매입시기, 물건 기록(det·note)의 "YYYY.Q 매입(금액억)" 문구를 읽습니다. */
  var KNOWN_BUY = {
    'off-063': { v: 1157, at: '2024.3Q', basis: '매입가(2024.3Q)', note: '우협 제시 1,460억' },
    'off-rst-025': { v: 2023, at: '2024.06', basis: '실거래 매입가(2024.06)', note: '거론가 2,400억' },
    'deal-shilla-cheonan': { v: 760, at: '2019.07', basis: '매입가(2019.07)', note: '장부가 723억 · 시장 예상 800~900억' },
    'hotel-op-007': { v: 540, at: '2023', basis: '매입가(2023)', note: '매입 Cap Rate 약 7%' },
    'log-023': { v: 4100, at: '2017', basis: '매도인 취득가(2017)', note: '매각 6,200억(2026-11-25 종결) — 취득 4,100억(평당 392만원)' },
    'log-fnd-054': { v: 417, at: '', basis: '취득 417억(사내 노트 · 미확인)', note: '희망 436억 — 취득가 미확인 자료' }
  };
  var HOTEL_ENTRY = {
    'hotel-op-007': { entryCap: 7.0, src: '시트 facts 매입 Cap Rate 약 7%' },
    'deal-shilla-cheonan': { entryCap: 46 / 760 * 100, src: 'EBITDA 약 46억 ÷ 매입가 760억' }
  };

  /* ─────────────── 지구단위계획 고시 검증 (상위 오피스 20건 · 2026-12-24) ───────────────
     2026-12-24 지시(원문):
       "물건별 지구단위계획 고시 다 찾아서 밸류애드 포인트 확인해 본건가?"
       (상위 20건 먼저 실제 고시 확인해서 반영할지 물음 →) "당연한거 아냐?"

     · 대상 = 매도인 IRR 상위 오피스 20건(work_jkcm_1223_fix100_after.json 기준).
     · 각 물건의 실제 지구단위계획·정비구역·고시번호, 용도지역, 숙박/데이터센터 허용 여부,
       건축물대장 용적률(현황) 대비 허용·상한 용적률(증축 여유)을 고시·공공자료로 검증한 값.
     · 확인되지 않은 항목은 추정하지 않고 '미확인'으로 둡니다. 20건 외 121건도 '고시 미확인(일괄 가정)'.
     · 반영 규칙: lodging.s='불허' → 호텔 컨버전 비적합 · dc.s='불허' → DC 컨버전 비적합 ·
       expand='불가(포화)' → 증축 비적합 · 허용/조건부 → 전략 유지 + 상세 카드 실측 근거 배지.
     · 출처: 서울도시공간포털 UPIS · 서울시/자치구·성남시 고시 · 토지이음(2026-12-23 열람) ·
       건축물대장 공개자료(건축HUB 2026-10, dbritz 2026-12) · 서울시 도시계획조례·성남시 도시계획조례. */
  var VA_ZONING_VERIFIED = {
    'off-061': {
      n: 'INNO88타워(구. 삼환빌딩)',
      addr: '서울특별시 종로구 운니동 98-5 (율곡로 88)',
      zone: '일반상업지역',
      district: '운현궁 주변 지구단위계획구역',
      gosi: '운현궁 주변 지구단위계획(UPIS 11000NTC201306136857)',
      gosiStatus: '고시 확인',
      lodging: { s: '조건부', note: '운현궁 주변 지구단위계획 — 1층 숙박시설 불허, 관광숙박시설·한옥체험업 등은 예외 허용(2013 변경 고시 · 헤럴드경제 2013-02-12). 2014년 도건위서 관광숙박 용적률 완화 사례(낙원동 134-2)' },
      dc: { s: '미확인', note: '용도지역(일반상업)상 방송통신시설 허용(국토계획법 시행령 별표) — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 596.11, allowed: 600, max: null, basis: '기준 450% · 허용 600% (운현궁주변 지구단위계획)', src: '건축물대장 2026-10' },
      hotelAllowed: 720,
      expand: '불가(포화)',
      point: '2025년 증축·리모델링(연면적 3만9,768㎡·용적률 596.11%) — 허용 600%까지 3.89%p만 남아 증축 여지 없음. 호텔 컨버전은 조건부(1층 숙박시설 불허·관광숙박시설 예외 허용, 용적률 720% 완화는 지구단위계획 변경·시도시계획위 심의 전제) — 적용 매각가에서 제외하고 조건부·참고로만 표시. 샤넬코리아 35% 10년 선임차·임대 안정화(렌트롤 실적 Effective 102,975원/평·월·현행 공실 10.85%)가 밸류애드',
      src: '건축물대장(dbritz 2026-10) · 서울도시공간포털 UPIS(2026-12-23) · 서울시 고시·보도'
    },
    'off-037': {
      n: '카카오 판교아지트',
      addr: '경기도 성남시 분당구 백현동 532 (판교역로 166)',
      zone: '중심상업지역',
      district: '판교 지구단위계획구역(판교신도시)',
      gosi: '판교 지구단위계획(성남시) — 개별 필지 고시번호 미확보',
      gosiStatus: '구역 해당·개별 고시 미확보',
      lodging: { s: '조건부', note: '판교신도시 관광호텔 3곳 추진·판교 지구단위계획 변경으로 관광숙박 용적률 800→1,000% 완화 사례(2013, 삼평동 654) — 관광숙박 허용(용적률 완화 별도 심의). 본 필지 불허용도 조서는 미확보' },
      dc: { s: '미확인', note: '용도지역(중심상업)상 방송통신시설 허용(국토계획법 시행령 별표) — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 922.06, allowed: 1000, max: null, basis: '성남시 도시계획조례 §67 중심상업 1,000% (판교 지구단위계획 허용치 별도 확인 필요)', src: '건축물대장 2021(연면적 162,795.81㎡ ÷ 대지 10,766.1㎡)' },
      hotelAllowed: null,
      expand: '조건부',
      point: '2021년 준공·카카오 10년 통임대(연면적 16.3만㎡) — 현황 922.06%로 조례 1,000% 대비 77.9%p 여지, 다만 건폐율 79.8%로 수평증축 불가·수직증축 검토',
      src: '건축물대장·토지이음(2026-12-23) · 성남시 도시계획조례 §67 · 기호일보 2013-09-03'
    },
    'off-051': {
      n: '서울숲 GC스퀘어(구. 서울숲 엔터식스)',
      addr: '서울특별시 성동구 행당동 377 (왕십리로 241)',
      zone: '준주거지역',
      district: '행당 지구단위계획구역(행당 도시개발사업)',
      gosi: '서울특별시고시 제2024-289호(2024-06-13) 변경 · 최초 제2005-389호(2005-12-15)',
      gosiStatus: '고시 확인',
      lodging: { s: '불허', note: '행당 도시개발사업 지구단위계획(서울특별시고시 제2024-289호 결정조서, 변경 없음) 주상복합용지 허용용도는 공동주택·부대복리시설과 제1·2종 근린생활시설·문화 및 집회시설·판매시설·업무시설로 열거 — 숙박시설은 허용용도 목록에 없음(허용용도 이외의 용도 불허). 관광진흥법 §16⑤ 사업계획승인 특례는 용도지역 건축제한(국토계획법 §76①)만 배제하고 지구단위계획 적합 의무(§54)는 남아, 용도변경(호텔 전환)은 지구단위계획 변경 없이는 불가로 판단. 층별 제한(저층만 허용·1층 불허) 조항은 결정조서에서 확인되지 않음(시행지침 원문 미확보)' },
      dc: { s: '미확인', note: '용도지역(준주거)상 방송통신시설 허용(국토계획법 시행령 별표) — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 392.92, allowed: 330, max: 400, basis: '행당 지구단위계획 허용 330% · 상한 400% (UPIS)', src: '서울숲 더샵 총괄표제부(2026-10)' },
      hotelAllowed: 480,
      expand: '불가(포화)',
      point: '리테일(공실 95%) → 오피스 컨버전 완료(녹십자·알스퀘어 90% 선임차) — 단지 용적률 392.92%로 행당 지단 허용 330%(상한 400%) 초과, 추가 증축 없이 임대차 안정화·매각이 밸류애드. 호텔 전환은 현행 지구단위계획상 숙박시설이 허용용도에 없어 불가(지구단위계획 변경 전제) — 검토 시나리오 참고(적용 제외)',
      src: '건축물대장·K-apt 총괄표제부(2026-10) · 더벨 2026-05-07 · 서울시고시 2024-289 · UPIS'
    },
    'off-008': {
      n: '종로플레이스',
      addr: '서울특별시 종로구 인의동 28-2 (창경궁로 120)',
      zone: '일반상업지역(중심지미관지구)',
      district: '율곡로 지구단위계획구역',
      gosi: '종로구고시 제2024-85호(2024-07-18) · 서울특별시고시 제2025-290호(2025-05-29)',
      gosiStatus: '고시 확인',
      lodging: { s: '조건부', note: '율곡로 지구단위계획 — 율곡로변 일반상업지역 관광숙박시설 설치 시 용적률 120% 완화(서울시 2012·2015 결정), 일반상업지역 관광숙박 허용(2026-11-19 종로플레이스 호텔 검토보고서)' },
      dc: { s: '미확인', note: '용도지역(일반상업)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 792.47, allowed: 660, max: 800, basis: '율곡로 지단 기준 600% · 허용 660% (UPIS)', src: '건축물대장 2010(연면적 45,735.21㎡ ÷ 대지 3,382.96㎡)' },
      hotelAllowed: 720,
      expand: '불가(포화)',
      point: '2010년 준공·현황 792.47%로 율곡로 지단 허용 660%(기준 600%) 이미 초과 — 증축·호텔 용적률(720~1,040%) 전제 불가, 매각가치=임대차 롤오버·Cap 개선',
      src: '건축물대장(dbritz 2026-10) · 종로구고시 2024-85 · 종로플레이스 호텔 검토보고서(2026-11-19)'
    },
    'off-004': {
      n: '그랜드센트럴',
      addr: '서울특별시 중구 남대문로5가 831 (세종대로 14)',
      zone: '일반상업지역',
      district: '남대문로5가 도시환경정비구역',
      gosi: '중구고시 제2017-122호(2017-12-28) 등 — 정비계획 허용용적률 수치 미확보',
      gosiStatus: '구역 해당·개별 고시 미확보',
      lodging: { s: '미확인', note: '남대문로5가 도시환경정비구역 정비계획 불허용도 조서 미확보' },
      dc: { s: '미확인', note: '용도지역(일반상업)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 999.93, allowed: 600, max: null, basis: '서울특별시 도시계획조례 §48 제8호 단서(서울도심 600%)', src: '건축물대장 2020(연면적 125,372.73㎡ ÷ 대지 8,351.8㎡)' },
      hotelAllowed: 720,
      expand: '불가(포화)',
      point: '2020년 준공 서울역 인근 프라임 오피스(28층·3.8만평) — 현황 999.93%로 조례·정비계획 한도 포화, 증축·호텔 전환 여지 없음',
      src: '건축물대장(dbritz 2026-10) · 서울도시공간포털 UPIS · 중구 고시'
    },
    'off-059': {
      n: '서울시티타워',
      addr: '서울특별시 중구 남대문로5가 581 (후암로 110)',
      zone: '일반상업지역',
      district: '양동 도시정비형 재개발구역 제4-2·7지구',
      gosi: '중구고시 제2024-81호(2024-12-18) 등',
      gosiStatus: '구역 해당·개별 고시 미확보',
      lodging: { s: '미확인', note: '양동 도시정비형 재개발구역 제4-2·7지구 정비계획 불허용도 조서 미확보(UPIS 획지 속성 공란)' },
      dc: { s: '미확인', note: '용도지역(일반상업)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 976.99, allowed: 600, max: null, basis: '서울특별시 도시계획조례 §48 제8호 단서(서울도심 600%)', src: '건축물대장 2002(연면적 59,800.82㎡ ÷ 대지 3,828.4㎡)' },
      hotelAllowed: 720,
      expand: '불가(포화)',
      point: '2002년 준공·서울역 인접 23층(1.8만평) — 현황 976.99%로 조례 600% 대폭 초과, 노후화로 리모델링·임대차 개선 외 증축 여지 없음',
      src: '건축물대장(dbritz 2026-10) · 중구고시 2024-81 · UPIS'
    },
    'off-031': {
      n: '원센티널(구. 신한금융투자타워)',
      addr: '서울특별시 영등포구 여의도동 23-2 (여의대로 70)',
      zone: '일반상업지역',
      district: '여의도 금융중심 지구단위계획구역',
      gosi: '서울특별시고시 제2024-548호(2024-11-14)',
      gosiStatus: '고시 확인',
      lodging: { s: '조건부', note: '여의도 금융중심 = 서울시 관광숙박 특화 지구단위계획 9개 상시 지원구역(2025-12-12 수정가결 · 서울시고시 제2026-87호) + 조례 §51②1호' },
      dc: { s: '미확인', note: '용도지역(일반상업)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 923.36, allowed: 880, max: null, basis: '여의도 금융중심 지단 기준 800% · 허용 880% (UPIS)', src: '건축물대장 1995(연면적 70,634.37㎡ ÷ 대지 4,765㎡)' },
      hotelAllowed: 960,
      expand: '불가(포화)',
      point: '여의도 금융중심(허용 880%·기준 800%) — 현황 923.36%로 허용 초과, 1995년 준공 30층 노후 오피스로 리모델링·금융지원용도 인센티브·관광숙박 특화구역이 밸류애드',
      src: '건축물대장(dbritz 2026-10) · 서울시고시 2024-548 · 서울시 보도 2025-12-14'
    },
    'off-023': {
      n: '강남P타워(SPC1945)',
      addr: '서울특별시 서초구 양재동 11-149 (남부순환로 2620)',
      zone: '일반상업지역',
      district: '양재지구중심 지구단위계획구역',
      gosi: '서울특별시고시 제2018-35호(2018-02-08) · 최초 제2002-266호',
      gosiStatus: '고시 확인',
      lodging: { s: '조건부', note: '양재지구중심 관광숙박시설 용적률 완화 사례(2015 서초동 1362-26: 상한 800→970%·225실) — 관광숙박 허용(용적률 완화 별도 심의)' },
      dc: { s: '미확인', note: '용도지역(일반상업)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 765.81, allowed: 630, max: 800, basis: '양재지구중심 지단 기준 300% · 허용 630% · 상한 800% (UPIS)', src: '건축물대장 2012(연면적 44,167.55㎡ ÷ 대지 3,502.9㎡)' },
      hotelAllowed: 960,
      expand: '불가(포화)',
      point: '양재지구중심(허용 630%·상한 800%) — 현황 765.81%로 허용 초과·상한 내, 2012년 준공 20층으로 임차·Cap 개선 외 증축 여지 없음(관광숙박 완화 사례 존재)',
      src: '건축물대장(dbritz 2026-10) · 서울시고시 2018-35 · 문화일보 2015-09-11'
    },
    'off-078': {
      n: '강동세종빌딩',
      addr: '서울특별시 강동구 상일동 501 (상일로10길 36)',
      zone: '준주거지역',
      district: '고덕택지 지구단위계획구역',
      gosi: '서울특별시고시 제2015-253호(2015-08-27) 부분재정비',
      gosiStatus: '고시 확인',
      lodging: { s: '미확인', note: '고덕택지 지구단위계획 — 고덕역 주변 일반상업지역 일부 필지에 의료관광호텔·호스텔 심의 허용(2015 보도), 본 필지(준주거·상일동) 불허용도 조서 미확보' },
      dc: { s: '미확인', note: '용도지역(준주거)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 395.35, allowed: 400, max: null, basis: '고덕택지 지단 기준 400% 이하 · 기부채납 시 상한 · 최고높이 15층', src: '건축물대장 2013(연면적 21,429.2㎡ ÷ 대지 3,424㎡)' },
      hotelAllowed: 480,
      expand: '불가(포화)',
      point: '2013년 준공 지식산업센터(공장 89%·업무/근생) — 현황 395.35%로 기준 400%에 4.65%p만 남아 증축 여지 없음, 고덕비즈밸리·강일역 배후 수요가 임대차 포인트',
      src: '건축물대장(dbritz 2026-10) · 토지이음(2026-12-23) · 서울시고시 2015-253 · buildingshopai'
    },
    'off-024': {
      n: '린스퀘어(구. SEI타워)',
      addr: '서울특별시 강남구 도곡동 467-14',
      zone: '일반상업지역',
      district: '개포택지개발지구 지구단위계획구역',
      gosi: '서울특별시고시 제2016-261호(2016-08-25) · 제2024-43호(2024-01-18)',
      gosiStatus: '고시 확인',
      lodging: { s: '미확인', note: '개포택지개발지구 지구단위계획 불허용도 조서 미확보(현황 용적률이 호텔 허용 960%를 초과해 전략 비적합)' },
      dc: { s: '미확인', note: '용도지역(일반상업)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 1534.5, allowed: 880, max: null, basis: '개포택지개발지구 지단 기준 800% · 허용 880% (UPIS)', src: '건축물대장·임대 안내문(대지 2,700.40㎡ · 연면적 41,439.44㎡)' },
      hotelAllowed: 960,
      expand: '불가(포화)',
      point: '1990년 준공 22층 — 용적률 1,534.5%로 개포택지 지단 허용 880% 대폭 초과, 임대차 개선·용도 재편 외 증축·호텔 여지 없음',
      src: '린스퀘어 임대 flyer(2026-11) · 건축물대장 · 서울시고시 2016-261'
    },
    'off-022': {
      n: '더피나클 강남(구. 포바강남타워)',
      addr: '서울특별시 강남구 대치동 944-31',
      zone: '일반상업지역',
      district: '국제교류복합지구 지구단위계획구역',
      gosi: '강남구고시 제2024-2518호(2024-11-07)',
      gosiStatus: '고시 확인',
      lodging: { s: '조건부', note: '국제교류복합지구 — 관광숙박시설 건립 용적률 완화 지구단위계획 변경 사례 다수(2015), 2025 재정비 업무중심 구역 권장용도에 관광·생활숙박 포함' },
      dc: { s: '미확인', note: '용도지역(일반상업)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 599.64, allowed: 800, max: null, basis: '국제교류복합지구 지단 기준 600% · 허용 800% (UPIS)', src: '건축물대장 1992(연면적 45,416.99㎡ ÷ 대지 5,124㎡)' },
      hotelAllowed: 960,
      expand: '가능',
      point: '1992년 준공 34년차·현황 599.64%로 국제교류복합지구 허용 800% 대비 200.4%p 여유 — 삼성역·대치동 인접, 증축 또는 관광숙박 전환이 최대 밸류애드(조건부)',
      src: '건축물대장(dbritz 2026-10) · 강남구고시 2024-2518 · 서울시 보도(국제교류복합지구)'
    },
    'off-035': {
      n: 'BNK금융타워(구. 삼성생명 여의도빌딩)',
      addr: '서울특별시 영등포구 여의도동 23-10 (국제금융로2길 24)',
      zone: '일반상업지역',
      district: '여의도 금융중심 지구단위계획구역',
      gosi: '서울특별시고시 제2024-548호(2024-11-14)',
      gosiStatus: '고시 확인',
      lodging: { s: '조건부', note: '여의도 금융중심 = 서울시 관광숙박 특화 지구단위계획 9개 상시 지원구역(2026-87호) + 조례 §51②1호' },
      dc: { s: '미확인', note: '용도지역(일반상업)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 702.37, allowed: 880, max: null, basis: '여의도 금융중심 지단 기준 800% · 허용 880% (UPIS)', src: '건축물대장 1995(연면적 40,361.09㎡ ÷ 대지 3,176㎡)' },
      hotelAllowed: 960,
      expand: '가능',
      point: '1995년 준공 20층·현황 702.37%로 여의도 금융중심 허용 880% 대비 177.6%p 여유 — 그룹 직접 보유(우선매수권 행사) 전환, 증축·관광숙박 특화구역 활용 여지',
      src: '건축물대장(dbritz 2026-10) · 서울시고시 2024-548 · 뉴스퀘스트 2026-10-19'
    },
    'off-047': {
      n: '아크로 서울포레스트 디타워',
      addr: '서울특별시 성동구 성수동1가 685-700 (왕십리로 83-21)',
      zone: '일반상업지역',
      district: '뚝섬 지구단위계획구역 특별계획구역(Ⅲ)',
      gosi: '서울특별시고시 제2005-171호(2005-06-02) 최초 · 제2016-185호(2016-07-07) · 2021-07-15 특별계획구역Ⅲ·Ⅳ 세부개발계획 변경고시',
      gosiStatus: '고시 확인',
      lodging: { s: '미확인', note: '특별계획구역Ⅲ — 주상복합(공동주택·업무·판매·전시) 지정용도, 인접 특별계획구역Ⅳ에 부영 5성급 관광호텔 지정. 본 구역 숙박 불허용도 조서 미확보' },
      dc: { s: '미확인', note: '용도지역(일반상업)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 599.89, allowed: 600, max: null, basis: '뚝섬 지구단위계획 특별계획구역Ⅲ 기준 300% · 허용 600% · 최고높이 250m', src: '단지 전체(딜위키·정림건축, 연면적 208,026㎡ ÷ 대지 18,315㎡) · 디타워동 251.73%' },
      hotelAllowed: null,
      expand: '불가(포화)',
      point: '뚝섬 특별계획구역Ⅲ(허용 600%·기준 300%) — 단지 전체 용적률 599.89%로 포화, 디타워동 단독 251.73%지만 부지 공유로 증축 불가, 서울숲·수변 입지가 임차 포인트',
      src: '건축물대장·정림건축·딜위키 · 서울시/성동구 고시 · buildingshopai'
    },
    'off-rst-025': {
      n: 'GS서초타워',
      addr: '서울특별시 서초구 서초동 1424-2 (남부순환로 2477)',
      zone: '제3종일반주거지역',
      district: '지구단위계획구역 아님(일반 조례만 적용)',
      gosi: '— (지구단위계획 비해당 · UPIS·토지이음 확인)',
      gosiStatus: '일반 조례만 적용(지구단위 비해당)',
      lodging: { s: '불허', note: '제3종일반주거지역 — 서울 조례 §51②1호 다목 완화 대상(준주거·상업지역) 아님(용적률 완화 불가), 조례상 숙박시설 설치 제한' },
      dc: { s: '미확인', note: '용도지역(제3종일반주거)상 방송통신시설은 시·군 조례로 정하는 경우 가능 — 서울시 데이터센터 입지 제한 조례 개정 추진(2026-10 의안)' },
      far: { cur: 294.41, allowed: 250, max: null, basis: '서울특별시 도시계획조례 §48 제5호(제3종일반주거 250%)', src: '건축물대장 1990(연면적 29,784.83㎡ ÷ 대지 4,588.6㎡)' },
      hotelAllowed: null,
      expand: '불가(포화)',
      point: '1990년 준공 12층·제3종일반주거 250% 한도를 44.4%p 초과(294.41%) — 지구단위계획 비해당, 서울시 성장잠재권 활성화사업(최대 800% 가능성, 보도) 외 증축·호텔 여지 없음',
      src: '건축물대장(dbritz 2026-10) · UPIS·토지이음 · 이데일리 2026-07-21'
    },
    'off-041': {
      n: '분당 M타워',
      addr: '경기도 성남시 분당구 구미동 188 (구미로 8)',
      zone: '일반상업지역',
      district: '성남시 분당 지구단위계획구역',
      gosi: '분당 지구단위계획(성남시) — 개별 고시번호 미확보',
      gosiStatus: '구역 해당·개별 고시 미확보',
      lodging: { s: '미확인', note: '성남시 도시계획조례 관광숙박 완화 조항 미확인 — 지구단위계획 불허용도 조서 미확보' },
      dc: { s: '미확인', note: '용도지역(일반상업)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 541.16, allowed: 644, max: null, basis: '분당 지구단위계획 인센티브 적용 최대 644%대(더벨 2021-07-06)', src: '건축물대장 2009(연면적 46,125.28㎡ ÷ 대지 5,226.2㎡)' },
      hotelAllowed: null,
      expand: '조건부',
      point: '2009년 준공 8층·오리역 도보 3분 — 현황 541.16%, 지단 인센티브 적용 시 최대 644%대로 약 100%p 증축 여지, 2020년 증축허가 이력·LEED Gold',
      src: '건축물대장(bluepin·건축HUB) · 법원·토지이음 · 더벨 2021-07-06 · 딜위키'
    },
    'off-018': {
      n: '순화타워',
      addr: '서울특별시 중구 순화동 66 (세종대로7길 43)',
      zone: '일반상업지역',
      district: '정비구역(도시환경정비사업, 구역명 미확인)',
      gosi: '미확인 — 토지이음상 도시환경정비구역 포함, 구역명·정비계획 미확보',
      gosiStatus: '구역 해당·개별 고시 미확보',
      lodging: { s: '미확인', note: '정비구역 정비계획 불허용도 조서 미확보(현황 용적률이 호텔 허용 720%를 초과해 전략 비적합)' },
      dc: { s: '미확인', note: '용도지역(일반상업)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 790.08, allowed: 600, max: null, basis: '서울특별시 도시계획조례 §48 제8호 단서(서울도심 600%)', src: '건축물대장 2007(연면적 21,772.5㎡ ÷ 대지 1,828.4㎡)' },
      hotelAllowed: 720,
      expand: '불가(포화)',
      point: '2007년 준공 20층·시청~서울역 사이 — 현황 790.08%로 조례 600% 초과, 증축·호텔 용적률 여지 없음',
      src: '건축물대장(dbritz 2026-10) · 토지이음(2026-12-23)'
    },
    'off-071': {
      n: 'N타워가든',
      addr: '경기도 성남시 분당구 수내동 16-6 (황새울로200번길 26)',
      zone: '중심상업지역',
      district: '성남시 분당 지구단위계획구역',
      gosi: '분당 지구단위계획(성남시) — 개별 고시번호 미확보',
      gosiStatus: '구역 해당·개별 고시 미확보',
      lodging: { s: '미확인', note: '성남시 도시계획조례 관광숙박 완화 조항 미확인 — 지구단위계획 불허용도 조서 미확보' },
      dc: { s: '미확인', note: '용도지역(중심상업)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 633.15, allowed: null, max: null, basis: '성남시 조례 중심상업 1,000% vs 분당 지구단위계획 허용치 미확보', src: '건축물대장 1997·2014 증축(용적률산정 7,274㎡ ÷ 대지 1,148.8㎡)' },
      hotelAllowed: null,
      expand: '미확인',
      point: '1997년 준공(2014 증축) 10층·수내역 도보 2분 — 현황 633.15%로 조례 1,000% 대비 여유가 크나 분당 지단 허용치 미확보, 노후 설비·임차 개선이 우선',
      src: '건축물대장(우리동네안심지도·bluepin) · 성남시 도시계획조례 §67'
    },
    'off-038': {
      n: '알파리움타워 1·2동',
      addr: '경기도 성남시 분당구 백현동 531·530 (대왕판교로606번길 10 · 판교역로 145)',
      zone: '근린상업지역',
      district: '판교 지구단위계획구역(판교신도시)',
      gosi: '판교 지구단위계획(성남시) — 개별 필지 고시번호 미확보',
      gosiStatus: '구역 해당·개별 고시 미확보',
      lodging: { s: '미확인', note: '판교 지구단위계획·성남시 조례 관광숙박 완화 조항 미확인, 불허용도 조서 미확보' },
      dc: { s: '미확인', note: '용도지역(근린상업)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 349.92, allowed: null, max: null, basis: '성남시 조례 근린상업 600% vs 판교 지단 허용치·주상복합 주거비율 적용 확인 필요', src: '건축물대장(1단지 349.92% · 2단지 349.61%, 2015)' },
      hotelAllowed: null,
      expand: '미확인',
      point: '2015년 준공 판교역 도보 3분 주상복합형 오피스(1·2동 합계 3.4만평) — 현황 349.9%로 근린상업 조례 600% 대비 여유가 크나 지단 허용치·주거복합 제약 미확보',
      src: '건축물대장(bluepin·임장ON 2026-10) · 토지이음 · 성남시 도시계획조례 §67'
    },
    'off-027': {
      n: '오퍼스459(구. 백암빌딩)',
      addr: '서울특별시 서초구 서초동 1303-34 (강남대로 459)',
      zone: '일반상업지역',
      district: '지구단위계획구역 아님(일반 조례만 적용)',
      gosi: '— (지구단위계획 비해당 · 토지이음 확인)',
      gosiStatus: '일반 조례만 적용(지구단위 비해당)',
      lodging: { s: '조건부', note: '일반상업지역 — 지구단위계획 비해당으로 별도 용도제한 없음, 관광숙박업 사업계획승인으로 허용(관광진흥법 §16⑤)' },
      dc: { s: '미확인', note: '용도지역(일반상업)상 방송통신시설 허용 — 서울시 데이터센터 입지 제한 조례 개정 추진(2026-10 의안)' },
      far: { cur: 959.64, allowed: 800, max: null, basis: '서울특별시 도시계획조례 §48(일반상업 800%)', src: '건축물대장 2025(연면적 27,052.81㎡ ÷ 대지 2,000㎡)' },
      hotelAllowed: 960,
      expand: '불가(포화)',
      point: '2025년 준공 17층 신축 오피스(토스 신논현 오피스·전면 임차) — 현황 959.64%로 조례 800% 초과·호텔 허용 960% 한계, 증축 여지 없이 임대 롤오버가 밸류애드',
      src: '건축물대장(dbritz 2026-10) · 토지이음(2026-12-23)'
    },
    'off-043': {
      n: '다산타워',
      addr: '경기도 성남시 분당구 삼평동 676 (대왕판교로644번길 49)',
      zone: '준주거지역',
      district: '판교테크노밸리 지구단위계획구역(일반연구단지 D-3-3)',
      gosi: '판교테크노밸리 지구단위계획(성남시·경기도, 2006 특별계획구역) — 개별 고시번호 미확보',
      gosiStatus: '구역 해당·개별 고시 미확보',
      lodging: { s: '미확인', note: '판교테크노밸리 — 일반연구용지(20년 용도변경 제한·임대비율 제한), 불허용도 조서 미확보' },
      dc: { s: '미확인', note: '용도지역(준주거)상 방송통신시설 허용 — 지구단위계획 불허용도 조서 미확보' },
      far: { cur: 445.46, allowed: null, max: null, basis: '성남시 조례 준주거 400% → 현황 445.46% 초과(판교테크노밸리 지단 허용치 미확보)', src: '건축물대장 2011(대지 11,625㎡ · 연면적 23,668.34㎡)' },
      hotelAllowed: null,
      expand: '미확인',
      point: '2011년 준공 11층·판교테크노밸리 코리아벤처타운(다산네트웍스 사옥 → 한국토지신탁 S&LB) — 현황 445.46%가 조례 준주거 400%를 초과, 지단 허용치·20년 용도제한 확인 필요',
      src: '건축물대장(bluepin 2026-12) · 더벨 2021-11-23 · 판교테크노밸리 지구단위계획'
    }
  };

  /* ─────────────── 호텔 전환 검토 시나리오 — 적용 제외 · 참고 (2026-12-24) ───────────────
     2026-12-24 지시: "서울숲(off-051)도 리모델링을 통해 호텔 컨버전을 반영할 수 있을지 한번
     생각은 해볼 수 있을 것 같다" · "저층부라도." → 적용 매각가·순위에는 넣지 않고 검토 시나리오로만
     표시합니다.
     근거: 서울특별시고시 제2024-289호(2024-06-13) 행당 도시개발사업 개발계획·실시계획 변경인가
     (지구단위계획 결정조서 변경 없음 · 주상복합용지 허용용도·불허용도) · 국토계획법 §54·§52 ·
     관광진흥법 §16⑤ · 서울시 지구단위계획 수립기준(관광숙박) · UPIS 11000NTC202407020001. */
  var VA_SCENARIO = {
    'off-051': {
      title: '호텔 전환 검토 시나리오 — 저층부 일부 층 숙박(용도변경·리모델링) 포함',
      grade: '불가(현행 지구단위계획 기준) — 지구단위계획 변경 전제',
      kind: '불가',
      rows: [
        ['지구단위계획 용도(허용·불허)',
         '행당 도시개발사업 지구단위계획 — 서울특별시고시 제2024-289호(2024-06-13) 결정조서(변경 없음) 주상복합용지 허용용도: 공동주택 및 부대복리시설, 제1·2종 근린생활시설, 문화 및 집회시설, 판매시설, 업무시설(지상부 비주거 30% 확보) — 숙박시설은 허용용도에 없음. 불허용도: 허용용도 이외의 용도 · 국토계획법·서울시 도시계획조례상 용도지역 내 건축할 수 있는 건축물 이외의 용도. 층별 제한(저층만 허용·1층 불허) 조항은 결정조서에서 확인되지 않음(시행지침 원문 미확보)'],
        ['용도변경(리모델링) · 저층부 일부 층 사용',
         '용적률을 그대로 두고 용도변경만 해도 국토계획법 §54(지구단위계획구역에서의 건축·용도변경은 지구단위계획에 맞게 할 의무)가 적용됩니다. 허용용도 목록에 없는 숙박시설로의 용도변경은 저층부 일부 층만 쓰는 부분 전환도 같은 허용용도 제한을 받아 현행 계획상 불가로 판단됩니다 — 층별로 따로 허용하는 조항은 확인되지 않았습니다(미확인).'],
        ['관광숙박 완화(조례 §51②1호 120% → 480%)',
         '준주거지역 관광숙박은 관광진흥법 §16⑤ 사업계획승인 특례로 용도지역 건축제한(국토계획법 §76①)은 배제되지만 지구단위계획 적합 의무(§54)는 남습니다(법제처 21-0003 엄격해석 · 행정사 테미스 2026-10-12 분석). 용적률 480% 완화는 서울시 지구단위계획 수립기준상 지구단위계획 변경(허용용적률 반영·시도시계획위 심의)을 전제로 하며, 증축 없는 용도변경이면 현황 392.92%는 480% 이내이나 현행 행당 지단 허용 330%(상한 400%)를 이미 넘는 기존 건축물입니다.'],
        ['결론',
         '현행 지구단위계획으로는 불가 — 지구단위계획 변경(허용용도에 숙박시설 추가, 관광숙박 용적률 완화 반영)이 선행되어야 검토 가능. 성동구 도시계획부서 서면 확인 전까지 미확인.'],
        ['출처',
         '서울특별시고시 제2024-289호 결정조서(서울시보 제3985호 · UPIS 11000NTC202407020001) · 국토계획법 §54·§52 · 관광진흥법 §16⑤·시행령 §14 · 서울시 지구단위계획 수립기준(관광숙박) · 행정사 테미스 2026-10-12']
      ]
    }
  };

  /* ─────────────── 외부 CF 모델 — 케펠자산운용 자체 매각가 산정 (2026-06-10) ───────────────
     원본: downloads/CF Model_INNO88 Tower_REF_5년_FI_평당3,500_vFFFF.xlsx /
           ..._평당3,300_vFFFF.xlsx — Main 시트(2026-06-10 11:48 / 12:01 수정, 익명화 'OO타워 Financial Model').
     우리 역산(렌트롤 실적 Effective 102,975원/평·월·현행 공실 10.85%·CBD Exit Cap 4.2%)과 가정이
     달라 우리 값으로 덮지 않고 '외부 모델 가정'으로 병기합니다. */
  var CF_MODEL = {
    'off-061': {
      src: '케펠자산운용 CF Model INNO88 Tower (2026-06-10, 평당 3,500·3,300)',
      asOf: '2026-06-10',
      terms: '매입 2026-12-31 → 매각 2031-11-30 (5년 보유)',
      exitNote: '매각가치 = Exit Cap 4.20%(보증금 제외) 기준 — 우리 CBD 26.3Q Exit Cap 4.2%와 같은 값',
      cases: [
        { k: '3500', name: '평당 3,500만원 케이스', perPy: 3500.1, buy: 4210.5, acq: 234.4, total: 4444.9,
          equity: 1349, debt: 3035, noi1: 182.6, stab: 210.2, gicIncl: 4.34, gicExcl: 4.47,
          exitIncl: 4.06, exitExcl: 4.20, exitValue: 5381.2, gain: 936.2,
          irrTotal: 14.03, irr1: 10.93, irr3: 15.75, projIrr: 8.74 },
        { k: '3300', name: '평당 3,300만원 케이스', perPy: 3325.1, buy: 4000.0, acq: 222.9, total: 4222.9,
          equity: 1280, debt: 2880, noi1: 182.6, stab: 210.2, gicIncl: 4.57, gicExcl: 4.71,
          exitIncl: 4.06, exitExcl: 4.20, exitValue: 5381.2, gain: 1158.3,
          irrTotal: 17.24, irr1: 12.13, irr3: 19.97, projIrr: 10.06 }
      ],
      assum: '오피스 신규 임대 164,440원/평·월(기존 한화토탈 154,999·헌법재판소 155,000·뉴발란스 155,000·KL파트너스 147,285) · 관리비 58,350원/평·월 · 연 3% 상승 · 자연공실률 3% · 재계약확률 90% · 다운타임 2개월 · 매입일 기준 공실 2,351.31평(임대율 80.45%) · WALE 5.53년 · CAPEX 0원(TI 미반영 — Rent Roll 비고 B1_1 Anrak 인테리어지원금 7억만 기재) · LM Fee 신규 1.5%·재계약 0.5% · 취득 부대비용 234.4억·222.9억(각 5.57%)'
    }
  };

  /* ─────────────── 제안서·IM 원문 E.NOC — 전용면적 평당 (2026-12-24 원문 확인) ───────────────
     2026-12-24 @kwonjuno7 비서 원문 조회 회신(제안서 vFFF 2025.10 p.26·p.37 · IM '26.01·'26.06 p.48 · 다온 2025.06 보고서) 기준.
     원문 각주 산식: Effective NOC = (임대료×(12−Rent Free)/12 + 관리비) / 전용률 (원/전용평·월).
     제안서 p.37의 356,174원은 각주 산식과 달리 (155,000+55,000)÷58.96% = RF 0 기준 환산치로 추정 — 「추정」 표기, 확정 아님. */
  var PROPOSAL_2025 = {
    'off-061': {
      src: '제안서 vFFF(2025.10) p.26·p.37 · IM \'26.01 p.48 · IM \'26.06 p.48 (각주 Effective NOC = (임대료×(12−Rent Free)/12 + 관리비) / 전용률)',
      enoc: [
        { src: '제안서 vFFF(2025.10) p.26', rent: 155000, cam: 55000, eff: 59.00, rf: '2', noc: 312147, note: '원문 기재 · 경쟁 평균 30.9만원(27~34만원)' },
        { src: 'IM \'26.01 p.48', rent: 155000, cam: 55000, eff: 58.96, rf: '2.4', noc: 303106, note: '원문 기재 · 실제 체결가 기준 · 경쟁 평균 30.9만원' },
        { src: 'IM \'26.06 p.48', rent: 164440, cam: 58350, eff: 58.96, rf: '2.5', noc: 319762, note: '원문 기재 · 최근 협의 조건 기준 · 경쟁 평균 30.7만원' },
        { src: '제안서 vFFF(2025.10) p.37 — 리모델링 후', rent: null, cam: null, eff: null, rf: null, noc: 356174, est: true, note: '리모델링 전 190,626원 → 후 356,174원(+87%) · RF=0 환산 ((155,000+55,000)÷58.96%)으로 추정 — 확정 아님' }
      ],
      retailEnoc: 'CF Model \'26.06 리테일 E.NOC — B1 201,330 · 1F 274,182 · 2F 256,880원/전용평·월(원문 기재)',
      face: 155000, mgmt: 55000, effRate: 58.96,
      terms: '렌트프리 연 2~2.2개월 · FO 6개월 · 60개월 계약 · TI 전용평당 100~200만원',
      summaryAsOf: '2025-12-31', summaryCost: '2,473~2,789억', summaryValue: '3,978~4,486억',
      rrEff: 102975, rrNocConv: 89120,
      vacancy: 'IM \'26.01 p.22 오피스 임대 41.25%(3,905.19평)·공실 58.75%(5,562.02평) → IM \'26.06 p.22 오피스 임대 86.20%(8,162.10평)·공실 13.80%(1,305.11평, 4F) — 전체 12,029.71평 중 임대 67.85%·공실 10.85%(기존 「현행 공실 10.85%」와 일치) → CF Model \'26.06 매입일 공실 2,351.31평(임대율 80.45%, WALE 5.53년 · 자연공실 3%·Lease-up 3개월·Downtime 2개월·재계약 90% 가정)'
    }
  };

  /* ─────────────── 외부 가치추정 참고 — 제안서 vFFF(2025.10) p.30~33 · 다온(idab) 2025.06 ───────────────
     밸류에이션 탭의 CF 모델 비교 옆에 외부 추정치 참고로 분리 병기합니다(우리 역산·CF 모델 값과 합산하지 않음).
     제안서 p.30~33은 이미지 슬라이드 판독(첨부 PNG 4장 대조 완료) · 다온은 [국문] 2025.06기준 INNO88_최종본.pdf 본문. */
  var EXT_VAL = {
    'off-061': {
      proposal: {
        src: '제안서 vFFF(2025.10) p.30~33 — 이미지 슬라이드 판독(첨부 PNG 대조 완료)',
        common: '오피스 임대료 140,000원/평·월 · 관리비 55,000원 · RF 2개월/년 · 상승률 3.0% · 리테일 임대료 90,000원/관리비 35,000원 · 운영비 26,000원/평·월 · 보유 5년 · Exit Cap 4.00% · 할인율(DCF) 표기는 p.30~33에 없음',
        cases: [
          { k: 'AMC 단일 트렌치 (p.30)', price: 4500, perPy: 3741, gic: 4.18, stab: 4.62, div: '5.71%', irr: '15.05%' },
          { k: '우선주+보통주 (FI+SI, p.31)', price: 4700, perPy: 3907, gic: 4.00, stab: 4.42, div: '우선주 6.50% / 보통주 2.74%', irr: '우선주 9.15% / 보통주 16.34%' },
          { k: 'Share Deal (FI+SI, p.32)', price: 4780, perPy: 3974, gic: 3.93, stab: 4.35, div: '우선주 6.50% / 보통주 2.94%', irr: '우선주 9.27% / 보통주 16.97%' }
        ],
        target: 'Target Price 평당 3,900만원 이상 (p.33)'
      },
      daon: {
        src: '다온(idab) [국문] 2025.06기준 INNO88_최종본.pdf — 기준시점 2025-06-30',
        rows: '업무시설 임대 평당 명목 142,000원 / 실질 112,000원 / 관리비 50,000원(p.19) · 공실·불량부채 1기 40% / 2기 이후 10% · OPEX EGI 대비 22~24% · 할인율 4.70% · Cap Rate 4.40%',
        value: '3,946억 ~ 4,450억 원 (매매 50% + 임대 50%)',
        diff: 'EXECUTIVE SUMMARY(2025.12)(국문)의 3,978~4,486억과는 기준시점(2025-12-31)·출처가 달라 구분해 표기'
      }
    }
  };

  /* ─────────────── 시장 비교(시장 임대료 가정) — 2026-12-24 지시: 원센티널(off-031) ───────────────
     실적 렌트롤이 없는 물건은 시장 임대료 가정(RSquare 26.3Q)으로 계산합니다. 단순 자본환원
     (NOI ÷ Exit Cap) 시장 비교값을 우리 역산 매각가(IRR 7.0% · CoC 5.5% 역산)와 구분해 병기합니다.
     수치는 mk(시장 가정)와 같은 함수·상수로 계산합니다(하드코딩 아님). */
  var MKT_COMPARE = {
    'off-031': { label: '시장 비교(시장 임대료 가정 — 실적 렌트롤 미확인)' }
  };
  function vzOf(id) { return VA_ZONING_VERIFIED[String(id)] || null; }
  function vzFarTxt(vz) {
    if (!vz || !vz.far) return '';
    var f = vz.far;
    var s = '현황 ' + (f.cur != null ? n1(f.cur) + '%' : '미확인') + ' / 허용 ' + (f.allowed != null ? n1(f.allowed) + '%' : '미확인');
    return s;
  }
  function vzBadgeHTML(vz, small) {
    if (!vz) return '<span class="exvz exvz-no" title="지구단위계획·허용용도 고시 미확인 — 기존 일괄 가정(조례·용도지역)으로 산출">고시 미확인(일괄 가정)</span>';
    var s = vz.lodging ? vz.lodging.s : '미확인';
    var cls = (vz.expand === '가능' || s === '허용' || s === '조건부') ? 'exvz exvz-ok' : 'exvz exvz-yes';
    var t = '지구단위계획 고시 검증(2026-12-24) — ' + (vz.district || '구역 미확인') + (vz.gosi && vz.gosi !== '—' ? ' · ' + vz.gosi : '') + ' · 숙박 ' + s + ' · DC ' + (vz.dc ? vz.dc.s : '미확인') + ' · ' + vzFarTxt(vz) + ' · 증축 ' + vz.expand;
    return '<span class="' + cls + '" title="' + esc(t) + '">🏛️ 고시 검증' + (small ? '' : ' · ' + esc(s)) + '</span>';
  }

  function parseQ(s) {
    var t = String(s == null ? '' : s);
    var m = t.match(/(20\d\d)(?:\s*[.\-년\/]?\s*(?:([1-4])\s*Q|(\d{1,2})\s*월?|년))?/);
    if (!m) return null;
    var y = Number(m[1]);
    var q = 2;   /* 연도만 확인 → 2분기(중간) 기준 */
    if (m[2]) q = Number(m[2]);
    else if (m[3]) q = Math.min(4, Math.max(1, Math.ceil(Number(m[3]) / 3)));
    return { y: y, q: q };
  }
  function qpos(w) { return w.y * 4 + w.q; }
  function whenTxt(w) { return w ? (w.y + '.' + w.q + 'Q') : ''; }

  function buyOf(p) {
    var k = KNOWN_BUY[p.id];
    if (k) return { v: Number(k.v), when: parseQ(k.at), basis: k.basis, note: k.note || '', src: '조사·공시(매입 원본)' };
    if (p.buy != null && isFinite(Number(p.buy)) && Number(p.buy) > 0 && p.buyAt) {
      return { v: Number(p.buy), when: parseQ(p.buyAt), basis: p.buyBasis || '매입가', src: '물건 시트 매입가·매입시점',
        note: (p.value != null && Number(p.value) !== Number(p.buy)) ? ('시트 금액 ' + comma(p.value) + '억') : '',
        stakePct: (p.stakePct != null ? Number(p.stakePct) : null), stakeBuy: (p.stakeBuy != null ? Number(p.stakeBuy) : null),
        conf: p.buyConf || '', buyNote: p.buyNote || '', scope: p.buyScope || '' };
    }
    var fs = factsOf(p.id);
    var v = null, when = null, src = '', note = '';
    if (p.value != null && Number(p.value) > 0 && /매입|인수|거래가|취득/.test(String(p.basis || ''))) {
      v = Number(p.value); src = '물건 금액(' + String(p.basis) + ')';
    }
    var fv = fs['매입가'] || fs['매입가/추정가'] || '';
    if (v == null && fv) {
      var mm = String(fv).match(/([\d,]+(?:\.\d+)?)\s*억/);
      if (mm) { v = Number(mm[1].replace(/,/g, '')); src = '물건 facts 매입가'; }
    } else if (v != null && fv) {
      var mm2 = String(fv).match(/([\d,]+(?:\.\d+)?)\s*억/);
      if (mm2 && Math.abs(Number(mm2[1].replace(/,/g, '')) - v) > 0.5) note = 'facts 매입가 ' + comma(Number(mm2[1].replace(/,/g, ''))) + '억과 차이';
    }
    var fw = fs['매입시기'] || '';
    if (fw && !/미공개/.test(fw)) when = parseQ(fw);
    if (v == null || when == null) {
      var txt = String(p.det || '') + ' ' + String(p.note || '');
      var m = txt.match(/(20\d\d)(?:[.\-](\d)\s*Q|년)?\s*(?:매입|인수)\s*\(?\s*([\d,]+(?:\.\d+)?)?\s*억?/);
      if (m) {
        if (when == null) when = { y: Number(m[1]), q: m[2] ? Number(m[2]) : 2 };
        if (v == null && m[3]) { v = Number(m[3].replace(/,/g, '')); src = '물건 기록 문구'; }
      }
    }
    if (v == null) return null;
    return { v: v, when: when, basis: '매입가', note: note, src: src || '물건 기록' };
  }
  function acqPctOf(p) {
    var sc = SC();
    if (p.sec === '오피스' || p.sec === '물류') {
      if (sc && sc.acqPct) return Number(sc.acqPct(p)) || 0;
      return p.sec === '물류' ? 4.6 : 6.4;
    }
    return 0;
  }

  /* ─────────────── 계산 공통 ─────────────── */
  function capParams(p) {
    var sc = SC();
    var ci = sc && sc.capInfo ? sc.capInfo(p) : { ltv: null, rate: null };
    var ltv = ci.ltv != null ? Number(ci.ltv) : 60;
    var rate = ci.rate != null ? Number(ci.rate) : (p.sec === '물류' ? 5.0 : 4.6);
    return { ltv: ltv, rate: rate, ltvAssumed: ci.ltv == null, rateAssumed: ci.rate == null };
  }
  function calcAt(p, x, mk, ltv, rate, over) {
    var sc = SC(), V = VC();
    if (!sc || !sc.buildInp || !V || !V.calc) return null;
    var inp = sc.buildInp(p, x, mk, ltv, rate);
    if (over) for (var k in over) if (Object.prototype.hasOwnProperty.call(over, k)) inp[k] = over[k];
    try { return V.calc(inp); } catch (e) { return null; }
  }
  function metricOf(r, metric) {
    if (!r) return NaN;
    if (metric === 'irr') {
      if (isFinite(r.levIrr)) return r.levIrr * 100;
      if (isFinite(r.unlevIrr)) return r.unlevIrr * 100;
      return NaN;
    }
    if (metric === 'coc') return isFinite(r.avgCoc) ? r.avgCoc * 100 : NaN;
    return NaN;
  }
  /* 목표 수익률을 맞추는 최대 가격(역산 매각가) — 가격이 오르면 수익률은 단조 감소, 이분법. */
  function solveX(p, mk, ltv, rate, metric, target, over, seed) {
    var V = VC();
    if (!V || !V.calc) return null;
    var f = function (x) { return metricOf(calcAt(p, x, mk, ltv, rate, over), metric); };
    var lo = 1, vlo = f(lo);
    if (isFinite(vlo) && vlo < target) return null;
    var hi = Math.max(100, (seed > 0 ? seed * 2 : 1000)), guard = 0, vh = NaN;
    while (guard++ < 80) {
      vh = f(hi);
      if (isFinite(vh) && vh <= target) break;
      hi *= 1.7;
      if (hi > 2e7) return null;
    }
    vh = f(hi);
    if (!isFinite(vh) || vh > target) return null;
    for (var i = 0; i < 110; i++) {
      var mid = (lo + hi) / 2, vm = f(mid);
      if (!isFinite(vm) || vm > target) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  /* ─────────────── Core / Core+ 역산 매각가 ─────────────── */
  function isDev(p) {
    var s = String(p.name || '') + ' ' + String(p.status || '') + ' ' + String(p.form || '') + ' ' + String(p.stage || '');
    if (/개발\s*부지|개발부지|선매입|선임차|신축|공모/.test(s)) return true;
    return false;
  }
  function coreOf(p) {
    var o = { status: 'na', reason: '', irr: null, coc: null, price: null, hotelCap: false };
    if (p.sec === '호텔') {
      var hc = HOTEL_ENTRY[p.id];
      var b = buyOf(p);
      var base = (b && b.v > 0) ? b.v : (p.value != null ? Number(p.value) : null);
      if (hc && base > 0) {
        var noi = base * hc.entryCap / 100;
        var prof = profile();
        o.price = noi / (prof.coreIrr / 100);
        o.hotelCap = true; o.entryCap = hc.entryCap; o.noi = noi; o.src = hc.src;
        o.status = 'ok';
        return o;
      }
      o.reason = '산출 제외 — 호텔(임대·OPEX 모델 없음' + (hc ? '' : ' · entry cap 지표 없음') + ')';
      return o;
    }
    if (p.sec !== '오피스' && p.sec !== '물류') { o.reason = '산출 제외 — ' + p.sec + ' (임대·NOI 모델 없음)'; return o; }
    if (isDev(p)) { o.reason = '검토 제외 — 개발 사업지(준공 전 임대·NOI 아님)'; return o; }
    if (!(Number(p.area) > 0)) { o.reason = '검토 불가 — 면적 미기재'; return o; }
    var sc = SC();
    var mk = sc && sc.marketOf ? sc.marketOf(p) : null;
    if (!mk) { o.reason = '검토 불가 — 시장 임대료·공실·Cap 근거 없음'; return o; }
    if (mk.blocked) { o.reason = '산출 제외 — ' + mk.reason; return o; }
    var cp = capParams(p);
    o.ltv = cp.ltv; o.rate = cp.rate; o.ltvAssumed = cp.ltvAssumed; o.rateAssumed = cp.rateAssumed; o.mk = mk;
    var prof = profile();
    o.irr = solveX(p, mk, cp.ltv, cp.rate, 'irr', prof.coreIrr, null, p.value != null ? Number(p.value) : 1000);
    o.coc = solveX(p, mk, cp.ltv, cp.rate, 'coc', prof.coreCoc, null, p.value != null ? Number(p.value) : 1000);
    if (o.irr != null && o.coc != null) { o.price = Math.min(o.irr, o.coc); o.which = (o.irr <= o.coc) ? 'irr' : 'coc'; }
    else if (o.irr != null) { o.price = o.irr; o.which = 'irr'; }
    else if (o.coc != null) { o.price = o.coc; o.which = 'coc'; }
    if (o.price == null) o.reason = '산출 불가 — 시장 임대료·Exit Cap 기준으로 요구수익률에 닿지 않음';
    else o.status = 'ok';
    return o;
  }

  /* ─────────────── Value-Add — 증축 · 호텔 · 데이터센터 컨버전 ─────────────── */
  function farCtxOf(p) {
    var F = window.JKCM_FAR || {};
    var it = (F.items || {})[p.id] || null;
    var un = (F.unresolved || {})[p.id] || null;
    var vz = vzOf(p.id);
    var allowed = null, hotelFar = null;
    if (it && Number(it.officeFar) > 0) allowed = Number(it.officeFar);
    if (p.sec === '호텔' && it && Number(it.hotelFar) > 0) allowed = Number(it.hotelFar);
    if (it && Number(it.hotelFar) > 0) hotelFar = Number(it.hotelFar);
    var cur = null, curSrc = '';
    if (it && it.bld && it.bld.far != null && isFinite(Number(it.bld.far))) { cur = Number(it.bld.far); curSrc = '건축물대장 용적률(2026-10)'; }
    if (cur == null) {
      var A = window.JKCM_ANALYSIS;
      if (A && A.seed) {
        try {
          var sd = A.seed(p, assetOf(p.id));
          var siteM2 = sd && sd.site ? Number(sd.site.m2) : 0;
          if (siteM2 > 0 && Number(p.area) > 0) { cur = Math.round(Number(p.area) / (siteM2 / PY) * 1000) / 10; curSrc = '연면적÷대지면적 산출'; }
        } catch (e) { /* noop */ }
      }
    }
    /* 2026-12-24 고시 검증값 우선 — 상위 오피스 20건 */
    if (vz) {
      if (vz.far && vz.far.cur != null && isFinite(Number(vz.far.cur))) { cur = Number(vz.far.cur); curSrc = '건축물대장 용적률(고시 검증 2026-12-24)'; }
      if (vz.far && vz.far.allowed != null && isFinite(Number(vz.far.allowed))) allowed = Number(vz.far.allowed);
      if (vz.hotelAllowed === null) hotelFar = null;
      else if (vz.hotelAllowed != null && isFinite(Number(vz.hotelAllowed))) hotelFar = Number(vz.hotelAllowed);
    }
    var head = (cur != null && allowed != null) ? Math.round((allowed - cur) * 10) / 10 : null;
    return { it: it, un: un, vz: vz, allowed: allowed, hotelFar: hotelFar, cur: cur, curSrc: curSrc, head: head };
  }
  function vaCompute(p, st, mk, cp, prof) {
    var area = Number(p.area) || 0;
    var capex = area * Number(st.capPerPy) / 1e4;   /* 만원/평 × 평 ÷ 1e4 = 억 */
    var over = {
      rent_per_py_month: mk.rentWon * (1 + Number(st.uplift) / 100),
      vacancy_pct: Math.max(0, mk.vacPct - Number(st.vacancy)),
      capex_initial: Math.round(capex * 10) / 10,
      exit_cap_pct: mk.capPct + Number(st.exitCap),
      rent_growth_pct: 2.0 + Number(st.growth),
      hold_years: 5
    };
    var price = solveX(p, mk, cp.ltv, cp.rate, 'irr', prof.vaIrr, over, p.value != null ? Number(p.value) : 1000);
    return { price: price, capex: capex, over: over };
  }
  function stratNote(st, mk) {
    return '임대료 ' + (st.uplift > 0 ? '+' : '') + st.uplift + '% · 공실 ' + (st.vacancy > 0 ? '−' : (st.vacancy < 0 ? '+' : '')) + Math.abs(st.vacancy) +
      '%p · CapEx ' + comma(st.capPerPy) + '만원/평 · Exit Cap ' + (mk.capPct + st.exitCap).toFixed(2) + '% · 성장 ' + (2.0 + st.growth).toFixed(1) + '% · 5년';
  }
  function statusWord(st) { return st === 'ok' ? '산출' : (st === 'no' ? '비적합' : (st === 'cond' ? '조건부·참고' : '검토 불가')); }

  function vaExp(p, prof) {
    var o = { k: 'exp', label: '증축', status: '', price: null, reason: '', note: '' };
    if (p.sec === '골프' || p.sec === '데이터센터' || p.sec === '호텔') { o.status = 'no'; o.reason = '검토 제외 — ' + p.sec + ' 증축 모델 없음'; return o; }
    if (isDev(p)) { o.status = 'no'; o.reason = '검토 제외 — 개발 사업지(준공 전)'; return o; }
    var fc = farCtxOf(p);
    var vz = fc.vz;
    o.vz = vz;
    if (vz && vz.expand === '불가(포화)') { o.status = 'no'; o.reason = '비적합 — 지구단위계획 용적률 포화(' + vzFarTxt(vz) + (vz.gosi && vz.gosi !== '—' ? ' · ' + vz.gosi : '') + ', ' + ((vz.far && vz.far.src) || '') + ')'; return o; }
    if (!fc.it && !vz) { o.status = 'na'; o.reason = '검토 불가 — 용도지역·허용 용적률 조사본 없음' + (fc.un ? ' (' + fc.un.note + ')' : ''); return o; }
    if (fc.allowed == null) { o.status = 'na'; o.reason = '검토 불가 — 허용 용적률 미확인' + (vz && vz.far && vz.far.basis ? ' (' + vz.far.basis + ')' : ''); return o; }
    if (fc.cur == null) { o.status = 'na'; o.reason = '검토 불가 — 현황 용적률·대지면적 미확인(허용 ' + n1(fc.allowed) + '%)'; return o; }
    if (fc.head <= 0) { o.status = 'no'; o.reason = '비적합 — 여유 용적률 없음(현황 ' + n1(fc.cur) + '% / 허용 ' + n1(fc.allowed) + '%)'; return o; }
    if (fc.head < 5) { o.status = 'no'; o.reason = '비적합 — 여유 용적률 미미(' + pctp(fc.head) + ', 현황 ' + n1(fc.cur) + '% / 허용 ' + n1(fc.allowed) + '%)'; return o; }
    var sc = SC(), mk = sc && sc.marketOf ? sc.marketOf(p) : null;
    if (!mk || mk.blocked || !(Number(p.area) > 0)) { o.status = 'na'; o.reason = '검토 불가 — 시장 임대료·면적 근거 없음'; return o; }
    var st = vaStrat('증축');
    if (!st) { o.status = 'na'; o.reason = '검토 불가 — 밸류애드 전략 가정(VA_STRAT) 없음'; return o; }
    var cp = capParams(p);
    var res = vaCompute(p, st, mk, cp, prof);
    o.head = fc.head; o.cur = fc.cur; o.allowed = fc.allowed;
    o.note = '여유 ' + pctp(fc.head) + ' (현황 ' + n1(fc.cur) + '% / 허용 ' + n1(fc.allowed) + '%, ' + fc.curSrc + ') · CapEx ' + comma(res.capex) + '억 · ' + stratNote(st, mk);
    if (res.price == null) { o.status = 'na'; o.reason = '산출 불가 — ' + prof.vaIrr.toFixed(1) + '% IRR 조건 성립 안 함'; return o; }
    o.status = 'ok'; o.price = res.price; o.capex = res.capex;
    return o;
  }

  function vaHotel(p, prof) {
    var o = { k: 'hotel', label: '호텔 컨버전', status: '', price: null, reason: '', note: '' };
    if (p.sec === '호텔') { o.status = 'no'; o.reason = '비적합 — 이미 호텔'; return o; }
    if (p.sec !== '오피스') { o.status = 'no'; o.reason = '검토 제외 — 오피스 전환 전략 아님'; return o; }
    if (isDev(p)) { o.status = 'no'; o.reason = '검토 제외 — 개발 사업지(준공 전)'; return o; }
    var vz0 = vzOf(p.id);
    if (vz0) o.vz = vz0;
    if (vz0 && vz0.lodging && vz0.lodging.s === '불허') { o.status = 'no'; o.reason = '비적합 — 지구단위계획 숙박 불허' + (vz0.gosi && vz0.gosi !== '—' ? ' (' + vz0.gosi + ')' : '') + (vz0.lodging.note ? ' · ' + vz0.lodging.note : ''); return o; }
    var fc = farCtxOf(p);
    if (!fc.it && !vz0) { o.status = 'na'; o.reason = '검토 불가 — 용도지역 조사본 없음'; return o; }
    var it = fc.it;
    var allowed = fc.hotelFar;
    if (allowed == null) {
      var hn = String((it && it.hotelNote) || (vz0 && vz0.lodging && vz0.lodging.note) || '');
      if (/변동 없음/.test(hn)) { o.status = 'no'; o.reason = '비적합 — ' + ((it && it.zone) || (vz0 && vz0.zone) || '용도지역') + ' 관광숙박 완화 대상 아님'; return o; }
      o.status = 'na'; o.reason = '검토 불가 — ' + (hn || '관광숙박 완화 조항 확인 필요'); return o;
    }
    if (fc.cur != null && fc.cur >= allowed) { o.status = 'no'; o.reason = '비적합 — 호텔 허용 용적률(' + n1(allowed) + '%) 대비 현황 초과(' + n1(fc.cur) + '%)'; return o; }
    var sc = SC(), mk = sc && sc.marketOf ? sc.marketOf(p) : null;
    if (!mk || mk.blocked || !(Number(p.area) > 0)) { o.status = 'na'; o.reason = '검토 불가 — 시장 임대료·면적 근거 없음'; return o; }
    var st = vaStrat('오피스→호텔');
    if (!st) { o.status = 'na'; o.reason = '검토 불가 — 밸류애드 전략 가정(VA_STRAT) 없음'; return o; }
    var cp = capParams(p);
    var res = vaCompute(p, st, mk, cp, prof);
    o.note = '호텔 허용 ' + n1(allowed) + '%' + (it && it.hotelMax ? '(한시 ' + n1(it.hotelMax) + '%)' : '') + ' · CapEx ' + comma(res.capex) + '억 · ' + stratNote(st, mk);
    if (res.price == null) { o.status = 'na'; o.reason = '산출 불가 — ' + prof.vaIrr.toFixed(1) + '% IRR 조건 성립 안 함'; return o; }
    o.status = 'ok'; o.price = res.price; o.capex = res.capex;
    /* 2026-12-24 — 지구단위계획 검증 대상(vz)에서 숙박이 '허용'이 아니면(조건부·미확인)
       호텔 컨버전 가격은 '조건부·참고'로만 표시하고 적용 매각가·순위에서 제외합니다. */
    var vls = (vz0 && vz0.lodging) ? String(vz0.lodging.s || '') : '';
    if (vz0 && vls !== '허용') {
      o.cond = true; o.condGrade = vls || '미확인';
      o.condNote = (vls === '조건부')
        ? ('조건부 — 지구단위계획상 숙박 조건부 허용(' + (vz0.lodging.note || '') + ')')
        : ('고시 미확인 — 숙박 허용 여부 미확인' + (vz0.lodging && vz0.lodging.note ? ' (' + vz0.lodging.note + ')' : ''));
      o.reason = o.condNote;
    }
    return o;
  }

  function powerOf(p) {
    var txt = JSON.stringify(assetOf(p.id).facts || []) + ' ' + String(p.size || '') + ' ' + String(p.det || '') + ' ' + String(p.note || '') + ' ' + String(p.prep || '') + ' ' + String(p.status || '');
    var m = txt.match(/(\d+(?:\.\d+)?)\s*MW/);
    if (m) return { mw: Number(m[1]), txt: m[0] };
    if (/DC\s*전환|데이터센터\s*전환|전력\s*확보|대용량\s*전력|수전\s|수전\s?여력|전력\s*인입/.test(txt)) return { mw: null, txt: '전력 언급' };
    return null;
  }
  function vaDc(p, prof) {
    var o = { k: 'dc', label: '데이터센터 컨버전', status: '', price: null, reason: '', note: '' };
    if (p.sec === '데이터센터') { o.status = 'no'; o.reason = '비적합 — 이미 데이터센터'; return o; }
    if (p.sec !== '오피스' && p.sec !== '물류') { o.status = 'no'; o.reason = '검토 제외 — ' + p.sec + ' 전환 전략 없음'; return o; }
    var vz = vzOf(p.id);
    if (vz) o.vz = vz;
    if (vz && vz.dc && vz.dc.s === '불허') { o.status = 'no'; o.reason = '비적합 — 지구단위계획 데이터센터 불허' + (vz.gosi && vz.gosi !== '—' ? ' (' + vz.gosi + ')' : '') + (vz.dc.note ? ' · ' + vz.dc.note : ''); return o; }
    if (isDev(p)) { o.status = 'no'; o.reason = '검토 제외 — 개발 사업지(준공 전)'; return o; }
    var pw = powerOf(p);
    if (!pw) { o.status = 'na'; o.reason = '검토 불가 — 전력(수전) 여력·층고 등 전환 조건 미확인'; return o; }
    if (pw.mw == null) { o.status = 'na'; o.reason = '검토 불가 — 전력 용량(MW) 미확보(전환 후보 언급만)'; return o; }
    var sc = SC(), mk = sc && sc.marketOf ? sc.marketOf(p) : null;
    if (!mk || mk.blocked || !(Number(p.area) > 0)) { o.status = 'na'; o.reason = '검토 불가 — 시장 임대료·면적 근거 없음'; return o; }
    var st = vaStrat(p.sec === '물류' ? '물류→데이터센터' : '오피스→데이터센터');
    if (!st) { o.status = 'na'; o.reason = '검토 불가 — 밸류애드 전략 가정(VA_STRAT) 없음'; return o; }
    var cp = capParams(p);
    var res = vaCompute(p, st, mk, cp, prof);
    o.mw = pw.mw;
    o.note = '전력 ' + pw.mw + 'MW 확보(' + pw.txt + ') · CapEx ' + comma(res.capex) + '억 · ' + stratNote(st, mk) + ' · 전력·상면료 실사 전 가정';
    if (res.price == null) { o.status = 'na'; o.reason = '산출 불가 — ' + prof.vaIrr.toFixed(1) + '% IRR 조건 성립 안 함'; return o; }
    o.status = 'ok'; o.price = res.price; o.capex = res.capex;
    return o;
  }

  /* ─────────────── 물건 1건 종합 ─────────────── */
  var MEMO = {};
  function evalOf(p) {
    if (MEMO[p.id]) return MEMO[p.id];
    var prof = profile();
    var r = { id: p.id, p: p, name: p.name, sec: p.sec, owner: (p.owner || p.ownerRaw || '미확인'), region: p.region || '' };
    r.gray = grayOf(p);
    var b = buyOf(p);
    r.buy = b;
    if (b) {
      r.acqPct = acqPctOf(p);
      r.acqAmt = b.v * r.acqPct / 100;
      r.basisTotal = b.v + r.acqAmt;
    }
    r.core = coreOf(p);
    r.va = { exp: vaExp(p, prof), hotel: vaHotel(p, prof), dc: vaDc(p, prof) };
    var cands = [];
    if (r.core.price != null) cands.push({ key: 'core', label: 'Core/Core+', price: r.core.price });
    ['exp', 'hotel', 'dc'].forEach(function (k) {
      /* 조건부·참고(지구단위계획상 숙박 조건부·고시 미확인 등)는 적용 매각가·순위에서 제외 */
      if (r.va[k].price != null && !r.va[k].cond) cands.push({ key: k, label: 'Value-Add ' + r.va[k].label, price: r.va[k].price });
    });
    cands.sort(function (a, c) { return c.price - a.price; });
    r.cands = cands;
    r.appPrice = cands.length ? cands[0].price : null;
    r.appKey = cands.length ? cands[0].key : '';
    r.appLabel = cands.length ? cands[0].label : '';
    r.seller = null;
    if (b && b.when && r.appPrice != null) {
      var n = (NOW_POS - qpos(b.when)) / 4;
      if (!(n > 0.25)) n = 0.25;
      var mult = r.appPrice / r.basisTotal;
      r.seller = { n: n, mult: mult, irr: (Math.pow(mult, 1 / n) - 1) * 100, appPrice: r.appPrice };
    }
    MEMO[p.id] = r;
    return r;
  }
  function tierOf(r) { return r.seller ? 0 : (r.buy ? 1 : 2); }
  function multOf(r) {
    if (!r.buy || r.appPrice == null || !(r.buy.v > 0)) return null;
    return r.appPrice / r.basisTotal;
  }
  function allRows(list) {
    var arr = (list || propsAll()).map(evalOf);
    arr.sort(function (a, b) {
      var ta = tierOf(a), tb = tierOf(b);
      if (ta !== tb) return ta - tb;
      if (ta === 0) { if (b.seller.irr !== a.seller.irr) return b.seller.irr - a.seller.irr; }
      else if (ta === 1) {
        var ma = multOf(a), mb = multOf(b);
        if (ma == null && mb != null) return 1;
        if (mb == null && ma != null) return -1;
        if (ma != null && mb != null && Math.abs(mb - ma) > 1e-9) return mb - ma;
      } else {
        var pa = a.appPrice == null ? -1 : a.appPrice, pb = b.appPrice == null ? -1 : b.appPrice;
        if (pb !== pa) return pb - pa;
      }
      return String(a.name).localeCompare(String(b.name));
    });
    return arr;
  }
  var RANK = null;
  function rankMap() {
    if (RANK) return RANK;
    RANK = {};
    var arr = allRows();
    arr.forEach(function (r, i) { RANK[r.id] = { rank: i + 1, total: arr.length }; });
    return RANK;
  }
  function rankOf(id) { var m = rankMap(); return m[id] ? m[id].rank : null; }

  /* ─────────────── 요약 ─────────────── */
  function summaryOf(arr) {
    var c = { n: arr.length, irrN: 0, coreN: 0, vaN: 0, expN: 0, hotelN: 0, dcN: 0, condN: 0, tierB: 0, tierC: 0, grayAdv: 0, grayDone: 0, noPrice: 0 };
    arr.forEach(function (r) {
      if (r.seller) c.irrN++;
      if (r.core.price != null) c.coreN++;
      var v = false;
      ['exp', 'hotel', 'dc'].forEach(function (k) {
        if (r.va[k].price != null) { if (r.va[k].cond) c.condN++; else { v = true; c[k + 'N']++; } }
      });
      if (v) c.vaN++;
      if (!r.buy) c.tierC++;
      else if (!r.seller) c.tierB++;
      if (r.gray.tone === 'adv') c.grayAdv++;
      if (r.gray.tone === 'done') c.grayDone++;
      if (r.appPrice == null) c.noPrice++;
    });
    return c;
  }
  function sumHTML(c) {
    function cell(n, l, cls) { return '<div class="exsumc' + (cls ? ' ' + cls : '') + '"><b>' + n + '</b><span>' + l + '</span></div>'; }
    return '<div class="exsum">' +
      cell(c.n, '대상 전체') +
      cell(c.irrN, '매도인 IRR 산출(우선순위)') +
      cell(c.coreN, 'Core/Core+ 역산 가능') +
      cell(c.vaN, 'Value-Add 역산 가능(증축 ' + c.expN + ' · 호텔 ' + c.hotelN + ' · DC ' + c.dcN + ')') +
      cell(c.condN, 'Value-Add 조건부·참고(적용·순위 제외)', 'excondc') +
      cell(c.tierB, '매입시점 미확인(뒤로)') +
      cell(c.tierC, '매입원본 미확인(맨 뒤)') +
      cell(c.grayAdv + c.grayDone, '회색톤(자문사 선정 ' + c.grayAdv + ' · 거래 완료 ' + c.grayDone + ')', 'exgrayc') +
      '</div>';
  }

  /* ─────────────── HTML — 셀 ─────────────── */
  function grayBadge(g) {
    if (!g || !g.tone) return '';
    return '<span class="exbadge exb-' + g.tone + '" title="' + esc(g.note || g.label) + '">' + esc(g.label) + '</span>';
  }
  function buyCell(r) {
    var p = r.p, B = window.JKCM_BUY || null;
    if (!r.buy) {
      var pb = (p.value != null && Number(p.value) > 0) ? (String(p.basis || '금액') + ' ' + comma(p.value) + '억') : '금액 미공개';
      return '<td class="num exprice"><span class="exmut">원본 미확인</span><span class="scoremut">' + esc(pb) + '</span></td>';
    }
    var stake = (B && B.stakeOf) ? B.stakeOf(p) : ((r.buy.stakePct && r.buy.stakeBuy) ? { pct: r.buy.stakePct, price: r.buy.stakeBuy, whole: r.buy.v } : null);
    var when = r.buy.when ? whenTxt(r.buy.when) : '';
    var head = stake
      ? ((when || '매입시점 미확인') + ' 매입 · 건물 전체 환산 ' + comma(r.buy.v) + '억(지분 ' + stake.pct + '% 매각 ' + comma(stake.price) + '억 기준, 추산)')
      : (when ? (when + ' 매입 ' + comma(r.buy.v) + '억') : ('매입가 ' + comma(r.buy.v) + '억 · 매입시점 미확인'));
    var sub = [];
    if (r.acqPct > 0) sub.push(head + ' + 부대비용 ' + r.acqPct + '% ' + comma(r.acqAmt) + '억');
    else sub.push(head + ' · 부대비용 미반영(가정 없음)');
    if (r.buy.basis || r.buy.src) sub.push([r.buy.basis, r.buy.src].filter(Boolean).join(' · '));
    if (r.buy.note) sub.push(r.buy.note);
    if (B && B.stakeWarn) { var sw = B.stakeWarn(p); if (sw) sub.push(sw); }
    if (B && B.scopeWarn) { var scw = B.scopeWarn(p); if (scw) sub.push(scw); }
    return '<td class="num exprice"><b>' + comma(r.basisTotal) + '억</b>' +
      sub.map(function (s) { return '<span class="scoremut' + (/^⚠/.test(s) ? ' buywarn' : '') + '">' + esc(s) + '</span>'; }).join('') + '</td>';
  }
  function coreCell(r, adm) {
    var c = r.core;
    if (c.price == null) return '<td class="num"><span class="exmut">—</span><span class="scoremut">' + esc(c.reason || '산출 불가') + '</span></td>';
    if (c.hotelCap) {
      if (!adm) return '<td class="num exprice"><b>' + comma(c.price) + '억</b><span class="scoremut">호텔 entry cap 기준</span></td>';
      return '<td class="num exprice"><b>' + comma(c.price) + '억</b><span class="scoremut">호텔 entry cap ' + n2(c.entryCap) + '% → ' + n1(profile().coreIrr) + '% 기준</span><span class="scoremut">' + esc(c.src || '') + '</span></td>';
    }
    if (!adm) return '<td class="num exprice"><b>' + comma(c.price) + '억</b><span class="scoremut">역산 매각가</span></td>';
    var sub = 'IRR ' + n1(profile().coreIrr) + '% 기준 ' + comma(c.irr) + '억 · CoC ' + n1(profile().coreCoc) + '% 기준 ' + comma(c.coc) + '억';
    return '<td class="num exprice"><b>' + comma(c.price) + '억</b><span class="scoremut">' + esc(sub) + '</span>' +
      '<span class="scoremut">보수적 = ' + (c.which === 'coc' ? 'CoC' : 'IRR') + ' 기준</span></td>';
  }
  function vaShort(o) {
    if (!o) return '—';
    if (o.price != null) return o.label + ' ' + comma(o.price) + '억' + (o.cond ? '(조건부·참고)' : '');
    return o.label + ' ' + statusWord(o.status);
  }
  function condBestOf(r) {
    var cb = null, ck = '';
    ['exp', 'hotel', 'dc'].forEach(function (k) {
      var o = r.va[k];
      if (o.price != null && o.cond && (cb == null || o.price > cb)) { cb = o.price; ck = k; }
    });
    return cb == null ? null : { price: cb, key: ck, label: r.va[ck].label, obj: r.va[ck] };
  }
  function vaCell(r, adm) {
    var best = null, bk = '';
    ['exp', 'hotel', 'dc'].forEach(function (k) {
      var o = r.va[k];
      if (o.price != null && !o.cond && (best == null || o.price > best)) { best = o.price; bk = k; }
    });
    var cb = condBestOf(r);
    var vzb = vzBadgeHTML(vzOf(r.id), true);
    if (!adm) {
      if (best == null) return '<td class="num"><span class="exmut">—</span>' + (cb ? '<span class="scoremut excondtxt">조건부·참고 ' + esc(cb.label) + ' ' + comma(cb.price) + '억</span>' : '') + vzb + '</td>';
      return '<td class="num exprice"><b>' + comma(best) + '억</b><span class="scoremut">' + esc(r.va[bk].label) + '</span>' + (cb ? '<span class="scoremut excondtxt">조건부·참고 ' + esc(cb.label) + ' ' + comma(cb.price) + '억</span>' : '') + vzb + '</td>';
    }
    var sub = [vaShort(r.va.exp), vaShort(r.va.hotel), vaShort(r.va.dc)].join(' · ');
    if (best == null) return '<td class="num"><span class="exmut">—</span><span class="scoremut">' + esc(sub) + '</span>' + vzb + '</td>';
    return '<td class="num exprice"><b>' + comma(best) + '억</b><span class="scoremut">' + esc(r.va[bk].label + ' IRR ' + n1(profile().vaIrr) + '% 기준') + '</span><span class="scoremut">' + esc(sub) + '</span>' + vzb + '</td>';
  }
  function sellerCell(r) {
    if (r.seller) {
      var cls = r.seller.irr >= 10 ? 'scoregood' : (r.seller.irr < 0 ? 'scorebad' : '');
      return '<td class="num exirr"><span class="' + cls + '">' + sgn(r.seller.irr, 1) + '</span>' +
        '<span class="scoremut">×' + n2(r.seller.mult) + ' · ' + n1(r.seller.n) + '년</span></td>';
    }
    if (r.buy && !r.buy.when) {
      var m = multOf(r);
      return '<td class="num"><span class="exmut">시점 미확인</span>' + (m != null ? '<span class="scoremut">총 ' + (m >= 1 ? '×' + n2(m) : n2(m) + '배') + ' (연환산 불가)</span>' : '<span class="scoremut">매각가 미산출</span>') + '</td>';
    }
    if (r.buy && r.buy.when && r.appPrice == null) return '<td class="num"><span class="exmut">매각가 미산출</span></td>';
    return '<td class="num"><span class="exmut">원본 미확인</span></td>';
  }
  function statusCell(r) {
    var p = r.p, a = assetOf(p.id);
    var st = String(p.status || '').trim();
    var ast = String(a.status || '').trim();
    if (r.gray.tone === 'done' && /매각|종결|완료/.test(ast)) st = ast;
    if (!st) st = ast || '미기재';
    return '<td class="exst">' + grayBadge(r.gray) + '<span class="scoremut">' + esc(st) + '</span></td>';
  }
  function tableHead(adm, prof) {
    return '<thead><tr>' +
      '<th>순위</th><th>물건</th><th class="num">매도인 매입원본<br>(부대비용 포함)</th>' +
      '<th class="num">Core/Core+ 역산 매각가' + (adm ? '<br>(IRR ' + n1(prof.coreIrr) + '% · CoC ' + n1(prof.coreCoc) + '% 보수)' : '') + '</th>' +
      '<th class="num">Value-Add 역산 매각가' + (adm ? '<br>(IRR 12% · 최적 전략)' : '') + '</th>' +
      '<th>적용 전략</th><th class="num">매도인 IRR<br>(매입원본 → 매각가)</th><th>상태</th></tr></thead>';
  }
  function rowHTML(r, rank, adm) {
    var p = r.p;
    var cls = 'exrow' + (r.gray.tone ? ' exgray exgray-' + r.gray.tone : '');
    var nm = '<button type="button" class="lnk" data-kind="asset" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>';
    return '<tr class="' + cls + '" data-exrow="' + esc(p.id) + '">' +
      '<td class="num exrank"><b>' + rank + '</b>' + (r.gray.tone ? '<span class="exmut">' + esc(r.gray.label) + '</span>' : '') + '</td>' +
      '<td class="exname"><span class="scorename">' + nm + '</span><span class="scoremut">' + esc(p.sec + ' · ' + r.owner) + '</span></td>' +
      buyCell(r) + coreCell(r, adm) + vaCell(r, adm) +
      '<td class="exstrategy">' + (r.appLabel ? '<b>' + esc(r.appLabel) + '</b><span class="scoremut">' + comma(r.appPrice) + '억</span>' : '<span class="exmut">—</span>') + '</td>' +
      sellerCell(r) + statusCell(r) + '</tr>';
  }

  function rankBlockHTML(list) {
    var adm = isAdminMode();
    var arr = allRows(list);
    var c = summaryOf(arr);
    var rows = arr.map(function (r, i) { return rowHTML(r, i + 1, adm); }).join('');
    var prof = profile();
    var h = '<div class="block scorerank exitrank" id="exitRankAll">' +
      '<h2>📈 역산 매각가 · 매도인 IRR 우선순위 — ' + arr.length + '건 전체 <span>' + (adm ? ('Core/Core+ ' + n1(prof.coreIrr) + '%·CoC ' + n1(prof.coreCoc) + ' · Value-Add IRR ' + n1(prof.vaIrr) + '% · ') : '') + '매도인 매입원본(부대비용 포함) 대비 역산 매각가 IRR 높은 순</span></h2>' +
      sumHTML(c) +
      '<div class="exctl"><label class="exhide"><input type="checkbox" data-ex-hidegray="1"> 회색톤(자문사 선정·거래 완료) ' + (c.grayAdv + c.grayDone) + '건 제외하고 보기</label>' +
      '<span class="exlegend">회색톤 = 거래 완료(매각 완료·종결) 또는 자문사 선정·매각 주관 진행(티저·마케팅 이후 단계) — 클릭·상세·딜 자료실은 그대로 열립니다.</span></div>' +
      '<div class="scorewrap exitwrap"><table class="anat scoret exitt">' + tableHead(adm, prof) + '<tbody>' + rows + '</tbody></table></div>' +
      '<p class="ananote"><b>읽는 법</b> — 역산 매각가 = 요구수익률' + (adm ? ('(Core/Core+ IRR ' + n1(prof.coreIrr) + '%·CoC ' + n1(prof.coreCoc) + '% / 밸류애드 IRR ' + n1(prof.vaIrr) + '%)') : '') + '을 맞추는 매수자의 <b>최대 매수 가능 가격</b>입니다. ' +
      '적용 매각가 = 산출 가능한 전략(Core/Core+ · 증축 · 호텔 컨버전 · 데이터센터 컨버전) 중 가장 높은 역산 매각가입니다. <b>지구단위계획 고시 검증에서 숙박이 조건부·미확인인 오피스는 호텔 컨버전을 조건부·참고로만 표시하고 적용 매각가·순위·매도인 IRR에서 제외</b>했습니다. ' +
      '매도인 IRR = (적용 매각가 ÷ 매도인 매입원본)^(1/보유연수) − 1 — <b>가격 차익 기준 연환산</b>(운영 현금흐름 제외) · 보유연수 = 매입시점 → 2026.4Q(현재) · 연도만 확인된 매입시점은 2분기 기준. ' +
      '매입원본 = 매입가' + (adm ? ' + 취득 부대비용(오피스 6.4% · 물류 4.6% 가정, 그 외 섹터 미반영)' : ' (부대비용 포함 — 섹터별 가정)') + '. ' +
      '<b>매입가 옆에는 매입 시점을 병기</b>했고, 시점이 확인되지 않으면 ‘매입시점 미확인’으로 둡니다. ' +
      '<b>지분 일부 매각(예: 카카오 판교아지트 — 지분 49.9% 매각 4,800억)</b>은 건물 전체 거래가 아니므로 전체 환산값(추산)으로 계산하고 ⚠ 경고를 붙였습니다. ' +
      '매입시점이 없어 IRR 산출이 안 되는 물건은 뒤로(시점 미확인), 매입원본이 없는 물건은 맨 뒤(원본 미확인)로 보냈습니다. ' +
      '<b>지구단위계획 고시 검증</b> — 매도인 IRR 상위 오피스 20건은 2026-12-24 실제 지구단위계획·정비구역 고시, 숙박/데이터센터 허용 여부, 건축물대장 용적률(현황 vs 허용)을 확인해 반영(<b>🏛️ 고시 검증</b> 배지 · 상세 카드에 근거 표). 검증 결과 숙박 불허는 호텔 컨버전 비적합, <b>숙박 조건부·미확인은 조건부·참고(적용 매각가·순위 제외)</b>, 용적률 포화는 증축 비적합으로 반영했고, 확인되지 않은 항목·나머지 121건은 <b>고시 미확인(일괄 가정)</b>으로 표시했습니다. INNO88(off-061)의 케펠자산운용 CF 모델(2026-06-10)과 제안서·IM 원문 E.NOC 3종(312,147·303,106·319,762원)·렌트롤 실적, 제안서 vFFF(2025.10)·다온(idab) 2025.06 외부 가치추정은 상세 카드·밸류에이션 탭에 참고로 분리 병기했습니다.</p>' +
      (adm ? ('<details class="exassume"><summary>가정 · 산식 자세히 (공통 상수 · Value-Add 전략 가정)</summary>' +
      '<div class="exassumeb">' +
      '<p class="ananote"><b>Core/Core+</b> — 사내 요구수익률 프로필(VA_PROFILE · 코어 앤 코어플러스): 레버드 IRR ' + n1(prof.coreIrr) + '% · 평균 CoC ' + n1(prof.coreCoc) + '%. ' +
      '입력: 시장 임대료·공실·Exit Cap은 잣대 v2와 같음(오피스 RSquare 2026 Q3 권역×규모 명목임대료·공실 · BBD Cap 대용치 4.2% / 물류 CM DA1 2026 2Q · 3Q Cap), ' +
      '임대면적 = props.area(연면적) × 100%(계약면적≈연면적 — 종로플레이스 13,835평 확인, 70% 환산은 참고 토글), 임대면적 100% · 관리비 별도 수령 가정(순 OPEX 오피스 5%·물류 10% — 실측 보정, 잣대 v2 가정 상수 참조), 임대료 상승 2%/년, 보유 3년, 매각 부대비용 0.5%, 취득 부대비용 6.4%(오피스)/4.6%(물류), ' +
      'LTV·금리 = 자본구조 기록(없으면 LTV 60% · 오피스 4.6%/물류 5.0% 가정). IRR 기준(레버드 IRR ' + n1(prof.coreIrr) + '%)과 CoC 기준(평균 CoC ' + n1(prof.coreCoc) + '%)을 각각 역산해 <b>작은 값(보수적)</b>을 씁니다.</p>' +
      '<p class="ananote"><b>Value-Add</b> — 밸류애드 IRR ' + n1(prof.vaIrr) + '% · 전략 가정은 valuation.js 밸류애드 전략(VA_STRAT) 기본값 그대로: ' +
      '① 증축 = 임대료 +12% · 공실 −1%p · CapEx 700만원/평 · Exit Cap −0.2%p · 성장 2.3% ' +
      '② 호텔 컨버전 = 임대료 +45% · 공실 0 · CapEx 500만원/평 · Exit Cap +0.8%p · 성장 4% ' +
      '③ 데이터센터 컨버전 = 임대료 +150% · 공실 0 · CapEx 600만원/평(물류 650) · Exit Cap +0.5%p · 성장 3.5%. ' +
      '보유 5년 · CapEx = 연면적 × 단가 · 적용 조건: 증축은 허용 용적률 여유(현황 ÷ 허용)가 5%p 이상이고, 호텔 컨버전은 용도지역이 관광숙박을 허용(서울 조례 §51②1호)하며, 데이터센터 컨버전은 전력(MW) 근거가 있을 때만 산출했습니다. ' +
      '그 밖에는 <b>비적합</b>(여유 용적률 없음·용도지역 불허·이미 해당 용도) 또는 <b>검토 불가</b>(근거 미확인)로 사유를 그대로 보입니다.</p>' +
      '<p class="ananote"><b>지구단위계획 고시 검증(2026-12-24)</b> — 상위 오피스 20건(VA_ZONING_VERIFIED)은 물건별 지구단위계획구역·고시번호, 용도지역, 숙박시설·데이터센터 허용 여부, 건축물대장 용적률(현황)과 허용·상한 용적률을 고시·공공자료로 확인한 값입니다. ' +
      '숙박이 허용이면 전략을 유지하고, <b>조건부·미확인은 가격을 조건부·참고로만 표시하고 적용 매각가·순위에서 제외</b>하며, 불허·용적률 포화(여유 5%p 미만 포함)는 해당 전략을 <b>비적합</b>으로 바꿉니다. 확인되지 않은 항목과 20건 외 121건은 추정하지 않고 <b>고시 미확인(일괄 가정)</b>으로 표시합니다.</p>' +
      '<p class="ananote"><b>호텔(섹터)</b> — 임대·OPEX 모델이 없어 entry cap 지표가 확인되는 건(나인트리 호텔 동대문 7.0% · 신라스테이 천안 6.05%)만 entry cap → Core ' + n1(prof.coreIrr) + '% 기준으로 역산했습니다. ' +
      '골프·데이터센터는 역산 매각가 모델이 없어 산출 제외입니다.</p>' +
      '</div></details>') : '') +
      '<p class="anawarn">추정·가정에 기반한 내부 역산 참고치입니다 — 실제 매각가·임대차·공사비 견적으로 대체하십시오. 확인되지 않은 값은 지어내지 않고 사유를 그대로 두었습니다.</p>' +
      '</div>';
    return h;
  }

  /* ─────────────── HTML — 물건 상세 카드 (하단 매입원본 고정 표시) ─────────────── */
  function vaRowHTML(o, adm) {
    var cls = o.status === 'ok' ? (o.cond ? 'excond' : 'exok') : (o.status === 'no' ? 'exno' : 'exna');
    var val = o.price != null ? ('<b>' + comma(o.price) + '억</b>' + (o.cond ? ' <span class="excondtag">조건부·참고 · 적용 제외</span>' : '')) : ('<span class="exmut">' + esc(statusWord(o.status)) + '</span>');
    var why = adm ? (o.status === 'ok' ? ((o.cond ? '⚠ ' + (o.condNote || '조건부') + ' — 적용 매각가·순위 제외 · ' : '') + (o.note || '')) : (o.reason || '')) : (o.status === 'ok' && !o.cond ? '' : (o.cond ? '조건부·참고 · 적용 매각가·순위 제외' : statusWord(o.status)));
    var badge = vzBadgeHTML(o.vz, true);
    return '<tr class="' + cls + '"><th>' + esc(o.label) + '</th><td class="num">' + val + '</td><td>' + esc(why) + ' ' + badge + '</td></tr>';
  }
  function vzCardHTML(p) {
    var vz = vzOf(p.id);
    if (!vz) {
      return '<div class="exvzbox exvzbox-no"><b>🏛️ 지구단위계획 고시 검증</b> ' + vzBadgeHTML(null, false) +
        '<p class="kv-note">매도인 IRR 상위 오피스 20건(2026-12-24 검증 대상) 밖입니다 — 지구단위계획·숙박/DC 허용 여부·건축물대장 용적률을 개별 고시로 확인하지 않았고, 기존 일괄 가정(용도지역 조례 §51②1호·허용 용적률 조사본)으로 산출했습니다.</p></div>';
    }
    var lod = vz.lodging || {}, dc = vz.dc || {};
    function sw(s) { return s || '미확인'; }
    var okCls = (vz.expand === '가능' || lod.s === '허용' || lod.s === '조건부') ? 'exvz exvz-ok' : 'exvz exvz-yes';
    var head = (vz.far && vz.far.cur != null && vz.far.allowed != null) ? ('여유 ' + pctp(Math.round((vz.far.allowed - vz.far.cur) * 10) / 10)) : '';
    return '<div class="exvzbox"><b>🏛️ 지구단위계획 고시 검증</b> <span class="' + okCls + '">검증 2026-12-24</span>' +
      '<table class="anat exvzt"><tbody>' +
      '<tr><th>주소</th><td>' + esc(vz.addr || '') + '</td><th>용도지역</th><td>' + esc(vz.zone || '') + '</td></tr>' +
      '<tr><th>구역 · 고시</th><td colspan="3">' + esc(vz.district || '미확인') + ' · ' + esc(vz.gosi || '미확인') + ' <span class="scoremut">(' + esc(vz.gosiStatus || '') + ')</span></td></tr>' +
      '<tr><th>숙박시설</th><td><b class="exvz-s exvz-s-' + esc(sw(lod.s)) + '">' + esc(sw(lod.s)) + '</b> <span class="scoremut">' + esc(lod.note || '') + '</span></td>' +
      '<th>데이터센터</th><td><b class="exvz-s exvz-s-' + esc(sw(dc.s)) + '">' + esc(sw(dc.s)) + '</b> <span class="scoremut">' + esc(dc.note || '') + '</span></td></tr>' +
      '<tr><th>용적률</th><td>현황 <b>' + (vz.far && vz.far.cur != null ? n1(vz.far.cur) + '%' : '미확인') + '</b> / 허용 <b>' + (vz.far && vz.far.allowed != null ? n1(vz.far.allowed) + '%' : '미확인') + '</b>' + (vz.far && vz.far.max != null ? ' / 상한 ' + n1(vz.far.max) + '%' : '') + ' <span class="scoremut">' + esc((vz.far && vz.far.basis) || '') + ' · ' + esc((vz.far && vz.far.src) || '') + '</span></td>' +
      '<th>증축 여유</th><td><b>' + esc(vz.expand || '미확인') + '</b>' + (head ? ' <span class="scoremut">' + head + '</span>' : '') + '</td></tr>' +
      '<tr><th>밸류애드 포인트</th><td colspan="3">' + esc(vz.point || '') + '</td></tr>' +
      '<tr><th>출처</th><td colspan="3" class="scoremut">' + esc(vz.src || '') + '</td></tr>' +
      '</tbody></table></div>';
  }
  /* ─────────────── 외부 CF 모델 · 제안서 기준 · 검토 시나리오 HTML (2026-12-24) ─────────────── */
  function mktCompareHTML(p) {
    var cfg = MKT_COMPARE[p.id];
    if (!cfg) return '';
    var r = evalOf(p);
    if (!r.core || !r.core.mk || r.core.mk.actual) return '';
    var mk = r.core.mk;
    var area = (mk.areaPy != null) ? Number(mk.areaPy) : (Number(p.area) || 0);
    var opexFrac = 0.05;
    if (window.JKCM_SCORE && window.JKCM_SCORE.ASSUME && window.JKCM_SCORE.ASSUME.opexRatio) opexFrac = Number(window.JKCM_SCORE.ASSUME.opexRatio.office);
    if (opexFrac > 1) opexFrac = opexFrac / 100;
    var opexRatio = opexFrac * 100;
    var eff = area * mk.rentWon * 12 / 1e8;
    var income = eff * (1 - mk.vacPct / 100);
    var noi = income * (1 - opexFrac);
    var val = noi / (mk.capPct / 100);
    var b = r.buy;
    var acqTxt = '';
    if (b) acqTxt = ' · 취득원가 ' + comma(r.basisTotal) + '억(매입 ' + comma(b.v) + '억×' + (1 + r.acqPct / 100).toFixed(3) + ')';
    var h = '<div class="excfbox" id="exmkt-' + esc(p.id) + '"><b>📊 ' + esc(cfg.label) + '</b> <span class="exvz exvz-yes">가정 — 실적 확인 시 변동</span>' +
      '<p class="kv-note">시장 명목임대료 ' + comma(mk.rentWon) + '원/평·월(' + esc(mk.rentBasis || '') + ') · 공실 ' + n1(mk.vacPct) + '% · 순 OPEX ' + n1(opexRatio) + '% → <b>1년차 NOI 약 ' + comma(Math.round(noi)) + '억(' + comma(Math.round(noi * 1e8)) + '원)</b> → Exit Cap ' + n2(mk.capPct) + '%(' + esc(mk.capBasis || '') + ') → <b>시장 비교 약 ' + comma(val) + '억</b>' + esc(acqTxt) + '</p>' +
      '<p class="ananote">우리 Core/Core+ 역산 매각가(IRR ' + n1(profile().coreIrr) + '% · CoC ' + n1(profile().coreCoc) + '% 보수적 역산)는 <b>' + (r.core.price != null ? comma(r.core.price) + '억' : '—') + '</b>' + (r.core.irr != null ? ' (IRR 기준 ' + comma(r.core.irr) + '억)' : '') + ' — 단순 자본환원 시장 비교값(' + comma(val) + '억)과 기준이 달라 구분해 봅니다. 실적 렌트롤·실제 임대차가 확인되면 바뀔 수 있는 가정치입니다. 출처: ' + esc(mk.src || '') + '</p>' +
      (vzOf(p.id) && vzOf(p.id).lodging && vzOf(p.id).lodging.s !== '허용' ? '<p class="ananote">지구단위계획 검증: 숙박 ' + esc(vzOf(p.id).lodging.s) + ' — 호텔 컨버전' + (r.va.hotel.price != null ? ' ' + comma(r.va.hotel.price) + '억' : '') + '은 조건부·참고로 적용 매각가·순위에서 제외했습니다.</p>' : '') +
      '</div>';
    return h;
  }
  function cfModelHTML(p) {
    var c = CF_MODEL[p.id];
    if (!c) return '';
    var A = c.cases[0], Bc = c.cases[1];
    var r0 = evalOf(p);
    var mk = r0.core && r0.core.mk ? r0.core.mk : ((window.JKCM_SCORE && window.JKCM_SCORE.marketOf) ? window.JKCM_SCORE.marketOf(p) : null);
    function row(label, f) {
      return '<tr><th>' + esc(label) + '</th><td class="num">' + f(A) + '</td><td class="num">' + f(Bc) + '</td></tr>';
    }
    var h = '<div class="excfbox" id="excf-' + esc(p.id) + '"><b>📄 케펠자산운용 CF 모델 — 외부 모델 가정으로 병기</b> <span class="exvz exvz-yes">외부 모델 · 우리 역산 아님</span>' +
      '<p class="kv-note">' + esc(c.src) + ' · ' + esc(c.asOf) + ' · ' + esc(c.terms) + '. 매입가·임대료·공실 가정이 우리 산정과 달라 <b>우리 역산값(적용 매각가)을 이 값으로 바꾸거나 합산하지 않고 그대로 병기</b>합니다. ' + esc(c.exitNote) + '.</p>' +
      '<div class="scorewrap"><table class="anat excft"><thead><tr><th>항목</th><th class="num">' + esc(A.name) + '</th><th class="num">' + esc(Bc.name) + '</th></tr></thead><tbody>' +
      row('평당 매입가(만원)', function (x) { return n1(x.perPy); }) +
      row('매입가 + 취득 부대비용', function (x) { return comma(x.buy) + '억 + ' + n1(x.acq) + ' = ' + comma(x.total) + '억'; }) +
      row('Equity · 대출', function (x) { return comma(x.equity) + '억 · ' + comma(x.debt) + '억'; }) +
      row('매입 1년차 NOI', function (x) { return n1(x.noi1) + '억'; }) +
      row('Stabilized NOI', function (x) { return n1(x.stab) + '억'; }) +
      row('Going-in Cap (보증금 포함 / 제외)', function (x) { return n2(x.gicIncl) + '% / ' + n2(x.gicExcl) + '%'; }) +
      row('Exit Cap (보증금 포함 / 제외)', function (x) { return n2(x.exitIncl) + '% / ' + n2(x.exitExcl) + '%'; }) +
      row('매각가치 (2031-11-30)', function (x) { return '<b>' + comma(x.exitValue) + '억</b>'; }) +
      row('매각차익', function (x) { return comma(x.gain) + '억'; }) +
      row('매각차익포함 IRR (합계 / 1종 / 3종)', function (x) { return n2(x.irrTotal) + '% / ' + n2(x.irr1) + '% / ' + n2(x.irr3) + '%'; }) +
      row('Project IRR', function (x) { return n2(x.projIrr) + '%'; }) +
      '</tbody></table></div>' +
      '<p class="ananote"><b>CF 모델 가정</b> — ' + esc(c.assum) + '.</p>' +
      '<div class="scorewrap"><table class="anat excft"><thead><tr><th>비교 항목</th><th>우리 산정 (렌트롤 실적 기준)</th><th>케펠 CF 모델 (외부 가정)</th></tr></thead><tbody>' +
      '<tr><th>임대료 · 공실</th><td>렌트롤 Effective ' + comma(mk && mk.rentWon ? mk.rentWon : 102975) + '원/평·월(임대면적 기준) · 현행 공실 ' + n2(mk ? mk.vacPct : 10.85) + '%(' + esc((mk && mk.vacBasis) || '4층 1개 층') + ')</td><td>오피스 신규 164,440원/평·월 · 관리비 58,350원/평 · 입주율 80.45%(공실 2,351.31평) · 연 3% 상승</td></tr>' +
      '<tr><th>매입가</th><td>매도인 매입원본 ' + comma(r0.basisTotal != null ? r0.basisTotal : 2375) + '억(2022.4Q 2,232억 + 부대 6.4% 가정)</td><td>' + comma(A.buy) + '억(+부대 ' + n1(A.acq) + ' = ' + comma(A.total) + '억) / ' + comma(Bc.buy) + '억(+부대 ' + n1(Bc.acq) + ' = ' + comma(Bc.total) + '억)</td></tr>' +
      '<tr><th>보유 · Exit</th><td>보유 3년 · Exit Cap CBD 26.3Q 4.2% · 매각비용 0.5%</td><td>보유 5년(2026-12-31→2031-11-30) · Exit Cap 4.20%(보증금 제외)</td></tr>' +
      '<tr><th>요구수익률 · 결과</th><td>Core/Core+ IRR 7.0% · CoC 5.5% 보수적 역산 → <b>' + (r0.core.price != null ? comma(r0.core.price) : '2,321') + '억</b>(호텔 컨버전 3,062억은 조건부·참고)</td><td>1종 IRR 10.93% / 3종 15.75% / 합계 14.03%(3,500) · Project IRR 8.74% → 매각가치 5,381.2억</td></tr>' +
      '</tbody></table></div>' +
      '<p class="ananote">공통 연결고리 — CF 모델의 Exit Cap 4.20%(보증금 제외)는 우리 CBD 26.3Q Exit Cap 4.2%와 같은 값입니다. CF의 매각가치 5,381.2억은 매입가(4,210.5억/4,000억)·임대료(164,440원)·TI 0 가정에서 나온 값이므로 우리 역산 매각가와 직접 비교하지 말고 가정 차이와 함께 읽으십시오.</p></div>';
    return h;
  }
  function proposalBodyHTML(id) {
    var q = PROPOSAL_2025[String(id)];
    if (!q) return '';
    var rrFace = 127772;
    var rows = q.enoc.map(function (r) {
      return '<tr><th>' + esc(r.src) + (r.est ? ' <span class="scoremut">[추정]</span>' : '') + '</th>' +
        '<td class="num">' + (r.rent != null ? comma(r.rent) : '—') + '</td>' +
        '<td class="num">' + (r.cam != null ? comma(r.cam) : '—') + '</td>' +
        '<td class="num">' + (r.eff != null ? n2(r.eff) + '%' : '—') + '</td>' +
        '<td class="num">' + (r.rf != null ? esc(r.rf) + '개월' : '—') + '</td>' +
        '<td class="num"><b>' + comma(r.noc) + '</b></td>' +
        '<td>' + esc(r.note || '') + '</td></tr>';
    }).join('');
    return '<div class="scorewrap"><table class="anat excft"><thead><tr><th>출처 (원문)</th><th class="num">임대료<br>원/평·월</th><th class="num">관리비<br>원/평·월</th><th class="num">전용률</th><th class="num">RF</th><th class="num">E.NOC 원/전용평·월</th><th>비고</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="ananote">각주 산식 — Effective NOC = (임대료×(12−Rent Free)/12 + 관리비) / 전용률. 원문 E.NOC 3종은 제안서 p.26 · IM \'26.01 p.48 · IM \'26.06 p.48에 직접 기재된 값이고, 제안서 p.37의 ' + comma(356174) + '원은 「리모델링 후 E.NOC(제안서 p.37) · RF=0 환산으로 추정」 — 확정이 아닙니다. ' + esc(q.retailEnoc) + '.</p>' +
      '<div class="scorewrap"><table class="anat excft"><thead><tr><th>구분</th><th>제안서·IM 원문 (2025~26.06)</th><th>렌트롤 실적 (2026-05-27)</th></tr></thead><tbody>' +
      '<tr><th>임대면적 기준 임대료</th><td>' + comma(q.face) + '원/평·월(제안서 p.26) → 164,440원(IM \'26.06 p.48)</td><td>Face ' + comma(rrFace) + ' · Effective <b>' + comma(q.rrEff) + '</b>원/평·월</td></tr>' +
      '<tr><th>관리비</th><td>' + comma(q.mgmt) + '원/평·월(제안서 p.26) → 58,350원(IM \'26.06 p.48)</td><td>월 2.75억(연 33.0억)</td></tr>' +
      '<tr><th>전용률</th><td>59.00%(제안서 p.26) · 58.96%(IM p.48)</td><td>56.26%(전용 6,767.64평 / 연면적 12,029.67평)</td></tr>' +
      '<tr><th>전용면적(NOC) 기준</th><td><b>원문 E.NOC 312,147 · 303,106 · 319,762원/전용평·월</b> — 임대료+관리비 합산·RF 반영(상단 표)</td><td><b>' + comma(q.rrNocConv) + '원/전용평·월</b> — Effective 102,975원/평을 전용적 6,767.64평으로 나눈 환산 — 관리비 별도</td></tr>' +
      '</tbody></table></div>' +
      '<p class="ananote">기준 차이 — 원문 E.NOC는 <b>임대료+관리비 합산</b>(RF 반영) 기준이고, 렌트롤 ' + comma(q.rrNocConv) + '원은 <b>관리비 별도</b> Effective Rent(임대면적 102,975원)를 전용적 6,767.64평으로 나눈 환산값입니다. 임대 조건: ' + esc(q.terms) + '.</p>' +
      '<p class="ananote"><b>공실·입주율 시계열</b> — ' + esc(q.vacancy) + '.</p>' +
      '<p class="ananote">EXECUTIVE SUMMARY(2025.12)(국문) — 기준시점 ' + esc(q.summaryAsOf) + ' · 원가 ' + esc(q.summaryCost) + ' · 최종 가치구간 ' + esc(q.summaryValue) + '. 다온(idab) 2025.06 보고서의 3,946~4,450억(기준시점 2025-06-30·Cap 4.40%)과는 기준시점·출처가 달라 구분해 표기합니다.</p>';
  }
  function proposalCompareHTML(p) {
    var q = PROPOSAL_2025[p.id];
    if (!q) return '';
    return '<div class="excfbox" id="exprop-' + esc(p.id) + '"><b>🏷️ 제안서·IM 원문 E.NOC vs 렌트롤 실적 — 원문 기재 E.NOC 3종</b> <span class="exvz exvz-ok">원문 E.NOC 기재</span>' +
      '<p class="kv-note">' + esc(q.src) + '.</p>' + proposalBodyHTML(p.id) + '</div>';
  }
  function externalValHTML(p) {
    var c = EXT_VAL[String(p && p.id)];
    if (!c) return '';
    var pr = c.proposal, dn = c.daon;
    function row(label, f) {
      return '<tr><th>' + esc(label) + '</th>' + pr.cases.map(function (x) { return '<td class="num">' + f(x) + '</td>'; }).join('') + '</tr>';
    }
    return '<div class="excfbox" id="exval-' + esc(p.id) + '"><b>🏷️ 외부 가치추정 참고 — 제안서 vFFF(2025.10) · 다온(idab) 2025.06</b> <span class="exvz exvz-yes">외부 추정치 · 우리 역산 아님</span>' +
      '<p class="kv-note">우리 역산(렌트롤 실적 Effective 102,975원/평·월·현행 공실 10.85%·CBD Exit Cap 4.2%) · CF 모델(외부 모델 가정)과 가정이 달라 <b>어느 쪽 값과도 합산하지 않고 참고로만 분리 병기</b>합니다.</p>' +
      '<p class="ananote"><b>제안서 vFFF(2025.10) p.30~33 밸류에이션 가정</b> — ' + esc(pr.src) + '. 공통: ' + esc(pr.common) + '.</p>' +
      '<div class="scorewrap"><table class="anat excft"><thead><tr><th>제안서 p.30~33 (이미지 판독)</th>' + pr.cases.map(function (x) { return '<th>' + esc(x.k) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      row('총 매각가 (평당)', function (x) { return comma(x.price) + '억 (' + comma(x.perPy) + '만원)'; }) +
      row('Going-in Cap (Stabilized)', function (x) { return n2(x.gic) + '% (' + n2(x.stab) + '%)'; }) +
      row('Dividend Yield', function (x) { return esc(x.div); }) +
      row('IRR', function (x) { return esc(x.irr); }) +
      '</tbody></table></div>' +
      '<p class="ananote">' + esc(pr.target) + ' · Exit Cap 4.00% · 운영비 26,000원/평·월 · 상승률 3.0% · 5년 보유. 제안서 p.30~33에는 할인율(DCF) 표기가 없습니다(할인율 4.70%는 아래 다온 보고서 값).</p>' +
      '<p class="ananote"><b>다온(idab) 가치추정</b> — ' + esc(dn.src) + ' · ' + esc(dn.rows) + ' → 최종 가치구간 <b>' + esc(dn.value) + '</b>. ' + esc(dn.diff) + '.</p></div>';
  }
  function scenarioHTML(p) {
    var sc = VA_SCENARIO[p.id];
    if (!sc) return '';
    var rows = sc.rows.map(function (x) { return '<tr><th>' + esc(x[0]) + '</th><td>' + esc(x[1]) + '</td></tr>'; }).join('');
    return '<div class="exvzbox exscbox" id="exsc-' + esc(p.id) + '"><b>🧭 ' + esc(sc.title) + '</b> <span class="exvz exvz-yes">' + esc(sc.grade) + ' · 적용 매각가 제외</span>' +
      '<table class="anat exvzt"><tbody>' + rows + '</tbody></table>' +
      '<p class="ananote">검토 시나리오일 뿐 적용 매각가·순위·매도인 IRR 산정에는 넣지 않았습니다.</p></div>';
  }
  function assetCardHTML(p) {
    var adm = isAdminMode();
    var r = evalOf(p);
    var prof = profile();
    var rank = rankOf(p.id);
    if (!r) return '';
    var vaBest = null;
    ['exp', 'hotel', 'dc'].forEach(function (k) { if (r.va[k].price != null && !r.va[k].cond && (vaBest == null || r.va[k].price > vaBest)) vaBest = r.va[k].price; });
    var vcb = condBestOf(r);
    var B = window.JKCM_BUY || null;
    var stake = (B && B.stakeOf) ? B.stakeOf(p) : ((r.buy && r.buy.stakePct && r.buy.stakeBuy) ? { pct: r.buy.stakePct, price: r.buy.stakeBuy, whole: r.buy.v } : null);
    var buySub = '';
    if (r.buy) {
      var w0 = r.buy.when ? whenTxt(r.buy.when) : '';
      buySub = stake
        ? ((w0 || '매입시점 미확인') + ' · 건물 전체 환산 ' + comma(r.buy.v) + '억(지분 ' + stake.pct + '% 매각 ' + comma(stake.price) + '억 기준, 추산)')
        : ((w0 ? w0 + ' 매입 ' : '매입시점 미확인 · 매입가 ') + comma(r.buy.v) + '억');
      buySub += (r.acqPct > 0 ? ' + 부대 ' + r.acqPct + '% ' + comma(r.acqAmt) + '억' : ' · 부대비용 가정 없음');
    }
    var wlines = [];
    if (B && B.stakeWarn) { var sw0 = B.stakeWarn(p); if (sw0) wlines.push(sw0); }
    if (B && B.scopeWarn) { var scw0 = B.scopeWarn(p); if (scw0) wlines.push(scw0); }
    var h = '<div class="dsec exitcard' + (r.gray.tone ? ' exgraycard exgraycard-' + r.gray.tone : '') + '" id="exitcard-' + esc(p.id) + '">' +
      '<h3>📈 역산 매각가 · 매도인 IRR <span class="sub2">' + (rank ? ('우선순위 ' + rank + '위 / ' + propsAll().length + '건') : '') + (adm ? (' · Core/Core+ IRR ' + n1(prof.coreIrr) + '%·CoC ' + n1(prof.coreCoc) + ' · Value-Add IRR ' + n1(prof.vaIrr) + '%') : '') + '</span> ' + grayBadge(r.gray) + ' ' + vzBadgeHTML(vzOf(p.id), false) + '</h3>';
    h += '<div class="scorekpis exitkpis">' +
      '<div><span>매도인 매입원본 (부대비용 포함)</span><b>' + (r.buy ? comma(r.basisTotal) + '억' : '원본 미확인') + '</b><i>' + esc(buySub) + '</i></div>' +
      '<div><span>Core/Core+ 역산 매각가</span><b>' + (r.core.price != null ? comma(r.core.price) + '억' : '—') + '</b><i>' + (r.core.price != null ? (adm ? (r.core.hotelCap ? ('호텔 entry cap ' + n2(r.core.entryCap) + '%') : ('IRR ' + comma(r.core.irr) + ' · CoC ' + comma(r.core.coc) + '억')) : '') : esc(adm ? (r.core.reason || '') : '')) + '</i></div>' +
      '<div><span>Value-Add 역산 매각가</span><b>' + (vaBest != null ? comma(vaBest) + '억' : '—') + '</b><i>' + (vaBest != null ? ('증축 · 호텔 · DC 중 최고(조건부 제외' + (vcb ? ' · 조건부·참고 ' + esc(vcb.label) + ' ' + comma(vcb.price) + '억' : '') + ')') : (vcb ? ('조건부·참고만 — ' + esc(vcb.label) + ' ' + comma(vcb.price) + '억(적용 제외)') : '산출 가능 전략 없음')) + '</i></div>' +
      '<div><span>적용 전략 · 매각가</span><b>' + (r.appLabel ? esc(r.appLabel) + ' ' + comma(r.appPrice) + '억' : '—') + '</b><i>산출 가능한 전략 중 최고(조건부·참고 제외)</i></div>' +
      '<div><span>매도인 IRR (가격 차익)</span><b class="' + (r.seller && r.seller.irr >= 10 ? 'scoregood' : (r.seller && r.seller.irr < 0 ? 'scorebad' : '')) + '">' + (r.seller ? sgn(r.seller.irr, 1) : '—') + '</b><i>' + (r.seller ? ('×' + n2(r.seller.mult) + ' · ' + n1(r.seller.n) + '년 (매입시점 → 2026.4Q)') : (r.buy && !r.buy.when ? '매입시점 미확인' : (r.buy ? '매각가 미산출' : '매입원본 미확인'))) + '</i></div>' +
      '<div><span>상태 (회색톤)</span><b>' + (r.gray.tone ? esc(r.gray.label) : '우선 검토 대상') + '</b><i>' + esc(r.gray.tone ? (r.gray.note || '') : '자문사 선정 전 · 진행 전') + '</i></div>' +
      '</div>';
    if (wlines.length) h += '<p class="kv-note buywarn"><b>' + wlines.map(esc).join('</b><br><b>') + '</b></p>';
    if (vcb) h += '<p class="anawarn excondwarn"><b>⚠ ' + esc(vcb.obj.condGrade || '조건부') + ' · 참고 — 적용 매각가·순위 제외</b> — ' + esc(vcb.label) + ' ' + comma(vcb.price) + '억: ' + esc(vcb.obj.condNote || '조건부') + '. 적용 매각가·순위·매도인 IRR 산정에서 제외했습니다.</p>';
    if (r.buy && p.buyNote) h += '<p class="kv-note">' + esc(p.buyNote) + '</p>';
    h += '<div class="scorewrap exitstrat"><table class="anat scoret exstratt"><thead><tr><th>전략</th><th class="num">역산 매각가</th><th>조건 · 가정 · 사유</th></tr></thead><tbody>' +
      '<tr class="' + (r.core.status === 'ok' ? 'exok' : 'exna') + '"><th>Core/Core+' + (adm ? (' (IRR ' + n1(prof.coreIrr) + '% · CoC ' + n1(prof.coreCoc) + '%)') : '') + '</th><td class="num">' +
      (r.core.price != null ? '<b>' + comma(r.core.price) + '억</b>' : '<span class="exmut">' + esc(r.core.price == null && r.core.status !== 'ok' ? '검토 불가' : '산출') + '</span>') + '</td><td>' +
      esc(r.core.price != null ? (adm ? (r.core.hotelCap ? ('호텔 entry cap ' + n2(r.core.entryCap) + '% → ' + n1(prof.coreIrr) + '% 기준 · ' + (r.core.src || '')) : ('IRR 기준 ' + comma(r.core.irr) + '억 · CoC 기준 ' + comma(r.core.coc) + '억 중 보수적 · ' + (r.core.mk ? r.core.mk.rentBasis + ' · ' + r.core.mk.vacBasis + ' · ' + r.core.mk.capBasis : ''))) : '') : (adm ? (r.core.reason || '') : '')) + '</td></tr>' +
      vaRowHTML(r.va.exp, adm) + vaRowHTML(r.va.hotel, adm) + vaRowHTML(r.va.dc, adm) +
      '</tbody></table></div>';
    if (adm) h += '<p class="kv-note">매도인 IRR = (적용 매각가 ÷ 매도인 매입원본)^(1/보유연수) − 1 · 가격 차익 기준 연환산(운영 현금흐름 제외) · 보유연수 = 매입시점 → 2026.4Q. 부대비용 = 오피스 6.4% · 물류 4.6% 가정. Value-Add 가정은 valuation.js 밸류애드 전략(VA_STRAT) 기본값(보유 5년 · CapEx = 연면적 × 단가)입니다.</p>';
    h += vzCardHTML(p);
    h += scenarioHTML(p);
    h += mktCompareHTML(p);
    h += cfModelHTML(p);
    h += proposalCompareHTML(p);
    /* 하단 — 매도인 매입원본(부대비용 포함 원본)을 지금처럼 그대로 표시 */
    h += '<div class="exbottom">' +
      '<span class="exbl">매도인 매입원본 (부대비용 포함 원본)</span>' +
      (r.buy
        ? '<b>' + comma(r.basisTotal) + '억</b> <span>' +
          (r.buy.when ? whenTxt(r.buy.when) + ' 매입' : '매입시점 미확인') +
          (stake ? ' · 건물 전체 환산 ' + comma(r.buy.v) + '억(지분 ' + stake.pct + '% 매각 ' + comma(stake.price) + '억 기준, 추산)' : ' · 매입가 ' + comma(r.buy.v) + '억') +
          (r.acqPct > 0 ? ' + 취득 부대비용 ' + r.acqPct + '% ' + comma(r.acqAmt) + '억(가정)' : ' (취득 부대비용 미반영 — 섹터 가정 없음)') +
          (r.buy.basis ? ' · ' + r.buy.basis : '') + (r.buy.src ? ' · ' + r.buy.src : '') +
          (r.buy.conf ? ' · ' + r.buy.conf : '') +
          (r.buy.note ? ' · ' + r.buy.note : '') +
          (r.buy.scope ? ' · ' + r.buy.scope : '') + '</span>'
        : '<b>원본 미확인</b> <span>' + esc((p.value != null && Number(p.value) > 0) ? ('물건 금액 ' + String(p.basis || '') + ' ' + comma(p.value) + '억 — 매입가·매입시점 미확인') : '물건 금액·매입가 미공개') + '</span>') +
      '</div>';
    h += '</div>';
    return h;
  }

  /* ─────────────── 회색톤 제외 토글 (CSS 클래스) ─────────────── */
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('change', function (e) {
      var t = e && e.target;
      if (!t || !t.hasAttribute || !t.hasAttribute('data-ex-hidegray')) return;
      var box = document.getElementById('exitRankAll');
      if (box) box.classList.toggle('exhidegray', !!t.checked);
    });
  }

  /* ─────────────── 공개 API ─────────────── */
  window.JKCM_EXIT = {
    VER: VER,
    isAdmin: isAdminMode,
    profile: profile,
    grayOf: grayOf,
    buyOf: buyOf,
    evalOf: function (p) { return evalOf(typeof p === 'string' ? propById(p) : p); },
    allRows: allRows,
    rankOf: rankOf,
    summary: function () { return summaryOf(allRows()); },
    rankBlockHTML: rankBlockHTML,
    assetCardHTML: assetCardHTML,
    zoning: function (id) { return vzOf(id); },
    zoningVerified: VA_ZONING_VERIFIED,
    scenario: function (id) { return VA_SCENARIO[String(id)] || null; },
    cfModel: function (id) { return CF_MODEL[String(id)] || null; },
    proposal: function (id) { return PROPOSAL_2025[String(id)] || null; },
    proposalBodyHTML: function (id) { return proposalBodyHTML(id); },
    externalVal: function (id) { return EXT_VAL[String(id)] || null; },
    externalValHTML: function (p) { return externalValHTML(typeof p === 'string' ? propById(p) : p); },
    marketCompareHTML: function (p) { return mktCompareHTML(typeof p === 'string' ? propById(p) : p); },
    _clear: function () { MEMO = {}; RANK = null; }
  };
})();
