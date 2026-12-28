/* ═══════════════════════════════════════════════════════════════════════════
   JK 캐피탈마켓 — 티저·TM 탭 (assets/dev/cm-teaser.js · 2026-12-29)
   ---------------------------------------------------------------------------
   목적: 물건을 고르면 물건 DB 값으로 채운 티저(TEASER MEMORANDUM) / IM(INFORMATION
        MEMORANDUM) 초안이 바로 열려, 값을 고치고 인쇄(PDF)·Word(.docx)·본문 복사로
        바로 내보냅니다. 양식은 NAI Korea TM/Teaser 7장 구성을 하나로 통일한 것.
   원칙:
     · 블라인드 운영 — 문서·화면 어디에도 NAI Korea 표기·NAI 직원 연락처를 넣지 않는다.
       브랜드는 JK 캐피탈마켓, 담당은 권준오 상무(jk@naikorea.com · 010-7731-4316)만.
     · 자산 소개(사실) 항목만 싣는다 — 사업성·밸류에이션·투자포인트·활용 시나리오 없음.
     · 없는 값은 '미확보'로 표시하고 추정으로 채우지 않는다.
     · 고친 값은 이 브라우저 localStorage(jkcm:tm:v1)에 물건별로 자동 저장.
   라우트: #/tm (목록) · #/tm/<물건 id> (작성) · #/tm/sample-teaser · #/tm/sample-im
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var MISS = '미확보';
  var SKEY = 'jkcm:tm:v1';       /* 물건별 고친 값: { p: { id: { kind, f:{}, tb:{} } } } */
  var UKEY = 'jkcm:tm:ui:v1';    /* 목록 검색·필터 */
  var ST = { p: {} };
  var UI = { q: '', sec: 'ALL', limit: 60 };
  var HIST = {};                 /* 되돌리기 스택(메모리) */
  var CUR = null;                /* 현재 화면 문맥 */
  var SAVE_T = null, LAST_SAVE = '';

  try { var o0 = JSON.parse(localStorage.getItem(SKEY) || '{}'); if (o0 && o0.p && typeof o0.p === 'object') ST = o0; } catch (e) { /* noop */ }
  try { var u0 = JSON.parse(localStorage.getItem(UKEY) || '{}'); if (u0) { UI.q = u0.q || ''; UI.sec = u0.sec || 'ALL'; UI.limit = u0.limit || 60; } } catch (e) { /* noop */ }

  function save() { try { localStorage.setItem(SKEY, JSON.stringify(ST)); } catch (e) { /* noop */ } }
  function saveUI() { try { localStorage.setItem(UKEY, JSON.stringify(UI)); } catch (e) { /* noop */ } }

  /* ── 공통 유틸 ─────────────────────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function nf(n) { try { return Number(n || 0).toLocaleString('ko-KR'); } catch (e) { return String(n || 0); } }
  function clip(s, n) {
    var t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n - 1).trim() + '…' : t;
  }
  /* 블라인드 운영 — 문서에 NAI 표기가 나오지 않게 바꿉니다. */
  function cleanBrand(s) {
    var t = String(s == null ? '' : s);
    t = t.replace(/(^|[^A-Za-z0-9@])NAI\s*Korea\b/gi, '$1JK 캐피탈마켓');
    t = t.replace(/(^|[^A-Za-z0-9@])\bNAI\b\s*/g, '$1');
    return t.replace(/\s{2,}/g, ' ').trim();
  }
  function isMiss(v) { return String(v == null ? '' : v).trim() === MISS || String(v == null ? '' : v).trim() === ''; }
  function orMiss(v) { var t = String(v == null ? '' : v).trim(); return t ? t : MISS; }
  function pick() { for (var i = 0; i < arguments.length; i++) { var t = String(arguments[i] == null ? '' : arguments[i]).trim(); if (t && t !== MISS) return t; } return ''; }
  function rx1(s, re) { var m = String(s == null ? '' : s).match(re); return m ? String(m[1] != null ? m[1] : m[0]).trim() : ''; }
  var MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.'];
  function monthLabel() { var d = new Date(); return MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  function hhmm() { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function clone(x) { return JSON.parse(JSON.stringify(x == null ? null : x)); }

  /* ── 데이터 접근 ───────────────────────────────────────────────────────── */
  function PROPS() { return (window.JKCM && window.JKCM.props) || []; }
  var PMAP = null;
  function propOf(id) {
    if (!PMAP) { PMAP = {}; PROPS().forEach(function (p) { PMAP[p.id] = p; }); }
    return PMAP[id] || null;
  }
  function AX(id) { return (((window.JKCM_DATA || {}).assets) || {})[id] || {}; }
  function FM(id) {   /* facts 라벨 → 첫 값 */
    var x = AX(id), m = {}, fs = x.facts || [];
    for (var i = 0; i < fs.length; i++) { if (!(fs[i].l in m) && fs[i].v != null && String(fs[i].v).trim() !== '') m[fs[i].l] = cleanBrand(fs[i].v); }
    return m;
  }
  function COORD(id) { return (((window.JKCM_COORDS || {}).rows) || {})[id] || null; }
  function META() { return (window.JKCM || {}).meta || {}; }
  function zoneOf(p) { return (p.sec === '데이터센터' || p.sec === '골프') ? String(p.region || '') : String(p.zone || p.region || ''); }

  function floorFrom(p) {
    var t = [p.size, p.name, p.note].filter(Boolean).join(' ');
    var mm = t.match(/지하\s?\d+\s?층?\s*[~\-–]\s*지상\s?\d+\s?층/);
    if (mm) return mm[0];
    mm = t.match(/지상\s?\d+\s?층/); if (mm) return mm[0];
    mm = t.match(/B\d+\s?[\/~]\s?\d+F/); if (mm) return mm[0];
    return '';
  }
  function completeFrom(p) {
    var t = [p.size, p.note].filter(Boolean).join(' ');
    var mm = t.match(/\d{4}\s?[-.]\s?\d{1,2}\s?준공/);
    if (mm) return mm[0].replace(/\s+/g, ' ').replace(/(\d{4})\s?[-.]\s?(\d{1,2})/, '$1-$2');
    mm = t.match(/\d{4}\s?년?\s?준공/); if (mm) return mm[0];
    return '';
  }
  function pyFrom(s) { var m = String(s || '').match(/([\d,.]+)\s*평/); return m ? m[1] : ''; }

  function coordStr(id) {
    var c = COORD(id); if (!c || c.lat == null) return '';
    return String(c.lat) + ', ' + String(c.lng) + (c.g ? ' (' + c.g + ')' : '');
  }

  /* 임대 관련 값 — 물건 DB의 임대 텍스트(문장)에서 확인되는 값만 뽑습니다. 없으면 ''. */
  function leaseVals(p, F) {
    var leaseRaw = String(p.lease || '');
    /* '시장 임대료 가정'(렌트롤 미확인)처럼 임대 현황이 아닌 가정 문장은 임대 값으로 쓰지 않습니다. */
    var lease = /(시장\s*임대료\s*가정|렌트롤\s*미확인|가정\s*기준)/.test(leaseRaw) ? '' : leaseRaw;
    var fdat = [F['임대 현황'], F['임대료'], F['공실률'], F['임차인'], F['임대기간/WALE']].filter(Boolean).join(' · ');
    var both = [lease, fdat].filter(Boolean).join(' · ');
    var out = {};
    out.rate = pick(rx1(both, /임대율\s*(\d+(?:\.\d+)?\s*%)/), rx1(both, /임대\s*[\d,.]+\s*평[^()]{0,14}?\((\d+(?:\.\d+)?%)\)/));
    out.vac = pick(rx1(F['공실률'] || '', /공실\s*(\d+(?:\.\d+)?\s*%)/), rx1(both, /공실\s*(\d+(?:\.\d+)?\s*%)/));
    out.wale = pick(rx1(both, /WALE\s*([\d.]+\s*년(?:\s*\([^)]{0,14}\))?)/), rx1(F['임대기간/WALE'] || '', /^\s*([\d.]+\s*년(?:\s*\([^)]{0,14}\))?)/));
    out.period = pick(rx1(both, /(\d{4}[-.]\s?\d{1,2}[-.]\s?\d{1,2}\s*~\s*\d{4}[-.]\s?\d{1,2}[-.]\s?\d{1,2}(?:\s*\([^)]{0,24}\))?)/));
    out.rent = pick(rx1(both, /(?:명목|실효|Effective|Face)?\s?[\d,.]+\s?원\/평·월(?:\s*\([^()]{0,26}\))?/));
    out.dep = pick(rx1(both, /보증금\s*([\d,.]+\s*(?:원|억원?)(?:\s*\([^)]{0,20}\))?)/));
    out.annual = pick(rx1(both, /연\s*([\d,.]+\s*억(?:원)?)/));
    out.tenant = clip(pick(F['임차인'], rx1(lease, /임차인\s*([^·]{1,60})/), rx1(lease, /(?:단일\s*)?(전층\s*통임차[^·]{0,30})/)), 150);
    out.area = pick(rx1(both, /임대\s*(?:면적\s*)?([\d,.]+\s*평(?:\s*\([^)]{0,24}\))?)/));
    out.mgmt = pick(rx1(both, /관리비\s*([^·]{1,44})/));
    var tokens = [];
    var src = lease || F['임대 현황'] || '';
    if (src) tokens = String(src).split(/\s+·\s+/).map(function (t) { return clip(t, 130); }).filter(function (t) { return t.length > 2; });
    out.tokens = tokens;
    return out;
  }

  function buyStr(p, F) {
    if (p.buy != null && p.buy !== '') return nf(p.buy) + '억원' + (p.buyAt ? ' (' + p.buyAt + ' 매입)' : '') + (p.stakePct ? ' · 지분 ' + p.stakePct + '%' : '');
    if (p.value != null && /매입|취득/.test(String(p.basis || ''))) return nf(p.value) + '억원' + (p.basis ? ' (' + p.basis + ')' : '');
    return cleanBrand(pick(F['매입가'], F['매입가·취득원가'], F['취득가액'], F['매입가/추정가']));
  }

  function srcLine(p) {
    var s = cleanBrand(p.src || '');
    var parts = s.split(/\s+·\s+/).filter(function (x) { return x && x.length < 90; }).slice(0, 5);
    var out = parts.join(' · ');
    if (out.length > 230) out = out.slice(0, 228) + '…';
    var asof = META().asof ? (' · 기준 ' + META().asof) : '';
    return '* Source : ' + (out || '물건 DB') + asof + ' · JK 캐피탈마켓 정리';
  }

  /* 기본값(L = 물건 DB에서 자동으로 채우는 값) 한 벌 — 티저(t.)·IM(i.) 둘 다 만듭니다. */
  function baseVals(p) {
    var F = FM(p.id), x = AX(p.id);
    var gfa0 = pick(F['연면적'], p.size ? String(p.size).split(/\s+·\s+/)[0] : '', p.area ? nf(p.area) + '평' : '');
    var gfa = gfa0.replace(/^연면적\s*/, '');
    var b = {
      F: F, x: x,
      zone: zoneOf(p),
      name: p.name || '',
      sec: p.sec || '',
      where: p.where || '',
      owner: p.owner || '',
      size: p.size || '',
      gfa: gfa,
      site: pick(F['대지면적']),
      useZone: pick(F['용도지역']),
      floors: pick(F['층'], F['층수'], F['지상층수'], floorFrom(p)),
      complete: pick(F['매입/준공 시기'], F['준공'], F['준공년도'], completeFrom(p)),
      fund: pick(F['펀드/리츠'], F['소유·운용']),
      mat: (function () { var mm = p.mat || ''; if (!mm) return pick(F['펀드/임대 만기'], F['펀드/대출 만기']); if (!p.matType) return mm; return mm.indexOf('(') >= 0 ? mm : mm + ' (' + p.matType + ')'; })(),
      matShort: (function () { var mm = p.mat || ''; return String(mm).replace(/\s*\(.*\)\s*$/, ''); })(),
      buy: buyStr(p, F),
      status: p.status || '',
      asof: META().asof || '',
      areaPy: pyFrom(gfa0) || (p.area ? nf(p.area) : ''),
      cap: x.cap || {}
    };
    b.lease = leaseVals(p, F);
    return b;
  }

  function addS1(f, K, p, b) {   /* 01 자산 개요 — 티저·IM 공통 */
    var F = b.F;
    f[K + 's1.hl'] = [b.zone, b.sec, b.sec === '골프' ? (b.size || b.gfa) : b.gfa].filter(Boolean).join(' · ') || b.name;
    if (b.sec === '골프') {
      f[K + 's1.lead'] = '본 자산은 ' + orMiss(b.where) + '에 위치한 골프 자산' + (b.size ? '으로, ' + b.size.replace(/\s+·\s+/g, ', ') + ' 규모입니다.' : '입니다.');
    } else if (b.sec === '호텔') {
      var hs = pick(F['객실수'] ? (F['객실수'] + (F['성급'] ? ' · ' + F['성급'] : '')) : String(p.size || '').replace(/\s+·\s+/g, ', '));
      f[K + 's1.lead'] = '본 자산은 ' + orMiss(b.where) + '에 위치한 호텔 자산' + (hs ? '으로, ' + hs + ' 규모입니다.' : '입니다.');
    } else {
      f[K + 's1.lead'] = '본 자산은 ' + orMiss(b.where) + '에 위치한 ' + (b.sec || '부동산') + ' 자산' + (b.gfa ? '으로, 연면적 ' + b.gfa + ' 규모입니다.' : '입니다.');
    }
    f[K + 's1.t1v'] = orMiss(b.site); f[K + 's1.t1n'] = '';
    f[K + 's1.t2v'] = orMiss(b.gfa); f[K + 's1.t2n'] = b.floors || '';
    f[K + 's1.t3v'] = orMiss(b.useZone); f[K + 's1.t3n'] = F['용적률'] ? ('용적률 ' + F['용적률']) : '';
    f[K + 's1.t4v'] = orMiss(b.owner); f[K + 's1.t4n'] = p.mat ? ((p.matType ? p.matType + ' ' : '만기 ') + b.matShort) : b.fund;
    f[K + 's1.r.자산명'] = b.name || MISS;
    f[K + 's1.r.소재지'] = orMiss(b.where);
    f[K + 's1.r.용도 · 권역'] = [b.sec, b.zone].filter(Boolean).join(' · ') || MISS;
    f[K + 's1.r.용도지역'] = orMiss(b.useZone);
    f[K + 's1.r.규모 (층수)'] = orMiss(b.floors);
    f[K + 's1.r.연면적'] = orMiss(b.gfa);
    f[K + 's1.r.준공'] = orMiss(b.complete);
    f[K + 's1.r.소유 · 운용'] = orMiss(b.owner + (b.fund && b.fund !== b.owner ? ' (' + b.fund + ')' : ''));
    f[K + 's1.src'] = srcLine(p);
  }
  var S1_ROWS = ['자산명', '소재지', '용도 · 권역', '용도지역', '규모 (층수)', '연면적', '준공', '소유 · 운용'];

  function addLoc(f, K, p, b, im) {
    var F = b.F;
    f[K + 's2.hl'] = [b.where, b.zone].filter(Boolean).join(' · ') || b.name;
    f[K + 's2.lead'] = '소재지는 ' + orMiss(b.where) + '이며, 광역 권역은 ' + orMiss(b.zone) + '입니다.';
    f[K + 's2.r.소재지'] = orMiss(b.where);
    f[K + 's2.r.광역 권역'] = orMiss(b.zone);
    f[K + 's2.r.용도지역'] = orMiss(b.useZone);
    f[K + 's2.r.용적률'] = orMiss(F['용적률']);
    f[K + 's2.r.접도 도로'] = orMiss('');
    if (!im) f[K + 's2.r.좌표'] = orMiss(coordStr(p.id));
    f[K + 's2.src'] = srcLine(p);
  }
  var LOC_ROWS_T = ['소재지', '광역 권역', '용도지역', '용적률', '접도 도로', '좌표'];
  var LOC_ROWS_I = ['소재지', '광역 권역', '용도지역', '용적률', '접도 도로'];

  function addBld(f, tb, K, p, b, im) {
    var F = b.F;
    f[K + 's3.hl'] = b.sec === '골프' ? (b.size || b.gfa) : [b.floors || '층수 미확보', b.gfa ? '연면적 ' + b.gfa : ''].filter(Boolean).join(' · ');
    f[K + 's3.lead'] = '';
    f[K + 's3.r.연면적'] = orMiss(b.gfa);
    f[K + 's3.r.대지면적'] = orMiss(b.site);
    f[K + 's3.r.용적률'] = orMiss(F['용적률']);
    f[K + 's3.r.규모 (층수)'] = orMiss(b.floors);
    f[K + 's3.r.주용도'] = orMiss(pick(F['용도'], p.sec));
    f[K + 's3.r.준공'] = orMiss(b.complete);
    f[K + 's3.r.주차'] = orMiss(F['주차']);
    if (im) {
      f[K + 's3.r.건축면적'] = orMiss(F['건축면적']);
      f[K + 's3.r.건폐율'] = orMiss(F['건폐율']);
      f[K + 's3.r.주구조'] = orMiss(F['구조']);
      f[K + 's3.b0'] = '건물 스펙(층고·도크·기둥 간격·설비 등) 미확보 — 물건 DB에 기록 없음';
    }
    tb[K + 'g.floor'] = im
      ? [['지상', MISS, '', ''], ['지하', MISS, '', ''], ['합계', orMiss(b.areaPy), '', '']]
      : [['지상', MISS, ''], ['지하', MISS, ''], ['합계', orMiss(b.areaPy), '']];
    f[K + 's3.src'] = srcLine(p);
  }
  var BLD_ROWS_T = ['연면적', '대지면적', '용적률', '규모 (층수)', '주용도', '준공', '주차'];
  var BLD_ROWS_I = ['연면적', '대지면적', '건축면적', '건폐율', '용적률', '규모 (층수)', '주구조', '주차', '주용도', '준공'];
  var FLOOR_COLS_T = ['구분', '면적 (평)', '비고'];
  var FLOOR_COLS_I = ['층', '면적 (평)', '용도', '비고'];
  var ACCESS_COLS = ['구분', '거리', '소요시간'];

  function addLease(f, K, p, b, im) {
    var L = b.lease;
    f[K + 's4.hl'] = [L.rate ? '임대율 ' + L.rate : '', L.wale ? 'WALE ' + L.wale : ''].filter(Boolean).join(' · ') || '임대 현황 미확보';
    f[K + 's4.lead'] = '';
    f[K + 's4.r.주요 임차인'] = orMiss(L.tenant);
    f[K + 's4.r.임대율'] = orMiss(L.rate);
    f[K + 's4.r.공실률'] = orMiss(L.vac);
    f[K + 's4.r.WALE'] = orMiss(L.wale);
    f[K + 's4.r.계약기간'] = orMiss(L.period);
    f[K + 's4.r.임대료'] = orMiss(L.rent);
    f[K + 's4.r.임대보증금'] = orMiss(L.dep ? (L.dep.indexOf('원') >= 0 ? L.dep : L.dep + '원') : '');
    f[K + 's4.r.연 임대료'] = orMiss(L.annual ? (L.annual.indexOf('원') >= 0 ? L.annual : L.annual + '원') : '');
    if (im) {
      f[K + 's4.r.임대 면적'] = orMiss(L.area);
      f[K + 's4.r.관리비'] = orMiss(L.mgmt);
    }
    var toks = (L.tokens || []).slice(0, im ? 7 : 5);
    if (!toks.length) toks = ['임대차 조건 미확보 — 물건 DB에 임대 기록 없음'];
    for (var i = 0; i < toks.length; i++) f[K + 's4.b' + i] = toks[i];
    /* 토큰이 줄어든 경우를 위해 최대 개수만큼 빈 칸을 두지 않고, 렌더는 f에 있는 키만 씁니다. */
    f[K + 's4.bn'] = String(toks.length);
    f[K + 's4.src'] = srcLine(p);
  }
  var LEASE_ROWS_T = ['주요 임차인', '임대율', '공실률', 'WALE', '계약기간', '임대료', '임대보증금', '연 임대료'];
  var LEASE_ROWS_I = ['주요 임차인', '임대 면적', '임대율', '공실률', 'WALE', '계약기간', '임대료', '임대보증금', '연 임대료', '관리비'];

  var NOTICE4 = [
    '본 자료는 매도인·운용사 제공 자료와 공개자료를 정리한 자산 소개 자료로, 투자 권유가 아님',
    '기재된 수치의 기준일은 각 장 각주에 표기하며, 확인되지 않은 항목은 ‘미확보’로 표기함',
    '실사·권리분석 결과에 따라 기재 내용이 달라질 수 있음 — 등기부·건축물대장 확인 필요',
    '본 자료는 사전 동의 없이 제3자에게 배포할 수 없음'
  ];

  function addOwnT(f, K, p, b) {   /* 05 소유·거래 여건 · 유의사항 (티저) */
    f[K + 's5.hl'] = [b.owner, p.mat ? '만기 ' + b.matShort : (b.mat ? '만기 ' + b.mat : '')].filter(Boolean).join(' · ') || '소유·거래 여건';
    f[K + 's5.lead'] = '';
    f[K + 's5.r.소유 · 운용'] = orMiss(b.owner);
    f[K + 's5.r.펀드 · 리츠'] = orMiss(b.fund);
    f[K + 's5.r.만기'] = orMiss(b.mat);
    f[K + 's5.r.매입가'] = orMiss(b.buy);
    f[K + 's5.r.거래 현황'] = orMiss(b.status);
    f[K + 's5.r.자료 기준일'] = orMiss(b.asof);
    for (var i = 0; i < NOTICE4.length; i++) f[K + 's5.b' + i] = NOTICE4[i];
    f[K + 's5.bn'] = String(NOTICE4.length);
    f[K + 's5.src'] = srcLine(p);
  }
  var OWN_ROWS_T = ['소유 · 운용', '펀드 · 리츠', '만기', '매입가', '거래 현황', '자료 기준일'];

  function addOwnI(f, K, p, b) {   /* 05 소유·권리·거래 여건 (IM) */
    var c = b.cap || {};
    f[K + 's5.hl'] = [b.owner, p.mat ? '만기 ' + b.matShort : (b.mat ? '만기 ' + b.mat : '')].filter(Boolean).join(' · ') || '소유·권리·거래 여건';
    f[K + 's5.lead'] = '';
    f[K + 's5.r.소유 · 운용'] = orMiss(b.owner);
    f[K + 's5.r.펀드 · 리츠'] = orMiss(b.fund);
    f[K + 's5.r.만기'] = orMiss(b.mat);
    f[K + 's5.r.매입가'] = orMiss(b.buy);
    f[K + 's5.r.매입시기'] = orMiss(p.buyAt, b.F['매입시기']);
    f[K + 's5.r.자금구조 (참고)'] = orMiss(clip(pick(c.txt, b.F['자본구조']), 170));
    f[K + 's5.r.LTV'] = orMiss(c.ltv);
    f[K + 's5.r.금리'] = orMiss(c.rate);
    f[K + 's5.r.대출 만기'] = orMiss(c.mat);
    f[K + 's5.r.거래 현황'] = orMiss(b.status);
    f[K + 's5.b0'] = '권리관계(등기부·근저당)·임대차계약서 원문은 실사(데이터룸) 후 확인 필요';
    f[K + 's5.b1'] = '자금구조는 물건 DB 기록 기준이며, 대출 조건·만기는 대주 확인 필요';
    f[K + 's5.b2'] = '면적·용도지역은 건축물대장·토지이용계획 확인서 기준 확인 필요';
    f[K + 's5.bn'] = '3';
    f[K + 's5.src'] = srcLine(p);
  }
  var OWN_ROWS_I = ['소유 · 운용', '펀드 · 리츠', '만기', '매입가', '매입시기', '자금구조 (참고)', 'LTV', '금리', '대출 만기', '거래 현황'];

  var NOTICE7 = [
    '본 자료는 자산 소개 목적의 정보 제공 자료이며, 투자 권유·청약 권유가 아님',
    '기재된 수치와 사실은 매도인·운용사 제공 자료 및 공개자료에 기반하며, 기준일은 각 장 각주에 표기함',
    '확인되지 않은 항목은 ‘미확보’로 표기했으며, 추정치로 채우지 않음',
    '면적·권리관계·인허가 사항은 실사 및 등기부·건축물대장·토지이용계획 확인서로 최종 확인 필요',
    '실사 결과, 매도인 사정, 시장 여건에 따라 내용이 변경되거나 거래가 중단될 수 있음',
    '본 자료의 전부 또는 일부를 사전 서면 동의 없이 복제·배포·공개할 수 없음',
    '본 자료 수령자는 비밀유지 의무를 부담하며, 자료 열람 목적 외 사용할 수 없음'
  ];
  function addNoticeI(f, K) {
    f[K + 's6.hl'] = '본 자료 이용 시 유의사항';
    f[K + 's6.lead'] = '';
    for (var i = 0; i < NOTICE7.length; i++) f[K + 's6.b' + i] = NOTICE7[i];
    f[K + 's6.bn'] = String(NOTICE7.length);
  }

  function addCover(f, K, p, b, im) {
    f[K + 'cv.kicker'] = im ? 'INFORMATION MEMORANDUM' : 'PROPERTY INTRODUCTION · TEASER MEMORANDUM';
    f[K + 'cv.name'] = b.name || MISS;
    f[K + 'cv.sub'] = [(b.zone ? b.zone + ' ' : '') + b.sec, b.gfa].filter(Boolean).join(' · ') || b.name;
    f[K + 'cv.where'] = orMiss(b.where);
    f[K + 'cv.zone'] = orMiss(b.useZone);
    f[K + 'cv.conf'] = 'CONFIDENTIAL · JK 캐피탈마켓';
    f[K + 'cv.cm'] = 'Capital Markets · Advisory';
    f[K + 'cv.date'] = monthLabel();
  }
  function addContact(f, K) {
    f[K + 'ct.hl'] = '본 자료에 대한 문의는 아래 담당자에게 연락 주시기 바랍니다.';
    f[K + 'ct.name'] = '권준오 상무';
    f[K + 'ct.phone'] = 'M. 010-7731-4316';
    f[K + 'ct.mail'] = 'E. jk@naikorea.com';
    f[K + 'ct.note'] = '본 자료는 자산 소개 목적의 정보 제공 자료로, 투자 권유가 아닙니다. 기재된 수치와 사실은 기준일 현재 확인된 내용이며, 실사 및 권리관계 확인 결과에 따라 달라질 수 있습니다. 확인되지 않은 항목은 ‘미확보’로 표기했습니다.';
    f[K + 'ct.src'] = 'JK 캐피탈마켓 · Capital Markets · Advisory — 본 자료는 사전 동의 없이 제3자에게 배포할 수 없습니다.';
  }

  /* 물건 → 기본값 전체 (티저 t. / IM i.) */
  function defaultsFor(p) {
    var b = baseVals(p), f = {}, tb = {};
    addCover(f, 't.', p, b, false); addCover(f, 'i.', p, b, true);
    addS1(f, 't.', p, b); addS1(f, 'i.', p, b);
    addLoc(f, 't.', p, b, false); addLoc(f, 'i.', p, b, true);
    addBld(f, tb, 't.', p, b, false); addBld(f, tb, 'i.', p, b, true);
    addLease(f, 't.', p, b, false); addLease(f, 'i.', p, b, true);
    addOwnT(f, 't.', p, b); addOwnI(f, 'i.', p, b);
    addNoticeI(f, 'i.');
    addContact(f, 't.'); addContact(f, 'i.');
    tb['i.g.access'] = [['지하철역', MISS, MISS], ['고속도로 IC', MISS, MISS], ['공항', MISS, MISS]];
    tb['t.g.access'] = [['지하철역', MISS, MISS], ['고속도로 IC', MISS, MISS], ['공항', MISS, MISS]];
    /* 블라인드 — 모든 기본 문구에서 NAI 표기 제거 */
    Object.keys(f).forEach(function (k) { f[k] = cleanBrand(f[k]); });
    Object.keys(tb).forEach(function (k) { tb[k] = tb[k].map(function (r) { return r.map(cleanBrand); }); });
    return { f: f, tb: tb, b: b };
  }

  /* ── 문서 모형(pages/blocks) ────────────────────────────────────────────── */
  var SEC_T = [
    { k: 's1', no: '01', title: '자산 개요', en: 'ASSET OVERVIEW' },
    { k: 's2', no: '02', title: '입지 · 교통', en: 'LOCATION & ACCESS' },
    { k: 's3', no: '03', title: '건물 · 면적', en: 'BUILDING & AREA' },
    { k: 's4', no: '04', title: '임대 현황', en: 'LEASE STATUS' },
    { k: 's5', no: '05', title: '소유 · 거래 여건 · 유의사항', en: 'OWNERSHIP, DEAL & NOTICE' }
  ];
  var SEC_I = [
    { k: 's1', no: '01', title: '자산 개요', en: 'ASSET OVERVIEW' },
    { k: 's2', no: '02', title: '입지 · 광역 접근성', en: 'LOCATION & REGIONAL ACCESS' },
    { k: 's3', no: '03', title: '건물 스펙 · 층별 면적', en: 'BUILDING SPEC & FLOOR AREA' },
    { k: 's4', no: '04', title: '임대차 현황', en: 'LEASE STATUS' },
    { k: 's5', no: '05', title: '소유 · 권리 · 거래 여건', en: 'OWNERSHIP, RIGHTS & DEAL' },
    { k: 's6', no: '06', title: '유의사항', en: 'NOTICE' }
  ];

  function kvRows(labels, f, K, sec) {
    return labels.map(function (l) {
      var k = K + sec + '.r.' + l;
      return { l: l, k: k, v: f[k] != null ? f[k] : '' };
    });
  }
  function bulItems(f, K, sec, n) {
    var n2 = f[K + sec + '.bn'] != null ? Number(f[K + sec + '.bn']) : n;
    var out = [];
    for (var i = 0; i < Math.max(n2, 1); i++) out.push({ k: K + sec + '.b' + i, v: f[K + sec + '.b' + i] != null ? f[K + sec + '.b' + i] : '' });
    return out;
  }
  function tileBlock(f, K, sec) {
    var L = ['대지면적', '연면적', '용도지역', '소유·운용'];
    var items = [];
    for (var i = 1; i <= 4; i++) items.push({
      l: L[i - 1], k: K + sec + '.t' + i + 'v', v: f[K + sec + '.t' + i + 'v'] != null ? f[K + sec + '.t' + i + 'v'] : '',
      kn: K + sec + '.t' + i + 'n', n: f[K + sec + '.t' + i + 'n'] != null ? f[K + sec + '.t' + i + 'n'] : ''
    });
    return { t: 'tiles', items: items };
  }
  function gridBlock(tb, K, key, cap, unit, cols, totalIdx) {
    var tk = K + key;
    return { t: 'grid', tk: tk, cap: cap, unit: unit, cols: cols, rows: tb[tk] || [], total: totalIdx };
  }

  /* 티저·IM 문서 모형 만들기 (f = 기본값+고친값, tb = 표 값) */
  function buildModel(kind, f, tb, opt) {
    opt = opt || {};
    var isIm = kind === 'im';
    var K = isIm ? 'i.' : 't.';
    var secs = isIm ? SEC_I : SEC_T;
    var docLabel = isIm ? 'Information Memorandum' : 'Teaser Memorandum';
    var name = f[K + 'cv.name'] || '';
    var pages = [];
    var pgNo = 1;

    pages.push({ type: 'cover', pageNo: pgNo++, K: K, sample: !!opt.sample });
    if (isIm) {
      var toc = secs.map(function (s, i) { return { no: s.no, title: s.title, en: s.en, page: 3 + i }; });
      toc.push({ no: '', title: '담당 연락처', en: 'CONTACT', page: 3 + secs.length });
      pages.push({ type: 'toc', pageNo: pgNo++, items: toc, sample: !!opt.sample });
    }

    secs.forEach(function (s) {
      var blocks = [];
      var sec = s.k;
      blocks.push({ t: 'hl', k: K + sec + '.hl', v: f[K + sec + '.hl'] || '' });
      blocks.push({ t: 'lead', k: K + sec + '.lead', v: f[K + sec + '.lead'] || '' });

      if (sec === 's1') {
        blocks.push(tileBlock(f, K, sec));
        blocks.push({ t: 'kv', rows: kvRows(S1_ROWS, f, K, sec) });
      } else if (sec === 's2') {
        blocks.push({ t: 'kv', rows: kvRows(isIm ? LOC_ROWS_I : LOC_ROWS_T, f, K, sec) });
        blocks.push(gridBlock(tb, K, 'g.access', '광역 접근성', '거리 · 소요시간', ACCESS_COLS, -1));
      } else if (sec === 's3') {
        blocks.push({ t: 'kv', rows: kvRows(isIm ? BLD_ROWS_I : BLD_ROWS_T, f, K, sec) });
        blocks.push(gridBlock(tb, K, 'g.floor', '층별 면적', '(단위: 평)', isIm ? FLOOR_COLS_I : FLOOR_COLS_T, -1));
        if (isIm) blocks.push({ t: 'sub', l: '건물 특징' });
        if (isIm) blocks.push({ t: 'bul', items: bulItems(f, K, sec, 1) });
      } else if (sec === 's4') {
        blocks.push({ t: 'kv', rows: kvRows(isIm ? LEASE_ROWS_I : LEASE_ROWS_T, f, K, sec) });
        blocks.push({ t: 'sub', l: '임대차 상세' });
        blocks.push({ t: 'bul', items: bulItems(f, K, sec, isIm ? 7 : 5) });
      } else if (sec === 's5') {
        blocks.push({ t: 'kv', rows: kvRows(isIm ? OWN_ROWS_I : OWN_ROWS_T, f, K, sec) });
        blocks.push({ t: 'sub', l: '유의사항' });
        blocks.push({ t: 'bul', items: bulItems(f, K, sec, isIm ? 3 : 4) });
      } else if (sec === 's6') {
        blocks.push({ t: 'bul', items: bulItems(f, K, sec, 7) });
      }
      blocks.push({ t: 'src', k: K + sec + '.src', v: f[K + sec + '.src'] || '' });
      pages.push({ type: 'sec', no: s.no, title: s.title, en: s.en, pageNo: pgNo++, blocks: blocks, sample: !!opt.sample });
    });

    /* 마지막 — 담당 연락처 */
    var cblocks = [
      { t: 'hl', k: K + 'ct.hl', v: f[K + 'ct.hl'] || '' },
      { t: 'contact', kName: K + 'ct.name', name: f[K + 'ct.name'] || '', kPhone: K + 'ct.phone', phone: f[K + 'ct.phone'] || '', kMail: K + 'ct.mail', mail: f[K + 'ct.mail'] || '' },
      { t: 'sub', l: '자료 이용 유의사항' },
      { t: 'disclaim', k: K + 'ct.note', v: f[K + 'ct.note'] || '' },
      { t: 'src', k: K + 'ct.src', v: f[K + 'ct.src'] || '' }
    ];
    pages.push({ type: 'contact', no: '', title: '담당 연락처', en: 'CONTACT', pageNo: pgNo++, blocks: cblocks, sample: !!opt.sample });

    return {
      kind: kind, K: K, id: opt.id || '', sample: !!opt.sample, docLabel: docLabel, name: name, f: f, tb: tb, pages: pages,
      code: 'JKCM_TM_' + (opt.id || 'sample') + '_' + kind,
      title: name + ' — ' + (kind === 'im' ? 'Information Memorandum' : 'Teaser Memorandum')
    };
  }

  /* ── 문서 HTML (화면·인쇄 공용) ───────────────────────────────────────── */
  var NUM_RE = /^[\d,.\-~%]+$/;
  function att(editable, k, ph) {
    if (!editable) return '';
    return ' data-tk="' + esc(k) + '" contenteditable="true" spellcheck="false" data-ph="' + esc(ph || '') + '"';
  }
  function sampleBar() { return '<div class="tmp-sbar">SAMPLE — 가상 자산과 예시 수치로 쓴 양식 견본입니다 (실제 자산·시세와 무관)</div>'; }
  function footHTML(doc, pg) {
    return '<div class="tmp-foot"><span><b>' + esc(doc.name) + '</b> ' + esc(doc.docLabel) + (doc.sample ? ' · SAMPLE' : '') +
      '</span><span>' + pg.pageNo + '</span></div>';
  }
  function gridHTML(b, editable) {
    var cols = b.cols || [], W = cols.length;
    var h = '<div class="tmp-cap">' + esc(b.cap) + (b.unit ? '<span class="u">' + esc(b.unit) + '</span>' : '') + '</div>';
    h += '<table class="tmp-grid"><thead><tr>' + cols.map(function (c, i) {
      return '<th' + ((i > 0 && /평|면적|거리|소요/.test(c)) ? ' class="num"' : '') + '>' + esc(c) + '</th>';
    }).join('') + (editable ? '<th class="xcol"></th>' : '') + '</tr></thead><tbody>';
    (b.rows || []).forEach(function (r, ri) {
      var isTot = (b.total === ri) || /^(합계|계|소계)$/.test(String(r[0] == null ? '' : r[0]).trim());
      h += '<tr' + (isTot ? ' class="tot"' : '') + '>';
      for (var ci = 0; ci < W; ci++) {
        var c = r[ci] == null ? '' : String(r[ci]);
        var cls = (c === MISS ? 'miss ' : '') + (NUM_RE.test(c.trim()) && c.trim() !== '' ? 'num' : '');
        if (editable) h += '<td class="' + cls.trim() + '" data-tb="' + esc(b.tk) + '" data-r="' + ri + '" data-c="' + ci + '" contenteditable="true" spellcheck="false" data-ph="—">' + esc(c) + '</td>';
        else h += '<td class="' + cls.trim() + '">' + esc(c) + '</td>';
      }
      if (editable) h += '<td class="xcol"><button type="button" class="tmp-rowdel" data-tmk-delrow="' + esc(b.tk) + '|' + ri + '" title="이 행 삭제">×</button></td>';
      h += '</tr>';
    });
    h += '</tbody></table>';
    if (editable) h += '<button type="button" class="tmp-addrow" data-tmk-addrow="' + esc(b.tk) + '">＋ 행 추가</button>';
    return h;
  }
  function blocksHTML(blocks, editable) {
    var h = '';
    blocks.forEach(function (b) {
      if (b.t === 'hl') {
        h += '<h2 class="tmp-hl' + (b.v === MISS ? ' miss' : '') + '"' + att(editable, b.k, '헤드라인 1문장') + '>' + esc(b.v) + '</h2>';
      } else if (b.t === 'lead') {
        h += '<div class="tmp-lead"' + att(editable, b.k, '도입 문장 — 비워 둘 수 있음') + '>' + esc(b.v) + '</div>';
      } else if (b.t === 'sub') {
        h += '<div class="tmp-sub">' + esc(b.l) + '</div>';
      } else if (b.t === 'tiles') {
        h += '<div class="tmp-tiles">' + b.items.map(function (it) {
          return '<div class="tmp-tile"><div class="tl">' + esc(it.l) + '</div>' +
            '<div class="tv' + (it.v === MISS ? ' miss' : '') + '"' + att(editable, it.k, '—') + '>' + esc(it.v) + '</div>' +
            '<div class="tn"' + att(editable, it.kn, '') + '>' + esc(it.n || '') + '</div></div>';
        }).join('') + '</div>';
      } else if (b.t === 'kv') {
        h += '<table class="tmp-kv"><tbody>' + b.rows.map(function (r) {
          return '<tr><th>' + esc(r.l) + '</th><td class="' + (r.v === MISS ? 'miss' : '') + '"' + att(editable, r.k, '—') + '>' + esc(r.v) + '</td></tr>';
        }).join('') + '</tbody></table>';
      } else if (b.t === 'grid') {
        h += gridHTML(b, editable);
      } else if (b.t === 'bul') {
        h += '<ul class="tmp-bul">' + b.items.map(function (it) {
          return '<li' + att(editable, it.k, '') + '>' + esc(it.v) + '</li>';
        }).join('') + '</ul>';
      } else if (b.t === 'note') {
        h += '<p class="tmp-note"' + att(editable, b.k, '') + '>' + esc(b.v) + '</p>';
      } else if (b.t === 'disclaim') {
        h += '<div class="tmp-disclaim"' + att(editable, b.k, '') + '>' + esc(b.v) + '</div>';
      } else if (b.t === 'contact') {
        h += '<div class="tmp-contact"><div class="c-l">CONTACT</div><div class="c-co">JK 캐피탈마켓</div>' +
          '<div class="c-nm"' + att(editable, b.kName, '성명') + '>' + esc(b.name) + '</div>' +
          '<div class="c-ln"' + att(editable, b.kPhone, '전화') + '>' + esc(b.phone) + '</div>' +
          '<div class="c-ln"' + att(editable, b.kMail, '이메일') + '>' + esc(b.mail) + '</div>' +
          '<div class="c-ln2">Capital Markets · Advisory</div></div>';
      } else if (b.t === 'src') {
        h += '<div class="tmp-src"' + att(editable, b.k, '출처') + '>' + esc(b.v) + '</div>';
      }
    });
    return h;
  }
  function coverHTML(pg, doc, editable) {
    var f = doc.f, K = pg.K;
    return '<section class="tmp-page tmp-cover">' + (pg.sample ? '<div class="cv-sample">SAMPLE · 예시 수치</div>' : '') +
      '<div class="cv-brand">JK <b>CAPITAL MARKETS</b></div>' +
      '<div class="cv-top"' + att(editable, K + 'cv.kicker', '') + '>' + esc(f[K + 'cv.kicker'] || '') + '</div>' +
      '<h1' + att(editable, K + 'cv.name', '자산명') + '>' + esc(f[K + 'cv.name'] || '') + '</h1>' +
      '<div class="cv-sub"' + att(editable, K + 'cv.sub', '한 줄 요약') + '>' + esc(f[K + 'cv.sub'] || '') + '</div>' +
      '<div class="cv-rule"></div>' +
      '<div class="cv-where"' + att(editable, K + 'cv.where', '소재지') + '>' + esc(f[K + 'cv.where'] || '') + '</div>' +
      '<div class="cv-zone"' + att(editable, K + 'cv.zone', '용도지역') + '>' + esc(f[K + 'cv.zone'] || '') + '</div>' +
      '<div class="cv-bot"><b' + att(editable, K + 'cv.conf', '') + '>' + esc(f[K + 'cv.conf'] || '') + '</b><br>' +
      '<span' + att(editable, K + 'cv.cm', '') + '>' + esc(f[K + 'cv.cm'] || '') + '</span><br>' +
      '<span' + att(editable, K + 'cv.date', '') + '>' + esc(f[K + 'cv.date'] || '') + '</span></div></section>';
  }
  function tocHTML(pg, doc) {
    return '<section class="tmp-page"><div class="tmp-body"><div class="tmp-flow">' + (pg.sample ? sampleBar() : '') +
      '<header class="tmp-h"><span class="ttl">목차</span><span class="en">CONTENTS</span></header>' +
      '<h2 class="tmp-hl">Contents</h2>' +
      '<div class="tmp-toc">' + pg.items.map(function (it) {
        return '<div class="row"><span class="n">' + esc(it.no) + '</span><span class="t">' + esc(it.title) + '</span>' +
          '<span class="e">' + esc(it.en) + '</span><span class="dot"></span><span class="p">' + it.page + '</span></div>';
      }).join('') + '</div></div></div>' + footHTML(doc, pg) + '</section>';
  }
  function secPageHTML(pg, doc, editable) {
    var h = '<section class="tmp-page">' + (pg.sample ? '' : '') + '<div class="tmp-body"><div class="tmp-flow">' + (pg.sample ? sampleBar() : '') +
      '<header class="tmp-h">' + (pg.no ? '<span class="no">' + esc(pg.no) + '</span>' : '') + '<span class="ttl">' + esc(pg.title) + '</span>' +
      '<span class="en">' + esc(pg.en) + '</span></header>' + blocksHTML(pg.blocks, editable) + '</div></div>' + footHTML(doc, pg) + '</section>';
    return h;
  }
  function docHTML(doc, editable) {
    return '<div class="tmp-doc" data-kind-of-doc="' + esc(doc.kind) + '">' + doc.pages.map(function (pg) {
      if (pg.type === 'cover') return coverHTML(pg, doc, editable);
      if (pg.type === 'toc') return tocHTML(pg, doc);
      return secPageHTML(pg, doc, editable);
    }).join('') + '</div>';
  }

  /* ── 본문 텍스트(복사용) ───────────────────────────────────────────────── */
  function plainText(doc) {
    var out = [], f = doc.f, K = doc.K;
    out.push('[' + (doc.kind === 'im' ? 'INFORMATION MEMORANDUM' : 'TEASER MEMORANDUM') + ']');
    out.push(f[K + 'cv.name'] || '');
    out.push(f[K + 'cv.sub'] || '');
    out.push(f[K + 'cv.where'] || '');
    out.push(f[K + 'cv.zone'] || '');
    out.push((f[K + 'cv.conf'] || '') + ' · ' + (f[K + 'cv.cm'] || '') + ' · ' + (f[K + 'cv.date'] || ''));
    doc.pages.forEach(function (pg) {
      if (pg.type === 'cover') return;
      out.push('');
      if (pg.type === 'toc') {
        out.push('[목차]');
        pg.items.forEach(function (it) { out.push((it.no ? it.no + ' ' : '') + it.title + ' ... ' + it.page); });
        return;
      }
      out.push((pg.no ? pg.no + ' ' : '') + pg.title);
      pg.blocks.forEach(function (b) {
        if (b.t === 'hl') out.push(b.v);
        else if (b.t === 'lead') { if (b.v) out.push(b.v); }
        else if (b.t === 'sub') out.push('— ' + b.l);
        else if (b.t === 'tiles') b.items.forEach(function (it) { out.push('· ' + it.l + ': ' + it.v + (it.n ? ' (' + it.n + ')' : '')); });
        else if (b.t === 'kv') b.rows.forEach(function (r) { out.push('- ' + r.l + ': ' + r.v); });
        else if (b.t === 'grid') {
          out.push('[' + b.cap + (b.unit ? ' ' + b.unit : '') + ']');
          b.rows.forEach(function (r) { out.push((b.cols || []).map(function (c, i) { return (r[i] == null ? '' : r[i]); }).join(' | ')); });
        }
        else if (b.t === 'bul') b.items.forEach(function (it) { out.push('• ' + it.v); });
        else if (b.t === 'note' || b.t === 'disclaim') out.push(b.v);
        else if (b.t === 'contact') { out.push('CONTACT · JK 캐피탈마켓'); out.push(b.name); out.push(b.phone); out.push(b.mail); }
        else if (b.t === 'src') out.push(b.v);
      });
    });
    return out.join('\n');
  }

  /* ── Word(.docx) — 외부 라이브러리 없이 OOXML zip(무압축) ──────────────── */
  function crc32(str) {
    var tbl = crc32.t || (crc32.t = (function () {
      var t = [], c, n, k;
      for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
      return t;
    })());
    var c = 0xFFFFFFFF, bytes = new TextEncoder().encode(str);
    for (var i = 0; i < bytes.length; i++) c = tbl[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zipStore(files) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    function u16(n) { return [n & 255, (n >>> 8) & 255]; }
    function u32(n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }
    files.forEach(function (f) {
      var d = enc.encode(f.data), nm = enc.encode(f.name), crc = crc32(f.data);
      var head = [].concat([0x50, 0x4B, 3, 4], u16(20), u16(0), u16(0), u16(0), u16(0),
        u32(crc), u32(d.length), u32(d.length), u16(nm.length), u16(0));
      parts.push(new Uint8Array(head), nm, d);
      central.push({ nm: nm, crc: crc, len: d.length, off: off });
      off += head.length + nm.length + d.length;
    });
    var cd = [], cdStart = off, cdLen = 0;
    central.forEach(function (c) {
      var e = [].concat([0x50, 0x4B, 1, 2], u16(20), u16(20), u16(0), u16(0), u16(0), u16(0),
        u32(c.crc), u32(c.len), u32(c.len), u16(c.nm.length), u16(0), u16(0), u16(0), u16(0),
        u32(0), u32(c.off));
      cd.push(new Uint8Array(e), c.nm); cdLen += e.length + c.nm.length;
    });
    var end = new Uint8Array([].concat([0x50, 0x4B, 5, 6], u16(0), u16(0), u16(central.length), u16(central.length),
      u32(cdLen), u32(cdStart), u16(0)));
    return new Blob(parts.concat(cd, [end]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  function xesc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function wfnt() { return '<w:rFonts w:ascii="\uB9D1\uC740 \uACE0\uB515" w:hAnsi="\uB9D1\uC740 \uACE0\uB515" w:eastAsia="\uB9D1\uC740 \uACE0\uB515"/>'; }
  function wp(text, o) {
    o = o || {};
    var sz = o.size || 19;
    var rpr = '<w:rPr>' + (o.b ? '<w:b/>' : '') + '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/>' +
      (o.color ? '<w:color w:val="' + o.color + '"/>' : '') + wfnt() + '</w:rPr>';
    var ppr = '<w:pPr><w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 50 : o.after) + '" w:line="' + (o.line || 276) + '" w:lineRule="auto"/>' +
      (o.align ? '<w:jc w:val="' + o.align + '"/>' : '') + '</w:pPr>';
    return '<w:p>' + ppr + '<w:r>' + rpr + '<w:t xml:space="preserve">' + xesc(text) + '</w:t></w:r></w:p>';
  }
  function wcell(t, w, bold, fill, color) {
    return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + fill + '"/>' : '') +
      '<w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:before="20" w:after="20" w:line="260" w:lineRule="auto"/></w:pPr>' +
      '<w:r><w:rPr>' + (bold ? '<w:b/>' : '') + '<w:sz w:val="17"/><w:szCs w:val="17"/>' +
      (color ? '<w:color w:val="' + color + '"/>' : '') + wfnt() + '</w:rPr><w:t xml:space="preserve">' + xesc(t) + '</w:t></w:r></w:p></w:tc>';
  }
  function wtbl(o) {
    var rows = o.rows || [], n = rows.length ? rows[0].length : (o.head ? o.head.length : 1);
    var W = o.widths || (function () { var w = [], per = Math.floor(9600 / n); for (var i = 0; i < n; i++) w.push(i === n - 1 ? 9600 - per * (n - 1) : per); return w; })();
    var h = '<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="9600" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>' +
      ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (s) { return '<w:' + s + ' w:val="single" w:sz="4" w:color="D7D1C3"/>'; }).join('') +
      '</w:tblBorders></w:tblPr>';
    if (o.head) h += '<w:tr>' + o.head.map(function (t, i) { return wcell(t, W[i], true, '2F4B46', 'FFFFFF'); }).join('') + '</w:tr>';
    rows.forEach(function (r, ri) {
      var tot = (o.totalIdx != null && ri === o.totalIdx) || /^(합계|계|소계)$/.test(String(r[0] == null ? '' : r[0]).trim());
      h += '<w:tr>' + r.map(function (c, ci) {
        var t = String(c == null ? '' : c);
        var bold = tot || (o.boldFirst && ci === 0);
        var fill = (o.boldFirst && ci === 0) ? 'F3F0E9' : null;
        var color = (t === MISS) ? 'B03A2E' : null;
        return wcell(t, W[ci], bold, fill, color);
      }).join('') + '</w:tr>';
    });
    return h + '</w:tbl>' + wp('', { size: 8, after: 0 });
  }
  function pbreak() { return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'; }

  function docxXml(doc) {
    var f = doc.f, K = doc.K, b = '';
    doc.pages.forEach(function (pg, pi) {
      if (pi > 0) b += pbreak();
      if (pg.type === 'cover') {
        b += wp(f[K + 'cv.kicker'], { size: 18, color: '9C4A2A', b: true, before: 1400, after: 120 });
        b += wp(f[K + 'cv.name'], { size: 56, b: true, color: '161A1E', after: 120 });
        b += wp(f[K + 'cv.sub'], { size: 28, b: true, color: '3C4147', after: 100 });
        b += wp(f[K + 'cv.where'], { size: 20, after: 0 });
        b += wp(f[K + 'cv.zone'], { size: 20, color: '6B7280', after: 800 });
        b += wp(f[K + 'cv.conf'], { size: 17, b: true, color: '777D85', after: 0 });
        b += wp(f[K + 'cv.cm'], { size: 17, color: '777D85', after: 0 });
        b += wp(f[K + 'cv.date'], { size: 17, color: '777D85', after: 0 });
        return;
      }
      if (pg.type === 'toc') {
        b += wp('목차  CONTENTS', { size: 28, b: true, color: '161A1E', after: 160 });
        pg.items.forEach(function (it) { b += wp((it.no ? it.no + '  ' : '      ') + it.title + '  ........  ' + it.page, { size: 20, after: 60 }); });
        return;
      }
      b += wp((pg.no ? pg.no + '  ' : '') + pg.title, { size: 30, b: true, color: '161A1E', after: 60 });
      pg.blocks.forEach(function (bl) {
        if (bl.t === 'hl') b += wp(bl.v, { size: 28, b: true, color: '161A1E', after: 50 });
        else if (bl.t === 'lead') { if (bl.v) b += wp(bl.v, { size: 20, after: 80 }); }
        else if (bl.t === 'sub') b += wp(bl.l, { size: 22, b: true, color: '9C4A2A', before: 160, after: 60 });
        else if (bl.t === 'tiles') {
          var labs = bl.items.map(function (it) { return it.l; });
          var vals = bl.items.map(function (it) { return it.v; });
          var notes = bl.items.map(function (it) { return it.n || ''; });
          var rows = [vals]; if (notes.join('').trim()) rows.push(notes);
          b += wtbl({ head: labs, rows: rows, widths: [2400, 2400, 2400, 2400] });
        }
        else if (bl.t === 'kv') b += wtbl({ rows: bl.rows.map(function (r) { return [r.l, r.v]; }), widths: [2200, 7400], boldFirst: true });
        else if (bl.t === 'grid') b += wtbl({ head: bl.cols, rows: bl.rows, totalIdx: bl.total >= 0 ? bl.total : null });
        else if (bl.t === 'bul') bl.items.forEach(function (it) { b += wp('• ' + it.v, { size: 19, after: 40 }); });
        else if (bl.t === 'note' || bl.t === 'disclaim') b += wp(bl.v, { size: 17, color: '555B63', after: 60 });
        else if (bl.t === 'contact') {
          b += wp('CONTACT', { size: 16, b: true, color: '9C4A2A', before: 120, after: 30 });
          b += wp('JK 캐피탈마켓', { size: 22, b: true, after: 20 });
          b += wp(bl.name, { size: 32, b: true, after: 20 });
          b += wp(bl.phone, { size: 20, after: 0 });
          b += wp(bl.mail, { size: 20, after: 0 });
          b += wp('Capital Markets · Advisory', { size: 16, color: '777D85', after: 100 });
        }
        else if (bl.t === 'src') b += wp(bl.v, { size: 15, color: '777D85', before: 200, after: 40 });
      });
    });
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + b +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>';
  }
  function docxBlob(doc) {
    var files = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
      { name: 'word/document.xml', data: docxXml(doc) }
    ];
    return zipStore(files);
  }
  function dl(name, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }
  function dateStamp() { var d = new Date(); return d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2); }

  /* 인쇄 창 — 브라우저 'PDF로 저장'으로 PDF가 됩니다. */
  function printDoc(doc) {
    if (!doc) return;
    var base = location.href.replace(/[?#].*$/, '').replace(/[^\/]*$/, '');
    var html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>' + esc(doc.code) + ' — ' + esc(doc.name) + '</title>' +
      '<link rel="stylesheet" href="' + base + 'assets/dev/cm-teaser.css?v=20261229a">' +
      '<style>@page{size:A4;margin:0}@media print{html,body{background:#fff!important;margin:0!important}body.tmpwin .tmp-docwrap{padding:0;display:block;background:#fff}' +
      'body.tmpwin .tmp-page{box-shadow:none!important;margin:0!important;page-break-after:always;break-after:page}body.tmpwin .tmp-page:last-child{page-break-after:auto;break-after:auto}}</style></head>' +
      '<body class="tmpwin"><div class="tmp-docwrap">' + docHTML(doc, false) + '</div>' +
      '<script>window.onload=function(){setTimeout(function(){try{window.focus();window.print();}catch(e){}},350);};<\/script></body></html>';
    var w = window.open('', '_blank');
    if (!w) { if (window.naiToast) window.naiToast('팝업이 막혀 인쇄 창을 열지 못했습니다.', true); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }

  function copyText(doc) {
    var t = plainText(doc);
    function done(ok) { if (window.naiToast) window.naiToast(ok ? '본문 텍스트를 복사했습니다 (' + nf(t.length) + '자)' : '복사에 실패했습니다 — 인쇄·Word 저장을 이용해 주십시오.', !ok); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(function () { done(true); }, function () { fallback(); });
    } else fallback();
    function fallback() {
      try {
        var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.left = '-9999px';
        document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); ta.remove(); done(!!ok);
      } catch (e) { done(false); }
    }
  }

  /* ── 상태·병합 ─────────────────────────────────────────────────────────── */
  function toast(m, err) { if (window.naiToast) window.naiToast(m, !!err); }
  function stOf(id) {
    if (!ST.p[id] || typeof ST.p[id] !== 'object') ST.p[id] = { kind: 'teaser', f: {}, tb: {} };
    var s = ST.p[id]; if (!s.f) s.f = {}; if (!s.tb) s.tb = {}; if (!s.kind) s.kind = 'teaser';
    return s;
  }
  function cleanTable(rows) {
    if (!Array.isArray(rows)) return [];
    return rows.map(function (r) { return (Array.isArray(r) ? r : [r]).map(function (c) { return c == null ? '' : String(c); }); });
  }
  function merged(id, p, kind) {
    var st = stOf(id), d = defaultsFor(p), K = kind === 'im' ? 'i.' : 't.';
    var f = {}, tb = {};
    Object.keys(d.f).forEach(function (k) { f[k] = (k in st.f) ? cleanBrand(st.f[k]) : d.f[k]; });
    Object.keys(st.f).forEach(function (k) { if (!(k in f) && k.indexOf(K) === 0 && k.indexOf('.r.') < 0 && k.indexOf('.b') < 0) f[k] = cleanBrand(st.f[k]); });
    Object.keys(d.tb).forEach(function (k) { tb[k] = st.tb[k] ? cleanTable(st.tb[k]) : d.tb[k]; });
    return { f: f, tb: tb, df: d.f, dtb: d.tb, st: st };
  }
  function changedCount(st, kind) {
    var K = kind === 'im' ? 'i.' : 't.', n = 0;
    Object.keys(st.f || {}).forEach(function (k) { if (k.indexOf(K) === 0) n++; });
    Object.keys(st.tb || {}).forEach(function (k) { if (k.indexOf(K) === 0) n++; });
    return n;
  }
  function ensureTb(tk) {
    if (!CUR.st.tb[tk]) { CUR.st.tb[tk] = clone(CUR.doc.tb[tk] || []); }
    CUR.doc.tb[tk] = CUR.st.tb[tk];
    return CUR.st.tb[tk];
  }
  function pushHist() {
    if (!CUR || !CUR.editing) return;
    var id = CUR.id, a = HIST[id] || (HIST[id] = []);
    var snap = JSON.stringify({ f: CUR.st.f, tb: CUR.st.tb });
    if (a.length && a[a.length - 1] === snap) return;
    a.push(snap); if (a.length > 30) a.shift();
  }
  function scheduleSave() {
    clearTimeout(SAVE_T);
    SAVE_T = setTimeout(function () { save(); LAST_SAVE = hhmm(); updateStat(); checkOverflow(); }, 350);
  }
  function updateStat() {
    var el = document.getElementById('tmStat');
    if (!el || !CUR || !CUR.editing) return;
    var n = changedCount(CUR.st, CUR.kind);
    el.innerHTML = '고친 칸 <b>' + n + '</b> · ' + (LAST_SAVE ? '자동 저장 ' + esc(LAST_SAVE) : (n ? '이 브라우저에 저장됨' : 'DB 자동값 그대로'));
  }
  function readText(el) {
    var t = String(el.innerText == null ? el.textContent : el.innerText);
    return t.replace(/\u00a0/g, ' ').replace(/\s*\n\s*/g, ' ').trim();
  }

  /* ── 편집 이벤트 ───────────────────────────────────────────────────────── */
  function onInput(e) {
    if (!CUR || !CUR.editing) return;
    var el = e.target && e.target.closest ? e.target.closest('[data-tk],[data-tb]') : null;
    if (!el) return;
    var v = readText(el);
    if (el.hasAttribute('data-tk')) {
      var k = el.getAttribute('data-tk');
      var cur = CUR.doc.f[k] == null ? '' : CUR.doc.f[k];
      if (v === cur) return;
      CUR.doc.f[k] = v;
      if (CUR.df[k] != null && v === CUR.df[k]) delete CUR.st.f[k]; else CUR.st.f[k] = v;
      if (el.classList && (k.indexOf('.hl') >= 0)) el.classList.toggle('miss', v === MISS);
    } else {
      var tk = el.getAttribute('data-tb'), r = Number(el.getAttribute('data-r')), c = Number(el.getAttribute('data-c'));
      var rows = ensureTb(tk);
      if (!rows[r]) return;
      if (rows[r][c] === v) return;
      rows[r][c] = v;
      el.classList.remove('miss');
      if (v === MISS) el.classList.add('miss');
    }
    scheduleSave();
    updateStat();
  }
  function onKeyDown(e) {
    if (!CUR || !CUR.editing) return;
    var el = e.target && e.target.closest ? e.target.closest('[data-tk],[data-tb]') : null;
    if (!el) return;
    if (e.key === 'Enter') { e.preventDefault(); }
    else if (e.key === 'Escape') { el.blur(); }
  }
  function onPaste(e) {
    if (!CUR || !CUR.editing) return;
    var el = e.target && e.target.closest ? e.target.closest('[data-tk],[data-tb]') : null;
    if (!el) return;
    e.preventDefault();
    var t = '';
    try { t = (e.clipboardData || window.clipboardData).getData('text/plain') || ''; } catch (er) { /* noop */ }
    t = t.replace(/\s+/g, ' ').trim();
    try { document.execCommand('insertText', false, t); } catch (er) { /* noop */ }
  }
  function onFocusIn(e) {
    if (!CUR || !CUR.editing) return;
    var el = e.target && e.target.closest ? e.target.closest('[data-tk],[data-tb]') : null;
    if (el) pushHist();
  }
  function doAct(a) {
    if (!CUR || !CUR.doc) return;
    if (a === 'print') printDoc(CUR.doc);
    else if (a === 'docx') { dl(CUR.doc.code + '_' + dateStamp() + '.docx', docxBlob(CUR.doc)); toast('Word 파일을 내려받았습니다 — ' + CUR.doc.code + '.docx'); }
    else if (a === 'copy') copyText(CUR.doc);
    else if (a === 'undo') undo();
    else if (a === 'reset') resetKind();
  }
  function onClick(e) {
    var t = e.target; if (!t || !t.closest) return;
    var kb = t.closest('[data-tmk-kind]');
    if (kb) { e.preventDefault(); if (CUR && CUR.editing) { CUR.st.kind = kb.getAttribute('data-tmk-kind') === 'im' ? 'im' : 'teaser'; save(); rerenderKeep(); } return; }
    var act = t.closest('[data-tmk-act]');
    if (act) { e.preventDefault(); doAct(act.getAttribute('data-tmk-act')); return; }
    var add = t.closest('[data-tmk-addrow]');
    if (add) {
      e.preventDefault(); if (!CUR || !CUR.editing) return;
      pushHist(); var tk = add.getAttribute('data-tmk-addrow'); var rows = ensureTb(tk);
      var n = (rows[0] ? rows[0].length : 3); var nr = []; for (var i = 0; i < n; i++) nr.push('');
      rows.push(nr); save(); LAST_SAVE = hhmm(); rerenderKeep(); return;
    }
    var del = t.closest('[data-tmk-delrow]');
    if (del) {
      e.preventDefault(); if (!CUR || !CUR.editing) return;
      var pv = String(del.getAttribute('data-tmk-delrow')).split('|'); var tk2 = pv[0], ri = Number(pv[1]);
      pushHist(); var rows2 = ensureTb(tk2); if (rows2.length <= 1) { toast('마지막 행은 지울 수 없습니다.', true); return; }
      rows2.splice(ri, 1); save(); LAST_SAVE = hhmm(); rerenderKeep(); return;
    }
  }
  function rerenderKeep() {
    if (!CUR || !CUR.editing) return;
    var v = document.getElementById('view'), p = propOf(CUR.id); if (!p) return;
    var y = window.scrollY; LAST_SAVE = LAST_SAVE || hhmm();
    renderEditor(v, p);
    window.scrollTo(0, y);
  }
  function resetKind() {
    if (!CUR || !CUR.editing) return;
    pushHist();
    var K = CUR.kind === 'im' ? 'i.' : 't.';
    Object.keys(CUR.st.f).forEach(function (k) { if (k.indexOf(K) === 0) delete CUR.st.f[k]; });
    Object.keys(CUR.st.tb).forEach(function (k) { if (k.indexOf(K) === 0) delete CUR.st.tb[k]; });
    save(); LAST_SAVE = hhmm(); rerenderKeep();
    toast('DB 자동값으로 되돌렸습니다 — 되돌리기로 복구할 수 있습니다.');
  }
  function undo() {
    if (!CUR || !CUR.editing) return;
    var a = HIST[CUR.id] || [];
    if (!a.length) { toast('되돌릴 변경이 없습니다.'); return; }
    var s = JSON.parse(a.pop());
    CUR.st.f = s.f || {}; CUR.st.tb = s.tb || {};
    save(); LAST_SAVE = hhmm(); rerenderKeep();
  }
  function fitDoc() {
    var wrap = document.getElementById('tmDocWrap'); if (!wrap) return;
    var doc = wrap.firstElementChild; if (!doc) return;
    var w = wrap.clientWidth - 26;
    var s = Math.min(1, w / 794);
    try { doc.style.zoom = (s < 0.999) ? String(Math.max(0.3, s)) : ''; } catch (e) { /* noop */ }
  }
  function checkOverflow() {
    var wrap = document.getElementById('tmDocWrap'); if (!wrap) return;
    Array.prototype.forEach.call(wrap.querySelectorAll('.tmp-page'), function (pg) {
      var body = pg.querySelector('.tmp-body'); if (!body) { pg.setAttribute('data-over', '0'); return; }
      var flow = body.querySelector('.tmp-flow'); if (!flow) { pg.setAttribute('data-over', '0'); return; }
      var over = flow.scrollHeight > body.clientHeight + 2;
      if (!over) {
        var br = body.getBoundingClientRect().bottom, kids = flow.children;
        if (kids.length) over = kids[kids.length - 1].getBoundingClientRect().bottom > br + 1;
      }
      pg.classList.toggle('tmp-over', over);
      pg.setAttribute('data-over', over ? '1' : '0');
    });
  }

  /* ── 목록 화면 ─────────────────────────────────────────────────────────── */
  var REAL = [
    ['nai_tm_osan_kcar_20261123', '오산 케이카 직영센터 — Teaser Memorandum', '7p · 891KB · 2026.11.23 · NAI Korea TM 실물'],
    ['nai_teaser_icheon_deokpyeong_20261120', '이천 덕평 물류센터 — 블라인드 Teaser', '7p · 282KB · 2026.11.20 · NAI Korea Teaser 실물'],
    ['nai_teaser_icheon_hobeop_20261120', '이천 호법 물류센터 — 블라인드 Teaser', '7p · 3.9MB · 2026.11.20 · NAI Korea Teaser 실물'],
    ['nai_teaser_siheung_1248-4_20261117', '시흥 정왕동 1248-4 — Teaser', '4p · 935KB · 2026.11.17 · NAI Korea Teaser 실물'],
    ['nai_teaser_siheung_1256_20261117', '시흥 정왕동 1256 — Teaser', '4p · 1.0MB · 2026.11.17 · NAI Korea Teaser 실물']
  ];
  function secChip(v, label, n) {
    return '<button type="button" class="tm-chip' + (UI.sec === v ? ' on' : '') + '" data-tmsec="' + esc(v) + '">' + esc(label) + ' <i>' + nf(n) + '</i></button>';
  }
  function sampleBlockHTML() {
    function card(k, t, d, href) {
      return '<div class="tm-scard"><span class="k">' + esc(k) + '</span><b>' + esc(t) + '</b><p>' + esc(d) + '</p>' +
        '<div class="tm-sacts"><a class="pri" href="' + href + '">샘플 열기 →</a><span style="font-size:11.5px;color:var(--faint);align-self:center">인쇄·Word 저장 가능</span></div></div>';
    }
    var h = '<div class="tm-samples"><h2>TM 샘플</h2>' +
      '<p class="tm-slead">통일 양식으로 만든 견본 두 편입니다. 수치는 모두 예시(가상 자산)이고 캐마(JK 캐피탈마켓) 브랜드로만 작성했습니다 — 외부 자문사 표기·직원 연락처는 넣지 않았습니다.</p>' +
      '<div class="tm-scards">' +
      card('SAMPLE · TEASER', '티저 샘플 — 샘플 오피스 빌딩 (가상)',
        '자산 소개 1종 · 표지 + 5개 장 + 담당 연락처(7장). 작은 오피스 자산을 예시로 자산 개요 · 입지·교통 · 건물·면적 · 임대 현황 · 소유·거래 여건·유의사항 · 연락처 구조를 보여 줍니다.', '#/tm/sample-teaser') +
      card('SAMPLE · IM', 'IM 샘플 — 샘플 마이스트림 물류센터 (가상)',
        '티저 확장형 · 표지 · 목차 · 6개 장 · 담당 연락처(9장). 2개동·층별 면적·임차인 2개사 등 facts가 많은 물류 자산을 예시로 IM이 채워지는 태를 보여 줍니다.', '#/tm/sample-im') +
      '</div>' +
      '<div class="tm-real"><h3>실물 NAI Korea TM·Teaser (양식 원본)</h3><ul>' + REAL.map(function (r) {
        return '<li><img src="assets/tm/samples/' + r[0] + '_p1.jpg" alt="" loading="lazy"><div><a href="assets/tm/samples/' + r[0] + '.pdf" target="_blank" rel="noopener">' + esc(r[1]) + '</a><span class="sub">' + esc(r[2]) + '</span></div></li>';
      }).join('') + '</ul>' +
      '<p class="tm-notice" style="margin-top:8px">참고용 실물 NAI Korea 자료입니다(양식의 원본). 원문에는 NAI Korea 표기와 NAI 직원 연락처가 있으니 대외 배포하지 마십시오. 캐마에서 쓰는 티저·IM은 위 통일 양식(캐마 브랜드)로 만듭니다.</p></div></div>';
    return h;
  }
  function renderList(v) {
    CUR = null;
    var all = PROPS();
    var order = ['오피스', '물류', '호텔', '데이터센터', '골프'], secs = [];
    all.forEach(function (p) { if (secs.indexOf(p.sec) < 0) secs.push(p.sec); });
    secs.sort(function (a, b) { var ia = order.indexOf(a), ib = order.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
    var q = String(UI.q || '').toLowerCase();
    var list = all.filter(function (p) {
      if (UI.sec !== 'ALL' && p.sec !== UI.sec) return false;
      if (!q) return true;
      return [p.name, p.where, p.owner, p.id, p.status, p.zone, p.region, p.sec].join(' ').toLowerCase().indexOf(q) >= 0;
    });
    var h = '<div class="tm-wrap">';
    h += '<div class="phead"><div><p class="k">TEASER · INFORMATION MEMORANDUM</p><h1>티저·TM</h1>' +
      '<p class="lead">물건을 고르면 물건 DB 값으로 채운 <b>티저(TEASER MEMORANDUM)</b>·<b>IM(INFORMATION MEMORANDUM)</b> 초안이 바로 열립니다. 양식은 기존 매각자문 TM·Teaser 7장 구성을 하나로 통일했고, 자산 소개 사실 항목만 싣습니다(사업성·밸류에이션 없음). 없는 값은 비우지 않고 <b>미확보</b>로 둡니다.</p></div>' +
      '<span class="sp"></span><div class="asof">물건 DB 기준 ' + esc(META().asof || '') + '<br>블라인드 운영 · JK 캐피탈마켓</div></div>';
    h += '<div class="tm-tools"><input type="search" id="tmQ" placeholder="물건명·소재지·운용사·용도 검색" value="' + esc(UI.q || '') + '" autocomplete="off">' +
      secChip('ALL', '전체', all.length) + secs.map(function (s) { return secChip(s, s, all.filter(function (p) { return p.sec === s; }).length); }).join('') +
      '</div>';
    h += '<div class="tm-lst"><div class="tm-lrow hd"><div>물건 · 소재지</div><div>용도</div><div class="c-zone">권역</div><div class="c-area">면적</div><div class="c-own">소유 · 운용</div><div class="c-mat">만기</div><div class="tm-cta">TM</div></div>';
    var shown = list.slice(0, UI.limit);
    if (!shown.length) h += '<div class="tm-empty">조건에 맞는 물건이 없습니다. 검색어를 지우거나 다른 용도를 눌러 보십시오.</div>';
    shown.forEach(function (p) {
      var sz = p.size ? String(p.size).split(/\s+·\s+/)[0] : (p.area ? nf(p.area) + '평' : '');
      h += '<div class="tm-lrow"><div class="tm-nm"><a href="#/tm/' + esc(p.id) + '">' + esc(p.name) + '</a><span class="sub">' + esc(p.where || '') + '</span></div>' +
        '<div class="c-sec"><span class="tm-badge">' + esc(p.sec || '') + '</span></div>' +
        '<div class="c-zone">' + esc(zoneOf(p) || '—') + '</div>' +
        '<div class="c-area">' + esc(clip(sz, 20) || '—') + '</div>' +
        '<div class="c-own">' + esc(clip(p.owner || '—', 16)) + '</div>' +
        '<div class="c-mat">' + esc(p.mat || '—') + '</div>' +
        '<div class="tm-cta"><a href="#/tm/' + esc(p.id) + '">TM 작성</a><a class="im" href="#/tm/' + esc(p.id) + '?k=im">IM</a></div></div>';
    });
    h += '</div>';
    if (list.length > shown.length) h += '<div class="tm-more"><button type="button" class="btn sm" id="tmMore">더 보기 (' + nf(list.length - shown.length) + ')</button></div>';
    h += '<p class="tm-notice">목록 ' + nf(list.length) + '건 / 물건 DB ' + nf(all.length) + '건. 검색어와 용도 필터는 이 브라우저에 기억됩니다. 각 행의 <b>TM 작성</b>을 누르면 그 물건의 티저 초안이, <b>IM</b>을 누르면 IM 초안이 바로 열립니다. 물건 상세(↗ 물건 탭)의 <b>📄 티저·TM 작성</b> 버튼으로도 열립니다.</p>';
    h += sampleBlockHTML();
    h += '</div>';
    v.innerHTML = h;
    var qi2 = document.getElementById('tmQ');
    if (qi2) {
      qi2.addEventListener('input', function () {
        clearTimeout(qi2._t);
        qi2._t = setTimeout(function () {
          UI.q = String(qi2.value || '').trim(); UI.limit = 60; saveUI();
          var y = window.scrollY; renderList(v); window.scrollTo(0, y);
          var nq = document.getElementById('tmQ');
          if (nq) { nq.focus(); try { nq.setSelectionRange(nq.value.length, nq.value.length); } catch (e) { /* noop */ } }
        }, 200);
      });
    }
    Array.prototype.forEach.call(v.querySelectorAll('[data-tmsec]'), function (b) {
      b.addEventListener('click', function () { UI.sec = b.getAttribute('data-tmsec'); UI.limit = 60; saveUI(); renderList(v); window.scrollTo(0, 0); });
    });
    var mb = document.getElementById('tmMore');
    if (mb) mb.addEventListener('click', function () { UI.limit += 60; saveUI(); var y = window.scrollY; renderList(v); window.scrollTo(0, y); });
  }

  /* ── 작성 화면 ─────────────────────────────────────────────────────────── */
  function topButtons(kind) {
    return '<div class="tm-seg" role="group" aria-label="문서 종류">' +
      '<button type="button" data-tmk-kind="teaser" class="' + (kind === 'teaser' ? 'on' : '') + '" title="자산 소개 1종 — 7장">티저</button>' +
      '<button type="button" data-tmk-kind="im" class="' + (kind === 'im' ? 'on' : '') + '" title="티저 확장형 — 9장(목차·유의사항 장 추가)">IM</button></div>';
  }
  function renderEditor(v, p) {
    var st = stOf(p.id);
    var kind = st.kind === 'im' ? 'im' : 'teaser';
    var M = merged(p.id, p, kind);
    var doc = buildModel(kind, M.f, M.tb, { id: p.id, sample: false });
    CUR = { editing: true, sample: false, id: p.id, kind: kind, st: st, df: M.df, dtb: M.dtb, doc: doc };
    var h = '<div class="tm-wrap tm-ed"><div class="tm-top"><div class="tm-top1">' +
      '<a class="tm-back" href="#/tm">← 티저·TM</a><h1>' + esc(p.name) + '</h1>' +
      '<span class="tm-badge">' + esc(p.sec || '') + '</span>' + (zoneOf(p) ? '<span class="tm-badge">' + esc(zoneOf(p)) + '</span>' : '') +
      '<span class="sp"></span>' + topButtons(kind) +
      '<div class="tm-acts">' +
      '<button type="button" class="btn sm" data-tmk-act="print">🖨 인쇄 → PDF 저장</button>' +
      '<button type="button" class="btn sm" data-tmk-act="docx">⬇ Word(.docx)</button>' +
      '<button type="button" class="btn sm" data-tmk-act="copy">📋 본문 복사</button>' +
      '<button type="button" class="btn sm" data-tmk-act="undo">↶ 되돌리기</button>' +
      '<button type="button" class="btn sm danger" data-tmk-act="reset">↺ 초기화(DB값)</button>' +
      '</div></div>' +
      '<div class="tm-bar2"><span class="tm-hint">문서의 글자를 눌러 바로 고칩니다. 고친 값은 이 브라우저에 <b>물건별로 자동 저장</b>되고, [초기화]는 이 문서(티저/IM)의 DB 자동값으로 되돌립니다. 없는 값은 <b>미확보</b>로 두었으며 추정으로 채우지 않았습니다.</span>' +
      '<span class="sp"></span><span class="tm-stat" id="tmStat"></span></div></div>' +
      '<div class="tmp-docwrap" id="tmDocWrap">' + docHTML(doc, true) + '</div></div>';
    v.innerHTML = h;
    updateStat();
    fitDoc();
    checkOverflow();
  }
  function renderSample(v, kind) {
    var S = (kind === 'im') ? sampleIm() : sampleTeaser();
    var doc = buildModel(kind, S.f, S.tb, { id: kind === 'im' ? 'sample-im' : 'sample-teaser', sample: true });
    CUR = { editing: false, sample: true, kind: kind, doc: doc };
    var h = '<div class="tm-wrap"><div class="tm-top"><div class="tm-top1"><a class="tm-back" href="#/tm">← 티저·TM</a>' +
      '<h1>샘플 ' + (kind === 'im' ? 'IM' : '티저') + ' — ' + esc(doc.name) + '</h1><span class="tm-badge">SAMPLE · 가상 자산</span><span class="sp"></span>' +
      '<div class="tm-acts"><button type="button" class="btn sm" data-tmk-act="print">🖨 인쇄 → PDF 저장</button>' +
      '<button type="button" class="btn sm" data-tmk-act="docx">⬇ Word(.docx)</button>' +
      '<button type="button" class="btn sm" data-tmk-act="copy">📋 본문 복사</button>' +
      '<a class="btn sm" href="#/tm/' + (kind === 'im' ? 'sample-teaser' : 'sample-im') + '">' + (kind === 'im' ? '티저 샘플 보기 →' : 'IM 샘플 보기 →') + '</a></div></div>' +
      '<div class="tm-bar2"><span class="tm-hint">통일 양식 견본입니다 — <b>수치는 모두 예시(가상 자산)</b>이며 실제 자산·시세와 무관합니다. 이 화면은 읽기 전용이고, 인쇄·Word 저장으로 양식을 그대로 내려받을 수 있습니다.</span></div></div>' +
      '<div class="tmp-docwrap" id="tmDocWrap">' + docHTML(doc, false) + '</div></div>';
    v.innerHTML = h;
    fitDoc();
  }

  /* ── 샘플 견본 (가상 자산·예시 수치) ──────────────────────────────────── */
  var SP_T = { id: 'sample-teaser', name: '샘플 오피스 빌딩 (가상)', sec: '오피스', region: 'GBD', zone: 'GBD',
    where: '서울특별시 강남구 테헤란로 000 (역삼동) — 샘플', size: '연면적 7,800㎡(2,360평) · 지하 2층~지상 10층 · 2005-03 준공',
    area: 2360, owner: '샘플자산운용 (가상)', value: 1530, basis: '매입가', buy: 1530, buyAt: '2022.3Q', mat: '2028.2Q', matType: '펀드', status: '비공개 매각 추진 (샘플)' };
  function sampleTeaser() {
    var d = defaultsFor(SP_T), f = d.f, tb = d.tb;
    var o = {
      't.cv.name': '샘플 오피스 빌딩', 't.cv.sub': 'GBD 오피스 · 연면적 2,360평 · 지하 2층~지상 10층',
      't.cv.where': '서울특별시 강남구 테헤란로 000 (역삼동) — 샘플', 't.cv.zone': '일반상업지역 · 샘플(가상) 수치',
      't.s1.hl': 'GBD 오피스 · 연면적 2,360평 · 지하 2층~지상 10층',
      't.s1.lead': '본 자산은 서울특별시 강남구 역삼동에 위치한 GBD 권역 오피스 자산으로, 연면적 7,800㎡(2,360평) 규모입니다. (샘플)',
      't.s1.t1v': '363평', 't.s1.t1n': '1,200㎡ · 1필지',
      't.s1.t2v': '2,360평', 't.s1.t2n': '7,800㎡ · 지하 2층~지상 10층',
      't.s1.t3v': '일반상업지역', 't.s1.t3n': '용적률 650% · 건폐율 55%',
      't.s1.t4v': '샘플자산운용 (가상)', 't.s1.t4n': '펀드 만기 2028.2Q',
      't.s1.r.자산명': '샘플 오피스 빌딩',
      't.s1.r.소재지': '서울특별시 강남구 테헤란로 000 (역삼동) — 샘플',
      't.s1.r.용도 · 권역': '오피스 · GBD',
      't.s1.r.용도지역': '일반상업지역',
      't.s1.r.규모 (층수)': '지하 2층 ~ 지상 10층',
      't.s1.r.연면적': '7,800㎡(2,360평)',
      't.s1.r.준공': '2005-03',
      't.s1.r.소유 · 운용': '샘플자산운용 (가상) · 샘플오피스제1호 펀드',
      't.s1.src': '* Source : 샘플 — 예시 수치로 작성한 양식 견본(가상 자산) · JK 캐피탈마켓 정리',
      't.s2.hl': '테헤란로변 · 2호선 역삼역 도보 3분 (샘플)',
      't.s2.lead': '소재지는 서울특별시 강남구 테헤란로 000(역삼동)이며, 광역 권역은 GBD입니다. (샘플)',
      't.s2.r.소재지': '서울특별시 강남구 테헤란로 000 (역삼동) — 샘플',
      't.s2.r.광역 권역': 'GBD', 't.s2.r.용도지역': '일반상업지역', 't.s2.r.용적률': '650%',
      't.s2.r.지하철역': '2호선 역삼역 도보 3분 (샘플)',
      't.s2.r.고속도로 IC': '한남IC 12분 · 6.2km (샘플)',
      't.s2.r.접도 도로': '테헤란로 왕복 8차선 접도 (샘플)',
      't.s2.r.좌표': '샘플 좌표 (가상)',
      't.s2.src': '* Source : 샘플 — 예시 수치로 작성한 양식 견본(가상 자산) · JK 캐피탈마켓 정리',
      't.s3.hl': '지하 2층 ~ 지상 10층 · 연면적 2,360평',
      't.s3.r.연면적': '7,800㎡(2,360평)', 't.s3.r.대지면적': '1,200㎡(363평)', 't.s3.r.용적률': '650%',
      't.s3.r.규모 (층수)': '지하 2층 ~ 지상 10층', 't.s3.r.주용도': '업무시설', 't.s3.r.준공': '2005-03', 't.s3.r.주차': '주차 60대 (샘플)',
      't.s3.src': '* Source : 샘플 — 예시 수치로 작성한 양식 견본(가상 자산) · JK 캐피탈마켓 정리',
      't.s4.hl': '임대율 94% · WALE 3.2년 (샘플)',
      't.s4.r.주요 임차인': '임차인 3개사 — A사 45% · B사 30% · C사 19% (샘플)',
      't.s4.r.임대율': '94%', 't.s4.r.공실률': '6%', 't.s4.r.WALE': '3.2년',
      't.s4.r.계약기간': '2026-01-01~2031-12-31 (샘플)',
      't.s4.r.임대료': '명목 95,000원/평·월 (샘플)', 't.s4.r.임대보증금': '18억원 (샘플)', 't.s4.r.연 임대료': '26.8억원 (샘플)',
      't.s4.b0': '임대율 94% — 임대면적 2,218평, 공실 142평(4~5층 일부) (샘플)',
      't.s4.b1': '임차인 3개사 · WALE 3.2년 · 2031년 만기 비중 45% (샘플)',
      't.s4.b2': '명목 임대료 95,000원/평·월, 연 임대료 26.8억원 (샘플)',
      't.s4.b3': '임대보증금 18억원 · 관리비 3,200원/평·월 (샘플)', 't.s4.bn': '4',
      't.s4.src': '* Source : 샘플 — 예시 수치로 작성한 양식 견본(가상 자산) · JK 캐피탈마켓 정리',
      't.s5.hl': '샘플자산운용 (가상) · 펀드 만기 2028.2Q',
      't.s5.r.소유 · 운용': '샘플자산운용 (가상)', 't.s5.r.펀드 · 리츠': '샘플오피스제1호 펀드 (샘플)',
      't.s5.r.만기': '2028.2Q (펀드)', 't.s5.r.매입가': '1,530억원 (2022.3Q 매입, 샘플)',
      't.s5.r.거래 현황': '비공개 매각 추진 (샘플)', 't.s5.r.자료 기준일': '2026-12 (샘플)',
      't.s5.src': '* Source : 샘플 — 예시 수치로 작성한 양식 견본(가상 자산) · JK 캐피탈마켓 정리'
    };
    Object.keys(o).forEach(function (k) { f[k] = o[k]; });
    tb['t.g.floor'] = [
      ['10F', '210', '업무시설 (샘플)'], ['9F', '210', '업무시설 (샘플)'], ['8F', '210', '업무시설 (샘플)'], ['7F', '210', '업무시설 (샘플)'], ['6F', '210', '업무시설 (샘플)'],
      ['5F', '210', '업무시설 (샘플)'], ['4F', '210', '업무시설 (샘플)'], ['3F', '210', '업무시설 (샘플)'], ['2F', '210', '업무시설 (샘플)'], ['1F', '210', '업무시설 · 근린생활시설 (샘플)'],
      ['B1', '130', '주차 30대 · 기계실 (샘플)'], ['B2', '130', '주차 30대 (샘플)'], ['합계', '2,360', '연면적 7,800㎡']
    ];
    tb['t.g.access'] = [['지하철역', '0.25km', '도보 3분 (샘플)'], ['고속도로 IC', '6.2km', '차량 12분 (샘플)'], ['공항', '65km', '차량 60분 (샘플)']];
    return { f: f, tb: tb };
  }

  var SP_I = { id: 'sample-im', name: '샘플 마이스트림 물류센터 (가상)', sec: '물류', region: '수도권 남부', zone: '수도권 남부',
    where: '경기도 용인시 처인구 000 — 샘플', size: '연면적 42,000㎡(12,705평) · 지하 1층~지상 4층 · 2021-05 준공',
    area: 12705, owner: '샘플물류운용 (가상)', value: 700, basis: '매입가', buy: 700, buyAt: '2021.05', mat: '2029.3Q', matType: '펀드', status: '비공개 매각 추진 (샘플)' };
  function sampleIm() {
    var d = defaultsFor(SP_I), f = d.f, tb = d.tb;
    var o = {
      'i.cv.name': '샘플 마이스트림 물류센터', 'i.cv.sub': '수도권 남부 물류 · 연면적 12,705평 · 2개동 · 지하 1층~지상 4층',
      'i.cv.where': '경기도 용인시 처인구 000 — 샘플', 'i.cv.zone': '계획관리지역 · 창고시설 (샘플)',
      'i.s1.hl': '수도권 남부 · 물류 · 연면적 12,705평 · 2개동',
      'i.s1.lead': '본 자산은 경기도 용인시 처인구에 위치한 수도권 남부권 물류 자산으로, 대지 15,000㎡(4,538평)·연면적 42,000㎡(12,705평) 규모입니다. (샘플)',
      'i.s1.t1v': '4,538평', 'i.s1.t1n': '15,000㎡ · 1필지',
      'i.s1.t2v': '12,705평', 'i.s1.t2n': '42,000㎡ · 지하 1층~지상 4층',
      'i.s1.t3v': '계획관리지역', 'i.s1.t3n': '용적률 280% · 건폐율 55%',
      'i.s1.t4v': '샘플물류운용 (가상)', 'i.s1.t4n': '펀드 만기 2029.3Q',
      'i.s1.r.자산명': '샘플 마이스트림 물류센터 (가상)',
      'i.s1.r.소재지': '경기도 용인시 처인구 000 — 샘플',
      'i.s1.r.용도 · 권역': '물류 · 수도권 남부', 'i.s1.r.용도지역': '계획관리지역',
      'i.s1.r.규모 (층수)': '지하 1층 ~ 지상 4층 · 2개동',
      'i.s1.r.연면적': '42,000㎡(12,705평)', 'i.s1.r.준공': '2021-05',
      'i.s1.r.소유 · 운용': '샘플물류운용 (가상) · 샘플물류제1호 펀드',
      'i.s1.src': '* Source : 샘플 — 예시 수치로 작성한 양식 견본(가상 자산) · JK 캐피탈마켓 정리',
      'i.s2.hl': '용인 처인 · 영동고속도로 처인IC 2.4km · 지방도 321번 접도 (샘플)',
      'i.s2.lead': '소재지는 경기도 용인시 처인구 000이며, 광역 권역은 수도권 남부입니다. (샘플)',
      'i.s2.r.소재지': '경기도 용인시 처인구 000 — 샘플', 'i.s2.r.광역 권역': '수도권 남부',
      'i.s2.r.용도지역': '계획관리지역', 'i.s2.r.용적률': '280%',
      'i.s2.r.지하철역': '경강선 처인역 6.5km (샘플)', 'i.s2.r.접도 도로': '지방도 321번 왕복 4차선 접도 (샘플)',
      'i.s2.src': '* Source : 샘플 — 예시 수치로 작성한 양식 견본(가상 자산) · JK 캐피탈마켓 정리',
      'i.s3.hl': '지하 1층 ~ 지상 4층 · 연면적 12,705평 · 2개동 (샘플)',
      'i.s3.r.연면적': '42,000㎡(12,705평)', 'i.s3.r.대지면적': '15,000㎡(4,538평)',
      'i.s3.r.건축면적': '8,250㎡(2,496평)', 'i.s3.r.건폐율': '55%', 'i.s3.r.용적률': '280%',
      'i.s3.r.규모 (층수)': '지하 1층 ~ 지상 4층 · 2개동', 'i.s3.r.주구조': '철골조 · 샌드위치 패널 (샘플)',
      'i.s3.r.주차': '주차 120대 (샘플)', 'i.s3.r.주용도': '창고시설 (상온 70% / 저온 30%)', 'i.s3.r.준공': '2021-05',
      'i.s3.b0': '전층 직접 접안 · 층고 10m · 기둥 11m×11m 모듈 · 도크 24기 (샘플)',
      'i.s3.src': '* Source : 샘플 — 예시 수치로 작성한 양식 견본(가상 자산) · JK 캐피탈마켓 정리',
      'i.s4.hl': '임대율 100% · WALE 4.6년 · 임차인 2개사 (샘플)',
      'i.s4.lead': '현재 2개 임차인이 전 층을 임차 중이며, 면적 기준 평균 잔존 임대기간은 4.6년입니다. (샘플)',
      'i.s4.r.주요 임차인': 'A물류 60% (7,623평) · B식품 40% (5,082평) (샘플)',
      'i.s4.r.임대 면적': '12,705평 (100%)', 'i.s4.r.임대율': '100%', 'i.s4.r.공실률': '0%', 'i.s4.r.WALE': '4.6년',
      'i.s4.r.계약기간': 'A사 2023-08~2031-07 · B사 2024-02~2030-01 (샘플)',
      'i.s4.r.임대료': '상온 32,000원/평·월 · 저온 58,000원/평·월 (샘플)',
      'i.s4.r.임대보증금': '24억원 (샘플)', 'i.s4.r.연 임대료': '118억원 (샘플)', 'i.s4.r.관리비': '2,500원/평·월 (샘플)',
      'i.s4.b0': 'A물류 — 상온 7,623평(60%), 2023-08~2031-07, 연 76억원 (샘플)',
      'i.s4.b1': 'B식품 — 저온 5,082평(40%), 2024-02~2030-01, 연 42억원 (샘플)',
      'i.s4.b2': '임대율 100% · 공실 0% · WALE 4.6년 (면적 기준) (샘플)',
      'i.s4.b3': '임대보증금 24억원 · 연 임대료 118억원 (샘플)',
      'i.s4.b4': '매년 2.0% 임대료 인상 · 임차인 갱신 옵션 5년 (샘플)', 'i.s4.bn': '5',
      'i.s4.src': '* Source : 샘플 — 예시 수치로 작성한 양식 견본(가상 자산) · JK 캐피탈마켓 정리',
      'i.s5.hl': '샘플물류운용 (가상) · 펀드 만기 2029.3Q (샘플)',
      'i.s5.r.소유 · 운용': '샘플물류운용 (가상)', 'i.s5.r.펀드 · 리츠': '샘플물류제1호 펀드 (샘플)',
      'i.s5.r.만기': '2029.3Q (펀드)', 'i.s5.r.매입가': '700억원 (2021.05 매입, 샘플)', 'i.s5.r.매입시기': '2021-05',
      'i.s5.r.자금구조 (참고)': '선순위 대출 500억원 · 자기자본 200억원 · LTV 55% (샘플)',
      'i.s5.r.LTV': '55%', 'i.s5.r.금리': '4.6% (All-in, 샘플)', 'i.s5.r.대출 만기': '2029.1Q (샘플)',
      'i.s5.r.거래 현황': '비공개 매각 추진 (샘플)',
      'i.s5.b0': '근저당권 설정 — ○○은행 채권최고액 600억원 (샘플)',
      'i.s5.b1': '임대차계약서·등기부등본 원문은 실사(데이터룸) 후 확인 필요',
      'i.s5.b2': '자금구조는 예시이며, 대출 조건·만기는 대주 확인 필요', 'i.s5.bn': '3',
      'i.s5.src': '* Source : 샘플 — 예시 수치로 작성한 양식 견본(가상 자산) · JK 캐피탈마켓 정리'
    };
    Object.keys(o).forEach(function (k) { f[k] = o[k]; });
    for (var i = 0; i < 7; i++) f['i.s6.b' + i] = f['i.s6.b' + i] || '';
    tb['i.g.access'] = [['지하철역', '6.5km', '차량 10분 (샘플)'], ['고속도로 IC', '2.4km', '차량 4분 (샘플)'], ['공항', '78km', '차량 70분 (샘플)']];
    tb['i.g.floor'] = [
      ['4F', '3,015', '저온창고', 'A동 1,510 · B동 1,505'],
      ['3F', '3,015', '저온창고', 'A동 1,510 · B동 1,505'],
      ['2F', '3,015', '상온창고', 'A동 1,510 · B동 1,505'],
      ['1F', '3,015', '상온창고 · 하역장', 'A동 1,510 · B동 1,505'],
      ['B1F', '645', '주차 · 기계실', 'A동 322 · B동 323'],
      ['합계', '12,705', '', 'A동 6,362 · B동 6,343']
    ];
    return { f: f, tb: tb };
  }

  /* ── 진입점 ────────────────────────────────────────────────────────────── */
  function bind(v) {
    if (v.__tmBound) return;
    v.__tmBound = 1;
    v.addEventListener('input', onInput);
    v.addEventListener('keydown', onKeyDown);
    v.addEventListener('paste', onPaste);
    v.addEventListener('focusin', onFocusIn);
    v.addEventListener('click', onClick);
    window.addEventListener('resize', function () { if (CUR && CUR.editing) fitDoc(); });
  }
  function view(arg) {
    var v = document.getElementById('view'); if (!v) return;
    bind(v);
    arg = String(arg == null ? '' : arg);
    var hash = String(location.hash || '');
    var qi = hash.indexOf('?'), qs = qi >= 0 ? hash.slice(qi + 1) : '';
    if (!arg && qs) { var mm = qs.match(/(?:^|&)id=([^&]+)/); if (mm) { try { arg = decodeURIComponent(mm[1]); } catch (e) { arg = mm[1]; } } }
    if (arg === 'sample-teaser' || arg === 'sample-im') return renderSample(v, arg === 'sample-im' ? 'im' : 'teaser');
    if (arg) {
      var p = propOf(arg);
      if (!p) { try { p = propOf(decodeURIComponent(arg)); } catch (e) { /* noop */ } }
      if (p) {
        var pk = qs.match(/(?:^|&)k=(teaser|im)/);
        if (pk) {
          stOf(p.id).kind = pk[1]; save();
          /* 한 번 쓰고 주소에서 k= 를 뺍니다 — 새로 고침해도 방금 고른 문서 종류가 유지되게 */
          try { history.replaceState(null, '', location.pathname + location.search + '#/tm/' + encodeURIComponent(p.id)); } catch (e) { /* noop */ }
        }
        return renderEditor(v, p);
      }
    }
    return renderList(v);
  }

  window.JKCM_TEASER = {
    view: view,
    _state: function () { return { ST: ST, UI: UI }; },
    _model: function (id, kind) {
      var p = propOf(id); if (!p) return null;
      var M = merged(id, p, kind || stOf(id).kind);
      return buildModel(kind || stOf(id).kind, M.f, M.tb, { id: id });
    },
    _samples: function () { return { teaser: sampleTeaser(), im: sampleIm() }; }
  };
})();
