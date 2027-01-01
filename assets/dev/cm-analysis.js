/* =============================================================================
   JK 캐피탈마켓 — 물건 분석 어댑터 (cm-analysis.js)
   -----------------------------------------------------------------------------
   개략설계(mass_study.js) · 사업수지(devcase.js) · 밸류에이션(valuation.js·valsec.js)을
   이 화면 구조(해시 라우팅 · 물건 상세 세로 펼침)에 그대로 붙입니다.
   계산 엔진·공식·등급 규칙은 원본 모듈을 고치지 않고 그대로 씁니다.
   이 파일이 하는 일은 다섯 가지뿐입니다.
     ① 모듈이 기대하는 실행 환경(설정·권한·토스트·화면 전환)을 이 화면에 맞춰 줍니다.
     ② 물건 시트 값(대지면적·용도지역·법정 상한·개발유형)을 모듈 입력으로 옮기고,
        각 값의 근거 등급(확정/산출/추정/미입력)을 함께 들고 다닙니다.
     ③ 시장값은 이 화면의 시장분석 원본(JKCM_MKT_DASH — 준오님 자료)에서만 가져옵니다.
     ④ 물건 상세의 분석 탭(시장분석·임차인 분석·권리 분석·개략설계·밸류에이션) 본문을 그립니다.
     ⑤ 개략설계 → 사업수지 → 밸류에이션을 같은 값으로 잇습니다.
   값이 없는 칸은 0이나 임의 기본값으로 채우지 않고 '미입력'으로 남깁니다.
   ========================================================================== */
(function () {
  'use strict';

  var PY = 3.305785;              /* 1평 = 3.305785㎡ */

  /* 관리자 판정 — CM 의 현존 재원만 씁니다(?view=team 또는 세션 role==='member' → 비관리자,
     세션 없음(접속코드 게이트) 또는 role==='admin' → 관리자).
     2026-12-28 지시 — 개략설계·밸류에이션 상세도 팀원(일반 모드·미리보기)에게 개방합니다.
     팀원에게는 valuation.js 의 S.role 을 'internal'(열람·로컬 계산만, 서버 시트 저장 불가)로 넘기고,
     여기서 바꾸는 값은 이 브라우저 화면에서만 적용되는 로컬 미리보기입니다. */
  function isAdminMode() {
    try {
      if (/(\?|&)view=team/.test(String(window.location && window.location.search || ''))) return false;
      var raw = window.localStorage ? window.localStorage.getItem('jkcm:session:v1') : null;
      var adm = true;
      if (raw) { var s = JSON.parse(raw); if (s && s.role !== 'admin') adm = false; }
      if (!adm) return false;
      /* 2026-12-25 — 관리자 「일반 모드」 미리보기(sessionStorage 'jkcm_preview_member') 중에는 비관리자로 봅니다.
         실제 세션(localStorage)은 그대로라 복귀하면 원래 관리자 화면입니다. */
      var pv = '';
      try { pv = (window.sessionStorage && window.sessionStorage.getItem('jkcm_preview_member')) || ''; } catch (e2) { pv = ''; }
      return pv !== '1';
    } catch (e) { return true; }
  }
  /* 2026-12-28 지시 — 개략설계·밸류에이션 탭을 막지 않습니다(빈 목록 = 잠긴 탭 없음). */
  var ADMIN_ONLY_TABS = {};
  function valRole() { return isAdminMode() ? 'admin' : 'internal'; }
  function teamPreviewNoteHTML() {
    if (isAdminMode()) return '';
    return '<p class="anapv-note">👁 <b>일반 모드 · 로컬 미리보기</b> — 개략설계·사업수지·밸류에이션 상세를 열람하고 가정·수치를 바꿔 시뮬레이션할 수 있습니다. 여기서 바꾼 값은 <b>이 브라우저 화면에서만 임시로 적용</b>되며 서버·다른 팀원에게 저장되지 않습니다. (수임 추진·보류, 자본구조·배포용 비고 편집은 관리자만)</p>';
  }

  /* ─────────────── 1. 모듈 실행 환경 ─────────────── */
  window.NAI_MAP_CONFIG = window.NAI_MAP_CONFIG || {};
  window.NAI_MAP_CONFIG.STORAGE_PREFIX = 'jkcm';
  window.NAI_MAP_CONFIG.SYNC_URL = '';

  /* 시장값 원본 — 이 화면의 시장분석 데이터와 같은 파일입니다. */
  if (!window.OAAB_MKT_DASH && window.JKCM_MKT_DASH) window.OAAB_MKT_DASH = window.JKCM_MKT_DASH;

  window.naiMap = window.naiMap || {};
  window.naiMap.canView = function () { return true; };   /* 개인 데스크 — 전 화면 열람 */
  /* valuation.js 의 vaAllowed() 는 admin·internal·logi 를 허용하고 시트 저장은 admin 만 허용합니다.
     팀원·미리보기에는 internal 을 넘겨 밸류애드·역산 매수가까지 열고 저장 버튼은 숨깁니다. */
  window.naiMap.role = function () { return valRole(); };
  window.naiMap.state = window.naiMap.state || { role: valRole(), selectedId: '', index: {} };
  window.naiMap.state.role = valRole();

  window.naiToast = function (msg, isErr) {
    var el = document.getElementById('cmToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'cmToast';
      el.className = 'cm-toast';
      document.body.appendChild(el);
    }
    el.textContent = String(msg || '');
    el.className = 'cm-toast on' + (isErr ? ' err' : '');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.className = 'cm-toast'; }, 3400);
  };

  /* 화면 전환 — 밸류에이션은 물건 상세의 '밸류에이션' 탭입니다. */
  window.naiShowView = function (view) {
    if (view === 'valuation' && window.JKCM_ANALYSIS && window.JKCM_ANALYSIS.showTab) {
      try { window.JKCM_ANALYSIS.showTab('val'); } catch (e) { /* noop */ }
    }
  };

  /* ─────────────── 2. 표시 유틸 ─────────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function nf(v) { return (v === null || v === undefined || !isFinite(v)) ? '—' : Math.round(v).toLocaleString('ko-KR'); }
  function n1(v) { return (v === null || v === undefined || !isFinite(v)) ? '—' : (Math.round(v * 10) / 10).toLocaleString('ko-KR', { maximumFractionDigits: 1 }); }
  function n2(v) { return (v === null || v === undefined || !isFinite(v)) ? '—' : (Math.round(v * 100) / 100).toLocaleString('ko-KR', { maximumFractionDigits: 2 }); }
  /* '3만6,022' · '1,235' · '9만6,050' 같은 한국식 표기를 숫자로 */
  function knum(s) {
    var t = String(s == null ? '' : s).replace(/\s+/g, '').replace(/,/g, '');
    var m = t.match(/^(\d+(?:\.\d+)?)만(\d+(?:\.\d+)?)?$/);
    if (m) return Number(m[1]) * 10000 + (m[2] ? Number(m[2]) : 0);
    m = t.match(/^(\d+(?:\.\d+)?)$/);
    return m ? Number(m[1]) : 0;
  }
  function m2Of(txt) {
    var m = String(txt == null ? '' : txt).match(/([\d,\.]+(?:\s*만\s*[\d,\.]+)?)\s*㎡/);
    return m ? knum(m[1].replace(/\s+/g, '')) : 0;
  }
  function pyOf(txt) {
    var m = String(txt == null ? '' : txt).match(/([\d,\.]+(?:\s*만\s*[\d,\.]+)?)\s*평/);
    return m ? knum(m[1].replace(/\s+/g, '')) : 0;
  }
  function gradeCls(g) {
    var s = String(g || '');
    if (/^확정/.test(s)) return 'g-conf';
    if (/^실측/.test(s)) return 'g-meas';
    if (/^산출/.test(s)) return 'g-calc';
    if (/^추정/.test(s)) return 'g-est';
    return 'g-none';
  }
  function gbadge(g) { return '<span class="g ' + gradeCls(g) + '">' + esc(g || '미입력') + '</span>'; }
  function normNm(s) { return String(s || '').replace(/[\s\(\)\[\]·\.,'\-\/]/g, '').toLowerCase(); }
  /* ─────────────── 3-1. 개별 임대료 (2026-12-22 지시 · 2026-12-23 매칭 버그 수정) ───────────────
     · 권역 평균(GBD 평균 등)과 구분해 **물건별 임대료**를 보여 줍니다.
     · ① BSKit 매칭표(JKCM_BSKIT — 서울 오피스 3D 아틀라스 추출)에서 건물명이 정확히 같은 서울 오피스만 그 임대료.
        BSKit은 서울 오피스 전용 표이므로 물류·호텔·DC·리테일·골프·주거복합에는 붙이지 않습니다.
     · ② 이 화면에서 직접 넣은 임대료(OVER[id].rent·basis·src).
     · ③ 둘 다 없으면 개별 임대료는 '미공개' — 추정으로 채우지 않고, 권역 평균을 참고값으로만 따로 표시합니다.
     · 기준(실질/명목): BSKit 임대료는 호가 기준 명목(렌트프리 미반영)이라 그대로 표기합니다. */
  var BSKIT = window.JKCM_BSKIT || [];
  var BSKIT_DONG = /(역삼동|대치동|삼성동|순화동|신문로2가|여의도동)$/;
  /* 건물명 후보 — 원문 정규화본, 괄호(구 이름·동네 표기 등)를 뗀 본, 끝 동네 표기를 뗀 본만.
     부분 일치(꼬미 매칭)는 하지 않습니다. */
  function bskitNameKeys(s) {
    var raw = String(s || '');
    var out = [];
    [normNm(raw), normNm(raw.replace(/\([^)]*\)/g, ' '))].forEach(function (n) {
      if (!n) return;
      if (out.indexOf(n) < 0) out.push(n);
      var nd = n.replace(BSKIT_DONG, '');
      if (nd && out.indexOf(nd) < 0) out.push(nd);
    });
    return out;
  }
  var BSKIT_KEYS = BSKIT.map(function (b) { return bskitNameKeys(b.name); });
  function bskitOf(p) {
    if (!p) return null;
    /* BSKit은 서울 오피스 전용 — 다른 섹터·주거복합에는 절대 붙이지 않습니다. */
    if (sectorKey(p) !== 'office' || useOf(p) !== 'office') return null;
    var want = bskitNameKeys(p.name);
    if (!want.length) return null;
    for (var i = 0; i < BSKIT.length; i++) {
      var bk = BSKIT_KEYS[i] || [];
      for (var j = 0; j < want.length; j++) {
        if (bk.indexOf(want[j]) >= 0) return BSKIT[i];
      }
    }
    return null;
  }
  function indivRent(p) {
    var bk = bskitOf(p), ov = (p && OVER[p.id]) || {};
    if (ov.rent) return { v: Number(ov.rent), mgmt: (bk && bk.mgmt) || null, src: ov.rentSrc || '직접 입력(이 화면)', basis: ov.rentBasis || '미표기', grade: '직접 입력', asOf: ov.at || '' };
    /* 2026-12-24 — 렌트롤 실적(Effective Rent)이 확인되는 물건은 그 값을 먼저 씁니다(시세 가정보다 우선). */
    var mk0 = (window.JKCM_SCORE && window.JKCM_SCORE.marketOf) ? window.JKCM_SCORE.marketOf(p) : null;
    if (mk0 && mk0.actual) {
      /* 2026-12-25 — 렌트롤이 둘 이상(INNO88 오피스 · 김포 고촌 KMTC 물류)이 되어 출처·기준을 mk 에서 읽습니다.
         INNO88 상세표(rr: faceWon·effGfaWon·전용률)는 그 렌트롤에 있는 물건만 붙입니다. */
      var rrA = mk0.rr || null;
      var offStyle = !!(rrA && rrA.faceWon != null && rrA.effGfaWon != null);
      return { v: (mk0.effRentWon != null ? mk0.effRentWon : mk0.rentWon),
        basis: mk0.rentBasisShort || '실효(Effective) · 임대면적 기준',
        src: mk0.rentSrc || '케펠자산운용 INNO88 렌트롤 260527', grade: mk0.rentGrade || '확정(렌트롤)', asOf: mk0.asOf || '',
        actual: true, rr: offStyle ? rrA : null };
    }
    if (bk && bk.rent) return { v: bk.rent, mgmt: bk.mgmt, noc: bk.noc, deposit: bk.deposit, vac: bk.vacancy, src: bk.source || 'BSKit', basis: '명목(호가)', grade: '확정(BSKit 매칭)', asOf: bk.asOf || '2026-11-30', name: bk.name };
    return null;
  }
  /* 시장분석 탭(marketRows)과 같은 원본에서 최신 값과 기간 라벨(2026 2Q 등)을 함께 읽습니다. */
  function latestRef(ser, keyName) {
    if (!ser) return null;
    var keys = ser.keys || [], labels = ser.labels || [];
    var idx = 0;
    if (keyName) { var j = keys.indexOf(keyName); if (j >= 0) idx = j; }
    var vals = (ser.values || [])[idx] || [];
    for (var v = vals.length - 1; v >= 0; v--) {
      if (vals[v] !== null && vals[v] !== undefined && isFinite(vals[v])) {
        return { v: vals[v], at: labels[v] || '', asOf: ser.asOf || '', src: ser.src || '', grade: ser.grade || '확정(원본)', keyName: keyName || keys[idx] || '' };
      }
    }
    return null;
  }
  /* 물류 물건명·기재에 상온/저온이 한쪽만 적혀 있을 때만 그 온도 기준을 고릅니다. */
  function logisticsTemp(p) {
    var s = [p && p.name, p && p.size, p && p.note, p && p.det, p && p.prep].join(' ');
    var cold = /저온/.test(s), amb = /상온/.test(s);
    if (cold && !amb) return '저온';
    if (amb && !cold) return '상온';
    return '';
  }
  /* 권역 평균 임대료(참고) — 개별 임대료(BSKit·직접 입력)가 없을 때만 씁니다.
     시장분석 탭 marketRows와 같은 series('office'|'logistics','rent') 최신값이라 숫자가 같습니다.
     평균을 이 물건의 임대료처럼 보이게 하지 않기 위해 라벨에 '권역 평균(참고)'을 명시합니다. */
  function rentAvgRef(p) {
    var sec = sectorKey(p);
    if (sec === 'office') {
      var rk = regionKey(p);
      if (rk === '수도권') return null;
      var L = latestRef(series('office', 'rent'), rk) || latestRef(series('office', 'rent'), '서울 전체');
      if (!L) return null;
      var region = latestRef(series('office', 'rent'), rk) ? rk : '서울 전체';
      return {
        kind: 'rent', region: region, raw: L.v * 1000, text: nf(L.v * 1000) + '원/평·월',
        label: region + ' 평균', at: L.at, asOf: L.asOf, src: L.src, grade: L.grade
      };
    }
    if (sec === 'logistics') {
      var hint = logisticsTemp(p);
      var ks = hint ? [hint] : ['상온', '저온'];
      var parts = [], src = '', at = '', asOf = '', grade = '';
      ks.forEach(function (k) {
        var x = latestRef(series('logistics', 'rent'), k);
        if (!x) return;
        parts.push(k + ' ' + n2(x.v) + '만원/평·월');
        if (!src) { src = x.src; at = x.at; asOf = x.asOf; grade = x.grade; }
      });
      if (!parts.length) return null;
      return {
        kind: 'rent', region: hint || '상온·저온', raw: null, text: parts.join(' · '),
        label: (hint ? hint + ' 평균' : '권역 평균(상온·저온)'), at: at, asOf: asOf, src: src, grade: grade
      };
    }
    if (sec === 'hotel') {
      var occ = latestRef(series('hotel', 'occ')), adr = latestRef(series('hotel', 'adr')), rev = latestRef(series('hotel', 'revpar'));
      if (!occ && !adr && !rev) return null;
      var bits = [];
      if (occ) bits.push('OCC ' + n2(occ.v) + '%');
      if (adr) bits.push('ADR ' + nf(adr.v) + '원');
      if (rev) bits.push('RevPAR ' + nf(rev.v) + '원');
      var base = occ || adr || rev;
      return {
        kind: 'hotel', region: '서울 전체', raw: null, text: bits.join(' · '),
        label: '평당 임대료 시계열 없음', at: base.at, asOf: base.asOf, src: base.src, grade: base.grade
      };
    }
    return null;
  }

  /* ─────────────── 3. 물건 → 분석 입력 ─────────────── */
  /* 물건 시트에 없는 값을 이 화면에서 직접 넣을 때만 쓰는 저장본(물건별).
     시트 값을 덮어쓰지 않고, 넣은 값에는 '직접 입력' 등급을 붙입니다. */
  var OVER_KEY = 'jkcm:ana:input';
  var OVER = {};
  function overLoad() { try { OVER = JSON.parse(localStorage.getItem(OVER_KEY) || '{}') || {}; } catch (e) { OVER = {}; } }
  function overSave() { try { localStorage.setItem(OVER_KEY, JSON.stringify(OVER)); } catch (e) { /* noop */ } }
  function overOf(id) { return OVER[id] || (OVER[id] = {}); }
  overLoad();

  function factsOf(a) {
    var o = {};
    ((a && a.facts) || []).forEach(function (f) { o[String(f.l || '')] = String(f.v || ''); });
    return o;
  }
  function sectorKey(p) {
    var s = String((p && p.sec) || '');
    if (/호텔/.test(s)) return 'hotel';
    if (/물류/.test(s)) return 'logistics';
    if (/데이터센터|DC/.test(s)) return 'dc';
    if (/리테일|상가/.test(s)) return 'retail';
    if (/골프/.test(s)) return 'golf';
    return 'office';
  }
  function useOf(p) {
    var k = sectorKey(p);
    if (k === 'dc') return 'dc';
    if (k === 'retail') return 'retail';
    if (k === 'hotel') return 'hotel';
    if (k === 'logistics') return 'logistics';
    if (/주거|공동주택|아파트/.test(String((p && p.name) || '') + ' ' + ((p && p.size) || ''))) return 'mixed';
    return 'office';
  }
  var USE_LABEL = { office: '오피스', hotel: '호텔', logistics: '물류센터', dc: '데이터센터', retail: '리테일', mixed: '주거복합' };
  /* valuation.js 가 쓰는 섹터 이름 */
  function valSector(p) {
    var k = sectorKey(p);
    return k === 'dc' ? 'datacenter' : (k === 'golf' ? 'office' : k);
  }
  function isDevSite(p) {
    var s = String((p && p.form) || '') + ' ' + String((p && p.name) || '') + ' ' + String((p && p.size) || '');
    return /개발\s*부지|개발부지|토지|나대지|신축|공사 중|공사중/.test(s);
  }
  /* 용도지역 문자열 → 개략설계 법정 상한 프리셋 키 */
  var ZONE_MAP = [
    [/중심상업/, 'ctr_com'], [/일반상업/, 'gen_com'], [/근린상업/, 'neu_com'], [/유통상업/, 'dist_com'],
    [/준주거/, 'quasi_res'], [/준공업/, 'jun_ind'], [/제3종/, 'r3'], [/2종|제2종/, 'r2'], [/제1종/, 'r1'], [/자연녹지/, 'nat_green']
  ];
  function zoneKey(txt) {
    var s = String(txt || '');
    for (var i = 0; i < ZONE_MAP.length; i++) if (ZONE_MAP[i][0].test(s)) return ZONE_MAP[i][1];
    return '';
  }
  function zonePreset(k) {
    var zs = (window.NAI_MASS && window.NAI_MASS.zones) || [];
    for (var i = 0; i < zs.length; i++) if (zs[i].k === k) return zs[i];
    return null;
  }

  /* ── 물건별 조사본 (window.JKCM_FAR, assets/dev/cm-far.js · 2026-12-23) ──
     토지이음 용도지역·조례 용적률·지구단위/정비구역·건축물대장(대지면적·용적률)을 물건 id로 보관합니다.
     화면에서 직접 입력(OVER)한 값이 있으면 그 값이 조사본보다 우선합니다. */
  function farOf(p) {
    var F = (window.JKCM_FAR && window.JKCM_FAR.items) || {};
    return (p && F[p.id]) || null;
  }
  function farUnresolvedOf(p) {
    var U = (window.JKCM_FAR && window.JKCM_FAR.unresolved) || {};
    return (p && U[p.id]) || null;
  }

  /* 대지면적 — 물건 시트에 있는 값만 씁니다.
     ① 준오님이 직접 확인해 준 면적(areaSrc)이 있으면 그 값이 최신 정본
     ② 없으면 facts 의 '대지면적'
     ③ 둘 다 없으면 미입력 (연면적·전용면적을 대지로 쓰지 않습니다) */
  function siteOf(p, a) {
    var f = factsOf(a);
    var out = { py: 0, m2: 0, src: '', grade: '미입력', note: '' };
    var ov = (p && OVER[p.id]) || {};
    if (ov.sitePy > 0) {
      out.py = Math.round(ov.sitePy * 100) / 100; out.m2 = ov.sitePy * PY;
      out.src = '직접 입력(이 화면)' + (ov.at ? ' · ' + ov.at : ''); out.grade = '직접 입력';
      return out;
    }
    var sheetM2 = m2Of(f['대지면적']);
    if (!sheetM2) {
      var sm = String((p && p.size) || '').match(/대지\s*([\d,\.]+(?:\s*만\s*[\d,\.]+)?)\s*(평|㎡)/);
      if (sm) { var v = knum(sm[1].replace(/\s+/g, '')); sheetM2 = (sm[2] === '㎡') ? v : v * PY; }
    }
    var userPy = (p && p.areaSrc && p.area && isDevSite(p)) ? Number(p.area) : 0;
    if (userPy > 0) {
      out.py = Math.round(userPy * 100) / 100; out.m2 = userPy * PY;
      out.src = String(p.areaSrc); out.grade = '확정';
      if (sheetM2 > 0 && Math.abs(sheetM2 / PY - userPy) > 30) {
        out.note = '시트 facts 대지면적 ' + nf(sheetM2) + '㎡(' + n1(sheetM2 / PY) + '평)과 차이 — 어느 쪽이 사업지인지 확인 필요';
      }
      return out;
    }
    if (sheetM2 > 0) {
      out.m2 = Math.round(sheetM2 * 100) / 100; out.py = out.m2 / PY;
      out.src = '시트 facts 대지면적'; out.grade = '확정';
      var fGfa = m2Of(f['연면적']), propGfa = m2Of(p && p.size);
      if (fGfa > 0 && propGfa > fGfa * 1.5) {
        out.note = 'facts 연면적 ' + nf(fGfa) + '㎡는 물건 표기 연면적(' + nf(propGfa) + '㎡)의 일부 블록 기준입니다 — 블록 전체 대지면적은 시트에 없습니다';
      }
      return out;
    }
    var fdS = farOf(p);
    if (fdS && fdS.bld && fdS.bld.siteM2 > 0) {
      out.m2 = Math.round(Number(fdS.bld.siteM2) * 100) / 100; out.py = out.m2 / PY;
      out.src = '건축물대장 대지면적(공개자료 2026-10) · 토지이음 2026-12-23'; out.grade = '확정';
      return out;
    }
    return out;
  }

  /* 법정 상한 — 용도지역이 있으면 법령 프리셋, 없으면 시트에 적힌 법정 상한,
     그것도 없으면 시트 연면적÷대지면적으로 '현황 용적률'을 산출해 씁니다(법정 상한 아님). */
  function limitOf(p, a, site) {
    var f = factsOf(a);
    var ov = (p && OVER[p.id]) || {};
    if (ov.zone) {
      if (ov.zone === 'custom') {
        return { far: Number(ov.far) || 0, bcr: Number(ov.bcr) || 0, zone: 'custom', zoneName: '직접 입력', src: '직접 입력(이 화면)', grade: '직접 입력', asOf: '' };
      }
      var zp = zonePreset(ov.zone);
      if (zp) return { far: zp.far, bcr: zp.bcr, zone: zp.k, zoneName: zp.n, src: '직접 선택(이 화면) · 법정 상한 ' + zp.far + '%/' + zp.bcr + '%', grade: '직접 입력', asOf: '' };
    }
    var fdL = farOf(p);
    if (fdL && fdL.zone) {
      var fzk = zoneKey(fdL.zone);
      if (fzk) {
        var fz = zonePreset(fzk);
        if (fz) return { far: fz.far, bcr: fz.bcr, zone: fzk, zoneName: fdL.zone + ' (토지이음 2026-12-23)', src: '국토계획법 시행령 §85 법정 상한 — ' + fdL.zone + (fdL.core ? ' · 서울도심' : ''), grade: '확정', asOf: '2026' };
      }
      if (fdL.ordFar > 0) return { far: Number(fdL.ordFar), bcr: Number(fdL.bcr) || 0, zone: 'custom', zoneName: fdL.zone + ' (토지이음 2026-12-23)', src: '조례 용적률 — ' + (fdL.law || ''), grade: '확정', asOf: '2026' };
    }
    var zt = [f['용도지역'], p && p.form, p && p.name, p && p.size].filter(Boolean).join(' ');
    var zk = zoneKey(f['용도지역'] || zt);
    if (zk) {
      var z = zonePreset(zk);
      if (z) return {
        far: z.far, bcr: z.bcr, zone: zk, zoneName: z.n,
        src: '국토계획법 시행령 §84·§85 법정 상한(조례·지구단위계획으로 더 낮을 수 있음)', grade: '확정', asOf: '2026'
      };
    }
    var farl = [], ft = String(f['용적률'] || '');
    ft.replace(/법정\s*([\d\.]+)\s*%/g, function (m, v) { farl.push(Number(v)); return m; });
    var bcrl = [], bt = ft + ' ' + String(f['건폐율'] || '');
    bt.replace(/법정\s*([\d\.]+)\s*%/g, function (m, v) { bcrl.push(Number(v)); return m; });
    if (farl.length) return {
      far: farl[0], bcr: (bcrl.length > 1 ? bcrl[1] : (bcrl.length ? bcrl[0] : 0)),
      zone: 'sheet', zoneName: '시트 법정 상한(용도지역 미기재)',
      src: '시트 facts 용적률·건폐율(법정 상한)', grade: '확정', asOf: ''
    };
    var curFar = 0, curBcr = 0;
    ft.replace(/([\d\.]+)\s*%/g, function (m, v) { if (!curFar) curFar = Number(v); return m; });
    if (!curFar && site && site.m2 > 0) {
      var gfa = m2Of(f['연면적']) || m2Of(p && p.size);
      if (gfa > 0) curFar = Math.round(gfa / site.m2 * 1000) / 10;
    }
    if (curFar > 0) return {
      far: curFar, bcr: curBcr, zone: 'custom', zoneName: '현황 용적률(법정 상한 미확인)',
      src: '산출 — 시트 연면적 ÷ 대지면적', grade: '산출', asOf: ''
    };
    return { far: 0, bcr: 0, zone: '', zoneName: '', src: '물건 시트에 용도지역·용적률 없음', grade: '미입력', asOf: '' };
  }

  /* 개략설계·사업수지에 넘길 입력. 값이 없으면 넣지 않습니다(임의 기본값 금지). */
  function seedOf(p, a) {
    var site = siteOf(p, a);
    var lim = limitOf(p, a, site);
    var use = useOf(p);
    var u = (window.NAI_MASS && window.NAI_MASS.uses && window.NAI_MASS.uses[use]) || { eff: 65, fh: 4, tr: 0.62 };
    /* 매스는 '법정 상한'이 아니라 이 땅에서 실제로 받을 수 있는 허용 용적률(조례·지구단위→화면 직접 입력)로
       시작합니다. 조사본이 없으면 종전처럼 법정 상한을 씁니다. */
    var ovS = (p && OVER[p.id]) || {}, fdS2 = farOf(p);
    var af = Number(ovS.farAllowed) > 0 ? Number(ovS.farAllowed)
      : ((!ovS.zone && fdS2 && fdS2.officeFar > 0) ? Number(fdS2.officeFar) : 0);
    var ab = (!ovS.zone && fdS2 && fdS2.bcr > 0) ? Number(fdS2.bcr) : 0;
    var inp = {
      use: use, unit: 'py',
      siteM2: site.m2 > 0 ? site.m2 : 0,
      zone: lim.zone || 'custom',
      far: af > 0 ? af : (lim.far || 0), bcr: ab > 0 ? ab : (lim.bcr || 0),
      basement: 0,                 /* 지하층수는 물건 시트에 없습니다 — 미입력(0) */
      donation: 0,
      eff: u.eff, fh: u.fh, tr: u.tr,
      hotelGrade: hotelGradeOf(p, a),
      _usePrev: use, _zonePrev: lim.zone || 'custom'
    };
    return { use: use, useLabel: USE_LABEL[use] || use, site: site, limit: lim, basement: 0, inp: inp };
  }
  function hotelGradeOf(p, a) {
    var f = factsOf(a);
    var m = String(f['성급'] || (p && p.size) || '').match(/([345])\s*성/);
    return m ? m[1] : '4';
  }
  function calcOf(p, a) {
    var seed = seedOf(p, a);
    if (!window.NAI_MASS) return null;
    /* 대지면적·용적률·건폐율이 모두 있어야 매스가 섭니다 (없는 값을 기본값으로 채우지 않음) */
    if (!(seed.inp.siteM2 > 0) || !(seed.inp.far > 0) || !(seed.inp.bcr > 0)) {
      var miss = [];
      if (!(seed.inp.siteM2 > 0)) miss.push('대지면적');
      if (!(seed.inp.far > 0)) miss.push('용적률');
      if (!(seed.inp.bcr > 0)) miss.push('건폐율');
      return { seed: seed, d: null, missing: miss };
    }
    try { return { seed: seed, d: window.NAI_MASS.calc(seed.inp), missing: [] }; } catch (e) { return { seed: seed, d: null, missing: ['계산 오류'] }; }
  }

  /* 모듈이 읽는 물건 모양 — 이 화면의 물건 값을 그대로 옮깁니다. */
  function assetFor(p, a) {
    var f = factsOf(a);
    var site = siteOf(p, a);
    var scale = [];
    if (site.m2 > 0) scale.push('대지면적 ' + nf(site.m2) + '㎡(' + n1(site.py) + '평)');
    if (p && p.size) scale.push(String(p.size));
    else if (f['연면적']) scale.push('연면적 ' + f['연면적']);
    var priceTxt = (p && p.value) ? (nf(p.value) + '억원') : '미공개';
    return {
      id: (p && p.id) || '',
      name: (p && p.name) || '',
      sector: valSector(p),
      sub_type: [f['용도지역'], p && p.form].filter(Boolean).join(' '),
      scale_info: scale.join(' / '),
      price_info: priceTxt,
      notes: [p && p.note, f['대지면적'], f['연면적']].filter(Boolean).join(' '),
      facts: ((a && a.facts) || []).map(function (x) { return { label: x.l, value: x.v }; })
    };
  }

  /* ─────────────── 4. 시장값 — 이 화면 시장분석 원본에서만 ─────────────── */
  function dash() { return window.JKCM_MKT_DASH || window.OAAB_MKT_DASH || { sectors: {} }; }
  /* 2027-01-01 — 화면 시장 지표와 수익성·역산 계산(cm-score.js mkRegionOf)이 같은 권역을 쓰게 통일.
     등록 권역·주소·존 라벨에서 정하고, 서울인데 어디에도 안 걸리면 Others(기타), 서울 외는 수도권. */
  function regionKey(p) {
    var pr = String((p && p.region) || '');
    var s = pr + ' ' + String((p && p.where) || '') + ' ' + String((p && p.zone) || '');
    if (/수도권/.test(pr)) return '수도권';
    if (/강남|서초|GBD/.test(s)) return 'GBD';
    if (/여의도|영등포|YBD/.test(s)) return 'YBD';
    if (/중구|종로|CBD/.test(s)) return 'CBD';
    if (/판교|분당|성남|BBD/.test(s)) return 'BBD';
    return 'Others';
  }
  function series(sec, key) {
    var s = ((dash().sectors || {})[sec] || {});
    var arr = s.series || [];
    for (var i = 0; i < arr.length; i++) if (arr[i].key === key) return arr[i];
    return null;
  }
  function latest(ser, keyName) {
    if (!ser) return null;
    var names = ser.keys || ser.labels || [];
    var idx = 0;
    if (keyName) { var j = names.indexOf(keyName); if (j >= 0) idx = j; }
    var vals = (ser.values || [])[idx] || [];
    for (var v = vals.length - 1; v >= 0; v--) {
      if (vals[v] !== null && vals[v] !== undefined && isFinite(vals[v])) {
        return { v: vals[v], at: names[v] || '', asOf: ser.asOf || '', unit: ser.unit || '', src: ser.src || '', grade: ser.grade || '확정(원본)', keyName: keyName || names[idx] || '' };
      }
    }
    return null;
  }
  /* 물건 섹터·권역에 해당하는 최신 시장 지표 (없으면 빈 배열) */
  function marketRows(p) {
    var sec = sectorKey(p), rows = [];
    if (sec === 'office') {
      var rk = regionKey(p);
      /* 서울 권역 외(수도권) — 서울 권역 평균 기준이 없어 시장 지표를 표시하지 않습니다(수익성·역산 산정 제외). */
      if (rk === '수도권') return rows;
      [['vac', '공실률', rk], ['rent', '평당 임대료', rk], ['cap', 'Cap rate', rk]].forEach(function (x) {
        var L = latest(series('office', x[0]), x[2]);
        var regLab = x[2];
        if (x[0] === 'cap' && window.JKCM_SCORE && window.JKCM_SCORE.officeCap) {
          /* BBD Cap 은 시계열 값(2024 1Q 3.5%)이 멈춰 있어 카드·계산 모두 젠스타 서울 4.2% 대용치를 씁니다. */
          var ci = window.JKCM_SCORE.officeCap(rk);
          if (ci && ci.cap != null) {
            L = { v: ci.cap, at: ci.at || (L && L.at) || '', asOf: ci.asOf || (L && L.asOf) || '', src: ci.src, grade: '확정(원본)' };
            if (rk === 'BBD') regLab = 'BBD 대용치';
          }
        }
        if (L) rows.push({ k: x[1], v: x[0] === 'rent' ? nf(L.v * 1000) + '원/평·월' : n2(L.v) + '%', raw: L.v, at: L.at, asOf: L.asOf, src: L.src, grade: L.grade, region: regLab });
      });
    } else if (sec === 'logistics') {
      [['vac', '공실률', '상온'], ['rent', '평당 임대료', '상온'], ['cap', 'Cap rate', '수도권']].forEach(function (x) {
        var L = latest(series('logistics', x[0]), x[2]);
        if (L) rows.push({ k: x[1], v: x[0] === 'rent' ? n2(L.v) + '만원/평·월' : n2(L.v) + '%', raw: L.v, at: L.at, asOf: L.asOf, src: L.src, grade: L.grade, region: x[2] });
      });
    } else if (sec === 'hotel') {
      [['occ', '객실이용률(OCC)'], ['adr', '평균객실료(ADR)']].forEach(function (x) {
        var L = latest(series('hotel', x[0]));
        if (L) rows.push({ k: x[1], v: x[0] === 'adr' ? nf(L.v) + '원' : n2(L.v) + '%', raw: L.v, at: L.at, asOf: L.asOf, src: L.src, grade: L.grade, region: '' });
      });
    }
    return rows;
  }
  /* ─────────────── 4-1. 최근 거래사례 — 물건별 권역 정렬 (2026-12-24 지시) ───────────────
     지금까지는 섹터 전체 거래사례를 날짜 최신순으로만 잘라, CBD 물건에도 YBD·GBD 사례가
     섞여 나왔습니다. 물건별로 같은 권역 사례가 먼저 오도록 정렬합니다.
       · office: 물건 주소(구·동·도로)로 세부권역(zone)을 판정하고, 거래사례의
         region(CBD/YBD/GBD/BBD/Others)·sub(광화문·을지로·동여의도·역삼 등)를 같은
         권역표로 묶어 비교합니다. 물건 데이터(props)에는 sub 필드가 없어 세부권역은
         주소 기준 분류이며, 건물명이 거래사례와 같은 경우는 원본의 region·sub를 그대로
         씁니다(동일 건물).
         순서: ① 동일 건물 → ② 같은 세부권역 → ③ 같은 권역 → ④ 인접·기타.
         같은 세부권역 사례가 6건이 안 되면 다음 단계로 채우고 행에 단계를 표시합니다.
       · 물류·호텔·DC·골프·리테일: 거래사례 sub(주소)와 물건 주소에서 시군구·시도를 뽑아
         ① 같은 시군구 → ② 같은 시도 → ③ 수도권 인접 → ④ 그 외.
     수치는 원본(market_dash_2026q3.js)에 있는 값만 씁니다 — 없는 칸은 '—'이며 추정하지 않습니다. */
  var OFF_SUB_ZONE = {
    'CBD|광화문': 'cbd-west', 'CBD|종로': 'cbd-west', 'CBD|종각': 'cbd-west', 'CBD|종묘': 'cbd-west',
    'CBD|안국': 'cbd-west', 'CBD|서대문': 'cbd-west', 'CBD|동대문': 'cbd-west',
    'CBD|을지로': 'cbd-mid', 'CBD|시청': 'cbd-mid', 'CBD|명동': 'cbd-mid', 'CBD|회현': 'cbd-mid',
    'CBD|서울역': 'cbd-south', 'CBD|용산': 'cbd-south',
    'YBD|동여의도': 'ybd-island', 'YBD|서여의도': 'ybd-island', 'YBD|샛강': 'ybd-island', 'YBD|': 'ybd-island',
    'YBD|영등포': 'ybd-ydp', 'YBD|문래': 'ybd-ydp', 'YBD|당산': 'ybd-ydp',
    'GBD|역삼': 'gbd-teh', 'GBD|삼성': 'gbd-teh', 'GBD|선릉': 'gbd-teh',
    'GBD|강남': 'gbd-gangnam', 'GBD|신논현': 'gbd-gangnam', 'GBD|': 'gbd-gangnam',
    'GBD|신사': 'gbd-dosan', 'GBD|논현': 'gbd-dosan', 'GBD|청담': 'gbd-dosan', 'GBD|학동': 'gbd-dosan', 'GBD|언주': 'gbd-dosan',
    'GBD|양재': 'gbd-seocho', 'GBD|서초': 'gbd-seocho', 'GBD|수서': 'gbd-seocho',
    'BBD|판교': 'bbd-pangyo', 'BBD|분당': 'bbd-bundang',
    'Others|성수': 'oth-seongsu', 'Others|마포·공덕': 'oth-mapo', 'Others|상암': 'oth-sangam',
    'Others|잠실·송파': 'oth-jamsil', 'Others|잠실역': 'oth-jamsil', 'Others|문정': 'oth-jamsil',
    'Others|용산': 'oth-yongsan', 'Others|양천': 'oth-mokdong', 'Others|': 'oth-mokdong',
    'Others|신도림': 'oth-guro', 'Others|구로': 'oth-guro', 'Others|광명': 'oth-gwangmyeong',
    'Others|마곡': 'oth-other', 'Others|등촌': 'oth-other', 'Others|은평': 'oth-other',
    'Others|신설동': 'oth-other', 'Others|분당': 'oth-other', 'Others|서초': 'oth-seocho'
  };
  var OFF_ZONE_LABEL = {
    'cbd-west': 'CBD 서부(광화문·종로)', 'cbd-mid': 'CBD 중부(을지로·시청·명동)', 'cbd-south': 'CBD 남부(서울역·용산)',
    'ybd-island': 'YBD 여의도', 'ybd-ydp': 'YBD 영등포·문래·당산',
    'gbd-teh': 'GBD 테헤란로(역삼·삼성·선릉)', 'gbd-gangnam': 'GBD 강남역·신논현',
    'gbd-dosan': 'GBD 도산대로(신사·논현·청담)', 'gbd-seocho': 'GBD 서초·양재·수서',
    'bbd-pangyo': 'BBD 판교', 'bbd-bundang': 'BBD 분당',
    'oth-seongsu': 'Others 성수·성동', 'oth-mapo': 'Others 마포·공덕', 'oth-sangam': 'Others 상암',
    'oth-jamsil': 'Others 잠실·송파·강동', 'oth-yongsan': 'Others 용산', 'oth-mokdong': 'Others 목동·양천',
    'oth-guro': 'Others 구로·신도림', 'oth-gwangmyeong': 'Others 광명', 'oth-seocho': 'Others 서초', 'oth-other': 'Others 기타 서울'
  };
  function normKey(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^0-9a-z가-힣]/g, ''); }
  function officeZoneOfComp(c) {
    var k = String((c && c.region) || '') + '|' + String((c && c.sub) || '');
    if (OFF_SUB_ZONE[k]) return OFF_SUB_ZONE[k];
    if (c && c.region === 'CBD') return 'cbd-mid';
    if (c && c.region === 'YBD') return 'ybd-island';
    if (c && c.region === 'GBD') return 'gbd-gangnam';
    if (c && c.region === 'BBD') return 'bbd-bundang';
    return 'oth-other';
  }
  function officeCompsList() { return (((dash().sectors || {}).office || {}).comps || []); }
  /* 물건의 세부권역 — ① 건물명이 같은 거래사례가 있으면 그 region·sub, ② 없으면 주소 규칙 */
  function officePlaceOf(p) {
    var w = String((p && p.where) || ''), nm = normKey(p && p.name), cs = officeCompsList();
    for (var i = 0; i < cs.length; i++) {
      var cn = normKey(cs[i].name);
      if (cn.length >= 4 && nm && (nm.indexOf(cn) >= 0 || cn.indexOf(nm) >= 0)) {
        return { region: cs[i].region || '', zone: officeZoneOfComp(cs[i]), sub: cs[i].sub || '', how: '건물명 일치' };
      }
    }
    if (/성남|분당|판교/.test(w)) return { region: 'BBD', zone: /백현동|삼평동|판교로|수정구|창업로/.test(w) ? 'bbd-pangyo' : 'bbd-bundang', sub: '', how: '주소' };
    if (/광명/.test(w)) return { region: 'Others', zone: 'oth-gwangmyeong', sub: '광명', how: '주소' };
    if (/강남구|서초구/.test(w)) {
      if (/강남역|역삼동\s*8[23]\d/.test(w) && !/테헤란로\s*\d/.test(w)) return { region: 'GBD', zone: 'gbd-gangnam', sub: '강남', how: '주소' };
      if (/테헤란로/.test(w)) return { region: 'GBD', zone: 'gbd-teh', sub: '', how: '주소' };
      if (/양재|매헌로|남부순환로|반포|수서|광평로|서초구/.test(w)) {
        if (/서초대로|강남대로|서초동/.test(w)) return { region: 'GBD', zone: 'gbd-gangnam', sub: '강남', how: '주소' };
        return { region: 'GBD', zone: 'gbd-seocho', sub: '', how: '주소' };
      }
      if (/논현동|신사동|압구정|청담동|학동|도산대로|언주로/.test(w)) return { region: 'GBD', zone: 'gbd-dosan', sub: '', how: '주소' };
      if (/대치동|도곡동|삼성동|삼성로|영동대로/.test(w)) return { region: 'GBD', zone: 'gbd-teh', sub: '', how: '주소' };
      if (/역삼동/.test(w)) return { region: 'GBD', zone: 'gbd-teh', sub: '역삼', how: '주소' };
      return { region: 'GBD', zone: 'gbd-teh', sub: '', how: '주소' };
    }
    if (/여의도동/.test(w)) return { region: 'YBD', zone: 'ybd-island', sub: '', how: '주소' };
    if (/영등포구/.test(w)) return { region: 'YBD', zone: 'ybd-ydp', sub: '', how: '주소' };
    if (/용산구/.test(w)) {
      if (/동자동|한강대로\s*366/.test(w)) return { region: 'CBD', zone: 'cbd-south', sub: '서울역', how: '주소' };
      return { region: 'Others', zone: 'oth-yongsan', sub: '용산', how: '주소' };
    }
    if (/종로구|서대문구/.test(w)) {
      if (/새문안로|사직로|삼봉로|적선동|신문로|당주동|무교로|종로1길|서대문구|통일로|충정로/.test(w)) return { region: 'CBD', zone: 'cbd-west', sub: '광화문', how: '주소' };
      if (/청진동|공평동|종로1가|종로2가|효제동/.test(w)) return { region: 'CBD', zone: 'cbd-west', sub: '종각', how: '주소' };
      if (/인의동|종로3가|종로4가|종로5가|창경궁로|연지동|종로5길|종로11길|율곡로\s*194/.test(w)) return { region: 'CBD', zone: 'cbd-west', sub: '종로', how: '주소' };
      if (/운니동|안국동|계동|원서동|율곡로\s*88/.test(w)) return { region: 'CBD', zone: 'cbd-west', sub: '안국', how: '주소' };
      if (/종로\s*400|신설동/.test(w)) return { region: 'CBD', zone: 'cbd-west', sub: '동대문', how: '주소' };
      return { region: 'CBD', zone: 'cbd-west', sub: '', how: '주소' };
    }
    if (/중구/.test(w)) {
      if (/한강대로|후암로|남대문로5가|소월로2길|퇴계로\s*(18|24)\b|동자동|세종대로\s*(1[0-9]|2[0-9])\b|청파로|중림동/.test(w)) return { region: 'CBD', zone: 'cbd-south', sub: '서울역', how: '주소' };
      if (/회현동/.test(w)) return { region: 'CBD', zone: 'cbd-mid', sub: '회현', how: '주소' };
      if (/서소문로|세종대로7길|세종대로9길|세종대로\s*73|순화동|태평로|칠패로|남대문로\s*55|소월로\s*3|정동|서소문동/.test(w)) return { region: 'CBD', zone: 'cbd-mid', sub: '시청', how: '주소' };
      if (/을지로|수표로|다동|삼일대로|마른내로|청계천로|초동|입정동|충무로9길/.test(w)) return { region: 'CBD', zone: 'cbd-mid', sub: '을지로', how: '주소' };
      if (/소공로|충무로|퇴계로|명동/.test(w)) return { region: 'CBD', zone: 'cbd-mid', sub: '명동', how: '주소' };
      return { region: 'CBD', zone: 'cbd-mid', sub: '', how: '주소' };
    }
    if (/성동구/.test(w)) return { region: 'Others', zone: 'oth-seongsu', sub: '성수', how: '주소' };
    if (/마포구/.test(w)) return { region: 'Others', zone: /상암동/.test(w) ? 'oth-sangam' : 'oth-mapo', sub: /상암동/.test(w) ? '상암' : '마포·공덕', how: '주소' };
    if (/송파구|강동구/.test(w)) return { region: 'Others', zone: 'oth-jamsil', sub: '잠실·송파', how: '주소' };
    if (/양천구/.test(w)) return { region: 'Others', zone: 'oth-mokdong', sub: '양천', how: '주소' };
    if (/구로구|금천구/.test(w)) return { region: 'Others', zone: 'oth-guro', sub: '구로', how: '주소' };
    if (/은평구|강서구/.test(w)) return { region: 'Others', zone: 'oth-other', sub: '은평', how: '주소' };
    var pr = String((p && p.region) || '');
    if (/^CBD|^GBD|^YBD|^BBD$/.test(pr)) return { region: pr, zone: pr === 'CBD' ? 'cbd-mid' : (pr === 'GBD' ? 'gbd-gangnam' : (pr === 'YBD' ? 'ybd-island' : 'bbd-bundang')), sub: '', how: '등록 권역' };
    return { region: 'Others', zone: 'oth-other', sub: '', how: '주소' };
  }
  /* 비(非)오피스 — 주소에서 시도·시군구 뽑기 */
  function normAddr(s) {
    return String(s == null ? '' : s)
      .replace(/서울특별시|서울시/g, '서울').replace(/부산광역시/g, '부산').replace(/인천광역시/g, '인천').replace(/대구광역시/g, '대구')
      .replace(/대전광역시/g, '대전').replace(/광주광역시/g, '광주').replace(/울산광역시/g, '울산').replace(/세종특별자치시/g, '세종')
      .replace(/경기도/g, '경기').replace(/강원특별자치도|강원도/g, '강원').replace(/충청북도/g, '충북').replace(/충청남도/g, '충남')
      .replace(/경상북도/g, '경북').replace(/경상남도/g, '경남').replace(/전라북도|전북특별자치도/g, '전북').replace(/전라남도/g, '전남')
      .replace(/제주특별자치도|제주도/g, '제주').replace(/\s+/g, ' ').trim();
  }
  var SIDO_RE = /^(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|경북|경남|전북|전남|제주|일본)$/;
  function sidoOfAddr(a) { var t = normAddr(a).split(' ')[0] || ''; return SIDO_RE.test(t) ? t : ''; }
  function cityStem(tok) { var t = String(tok || '').replace(/[()]/g, ' ').trim(); return t.length > 2 ? t.replace(/(시|군|구)$/, '') : t.replace(/[()]/g, ''); }
  function cityOfAddr(a) {
    var s = normAddr(a), m = s.match(/([가-힣]{1,4}(?:시|군|구))/);
    if (m) return cityStem(m[1]);
    var parts = s.split(' ');
    if (parts.length > 1 && SIDO_RE.test(parts[0])) {
      var tok = parts[1].split(/[·,\/]/)[0];
      if (/^[가-힣]{2,4}$/.test(tok) && !/(읍|면|동|리)$/.test(tok)) return cityStem(tok);
    }
    return '';
  }
  function isCapitalSido(s) { return /^(서울|경기|인천|수도권)$/.test(String(s || '')); }
  function propSidoOf(p) {
    var s = sidoOfAddr(p && p.where);
    if (s) return s;
    var r = String((p && p.region) || '');
    if (/수도권/.test(r)) return '수도권';
    if (/^서울/.test(r)) return '서울';
    if (/^부산/.test(r)) return '부산';
    if (/^지방|^강원|^충북|^충남|^경북|^경남|^전북|^전남/.test(r)) return r;
    return '';
  }
  function placeOther(p) {
    var sido = propSidoOf(p), city = cityOfAddr(p && p.where);
    return { sido: sido, city: city, label: [sido || String((p && p.region) || ''), city].filter(Boolean).join(' ') || '미확인' };
  }
  var TIER_LABEL = {
    office: ['동일 건물', '같은 세부권역', '같은 권역', '인접·기타'],
    other: ['같은 시군구', '같은 시도', '수도권 인접', '그 외']
  };
  /* 정렬된 거래사례 목록 — [{ c: 원본 사례, tier: 0~3, tierLabel }] */
  function compsRanked(p, n) {
    var sec = sectorKey(p), s = ((dash().sectors || {})[sec] || {}), all = s.comps || [];
    var isOff = sec === 'office';
    var place = isOff ? officePlaceOf(p) : placeOther(p);
    var rows = all.map(function (c, i) {
      var tier;
      if (isOff) {
        var cn = normKey(c.name), pn = normKey(p && p.name);
        if (cn.length >= 4 && pn && (pn.indexOf(cn) >= 0 || cn.indexOf(pn) >= 0)) tier = 0;
        else if (officeZoneOfComp(c) === place.zone) tier = 1;
        else if (String(c.region || '') === String(place.region || '')) tier = 2;
        else tier = 3;
      } else {
        var csido = sidoOfAddr(c.sub || c.addr || ''), ccity = cityOfAddr(c.sub || c.addr || '');
        if (ccity && place.city && ccity === place.city) tier = 0;
        else if (csido && place.sido && csido === place.sido) tier = 1;
        else if (isCapitalSido(csido) && isCapitalSido(place.sido)) tier = 2;
        else tier = 3;
      }
      return { c: c, tier: tier, _i: i };
    });
    rows.sort(function (a, b) {
      if (a.tier !== b.tier) return a.tier - b.tier;
      var d = String(b.c.date || '').localeCompare(String(a.c.date || ''));
      return d !== 0 ? d : (a._i - b._i);
    });
    var cnt = [0, 0, 0, 0];
    rows.forEach(function (r) { cnt[r.tier]++; });
    var pick = rows.slice(0, n || 6);
    pick.forEach(function (r) {
      r.tierLabel = isOff ? TIER_LABEL.office[r.tier] : (r.tier === 2 && !isCapitalSido(place.sido) ? '인접 지역' : TIER_LABEL.other[r.tier]);
    });
    var diffNote = '';
    if (isOff) {
      var reg = String((p && p.region) || '');
      if (/^(CBD|GBD|YBD|BBD)$/.test(reg) && place.region !== reg) diffNote = '등록 권역 ' + reg + '와 주소 기준이 달라 주소 기준으로 분류했습니다';
    }
    return {
      rows: pick, all: rows, counts: cnt, place: place,
      zoneLabel: isOff ? (OFF_ZONE_LABEL[place.zone] || place.zone) : place.label,
      how: isOff ? (place.how || '주소') : '주소',
      diffNote: diffNote
    };
  }
  function compsOf(p, n) {
    return compsRanked(p, n).rows.map(function (r) { return r.c; });
  }
  function compCapHTML(c) {
    var a = (c && c.cap !== null && c.cap !== undefined && c.cap !== '' && isFinite(Number(c.cap))) ? Number(c.cap) : null;
    var b = (c && c.capStab !== null && c.capStab !== undefined && c.capStab !== '' && isFinite(Number(c.capStab))) ? Number(c.capStab) : null;
    if (a === null && b === null) return '—';
    var out = (a === null ? '—' : n2(a) + '%');
    if (b !== null) out += '<div class="mut">안정화 ' + n2(b) + '%</div>';
    return out;
  }
  function compRateHTML(c) {
    var v = c && c.loanRate;
    if (v === null || v === undefined || v === '' || !isFinite(Number(v))) return '—';
    var out = n2(Number(v)) + '%';
    var note = String((c && c.note) || '');
    var j = note.indexOf('금리');
    if (j >= 0) {
      var snip = note.slice(j, j + 40).split(/\//)[0].split(/\s{2,}/)[0].trim();
      if (snip) out += '<div class="mut" title="' + esc(note) + '">' + esc(snip) + '</div>';
    } else if (note) out += '<span title="' + esc(note) + '"></span>';
    return out;
  }
  function compNochHTML(c) {
    var noc = c && c.noc, opex = c && c.opex;
    if ((noc === null || noc === undefined || noc === '') && (opex === null || opex === undefined || opex === '')) return '—';
    var out = esc(noc ? noc : '—');
    if (opex) out += '<div class="mut">OPEX ' + esc(opex) + '</div>';
    return out;
  }
  function mktSrc(p) {
    var r = marketRows(p)[0];
    return r ? (r.src || '') : '';
  }

  /* ─────────────── 5. 탭 본문 ─────────────── */
  var TABS = [['market', '시장분석'], ['tenant', '임차인 분석'], ['rights', '권리 분석'], ['mass', '개략설계'], ['val', '밸류에이션']];

  function rentRefHTML(ra) {
    if (!ra) return '<p class="ananote"><b>권역 평균 임대료 없음</b> — 이 섹터는 임대료 시계열 원본이 없습니다(추정으로 채우지 않음).</p>';
    var shortSrc = String(ra.src || '').split('·')[0].trim();
    var when = ra.at || ra.asOf || '';
    if (ra.kind === 'hotel') {
      return '<p class="ananote"><b>권역 평균 임대료 없음</b> — 호텔은 평당 임대료 시계열이 없습니다. 참고(서울 · ' + esc(when) + '): ' + esc(ra.text) +
        ' <span class="mut">(' + esc([ra.grade, shortSrc].filter(Boolean).join(' · ')) + ')</span></p>';
    }
    var meta = ['참고', when, ra.grade, shortSrc].filter(Boolean).join(' · ');
    return '<p class="ananote">개별 미확인 · <b>' + esc(ra.label) + '</b> ' + esc(ra.text) + ' <span class="mut">(' + esc(meta) + ')</span></p>';
  }

  function indivRentHTML(p) {
    var ir = indivRent(p), ov = (p && OVER[p.id]) || {}, ra = rentAvgRef(p);
    var h = '<div class="anacard" id="anaIndivRent-' + esc(p.id) + '"><h4>개별 임대료 <span>물건별 값 — 권역 평균과 구분</span></h4>';
    if (ir) {
      h += '<table class="anat"><thead><tr><th>항목</th><th class="num">값</th><th>기준</th><th>출처</th><th>등급</th></tr></thead><tbody>' +
        '<tr><th>평당 임대료</th><td class="num">' + nf(ir.v) + '원/평·월</td><td>' + esc(ir.basis) + '</td><td class="srcq">' + esc(ir.src + (ir.asOf ? ' · ' + ir.asOf : '')) + '</td><td>' + gbadge(ir.grade) + '</td></tr>' +
        (ir.mgmt ? '<tr><th>관리비</th><td class="num">' + nf(ir.mgmt) + '원/평·월</td><td>명목(호가)</td><td class="srcq">' + esc(ir.src) + '</td><td>' + gbadge(ir.grade) + '</td></tr>' : '') +
        (ir.noc ? '<tr><th>NOC</th><td class="num">' + nf(ir.noc) + '원/평</td><td>기준층 보증금 기준</td><td class="srcq">' + esc(ir.src) + '</td><td>' + gbadge(ir.grade) + '</td></tr>' : '') +
        (ir.deposit ? '<tr><th>보증금</th><td class="num">' + nf(ir.deposit) + '원/평</td><td>기준층</td><td class="srcq">' + esc(ir.src) + '</td><td>' + gbadge(ir.grade) + '</td></tr>' : '') +
        '</tbody></table>';
      if (ir.rr) {
        var R = ir.rr;
        h += '<div class="anafacts"><h5>렌트롤 실적 vs 시장가 가정 — 2026-05-27 스냅숏 (케펠자산운용 INNO88 렌트롤 260527)</h5>' +
          '<table class="anat"><thead><tr><th>구분</th><th class="num">원/평·월</th><th>기준</th></tr></thead><tbody>' +
          '<tr><th>Face (Monthly Rent)</th><td class="num">' + nf(R.faceWon) + '</td><td>임대면적 5,857.27평 기준 · 월 ' + nf(R.monthlyFace) + '원</td></tr>' +
          '<tr><th>실효(Effective Rent)</th><td class="num"><b>' + nf(R.rentWon) + '</b></td><td>임대면적 기준 · 월 ' + nf(R.monthlyEff) + '원(연 72.4억)</td></tr>' +
          '<tr><th>실효 — 연면적 기준</th><td class="num">' + nf(R.effGfaWon) + '</td><td>연면적 12,029.72평 기준 · 원문 50,137.96</td></tr>' +
          '<tr><th>실효 — 전용면적(NOC) 기준 환산</th><td class="num">' + nf(89120) + '</td><td>Effective 월 603,145,664원 ÷ 전용적 6,767.64평(전용률 56.26%) 환산 · 관리비 별도</td></tr>' +
          '<tr><th>시장가 가정(2026-05-27 스냅숏 당시 기준)</th><td class="num">129,000</td><td>당시 잣대 v2 · RSquare 2026 Q3 CBD 대형 — 실효(임대면적 기준) 대비 −20.2% · 현행 계산 기준은 화면 시장 지표의 권역 평균(통합 리서치)입니다</td></tr>' +
          '</tbody></table>' +
          '<p class="ananote">임대면적 5,857.27평 / 연면적 12,029.72평 = 48.7% · 주요 임차인(2026-05-27 스냅숏): 한화토탈에너지스 42.0% · 뉴발란스코리아 18.0% · 안락(L2) 8.2% · 헌법재판소 7.4% · KL파트너스 6.7% · WALE 5.30년(면적)/5.39년(수입). 현행 공실은 4층 1개 층(임대 1,305평, 빌딩로그인 2026-12-01)만 — 5월 스냅숏 공실 51.3%는 현재 상태가 아닙니다.</p></div>';
      }
      /* 2026-12-24 — 제안서·IM 원문 E.NOC(전용면적 평당) 3종: 원문 기재값·출처 페이지·원문 각주 산식으로 병기 */
      var pv = (window.JKCM_EXIT && window.JKCM_EXIT.proposal) ? window.JKCM_EXIT.proposal(p.id) : null;
      if (pv && ir.rr) {
        h += '<div class="anafacts" id="anaProposal-' + esc(p.id) + '"><h5>제안서·IM 원문 E.NOC vs 렌트롤 실적 — 원문 기재 E.NOC 3종</h5>' +
          ((window.JKCM_EXIT && window.JKCM_EXIT.proposalBodyHTML) ? window.JKCM_EXIT.proposalBodyHTML(p.id) : '') + '</div>';
      }
      h += '<p class="ananote">' + (ir.basis === '명목(호가)' ? 'BSKit 임대료는 호가 기준 <b>명목</b>(렌트프리 미반영)입니다. 실질 임대료는 렌트롤·임대차계약 원문이 있어야 확인됩니다 — 추정하지 않습니다.' : (ir.rr ? '렌트롤 원문의 Effective Rent(2026-05-27 스냅숏)입니다.' : (ir.actual ? '실적 자료(' + esc(ir.src + (ir.asOf ? ' · ' + ir.asOf : '')) + ')의 실적값입니다 — ' + esc(ir.basis) + '. 시장가 가정이 아닙니다.' : '직접 입력값입니다 — 기준(실질/명목)을 함께 적은 대로 표기합니다.'))) + '</p>';
      if (ra && ra.kind !== 'hotel') {
        var sSrc = String(ra.src || '').split('·')[0].trim();
        h += '<p class="ananote">참고 — <b>' + esc(ra.label) + '</b> ' + esc(ra.text) + ' <span class="mut">(' + esc([ra.at || ra.asOf || '', ra.grade, sSrc].filter(Boolean).join(' · ')) + ')</span> — 개별값이 우선이며 평균은 참고값입니다.</p>';
      }
    } else {
      h += '<p class="ananote"><b>미공개</b> — BSKit 매칭표·보유 자료에 이 물건의 개별 임대료가 없습니다. 권역 평균은 <b>참고값</b>이며 이 물건의 임대료가 아닙니다.</p>';
      h += rentRefHTML(ra);
    }
    h += '<div class="salegrid">' +
      '<label class="fld"><span>평당 임대료(원/평·월)</span><input type="text" id="anaRent-' + esc(p.id) + '" value="' + esc(ov.rent || '') + '" placeholder="예: 130000"></label>' +
      '<label class="fld"><span>기준</span><select id="anaRentBasis-' + esc(p.id) + '">' + ['명목(호가)', '실질(유효)'].map(function (b) {
        return '<option' + ((ov.rentBasis || '명목(호가)') === b ? ' selected' : '') + '>' + b + '</option>';
      }).join('') + '</select></label>' +
      '<label class="fld"><span>출처</span><input type="text" id="anaRentSrc-' + esc(p.id) + '" value="' + esc(ov.rentSrc || '') + '" placeholder="예: 자문사 마케팅자료 2026-12"></label>' +
      '</div><button class="btn sm" type="button" data-anaact="rentsave">임대료 저장</button>' +
      '<p class="ananote">BSKit에 없는 물건은 자문사 마케팅 자료(호가·임대료)·임대차 원문을 확인해야 채웁니다. 확인 전에는 개별 임대료를 비워 두고 ‘미공개’로 두며, 권역 평균은 참고값으로만 더합니다.</p></div>';
    return h;
  }

  function marketHTML(p, a) {
    var rows = marketRows(p), CR = compsRanked(p, 6), comps = CR.rows;
    var h = indivRentHTML(p);
    h += '<div class="anacard"><h4>시장 지표 <span>권역 평균 — 수익성·역산 계산에 쓰는 입력과 같은 값입니다(렌트롤 실적이 있으면 실적값 사용)</span></h4>';
    if (rows.length) {
      h += '<table class="anat"><thead><tr><th>지표</th><th class="num">값</th><th>권역·기준</th><th>시점</th><th>등급</th></tr></thead><tbody>' +
        rows.map(function (r) {
          return '<tr><th>' + esc(r.k) + '</th><td class="num">' + esc(r.v) + '</td><td>' + esc(r.region || r.at) + '</td><td>' + esc(r.asOf || r.at) + '</td><td>' + gbadge(r.grade) + '</td></tr>';
        }).join('') + '</tbody></table>';
      h += '<p class="ananote">출처 ' + esc(rows[0].src || '시장분석 원본') + ' · 기준 ' + esc(rows[0].asOf || '') + ' · 이 값(권역 평균)을 수익성·역산 계산의 임대료·공실·Exit Cap 입력으로 그대로 씁니다 — 렌트롤 실적이 있는 물건만 실적값을 씁니다.</p>';
    } else {
      h += '<p class="ananote">' + (sectorKey(p) === 'office' && regionKey(p) === '수도권' ? '서울 권역 외(수도권) — 서울 권역 평균 기준이 없어 시장 지표를 표시하지 않고, 수익성·역산 산정에서 제외합니다.' : '이 섹터는 시계열(임대료·공실률·Cap) 원본이 없습니다 — 추정으로 채우지 않았습니다. 아래 거래사례로 봅니다.') + '</p>';
    }
    h += '</div>';
    h += '<div class="anacard"><h4>최근 거래사례 <span>' + esc((USE_LABEL[sectorKey(p)] || '')) + ' · 권역 기준 ' + esc(CR.zoneLabel) + '</span></h4>';
    if (comps.length) {
      var isOff = sectorKey(p) === 'office';
      var ruleTxt = isOff
        ? '① 동일 건물 → ② 같은 세부권역 → ③ 같은 권역(CBD·GBD·YBD·BBD·Others) → ④ 인접·기타 순. 물건 데이터에 세부권역(sub) 필드가 없어 주소로 분류했습니다' + (CR.how === '건물명 일치' ? ' (거래사례와 건물명이 같아 그 사례의 권역을 따름)' : '') + '.'
        : '① 같은 시군구 → ② 같은 시도 → ③ 수도권 인접 → ④ 그 외 순. 거래사례·물건 주소를 기준으로 분류했습니다.';
      var cntTxt = isOff
        ? ('동일 건물 ' + CR.counts[0] + ' · 같은 세부권역 ' + CR.counts[1] + ' · 같은 권역 ' + CR.counts[2] + ' · 그 외 ' + CR.counts[3])
        : ('같은 시군구 ' + CR.counts[0] + ' · 같은 시도 ' + CR.counts[1] + ' · 수도권 인접 ' + CR.counts[2] + ' · 그 외 ' + CR.counts[3]);
      h += '<p class="ananote"><b>기준 권역 — ' + esc(CR.zoneLabel) + '</b>' + (isOff && CR.place.sub ? ' · ' + esc(CR.place.sub) : '') +
        (CR.diffNote ? ' <span class="mut">(' + esc(CR.diffNote) + ')</span>' : '') + '<br>' + esc(ruleTxt) +
        '<br>전체 거래사례 ' + CR.all.length + '건 분류: ' + esc(cntTxt) + ' — 이 카드에는 상위 6건. 같은 권역 사례가 6건이 안 되면 다음 단계 사례로 채우고 행에 단계를 붙입니다.</p>';
      h += '<div class="anasw"><table class="anat comptab"><thead><tr><th>물건</th><th>권역</th><th class="num">연면적(평)</th><th class="num">금액(억)</th><th class="num">평당(만)</th><th class="num">Cap</th><th>임대료</th><th>NOC · OPEX</th><th class="num">금리</th><th>시점</th><th>출처</th></tr></thead><tbody>' +
        comps.map(function (r) {
          var c = r.c;
          var tcls = r.tier <= 1 ? 'g-conf' : (r.tier === 2 ? 'g-meas' : 'g-none');
          return '<tr><th>' + esc(c.name || '-') + (c.status ? '<div class="mut">' + esc(c.status) + '</div>' : '') + '</th>' +
            '<td>' + esc(c.region || '') + (c.region && c.sub ? ' · ' : '') + esc(c.sub || '—') + '<div><span class="g ' + tcls + '">' + esc(r.tierLabel) + '</span></div></td>' +
            '<td class="num">' + (c.py ? nf(c.py) : '—') + '</td>' +
            '<td class="num">' + (c.price ? nf(c.price) : '미공개') + '</td><td class="num">' + (c.ppp ? nf(c.ppp) : '—') + '</td>' +
            '<td class="num">' + compCapHTML(c) + '</td>' +
            '<td>' + (c.rent ? esc(c.rent) : '—') + '</td>' +
            '<td>' + compNochHTML(c) + '</td>' +
            '<td class="num">' + compRateHTML(c) + '</td>' +
            '<td>' + esc(c.date || '—') + '</td><td class="srcq">' + esc(String(c.src || '').slice(0, 40)) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
      h += '<p class="ananote">Cap = 원문 Cap rate · 안정화 = capStab · 임대료·NOC·OPEX = 원문에 적힌 표기 그대로 · 금리 = 원문 대출금리(loanRate). 원본에 없는 칸은 「—」이며 추정으로 채우지 않았습니다. 출처: ' + esc(String((comps[0].c && comps[0].c.src) || mktSrc(p) || '시장분석 원본')) + '</p>';
    } else {
      h += '<p class="ananote">같은 섹터 거래사례가 원본에 없습니다.</p>';
    }
    h += '</div>';
    return h;
  }

  function tenantHTML(p, a) {
    var f = factsOf(a);
    var lines = [];
    function row(k, v, src, grade) {
      lines.push('<tr><th>' + esc(k) + '</th><td>' + (v ? esc(v) : '<span class="mut">미입력</span>') + '</td><td class="srcq">' + esc(src || '') + '</td><td>' + gbadge(grade || (v ? '확정' : '미입력')) + '</td></tr>');
    }
    var lease = p && p.lease && !/미확보/.test(p.lease) ? p.lease : '';
    row('임대 현황', lease || f['임대 현황'], lease ? '물건 시트' : '시트 facts', lease ? '확정' : '미입력');
    row('임대기간 / WALE', f['임대기간/WALE'], '시트 facts', /미공개|미확인/.test(f['임대기간/WALE'] || '') ? '미입력' : '확정');
    row('운영사·임차조건', f['운영사/임차조건'], '시트 facts');
    row('임차인', f['임차인'], '시트 facts');
    var det = String((p && (p.note || '')) + ' ' + ((p && p.prep) || '') + ' ' + ((p && p.det) || ''));
    var mt = det.match(/[^.]*임차[^.]*\.?/g);
    var h = '<div class="anacard"><h4>임차 현황 <span>시트에 적힌 것만</span></h4><table class="anat"><thead><tr><th>항목</th><th>값</th><th>출처</th><th>등급</th></tr></thead><tbody>' +
      lines.join('') + '</tbody></table>';
    if (mt && mt.length) {
      h += '<div class="anafacts"><h5>물건 기록에서 확인된 임차 관련 사실</h5><ul>' +
        mt.slice(0, 4).map(function (s) { return '<li>' + esc(String(s).trim()) + '</li>'; }).join('') + '</ul></div>';
    }
    /* 거래사례·보유 데이터에 적힌 임차인(같은 이름 물건 우선, 같은 섹터 물류사례 임차인 포함) */
    var tn = [];
    compsOf(p, 60).forEach(function (c) {
      if (!c.tenant) return;
      tn.push(c);
    });
    if (tn.length) {
      h += '<div class="anafacts"><h5>보유 거래사례에 적힌 임차인</h5><table class="anat"><thead><tr><th>물건</th><th>임차인</th><th>임대료</th><th>시점</th></tr></thead><tbody>' +
        tn.slice(0, 6).map(function (c) {
          return '<tr><th>' + esc(c.name || '-') + '</th><td>' + esc(c.tenant) + '</td><td>' + esc(c.rent || '미공개') + '</td><td>' + esc(c.date || '') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    h += '<div class="anafacts"><h5>건물 입주사(임차인) 현황 — 수집 범위</h5>' +
      '<p class="ananote">네이버·카카오맵 등 외부 지도에는 업소명·업종만 보이고 보험·계약기간·면적은 나오지 않습니다. 지도 화면을 자동으로 긁어오는 방식은 약관·차단 위험이 커서 시도하지 않았고, <b>현재는 보유 자료(시트 facts·거래사례)에서 확인되는 임차인만</b> 위에 표시합니다. 입주사 전수 현황은 렌트롤·PM 보고서 원문이 들어오면 그때 붙입니다.</p></div>';
    h += '<p class="ananote">렌트롤(임대차 목록)·WALE·공실률 원문이 붙기 전까지는 위 값이 전부입니다. 임대수입·공실을 추정해 넣지 않습니다.</p></div>';
    return h;
  }

  function rightsHTML(p, a) {
    var f = factsOf(a);
    var cap = (a && a.cap) || null;
    var B = window.JKCM_BUY || null;
    var fd = farOf(p), un = farUnresolvedOf(p), bld = (fd && fd.bld) || null;
    var h = '<div class="anacard"><h4>권리·자본구조 <span>시트 기록</span></h4><table class="anat"><thead><tr><th>항목</th><th>값</th><th>출처</th><th>등급</th></tr></thead><tbody>';
    h += '<tr><th>소유·운용</th><td>' + esc((p && p.owner) || '미확인') + '</td><td class="srcq">' + esc(a && a.sheetOwner ? a.sheetOwner : '') + '</td><td>' + gbadge((p && p.owner && p.owner !== '미확인') ? '확정' : '미입력') + '</td></tr>';
    var hasBuyP = p && (p.buy != null && p.buy !== '' || (p.value != null && /매입|인수|취득/.test(String(p.basis || ''))));
    if (hasBuyP) {
      var bl = B ? B.buyLabel(p, p.buy != null ? p.buy : p.value) : '';
      var bw = B ? (B.stakeWarn(p) || B.scopeWarn(p)) : '';
      h += '<tr><th>매입가·시점</th><td><b>' + esc(bl) + '</b>' + (bw ? '<div class="buywarn">' + esc(bw) + '</div>' : '') +
        (p.buyConf ? '<div class="mut">' + esc(p.buyConf) + '</div>' : '') +
        '</td><td class="srcq">' + esc(p.buySrc || (p.buyAt ? '물건 시트 매입가·매입시점' : (typeof p.src === 'string' ? p.src : ''))) + '</td><td>' + gbadge(B && B.stakeOf(p) ? '추정' : '확인') + '</td></tr>';
    }
    if (cap && cap.txt) {
      var cm2 = B && B.capMeta ? B.capMeta(p, cap) : null;
      h += '<tr><th>자본구조</th><td>' + (cm2 ? '<div class="capmeta"><b>' + esc(cm2.badge) + '</b>' + (cm2.line ? '<div>' + esc(cm2.line) + '</div>' : '') + '</div>' : '') + esc(cap.txt) + '</td><td class="srcq">' + esc(cap.src || '') + '</td><td>' + gbadge(cap.grade || '미입력') + '</td></tr>';
    } else {
      h += '<tr><th>자본구조</th><td><span class="mut">미입력</span></td><td class="srcq">차입·금리·LTV 기록 없음</td><td>' + gbadge('미입력') + '</td></tr>';
    }
    /* 2026-12-24 — 용도지역·대지·대장은 시트 facts만 읽어서, 이미 조사해 둔 JKCM_FAR(토지이음 84건·건축물대장)
       가 이 표에 하나도 안 붙어 있었습니다. 시트 → 조사본 순으로 읽고 출처·등급을 그대로 적습니다. */
    var fz = f['용도지역'] || (fd && fd.zone) || '';
    var ztxt = fz ? esc(fz) + (fd && fd.districts && fd.districts.length ? ' <span class="mut">· ' + esc(fd.districts.join(' · ')) + '</span>' : '')
      : '<span class="mut">' + (un ? esc(un.note) : '미조회 — 토지이음 조사본 없음') + '</span>';
    var zsrc = f['용도지역'] ? '시트 facts' : (fd ? '토지이음 토지이용계획 2026-12-23' : (un ? '토지이음 조회 불가' : '확인 필요'));
    h += '<tr><th>용도지역</th><td>' + ztxt + '</td><td class="srcq">' + esc(zsrc) + '</td><td>' + gbadge(fz ? '확정' : '미입력') + '</td></tr>';
    h += '<tr><th>허용 용적률 (조례·지구단위)</th><td>' + (fd && fd.allowed > 0 ? n1(Number(fd.allowed)) + '%' + (fd.gosiStatus ? ' <span class="mut">· ' + esc(fd.gosiStatus) + (fd.gosiNo ? ' ' + esc(fd.gosiNo) : '') + '</span>' : '')
      : '<span class="mut">' + (fd ? (fd.officeBasis ? esc(fd.officeBasis) : '미조회') : (un ? esc(un.note) : '미조회 — 조사본 없음')) + '</span>') +
      '</td><td class="srcq">' + esc(fd ? (fd.allowedBase || fd.officeBasis || '토지이음 2026-12-23') : '확인 필요') + '</td><td>' + gbadge(fd && (fd.allowed > 0 || fd.officeFar > 0) ? (fd.officeGrade || '확정') : '미입력') + '</td></tr>';
    var bldTxt = '';
    if (bld && bld.siteM2 > 0) bldTxt = nf(Math.round(Number(bld.siteM2))) + '㎡ (' + n1(Number(bld.siteM2) / PY) + '평)';
    h += '<tr><th>대지면적</th><td>' + (f['대지면적'] ? esc(f['대지면적']) : (bldTxt || '<span class="mut">미입력</span>')) + '</td><td class="srcq">' + (f['대지면적'] ? '시트 facts' : (bldTxt ? '건축물대장 대지면적(공개자료 2026-10)' : '확인 필요')) + '</td><td>' + gbadge((f['대지면적'] || bldTxt) ? '확정' : '미입력') + '</td></tr>';
    var gfaTxt = (bld && bld.gfaM2 > 0) ? nf(Math.round(Number(bld.gfaM2))) + '㎡' : '';
    h += '<tr><th>연면적</th><td>' + (f['연면적'] ? esc(f['연면적']) : (gfaTxt || ((p && p.size) ? esc(p.size) : '<span class="mut">미입력</span>'))) + '</td><td class="srcq">' + (f['연면적'] ? '시트 facts' : (gfaTxt ? '건축물대장 연면적(공개자료 2026-10)' : '시트 facts · 물건 표기')) + '</td><td>' + gbadge((f['연면적'] || gfaTxt || (p && p.size)) ? '확정' : '미입력') + '</td></tr>';
    if (bld) {
      var bbits = [];
      if (bld.use) bbits.push('용도 ' + bld.use);
      if (bld.year) bbits.push(bld.year + '년 준공');
      if (bld.far > 0) bbits.push('용적률 ' + n1(Number(bld.far)) + '%');
      if (bld.bcr > 0) bbits.push('건폐율 ' + n1(Number(bld.bcr)) + '%');
      h += '<tr><th>건축물대장</th><td>' + esc(bbits.join(' · ') || '확인됨') + '</td><td class="srcq">건축물대장 공개자료(건축HUB 2026-10)</td><td>' + gbadge('확정') + '</td></tr>';
    }
    h += '<tr><th>등기·대장</th><td>' + (bld ? '<span class="mut">건축물대장 확인 · 등기부등본·토지대장 원문 미확보</span>' : (fd ? '<span class="mut">건축물대장 미조회 · 등기부등본·토지대장 원문 미확보</span>' : '<span class="mut">미확인 — 등기부등본·토지대장·건축물대장 원문 미확보</span>')) + '</td><td class="srcq">' + (bld ? '건축HUB 2026-10 · 등기 확인 필요' : '확인 필요') + '</td><td>' + gbadge(bld ? '부분 확인' : '미입력') + '</td></tr>';
    h += '<tr><th>선순위 채권·가압류·유치권</th><td><span class="mut">미확인 — 권리분석 원문(등기·매도측 확인서) 미확보</span></td><td class="srcq">확인 필요</td><td>' + gbadge('미입력') + '</td></tr>';
    h += '</tbody></table>';
    h += '<p class="ananote">' + ((cap && (cap.ltv || cap.rate)) ? '<b>기록</b> — 밸류에이션·역산·순위 계산에는 LTV 60% · 금리 5.7% 일괄 가정을 씁니다(전 물건 · 자본구조 기록 금리·LTV 승계 안 함, 2026-12-24). ' : '') + '등기·소유자·지분은 수지 계산을 막는 조건이 아니라 참고 정보입니다(계산 입력으로 쓰지 않습니다). 확인된 원문이 오면 이 표에 등급과 함께 붙입니다.</p></div>';
    return h;
  }

  /* ── 개략설계 — 개략설계 모듈(NAI_MASS · mass_study.js)을 탭 안에 인라인 마운트합니다 (2026-12-15)
     같은 화면·같은 버튼으로 붙입니다.
     CM 만 있던 '입력 요약 표 · 매스 KPI 카드 · 값 직접 넣기 · 단계 버튼'은 걷어냈습니다 —
     입력·3D 매스·층별/지표/주차 표·사업수지·밸류에이션으로 가는 버튼은 모두 원본 모듈이 그립니다. */
  /* ── 개략설계(전환·증축) — 용적률 비교 (2026-12-22 지시)
     현재 용적률 vs 법정 기준(시행령 §84·§85) vs 허용(조례·지구단위계획)을 먼저 보여 주고,
     호텔 전환 시 용적률 변동 여부를 따로 적습니다. 숫자는 시트·입력된 값만 씁니다(추정 금지). */
  function regionLawOf(p) {
    var addr = String((p && (p.where || p.region || p.zone)) || '');
    if (/서울/.test(addr)) return { law: '서울특별시 도시계획조례', key: '서울' };
    if (/경기|성남|분당|판교|수원|안성|이천|김포|용인|화성|광주|양주|평택|오산/.test(addr)) return { law: '경기도 도시계획조례', key: '경기' };
    if (/인천/.test(addr)) return { law: '인천광역시 도시계획조례', key: '인천' };
    if (/부산/.test(addr)) return { law: '부산광역시 도시계획조례', key: '부산' };
    return { law: '해당 지자체 도시계획조례(주소 확인 필요)', key: '' };
  }
  var HOTEL_RULE = '서울특별시 도시계획조례 §51②1호 다목 — 관광호텔업 등 관광숙박시설은 해당 용도지역 용적률의 120% 이하(지구단위계획 고시 또는 시도시계획위원회 심의)';
  var HOTEL_MAX_RULE = '같은 조 §51②1호 사목 — 서울도심 외 용적률의 130% 이하(한시, 2029-01-04까지 건축허가 신청)';

  function farCompareHTML(p, a) {
    var f = factsOf(a), ov = (p && OVER[p.id]) || {};
    var fd = farOf(p), un = farUnresolvedOf(p);
    var seed = seedOf(p, a), lim = seed.limit || {};
    var site = seed.site || {};
    /* 현재(현황) 용적률 — 건축물대장(조사본) → 시트 facts → 연면적 ÷ 대지면적 산출 */
    var curFar = 0, curSrc = '';
    if (fd && fd.bld && fd.bld.far > 0) { curFar = Number(fd.bld.far); curSrc = '건축물대장 용적률(표제부 2026-10)'; }
    if (!curFar) {
      var ft = String(f['현적용용적률'] || f['현황용적률'] || '');
      var m = ft.match(/([\d\.]+)\s*%/);
      if (m) { curFar = Number(m[1]); curSrc = '시트 facts'; }
    }
    if (!curFar) {
      var gfa = m2Of(f['연면적']) || m2Of(p && p.size);
      if (gfa > 0 && site.m2 > 0) { curFar = Math.round(gfa / site.m2 * 1000) / 10; curSrc = '산출 — 연면적 ÷ 대지면적'; }
    }
    var law = regionLawOf(p);
    var lawName = (fd && fd.law) || law.law;
    var offLabel = (fd && fd.useLabel) || '오피스(업무시설) 기준';
    var allowedOv = Number(ov.farAllowed) || 0;
    var offFar = allowedOv > 0 ? allowedOv : ((fd && fd.officeFar > 0) ? Number(fd.officeFar) : 0);
    var offSrc, offGrade;
    if (allowedOv > 0) {
      offSrc = '직접 입력' + (ov.farAllowedSrc ? ' — ' + ov.farAllowedSrc : '');
      offGrade = '직접 입력';
    } else if (fd && fd.officeFar > 0) {
      offSrc = String(fd.officeBasis || (lawName + ' 조례 용적률')) + (fd.districtNote ? ' · ' + fd.districtNote : '');
      offGrade = fd.officeGrade || '확정';
    } else {
      offSrc = lawName + ' — 조례·지구단위계획 허용 용적률 미확인' + (un ? ' (' + un.note + ')' : '');
      offGrade = '미입력';
    }
    var hotelFar = (fd && fd.hotelFar > 0) ? Number(fd.hotelFar) : 0;
    var hotelMax = (fd && fd.hotelMax > 0) ? Number(fd.hotelMax) : 0;
    var hotelVal, hotelSrc, hotelGrade;
    if (hotelFar > 0) {
      hotelVal = n1(hotelFar) + '%' + (hotelMax > 0 ? ' <span class="mut">(한시 최대 ' + n1(hotelMax) + '%)</span>' : '');
      hotelSrc = (fd.hotelBasis || HOTEL_RULE) + (hotelMax > 0 ? ' · 한시 상한: ' + HOTEL_MAX_RULE : '');
      hotelGrade = '확정(조례)';
    } else if (fd && fd.hotelNote && /변동 없음/.test(fd.hotelNote)) {
      hotelVal = (offFar > 0 ? n1(offFar) + '%' : '—') + ' <span class="mut">(변동 없음)</span>';
      hotelSrc = fd.hotelNote;
      hotelGrade = '확정';
    } else if (fd && fd.hotelNote) {
      hotelVal = '확인 필요';
      hotelSrc = fd.hotelNote;
      hotelGrade = '확인 필요';
    } else {
      hotelVal = '확인 필요';
      hotelSrc = '조례·지구단위계획 확인 전' + (un ? ' (' + un.note + ')' : '');
      hotelGrade = '미입력';
    }
    var h = '<div class="anacard anafar" id="anaFarCmp-' + esc(p.id) + '"><h4>전환·증축 검토 — 용적률 <span>오피스 기준 vs 호텔 전환 시 — 조례·지구단위계획 반영</span></h4>';
    h += '<table class="anat"><thead><tr><th>구분</th><th class="num">용적률</th><th>근거</th><th>등급</th></tr></thead><tbody>' +
      '<tr><th>현재(현황)</th><td class="num">' + (curFar > 0 ? n1(curFar) + '%' : '—') + '</td><td class="srcq">' + esc(curSrc || '용도지역·연면적 없음') + '</td><td>' + gbadge(curFar > 0 ? (/산출/.test(curSrc) ? '산출' : '확정') : '미입력') + '</td></tr>' +
      '<tr><th>기준(법정 상한)</th><td class="num">' + (lim.far > 0 ? n1(lim.far) + '%' : '—') + '</td><td class="srcq">' + esc(lim.zoneName || '용도지역 미입력') + ' · ' + esc(lim.src || '') + '</td><td>' + gbadge(lim.grade || '미입력') + '</td></tr>' +
      '<tr><th>' + esc(offLabel) + ' 허용(조례·지구단위)</th><td class="num">' + (offFar > 0 ? n1(offFar) + '%' : '미입력') + '</td><td class="srcq">' + esc(offSrc) + '</td><td>' + gbadge(offGrade) + '</td></tr>' +
      '<tr><th>호텔 전환 시 (관광숙박)</th><td class="num">' + hotelVal + '</td><td class="srcq">' + esc(hotelSrc) + '</td><td>' + gbadge(hotelGrade) + '</td></tr>' +
      '</tbody></table>';
    var bits = [];
    if (curFar > 0 && lim.far > 0) bits.push('법정 상한 대비 ' + n1(lim.far - curFar) + '%p');
    if (curFar > 0 && offFar > 0) bits.push(esc(offLabel) + ' 대비 ' + n1(offFar - curFar) + '%p');
    if (curFar > 0 && hotelFar > 0) bits.push('호텔 전환 기준 대비 ' + n1(hotelFar - curFar) + '%p');
    if (bits.length) h += '<p class="ananote">' + bits.join(' · ') + '.</p>';
    if (fd && fd.districts && fd.districts.length) {
      h += '<p class="ananote"><b>용도지역·지구</b> ' + esc(fd.districts.join(' · ')) +
        (fd.mixedNote ? ' — ' + esc(fd.mixedNote) : '') +
        (fd.note ? ' · ' + esc(fd.note) : '') + '</p>';
    }
    if (fd) h += '<p class="ananote">출처: ' + esc(fd.src || '') + ' · 기준 2026-12-23 · 건축물대장 공개자료(건축HUB 2026-10)</p>';
    else if (un) h += '<p class="anawarn">' + esc(un.note) + '</p>';
    h += '<div class="salegrid">' +
      '<label class="fld"><span>허용 용적률(%) — 조례·지구단위 (직접 입력 시 덮어씀)</span><input type="text" id="anaFarAllow-' + esc(p.id) + '" value="' + esc(ov.farAllowed || '') + '" placeholder="' + esc(offFar > 0 ? '조사값 ' + n1(offFar) : '예: 880') + '"></label>' +
      '<label class="fld"><span>근거 (조례·지구단위계획·고시)</span><input type="text" id="anaFarAllowSrc-' + esc(p.id) + '" value="' + esc(ov.farAllowedSrc || '') + '" placeholder="예: 테헤란로 지구단위계획 허용 880%"></label>' +
      '<label class="fld"><span>호텔 전환 시 용적률 변동 (메모)</span><select id="anaFarHotel-' + esc(p.id) + '">' + ['확인 필요', '변동 없음(용도지역·특례 미적용)', '완화 적용(관광호텔 특례 — 확인)'].map(function (o) {
        return '<option' + ((ov.farHotel || '확인 필요') === o ? ' selected' : '') + '>' + o + '</option>';
      }).join('') + '</select></label>' +
      '</div><button class="btn sm" type="button" data-anaact="farsave">용적률 저장</button>' +
      '<p class="ananote">기준은 지자체 도시계획조례(서울특별시 조례 시행 2026-07-13)의 용도지역별 용적률과 <b>지구단위계획·정비계획</b> 허용 용적률입니다(법정 상한은 국토계획법 시행령 §84·§85). 호텔 전환은 용도지역이 그대로면 조례 용적률이 같고, 서울의 준주거·상업지역에서 관광호텔업 등 관광숙박시설을 지으면 <b>조례 §51②1호 다목</b>으로 조례 용적률의 120% 이하까지 완화(지구단위계획 고시·시도시계획위 심의), 2029-01-04까지 허가 신청 시 <b>같은 호 사목</b>으로 서울도심 외 용적률의 130% 이하까지 한시 완화됩니다. 지구단위계획구역·정비구역의 개별 허용 용적률은 계획 고시 확인이 필요한 항목이 섞여 있습니다(근거 열에 표시).</p>' +
      '<a class="btn sm" href="#/assets">물건 목록으로</a></div>';
    return h;
  }

  function massHTML(p, a) {
    return teamPreviewNoteHTML() + farCompareHTML(p, a) + '<div class="anacard massmount"><div id="massInline" data-massfor="' + esc(p.id) + '">' +
      '<p class="ananote">개략설계 화면을 불러오는 중입니다…</p></div></div>';
  }

  function valHTML(p, a) {
    var d = calcOf(p, a).d;
    var B = window.JKCM_BUY || null;
    var h = teamPreviewNoteHTML() + '<div class="anacard"><h4>밸류에이션 <span>수익환원·IRR·민감도</span></h4>';
    var buyTxt = (p && (p.buy != null || (p.value != null && /매입|인수|취득/.test(String(p.basis || ''))))) ? (B ? B.buyLabel(p, p.buy != null ? p.buy : p.value) : '') : '';
    var mkVal = (window.JKCM_SCORE && window.JKCM_SCORE.marketOf) ? window.JKCM_SCORE.marketOf(p) : null;
    var rrVal = (mkVal && mkVal.actual)
      ? ('임대료·면적·공실은 렌트롤 실적값으로 시작합니다 — ' + esc(mkVal.rentBasis) + ' · ' + esc(mkVal.vacBasis) + ' · ' + esc(mkVal.rrNote || '') + '.')
      : '임대료는 시장 임대료 가정(실적 미확인)으로 시작합니다.';
    var cfc = (window.JKCM_EXIT && window.JKCM_EXIT.cfModel) ? window.JKCM_EXIT.cfModel(p.id) : null;
    if (cfc && cfc.cases && cfc.cases.length) {
      var c0 = cfc.cases[0];
      h += '<p class="anawarn"><b>📄 외부 모델 병기(우리 역산 아님)</b> — ' + esc(cfc.src) + ' · 매입 ' + nf(c0.buy) + '억(평당 ' + n1(c0.perPy) + '만) 전제 → 매각가치 ' + nf(c0.exitValue) + '억(Exit Cap ' + n2(c0.exitExcl) + '%) · 1종 IRR ' + n2(c0.irr1) + '% / 합계 IRR ' + n2(c0.irrTotal) + '% · Project IRR ' + n2(c0.projIrr) + '%. 임대 가정(오피스 신규 164,440원/평·월 · 입주 80.45% · CAPEX 0원)이 우리 렌트롤 실적 기준(Effective 102,975원/평·월 · 현행 공실 10.85%)과 달라 우리 역산값으로 바꾸지 않고 가정 차이와 함께 병기합니다.</p>';
    }
    if (window.JKCM_EXIT && window.JKCM_EXIT.externalValHTML) {
      var evh = window.JKCM_EXIT.externalValHTML(p);
      if (evh) h += evh;
    }
    if (window.JKCM_EXIT && window.JKCM_EXIT.marketCompareHTML) {
      var mqh = window.JKCM_EXIT.marketCompareHTML(p);
      if (mqh) h += mqh;
    }
    h += '<p class="ananote">매입가·임대면적은 물건 시트 값' + (buyTxt ? ' — <b>매입가 ' + esc(buyTxt) + '</b>' : '') + ' · ' + rrVal + ' 공실·Cap은 시장분석 원본의 최신값입니다. 원문 렌트롤·OPEX가 없으면 그 칸은 시장 가정치이니 실제 자료로 보정하십시오.</p>' +
      ((B && B.stakeWarn(p)) ? '<p class="anawarn buywarn">' + esc(B.stakeWarn(p)) + '</p>' : '') +
      (indivRent(p) || (mkVal && mkVal.actual) ? '' : '<p class="anawarn">이 물건의 개별 임대료가 없어 임대료 칸에 시장 임대료 가정(실적 미확인)을 채웠습니다 — 실제 임대료로 보정하십시오.</p>') +
      '<div id="valView" class="val-view"></div>';
    if (!(p && p.value)) h += '<p class="anawarn">물건 시트에 가격이 없어 매입가를 비워 두었습니다 — 밸류에이션 입력칸에 직접 넣으십시오(임의 기본값을 넣지 않습니다).</p>';
    if (d) h += '<p class="ananote">개략설계 산출 연면적 ' + n1(d.aboveGfa / PY) + '평 · 전용면적 ' + n1(d.effArea / PY) + '평을 임대면적 기준으로 넘겼습니다.</p>';
    else if (p && p.area) h += '<p class="ananote">임대면적은 물건 시트 연면적(' + nf(p.area) + '평)입니다 — 전용률을 반영하지 않았으니 수입이 크게 나올 수 있습니다. 개략설계에서 매스를 내면 전용면적 기준으로 다시 계산합니다.</p>';
    return h;
  }

  /* 탭 본문을 그릴 때 물건·시트 기록을 함께 기억해 둡니다(값을 직접 넣고 다시 그릴 때 사용). */
  var CTX = {};
  function tabHTML(p, a, tab) {
    if (p && p.id) CTX[p.id] = a;
    /* 2026-12-28 지시 — 개략설계·밸류에이션 본문도 팀원(일반 모드·미리보기)에게 그립니다. */
    if (ADMIN_ONLY_TABS[tab] && !isAdminMode()) return '';
    if (tab === 'tenant') return tenantHTML(p, a);
    if (tab === 'rights') return rightsHTML(p, a);
    if (tab === 'mass') return massHTML(p, a);
    if (tab === 'val') return valHTML(p, a);
    return marketHTML(p, a);
  }

  /* ─────────────── 6. 실행 — 개략설계 · 사업수지 · 밸류에이션 ─────────────── */
  function openMass(p, a) {
    if (!window.NAI_MASS) { window.naiToast('개략설계 모듈을 불러오지 못했습니다.', true); return; }
    var asset = assetFor(p, a), seed = seedOf(p, a);
    window.naiMap.state.selectedId = asset.id;
    window.naiMap.state.index[asset.id] = asset;
    try { window.NAI_MASS.open(asset); } catch (e) { window.naiToast('개략설계를 열지 못했습니다.', true); return; }
    /* 물건에서 온 값으로 다시 맞춥니다 — 이 화면이 보여 준 값과 화면 안 값이 같아야 합니다. */
    seedModule(asset, seed);
  }
  /* 모듈 입력을 CM 물건 값으로 맞춥니다 — 오버레이로 열든 탭 안에 붙이든 같은 값을 씁니다. */
  function seedModule(asset, seed) {
    if (!window.NAI_MASS) return;
    var inp = window.NAI_MASS.state.inp;
    if (inp && seed) {
      if (seed.inp.siteM2 > 0) inp.siteM2 = seed.inp.siteM2;
      if (seed.inp.zone) { inp.zone = seed.inp.zone; inp._zonePrev = seed.inp.zone; }
      if (seed.inp.far > 0) inp.far = seed.inp.far;
      if (seed.inp.bcr > 0) inp.bcr = seed.inp.bcr;
      inp.use = seed.use; inp._usePrev = seed.use;
      inp.eff = seed.inp.eff; inp.fh = seed.inp.fh; inp.tr = seed.inp.tr;
      inp.basement = 0;
      inp._assetId = asset.id;
      try { window.NAI_MASS.render(); } catch (e) { /* noop */ }
    }
  }
  /* 탭 안에 개략설계 화면을 붙입니다 — 딜비릿지와 같은 모듈을 그대로 마운트합니다. */
  function mountMassInline(p, a) {
    var host = document.getElementById('massInline');
    if (!host || !p) return;
    if (host.getAttribute('data-massfor') !== String(p.id)) return;
    if (host.getAttribute('data-mounted') === '1') return;
    if (!window.NAI_MASS || !window.NAI_MASS.openInline) {
      host.innerHTML = '<p class="anawarn">개략설계 모듈을 불러오지 못했습니다 — 새로 고침해 주십시오.</p>';
      return;
    }
    host.setAttribute('data-mounted', '1');
    var asset = assetFor(p, a), seed = seedOf(p, a);
    window.naiMap.state.selectedId = asset.id;
    window.naiMap.state.index[asset.id] = asset;
    /* 이 모듈은 화면에 하나만 있습니다 — 다른 물건의 탭에 붙어 있던 것을 이 자리로 옮깁니다. */
    Array.prototype.forEach.call(document.querySelectorAll('#massInline'), function (h) {
      if (h === host) return;
      h.removeAttribute('data-mounted');
      h.innerHTML = '<p class="ananote">개략설계 화면은 한 번에 한 물건만 그립니다. 이 물건의 <b>개략설계</b> 탭을 누르면 여기로 옮겨 그립니다.</p>';
    });
    host.innerHTML = '';
    var el = null;
    try { el = window.NAI_MASS.openInline(host, asset); } catch (e) { el = null; }
    if (!el) {
      host.innerHTML = '<p class="anawarn">개략설계 화면을 열지 못했습니다 — 새로 고침해 주십시오.</p>';
      return;
    }
    seedModule(asset, seed);
  }

  /* ─────────────── 6-0. 사업수지 화면을 이 화면 기준으로 맞추기 ───────────────
     개략설계 모달에서 '사업수지로'를 누르면 원본 모듈이 직접 open()을 부릅니다.
     그때도 ① 개략설계 매스 결과(지하층수 포함)를 그대로 쓰고 ② 물건 가격이 있으면
     그 가격 기준 IRR이 되게 ③ 호텔은 운영비 보정 배수를 맞춥니다.
     모듈이 계산하는 공식은 그대로이고, 화면에 들어가는 값만 이 물건 기준으로 맞춥니다. */
  function propById(id) {
    var D = window.JKCM || {};
    var arr = D.props || [];
    for (var i = 0; i < arr.length; i++) if (String(arr[i].id) === String(id)) return arr[i];
    return null;
  }
  function postOpen(payload) {
    var st = window.NAI_DEVCASE && window.NAI_DEVCASE.state;
    if (!st || !st.x) return;
    var calc = payload && payload.calc;
    if (calc) {
      var keepLand = st.x.land, autoLand = st.autoLand;
      st.d = calc;
      st.x.basement = calc.basement;
      st.x.siteM2 = calc.siteM2;
      st.x.far = calc.far;
      st.x.bcr = calc.bcr;
      st.x.land = keepLand;
      st.autoLand = autoLand;
    }
    var p = (payload && payload.asset) ? propById(payload.asset.id) : null;
    if (p && p.value) { st.autoLand = false; st.x.land = Number(p.value); }
    /* 호텔 운영비 보정 — 1.6배는 잠정 기준(미확정)입니다. */
    if (st.x.use === 'hotel') st.x.opexAdj = 1.6;
    try {
      st.out = window.NAI_DEVCASE.model(st.x, st.d, st.x.land);
      window.NAI_DEVCASE.render();
    } catch (e) { /* noop */ }
  }
  function wrapDevcase() {
    var D = window.NAI_DEVCASE;
    if (!D || D.__jkcmWrapped) return;
    var orig = D.open;
    D.open = function (payload) {
      var r = orig.apply(D, arguments);
      try { postOpen(payload); } catch (e) { /* noop */ }
      return r;
    };
    D.__jkcmWrapped = true;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wrapDevcase);
  else setTimeout(wrapDevcase, 0);

  /* 자료 만들기 — 티저·IM 요약을 물건 DB에서 자동 생성합니다(doc-spec.js 가 유일한 생성처). */
  function docOpts(p) {
    if (!OVER['doc:' + p.id]) OVER['doc:' + p.id] = {};
    return OVER['doc:' + p.id];
  }
  function openDoc(p) {
    if (!window.JKCM_DOC || !window.JKCM_DOC_UI) { window.naiToast('자료 생성 모듈을 불러오지 못했습니다.', true); return; }
    var opt = docOpts(p);
    var redraw = function (field, val) {
      if (val === '' || val == null) delete opt[field]; else opt[field] = Number(val);
      overSave();
      var s2 = window.JKCM_DOC.build(p.id, opt);
      window.JKCM_DOC_UI.open(s2, redraw);
    };
    var spec = window.JKCM_DOC.build(p.id, opt);
    if (!spec) { window.naiToast('이 물건으로는 자료를 만들 수 없습니다.', true); return; }
    window.JKCM_DOC_UI.open(spec, redraw);
  }

  function openCase(p, a) {
    if (!window.NAI_DEVCASE) { window.naiToast('사업수지 모듈을 불러오지 못했습니다.', true); return; }
    wrapDevcase();
    var c = calcOf(p, a);
    if (!c || !c.d) { window.naiToast('대지면적·용적률이 없어 사업수지를 열 수 없습니다 — 개략설계에서 먼저 넣으십시오.', true); return; }
    var asset = assetFor(p, a);
    try { window.NAI_DEVCASE.open({ asset: asset, inp: c.seed.inp, calc: c.d }); } catch (e) { window.naiToast('사업수지를 열지 못했습니다.', true); return; }
    postOpen({ asset: asset, calc: c.d });
  }

  /* 밸류에이션 — 개발부지에서 사업수지가 낸 연면적을 임대면적으로 넘깁니다. */
  function openVal(p, a) {
    if (!window.NAI_VAL) { window.naiToast('밸류에이션 모듈을 불러오지 못했습니다.', true); return; }
    /* 팀원·미리보기는 internal — 밸류애드·역산 매수가까지 열람·로컬 계산, 시트 저장은 admin 만. */
    window.naiMap.state.role = valRole();
    var host = document.getElementById('valView');
    if (!host) return;
    Array.prototype.slice.call(document.querySelectorAll('#valView')).forEach(function (el) { if (el !== host) el.parentNode.removeChild(el); });
    var asset = assetFor(p, a);
    window.naiMap.state.selectedId = asset.id;
    window.naiMap.state.index[asset.id] = asset;
    try { window.NAI_VAL.openForAsset(asset); } catch (e) { /* noop */ }
    var st = window.NAI_VAL.state;
    if (!st || !st.inp) return;
    var sec = sectorKey(p), rows = marketRows(p);
    function pick(k) { for (var i = 0; i < rows.length; i++) if (rows[i].k === k) return rows[i]; return null; }
    var ir = indivRent(p);
    var rent = ir ? { raw: ir.v, indiv: true, basis: ir.basis, v: ir.v } : pick('평당 임대료');
    var vac = pick('공실률'), cap = pick('Cap rate');
    if (rent && rent.indiv) st.inp.rent_per_py_month = Math.round(rent.raw);
    else if (rent) st.inp.rent_per_py_month = (sec === 'logistics') ? Math.round(rent.raw * 10000) : Math.round(rent.raw * 1000);
    if (vac) st.inp.vacancy_pct = vac.raw;
    if (cap) st.inp.exit_cap_pct = cap.raw;
    var d = calcOf(p, a).d;
    if (d && (isDevSite(p) || !(p && p.area))) st.inp.area_py = Math.round(d.effArea / PY);
    else if (p && p.area) st.inp.area_py = Number(p.area);
    st.inp.price_eok = (p && p.value) ? Number(p.value) : 0;
    st.inp.name = (p && p.name) || st.inp.name;
    /* 2026-12-24 — 렌트롤 실적이 있는 물건은 시장 가정 대신 임대면적 기준 실적 Effective 임대료·현행 공실로 채웁니다. */
    var mk0 = (window.JKCM_SCORE && window.JKCM_SCORE.marketOf) ? window.JKCM_SCORE.marketOf(p) : null;
    if (mk0 && mk0.actual) {
      st.inp.area_py = Number(mk0.areaPy);
      st.inp.rent_mode = 'pyeong';
      st.inp.rent_per_py_month = Number(mk0.rentWon);
      st.inp.vacancy_pct = Number(mk0.vacPct);
      st.inp.exit_cap_pct = Number(mk0.capPct);
      /* 2026-12-25 — 렌트롤에 실측 항목(렌트프리·인상률·기타수입·OPEX·CapEx·보증금)이 있으면
         시장 일괄 가정 대신 그 값으로 채웁니다(김포 고촌 KMTC — cm-score.js buildInp 과 같은 규칙). */
      var rrB = mk0.rr || null;
      if (rrB) {
        if (rrB.rfMonths != null) st.inp.rf_months = Number(rrB.rfMonths);
        if (rrB.growthPct != null) st.inp.rent_growth_pct = Number(rrB.growthPct);
        if (rrB.opex != null) st.inp.opex = Number(rrB.opex);
        if (rrB.opexGrowthPct != null) st.inp.opex_growth_pct = Number(rrB.opexGrowthPct);
        if (rrB.otherIncome != null) st.inp.other_income = Number(rrB.otherIncome);
        if (rrB.capexAnnual != null) st.inp.capex_annual = Number(rrB.capexAnnual);
        if (rrB.depositEok != null) st.inp.deposit_eok = Number(rrB.depositEok);
      }
    }
    var Bv = window.JKCM_BUY || null;
    st.inp.price_at = (p && p.buyAt) ? String(p.buyAt) : (Bv && Bv.whenOf ? (Bv.whenOf(p) || '') : '');
    st.inp.price_note = '';
    if (Bv && Bv.stakeOf(p)) {
      var sv = Bv.stakeOf(p);
      st.inp.price_note = '건물 전체 환산(추산) — 지분 ' + sv.pct + '% 매각 ' + nf(sv.price) + '억 기준';
    } else if (p && p.buyConf) {
      st.inp.price_note = String(p.buyConf);
    }
    st.inp.price_warn = Bv ? (Bv.stakeWarn(p) || Bv.scopeWarn(p) || '') : '';
    try { window.NAI_VAL.show(); } catch (e) { /* noop */ }
  }

  /* ─────────────── 6-1. 탭 안의 조작 ─────────────── */
  function today() {
    var d = new Date(), z = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
  }
  function activeTab(id) {
    var bar = document.getElementById('ana-' + id);
    if (!bar) return 'market';
    var on = bar.querySelector('.anabar button.on');
    if (!on) return 'market';
    var v = String(on.getAttribute('data-anatab') || '').split('|');
    return v[1] || 'market';
  }
  function refresh(p, a) {
    var tb = document.getElementById('anabody-' + (p && p.id));
    if (!tb) return;
    var tab = activeTab(p.id);
    tb.innerHTML = tabHTML(p, a, tab);
    bind(p, a);
  }
  function applyRent(p) {
    var id = p.id;
    function val(k) { var el = document.getElementById('ana' + k + '-' + id); return el ? String(el.value || '').trim() : ''; }
    var ov = overOf(id);
    ov.rent = Number(val('Rent')) > 0 ? String(Number(val('Rent'))) : '';
    ov.rentBasis = val('RentBasis') || '명목(호가)';
    ov.rentSrc = val('RentSrc');
    ov.at = today();
    OVER[id] = ov; overSave();
    refresh(p, CTX[id] || null);
  }
  function applyFar(p) {
    var id = p.id;
    function val(k) { var el = document.getElementById('ana' + k + '-' + id); return el ? String(el.value || '').trim() : ''; }
    var ov = overOf(id);
    ov.farAllowed = Number(String(val('FarAllow')).replace(/[^0-9.]/g, '')) > 0 ? Number(val('FarAllow').replace(/[^0-9.]/g, '')) : 0;
    ov.farAllowedSrc = val('FarAllowSrc');
    ov.farHotel = val('FarHotel') || '확인 필요';
    ov.at = today();
    OVER[id] = ov; overSave();
    refresh(p, CTX[id] || null);
  }
  function applyInputs(p) {
    var id = p.id;
    function val(k) { var el = document.getElementById('ana' + k + '-' + id); return el ? String(el.value || '').trim() : ''; }
    var ov = overOf(id);
    var site = Number(val('Site')), far = Number(val('Far')), bcr = Number(val('Bcr'));
    var zone = val('Zone');
    ov.sitePy = site > 0 ? site : 0;
    ov.zone = zone || '';
    ov.far = zone === 'custom' ? (far > 0 ? far : 0) : 0;
    ov.bcr = zone === 'custom' ? (bcr > 0 ? bcr : 0) : 0;
    ov.at = today();
    OVER[id] = ov; overSave();
    refresh(p, CTX[id] || null);
  }
  function bind(p, a) {
    var root = document.getElementById('ana-' + (p && p.id));
    if (!root || !p) return;
    Array.prototype.forEach.call(root.querySelectorAll('[data-anaact]'), function (b) {
      if (b.getAttribute('data-bound') === '1') return;   /* 같은 버튼에 두 번 붙이지 않습니다 */
      b.setAttribute('data-bound', '1');
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var k = b.getAttribute('data-anaact');
        if (k === 'mass') openMass(p, a);
        else if (k === 'case') openCase(p, a);
        else if (k === 'val') { showTabFor(p, 'val'); }
        else if (k === 'apply') applyInputs(p);
        else if (k === 'rentsave') applyRent(p);
        else if (k === 'farsave') applyFar(p);
        else if (k === 'doc') openDoc(p);
      });
    });
    /* 2026-12-28 지시 — 팀원(일반 모드·미리보기)도 밸류에이션·개략설계를 붙입니다. */
    var vh = root.querySelector('#valView');
    if (vh && vh.getAttribute('data-vmounted') !== '1') {
      vh.setAttribute('data-vmounted', '1');
      try { openVal(p, a); } catch (e) { /* noop */ }
    }
    /* 개략설계 탭 — 딜비릿지 화면을 그 자리에 붙입니다 */
    if (root.querySelector('#massInline')) { try { mountMassInline(p, a); } catch (e) { /* noop */ } }
  }
  /* 탭 전환은 app.js 가 합니다 — 같은 물건 상세의 탭 바를 직접 눌러 줍니다. */
  function showTabFor(p, tab) {
    if (ADMIN_ONLY_TABS[tab] && !isAdminMode()) return;
    var bar = document.getElementById('ana-' + (p && p.id));
    var b = bar && bar.querySelector('[data-anatab="' + (p.id) + '|' + tab + '"]');
    if (b) { b.click(); return; }
    if (window.JKCM_ANALYSIS && window.JKCM_ANALYSIS.showTab) window.JKCM_ANALYSIS.showTab(tab);
  }

  /* 이 화면은 상세를 다시 그릴 때마다 DOM을 새로 만듭니다 —
     새로 생긴 분석 탭 본문을 찾아 버튼·밸류에이션을 그 자리에서 연결합니다. */
  function ensureBound() {
    if (!window.JKCM) return;
    Array.prototype.forEach.call(document.querySelectorAll('[id^="ana-"]'), function (root) {
      var id = String(root.id || '').slice(4);
      if (!id) return;
      var p = propById(id);
      if (!p) return;
      var a = (window.JKCM_DATA && window.JKCM_DATA.assets) ? (window.JKCM_DATA.assets[id] || {}) : {};
      try { bind(p, a); } catch (e) { /* noop */ }
    });
  }
  function ensureSoon() {
    clearTimeout(ensureBound._t);
    ensureBound._t = setTimeout(ensureBound, 60);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensureSoon);
  else ensureSoon();
  document.addEventListener('hashchange', ensureSoon);
  if (window.MutationObserver) {
    try {
      new MutationObserver(ensureSoon).observe(document.body, { childList: true, subtree: true });
    } catch (e) { /* noop */ }
  }

  /* 자료 만들기 — 개략설계 탭에서 빼고 물건 상세 아래 줄(지도에서 보기 옆)로 옮겼습니다(2026-12-15).
     어느 화면에서든 [data-doc] 버튼 하나로 열립니다. */
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-doc]') : null;
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    var p = propById(b.getAttribute('data-doc'));
    if (p) { try { openDoc(p); } catch (x) { /* noop */ } }
  }, true);

  /* ─────────────── 7. 공개 API ─────────────── */
  var API = {
    TABS: TABS,
    isAdmin: isAdminMode,
    tabHTML: tabHTML,
    openMass: openMass,
    openCase: openCase,
    openVal: openVal,
    seed: seedOf,
    calc: calcOf,
    asset: assetFor,
    marketRows: marketRows,
    comps: compsOf,
    compsRank: compsRanked,
    bind: bind,
    showTabFor: showTabFor,
    refresh: refresh,
    sector: sectorKey,
    regionKey: regionKey,
    use: useOf,
    useLabel: function (k) { return USE_LABEL[k] || k; },
    showTab: null   /* app.js 가 물건 상세 탭 전환 함수를 꽂습니다 */
  };
  window.JKCM_ANALYSIS = API;
})();
