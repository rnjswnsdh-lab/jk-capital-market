/* =============================================================================
   JK 캐피탈마켓 — 매입가 기준 수익성 · 밸류애드 가능성 · 순위 (cm-score.js)
   -----------------------------------------------------------------------------
   2026-12-23 지시: "순위를 매겨줘 … 매입 원본 기준으로 만약에 매수를 했을 때
   수익률이 어느 정도 나오는지 … 밸류애드 가능성은 용적률이 남아 있느냐 …
   신한리츠 보유 물건 위주로 정리하고, 그걸 바탕으로 다른 물건들도 똑같이 판단."

   · 잣대 v1 — 모든 운용사 물건에 같은 함수(scoreOf)를 적용합니다. 순위는
     하드코딩이 아니라 점수 계산 결과입니다.
   · 구성(100점): 수익성 40 · 밸류애드 25 · 만기·매각 진행도 20 · 자본구조 신뢰도 15.
       수익성  = 매입 원본가(없으면 기준가)로 매수했을 때 레버리지 IRR을
                 요구수익률(코어 앤 코어플러스 7.0 / 밸류애드 12.0 / 오퍼튜닉 18.0)과 비교
       밸류애드 = 허용 용적률(JKCM_FAR) − 현황 용적률(JKCM_FAR bld)
       진행도  = 상태(우협·RFP·매각 추진·출현 예상…) + 만기 시점
       자본구조 = JKCM_DATA 자본구조 신뢰도 등급(A/B/C)
   · 수익률 계산은 사이트 밸류에이션 엔진(NAI_VAL_CORE.calc)을 그대로 호출합니다.
     가정 상수(오피스·물류): 아래 ASSUME. 화면에 그대로 표시합니다.
   · 값이 없는 물건은 추정하지 않고 사유(매입가 미공개·호텔 등)를 그대로 보입니다.
   · 신한리츠운용 예상매물 엑셀(2026-12-23)의 미등재 3건은 데이터에 넣지 않고
     이 파일의 SHINHAN_UNREG(표시 전용)에만 둡니다.
   ========================================================================== */
(function () {
  'use strict';

  var VER = 'v1';

  /* 관리자 판정 — 2026-12-23 지시: 밸류에이션 상세(산출 가정·상수·점수 구성)는 관리자만,
     결과(매입가·entry cap·레버리지 IRR·역산 매수가·순위·판정 한 줄)는 팀원도 봅니다.
     CM 의 현존 재원만 씁니다 — ?view=team 또는 세션 role==='member' → 비관리자,
     세션 없음(접속코드 게이트) 또는 role==='admin' → 관리자. 새 권한 체계는 만들지 않습니다. */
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

  /* ─────────────── 가정 상수 (화면 표시용 문자열 포함) ─────────────── */
  var ASSUME = {
    opexRatio: 0.25,          /* 관리비·운영비 = 유효임대수입의 25% (NOI = 75%) */
    rentGrowthPct: 2.0,       /* 임대료·운영비 상승 2.0%/년 */
    holdYears: 3,             /* 보유 3년 */
    exitCostPct: 0.5,         /* 매각 부대비용 0.5% */
    acqCostPct: { office: 6.4, logistics: 4.6 },   /* 취득세·부대비 — 사이트 밸류에이션 관행 */
    ltvDefault: 60,
    rateDefault: { office: 4.6, logistics: 5.0 },
    weights: { profit: 40, va: 25, progress: 20, cap: 15 }
  };
  var ASSUME_TXT = '오피스·물류 가정 상수(' + VER + '): 관리비·운영비 25% · 임대료 상승 2%/년 · 보유 3년 · ' +
    '취득 부대비 6.4%(오피스)/4.6%(물류) · 매각 부대비 0.5% · Exit Cap = 권역 시장 Cap(2026 3Q) · ' +
    '임대료·공실·Cap = CM DA1 시장지표 2026 2Q/3Q · LTV·금리 = 자본구조 기록(없으면 LTV 60% · 금리 오피스 4.6%/물류 5.0%) · ' +
    'NOI = 권역 평균임대료 × 연면적 × (1−공실) × 75%';

  /* 요구수익률 — valuation.js 의 VA_PROFILE 을 그대로 읽습니다(사내 기준, 2026-12-23 대표 확정). */
  function reqProfiles() {
    var P = window.NAI_VAL_CORE && window.NAI_VAL_CORE.VA_PROFILE;
    if (P && P['코어 앤 코어플러스'] && P['밸류애드'] && P['오퍼튜닉']) {
      return { core: Number(P['코어 앤 코어플러스'].irr), va: Number(P['밸류애드'].irr), opp: Number(P['오퍼튜닉'].irr), src: 'VA_PROFILE' };
    }
    return { core: 7.0, va: 12.0, opp: 18.0, src: '상수' };
  }

  /* ─────────────── 확인된 매입 원본가 (조사·공시·시트 facts 기준) ───────────────
     props.value 가 현재 호가(거론가)인 물건은 매입 원본가를 따로 둡니다.
     · off-063  매입 1,157억(2024.3Q) — 자산 facts '매입 1,157억원(2024)'
     · off-rst-025 실거래 2,023억(2024.06) — 자산 facts 실거래(5년)
     · deal-shilla-cheonan 인수 760억(2019-07) — props.prep(조선비즈 2026-12-18)
     · hotel-op-007 매입 540억(2023 편입) — props.value(매입가) */
  var KNOWN_BUY = {
    'off-063': { v: 1157, basis: '매입가(2024.3Q)', note: '우협 제시 1,460억' },
    'off-rst-025': { v: 2023, basis: '실거래 매입가(2024.06)', note: '거론가 2,400억' },
    'deal-shilla-cheonan': { v: 760, basis: '매입가(2019.07)', note: '장부가 723억 · 시장 예상 800~900억' },
    'hotel-op-007': { v: 540, basis: '매입가(2023)', note: '매입 Cap Rate 약 7%' }
  };

  /* 매입가 미공개 → 공시 자산총계(장부가) 기준으로만 보여 줍니다(가정 아님, 공시 수치). */
  var FALLBACK_PRICE = {
    'log-rst-007': { v: 607, basis: '자산총계(장부가) 607억 · 매입가 미공개', note: '에쿼티 148 + 부채 459 (K-REITS 공시 2026-11-23)' }
  };

  /* 호텔 — 임대수익 모델 제외(사유 표시). 지표 entry cap 이 확인되는 건만 숫자. */
  var HOTEL_ENTRY = {
    'hotel-op-007': { entryCap: 7.0, src: '시트 facts 매입 Cap Rate 약 7%' },
    'deal-shilla-cheonan': { entryCap: 46 / 760 * 100, src: 'EBITDA 약 46억 ÷ 매입가 760억' }
  };

  /* CM 만기 칸이 비어 있는 건만 예상매물 엑셀의 대출만기로 보충(표시용) */
  var MAT_EXTRA = { 'deal-shilla-cheonan': '2027.09(대출)' };
  function matText(p) { return String((p && p.mat) || MAT_EXTRA[p && p.id] || ''); }

  /* 신한리츠운용 예상매물 엑셀(2026-12-23 07:13 첨부) — CM 미등재 3건, 표시 전용 */
  var SHINHAN_UNREG = [
    { name: '삼성화재 역삼빌딩', sec: '오피스', region: 'GBD', where: '서울 강남구 테헤란로 114', area: 10557,
      zone: '일반상업 · 테헤란로 지구단위계획구역', allowed: 880, hotel: 960, cur: 902.72, mat: '2027.03',
      note: '오피스 허용 880% · 호텔 960%(지구단위 고시 확인 필요) · 현황 902.72%(1996년 준공) · 공시상 전체 연면적 기준, 실제 매각 범위 확인 필요' },
    { name: '캠브리지빌딩', sec: '오피스', region: 'GBD', where: '서울 강남구 테헤란로 110', area: 903,
      zone: '일반상업 · 테헤란로 지구단위계획구역', allowed: 880, hotel: 960, cur: 327, mat: '',
      note: '오피스 허용 880% · 호텔 960% · 현황 약 327% · 보유 구분소유 면적 기준' },
    { name: '트윈시티남산', sec: '오피스', region: 'CBD', where: '서울 용산구 한강대로 366', area: 11360,
      zone: '일반상업', allowed: 600, hotel: 720, cur: 999.84, mat: '2028.08',
      note: '오피스 허용 600% · 호텔 720% · 현황 999.84%' }
  ];
  /* 엑셀 10건 대출만기(대조 메모) */
  var SHINHAN_LOANMAT = '숭례 2028.09 · 신한L 2027.09 · 청계 2028.12 · GS서초 2027.06 · 신라스테이 2027.09 · 단천리 2027.09 · (미등재) 삼성화재 역삼 2027.03 · 트윈시티남산 2028.08 · 캠브리지 — · 패스트파이브 —';

  /* ─────────────── 표시 유틸 ─────────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function comma(n) {
    var s = String(Math.round(n));
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s;
  }
  function eok(v) { return (v == null || !isFinite(v)) ? '—' : comma(v) + '억'; }
  function n1(v) { return (v == null || !isFinite(v)) ? '—' : (Math.round(v * 10) / 10).toFixed(1); }
  function n2(v) { return (v == null || !isFinite(v)) ? '—' : (Math.round(v * 100) / 100).toFixed(2); }
  function sgn(v, d) { if (v == null || !isFinite(v)) return '—'; return (v > 0 ? '+' : '') + (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d) + '%'; }
  function num(v) { var x = Number(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }

  function propsAll() { return (window.JKCM && window.JKCM.props) || []; }
  function assetsMap() { return (window.JKCM_DATA && window.JKCM_DATA.assets) || {}; }
  function propById(id) {
    var arr = propsAll();
    for (var i = 0; i < arr.length; i++) if (String(arr[i].id) === String(id)) return arr[i];
    return null;
  }

  /* ─────────────── 시장 지표 (CM DA1 2026 2Q/3Q) ─────────────── */
  function seriesOf(sec, key) {
    var s = (window.JKCM_MKT_DASH || {}).sectors || {};
    var arr = (s[sec] || {}).series || [];
    for (var i = 0; i < arr.length; i++) if (arr[i].key === key) return arr[i];
    return null;
  }
  function latestOf(sec, key, label) {
    var ser = seriesOf(sec, key);
    if (!ser) return null;
    var keys = ser.keys || ser.labels || [];
    var idx = -1;
    for (var i = 0; i < keys.length; i++) if (keys[i] === label) idx = i;
    if (idx < 0) return null;
    var vals = (ser.values || [])[idx] || [];
    for (var v = vals.length - 1; v >= 0; v--) {
      if (vals[v] !== null && vals[v] !== undefined && isFinite(vals[v])) return vals[v];
    }
    return null;
  }
  function officeRegion(p) {
    var r = String((p && p.region) || '');
    if (r === 'CBD' || r === 'GBD' || r === 'YBD' || r === 'BBD') return r;
    if (/강남|서초|GBD/.test(r)) return 'GBD';
    if (/여의도|영등포|YBD/.test(r)) return 'YBD';
    if (/중구|종로|CBD/.test(r)) return 'CBD';
    if (/판교|분당|성남|BBD/.test(r)) return 'BBD';
    return 'Others';
  }
  function marketOf(p) {
    if (!p) return null;
    if (p.sec === '오피스') {
      var r = officeRegion(p);
      var rent = latestOf('office', 'rent', r), vac = latestOf('office', 'vac', r), cap = latestOf('office', 'cap', r);
      if (rent == null || vac == null || cap == null) return null;
      return { rentWon: rent * 1000, vacPct: vac, capPct: cap, regionLabel: r,
        src: 'CM DA1 2026 2Q 임대료·공실 · 2026 3Q Cap · ' + r };
    }
    if (p.sec === '물류') {
      var lr = latestOf('logistics', 'rent', '상온'), lv = latestOf('logistics', 'vac', '상온'), lc = latestOf('logistics', 'cap', '수도권');
      if (lr == null || lv == null || lc == null) return null;
      return { rentWon: lr * 10000, vacPct: lv, capPct: lc, regionLabel: '상온 · 수도권',
        src: 'CM DA1 2026 2Q·Rsquare 25.4Q 임대료·공실 · 2026 3Q Cap · 물류 상온/수도권' };
    }
    return null;
  }

  /* ─────────────── 자본구조 (JKCM_DATA.assets[id].cap) ─────────────── */
  function parseFirstNum(txt) {
    var s = String(txt || '');
    var m = s.match(/(\d+(?:\.\d+)?)\s*%?\s*[~∼]\s*(\d+(?:\.\d+)?)\s*%/);
    if (m) return (Number(m[1]) + Number(m[2])) / 2;
    m = s.match(/(\d+(?:\.\d+)?)\s*%/);
    if (m) return Number(m[1]);
    m = s.match(/(\d+(?:\.\d+)?)/);
    return m ? Number(m[1]) : null;
  }
  function capInfoOf(p) {
    var a = assetsMap()[p.id] || {};
    var c = a.cap || {};
    var txt = String(c.txt || '');
    var ltv = parseFirstNum(c.ltv);
    if (ltv == null && txt) {
      var lm = txt.match(/LTV[^0-9]{0,14}(\d+(?:\.\d+)?)(?:\s*[~∼]\s*(\d+(?:\.\d+)?))?\s*%/);
      if (lm) ltv = lm[2] ? (Number(lm[1]) + Number(lm[2])) / 2 : Number(lm[1]);
    }
    var rate = parseFirstNum(c.rate);
    if (rate == null && txt) {
      var rm = txt.match(/금리[^0-9]{0,14}(\d+(?:\.\d+)?)(?:\s*[~∼]\s*(\d+(?:\.\d+)?))?\s*%/);
      if (rm) rate = rm[2] ? (Number(rm[1]) + Number(rm[2])) / 2 : Number(rm[1]);
    }
    return { ltv: ltv, rate: rate, grade: String(c.grade || ''), txt: txt, src: c.src || '' };
  }
  function gradeScore(p) {
    var g = capInfoOf(p).grade;
    if (/^A/.test(g)) return 100;
    if (/^B/.test(g)) return 70;
    if (/^C/.test(g)) return 40;
    if (/^미확인|^미입력|^$/.test(g)) return 30;
    return 30;
  }
  function gradeLetter(p) {
    var g = capInfoOf(p).grade;
    if (/^[ABC]/.test(g)) return g.charAt(0);
    return '—';
  }

  /* ─────────────── 기준가 (매입 원본 우선) ─────────────── */
  function priceOf(p) {
    var k = KNOWN_BUY[p.id];
    if (k) return { v: k.v, basis: k.basis, note: k.note || '', kind: 'buy' };
    var fb = FALLBACK_PRICE[p.id];
    if (fb) return { v: fb.v, basis: fb.basis, note: fb.note || '', kind: 'book' };
    if (p.value != null && Number(p.value) > 0) {
      var b = String(p.basis || '금액');
      return { v: Number(p.value), basis: b, note: '',
        kind: /매입|인수|거래가|취득/.test(b) ? 'buy' : 'ref' };
    }
    /* 시트 facts 매입가 텍스트에서 확인되는 경우 */
    var a = assetsMap()[p.id] || {};
    var facts = a.facts || [];
    for (var i = 0; i < facts.length; i++) {
      if (/^(매입가|매입가\/추정가|매입가격|취득가)$/.test(String(facts[i].l || ''))) {
        var m = String(facts[i].v || '').match(/([\d,]+(?:\.\d+)?)\s*억/);
        if (m) return { v: Number(m[1].replace(/,/g, '')), basis: '매입가(시트 facts)', note: '', kind: 'buy' };
      }
    }
    return null;
  }

  /* ─────────────── 용적률 (JKCM_FAR) ─────────────── */
  function farOf(p) {
    var FAR = window.JKCM_FAR || {};
    var f = (FAR.items || {})[p.id];
    var un = (FAR.unresolved || {})[p.id];
    if (!f) return { ok: false, reason: un ? un.note : '용적률 조사본 없음', cur: null, allowed: null, headroom: null, note: '' };
    var b = f.bld || {};
    var cur = (b.far != null && isFinite(b.far)) ? Number(b.far)
      : ((b.siteM2 > 0 && b.gfaM2 > 0) ? Math.round(b.gfaM2 / b.siteM2 * 1000) / 10 : null);
    var allowed = (p.sec === '호텔' && f.hotelFar > 0) ? Number(f.hotelFar)
      : ((f.officeFar > 0) ? Number(f.officeFar) : null);
    var head = (cur != null && allowed != null) ? Math.round((allowed - cur) * 10) / 10 : null;
    return {
      ok: true, cur: cur, allowed: allowed, headroom: head,
      zone: f.zone || '', grade: f.officeGrade || '', note: f.note || '',
      useLabel: f.useLabel || '', districtNote: f.districtNote || '', hotelFar: f.hotelFar || null
    };
  }

  /* ─────────────── 진행도 (상태 + 만기) ─────────────── */
  function statusInfo(p) {
    var a = assetsMap()[p.id] || {};
    var txt = String(p.status || '') + ' ' + String(a.status || '');
    if (/매각 완료|매각완료|종결|지분 인수 완료/.test(txt)) return { cls: 'done', score: 0 };
    if (/우협|클로징|입찰|RFP|매매계약|경쟁입찰|우선협상|매각 주관/.test(txt)) return { cls: 'active', score: 95 };
    if (/티저|마케팅|매물화|매각 추진|매각 예정|인수 추진|원매자|잠재 매수자|수의계약|매각 검토|매각 착수|매각자문사 선정|보유자산 매각 방침|매각 방침/.test(txt)) return { cls: 'market', score: 75 };
    if (/출현 예상|만기 도래|만기 대응|만기연장|개발 전환|리파이낸싱|임대 재구성|매각 검토 중/.test(txt)) return { cls: 'upcoming', score: 60 };
    if (/중단|철회|무산|미종결|재추진|재개|재결정|연장|경과|응찰 없음/.test(txt)) return { cls: 'stalled', score: 35 };
    return { cls: '', score: String(txt).trim() ? 50 : 45 };
  }
  function matInfo(p) {
    var m = matText(p);
    if (!m.trim()) return { score: 40, label: '만기 미기재' };
    if (/경과/.test(m)) return { score: 100, label: m };
    var mm = m.match(/(20\d\d|(?:\D|^)(2\d)\.)/);
    var y = 0;
    if (mm) {
      if (mm[1].length === 4) y = Number(mm[1]);
      else y = 2000 + Number(mm[2] || mm[1].replace(/\D/g, ''));
    }
    if (!y) return { score: 40, label: m };
    var q = m.match(/([1-4])\s*Q/);
    var h = m.match(/([12])\s*H/);
    var qn = q ? Number(q[1]) : (h ? (h[1] === '1' ? 1 : 3) : 2);
    var pos = y * 4 + qn;
    var now = 2026 * 4 + 4;
    var d = pos - now;
    if (/이후/.test(m)) d += 2;
    var sc = d <= 0 ? 100 : (d <= 1 ? 95 : (d <= 2 ? 85 : (d <= 4 ? 70 : (d <= 6 ? 55 : (d <= 8 ? 40 : 25)))));
    return { score: sc, label: m };
  }
  function progressOf(p) {
    var st = statusInfo(p), mt = matInfo(p);
    var done = st.cls === 'done';
    return { done: done, statusScore: st.score, matScore: mt.score, score: done ? 0 : Math.round((st.score * 0.6 + mt.score * 0.4) * 10) / 10, statusCls: st.cls, matLabel: mt.label };
  }

  /* ─────────────── 밸류에이션 엔진 호출 (NAI_VAL_CORE.calc) ─────────────── */
  function buildInp(p, px, mk, ltv, rate) {
    var sec = p.sec === '물류' ? 'logistics' : 'office';
    var acq = sec === 'logistics' ? ASSUME.acqCostPct.logistics : ASSUME.acqCostPct.office;
    var area = Number(p.area) || 0;
    var eff = area * mk.rentWon * 12 / 1e8;
    var income1 = eff * (1 - mk.vacPct / 100);
    var opex = income1 * ASSUME.opexRatio;
    return {
      name: p.name, sector: sec, area_py: area, hold_years: ASSUME.holdYears,
      anchor: 'price', price_eok: px, entry_cap: 0, acq_cost_pct: acq,
      exit_cost_pct: ASSUME.exitCostPct, exit_cap_pct: mk.capPct,
      rent_mode: 'pyeong', rent_annual: 0, rent_per_py_month: mk.rentWon, rf_months: 0,
      other_income: 0, vacancy_pct: mk.vacPct, rent_growth_pct: ASSUME.rentGrowthPct,
      opex: opex, opex_growth_pct: ASSUME.rentGrowthPct, other_cost: 0,
      capex_initial: 0, capex_annual: 0, exit_capex: 0, add_noi: 0, add_noi_start: 2,
      ltv_senior: ltv, ltv_mezz: 0, deposit_eok: 0,
      s_rate1: rate, s_rate2: rate, s_rate3: rate,
      m_rate1: 0, m_rate2: 0, m_rate3: 0,
      target_irr: 7, asset_id: p.id
    };
  }
  function coreCalc(inp) {
    var C = window.NAI_VAL_CORE;
    if (!C || !C.calc) return null;
    try { return C.calc(inp); } catch (e) { return null; }
  }
  function irrOfInp(inp) {
    var r = coreCalc(inp);
    if (!r) return NaN;
    if (isFinite(r.levIrr)) return r.levIrr * 100;
    if (isFinite(r.unlevIrr)) return r.unlevIrr * 100;
    return NaN;
  }
  function solvePrice(p, mk, ltv, rate, target, basePx) {
    if (!window.NAI_VAL_CORE || !window.NAI_VAL_CORE.calc) return NaN;
    var f = function (x) { var inp = buildInp(p, x, mk, ltv, rate); inp.price_eok = x; return irrOfInp(inp); };
    /* valuation.js 의 irr() 은 상한 500%를 넘으면 NaN 을 돌려줍니다 — NaN 은 '목표 초과'로 다룹니다. */
    var bx = (basePx > 0) ? basePx : 1000;
    var vb = f(bx);
    var lo = bx, hi = bx, g, cur, v;
    if (isFinite(vb) && Math.abs(vb - target) < 1e-9) return bx;
    if (!isFinite(vb) || vb > target) {
      g = 0;
      while (g++ < 80) {
        hi = hi * 1.3;
        v = f(hi);
        if (isFinite(v) && v <= target) break;
        if (g >= 80) return NaN;
      }
      lo = bx;
    } else {
      g = 0; cur = bx;
      var found = false;
      while (g++ < 140) {
        cur = cur / 1.15;
        v = f(cur);
        if (!isFinite(v) || v > target) { lo = cur; found = true; break; }
        if (Math.abs(v - target) < 1e-9) return cur;
        if (cur < 0.5) break;
      }
      if (!found) return NaN;
      hi = bx;
    }
    for (var i = 0; i < 120; i++) {
      var mid = (lo + hi) / 2;
      var mv = f(mid);
      if (!isFinite(mv) || mv > target) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  /* ─────────────── 물건 1건 계산 결과 (캐시) ─────────────── */
  var MEMO = {};
  function calcOf(p) {
    if (!p || !p.id) return null;
    if (MEMO[p.id]) return MEMO[p.id];
    var res = { id: p.id, name: p.name, sec: p.sec, region: p.region, ref: p, req: reqProfiles() };
    res.price = priceOf(p);
    res.cap = capInfoOf(p);
    res.far = farOf(p);
    res.prog = progressOf(p);
    res.verdict = '';
    if (p.sec === '호텔') {
      res.hotel = true;
      var hc = HOTEL_ENTRY[p.id];
      if (hc) { res.entryCap = hc.entryCap; res.entrySrc = hc.src; res.reason = '계산 제외 — 호텔(entry cap 지표만)'; }
      else res.reason = '계산 제외 — 호텔';
    } else if (p.sec === '오피스' || p.sec === '물류') {
      var mk = marketOf(p);
      res.mk = mk;
      if (!res.price) res.reason = '매입가 미공개';
      else if (!(Number(p.area) > 0)) res.reason = '면적 미기재';
      else if (!mk) res.reason = '시장 지표 없음';
      else if (!window.NAI_VAL_CORE || !window.NAI_VAL_CORE.calc) res.reason = '밸류에이션 엔진 미로드';
      else {
        var secKey = p.sec === '물류' ? 'logistics' : 'office';
        var ltv = res.cap.ltv != null ? res.cap.ltv : ASSUME.ltvDefault;
        var rate = res.cap.rate != null ? res.cap.rate : ASSUME.rateDefault[secKey];
        res.ltv = ltv; res.rate = rate;
        res.ltvAssumed = res.cap.ltv == null;
        res.rateAssumed = res.cap.rate == null;
        res.acqPct = secKey === 'logistics' ? ASSUME.acqCostPct.logistics : ASSUME.acqCostPct.office;
        var inp = buildInp(p, res.price.v, mk, ltv, rate);
        var r = coreCalc(inp);
        if (!r) res.reason = '계산 오류';
        else {
          res.entryCap = r.entryCap * 100;
          res.levIrr = r.levIrr * 100;
          res.noi1 = r.noi1;
          res.solve7 = solvePrice(p, mk, ltv, rate, res.req.core, res.price.v);
        }
      }
    } else {
      res.reason = '계산 제외 — ' + p.sec;
    }
    MEMO[p.id] = res;
    return res;
  }

  /* 역산 매수가 — 요구수익률별(지연 계산 + 캐시) */
  var SOLVE = {};
  function solveOf(p, targetKey) {
    var c = calcOf(p);
    if (!c || c.hotel || !c.mk) return NaN;
    var key = p.id + '|' + targetKey;
    if (SOLVE[key] !== undefined) return SOLVE[key];
    var target = c.req[targetKey];
    var v = solvePrice(p, c.mk, c.ltv, c.rate, target, c.price.v);
    SOLVE[key] = v;
    return v;
  }

  /* ─────────────── 점수 (0–100) ─────────────── */
  function bandScore(v) {
    if (v == null || !isFinite(v)) return null;
    if (v >= 18) return 100;
    if (v >= 12) return 70 + (v - 12) / 6 * 30;
    if (v >= 7) return 40 + (v - 7) / 5 * 30;
    if (v >= 0) return v / 7 * 40;
    return 0;
  }
  function vaScore(h) {
    if (h == null || !isFinite(h)) return 0;
    if (h >= 300) return 100;
    if (h >= 100) return 60 + (h - 100) / 200 * 40;
    if (h >= 0) return 20 + h / 100 * 40;
    return 0;
  }
  function scoreOf(p) {
    var c = calcOf(p);
    if (!c) return null;
    if (c.score) return c.score;
    var prof = null;
    if (c.levIrr != null && isFinite(c.levIrr)) prof = bandScore(c.levIrr);
    else if (c.entryCap != null && isFinite(c.entryCap)) prof = bandScore(c.entryCap);   /* 호텔: entry cap 지표 기준 */
    if (prof == null) { c.score = null; return null; }
    var va = vaScore(c.far.headroom);
    var prog = c.prog.done ? 0 : c.prog.score;
    var cap = gradeScore(p);
    var W = ASSUME.weights;
    var total = W.profit / 100 * prof + W.va / 100 * va + W.progress / 100 * prog + W.cap / 100 * cap;
    c.score = {
      total: Math.round(total * 10) / 10,
      profit: Math.round(prof * 10) / 10,
      va: Math.round(va * 10) / 10,
      progress: Math.round(prog * 10) / 10,
      cap: cap
    };
    return c.score;
  }

  /* ─────────────── 순위 (전체 · 운용사) ─────────────── */
  var GRANK = null;
  function ranked(props) {
    var arr = [];
    (props || propsAll()).forEach(function (p) {
      var s = scoreOf(p);
      if (s) arr.push({ p: p, c: calcOf(p), s: s });
    });
    arr.sort(function (a, b) {
      if (b.s.total !== a.s.total) return b.s.total - a.s.total;
      var ai = (a.c.levIrr != null && isFinite(a.c.levIrr)) ? a.c.levIrr : (a.c.entryCap != null ? a.c.entryCap : -999);
      var bi = (b.c.levIrr != null && isFinite(b.c.levIrr)) ? b.c.levIrr : (b.c.entryCap != null ? b.c.entryCap : -999);
      if (bi !== ai) return bi - ai;
      return String(a.p.name).localeCompare(String(b.p.name));
    });
    return arr;
  }
  function globalRank() {
    if (!GRANK) {
      GRANK = {};
      var arr = ranked(propsAll());
      arr.forEach(function (r, i) { GRANK[r.p.id] = i + 1; });
      GRANK_N = arr.length;
    }
    return GRANK;
  }
  var GRANK_N = 0;
  function ownerProps(owner) {
    var A = assetsMap();
    return propsAll().filter(function (p) {
      if (p.owner === owner) return true;
      var so = String((A[p.id] || {}).sheetOwner || '');
      return so.indexOf(owner) === 0;
    });
  }

  /* ─────────────── 판단 한 줄 ─────────────── */
  function headroomTxt(f) {
    if (f.headroom == null) {
      if (f.cur != null && f.allowed != null) return '';
      if (f.cur != null && f.allowed == null) return '허용 용적률 미확인';
      if (f.cur == null && f.allowed != null) return '현황 용적률 미확인';
      return f.reason || '용적률 미확인';
    }
    var h = f.headroom;
    if (h >= 100) return '밸류애드 여지 +' + comma(h) + '%p';
    if (h >= 0) return '잔여 +' + n1(h) + '%p';
    return '용적률 초과(' + n1(h) + '%p)';
  }
  function verdictOf(c, full) {
    if (full === undefined) full = true;
    var parts = [];
    if (c.prog.done) parts.push('매각 완료');
    if (c.hotel) {
      if (c.entryCap != null) parts.push('entry cap ' + n1(c.entryCap) + '%' + (full ? (c.entryCap >= c.req.core ? '(코어 ' + c.req.core + '% 이상)' : '(코어 ' + c.req.core + '% 미달)') : ''));
      parts.push(c.reason || '계산 제외 — 호텔');
      var ht = headroomTxt(c.far);
      if (full && ht && !/미확인/.test(ht)) parts.push(ht);
      return parts.join(' · ');
    }
    if (c.levIrr == null || !isFinite(c.levIrr)) {
      if (c.reason) parts.push(c.reason);
      if (c.solve7 != null && isFinite(c.solve7)) parts.push((full ? '역산(' + c.req.core + '%) ' : '역산 ') + comma(c.solve7) + '억');
      return parts.join(' · ');
    }
    var band = c.levIrr >= c.req.opp ? '오퍼튜닉 충족'
      : (c.levIrr >= c.req.va ? '밸류애드 충족'
      : (c.levIrr >= c.req.core ? '코어 앤 코어플러스 충족' : '코어 미달'));
    parts.push(band + '(' + sgn(c.levIrr, 1) + ')');
    if (c.solve7 != null && isFinite(c.solve7) && c.price && c.price.v > 0) {
      var gap = (c.price.v - c.solve7) / c.solve7 * 100;
      parts.push((full ? '역산(' + c.req.core + '%) 대비 ' : '역산 대비 ') + (gap > 0 ? '+' + gap.toFixed(0) + '% 비쌈' : gap.toFixed(0) + '% 여유'));
    }
    if (full) parts.push(headroomTxt(c.far));
    return parts.join(' · ');
  }

  /* ─────────────── HTML — 공통 셀 ─────────────── */
  function priceCell(c) {
    if (!c.price) return '<td class="num">미공개<span class="scoremut">' + esc(c.reason || '') + '</span></td>';
    var sub = [c.price.basis, c.price.note].filter(Boolean).join(' · ');
    return '<td class="num"><b>' + comma(c.price.v) + '억</b><span class="scoremut">' + esc(sub) + '</span></td>';
  }
  function entryCell(c) {
    if (c.entryCap == null || !isFinite(c.entryCap)) return '<td class="num">—<span class="scoremut">' + esc(c.reason || '') + '</span></td>';
    return '<td class="num">' + n2(c.entryCap) + '%' + (c.hotel ? '<span class="scoremut">호텔 지표</span>' : '') + '</td>';
  }
  function irrCell(c) {
    if (c.levIrr == null || !isFinite(c.levIrr)) return '<td class="num">—<span class="scoremut">' + (c.hotel ? '계산 제외 — 호텔' : '') + '</span></td>';
    var cls = c.levIrr >= c.req.va ? 'scoregood' : (c.levIrr < 0 ? 'scorebad' : '');
    return '<td class="num"><span class="' + cls + '">' + sgn(c.levIrr, 1) + '</span></td>';
  }
  function solveCell(c) {
    var s = c.solve7;
    if (s == null || !isFinite(s)) return '<td class="num">—</td>';
    var sub = '';
    if (c.price && c.price.v > 0) {
      var gap = (c.price.v - s) / s * 100;
      sub = '<span class="scoremut">매입가 ' + (gap > 0 ? '+' : '') + gap.toFixed(0) + '%</span>';
    }
    return '<td class="num">' + comma(s) + '억' + sub + '</td>';
  }
  function farCell(c) {
    var f = c.far;
    if (f.headroom == null) {
      var why = (f.cur == null && f.allowed != null) ? '현황 미확인' : (f.cur != null && f.allowed == null) ? '허용 미확인' : '조사본 없음';
      if (f.cur == null && f.allowed != null) why = '현황 미확인 · 허용 ' + comma(f.allowed) + '%';
      return '<td>—<span class="scoremut">' + esc(why) + '</span></td>';
    }
    var cls = f.headroom >= 100 ? 'scoregood' : (f.headroom < 0 ? 'scorebad' : '');
    return '<td><span class="' + cls + '">' + (f.headroom > 0 ? '+' : '') + n1(f.headroom) + '%p</span>' +
      '<span class="scoremut">' + n1(f.cur) + ' / ' + comma(f.allowed) + '%</span></td>';
  }
  function statusCell(c) {
    var p = c.ref;
    var mt = matText(p);
    var st = String(p.status || '').trim();
    if (c.prog.done) st = '매각 완료';
    if (!st) st = (mt ? '만기 ' + mt : '상태 미기재');
    return '<td>' + esc(mt || '—') + '<span class="scoremut">' + esc(st) + '</span></td>';
  }
  function nameCell(p, c) {
    var nm = (p && p.id && propById(p.id))
      ? '<button type="button" class="lnk" data-kind="asset" data-id="' + esc(p.id) + '">' + esc(p.name) + '</button>'
      : esc(p.name);
    return '<td><span class="scorename">' + nm + '</span><span class="scoremut">' + esc((p.sec || '') + (p.region ? ' · ' + p.region : '')) + '</span></td>';
  }

  function tableHead(adm) {
    if (adm === false) {
      /* 비관리자 — 결과 숫자만: 잔여 용적률(밸류에드 상세)과 요구수익률 상수는 뺍니다. */
      return '<thead><tr><th>순위</th><th>물건</th><th class="num">매입가(원본)</th><th class="num">Entry Cap</th>' +
        '<th class="num">Lev. IRR</th><th class="num">역산 매수가</th>' +
        '<th>만기 · 상태</th><th>판단</th></tr></thead>';
    }
    return '<thead><tr><th>순위</th><th>물건</th><th class="num">매입가(원본)</th><th class="num">Entry Cap</th>' +
      '<th class="num">Lev. IRR</th><th class="num">역산 매수가 @' + n1(reqProfiles().core) + '%</th>' +
      '<th>잔여 용적률</th><th>만기 · 상태</th><th>판단</th></tr></thead>';
  }
  function rowHTML(p, rank, adm) {
    if (adm === undefined) adm = isAdminMode();
    var c = calcOf(p), s = scoreOf(p);
    var rk = rank != null ? rank : '—';
    var sc = adm ? (s ? '<span class="scoremut">' + n1(s.total) + '점</span>' : '<span class="scoremut">미산정</span>') : '';
    return '<tr class="scorerow">' +
      '<td class="num"><b>' + rk + '</b>' + sc + '</td>' +
      nameCell(p, c) + priceCell(c) + entryCell(c) + irrCell(c) + solveCell(c) +
      (adm ? farCell(c) : '') + statusCell(c) +
      '<td class="scoreverdict">' + esc(verdictOf(c, adm)) + '</td></tr>';
  }

  /* ─────────────── ① 운용사 상세 — 순위 블록 ─────────────── */
  function unregHTML() {
    var h = '<div class="unreg"><h5>미등재 자료 3건 <span>예상매물 엑셀(2026-12-23)에만 있음 · CM 데이터에는 넣지 않음</span></h5>' +
      '<div class="scorewrap"><table class="anat scoret"><thead><tr><th>물건</th><th class="num">면적(평)</th>' +
      '<th class="num">허용(오피스 / 호텔)</th><th class="num">현황</th><th class="num">잔여</th><th>만기</th><th>비고</th></tr></thead><tbody>';
    SHINHAN_UNREG.forEach(function (x) {
      var head = x.cur != null && x.allowed != null ? (x.allowed - x.cur) : null;
      h += '<tr><td><b>' + esc(x.name) + '</b><span class="scoremut">' + esc(x.sec + ' · ' + x.region + ' · ' + x.where) + '</span></td>' +
        '<td class="num">' + comma(x.area) + '</td>' +
        '<td class="num">' + comma(x.allowed) + '% / ' + (x.hotel ? comma(x.hotel) + '%' : '—') + '</td>' +
        '<td class="num">' + n2(x.cur) + '%</td>' +
        '<td class="num"><span class="' + (head >= 100 ? 'scoregood' : (head < 0 ? 'scorebad' : '')) + '">' +
        (head == null ? '—' : (head > 0 ? '+' : '') + n1(head) + '%p') + '</span></td>' +
        '<td>' + esc(x.mat || '—') + '</td><td class="scoreverdict">' + esc(x.note) + '</td></tr>';
    });
    h += '</tbody></table></div><p class="ananote">출처: 예상매물_신한리츠운용 엑셀(2026-12-23 07:13 첨부) · 용적률은 2026-12-23 토지이음 조회값. 매입가 미제공 → 수익률 산정 제외.</p></div>';
    return h;
  }

  var HTML_CACHE = {};
  function ownerBlockHTML(owner) {
    var adm = isAdminMode();
    var ck = 'owner:' + owner + '|' + (adm ? 'a' : 't');
    if (HTML_CACHE[ck]) return HTML_CACHE[ck];
    var items = ownerProps(owner);
    if (!items.length) return '';
    var arr = ranked(items);
    if (!arr.length) return '';
    var h = '<div class="scorebox" id="scorebox-owner">' +
      '<h4>📊 매입가 기준 수익성 · 밸류애드 가능성 순위' +
      (adm ? ' <span>잣대 ' + esc(VER) + ' · 수익성 40 · 밸류애드 25 · 진행도 20 · 자본구조 15</span>' : '') + '</h4>' +
      '<div class="scorewrap"><table class="anat scoret">' + tableHead(adm) + '<tbody>';
    var seen = {};
    arr.forEach(function (r, i) {
      h += rowHTML(r.p, i + 1, adm); seen[r.p.id] = 1;
    });
    items.forEach(function (p) {
      if (seen[p.id]) return;
      h += rowHTML(p, null, adm);
    });
    h += '</tbody></table></div>';
    if (adm) {
      h += '<p class="ananote">가정 상수 — ' + esc(ASSUME_TXT) + ' · 요구수익률: 코어 앤 코어플러스 ' + n1(reqProfiles().core) +
        '% / 밸류애드 ' + n1(reqProfiles().va) + '% / 오퍼튜닉 ' + n1(reqProfiles().opp) + '% (사내 기준) · ' +
        '매입 원본가 기준으로 매수했을 때의 수익률이며 판단은 가정에 기반한 참고치입니다.</p>';
      if (String(owner).indexOf('신한리츠운용') >= 0) {
        h += unregHTML();
        h += '<p class="ananote">예상매물 엑셀 10건 대조 — CM 등재 7건(그레이츠 숭례·신한L타워·그레이츠 청계·이천 단천리·GS서초타워·다동 패스트파이브타워·신라스테이 천안) · 미등재 3건(삼성화재 역삼빌딩·캠브리지빌딩·트윈시티남산) · CM에만 있는 신한리츠운용 자산 1건(나인트리 호텔 동대문 · 매각 완료). ' +
          '엑셀 대출만기: ' + esc(SHINHAN_LOANMAT) + '.</p>';
      }
    } else {
      h += '<p class="ananote">매입 원본가 기준으로 매수했을 때의 수익률이며 판단은 참고치입니다.</p>';
    }
    h += '</div>';
    HTML_CACHE[ck] = h;
    return h;
  }

  /* ─────────────── ② 물건 상세 — 카드 ─────────────── */
  function assetCardHTML(p) {
    var adm = isAdminMode();
    var c = calcOf(p), s = scoreOf(p);
    if (!c) return '';
    var g = globalRank();
    var gRank = g[p.id] ? g[p.id] + '위 / ' + GRANK_N + '건' : '—';
    var oArr = ranked(ownerProps(p.owner));
    var oRank = '—';
    for (var i = 0; i < oArr.length; i++) if (oArr[i].p.id === p.id) { oRank = (i + 1) + '위 / ' + oArr.length + '건'; break; }
    var h = '<div class="dsec scorecard" id="scorecard-' + esc(p.id) + '">' +
      '<h3>📊 매입가 기준 수익성 · 밸류애드 가능성 <span class="sub2">' + (adm ? '잣대 ' + esc(VER) + ' · ' : '') + '전체 ' + gRank + ' · ' + esc(p.owner || '운용사 미상') + ' 내 ' + oRank + '</span></h3>';
    if (!s) {
      h += '<p class="anawarn">' + esc(/^계산 제외/.test(c.reason || '') ? c.reason : ('산정 제외 — ' + (c.reason || '자료 부족'))) + '</p>';
      if (c.solve7 != null && isFinite(c.solve7)) h += '<p class="kv-note">' + (adm ? '역산 매수가(' + n1(c.req.core) + '%): ' : '역산 매수가: ') + comma(c.solve7) + '억</p>';
      if (adm) h += '<p class="kv-note">' + esc(ASSUME_TXT) + '</p>';
      h += '</div>';
      return h;
    }
    var band = (c.levIrr != null && isFinite(c.levIrr))
      ? (c.levIrr >= c.req.opp ? '오퍼튜닉 충족' : (c.levIrr >= c.req.va ? '밸류애드 충족' : (c.levIrr >= c.req.core ? '코어 앤 코어플러스 충족' : '코어 미달')))
      : (c.entryCap != null ? (c.entryCap >= c.req.core ? '코어 기준 이상(entry cap)' : '코어 미달(entry cap)') : '—');
    var farMain = c.far.headroom != null ? ((c.far.headroom > 0 ? '+' : '') + n1(c.far.headroom) + '%p') : '미확인';
    var farSub = c.far.cur != null && c.far.allowed != null ? (n1(c.far.cur) + ' / ' + comma(c.far.allowed) + '%') : (c.far.reason || '');
    var gapTxt = (c.price && c.solve7 != null && isFinite(c.solve7)) ? '매입가 ' + ((c.price.v - c.solve7) / c.solve7 * 100 > 0 ? '+' : '') + ((c.price.v - c.solve7) / c.solve7 * 100).toFixed(0) + '%' : '';
    h += '<div class="scorekpis">' +
      '<div><span>기준가</span><b>' + (c.price ? comma(c.price.v) + '억' : '미공개') + '</b><i>' + esc(c.price ? c.price.basis : '') + '</i></div>' +
      '<div><span>Entry Cap</span><b>' + (c.entryCap != null && isFinite(c.entryCap) ? n2(c.entryCap) + '%' : '—') + '</b><i>' + (adm ? (c.hotel ? '호텔 지표' : 'NOI ÷ 기준가') : '') + '</i></div>' +
      '<div><span>Levered IRR</span><b class="' + (c.levIrr != null && c.levIrr >= c.req.va ? 'scoregood' : (c.levIrr != null && c.levIrr < 0 ? 'scorebad' : '')) + '">' +
        (c.levIrr != null && isFinite(c.levIrr) ? sgn(c.levIrr, 1) : (c.hotel ? '제외 — 호텔' : '—')) + '</b><i>' + (adm ? (c.hotel ? '' : '보유 ' + ASSUME.holdYears + '년 · LTV ' + n1(c.ltv) + '% · 금리 ' + n2(c.rate) + '%') : '') + '</i></div>' +
      '<div><span>요구수익률 판정</span><b>' + esc(band) + '</b><i>' + (adm ? n1(c.req.core) + ' / ' + n1(c.req.va) + ' / ' + n1(c.req.opp) + '%' : '') + '</i></div>' +
      '<div><span>역산 매수가' + (adm ? ' @' + n1(c.req.core) + '%' : '') + '</span><b>' + (c.solve7 != null && isFinite(c.solve7) ? comma(c.solve7) + '억' : '—') + '</b><i>' + gapTxt + '</i></div>' +
      (adm ? '<div><span>잔여 용적률</span><b class="' + (c.far.headroom != null && c.far.headroom >= 100 ? 'scoregood' : (c.far.headroom != null && c.far.headroom < 0 ? 'scorebad' : '')) + '">' + esc(farMain) + '</b><i>' + esc(farSub) + '</i></div>' : '') +
      '</div>';
    h += '<p class="kv-note">판단 — ' + esc(verdictOf(c, adm)) +
      (adm ? (' · 점수 ' + n1(s.total) + '점 (수익성 ' + n1(s.profit) + ' · 밸류애드 ' + n1(s.va) + ' · 진행도 ' + n1(s.progress) + ' · 자본구조 ' + s.cap + ')' +
        (c.ltvAssumed || c.rateAssumed ? ' · LTV·금리 일부 가정(' + (c.ltvAssumed ? 'LTV ' + n1(c.ltv) + '%' : '') + (c.rateAssumed ? (c.ltvAssumed ? ', ' : '') + '금리 ' + n2(c.rate) + '%' : '') + ')' : '')) : '') + '</p>';
    if (adm) h += '<p class="kv-note">' + esc(ASSUME_TXT) + '</p>';
    h += '</div>';
    return h;
  }

  /* ─────────────── ③ 물건 목록 — 전체 순위 ─────────────── */
  function rankBlockHTML(props) {
    var adm = isAdminMode();
    var pop = props || propsAll();
    var ck = 'rank:' + pop.length + '|' + (adm ? 'a' : 't');
    if (HTML_CACHE[ck]) return HTML_CACHE[ck];
    var arr = ranked(pop);
    if (!arr.length) return '';
    var total = pop.length;
    function rows(list, offset) {
      return list.map(function (r, i) { return rowHTML(r.p, offset + i + 1, adm); }).join('');
    }
    var h = '<div class="block scorerank" id="scoreRankAll">' +
      '<h2>📊 매입가 기준 수익성 · 밸류애드 순위 <span>산정 ' + arr.length + '건 / 전체 ' + total + '건' + (adm ? ' · 잣대 ' + esc(VER) : '') + '</span></h2>' +
      '<div class="scorewrap"><table class="anat scoret">' + tableHead(adm) + '<tbody>' + rows(arr.slice(0, 10), 0) + '</tbody></table></div>' +
      '<details class="scoreall"><summary>전체 ' + arr.length + '건 펼치기</summary><div class="scorewrap"><table class="anat scoret">' + tableHead(adm) + '<tbody>' + rows(arr, 0) + '</tbody></table></div></details>' +
      (adm
        ? '<p class="ananote">점수 = 수익성 ' + ASSUME.weights.profit + ' + 밸류애드 ' + ASSUME.weights.va + ' + 만기·매각 진행도 ' + ASSUME.weights.progress + ' + 자본구조 신뢰도 ' + ASSUME.weights.cap + '. ' + esc(ASSUME_TXT) + ' · 판단은 가정에 기반한 참고치입니다.</p>'
        : '<p class="ananote">매입 원본가 기준으로 매수했을 때의 수익률이며 판단은 참고치입니다.</p>') +
      '</div>';
    HTML_CACHE[ck] = h;
    return h;
  }

  /* ─────────────── 공개 API ─────────────── */
  window.JKCM_SCORE = {
    VER: VER,
    ASSUME: ASSUME,
    isAdmin: isAdminMode,
    req: reqProfiles,
    calc: calcOf,
    score: scoreOf,
    ranked: ranked,
    ownerProps: ownerProps,
    solve: solveOf,
    verdict: verdictOf,
    ownerBlockHTML: ownerBlockHTML,
    assetCardHTML: assetCardHTML,
    rankBlockHTML: rankBlockHTML,
    _clear: function () { MEMO = {}; SOLVE = {}; GRANK = null; HTML_CACHE = {}; }
  };
})();
