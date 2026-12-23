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
      return { v: Number(p.buy), when: parseQ(p.buyAt), basis: '매입가', src: '물건 시트 매입가·매입시점',
        note: (p.value != null && Number(p.value) !== Number(p.buy)) ? ('시트 금액 ' + comma(p.value) + '억') : '' };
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
    var allowed = null;
    if (it && Number(it.officeFar) > 0) allowed = Number(it.officeFar);
    if (p.sec === '호텔' && it && Number(it.hotelFar) > 0) allowed = Number(it.hotelFar);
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
    var head = (cur != null && allowed != null) ? Math.round((allowed - cur) * 10) / 10 : null;
    return { it: it, un: un, allowed: allowed, cur: cur, curSrc: curSrc, head: head };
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
  function statusWord(st) { return st === 'ok' ? '산출' : (st === 'no' ? '비적합' : '검토 불가'); }

  function vaExp(p, prof) {
    var o = { k: 'exp', label: '증축', status: '', price: null, reason: '', note: '' };
    if (p.sec === '골프' || p.sec === '데이터센터' || p.sec === '호텔') { o.status = 'no'; o.reason = '검토 제외 — ' + p.sec + ' 증축 모델 없음'; return o; }
    if (isDev(p)) { o.status = 'no'; o.reason = '검토 제외 — 개발 사업지(준공 전)'; return o; }
    var fc = farCtxOf(p);
    if (!fc.it) { o.status = 'na'; o.reason = '검토 불가 — 용도지역·허용 용적률 조사본 없음' + (fc.un ? ' (' + fc.un.note + ')' : ''); return o; }
    if (fc.allowed == null) { o.status = 'na'; o.reason = '검토 불가 — 허용 용적률 미확인'; return o; }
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
    var fc = farCtxOf(p);
    if (!fc.it) { o.status = 'na'; o.reason = '검토 불가 — 용도지역 조사본 없음'; return o; }
    var it = fc.it;
    var allowed = Number(it.hotelFar) > 0 ? Number(it.hotelFar) : null;
    if (allowed == null) {
      var hn = String(it.hotelNote || '');
      if (/변동 없음/.test(hn)) { o.status = 'no'; o.reason = '비적합 — ' + (it.zone || '용도지역') + ' 관광숙박 완화 대상 아님'; return o; }
      o.status = 'na'; o.reason = '검토 불가 — ' + (hn || '관광숙박 완화 조항 확인 필요'); return o;
    }
    if (fc.cur != null && fc.cur >= allowed) { o.status = 'no'; o.reason = '비적합 — 호텔 허용 용적률(' + n1(allowed) + '%) 대비 현황 초과(' + n1(fc.cur) + '%)'; return o; }
    var sc = SC(), mk = sc && sc.marketOf ? sc.marketOf(p) : null;
    if (!mk || mk.blocked || !(Number(p.area) > 0)) { o.status = 'na'; o.reason = '검토 불가 — 시장 임대료·면적 근거 없음'; return o; }
    var st = vaStrat('오피스→호텔');
    if (!st) { o.status = 'na'; o.reason = '검토 불가 — 밸류애드 전략 가정(VA_STRAT) 없음'; return o; }
    var cp = capParams(p);
    var res = vaCompute(p, st, mk, cp, prof);
    o.note = '호텔 허용 ' + n1(allowed) + '%' + (it.hotelMax ? '(한시 ' + n1(it.hotelMax) + '%)' : '') + ' · CapEx ' + comma(res.capex) + '억 · ' + stratNote(st, mk);
    if (res.price == null) { o.status = 'na'; o.reason = '산출 불가 — ' + prof.vaIrr.toFixed(1) + '% IRR 조건 성립 안 함'; return o; }
    o.status = 'ok'; o.price = res.price; o.capex = res.capex;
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
      if (r.va[k].price != null) cands.push({ key: k, label: 'Value-Add ' + r.va[k].label, price: r.va[k].price });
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
    var c = { n: arr.length, irrN: 0, coreN: 0, vaN: 0, expN: 0, hotelN: 0, dcN: 0, tierB: 0, tierC: 0, grayAdv: 0, grayDone: 0, noPrice: 0 };
    arr.forEach(function (r) {
      if (r.seller) c.irrN++;
      if (r.core.price != null) c.coreN++;
      var v = false;
      ['exp', 'hotel', 'dc'].forEach(function (k) { if (r.va[k].price != null) { v = true; c[k + 'N']++; } });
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
    if (!r.buy) {
      var pb = (r.p.value != null && Number(r.p.value) > 0) ? (String(r.p.basis || '금액') + ' ' + comma(r.p.value) + '억') : '금액 미공개';
      return '<td class="num exprice"><span class="exmut">원본 미확인</span><span class="scoremut">' + esc(pb) + '</span></td>';
    }
    var sub = [];
    if (r.acqPct > 0) sub.push('매입가 ' + comma(r.buy.v) + '억 + 부대비용 ' + r.acqPct + '% ' + comma(r.acqAmt) + '억');
    else sub.push('매입가 ' + comma(r.buy.v) + '억 · 부대비용 미반영(가정 없음)');
    sub.push(r.buy.when ? (whenTxt(r.buy.when) + ' 매입' + (r.buy.src ? ' · ' + r.buy.src : '')) : '매입시점 미확인');
    if (r.buy.note) sub.push(r.buy.note);
    return '<td class="num exprice"><b>' + comma(r.basisTotal) + '억</b>' +
      sub.map(function (s) { return '<span class="scoremut">' + esc(s) + '</span>'; }).join('') + '</td>';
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
    if (o.price != null) return o.label + ' ' + comma(o.price) + '억';
    return o.label + ' ' + statusWord(o.status);
  }
  function vaCell(r, adm) {
    var best = null, bk = '';
    ['exp', 'hotel', 'dc'].forEach(function (k) {
      var o = r.va[k];
      if (o.price != null && (best == null || o.price > best)) { best = o.price; bk = k; }
    });
    if (!adm) {
      if (best == null) return '<td class="num"><span class="exmut">—</span></td>';
      return '<td class="num exprice"><b>' + comma(best) + '억</b><span class="scoremut">' + esc(r.va[bk].label) + '</span></td>';
    }
    var sub = [vaShort(r.va.exp), vaShort(r.va.hotel), vaShort(r.va.dc)].join(' · ');
    if (best == null) return '<td class="num"><span class="exmut">—</span><span class="scoremut">' + esc(sub) + '</span></td>';
    return '<td class="num exprice"><b>' + comma(best) + '억</b><span class="scoremut">' + esc(r.va[bk].label + ' IRR ' + n1(profile().vaIrr) + '% 기준') + '</span><span class="scoremut">' + esc(sub) + '</span></td>';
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
      '적용 매각가 = 산출 가능한 전략(Core/Core+ · 증축 · 호텔 컨버전 · 데이터센터 컨버전) 중 가장 높은 역산 매각가입니다. ' +
      '매도인 IRR = (적용 매각가 ÷ 매도인 매입원본)^(1/보유연수) − 1 — <b>가격 차익 기준 연환산</b>(운영 현금흐름 제외) · 보유연수 = 매입시점 → 2026.4Q(현재) · 연도만 확인된 매입시점은 2분기 기준. ' +
      '매입원본 = 매입가' + (adm ? ' + 취득 부대비용(오피스 6.4% · 물류 4.6% 가정, 그 외 섹터 미반영)' : ' (부대비용 포함 — 섹터별 가정)') + '. ' +
      '매입시점이 없어 IRR 산출이 안 되는 물건은 뒤로(시점 미확인), 매입원본이 없는 물건은 맨 뒤(원본 미확인)로 보냈습니다.</p>' +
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
      '<p class="ananote"><b>호텔(섹터)</b> — 임대·OPEX 모델이 없어 entry cap 지표가 확인되는 건(나인트리 호텔 동대문 7.0% · 신라스테이 천안 6.05%)만 entry cap → Core ' + n1(prof.coreIrr) + '% 기준으로 역산했습니다. ' +
      '골프·데이터센터는 역산 매각가 모델이 없어 산출 제외입니다.</p>' +
      '</div></details>') : '') +
      '<p class="anawarn">추정·가정에 기반한 내부 역산 참고치입니다 — 실제 매각가·임대차·공사비 견적으로 대체하십시오. 확인되지 않은 값은 지어내지 않고 사유를 그대로 두었습니다.</p>' +
      '</div>';
    return h;
  }

  /* ─────────────── HTML — 물건 상세 카드 (하단 매입원본 고정 표시) ─────────────── */
  function vaRowHTML(o, adm) {
    var cls = o.status === 'ok' ? 'exok' : (o.status === 'no' ? 'exno' : 'exna');
    var val = o.price != null ? ('<b>' + comma(o.price) + '억</b>') : ('<span class="exmut">' + esc(statusWord(o.status)) + '</span>');
    var why = adm ? (o.status === 'ok' ? (o.note || '') : (o.reason || '')) : (o.status === 'ok' ? '' : statusWord(o.status));
    return '<tr class="' + cls + '"><th>' + esc(o.label) + '</th><td class="num">' + val + '</td><td>' + esc(why) + '</td></tr>';
  }
  function assetCardHTML(p) {
    var adm = isAdminMode();
    var r = evalOf(p);
    var prof = profile();
    var rank = rankOf(p.id);
    if (!r) return '';
    var vaBest = null;
    ['exp', 'hotel', 'dc'].forEach(function (k) { if (r.va[k].price != null && (vaBest == null || r.va[k].price > vaBest)) vaBest = r.va[k].price; });
    var h = '<div class="dsec exitcard' + (r.gray.tone ? ' exgraycard exgraycard-' + r.gray.tone : '') + '" id="exitcard-' + esc(p.id) + '">' +
      '<h3>📈 역산 매각가 · 매도인 IRR <span class="sub2">' + (rank ? ('우선순위 ' + rank + '위 / ' + propsAll().length + '건') : '') + (adm ? (' · Core/Core+ IRR ' + n1(prof.coreIrr) + '%·CoC ' + n1(prof.coreCoc) + ' · Value-Add IRR ' + n1(prof.vaIrr) + '%') : '') + '</span> ' + grayBadge(r.gray) + '</h3>';
    h += '<div class="scorekpis exitkpis">' +
      '<div><span>매도인 매입원본 (부대비용 포함)</span><b>' + (r.buy ? comma(r.basisTotal) + '억' : '원본 미확인') + '</b><i>' + (r.buy ? ('매입가 ' + comma(r.buy.v) + '억' + (r.acqPct > 0 ? ' + 부대 ' + r.acqPct + '% ' + comma(r.acqAmt) + '억' : ' · 부대비용 가정 없음')) : '') + '</i></div>' +
      '<div><span>Core/Core+ 역산 매각가</span><b>' + (r.core.price != null ? comma(r.core.price) + '억' : '—') + '</b><i>' + (r.core.price != null ? (adm ? (r.core.hotelCap ? ('호텔 entry cap ' + n2(r.core.entryCap) + '%') : ('IRR ' + comma(r.core.irr) + ' · CoC ' + comma(r.core.coc) + '억')) : '') : esc(adm ? (r.core.reason || '') : '')) + '</i></div>' +
      '<div><span>Value-Add 역산 매각가</span><b>' + (vaBest != null ? comma(vaBest) + '억' : '—') + '</b><i>증축 · 호텔 · DC 중 최고</i></div>' +
      '<div><span>적용 전략 · 매각가</span><b>' + (r.appLabel ? esc(r.appLabel) + ' ' + comma(r.appPrice) + '억' : '—') + '</b><i>산출 가능한 전략 중 가장 높은 값</i></div>' +
      '<div><span>매도인 IRR (가격 차익)</span><b class="' + (r.seller && r.seller.irr >= 10 ? 'scoregood' : (r.seller && r.seller.irr < 0 ? 'scorebad' : '')) + '">' + (r.seller ? sgn(r.seller.irr, 1) : '—') + '</b><i>' + (r.seller ? ('×' + n2(r.seller.mult) + ' · ' + n1(r.seller.n) + '년 (매입시점 → 2026.4Q)') : (r.buy && !r.buy.when ? '매입시점 미확인' : (r.buy ? '매각가 미산출' : '매입원본 미확인'))) + '</i></div>' +
      '<div><span>상태 (회색톤)</span><b>' + (r.gray.tone ? esc(r.gray.label) : '우선 검토 대상') + '</b><i>' + esc(r.gray.tone ? (r.gray.note || '') : '자문사 선정 전 · 진행 전') + '</i></div>' +
      '</div>';
    h += '<div class="scorewrap exitstrat"><table class="anat scoret exstratt"><thead><tr><th>전략</th><th class="num">역산 매각가</th><th>조건 · 가정 · 사유</th></tr></thead><tbody>' +
      '<tr class="' + (r.core.status === 'ok' ? 'exok' : 'exna') + '"><th>Core/Core+' + (adm ? (' (IRR ' + n1(prof.coreIrr) + '% · CoC ' + n1(prof.coreCoc) + '%)') : '') + '</th><td class="num">' +
      (r.core.price != null ? '<b>' + comma(r.core.price) + '억</b>' : '<span class="exmut">' + esc(r.core.price == null && r.core.status !== 'ok' ? '검토 불가' : '산출') + '</span>') + '</td><td>' +
      esc(r.core.price != null ? (adm ? (r.core.hotelCap ? ('호텔 entry cap ' + n2(r.core.entryCap) + '% → ' + n1(prof.coreIrr) + '% 기준 · ' + (r.core.src || '')) : ('IRR 기준 ' + comma(r.core.irr) + '억 · CoC 기준 ' + comma(r.core.coc) + '억 중 보수적 · ' + (r.core.mk ? r.core.mk.rentBasis + ' · ' + r.core.mk.vacBasis + ' · ' + r.core.mk.capBasis : ''))) : '') : (adm ? (r.core.reason || '') : '')) + '</td></tr>' +
      vaRowHTML(r.va.exp, adm) + vaRowHTML(r.va.hotel, adm) + vaRowHTML(r.va.dc, adm) +
      '</tbody></table></div>';
    if (adm) h += '<p class="kv-note">매도인 IRR = (적용 매각가 ÷ 매도인 매입원본)^(1/보유연수) − 1 · 가격 차익 기준 연환산(운영 현금흐름 제외) · 보유연수 = 매입시점 → 2026.4Q. 부대비용 = 오피스 6.4% · 물류 4.6% 가정. Value-Add 가정은 valuation.js 밸류애드 전략(VA_STRAT) 기본값(보유 5년 · CapEx = 연면적 × 단가)입니다.</p>';
    /* 하단 — 매도인 매입원본(부대비용 포함 원본)을 지금처럼 그대로 표시 */
    h += '<div class="exbottom">' +
      '<span class="exbl">매도인 매입원본 (부대비용 포함 원본)</span>' +
      (r.buy
        ? '<b>' + comma(r.basisTotal) + '억</b> <span>매입가 ' + comma(r.buy.v) + '억' +
          (r.acqPct > 0 ? ' + 취득 부대비용 ' + r.acqPct + '% ' + comma(r.acqAmt) + '억(가정)' : ' (취득 부대비용 미반영 — 섹터 가정 없음)') +
          (r.buy.when ? ' · ' + whenTxt(r.buy.when) + ' 매입' : ' · 매입시점 미확인') +
          (r.buy.basis ? ' · ' + r.buy.basis : '') + (r.buy.src ? ' · ' + r.buy.src : '') + (r.buy.note ? ' · ' + r.buy.note : '') + '</span>'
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
    _clear: function () { MEMO = {}; RANK = null; }
  };
})();
