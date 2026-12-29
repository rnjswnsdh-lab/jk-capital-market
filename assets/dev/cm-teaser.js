/* ═══════════════════════════════════════════════════════════════════════════
   JK 캐피탈마켓 — 티저·TM 편집기 v3 (assets/dev/cm-teaser.js · 2026-12-30)
   ---------------------------------------------------------------------------
   NAI Korea v3 리뉴얼 사양 — 선택형 컨트롤 5종
     ① 문서 유형: TM(Teaser Memorandum) · IM(Information Memorandum) · Leasing Flyer
     ② 포맷 테마: A안 Classic NAI / B안 Modern Minimal White / C안 Bold Executive Navy
     ③ 목차(섹션) 체크박스: 선택 섹션만 출력 · page = order.indexOf(sec)+1 자동 재정렬
     ④ 담당자 체크박스(1~5명 · 팀 고정 순서)
     ⑤ 다운로드 포맷 [✓] PDF · [✓] PPTX (단독/동시)
   판형: 780×540pt (A4 가로 27.5×19.05cm) — 슬라이드 = ops(rect/line/img/text/table) 목록
     → HTML 렌더(화면·인쇄 PDF) / PptxGenJS 렌더(.pptx, 네이티브 편집 가능 텍스트·표)
   상태는 자산별 localStorage(jkcm:tm:v3)에 저장.
   ※ 참고: v2(블라인드 JKCM 브랜드 · A4 세로 티저/IM) → v3(NAI Korea 브랜드 · 가로 780×540pt)로 대체.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var W = 780, H = 540, ML = 40, CW = 700, WHITE = '#FFFFFF', MISS = '미확보';
  var BASE = 'assets/tm/v3/';
  var SKEY = 'jkcm:tm:v3';
  var SAMPLE_ID = 'sample-teheran';

  var CUR_T = null;   /* 빌드 중 현재 테마 — normParas 의 색상 코드(c:'P'|'A'|'C'|'W') 해석용 */
  var ST = { p: {} };
  try { var o0 = JSON.parse(localStorage.getItem(SKEY) || '{}'); if (o0 && o0.p && typeof o0.p === 'object') ST = o0; } catch (e) { /* noop */ }

  function save() { try { localStorage.setItem(SKEY, JSON.stringify(ST)); } catch (e) { /* noop */ } }

  /* ── 공통 유틸 ─────────────────────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function nf(n) { try { return Number(n || 0).toLocaleString('ko-KR'); } catch (e) { return String(n || 0); } }
  function clip(s, n) { var t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trim() + '…' : t; }
  function pad2(n) { return ('0' + n).slice(-2); }
  var MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.'];
  function docDateLabel() { var d = new Date(); return MONTHS[d.getMonth()] + ' ' + d.getFullYear(); }
  function asOfLabel() { var d = new Date(); return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()); }
  function dateStamp() { var d = new Date(); return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()); }
  function hhmm() { var d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function toast(m, err) { if (window.naiToast) window.naiToast(m, !!err); }
  function isMiss(v) { var t = String(v == null ? '' : v).trim(); return t === MISS || t === '' || t === '—'; }
  /* 값 또는 '미확보' */
  function m(v) { var t = String(v == null ? '' : v).trim(); return (t && t !== MISS) ? t : MISS; }
  function orMiss(v) { return m(v); }
  function pick() { for (var i = 0; i < arguments.length; i++) { var t = m(arguments[i]); if (t !== MISS) return t; } return ''; }

  /* ── 담당자 (팀 고정 순서 1~5) ─────────────────────────────────────────── */
  /* ※ 황지영 매니저 휴대번호 확인 필요: 010-4812-4676(기본 표기) vs 010-7316-0452(미확정 메모).
     UI·문서에는 010-4812-4676으로 깔끔하게 표기하고, 이 주석만 남긴다. */
  var CONTACTS = [
    { id: 'jin',   name: '서진 전무',     role: 'Managing Director / Senior Executive', phone: 'M. 010-9939-1756', mail: 'E. jin@naikorea.com',   chip: '서진 전무',     chipW: 40 },
    { id: 'kwon',  name: '권준오 상무',   role: 'Managing Director',                      phone: 'M. 010-7731-4316', mail: 'E. jk@naikorea.com',    chip: '권준오 상무',   chipW: 48 },
    { id: 'heidi', name: '정현아 차장',   role: 'Associate Director / Deputy GM',        phone: 'M. 010-9983-1210', mail: 'E. heidi@naikorea.com', chip: '정현아 차장',   chipW: 48 },
    { id: 'jack',  name: '양영준 대리',   role: 'Assistant Manager',                      phone: 'M. 010-2632-5031', mail: 'E. jack@naikorea.com',  chip: '양영준 대리',   chipW: 48 },
    { id: 'lisa',  name: '황지영 매니저', role: 'Manager',                                phone: 'M. 010-4812-4676', mail: 'E. lisa@naikorea.com',  chip: '황지영 매니저', chipW: 52 }
  ];

  /* ── 포맷 테마 토큰 (A/B/C) ────────────────────────────────────────────── */
  function themeOf(k) {
    if (k === 'B') return {
      key: 'B', label: 'B안 · Modern Minimal White', name: 'B안 미니멀 화이트',
      primary: '#1E293B', accent: '#C6A15B', accentText: '#9A7A39', accentOnDark: '#D9B87B', slate: '#475569',
      tile: '#F8FAFC', border: '#E2E8F0', text: '#1E293B', caption: '#64748B',
      headerFill: '#F1F5F9', headerColor: '#1E293B', firstFill: null, firstColor: '#1E293B',
      hlFill: '#F1F5F9', hlFill2: '#FBF7EE', eyebrowColor: '#9A7A39',
      cover: 'light', coverBg: '#FFFFFF', coverImg: 'cover_b.jpg', logoCover: 'assets/tm/brand/logo_head.png',
      panelBg: '#1E293B', panelChip: '#152233', panelLabel: '#D9B87B', panelText: '#FFFFFF', panelMuted: '#A8B6C8', panelLine: '#33455E', cardBar: '#C6A15B',
      takeawayStyle: 'light', takeawayBg: '#F8FAFC', takeawayAccent: '#C6A15B', takeawayLabel: '#9A7A39', takeawayText: '#1E293B',
      footerStyle: 'goldline', kpiStyle: 'air', kpiTop: '#C6A15B',
      coverTitle: '#1E293B', coverSub: '#475569', coverMuted: '#64748B', coverFaint: '#94A3B8',
      coverEyebrow: '#9A7A39', coverChipFill: '#1E293B', coverChipText: '#FFFFFF', coverChipBg: '#1E293B'
    };
    if (k === 'C') return {
      key: 'C', label: 'C안 · Bold Executive Navy', name: 'C안 이그제큐티브 네이비',
      primary: '#0E1B2E', accent: '#C6A15B', accentText: '#9A7A39', accentOnDark: '#C6A15B', slate: '#1D3557',
      tile: '#F3F5F8', border: '#DFE4EC', text: '#16202C', caption: '#546070',
      headerFill: '#0E1B2E', headerColor: '#FFFFFF', firstFill: '#F3F5F8', firstColor: '#0E1B2E',
      hlFill: '#E7EDF4', hlFill2: '#FAF3E3', eyebrowColor: '#C6A15B',
      cover: 'dark', coverBg: '#0E1B2E', coverImg: 'cover_c.jpg', logoCover: 'logo_dark_C.png',
      panelBg: '#0E1B2E', panelChip: '#17273E', panelLabel: '#C6A15B', panelText: '#FFFFFF', panelMuted: '#9FB0C5', panelLine: '#2A3B55', cardBar: '#C6A15B',
      takeawayStyle: 'dark', takeawayBg: '#0E1B2E', takeawayAccent: '#C6A15B', takeawayLabel: '#C6A15B', takeawayText: '#FFFFFF',
      footerStyle: 'navybar', kpiStyle: 'tile', kpiTop: '#C6A15B',
      coverTitle: '#FFFFFF', coverSub: '#C9D2DF', coverMuted: '#AEBBCB', coverFaint: '#6F8298',
      coverEyebrow: '#C6A15B', coverChipFill: '#C6A15B', coverChipText: '#0E1B2E', coverChipBg: '#C6A15B'
    };
    return {
      key: 'A', label: 'A안 · Classic NAI Editorial', name: 'A안 클래식 NAI',
      primary: '#0F172A', accent: '#B81D33', accentText: '#B81D33', accentOnDark: '#F08A96', slate: '#334155',
      tile: '#F1F5F9', border: '#D9DEE7', text: '#111827', caption: '#5B6573',
      headerFill: '#0F172A', headerColor: '#FFFFFF', firstFill: '#EDF1F6', firstColor: '#0F172A',
      hlFill: '#E3E9F1', hlFill2: '#FBEAEC', eyebrowColor: '#B81D33',
      cover: 'dark', coverBg: '#0F172A', coverImg: 'cover_a.png', logoCover: 'logo_dark_A.png',
      panelBg: '#0F172A', panelChip: '#1B2C44', panelLabel: '#F08A96', panelText: '#FFFFFF', panelMuted: '#9FB0C5', panelLine: '#2A3B55', cardBar: '#B81D33',
      takeawayStyle: 'dark', takeawayBg: '#0F172A', takeawayAccent: '#B81D33', takeawayLabel: '#F08A96', takeawayText: '#FFFFFF',
      footerStyle: 'redbar', kpiStyle: 'tile', kpiTop: '#B81D33',
      coverTitle: '#FFFFFF', coverSub: '#C9D2DF', coverMuted: '#AEBBCB', coverFaint: '#7F91A8',
      coverEyebrow: '#F08A96', coverChipFill: '#B81D33', coverChipText: '#FFFFFF', coverChipBg: '#B81D33'
    };
  }

  /* ── 섹션(목차) 정의 ───────────────────────────────────────────────────── */
  var SECTIONS = {
    tm: [
      { id: 'overview', no: '01', label: '자산 개요',               en: 'Asset Overview' },
      { id: 'location', no: '02', label: '입지 및 교통 여건',       en: 'Location & Accessibility' },
      { id: 'specs',    no: '03', label: '건물 스펙 및 층별 구성',  en: 'Building Specs & Floor Area' },
      { id: 'leasing',  no: '04', label: '임대 현황 요약',          en: 'Leasing Summary' },
      { id: 'process',  no: '05', label: '거래 개요 및 담당 연락처', en: 'Transaction & Contact' }
    ],
    im: [
      { id: 'exec',     no: '01', label: '투자 하이라이트',              en: 'Executive Summary' },
      { id: 'asset',    no: '02', label: '자산 개요 및 권리·소유 현황',  en: 'Asset Overview' },
      { id: 'location', no: '03', label: '입지 및 광역 교통 여건',       en: 'Location & Accessibility' },
      { id: 'market',   no: '04', label: '권역 시장 동향 (예시 지표)',   en: 'GBD Market Overview' },
      { id: 'comps',    no: '05', label: '인근 거래·임대 사례 비교',     en: 'Comparable Sales & Leases' },
      { id: 'specs',    no: '06', label: '건축·설비 상세 스펙',          en: 'Building Specs & Architecture' },
      { id: 'stacking', no: '07', label: '층별 스태킹 플랜 및 면적표',    en: 'Stacking Plan & Floor Area' },
      { id: 'rentroll', no: '08', label: '상세 렌트롤 (임차 현황)',       en: 'Detailed Rent Roll' },
      { id: 'expiry',   no: '09', label: '만기 프로파일 및 임대차 조건',  en: 'Lease Expiry & WALE' },
      { id: 'noi',      no: '10', label: '운영수지 요약 (NOI 예시)',      en: 'Operating Income Summary' },
      { id: 'process',  no: '11', label: '거래 구조·일정·담당 연락처',    en: 'Transaction Structure & Schedule' }
    ],
    flyer: [
      { id: 'flyer', no: '', label: '리징 플라이어', en: 'Leasing Flyer' }
    ]
  };
  var DOCTYPE_LABEL = { tm: 'Teaser Memorandum', im: 'Information Memorandum', flyer: 'Leasing Flyer' };
  var DOCTYPE_SHORT = { tm: 'TM', im: 'IM', flyer: 'Leasing Flyer' };

  /* ── 상태(자산별) ──────────────────────────────────────────────────────── */
  function stOf(id) {
    if (!ST.p[id] || typeof ST.p[id] !== 'object') ST.p[id] = {};
    var s = ST.p[id];
    if (s.docType !== 'tm' && s.docType !== 'im' && s.docType !== 'flyer') s.docType = 'tm';
    if (s.theme !== 'A' && s.theme !== 'B' && s.theme !== 'C') s.theme = 'A';
    if (!s.sec || typeof s.sec !== 'object') s.sec = {};
    if (!s.contacts || typeof s.contacts !== 'object') s.contacts = { jin: true, kwon: true, heidi: true, jack: true, lisa: true };
    if (!s.exportFmt || typeof s.exportFmt !== 'object') s.exportFmt = { pdf: true, pptx: true };
    if (!s.f || typeof s.f !== 'object') s.f = {};
    return s;
  }
  function secOn(st, docType, secId) {
    var o = st.sec[docType];
    if (!o || typeof o !== 'object') return true;
    return o[secId] !== false;
  }
  function contactSel(st) {
    var out = [];
    for (var i = 0; i < CONTACTS.length; i++) if (st.contacts[CONTACTS[i].id] !== false) out.push(CONTACTS[i]);
    return out;
  }
  function fmtOn(st, k) { return st.exportFmt[k] !== false; }

  /* ── 슬라이드 ops 엔진 (deck_engine.py 의 Slide 를 JS 로 옮김) ─────────── */
  function fixOv(ov) {
    if (!ov || !ov.c) return ov || {};
    var map = { P: CUR_T && CUR_T.primary, A: CUR_T && CUR_T.accentText, C: CUR_T && CUR_T.caption, W: '#FFFFFF' };
    var o2 = {}, k;
    for (k in ov) if (Object.prototype.hasOwnProperty.call(ov, k) && k !== 'c') o2[k] = ov[k];
    if (map[ov.c]) o2.color = map[ov.c];
    return o2;
  }
  function normParas(content) {
    if (content == null) return [[{ t: '', ov: {} }]];
    if (typeof content === 'string' || typeof content === 'number') return [[{ t: String(content), ov: {} }]];
    var out = [], i, j;
    for (i = 0; i < content.length; i++) {
      var p = content[i];
      if (typeof p === 'string' || typeof p === 'number') { out.push([{ t: String(p), ov: {} }]); continue; }
      if (Array.isArray(p)) {
        /* [텍스트, {옵션}] 튜플 한 개도 문단(런 1개)으로 인식 */
        if (p.length === 2 && (typeof p[0] === 'string' || typeof p[0] === 'number') && p[1] && typeof p[1] === 'object' && !Array.isArray(p[1]) && p[1].t === undefined) {
          out.push([{ t: String(p[0]), ov: fixOv(p[1]) }]); continue;
        }
        var runs = [];
        for (j = 0; j < p.length; j++) {
          var r = p[j];
          if (typeof r === 'string' || typeof r === 'number') runs.push({ t: String(r), ov: {} });
          else if (Array.isArray(r)) runs.push({ t: String(r[0] == null ? '' : r[0]), ov: fixOv(r[1]) });
          else if (r && typeof r === 'object') runs.push({ t: String(r.t == null ? '' : r.t), ov: fixOv(r.ov) });
        }
        out.push(runs);
      }
    }
    return out.length ? out : [[{ t: '', ov: {} }]];
  }

  function Slide(bg) { this.bg = bg || WHITE; this.ops = []; }
  Slide.prototype.rect = function (x, y, w, h, fill, line, lw, extra) {
    var op = { t: 'rect', x: x, y: y, w: w, h: h, fill: fill || null, line: line || null, lw: (lw == null ? 0.6 : lw) };
    if (extra) { if (extra.a) op.a = extra.a; if (extra.cls) op.cls = extra.cls; }
    this.ops.push(op); return this;
  };
  Slide.prototype.line = function (x1, y1, x2, y2, color, lw) {
    this.ops.push({ t: 'line', x1: x1, y1: y1, x2: x2, y2: y2, color: color || '#D9DEE7', lw: (lw == null ? 0.75 : lw) });
    return this;
  };
  Slide.prototype.img = function (name, x, y, w, h) {
    this.ops.push({ t: 'img', name: name, x: x, y: y, w: w, h: h }); return this;
  };
  Slide.prototype.text = function (x, y, w, h, content, opt) {
    opt = opt || {};
    this.ops.push({
      t: 'text', x: x, y: y, w: w, h: h, paras: normParas(content),
      size: (opt.size || 8.4), color: (opt.color || '#111827'), bold: !!opt.bold,
      align: (opt.align || 'left'), leading: (opt.leading || 1.32), valign: (opt.valign || 'top'),
      spaceAfter: (opt.spaceAfter || 0), hanging: (opt.hanging || 0), nowrap: !!opt.nowrap
    });
    return this;
  };
  Slide.prototype.table = function (x, y, w, cols, rows, o) {
    o = o || {};
    var tot = 0, i;
    for (i = 0; i < cols.length; i++) tot += cols[i];
    var colW = cols.map(function (c) { return c / tot * w; });
    var nr = rows.length;
    var hdr = o.header !== false;
    var headerH = o.headerH || 22, rowH = o.rowH || 23;
    var heights = o.rowHeights || [];
    if (!o.rowHeights) {
      if (hdr) heights.push(headerH);
      var bodyN = nr - (hdr ? 1 : 0);
      for (i = 0; i < bodyN; i++) heights.push(rowH);
    }
    this.ops.push({
      t: 'table', x: x, y: y, w: w, colW: colW, rows: rows, header: hdr,
      headerFill: o.headerFill || '#0F172A', headerColor: o.headerColor || '#FFFFFF',
      headerSize: o.headerSize || 7.7, fontSize: o.fontSize || 7.7,
      rowH: rowH, headerH: headerH, heights: heights,
      border: o.border || '#D9DEE7',
      firstColFill: (o.firstColFill === undefined ? '#EDF1F6' : o.firstColFill),
      firstColBold: o.firstColBold !== false,
      firstColColor: o.firstColColor || '#0F172A',
      pad: (o.pad == null ? 5 : o.pad),
      bodyColor: o.bodyColor || '#111827',
      cellAlign: o.cellAlign || 'left'
    });
    return this;
  };

  /* ── 공용 레이아웃 헬퍼 (nai_build_v3.py 이식) ─────────────────────────── */
  function header(S, T, eyebrow, headline, intro, hlSize) {
    hlSize = hlSize || 17.2;
    S.line(ML, 24, ML + CW, 24, T.border, 0.8);
    S.rect(ML, 30.4, 2.8, 8.4, T.accent);
    S.text(ML + 8, 29.4, 520, 12, eyebrow, { size: 8.2, bold: true, color: T.eyebrowColor, leading: 1.1 });
    S.img('assets/tm/brand/logo_head.png', ML + CW - 68, 25.5, 68, 68 * 148 / 472.0);
    S.text(ML, 44, CW, 26, [[headline, { size: hlSize, bold: true, color: T.primary }]], { size: hlSize, leading: 1.15 });
    if (intro) S.text(ML, 75, CW, 30, intro, { size: 9.8, color: '#3B4757', leading: 1.45 });
  }

  function footer(S, T, C, source) {
    S.text(ML, 497, 570, 12, source, { size: 6.7, color: T.caption, leading: 1.2 });
    S.text(ML + CW - 360, 497, 360, 12, C.name + '  ' + C.doc + '  |  ' + C.page, { size: 6.9, color: T.caption, align: 'right' });
    if (T.footerStyle === 'redbar') S.rect(0, 536.5, W, 3.5, T.accent);
    else if (T.footerStyle === 'goldline') { S.rect(0, 537.0, W, 1.3, T.accent); S.rect(0, 534.2, 36, 1.3, T.primary); }
    else { S.rect(0, 536.5, W, 3.5, T.primary); S.rect(0, 536.5, 46, 3.5, T.accent); }
  }

  function takeaway(S, T, text) {
    if (T.takeawayStyle === 'light') {
      S.rect(ML, 462, CW, 27, T.takeawayBg);
      S.line(ML, 462, ML + CW, 462, T.takeawayAccent, 0.9);
      S.line(ML, 489, ML + CW, 489, T.takeawayAccent, 0.9);
      S.rect(ML, 462, 3.4, 27, T.takeawayAccent);
    } else {
      S.rect(ML, 462, CW, 27, T.takeawayBg);
      S.rect(ML, 462, 4, 27, T.takeawayAccent);
    }
    S.text(ML + 14, 462, CW - 24, 27,
      [[['KEY TAKEAWAY   ', { size: 6.9, bold: true, color: T.takeawayLabel }], [text, { size: 8.8, bold: true, color: T.takeawayText }]]],
      { size: 8.8, valign: 'middle', leading: 1.2 });
  }

  function seclabel(S, T, x, y, title, w, size) {
    w = w || 240; size = size || 9.8;
    S.rect(x, y + 1.6, 2.6, size + 1.2, T.accent);
    S.text(x + 8, y - 1.5, w, size + 5, title, { size: size, bold: true, color: T.primary, leading: 1.1 });
  }

  function kpi(S, T, x, y, w, h, label, value, unit, sub, valsize) {
    valsize = valsize || 15.5;
    var runs = [[String(value == null ? '' : value), { size: valsize, bold: true, color: T.primary }]];
    if (unit) runs.push([String(unit), { size: valsize * 0.58, bold: true, color: T.primary }]);
    if (T.kpiStyle === 'air') {
      S.line(x, y, x + w, y, T.kpiTop, 1.0);
      S.text(x, y + 6.0, w, 10, label, { size: 7.0, color: T.caption });
      var vy = y + (h >= 56 ? 17.5 : 13.5);
      S.text(x, vy, w, 24, [runs], { size: valsize, leading: 1.0 });
      S.text(x, y + h - 11.0, w, 10, sub, { size: 6.4, color: T.caption });
      return;
    }
    S.rect(x, y, w, h, T.tile);
    S.rect(x, y, w, 2.4, T.kpiTop);
    S.text(x + 10, y + 6.0, w - 16, 10, label, { size: 7.1, color: T.caption });
    var vy2 = y + (h >= 56 ? 18.5 : 13.5);
    S.text(x + 10, vy2, w - 16, 24, [runs], { size: valsize, leading: 1.0 });
    S.text(x + 10, y + h - 11.0, w - 16, 10, sub, { size: 6.4, color: T.caption });
  }

  function tbl(S, T, x, y, w, cols, rows, o) {
    o = o || {};
    var opt = {
      header: o.header !== false,
      headerFill: o.headerFill || T.headerFill,
      headerColor: o.headerColor || T.headerColor,
      border: o.border || T.border,
      firstColFill: (o.firstColFill === undefined ? T.firstFill : o.firstColFill),
      firstColBold: o.firstColBold !== false,
      firstColColor: o.firstColColor || T.firstColor,
      bodyColor: o.bodyColor || T.text,
      headerSize: o.headerSize || 7.7,
      fontSize: o.fontSize || 7.7,
      rowH: o.rowH || 23,
      headerH: o.headerH || 22,
      pad: (o.pad == null ? 5 : o.pad),
      cellAlign: o.cellAlign || 'left',
      rowHeights: o.rowHeights || null
    };
    S.table(x, y, w, cols, rows, opt);
    if (T.key === 'B') S.line(x, y, x + w, y, T.accent, 0.9);
  }

  function checkbox(S, T, x, y, size, checked, fill, text, tcolor) {
    size = size || 9.6;
    var f = fill || T.accent;
    if (checked) {
      S.rect(x, y, size, size, f, f, 0.8);
      S.text(x, y + 0.6, size, size, '✓', { size: size * 0.68, bold: true, color: WHITE, align: 'center', leading: 1.0 });
    } else {
      S.rect(x, y, size, size, WHITE, f, 0.9);
    }
    if (text) S.text(x + size + 5, y - 0.6, 200, size + 3, text, { size: size * 0.78, bold: true, color: tcolor || T.primary, leading: 1.1 });
  }

  function timeline(S, T, y0, step, steps) {
    S.line(88.5, y0 + 5.5, 88.5, y0 + step * (steps.length - 1) + 5.5, T.border, 1.2);
    for (var i = 0; i < steps.length; i++) {
      var y = y0 + i * step;
      S.rect(85, y + 2.2, 7, 7, i === 0 ? T.accent : T.primary);
      S.text(28, y - 1, 54, 11, steps[i][0], { size: 7.0, bold: true, color: T.primary, align: 'right' });
      S.text(99, y - 2.5, 320, 12, steps[i][1], { size: 8.6, bold: true, color: T.primary });
      S.text(99, y + 10, 320, 11, steps[i][2], { size: 7.0, color: T.caption });
    }
  }

  /* CONTACT 패널 — 선택된 담당자(1~5명, 고정 순서)만 카드 자동 배치 */
  function contactPanel(S, T, sel, x, y, w, h) {
    x = (x == null ? 434.0 : x); y = (y == null ? 104.0 : y); w = (w == null ? 306.0 : w); h = (h == null ? 348.0 : h);
    var i;
    S.rect(x, y, w, h, T.panelBg);
    S.text(x + 12, y + 8, w - 24, 10, 'CONTACT', { size: 7.4, bold: true, color: T.panelLabel });
    S.text(x + 12, y + 18.5, 150, 18, [[['담당 연락처', { size: 12.5, bold: true, color: WHITE }]]], { size: 12.5, leading: 1.1 });
    S.text(x + 126, y + 24.5, 168, 11, '체크박스로 1~5명 선택', { size: 7.0, color: T.panelMuted, align: 'right' });

    /* 체크박스 칩 행 (5명 고정 순서 · 현재 선택 상태 표시) */
    S.rect(x + 12, y + 40, w - 24, 20, T.panelChip);
    var cx = x + 16.0;
    for (i = 0; i < CONTACTS.length; i++) {
      var c = CONTACTS[i], on = sel.indexOf(c) >= 0;
      if (on) {
        S.rect(cx, y + 45.8, 8.4, 8.4, T.accent);
        S.text(cx, y + 44.6, 8.4, 10, '✓', { size: 6.2, bold: true, color: WHITE, align: 'center', leading: 1.0 });
      } else {
        S.rect(cx, y + 45.8, 8.4, 8.4, null, T.panelMuted, 0.7);
      }
      S.text(cx + 11.5, y + 44.4, c.chipW - 10, 11, c.chip, { size: 7.0, color: on ? WHITE : T.panelMuted, nowrap: true });
      cx += c.chipW + 4;
    }

    /* 연락처 카드 2열 그리드 — 선택된 순서대로 배치, 빈 칸은 안내 */
    for (i = 0; i < 5; i++) {
      var col = i % 2, row = Math.floor(i / 2);
      var cx0 = x + 12 + col * 150, cy0 = y + 68 + row * 62;
      if (i < sel.length) {
        var cc = sel[i];
        S.rect(cx0, cy0, 144, 56, WHITE);
        S.rect(cx0, cy0, 2.5, 56, T.cardBar);
        S.text(cx0 + 10, cy0 + 5.5, 126, 13, cc.name, { size: 9.2, bold: true, color: T.primary });
        S.text(cx0 + 10, cy0 + 19, 126, 9, cc.role, { size: 5.9, color: T.caption });
        S.text(cx0 + 10, cy0 + 29.5, 126, 10, cc.phone, { size: 7.4, color: T.text, bold: true });
        S.text(cx0 + 10, cy0 + 40.5, 126, 10, cc.mail, { size: 6.7, color: T.caption });
      } else {
        S.rect(cx0, cy0, 144, 56, T.panelChip);
        S.text(cx0 + 10, cy0 + 8, 124, 40, '미선택', { size: 6.6, color: T.panelMuted, valign: 'middle' });
      }
    }
    /* 6번째 칸 — 선택 안내 박스 */
    var nx = x + 12 + 150, ny = y + 68 + 2 * 62;
    S.rect(nx, ny, 144, 56, T.panelChip);
    S.text(nx + 10, ny + 8, 124, 42,
      [[['선택 1~5명', { size: 7.2, bold: true, color: T.panelLabel }]],
       [['위 체크박스로 선택한 담당자만 이 영역에 자동 배치됩니다.', { size: 5.9, color: T.panelMuted }]]],
      { size: 6.2, leading: 1.4, spaceAfter: 2 });

    S.text(x + 12, y + 258, w - 24, 24,
      '체크박스 선택 상태는 자산별로 저장되며, PPTX·PDF 내보내기에도 동일하게 반영됩니다.',
      { size: 6.1, color: T.panelMuted, leading: 1.45 });
    S.line(x + 12, y + 296, x + w - 12, y + 296, T.panelLine, 0.8);
    S.img('logo_dark_' + T.key + '.png', x + 12, y + 303, 70, 70 * 148 / 472.0);
    S.text(x + 88, y + 310, 200, 18,
      [[['NAI Korea', { size: 7.6, bold: true, color: T.panelText }], ['  ·  Capital Markets', { size: 7.0, color: T.panelMuted }]],
       [['Commercial Real Estate Services, Worldwide', { size: 6.3, color: T.panelMuted }]]],
      { size: 7.0, leading: 1.35 });
  }

  /* 리징 플라이어 하단 CONTACT 스트립 — 선택된 담당자만 (1~5명) */
  function contactStrip(S, T, sel) {
    S.rect(40, 410, 700, 56, T.panelBg);
    S.rect(40, 410, 3.4, 56, T.accent);
    S.text(52, 416, 150, 10, 'CONTACT  ·  체크박스 1~5명 선택', { size: 6.4, bold: true, color: T.panelLabel });
    S.text(52, 428, 150, 14, 'NAI Korea', { size: 10.5, bold: true, color: WHITE });
    S.text(52, 444, 150, 10, 'Capital Markets · Advisory', { size: 6.5, color: T.panelMuted });
    if (!sel.length) {
      S.text(196, 430, 520, 16, '담당자 미선택 — 위 체크박스에서 1~5명을 선택하세요.', { size: 8.0, color: T.panelMuted });
      return;
    }
    var n = sel.length;
    var mw = (550 - (n - 1) * 5) / n;
    for (var i = 0; i < n; i++) {
      var c = sel[i], x = 40 + 150 + i * (mw + 5);
      S.rect(x, 415, mw, 46, WHITE);
      S.rect(x, 415, mw, 2.0, T.cardBar);
      S.text(x + 5, 421, mw - 16, 10, c.name, { size: 7.4, bold: true, color: T.primary });
      S.text(x + 5, 432, mw - 8, 9, c.phone, { size: 6.4, bold: true, color: T.text });
      S.text(x + 5, 443, mw - 8, 9, c.mail, { size: 5.6, color: T.caption });
      S.rect(x + mw - 12.5, 421.5, 7.2, 7.2, T.accent);
      S.text(x + mw - 12.5, 422.0, 7.2, 8, '✓', { size: 5.0, bold: true, color: WHITE, align: 'center', leading: 1.0 });
    }
  }

  /* 이미지 또는 미확보 자리표시 박스 */
  function imgOrPh(S, T, has, name, x, y, w, h, ph) {
    if (has) { S.img(name, x, y, w, h); return; }
    S.rect(x, y, w, h, T.tile, T.border, 0.8);
    S.text(x + 10, y + h / 2 - 8, w - 20, 16, ph || '이미지 미확보', { size: 7.6, color: T.caption, align: 'center', valign: 'middle' });
  }

  /* ── 표지 (TM / IM) ────────────────────────────────────────────────────── */
  function coverSlide(T, D, docType, total) {
    var S = new Slide(T.coverBg);
    S.img(T.coverImg, 0, 0, W, H);
    S.img(T.logoCover, 56, 42, 116, 116 * 148 / 472.0);
    var im = (docType === 'im');
    var eyebrow = im ? 'INFORMATION MEMORANDUM' : 'PROPERTY INTRODUCTION  ·  TEASER MEMORANDUM';
    S.text(56, 148, 440, 12, eyebrow, { size: 8.8, bold: true, color: T.coverEyebrow });
    var chip = im ? 'CONFIDENTIAL  ·  NDA 체결자 전용' : 'TEASER MEMORANDUM  ·  NDA 전 배포용';
    var cw_ = im ? 176 : 196;
    S.rect(56, 166, cw_, 21, T.coverChipBg);
    S.text(56 + 10, 166, cw_ - 16, 21, chip, { size: 8.0, bold: true, color: T.coverChipText, valign: 'middle', leading: 1.0 });
    S.text(56, 198, 450, 44, [[[D.name, { size: 33, bold: true, color: T.coverTitle }]]], { size: 33, leading: 1.05 });
    var dy = D.tag ? 0 : -18;
    if (D.tag) S.text(56, 247, 220, 18, [[[D.tag, { size: 12.5, bold: true, color: T.coverEyebrow }]]], { size: 12.5, leading: 1.1 });
    S.text(56, 270 + dy, 460, 32, D.cover.sub, { size: 10.6, color: T.coverSub, leading: 1.5 });
    S.rect(56, 306 + dy, 54, 1.8, T.accent);
    S.text(56, 316 + dy, 420, 44, im ? D.cover.detIM : D.cover.detTM, { size: 8.8, color: T.coverMuted, leading: 1.55 });
    var docline = im ? 'INFORMATION MEMORANDUM  ·  NDA 체결자 전용' : 'TEASER MEMORANDUM  ·  NDA 전 배포용';
    var conf = im
      ? 'CONFIDENTIAL · 본 IM은 NDA 체결자에게만 제공되며, 사전 서면 동의 없이 제3자 배포를 금합니다.'
      : 'CONFIDENTIAL · 본 TM은 비공개 검토용으로, 사전 서면 동의 없이 제3자 배포를 금합니다.';
    var note = im
      ? (D.cover.noteIM || '본 자료의 모든 수치는 예시를 위한 가상 샘플이며 투자 권유가 아닙니다.')
      : (D.cover.noteTM || 'NDA 체결 전 배포용 블라인드 요약본 — 렌트롤·임대료·가격 등 상세 정보는 NDA 후 IM에서 제공합니다.');
    S.text(56, 400 + dy, 420, 12, docline, { size: 7.6, bold: true, color: T.coverEyebrow });
    S.text(56, 414 + dy, 420, 12, conf, { size: 6.9, color: T.coverMuted });
    S.text(56, 427 + dy, 420, 12, note, { size: 6.9, color: T.coverMuted });
    S.text(56, 456 + dy, 360, 12, 'NAI Korea   |   Capital Markets · Advisory', { size: 8.4, color: T.coverSub });
    S.text(56, 474 + dy, 220, 16, docDateLabel(), { size: 11.0, bold: true, color: T.coverTitle });
    S.text(56, 500 + dy, 420, 10, [D.cover.faint, total ? '총 ' + total + '페이지' : ''].filter(Boolean).join('  ·  '), { size: 6.4, color: T.coverFaint });
    return S;
  }

  /* ── 목차 (IM · 섹션 선택형) ───────────────────────────────────────────── */
  function tocSlide(T, D, chosen, total) {
    var S = new Slide();
    var n = chosen.length;
    header(S, T, 'TABLE OF CONTENTS   ·   목차 (섹션 선택형)', '목차 — 체크박스로 출력할 섹션을 선택합니다.',
      [[['선택한 섹션만 출력되며, 페이지 번호는 선택에 따라 자동 재정렬됩니다. '],
        ['(선택 ' + n + '개 섹션 · 총 ' + total + '페이지)', { bold: true, color: T.primary }]]]);

    function item(x, y, idx, sec) {
      var w = 334, pg = pad2(idx + 3);
      S.rect(x, y + 2.5, 10.6, 10.6, T.accent, T.accent, 0.8);
      S.text(x, y + 3.2, 10.6, 10, '✓', { size: 7.2, bold: true, color: WHITE, align: 'center', leading: 1.0 });
      S.text(x + 18, y - 1.5, 26, 18, sec.no, { size: 11.2, bold: true, color: T.accent });
      S.text(x + 46, y - 2.6, 232, 14, sec.label, { size: 9.2, bold: true, color: T.primary });
      S.text(x + 46, y + 10.6, 232, 10, sec.en, { size: 6.1, color: T.caption });
      S.text(x + w - 36, y - 1.5, 36, 18, pg, { size: 10.4, bold: true, color: T.primary, align: 'right' });
      S.line(x + 46, y + 25.5, x + w, y + 25.5, T.border, 0.6);
      /* 목차 행 클릭 → 섹션 선택 토글 (편집기 전용 · 인쇄/PPTX 에서는 무시) */
      S.rect(x, y - 3, w, 32, null, null, 0, { a: { 'data-v3-togglesec': sec.id }, cls: 'v3-hit' });
    }
    var y0 = 124.0, step = 40.0, i;
    var col1 = Math.min(6, n);
    for (i = 0; i < col1; i++) item(40, y0 + i * step, i, chosen[i]);
    for (i = 6; i < n; i++) item(406, y0 + (i - 6) * step, i, chosen[i]);

    /* 선택 요약 박스 */
    var bx = 406, by = 322, bw = 334, bh = 62;
    S.rect(bx, by, bw, bh, T.tile);
    S.rect(bx, by, 2.6, bh, T.accent);
    S.text(bx + 10, by + 6, 100, 10, '선택 요약', { size: 7.0, bold: true, color: T.accentText });
    S.text(bx + 66, by + 4, 260, 12,
      [[[n + ' / 11 섹션 선택', { bold: true, color: T.primary }],
        ['   ·   총 ' + total + ' 페이지 (표지 1 + 목차 1 + 본문 ' + n + ')', {}]]],
      { size: 7.6, color: T.caption });
    checkbox(S, T, bx + 10, by + 23, 8.2, true);
    S.text(bx + 23, by + 21.2, 110, 10, '선택 — 출력', { size: 6.5, color: T.text });
    checkbox(S, T, bx + 100, by + 23, 8.2, false);
    S.text(bx + 113, by + 21.2, 110, 10, '해제 — 미출력', { size: 6.5, color: T.text });
    S.text(bx + 10, by + 38, bw - 20, 20,
      '해제한 섹션은 출력에서 제외되고 이후 페이지 번호가 자동으로 재정렬됩니다. 섹션 선택 상태는 자산별로 저장되며 PDF·PPTX 내보내기에 동일 반영됩니다.',
      { size: 6.1, color: T.caption, leading: 1.4 });

    /* 현재 설정 요약 스트립 (선택형 컨트롤 5종) */
    seclabel(S, T, 40, 392, '선택형 컨트롤 5종 — 현재 문서 설정', 420, 8.6);
    var ctx_ = D._ctx || {};
    var boxes = [
      ['① 문서 유형', 'IM · Information Memorandum'],
      ['② 포맷 테마', (ctx_.themeLabel || 'A안') + (ctx_.themeShort ? ' · ' + ctx_.themeShort : '')],
      ['③ 목차 섹션', n + ' / 11 섹션 선택 · 자동 페이지 재정렬'],
      ['④ 담당자', (ctx_.contactN != null ? ctx_.contactN : 5) + ' / 5명 (팀 고정 순서)'],
      ['⑤ 다운로드', (ctx_.fmtLabel || 'PDF · PPTX')]
    ];
    var bw2 = (CW - 4 * 6) / 5.0;
    for (i = 0; i < boxes.length; i++) {
      var bx0 = 40 + i * (bw2 + 6);
      S.rect(bx0, 408, bw2, 42, T.tile);
      S.rect(bx0, 408, bw2, 1.8, T.accent);
      S.text(bx0 + 7, 413, bw2 - 10, 9, boxes[i][0], { size: 6.3, color: T.caption });
      S.text(bx0 + 7, 425, bw2 - 12, 20, boxes[i][1], { size: 6.8, bold: true, color: T.primary, leading: 1.2 });
    }

    footer(S, T, { page: 2, doc: 'Information Memorandum', name: D.name },
      '* Source : NAI Korea Capital Markets · Advisory — 본 목차의 체크박스는 편집기(cm-teaser.js)의 섹션 선택 UI와 동일한 사양');
    return S;
  }

  /* ── TM 슬라이드 ───────────────────────────────────────────────────────── */
  function tmOverview(T, D, C) {
    var S = new Slide(), o = D.ov, i;
    header(S, T, o.eyebrow, o.headline, o.intro);
    for (i = 0; i < 5; i++) {
      var k = o.kpis[i] || ['', '', '', ''];
      kpi(S, T, 40 + i * (133.6 + 8), 122, 133.6, 58, k[0], k[1], k[2], k[3]);
    }
    tbl(S, T, 40, 188, 348, [100, 248], o.rows, { header: false, rowH: 23.2, fontSize: 7.7, pad: 5 });
    imgOrPh(S, T, D.hasImg.building, 'building_card.jpg', 404, 188, 336, 136, '자산 전경 이미지 — 미확보');
    S.text(404, 326, 336, 10, o.photoCap, { size: 6.5, color: T.caption });
    seclabel(S, T, 404, 341, 'Key Facts', 200);
    S.text(404, 356, 336, 92, o.facts, { size: 8.0, color: T.text, leading: 1.34, spaceAfter: 3.5, hanging: 9 });
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  function locationSlide(T, D, mode, C) {
    var S = new Slide(), o = D.loc;
    header(S, T, mode === 'im' ? o.eyebrowIM : o.eyebrowTM, o.headline, o.intro);
    imgOrPh(S, T, D.hasImg.map, 'map_location.jpg', 40, 124, 430, 306, '위치 모식도 — 미확보');
    S.text(40, 433, 430, 10, o.caption, { size: 6.4, color: T.caption });
    seclabel(S, T, 486, 112, '거리 · 접근성', 254);
    tbl(S, T, 486, 126, 254, [116, 138], [['구분', '소요 · 거리']].concat(o.access),
      { header: true, headerH: 20, rowH: 21.3, fontSize: 7.4, headerSize: 7.4, pad: 4 });
    seclabel(S, T, 486, 348, '입지 특징', 254);
    S.text(486, 362, 254, 92, o.features, { size: 8.0, color: T.text, leading: 1.34, spaceAfter: 4, hanging: 9 });
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  function tmSpecs(T, D, C) {
    var S = new Slide(), o = D.tspec;
    header(S, T, o.eyebrow, o.headline, o.intro);
    imgOrPh(S, T, D.hasImg.stacking, 'stacking.jpg', 40, 124, 350, 322, '층별 스태킹 플랜 — 미확보');
    S.text(40, 448, 350, 10, o.caption, { size: 6.4, color: T.caption });
    seclabel(S, T, 406, 112, '건축 · 설비 스펙', 334);
    tbl(S, T, 406, 124, 334, [98, 236], [['구분', '내용']].concat(o.rows),
      { header: true, headerH: 20, rowH: 21.8, fontSize: 7.5, headerSize: 7.5, pad: 4.5 });
    seclabel(S, T, 406, 391, '층별 면적 구성', 334);
    S.text(406, 404, 334, 54, o.bullets, { size: 7.5, color: T.text, leading: 1.32, spaceAfter: 2.5, hanging: 9 });
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  function tmLeasing(T, D, C) {
    var S = new Slide(), o = D.lease, i;
    header(S, T, o.eyebrow, o.headline, o.intro);
    var kw = (CW - 20) / 3.0;
    for (i = 0; i < 3; i++) {
      var k = o.kpis[i] || ['', '', '', ''];
      kpi(S, T, 40 + i * (kw + 10), 116, kw, 52, k[0], k[1], k[2], k[3], 15.5);
    }
    seclabel(S, T, 40, 175, '임차인 업종 비중', 220, 9.4);
    S.text(250, 177.5, 150, 10, o.donutCap, { size: 6.2, color: T.caption, align: 'right' });
    imgOrPh(S, T, D.hasImg.donut, 'donut.png', 40, 191, 360, 136, '임차인 업종 비중 차트 — 미확보');
    seclabel(S, T, 40, 330, '연도별 만기 도래 면적', 220, 9.4);
    S.text(250, 332.5, 150, 10, o.expiryCap, { size: 6.2, color: T.caption, align: 'right' });
    imgOrPh(S, T, D.hasImg.expiry, 'expiry.png', 40, 342, 360, 114, '연도별 만기 도래 면적 차트 — 미확보');

    seclabel(S, T, 416, 175, o.tenantsTitle || '주요 임차인 (익명 · 가상)', 220, 9.4);
    if (o.tenants && o.tenants.length) {
      var rows = [['임차인', '층', '면적 (㎡ / 평)', '만기']];
      o.tenants.forEach(function (t) {
        rows.push([
          { text: t[0], sub: t[1], bold: true, fill: null, color: T.primary, align: 'left', size: 7.4, subSize: 6.2, subColor: T.caption, pad: 5 },
          { text: t[2], align: 'center', size: 7.2 },
          { text: t[3], sub: t[4], align: 'right', size: 7.2, subSize: 6.0, fill: null, pad: 5 },
          { text: t[5], align: 'center', size: 7.6, bold: true, fill: null, pad: 3, color: T.primary }
        ]);
      });
      tbl(S, T, 416, 191, 324, [98, 50, 88, 56], rows,
        { header: true, headerH: 20, rowH: 26, fontSize: 7.2, headerSize: 7.2, firstColFill: null, pad: 4 });
    } else {
      S.rect(416, 191, 324, 150, T.tile);
      S.rect(416, 191, 2.6, 150, T.accent);
      S.text(430, 199, 296, 14, '주요 임차인 — 미확보', { size: 8.4, bold: true, color: T.primary });
      S.text(430, 218, 296, 110, o.noTenantsNote || '물건 DB에 임차인별 렌트롤(층·면적·만기) 기록이 없습니다. NDA 체결 후 IM·데이터룸에서 제공합니다.', { size: 7.4, color: '#3B4757', leading: 1.5 });
    }
    S.text(416, 380, 324, 76, o.bullets, { size: 7.6, color: T.text, leading: 1.33, spaceAfter: 3.0, hanging: 9 });
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  function tmProcess(T, D, sel, C) {
    var S = new Slide(), o = D.tproc;
    header(S, T, o.eyebrow, o.headline, o.intro);
    seclabel(S, T, 40, 112, '거래 절차 (안)', 200);
    timeline(S, T, 130.0, 31.0, o.steps);
    S.rect(40, 330, 380, 122, T.tile);
    S.rect(40, 330, 2.5, 122, T.accent);
    S.text(54, 337, 360, 12, '비밀유지 및 유의사항 (Confidentiality & Disclaimer)', { size: 7.8, bold: true, color: T.primary });
    S.text(54, 351, 356, 96, o.disclaimer, { size: 6.9, color: '#3B4757', leading: 1.54 });
    contactPanel(S, T, sel);
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  /* ── IM 슬라이드 ①: Executive Summary ──────────────────────────────────── */
  function imExec(T, D, C) {
    var S = new Slide(), o = D.exec, i;
    header(S, T, o.eyebrow, o.headline, o.intro);
    var kw = (CW - 5 * 7) / 6.0;
    for (i = 0; i < 6; i++) {
      var k = o.kpis[i] || ['', '', '', ''];
      kpi(S, T, 40 + i * (kw + 7), 114, kw, 54, k[0], k[1], k[2], k[3], 14.8);
    }
    var cw2 = (CW - 14) / 2.0;
    for (i = 0; i < 4; i++) {
      var p = o.pillars[i] || ['', '', '', ''];
      var col = i % 2, row = Math.floor(i / 2);
      var x = 40 + col * (cw2 + 14), y = 178 + row * 136;
      S.rect(x, y, cw2, 126, T.tile);
      S.rect(x, y, cw2, 2.6, T.accent);
      S.text(x + 12, y + 10, 30, 18, p[0], { size: 12.5, bold: true, color: T.accent });
      S.text(x + 38, y + 11.5, cw2 - 46, 14, p[1], { size: 10.8, bold: true, color: T.primary });
      S.text(x + 12, y + 35, cw2 - 24, 52, p[2], { size: 8.5, color: '#3B4757', leading: 1.5 });
      S.line(x + 12, y + 88, x + cw2 - 12, y + 88, T.border, 0.8);
      S.text(x + 12, y + 94, cw2 - 24, 14, p[3], { size: 8.4, bold: true, color: T.accentText });
    }
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  /* ── IM 슬라이드 ②: Asset Overview ─────────────────────────────────────── */
  function imAsset(T, D, C) {
    var S = new Slide(), o = D.asset, i;
    header(S, T, o.eyebrow, o.headline, o.intro);
    seclabel(S, T, 40, 112, '자산 프로필', 200);
    tbl(S, T, 40, 126, 372, [100, 272], o.profile, { header: false, rowH: 23.0, fontSize: 7.5, pad: 5 });
    S.text(40, 412, 372, 20, o.profileNote, { size: 6.4, color: T.caption, leading: 1.4 });

    seclabel(S, T, 424, 112, o.rightsTitle, 316);
    tbl(S, T, 424, 126, 316, [86, 230], [o.rightsHdr].concat(o.rights),
      { header: true, headerH: 20, rowH: 25.5, fontSize: 7.2, headerSize: 7.2, pad: 4.5 });

    seclabel(S, T, 424, 316, '소유 · 관리 구조', 200);
    var bx = [424, 534, 644], bw = 96;
    for (i = 0; i < 3; i++) {
      var b = o.boxes[i] || ['', '', ''];
      var x = bx[i];
      S.rect(x, 332, bw, 50, T.tile);
      S.rect(x, 332, bw, 2.0, T.accent);
      S.text(x + 7, 337, bw - 10, 9, b[0], { size: 6.2, color: T.caption });
      S.text(x + 7, 347, bw - 10, 12, b[1], { size: 7.4, bold: true, color: T.primary });
      S.text(x + 7, 360, bw - 10, 12, b[2], { size: 6.6, color: T.text });
      if (i < 2) S.text(x + bw + 2.5, 350, 12, 18, '›', { size: 13, bold: true, color: T.accent, align: 'center' });
    }
    S.text(424, 392, 316, 62, o.bullets, { size: 7.4, color: T.text, leading: 1.36, spaceAfter: 3.0, hanging: 9 });
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  /* ── IM 슬라이드 ④: Market Overview ────────────────────────────────────── */
  function imMarket(T, D, C) {
    var S = new Slide(), o = D.market;
    header(S, T, o.eyebrow, o.headline, o.intro);
    imgOrPh(S, T, D.hasImg.market, 'market_gbd.png', 40, 122, 360, 200, '권역 시장 지표 차트 — 미확보');
    S.text(40, 324, 360, 10, o.imgCap, { size: 6.4, color: T.caption });
    S.text(40, 342, 360, 112, o.bullets, { size: 7.8, color: T.text, leading: 1.36, spaceAfter: 4.5, hanging: 9 });
    seclabel(S, T, 424, 112, o.cmpTitle, 316);
    tbl(S, T, 424, 126, 316, [116, 92, 108], o.cmpRows, { header: true, headerH: 20, rowH: 26, fontSize: 7.3, headerSize: 7.3, pad: 4.5 });
    seclabel(S, T, 424, 312, o.commentTitle, 316);
    S.text(424, 326, 316, 112, o.commentary, { size: 7.8, color: T.text, leading: 1.38, spaceAfter: 4.5, hanging: 9 });
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  /* ── IM 슬라이드 ⑤: Comparable Sales & Leases ──────────────────────────── */
  function imComps(T, D, C) {
    var S = new Slide(), o = D.comps;
    header(S, T, o.eyebrow, o.headline, o.intro);
    var AL1 = ['left', 'center', 'right', 'center', 'right', 'right', 'center', 'left'];
    var AL2 = ['left', 'center', 'right', 'center', 'right', 'right', 'right', 'center'];
    function toRows(src, aligns, avgRow) {
      var out = src.map(function (r) {
        return r.map(function (v, ci) { return { text: String(v == null ? '' : v), align: aligns[ci] || 'left' }; });
      });
      if (avgRow) out.push(avgRow.map(function (v, ci) {
        return { text: String(v == null ? '' : v), align: aligns[ci] || 'left', bold: true, fill: T.hlFill };
      }));
      return out;
    }
    seclabel(S, T, 40, 110, 'A. 비교 거래 사례 (매각 · 가상 예시)', 420, 9.0);
    var hdr = ['구분', '권역', '연면적 (㎡)', '거래시점', '거래가액 (억원)', '평당가 (만원/평)', 'Cap Rate', '비고'];
    tbl(S, T, 40, 124, 700, [50, 56, 80, 62, 88, 94, 64, 206], [hdr].concat(toRows(o.sales, AL1, o.salesAvg)),
      { header: true, headerH: 19, rowH: 21.5, fontSize: 7.2, headerSize: 7.0, pad: 4 });
    seclabel(S, T, 40, 278, 'B. 비교 임대 사례 (가상 예시)', 420, 9.0);
    var hdr2 = ['구분', '권역', '임대면적 (㎡)', '층', '명목임대료 (원/평·월)', '관리비 (원/평·월)', 'NOC (원/평·월)', '시점'];
    tbl(S, T, 40, 292, 700, [70, 56, 84, 44, 122, 112, 106, 60], [hdr2].concat(toRows(o.leaseRows, AL2, o.leaseOurs)),
      { header: true, headerH: 19, rowH: 21.5, fontSize: 7.2, headerSize: 7.0, pad: 4 });
    S.text(40, 408, 700, 44, o.notes, { size: 6.4, color: T.caption, leading: 1.45 });
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  /* ── IM 슬라이드 ⑥: Building Specs ─────────────────────────────────────── */
  function imSpecs(T, D, C) {
    var S = new Slide(), o = D.ispec;
    header(S, T, o.eyebrow, o.headline, o.intro);
    tbl(S, T, 40, 124, 372, [96, 276], [['구분', '내용']].concat(o.rows),
      { header: true, headerH: 20, rowH: 22.3, fontSize: 7.4, headerSize: 7.4, pad: 4.5 });
    seclabel(S, T, 424, 112, o.planeTitle, 316);
    if (D.hasImg.plane) {
      S.rect(424, 128, 316, 142, WHITE, T.border, 0.8);
      S.rect(432, 136, 206, 126, '#DCE6F0');
      S.rect(644, 136, 88, 126, '#E3E7EE');
      S.text(436, 178, 198, 30,
        [[[o.plane.avail, { size: 8.4, bold: true, color: T.primary }]],
         [[o.plane.sub, { size: 6.4, color: T.caption }]]],
        { size: 8.4, align: 'center', leading: 1.5 });
      S.text(646, 170, 84, 56,
        [[[o.plane.core, { size: 6.8, bold: true, color: T.text }]],
         [[o.plane.coreArea, { size: 7.0, bold: true, color: T.text }]],
         [[o.plane.corePct, { size: 6.4, color: T.caption }]]],
        { size: 6.8, align: 'center', leading: 1.45 });
    } else {
      S.rect(424, 128, 316, 142, T.tile, T.border, 0.8);
      S.text(434, 190, 296, 18, o.planeNote, { size: 7.6, color: T.caption, align: 'center', valign: 'middle' });
    }
    S.text(424, 274, 316, 10, D.hasImg.plane ? o.planeNote : '', { size: 6.3, color: T.caption });
    seclabel(S, T, 424, 294, '층별 면적 유형', 316);
    S.text(424, 310, 316, 100, o.planeBullets, { size: 7.7, color: T.text, leading: 1.36, spaceAfter: 3.5, hanging: 9 });
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  /* ── IM 슬라이드 ⑦: Stacking Plan ──────────────────────────────────────── */
  function imStacking(T, D, C) {
    var S = new Slide(), o = D.stacking;
    header(S, T, o.eyebrow, o.headline, o.intro);
    imgOrPh(S, T, D.hasImg.stacking, 'stacking.jpg', 40, 118, 350, 322, '층별 스태킹 플랜 — 미확보');
    S.text(40, 442, 350, 10, o.caption, { size: 6.4, color: T.caption });
    var hdr = ['층', '총면적 (㎡)', '임대가능 (㎡)', '임대중 (㎡)', '공실 (㎡)', '임차인'];
    var rows = [hdr];
    (o.rows || []).forEach(function (r) {
      var isSum = /^(지상 소계|합계|소계)$/.test(String(r[0]).trim());
      rows.push(r.map(function (v, ci) {
        var c = { text: String(v == null ? '' : v), align: (ci === 0 ? (isSum ? 'left' : 'center') : 'right') };
        if (isSum) { c.bold = true; c.fill = T.hlFill; c.color = T.primary; if (ci === 5) c.align = 'center'; }
        else if (ci === 4 && String(v) !== '0.00' && String(v) !== '—' && String(v) !== MISS) { c.bold = true; c.color = T.accentText; c.fill = T.hlFill2; }
        return c;
      }));
    });
    tbl(S, T, 406, 124, 334, [50, 56, 56, 56, 46, 70], rows,
      { header: true, headerH: 20, rowH: 23.0, fontSize: 6.9, headerSize: 6.6, pad: 3.5, cellAlign: 'right' });
    S.text(406, 424, 334, 28, o.note, { size: 6.2, color: T.caption, leading: 1.4 });
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  /* ── IM 슬라이드 ⑧: Detailed Rent Roll ─────────────────────────────────── */
  function imRentroll(T, D, C) {
    var S = new Slide(), o = D.rentroll, i;
    header(S, T, o.eyebrow, o.headline, o.intro);
    var kw = (CW - 4 * 8) / 5.0;
    for (i = 0; i < 5; i++) {
      var k = o.kpis[i] || ['', '', '', ''];
      kpi(S, T, 40 + i * (kw + 8), 112, kw, 44, k[0], k[1], k[2], k[3], 13.8);
    }
    if (o.tenants && o.tenants.length) {
      var hdr = [{ text: '임차인', align: 'left' }, '층', '임대면적 (㎡ / 평)', '보증금 (원)', '월 임대료 (원)',
        '월 관리비 (원)', 'NOC (원/평·월)', '계약기간', '갱신옵션'];
      var rows = [hdr];
      o.tenants.forEach(function (t) {
        rows.push([
          { text: t[0], sub: t[1], bold: true, color: T.primary, align: 'left', size: 7.4, subSize: 6.2, subColor: T.caption, pad: 4 },
          { text: t[2], align: 'center', size: 6.9 },
          { text: t[3], sub: t[4], align: 'right', size: 7.2, subSize: 6.0, pad: 4 },
          { text: t[5], align: 'right', size: 7.2 },
          { text: t[6], align: 'right', size: 7.2, bold: true },
          { text: t[7], align: 'right', size: 7.2 },
          { text: t[8], align: 'right', size: 7.2 },
          { text: t[9], sub: t[10], align: 'center', size: 6.8, subSize: 6.0 },
          { text: t[11], align: 'center', size: 6.8 }
        ]);
      });
      if (o.vacancy) {
        var v = o.vacancy;
        rows.push([
          { text: '공실', sub: v.label, bold: true, color: T.accentText, align: 'left', size: 7.4, subSize: 6.2, subColor: T.caption, pad: 4, fill: T.hlFill2 },
          { text: v.floors, align: 'center', size: 6.9, fill: T.hlFill2 },
          { text: v.area, sub: v.py, align: 'right', size: 7.2, subSize: 6.0, pad: 4, fill: T.hlFill2 },
          { text: '—', align: 'right', size: 7.2, fill: T.hlFill2 },
          { text: '—', align: 'right', size: 7.2, fill: T.hlFill2 },
          { text: '—', align: 'right', size: 7.2, fill: T.hlFill2 },
          { text: '—', align: 'right', size: 7.2, fill: T.hlFill2 },
          { text: '—', align: 'center', size: 6.8, fill: T.hlFill2 },
          { text: '공실', align: 'center', size: 6.8, fill: T.hlFill2 }
        ]);
      }
      if (o.total) {
        var tt = o.total;
        var hc = function (t, align, bold) { return { text: t, fill: T.hlFill, bold: bold !== false, align: align || 'right', color: T.primary }; };
        rows.push([
          { text: '합계 / 평균', sub: tt.sub, bold: true, align: 'left', size: 7.3, subSize: 5.9, subColor: T.caption, pad: 4, fill: T.hlFill },
          hc('—', 'center'),
          { text: tt.area, sub: tt.py, align: 'right', bold: true, size: 7.2, subSize: 6.0, fill: T.hlFill },
          hc(tt.dep), hc(tt.rent), hc(tt.maint), hc(tt.noc), hc(tt.wale, 'center'), hc('—', 'center', false)
        ]);
      }
      tbl(S, T, 40, 164, 700, [112, 46, 68, 76, 76, 74, 60, 112, 76], rows,
        { header: true, headerH: 24, rowH: 26.5, fontSize: 7.2, headerSize: 6.6, pad: 3.5, cellAlign: 'right' });
    } else {
      S.rect(40, 164, 700, 210, T.tile);
      S.rect(40, 164, 2.6, 210, T.accent);
      S.text(54, 174, 660, 16, '상세 렌트롤 — 미확보', { size: 9.4, bold: true, color: T.primary });
      S.text(54, 196, 660, 150, o.noTenantsNote || '물건 DB에 임차인별 렌트롤(면적·보증금·임대료·관리비·NOC·계약기간) 기록이 없습니다. NDA 체결 후 IM·데이터룸에서 제공합니다.', { size: 8.0, color: '#3B4757', leading: 1.55 });
    }
    S.text(40, 406, 700, 44, o.notes, { size: 6.9, color: T.text, leading: 1.4, spaceAfter: 2.0, hanging: 9 });
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  /* ── IM 슬라이드 ⑨: Lease Expiry & WALE ────────────────────────────────── */
  function imExpiry(T, D, C) {
    var S = new Slide(), o = D.expiry, i;
    header(S, T, o.eyebrow, o.headline, o.intro);
    imgOrPh(S, T, D.hasImg.expiryBig, 'expiry_big.png', 40, 122, 360, 150, '연도별 만기 도래 면적 차트 — 미확보');
    S.text(40, 274, 360, 10, o.imgCap, { size: 6.3, color: T.caption });
    seclabel(S, T, 40, 294, '만기 집중 리스크 점검', 316);
    S.text(40, 310, 360, 142, o.bullets, { size: 7.7, color: T.text, leading: 1.38, spaceAfter: 4.0, hanging: 9 });
    var hdr = ['만기', '임차인', '면적 (㎡)', '비중', '누적', '잔존', '비고'];
    var rows = [hdr];
    (o.rows || []).forEach(function (r) {
      rows.push([
        { text: r[0], align: 'center', bold: true, size: 7.2 },
        { text: r[1], align: 'left', size: 7.0, pad: 4 },
        { text: r[2], align: 'right', size: 7.0 },
        { text: r[3], align: 'right', size: 7.0, bold: true },
        { text: r[4], align: 'right', size: 7.0 },
        { text: r[5], align: 'right', size: 7.0 },
        { text: r[6], align: 'center', size: 6.6 }
      ]);
    });
    if (o.total) {
      rows.push(o.total.map(function (v, ci) {
        return { text: v, align: (ci === 1 ? 'left' : ci === 0 || ci === 6 ? 'center' : 'right'), fill: T.hlFill, bold: true, color: T.primary, size: (ci === 6 ? 6.6 : 7.0), pad: (ci === 1 ? 4 : undefined) };
      }));
    }
    tbl(S, T, 406, 124, 334, [38, 68, 56, 42, 42, 40, 56], rows,
      { header: true, headerH: 20, rowH: 22.5, fontSize: 7.0, headerSize: 6.8, pad: 3.5, cellAlign: 'right' });

    var kw = (334 - 16) / 3.0;
    for (i = 0; i < 3; i++) {
      var k = o.kpis[i] || ['', '', '', ''];
      kpi(S, T, 406 + i * (kw + 8), 318, kw, 52, k[0], k[1], k[2], k[3], 14.5);
    }
    S.rect(406, 378, 334, 72, T.tile);
    S.rect(406, 378, 2.6, 72, T.accent);
    S.text(416, 384, 316, 62,
      [[[o.waleBox[0], { size: 7.0, bold: true, color: T.accentText }]],
       [[o.waleBox[1], { size: 7.2, color: T.primary, bold: true }]],
       [[o.waleBox[2], { size: 6.8, color: T.text }]],
       [[o.waleBox[3], { size: 6.4, color: T.caption }]]],
      { size: 7.0, leading: 1.55 });
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  /* ── IM 슬라이드 ⑩: Operating Income (NOI) ─────────────────────────────── */
  function imNoi(T, D, C) {
    var S = new Slide(), o = D.noi, i;
    header(S, T, o.eyebrow, o.headline, o.intro);
    var HF = T.hlFill;
    var rows = [['항목', '금액 (백만원)', '비고 / 비중']];
    o.rows.forEach(function (r) {
      var lab = r[0], amt = r[1], note = r[2], style = r[3];
      if (style === 'noi') {
        rows.push([
          { text: lab, bold: true, color: WHITE, fill: T.primary, size: 8.0, pad: 4 },
          { text: amt, bold: true, color: WHITE, fill: T.primary, size: 8.4, align: 'right', pad: 4 },
          { text: note, color: '#D8E0EA', fill: T.primary, size: 7.0, align: 'left', pad: 4 }
        ]);
      } else if (style === 'sum') {
        rows.push([
          { text: lab, bold: true, color: T.primary, fill: HF, size: 7.6, pad: 4 },
          { text: amt, bold: true, color: T.primary, fill: HF, size: 7.6, align: 'right', pad: 4 },
          { text: note, color: T.caption, fill: HF, size: 6.8, align: 'left', pad: 4 }
        ]);
      } else {
        rows.push([
          { text: lab, color: T.text, size: 7.4, pad: 4 },
          { text: amt, color: T.text, size: 7.4, pad: 4, align: 'right' },
          { text: note, color: T.caption, size: 6.8, align: 'left', pad: 4 }
        ]);
      }
    });
    tbl(S, T, 40, 124, 420, [196, 92, 132], rows,
      { header: true, headerH: 20, rowH: 21.6, fontSize: 7.3, headerSize: 7.0, pad: 4, cellAlign: 'left', firstColFill: null, firstColBold: false, firstColColor: T.text });
    S.text(40, 414, 420, 42, o.notes, { size: 6.4, color: T.caption, leading: 1.45 });

    var kw = (266 - 8) / 2.0;
    var pos = [[474, 124], [474 + kw + 8, 124], [474, 186], [474 + kw + 8, 186]];
    for (i = 0; i < 4; i++) {
      var k = o.kpis[i] || ['', '', '', ''];
      kpi(S, T, pos[i][0], pos[i][1], kw, 56, k[0], k[1], k[2], k[3], 14.0);
    }
    seclabel(S, T, 474, 254, '산정 가정 · 유의사항', 266);
    S.text(474, 270, 266, 178, o.assumptions, { size: 7.5, color: T.text, leading: 1.38, spaceAfter: 4.0, hanging: 9 });
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  /* ── IM 슬라이드 ⑪: Transaction Structure & Contact ────────────────────── */
  function imProcess(T, D, sel, C) {
    var S = new Slide(), o = D.iproc, i;
    header(S, T, o.eyebrow, o.headline, o.intro);
    seclabel(S, T, 40, 108, '거래 절차 (안)', 200, 9.0);
    timeline(S, T, 124.0, 24.0, o.steps);
    seclabel(S, T, 40, 278, o.checkTitle, 260, 8.8);
    for (i = 0; i < o.checklist.length; i++) {
      var col = i % 2, row = Math.floor(i / 2);
      var x = 40 + col * 192, y = 293 + row * 16.5;
      S.rect(x, y + 0.5, 8.4, 8.4, T.accent);
      S.text(x, y + 0.9, 8.4, 9, '✓', { size: 5.8, bold: true, color: WHITE, align: 'center', leading: 1.0 });
      S.text(x + 12, y - 0.5, 178, 11, o.checklist[i], { size: 7.2, color: T.text });
    }
    S.rect(40, 349, 380, 106, T.tile);
    S.rect(40, 349, 2.5, 106, T.accent);
    S.text(54, 355, 360, 12, '비밀유지 및 유의사항 (Disclaimer)', { size: 7.6, bold: true, color: T.primary });
    S.text(54, 368, 356, 84, o.disclaimer, { size: 6.7, color: '#3B4757', leading: 1.5 });
    contactPanel(S, T, sel);
    takeaway(S, T, o.takeaway);
    footer(S, T, C, o.source);
    return S;
  }

  /* ── Leasing Flyer (1 page) ────────────────────────────────────────────── */
  function flyerSlide(T, D, sel, C) {
    var S = new Slide(), o = D.flyer, i;
    header(S, T, o.eyebrow, o.headline, o.intro);
    imgOrPh(S, T, D.hasImg.flyerPhoto, 'flyer_photo.jpg', 40, 120, 260, 168, '자산 전경 이미지 — 미확보');
    S.text(40, 290, 260, 10, o.photoCap, { size: 6.4, color: T.caption });
    var kw = (424 - 3 * 8) / 4.0;
    for (i = 0; i < 4; i++) {
      var k = o.kpis[i] || ['', '', '', ''];
      kpi(S, T, 316 + i * (kw + 8), 120, kw, 52, k[0], k[1], k[2], k[3], 14.5);
    }
    tbl(S, T, 316, 182, 424, [92, 332], o.rows, { header: false, rowH: 21.0, fontSize: 7.3, pad: 4.5 });
    seclabel(S, T, 40, 306, '입지 · 접근성', 260, 8.8);
    S.text(40, 320, 260, 62, o.locBullets, { size: 7.3, color: T.text, leading: 1.36, spaceAfter: 3.0, hanging: 8 });
    seclabel(S, T, 316, 356, '빌딩 스펙 요약', 260, 8.8);
    S.text(316, 370, 424, 42, o.specBullets, { size: 7.3, color: T.text, leading: 1.36, spaceAfter: 3.0, hanging: 8 });
    contactStrip(S, T, sel);
    footer(S, T, C, o.source);
    return S;
  }

  /* ═════════════════════════════════════════════════════════════════════════
     샘플 데이터 — 「테헤란 스퀘어 타워 (가상 샘플)」 (nai_build_v3.py 시안 데이터 그대로)
     ═════════════════════════════════════════════════════════════════════════ */
  function sampleTenants() {
    return [
      ['IT 플랫폼 A사', 'IT·플랫폼', '11~14F·16F', '4,590.00', '1,388.48', '936,360,000', '156,060,000', '59,670,000', '155,372', '2024.02~2033.01', '잔존 6.1년', '갱신 2년(1회)'],
      ['금융 B사', '금융', '6~10F', '4,590.00', '1,388.48', '908,820,000', '151,470,000', '59,670,000', '152,066', '2021.10~2029.12', '잔존 3.0년', '갱신 2년(1회)'],
      ['법무법인 C', '법률', '17~18F', '1,836.00', '555.39', '396,576,000', '66,096,000', '24,786,000', '163,636', '2024.01~2030.12', '잔존 4.0년', '없음'],
      ['핀테크 D사', 'IT·핀테크', '4~5F', '1,836.00', '555.39', '352,512,000', '58,752,000', '23,868,000', '148,760', '2025.05~2031.04', '잔존 4.3년', '갱신 2년(1회)'],
      ['회계법인 E', '회계', '2~3F', '1,836.00', '555.39', '341,496,000', '56,916,000', '23,868,000', '145,455', '2022.07~2027.06', '잔존 0.5년', '없음'],
      ['리테일 F사', '리테일', '1F', '618.00', '186.95', '407,880,000', '33,990,000', '9,270,000', '231,405', '2024.03~2028.02', '잔존 1.2년', '갱신 1년(1회)']
    ];
  }
  function sampleExpiry() {
    return [
      ['2027', '회계법인 E', '1,836.00', '12.0%', '12.0%', '0.5년', '갱신 협의'],
      ['2028', '리테일 F사', '618.00', '4.0%', '16.0%', '1.2년', '1F 리테일'],
      ['2029', '금융 B사', '4,590.00', '30.0%', '46.0%', '3.0년', '갱신옵션 2년'],
      ['2030', '법무법인 C', '1,836.00', '12.0%', '58.0%', '4.0년', '—'],
      ['2031', '핀테크 D사', '1,836.00', '12.0%', '70.0%', '4.3년', '갱신옵션 2년'],
      ['2033', 'IT 플랫폼 A사', '4,590.00', '30.0%', '100.0%', '6.1년', '갱신옵션 2년']
    ];
  }
  function sampleNoi() {
    return [
      ['수입 · 잠재총임대료 (GPR)', '6,659.0', '임대가능 16,248.40㎡ 기준', 'plain'],
      ['수입 · 공실 손실 (공실률 5.8%)', '(379.6)', '공실 942.40㎡', 'minus'],
      ['유효총수입 (EGI)', '6,279.4', '임대 15,306.00㎡ × 계약 임대료', 'sum'],
      ['비용 · 재산세·종합부동산세', '(420.0)', '과세표준 가정 (가상)', 'minus'],
      ['비용 · 보험료', '(32.0)', '화재·배상책임', 'minus'],
      ['비용 · 유지·보수비', '(185.0)', '연간 정상화 기준', 'minus'],
      ['비용 · 청소·경비 (임대인 부담)', '(95.0)', '공용부', 'minus'],
      ['비용 · 공용부 전기·수도', '(120.0)', '관리비 정산 외', 'minus'],
      ['비용 · 임대 마케팅·중개수수료', '(55.0)', '정규화', 'minus'],
      ['비용 · 자산관리·기타 운영비', '(60.0)', '—', 'minus'],
      ['영업비용 계약', '(967.0)', 'EGI의 15.4%', 'sum'],
      ['순영업수익 (NOI)', '5,312.4', 'EGI 대비 84.6%', 'noi']
    ];
  }
  var SAMPLE_STEPS_TM = [
    ['2027.01', 'Teaser 배포', '사전 자격 심사 통과 투자자 대상'],
    ['2027.01~02', 'NDA 체결', '비밀유지계약 체결 후 자료 제공'],
    ['2027.02', 'IM · Data Room 공개', '가상 데이터룸(VDR) 열람'],
    ['2027.03', 'LOI 접수', '희망 매입가격·거래조건 접수'],
    ['2027.04', '우선협상자 선정', '매도인·자문단 심사 후 선정'],
    ['2027.05~06', '실사(DD) · SPA 체결', '권리관계 확인 후 매매계약 체결']
  ];
  var SAMPLE_STEPS_IM = [
    ['2027.01', 'Teaser 배포', '사전 자격 심사 통과 투자자 대상'],
    ['2027.01~02', 'NDA 체결', '비밀유지계약 체결 후 IM·VDR 제공'],
    ['2027.02', 'IM · VDR 열람', '가상 자료실(VDR) 열람 · Q&A'],
    ['2027.03', 'LOI 접수', '희망 매입가격·거래조건 접수'],
    ['2027.04', '우선협상자 선정', '매도인·자문단 심사 후 선정'],
    ['2027.05~06', '실사(DD) · SPA', '권리관계 확인 후 매매계약·종결']
  ];
  function sampleTmDisclaimer() {
    return "본 자료는 NAI Korea(이하 '회사')가 자산 소개 목적의 정보 제공을 위해 작성한 것으로, 투자 권유 또는 청약 권유를 목적으로 하지 않습니다. 본 자료에 기재된 자산·수치는 예시로 작성한 가상 샘플이며, 실사 및 권리관계 확인 결과에 따라 달라질 수 있습니다. 본 자료의 전부 또는 일부는 사전 서면 동의 없이 제3자에게 배포·복제·전달·활용될 수 없으며, 열람자는 제공된 정보를 비밀로 유지하여야 합니다. 아울러 본 자료는 법적 효력이 있는 계약서·제안서를 대체하지 않으며, 기준일(" + asOfLabel() + ") 현재 확인된 내용을 기준으로 작성되었습니다.";
  }
  function sampleImDisclaimer() {
    return "본 IM은 NDA 체결자에게만 제공되는 비공개 자료로, 자산 매각 검토 목적 외 사용하거나 제3자에게 배포·복제할 수 없습니다. 본 자료는 투자 권유·청약 권유가 아니며, 기재된 자산·수치는 예시를 위한 가상 샘플입니다. 실사 및 권리관계 확인 결과에 따라 내용이 달라질 수 있으며, 법적 효력이 있는 계약서·제안서를 대체하지 않습니다. 기준일 " + asOfLabel() + " 현재 확인 내용 기준.";
  }

  function sampleD() {
    var D = {
      id: SAMPLE_ID, sample: true, name: '테헤란 스퀘어 타워', tag: '(가상 샘플)',
      hasImg: { building: 1, map: 1, stacking: 1, donut: 1, expiry: 1, expiryBig: 1, market: 1, flyerPhoto: 1, plane: 1 },
      cover: {
        sub: ['GBD 핵심 입지 · 지하 5층~지상 18층 업무시설', '연면적 21,487.60㎡ (6,500.00평) · 임대율 94.2% · WALE 3.8년'],
        detTM: ['서울 강남구 테헤란로 (역삼동) — 상세 주소는 NDA 체결 후 제공', '일반상업지역 · 업무시설 · 대지 1,652.90㎡ (500.00평)', '지하 5층~지상 18층 · 기준층 918.00㎡ (277.70평) · 주차 120대'],
        detIM: ['서울 강남구 테헤란로 000 (역삼동) — 가상 샘플 주소', '일반상업지역 · 업무시설 · 대지 1,652.90㎡ (500.00평)', 'NOI 5,312.4백만원 · 임대가능 16,248.40㎡ (가상 샘플)'],
        noteTM: 'NDA 체결 전 배포용 블라인드 요약본 — 렌트롤·임대료·가격 등 상세 정보는 NDA 후 IM에서 제공합니다.',
        noteIM: '본 자료의 모든 수치는 예시를 위한 가상 샘플이며 투자 권유가 아닙니다.',
        faint: '표지 이미지: 예시 이미지 (가상 샘플)'
      },
      ov: {
        eyebrow: '01   ·   자산 개요',
        headline: '테헤란로 코어, 지하 5층~지상 18층 · 연면적 6,500평 프라임 오피스입니다.',
        intro: [[['본 자산은 서울 강남구 테헤란로에 위치한 GBD 프라임 오피스로, 2014년 5월 준공 이후 ', {}], ['지상 임대율 94.2%', { bold: true, c: 'P' }], ['를 유지하고 있습니다. (가상 샘플)', {}]]],
        kpis: [
          ['대지면적', '1,652.90', '㎡', '500.00평'],
          ['연면적', '21,487.60', '㎡', '6,500.00평'],
          ['규모', 'B5 / 18F', '', '지하 5층 ~ 지상 18층'],
          ['준공', '2014.05', '', '사용승인 2014.05.28'],
          ['임대율', '94.2', '%', '지상 임대가능면적 기준 · 공실 15F']
        ],
        rows: [
          ['소재지', '서울 강남구 테헤란로 (역삼동) — 상세 주소 NDA 후 제공'],
          ['용도지역', '일반상업지역 · 지구단위계획'],
          ['대지면적', '1,652.90㎡ (500.00평)'],
          ['건폐율 / 용적률', '55.54% / 999.7% (허용 1,000%)'],
          ['규모', '지하 5층 ~ 지상 18층 (B5/18F)'],
          ['연면적', '21,487.60㎡ (6,500.00평)'],
          ['기준층 전용면적', '642.60㎡ (194.38평) · 전용률 70.0%'],
          ['주차대수', '120대 (기계식 48대 포함)'],
          ['승강기', '8대 (승객 6 · 화물 1 · 비상 1)'],
          ['냉난방', '개별 냉난방 (층별 EHP · 4WAY 시스템에어컨)'],
          ['소유형태', '단독 소유 — (가상) 테헤란스퀘어제1호 SPV']
        ],
        photoCap: '자산 전경 — 예시 이미지 (가상 샘플)',
        facts: [
          '•  GBD 테헤란로 직접 접도 · 2호선 역삼역 도보 3분(약 210m) — 초역세권 입지',
          '•  2014년 준공 · 연면적 21,487.60㎡(6,500.00평) · 기준층 918.00㎡(277.70평)',
          '•  지상 임대율 94.2% — 임대 15,306.00㎡ / 임대가능 16,248.40㎡ · 공실 15F 918.00㎡',
          '•  IT·금융·법률·회계·리테일 6개 임차인 — 면적가중 WALE 3.8년'
        ],
        takeaway: '테헤란로 코어 18층 프라임 오피스 — 연면적 6,500평 · 임대율 94.2% · WALE 3.8년',
        source: '* Source : 건축물대장 · 임대인 제공자료 (가상 샘플) · NAI Korea 정리'
      },
      loc: {
        eyebrowTM: '02   ·   입지 및 교통 여건',
        eyebrowIM: '03   ·   입지 및 광역 교통 여건',
        headline: '테헤란로 접도 · 2호선 역삼역 도보 3분 — GBD 핵심 업무벨트에 위치합니다.',
        intro: [[['본 자산은 강남업무지구(GBD)의 중심 축인 테헤란로에 접도하며, 지하철 2호선 역삼역까지 ', {}], ['도보 3분(약 210m)', { bold: true, c: 'P' }], [' 거리에 위치합니다.', {}]]],
        caption: '위치 모식도 — 실제 지형·거리와 다를 수 있음 (가상 샘플)',
        access: [
          ['2호선 역삼역', '도보 3분 · 약 210m'],
          ['2호선·수인분당선 선릉역', '도보 6분 · 약 380m'],
          ['수인분당선 한티역', '도보 7분 · 약 480m'],
          ['강남역 (2·신분당선)', '도보 12분 · 약 0.9km'],
          ['코엑스 (삼성역)', '차량 6분 · 약 1.2km'],
          ['경부고속도로 서초IC', '차량 5분 · 약 2.0km'],
          ['CBD 광화문', '차량 25분'],
          ['YBD 여의도', '차량 25분'],
          ['판교 테크노밸리', '차량 20분']
        ],
        features: [
          '•  입지 — 테헤란로(왕복 8차선) 직접 접도 · 강남대로 접근',
          '•  권역 — 역삼·선릉·삼성 업무벨트 중심 · IT·금융·법률 집적',
          '•  인프라 — 도보 300m 내 식음·금융·편의시설 · 정주 여건 양호'
        ],
        takeaway: '2호선 역삼역 도보 3분 · 테헤란로 직접 접도 — GBD 코어의 초역세권 입지',
        source: '* Source : 서울시 지하철 노선도 · 카카오맵 경로 기준 (가상 샘플) — 소요시간은 교통상황에 따라 달라질 수 있음'
      },
      tspec: {
        eyebrow: '03   ·   건물 스펙 및 층별 구성',
        headline: '지하 5층~지상 18층, 기준층 918.00㎡(277.70평) — 오피스 16개 층 임대 중입니다.',
        intro: [[['지상 1층은 리테일과 로비, 2~18층은 오피스로 구성됩니다. ', {}], ['기준층 임대면적 918.00㎡(277.70평)·전용률 70.0%', { bold: true, c: 'P' }], ['의 정형 층을 갖추고 있습니다.', {}]]],
        caption: '층별 스태킹 플랜 — 임대면적 기준 (가상 샘플)',
        rows: [
          ['기준층 임대면적', '918.00㎡ (277.70평)'],
          ['기준층 전용면적', '642.60㎡ (194.38평) · 전용률 70.0%'],
          ['층고 / 천정고', '4.05m / 2.70m'],
          ['바닥하중', '400kg/㎡'],
          ['주구조', '철골조 + 알루미늄 커튼월'],
          ['수변전', '22.9kV 수전 · 3,200kW'],
          ['냉난방', '개별 냉난방 (층별 EHP · 4WAY)'],
          ['승강기', '8대 (승객 6 · 화물 1 · 비상 1) · 180m/min'],
          ['주차', '120대 (기계식 48대) · 0.56대/100㎡'],
          ['주용도 / 준공', '업무시설 · 2014.05 (사용승인 2014.05.28)'],
          ['층별 면적 합계', '지상 16,524.00㎡ · 지하 4,963.60㎡']
        ],
        bullets: [
          '•  지상 1F~18F — 각 층 918.00㎡ (1F 리테일 642.40㎡ + 로비·공용 275.60㎡)',
          '•  지하 B1~B5 — 각 층 992.72㎡ · 주차 120대 · 기계·전기실',
          '•  15F — 전층 공실 918.00㎡ (임대가능면적 포함)'
        ],
        takeaway: '기준층 918.00㎡ · 전용률 70.0% · 주차 120대 — IT·금융 프라임 임차 수요에 부합하는 18층 오피스',
        source: '* Source : 건축물대장 · 건축 설계도면 기준 (가상 샘플) · NAI Korea 정리'
      },
      lease: {
        eyebrow: '04   ·   임대 현황 요약',
        headline: '임대율 94.2% · WALE 3.8년 — IT·금융 임차인 중심의 안정적 임대 구조입니다.',
        intro: [[['2026년 12월 말 기준 지상 임대가능면적 16,248.40㎡ 중 15,306.00㎡가 임대 중으로 ', {}], ['임대율 94.2%', { bold: true, c: 'P' }], [', ', {}], ['WALE 3.8년', { bold: true, c: 'P' }], ['입니다. (가상 샘플)', {}]]],
        kpis: [
          ['임대율 (지상 임대가능면적 기준)', '94.2', '%', '임대 15,306.00㎡ / 임대가능 16,248.40㎡'],
          ['공실률', '5.8', '%', '공실 942.40㎡ (15F 전층 918.00㎡)'],
          ['WALE (면적가중)', '3.8', '년', '잔존 임대기간 · 2027.01.01 기준']
        ],
        donutCap: '임대가능면적 16,248.40㎡ 기준',
        expiryCap: '임대면적 15,306.00㎡ 기준 · 단위 ㎡',
        tenantsTitle: '주요 임차인 (익명 · 가상)',
        tenants: [
          ['IT 플랫폼 A사', 'IT·플랫폼', '11~14F·16F', '4,590.00', '1,388.48평', '2033'],
          ['금융 B사', '금융', '6~10F', '4,590.00', '1,388.48평', '2029'],
          ['법무법인 C', '법률', '17~18F', '1,836.00', '555.39평', '2030'],
          ['회계법인 E', '회계', '2~3F', '1,836.00', '555.39평', '2027'],
          ['핀테크 D사', 'IT·핀테크', '4~5F', '1,836.00', '555.39평', '2031'],
          ['리테일 F사', '리테일', '1F', '618.00', '186.95평', '2028']
        ],
        bullets: [
          '•  6개 임차인 · 만기 분산 — 2029년 30.0% · 2033년 30.0% (임대면적 기준)',
          '•  임대료 연 2.5% 인상 조항 · 갱신 옵션 등 상세 조건은 NDA 후 제공',
          '•  15F 전층 공실(918.00㎡) — 현재 임대활동 중 (가상)',
          '•  본 TM은 NDA 전 블라인드 요약본으로 임대료·보증금·NOC는 미기재'
        ],
        takeaway: '임대율 94.2% · WALE 3.8년 — IT·핀테크·금융 임차인이 임대가능면적의 67.8% 차지',
        source: '* Source : 임대차계약서 · 임대인 제공자료 (가상 샘플) — WALE은 2027.01.01 기준 면적가중 평균'
      },
      tproc: {
        eyebrow: '05   ·   거래 개요 및 담당 연락처',
        headline: '비공개 매각 — NDA 체결 후 IM·Data Room을 제공합니다.',
        intro: [[['본 자산은 사전 자격 심사를 통과한 투자자를 대상으로 비공개 매각 절차를 진행하며, 세부 자료는 ', {}], ['NDA 체결 후 공개', { bold: true, c: 'P' }], ['됩니다.', {}]]],
        steps: SAMPLE_STEPS_TM,
        disclaimer: sampleTmDisclaimer(),
        takeaway: '거래 문의 — NAI Korea Capital Markets · Advisory · 본 자료는 투자 권유가 아닙니다',
        source: '* Source : NAI Korea Capital Markets · Advisory (가상 샘플) · 기준일 ' + asOfLabel()
      }
    };
    return D;
  }

  /* 샘플 IM·Flyer 데이터 (sampleD 에 붙임) */
  function attachSampleIm(D) {
    D.toc = {};
    D.exec = {
      eyebrow: '01   ·   EXECUTIVE SUMMARY   ·   투자 하이라이트',
      headline: 'GBD 코어 18층 프라임 오피스 — 임대율 94.2%·WALE 3.8년의 안정적 현금흐름 자산입니다.',
      intro: [[['테헤란로에 직접 접도한 2014년 준공 프라임 오피스로, 6개 임차인이 지상 임대가능면적의 ', {}], ['94.2%', { bold: true, c: 'P' }], ['를 점유하고 있습니다. (가상 샘플)', {}]]],
      kpis: [
        ['연면적', '21,487.60', '㎡', '6,500.00평 · B5/18F'],
        ['임대율', '94.2', '%', '임대 15,306.00㎡'],
        ['WALE', '3.8', '년', '2027.01.01 기준'],
        ['연 임대수입', '6,279.4', '백만원', '월 523,284,000원'],
        ['NOI', '5,312.4', '백만원', 'EGI 마진 84.6%'],
        ['평균 NOC', '156,459', '원', '원/평·월 · 임대+관리']
      ],
      pillars: [
        ['01', '코어 입지 — 테헤란로 직접 접도', '테헤란로(왕복 8차선) 직접 접도 · 2호선 역삼역 도보 3분(약 210m). 역삼·선릉·삼성 업무벨트의 중심으로, 임차 수요가 상시 유지되는 GBD 코어 입지입니다.', '역삼역 도보 3분 (약 210m) · 테헤란로 8차선 접도'],
        ['02', '안정적 임대 구조 — 6개 임차인 분산', '임대율 94.2% · 면적가중 WALE 3.8년. IT·핀테크·금융 임차인이 임대가능면적의 67.8%를 점유하며, 만기 분포도 2029년·2033년 각 30.0%로 분산되어 있습니다.', '임대율 94.2% · WALE 3.8년 · 갱신옵션 반영 시 5.3년'],
        ['03', '즉시 현금흐름 — 연 NOI 53.1억원', '연간 임대수입 6,279.4백만원 · NOI 5,312.4백만원(EGI 마진 84.6%) · 평균 NOC 156,459원/평·월. 2014년 준공(12년차)으로 임대 경쟁력을 갖춘 기축 자산입니다.', 'NOI 5,312.4백만원 · EGI 마진 84.6% · NOC 156,459원/평·월'],
        ['04', '업사이드 — 15F 전층 공실 리스업', '15F 전층 공실 918.00㎡(277.70평) 임대 시 임대율 99.9% · 연 임대수입 +363.5백만원(가상). 2027년 만기 비중은 12.0%로 갱신 리스크가 제한적입니다.', '15F 918.00㎡ 리스업 시 임대율 99.9% · 연 +363.5백만원']
      ],
      takeaway: '임대율 94.2% · WALE 3.8년 · NOI 53.1억원 — 코어 입지의 안정적 현금흐름과 15F 공실 리스업 여력',
      source: '* Source : 건축물대장 · 임대차계약서 · 운영수지 가정 (가상 샘플) · 기준일 2026.12.31'
    };
    D.asset = {
      eyebrow: '02   ·   ASSET OVERVIEW   ·   자산 개요 및 권리·소유 현황',
      headline: '자산 개요 — 대지 500평 · 연면적 6,500평 · 지하 5층~지상 18층 단독 소유 자산입니다.',
      intro: [[['건축물대장·토지대장·등기부등본 요약 기준의 자산 프로필과 권리·소유 현황입니다. ', {}], ['(가상 샘플)', { bold: true, c: 'P' }]]],
      profile: [
        ['자산명', '테헤란 스퀘어 타워 (가상 샘플)'],
        ['소재지', '서울 강남구 테헤란로 000 (역삼동) — 가상 샘플'],
        ['용도지역 / 지구', '일반상업지역 · 지구단위계획'],
        ['대지면적', '1,652.90㎡ (500.00평)'],
        ['연면적', '21,487.60㎡ (6,500.00평)'],
        ['건폐율 / 용적률', '55.54% / 999.7% (허용 1,000%)'],
        ['규모 / 주용도', '지하 5층~지상 18층 (B5/18F) / 업무시설·리테일'],
        ['준공 / 사용승인', '2014.05.28'],
        ['기준층 면적', '918.00㎡ (277.70평) · 전용률 70.0%'],
        ['주차 / 승강기', '120대 (기계식 48대) / 8대 (승객 6·화물 1·비상 1)'],
        ['소유형태', '단독 소유 — (가상) 테헤란스퀘어제1호 유한회사'],
        ['자산관리 자문', '(가상) NAI Korea 자산관리 자문']
      ],
      profileNote: ['* Source : 건축물대장 · 토지대장 · 등기부등본 요약 (가상 샘플)', '  공시지가·권리관계는 VDR의 원본 서류로 확인 필요'],
      rightsTitle: '권리·소유 현황 (등기 요약 · 가상 샘플)',
      rightsHdr: ['구분', '내용 (가상 샘플)'],
      rights: [
        ['소유권', '(가상) 테헤란스퀘어제1호 유한회사 · 단독 소유'],
        ['근저당권 (1순위)', '(가상) OO은행 · 채권최고액 800억원 (담보신탁)'],
        ['지상권 · 전세권', '해당 없음'],
        ['가압류 · 가처분', '해당 없음'],
        ['임대차 현황', '6개 임차인 · 15,306.00㎡ (NDA 후 VDR 열람)'],
        ['공시지가 (2026)', '㎡당 12,500,000원 · 평당 41,322,375원 (가상)']
      ],
      boxes: [['매도인', '테헤란스퀘어', '제1호 유한회사'], ['자산', '테헤란 스퀘어 타워', 'B5/18F · 6,500평'], ['관리 · 자문', 'NAI Korea', 'Capital Markets']],
      bullets: [
        '•  차입·담보 — (가상) 1순위 담보대출 800억원, 거래 시 상환·승계 협의 가능 (가상)',
        '•  실사 — 등기사항전부증명서·임대차계약서 원본은 VDR에서 열람',
        '•  소유구조 — 단독 소유 SPV · 제3자 공동소유·지분 제한 없음 (가상)'
      ],
      takeaway: '대지 500평 · 연면적 6,500평 · 단독 소유 — 권리관계는 VDR 원본으로 실사 확인',
      source: '* Source : 건축물대장 · 토지대장 · 등기부등본 요약 (가상 샘플) · NAI Korea 정리'
    };
    D.market = {
      eyebrow: '04   ·   GBD MARKET OVERVIEW   ·   권역 시장 동향 (가상 샘플)',
      headline: 'GBD 권역 — 신규공급 제한과 완만한 임대료 상승세 (가상 샘플 지표).',
      intro: [[['아래 지표는 레이아웃 예시를 위한 ', {}], ['가상 샘플', { bold: true, c: 'P' }], ['이며 실제 시장 통계·리서치 인용이 아닙니다. 실사 시 최신 리서치로 대체합니다.', {}]]],
      imgCap: 'GBD 공실률·신규공급·명목임대료 추이 — 가상 샘플 (실제 통계 아님)',
      bullets: [
        '•  공실률 — 2023년 3.6% 저점 이후 2026E 5.1%로 완만한 상승 (가상)',
        '•  임대료 — 2019년 93.0천원/평 → 2026E 110.5천원/평 (연평균 약 +2.5%, 가상)',
        '•  공급 — 연간 신규공급 3~7만평 수준으로 제한적 (가상)',
        '•  본 자산 평균 명목임대료 113,019원/평·월은 GBD 평균 대비 약 +2.3% 프리미엄 (가상)'
      ],
      cmpTitle: 'GBD vs 본 자산 (가상 샘플)',
      cmpRows: [
        ['지표', 'GBD 평균', '본 자산'],
        ['공실률 (2026E)', '5.1%', '5.8% (15F 공실)'],
        ['명목임대료 (원/평·월)', '110,500', '113,019'],
        ['NOC (원/평·월)', '152,000', '156,459'],
        ['5년 평균 공실률', '5.7%', '—'],
        ['신규공급 (2026E)', '약 6만평', '—'],
        ['IT·금융 임차 비중', '—', '67.8%']
      ],
      commentTitle: '시장 코멘터리 (가상)',
      commentary: [
        '•  GBD 코어 신축 공급 제한 — 기축 Grade A 자산의 임대 경쟁력 유지',
        '•  본 자산은 권역 평균 대비 높은 임대료(113,019원/평·월) · IT·금융 임차인 67.8%',
        '•  15F 전층 공실(918.00㎡) 리스업 시 임대율 99.9% · 연 임대수입 +363.5백만원 (가상)'
      ],
      takeaway: 'GBD 신규공급 제한 · 본 자산은 권역 평균 대비 소폭 프리미엄 — 15F 공실 리스업이 업사이드 (가상 샘플)',
      source: '* Source : 가상 샘플 지표 (실제 시장 통계·리서치 인용 아님) — 실사 시 최신 리서치로 대체'
    };
    D.comps = {
      eyebrow: '05   ·   COMPARABLE SALES & LEASES   ·   거래·임대 사례 비교',
      headline: '인근 거래·임대 사례 — 실제 딜 입력 슬롯 (아래 수치는 가상 예시).',
      intro: [[['본 페이지는 자산별 실거래·임대 사례를 입력하는 ', {}], ['비교 템플릿', { bold: true, c: 'P' }], ['입니다. 아래 사례는 레이아웃 예시를 위한 가상 수치입니다.', {}]]],
      sales: [
        ['Case A', '역삼동', '18,420', '2025.11', '1,050', '1,884', '4.6%', 'Grade B+ · 2009년 준공 · 공실률 6%대'],
        ['Case B', '선릉역', '22,150', '2025.06', '1,320', '1,970', '4.4%', 'Grade A · 2016년 준공 · 임대율 97%'],
        ['Case C', '삼성역', '15,860', '2024.12', '930', '1,938', '4.7%', '2022년 리모델링 · WALE 3년'],
        ['Case D', '역삼동', '12,300', '2024.08', '660', '1,774', '4.8%', '소규모 오피스 · 임대율 92%']
      ],
      salesAvg: ['평균', '—', '17,182.5', '—', '990', '1,905', '4.6%', '4건 단순 평균'],
      leaseRows: [
        ['Lease A', '역삼동', '1,250.00', '12F', '108,000', '42,000', '150,000', '2025.09'],
        ['Lease B', '선릉역', '640.00', '8F', '112,000', '44,000', '156,000', '2025.03'],
        ['Lease C', '삼성역', '2,050.00', '15F', '115,000', '45,000', '160,000', '2024.11']
      ],
      leaseOurs: ['본 자산 평균', '역삼동', '15,306.00', '2~18F·1F', '113,019', '43,440', '156,459', '2026.12'],
      notes: [
        '* 평당가 = 거래가액 ÷ 연면적(평) · Cap Rate = NOI ÷ 거래가액 · NOC = (임대료 + 관리비) × 3.3058㎡/평 (가상 예시)',
        '※ 위 사례는 레이아웃 예시용 가상 수치이며, 실제 딜 진행 시 인근 실거래·임대 사례로 대체 입력합니다. 본 자산 행은 「09. 렌트롤」 기준 평균입니다.',
        '※ Cap Rate 4.6%는 4건 평균(4.625%)의 표시 반올림 값입니다.'
      ],
      takeaway: '권역 평당가 1,774~1,970만원 · NOC 150,000~160,000원/평·월 — 본 자산은 156,459원/평·월 (가상 예시)',
      source: '* Source : 비교 사례는 가상 예시 (실제 거래·임대 사례 아님) — 실사 시 검증 자료로 대체'
    };
    D.ispec = {
      eyebrow: '06   ·   BUILDING SPECS & ARCHITECTURE   ·   건축·설비 상세 스펙',
      headline: '건축·설비 — 기준층 918.00㎡ · 전용률 70.0% · 층고 4.05m의 정형 오피스입니다.',
      intro: [[['구조·설비·기준층 평면 구성을 포함한 상세 스펙입니다. ', {}], ['(가상 샘플 · 설계도면 기준)', { bold: true, c: 'P' }]]],
      rows: [
        ['주구조', '철골조(S조) · 알루미늄 커튼월'],
        ['층수', '지하 5층 ~ 지상 18층 (B5/18F)'],
        ['층고 / 천정고', '4.05m / 2.70m'],
        ['바닥하중', '400kg/㎡'],
        ['기준층 면적', '918.00㎡ (277.70평) · 전용률 70.0%'],
        ['기준층 전용면적', '642.60㎡ (194.38평)'],
        ['냉난방', '개별 냉난방 (층별 EHP · 4WAY 시스템에어컨)'],
        ['수변전', '22.9kV 수전 · 3,200kW'],
        ['비상발전기', '600kW (가상)'],
        ['승강기', '8대 (승객 6 · 화물 1 · 비상 1) · 180m/min'],
        ['주차', '120대 (기계식 48대) · 0.56대/100㎡'],
        ['소방', '스프링클러 전층 · 종합방재실 24시간'],
        ['통신', '이중화 회선 (KT·SK 가상) · EPS']
      ],
      planeTitle: '기준층 평면 구성 (전형층 · 918.00㎡)',
      plane: { avail: '임대가능 642.60㎡ (194.38평)', sub: '전용률 70.0% · 정형 층 · 분할 임대 가능', core: '코어·공용', coreArea: '275.40㎡', corePct: '(30.0%)' },
      planeNote: '기준층 평면 모식도 (가상 샘플) · 총 918.00㎡ = 임대 642.60 + 코어·공용 275.40',
      planeBullets: [
        '•  기준층 (2~14F·16~18F) — 918.00㎡ · 임대가능 100% (전용 642.60㎡)',
        '•  1F — 리테일 642.40㎡ + 로비·공용 275.60㎡ = 918.00㎡',
        '•  15F — 전층 공실 918.00㎡ (현재 임대활동 중)',
        '•  지하 B1~B5 — 각 992.72㎡ · 주차 120대 · 기계·전기실',
        '•  기준층 이외 층도 전 층 동일 918.00㎡ 정형 평면'
      ],
      takeaway: '기준층 918.00㎡ · 전용률 70.0% · 층고 4.05m · 주차 120대 — IT·금융 프라임 임차 수요에 부합',
      source: '* Source : 건축물대장 · 건축 설계도면 기준 (가상 샘플) · NAI Korea 정리'
    };
    D.stacking = {
      eyebrow: '07   ·   STACKING PLAN & FLOOR AREA   ·   층별 스태킹 플랜 및 면적표',
      headline: '층별 스태킹 — 임대가능 16,248.40㎡ 중 15,306.00㎡ 임대, 15F·1F 일부 공실입니다.',
      intro: [[['층별 임대 현황과 면적 구성입니다. 면적은 임대면적 기준이며 공용부는 별도입니다. ', {}], ['(가상 샘플)', { bold: true, c: 'P' }]]],
      caption: '층별 스태킹 플랜 — 임대면적 기준 (가상 샘플)',
      rows: [
        ['17~18F', '1,836.00', '1,836.00', '1,836.00', '0.00', '법무법인 C'],
        ['16F', '918.00', '918.00', '918.00', '0.00', 'IT 플랫폼 A사'],
        ['15F', '918.00', '918.00', '0.00', '918.00', '공실 (전층)'],
        ['11~14F', '3,672.00', '3,672.00', '3,672.00', '0.00', 'IT 플랫폼 A사'],
        ['6~10F', '4,590.00', '4,590.00', '4,590.00', '0.00', '금융 B사'],
        ['4~5F', '1,836.00', '1,836.00', '1,836.00', '0.00', '핀테크 D사'],
        ['2~3F', '1,836.00', '1,836.00', '1,836.00', '0.00', '회계법인 E'],
        ['1F', '918.00', '642.40', '618.00', '24.40', '리테일 F사'],
        ['지상 소계', '16,524.00', '16,248.40', '15,306.00', '942.40', '—'],
        ['B1~B5', '4,963.60', '—', '—', '—', '주차 · 기계실'],
        ['합계', '21,487.60', '16,248.40', '15,306.00', '942.40', '—']
      ],
      note: ['※ 1F 로비·공용 275.60㎡는 임대가능면적에서 제외 · 지하 B1~B5 각 992.72㎡', '  검증: 지상 16,524.00 + 지하 4,963.60 = 21,487.60㎡ · 16,248.40㎡ − 942.40㎡ = 15,306.00㎡'],
      takeaway: '임대가능 16,248.40㎡ = 임대 15,306.00㎡ + 공실 942.40㎡ (임대율 94.2% · 15F 전층 공실)',
      source: '* Source : 건축물대장 · 임대차계약서 (가상 샘플) — 면적 단위 ㎡ · 기준일 2026.12.31'
    };
    D.rentroll = {
      eyebrow: '08   ·   DETAILED RENT ROLL   ·   상세 렌트롤 (임차 현황)',
      headline: '상세 렌트롤 — 6개 임차인 · 임대 15,306.00㎡ · 월 523,284,000원 (가상 샘플)',
      intro: [[['2026년 12월 31일 기준 임대차계약서 요약입니다. 임차인명은 익명 처리된 ', {}], ['가상 샘플', { bold: true, c: 'P' }], ['입니다.', {}]]],
      kpis: [
        ['임대면적', '15,306.00', '㎡', '오피스 14,688.00 · 리테일 618.00'],
        ['임대가능면적', '16,248.40', '㎡', '오피스 15,606.00 · 리테일 642.40'],
        ['임대율', '94.2', '%', '공실 942.40㎡ · 5.8%'],
        ['월 임대료', '523.3', '백만원', '연 환산 6,279.4백만원'],
        ['평균 NOC', '156,459', '원', '원/평·월 · 임대료+관리비']
      ],
      tenants: sampleTenants(),
      vacancy: { label: '15F 전층 · 1F 일부', floors: '15F·1F', area: '942.40', py: '285.07평' },
      total: { sub: '임대 15,306.00 · 공실 942.40', area: '16,248.40', py: '4,915.14평', dep: '3,343,644,000', rent: '523,284,000', maint: '201,132,000', noc: '156,459 평균', wale: 'WALE 3.8년' },
      notes: [
        '•  보증금 — 오피스 월 임대료 6개월분 · 리테일 12개월분, 합계 3,343,644,000원 (33.44억원)',
        '•  관리비 — 임차인 별도 정산(수납 후 대응비용 지출) · NOC = (임대료 + 관리비) × 3.305785㎡/평 · 평균은 면적가중',
        '•  WALE = Σ(임대면적 × 잔존 임대기간) ÷ 15,306.00㎡ = 3.83년 → 3.8년 (2027.01.01 기준, 365일 기준)'
      ],
      takeaway: '임대면적 15,306.00㎡ · 월 임대료 523,284,000원 — 임대율 94.2%·WALE 3.8년과 정합 확인',
      source: '* Source : 임대차계약서 · 임대인 제공자료 (가상 샘플) — 금액 부가가치세 별도 · 기준일 2026.12.31'
    };
    D.expiry = {
      eyebrow: '09   ·   LEASE EXPIRY PROFILE & WALE   ·   만기 프로파일 및 임대차 조건',
      headline: '만기 프로파일 — 2029년·2033년 각 30.0%로 분산, 면적가중 WALE 3.8년입니다.',
      intro: [[['2027.01.01 기준 임대면적 15,306.00㎡의 만기 도래 분포입니다. 갱신 옵션은 임차인 선택 사항입니다. ', {}], ['(가상 샘플)', { bold: true, c: 'P' }]]],
      imgCap: '연도별 만기 도래 면적 (임대면적 15,306.00㎡ 기준 · 단위 ㎡) — 2033년은 IT 플랫폼 A사 만기',
      bullets: [
        '•  2027년 — 회계법인 E 만기 12.0% (1,836.00㎡) · 잔존 0.5년, 갱신 옵션 없음 → 재임대·갱신 협의 필요',
        '•  2029년 — 금융 B사 만기 30.0% (4,590.00㎡) · 갱신 옵션 2년(1회) 보유',
        '•  2033년 — IT 플랫폼 A사 만기 30.0% (4,590.00㎡) · 갱신 옵션 2년(1회) · 장기 임차',
        '•  갱신 옵션 전량 행사 가정 시 WALE 5.3년 · 2년 내(2027~2028년) 만기 비중 16.0% (2,454.00㎡)',
        '•  공실 15F 918.00㎡(5.8%)는 만기 도래 면적에서 제외 — 리스업 시 WALE·임대율 동반 개선'
      ],
      rows: sampleExpiry(),
      total: ['합계', '6개 임차인', '15,306.00', '100.0%', '—', '3.8년', 'WALE'],
      kpis: [
        ['WALE (면적가중)', '3.8', '년', '2027.01.01 기준'],
        ['갱신 반영 WALE', '5.3', '년', '옵션 전량 행사 시'],
        ['2년 내 만기', '16.0', '%', '2,454.00㎡']
      ],
      waleBox: ['WALE 산정식', 'WALE = Σ(임대면적 × 잔존기간) ÷ 15,306.00㎡ = 3.83년', '갱신옵션(A·B·D 각 2년, F 1년) 전량 반영 시 5.31년 → 5.3년', '잔존기간은 2027.01.01 기준 365일 환산 · 만기일은 계약 종료일 기준'],
      takeaway: '만기 분산 — 2029년 30.0% · 2033년 30.0% / WALE 3.8년 (갱신 옵션 반영 시 5.3년)',
      source: '* Source : 임대차계약서 (가상 샘플) — WALE은 2027.01.01 기준 면적가중 평균'
    };
    D.noi = {
      eyebrow: '10   ·   OPERATING INCOME SUMMARY   ·   운영수지 요약 (NOI)',
      headline: '운영수지 — 연간 EGI 62.8억원 · NOI 53.1억원 (가상 샘플 · 투자 권유 아님)',
      intro: [[['임대차계약서 기준 연간 정상화 수익 구조입니다. 수치는 예시이며 ', {}], ['투자 권유 또는 가격 제시가 아닙니다', { bold: true, c: 'P' }], ['. (가상 샘플)', {}]]],
      rows: sampleNoi(),
      notes: [
        '* 단위 백만원 · 연간 기준 (2026.12.31 임대차계약서 기준 정상화 수치 · 가상 샘플)',
        '※ 관리비 수입·대응 운영비는 임차인 정산(별도)으로 순액 0 처리 · CapEx·보증금 운용수익 제외'
      ],
      kpis: [
        ['순영업수익 (NOI)', '5,312.4', '백만원', '연간 · 53.1억원'],
        ['유효총수입 (EGI)', '6,279.4', '백만원', '연간 · 62.8억원'],
        ['NOI 마진', '84.6', '%', 'EGI 대비'],
        ['잠재총임대료 (GPR)', '6,659.0', '백만원', '공실 손실 차감 전']
      ],
      assumptions: [
        '•  관리비 수입 및 대응 운영비는 임차인 정산(별도)으로 순액 0 처리',
        '•  CapEx·보증금 운용수익·임대료 연 2.5% 인상분은 미반영 (계약 임대료 기준)',
        '•  공실 손실은 15F 918.00㎡(33,000원/㎡·월) 및 1F 24.40㎡(55,000원/㎡·월) 시장 임대료 기준',
        '•  NOI/평 = 1,147,372원/평·년 (NOI/㎡ = 347,080원/㎡·년)',
        '•  참고: Cap Rate 4.50% 가정 시 평가가치 1,180.5억원 (가상 예시 · 매각가·제시가 아님)'
      ],
      takeaway: '연간 NOI 5,312.4백만원 (NOI 마진 84.6%) — 가상 샘플 · 투자 권유 아님',
      source: '* Source : 임대차계약서 · 재산세·보험 과세 가정 (가상 샘플) · 단위 백만원 · 기준일 2026.12.31'
    };
    D.iproc = {
      eyebrow: '11   ·   TRANSACTION STRUCTURE & SCHEDULE   ·   거래 구조·일정 및 담당 연락처',
      headline: '비공개 매각 — NDA 후 IM·VDR 열람, LOI·실사·SPA 순으로 진행합니다.',
      intro: [[['본 자산은 사전 자격 심사를 통과한 투자자를 대상으로 비공개 매각 절차를 진행하며, 세부 자료는 ', {}], ['NDA 체결 후 VDR을 통해 제공', { bold: true, c: 'P' }], ['됩니다.', {}]]],
      steps: SAMPLE_STEPS_IM,
      checkTitle: 'VDR · 실사 체크리스트 (가상)',
      checklist: ['등기사항전부증명서 · 토지대장', '임대차계약서 전부 (6건)', '임대료·관리비 정산 내역', '건축물대장 · 설계도면', '재산세·보험·유지보수 증빙', '시설·설비 점검 보고서'],
      disclaimer: sampleImDisclaimer(),
      takeaway: '거래 문의 — NAI Korea Capital Markets · Advisory · 본 IM은 투자 권유가 아닙니다',
      source: '* Source : NAI Korea Capital Markets · Advisory (가상 샘플) · 기준일 ' + asOfLabel()
    };
    D.flyer = {
      eyebrow: 'LEASING FLYER   ·   임대 마케팅용 (가상 샘플)',
      headline: '테헤란 스퀘어 타워 — 15F 전층 918.00㎡ (277.70평) 임대',
      intro: [[['2호선 역삼역 도보 3분 · 테헤란로 직접 접도 · 지하 5층~지상 18층 프라임 오피스 — ', {}], ['임대 문의: NAI Korea', { bold: true, c: 'P' }], [' (가상 샘플)', {}]]],
      photoCap: '자산 전경 — 예시 이미지 (가상 샘플)',
      kpis: [
        ['임대면적 (15F 전층)', '918.00', '㎡', '277.70평'],
        ['전용면적', '642.60', '㎡', '전용률 70.0%'],
        ['층고 / 천정고', '4.05', 'm', '천정고 2.70m'],
        ['주차', '120', '대', '기계식 48대 포함']
      ],
      rows: [
        ['임대 위치', '15F 전층 (지상 18층 중 최상층부)'],
        ['임대면적 / 전용', '918.00㎡ (277.70평) / 642.60㎡ (194.38평 · 전용률 70.0%)'],
        ['임대 형태', '전층 단독 임대 · 분할 임대 협의 가능 (가상)'],
        ['냉난방', '개별 냉난방 (EHP · 4WAY 시스템에어컨)'],
        ['승강기 / 주차', '8대 (승객 6·화물 1·비상 1) / 120대'],
        ['입주 시기', '즉시 (협의 가능)'],
        ['임대 조건', '임대료·관리비·NOC 별도 문의 (가상 기준 NOC 155,000원/평·월 수준)'],
        ['건물', '2014.05 준공 · 연면적 21,487.60㎡ (6,500.00평) · B5/18F']
      ],
      locBullets: [
        '•  2호선 역삼역 도보 3분 (약 210m) · 선릉역 도보 6분 (약 380m)',
        '•  테헤란로(왕복 8차선) 직접 접도 · 코엑스 차량 6분',
        '•  도보 300m 내 식음·금융·편의시설 집적 (가상)'
      ],
      specBullets: [
        '•  지하 5층~지상 18층 · 기준층 918.00㎡ 정형 층 · 철골조 + 알루미늄 커튼월',
        '•  임대율 94.2% · 6개 임차인 (IT·금융·법률·회계·리테일) · WALE 3.8년 — 가상 샘플'
      ],
      source: '* Source : 건축물대장 · 임대차계약서 (가상 샘플) · 임대 조건은 협의 · 기준일 ' + asOfLabel()
    };
    return D;
  }
  function sampleFull() { return attachSampleIm(sampleD()); }

  /* ═════════════════════════════════════════════════════════════════════════
     물건 DB → 문서 데이터(D) — v2 의 DB 파싱 헬퍼를 이어 씀
     ═════════════════════════════════════════════════════════════════════════ */
  function PROPS() { return (window.JKCM && window.JKCM.props) || []; }
  var PMAP = null;
  function propOf(id) {
    if (!PMAP) { PMAP = {}; PROPS().forEach(function (p) { PMAP[p.id] = p; }); }
    return PMAP[id] || null;
  }
  function AX(id) { return (((window.JKCM_DATA || {}).assets) || {})[id] || {}; }
  function FM(id) {   /* facts 라벨 → 첫 값 */
    var x = AX(id), m2 = {}, fs = x.facts || [];
    for (var i = 0; i < fs.length; i++) {
      if (!(fs[i].l in m2) && fs[i].v != null && String(fs[i].v).trim() !== '') m2[fs[i].l] = String(fs[i].v).trim();
    }
    return m2;
  }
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
  function rx1(s, re) { var m2 = String(s == null ? '' : s).match(re); return m2 ? String(m2[1] != null ? m2[1] : m2[0]).trim() : ''; }
  function leaseVals(p, F) {   /* v2 이식 — 물건 DB의 임대 텍스트에서 확인되는 값만 추출, 없으면 '' */
    var leaseRaw = String(p.lease || '');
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
    return pick(F['매입가'], F['매입가·취득원가'], F['취득가액'], F['매입가/추정가']);
  }
  function srcLine(p) {
    var s = String(p.src || '');
    var parts = s.split(/\s+·\s+/).filter(function (x) { return x && x.length < 90; }).slice(0, 5);
    var out = parts.join(' · ');
    if (out.length > 230) out = out.slice(0, 228) + '…';
    var asof = META().asof ? (' · 기준 ' + META().asof) : '';
    return '* Source : ' + (out || '물건 DB') + asof + ' · NAI Korea 정리';
  }
  function splitPct(s) {   /* '94.2%' → ['94.2','%'] */
    var t = String(s == null ? '' : s).trim();
    if (!t || t === MISS) return [MISS, ''];
    var mm = t.match(/^([\d.,]+)\s*(%?)$/);
    if (mm) return [mm[1], mm[2] || ''];
    return [clip(t, 12), ''];
  }
  function splitYear(s) {   /* '3.83년 (갱신 5.31년)' → ['3.83','년'] 등 앞쪽 숫자만 */
    var t = String(s == null ? '' : s).trim();
    if (!t || t === MISS) return [MISS, ''];
    var mm = t.match(/^([\d.]+)\s*(년|%|개월)?/);
    if (mm) return [mm[1], mm[2] || ''];
    return [clip(t, 12), ''];
  }
  function kclip(s) { return isMiss(s) ? MISS : clip(s, 14); }

  function propD(p) {
    var F = FM(p.id), x = AX(p.id), L = leaseVals(p, F);
    /* '2024년 만기' 같은 연도 표기는 WALE 이 아니므로 제외 */
    if (/^\s*\d{4}\s*년/.test(L.wale || '')) L.wale = '';
    var cap = x.cap || {};
    var zone = zoneOf(p), sec = p.sec || '', where = p.where || '', name = p.name || '';
    var owner = p.owner || '', status = p.status || '';
    var gfa0 = pick(F['연면적'], p.size ? String(p.size).split(/\s+·\s+/)[0] : '', p.area ? nf(p.area) + '평' : '');
    var gfa = gfa0.replace(/^연면적\s*/, '');
    var site = pick(F['대지면적']);
    var useZone = pick(F['용도지역']);
    var floors = pick(F['층'], F['층수'], F['지상층수'], floorFrom(p));
    var complete = pick(F['매입/준공 시기'], F['준공'], F['준공년도'], completeFrom(p));
    var fund = pick(F['펀드/리츠'], F['소유·운용']);
    var mat = (function () {
      var mm = p.mat || '';
      if (!mm) return pick(F['펀드/임대 만기'], F['펀드/대출 만기']);
      if (!p.matType) return mm;
      return mm.indexOf('(') >= 0 ? mm : mm + ' (' + p.matType + ')';
    })();
    var asof = META().asof || asOfLabel();
    var rateU = splitPct(L.rate), waleU = splitYear(L.wale), vacU = splitPct(L.vac);
    var srcP = srcLine(p);
    var srcShort = clip(String(p.src || '물건 DB'), 120);

    var D = { id: p.id, sample: false, name: name, tag: '', hasImg: {}, _ctx: null };
    D.cover = {
      sub: [
        [zone, sec, gfa ? '연면적 ' + gfa : ''].filter(Boolean).join(' · ') || name,
        ['임대율 ' + orMiss(L.rate), 'WALE ' + orMiss(L.wale)].join(' · ')
      ],
      detTM: [orMiss(where) + ' — 상세 주소는 NDA 체결 후 제공',
        [useZone, sec, site ? '대지 ' + site : ''].filter(Boolean).join(' · ') || MISS,
        [floors, gfa ? '연면적 ' + gfa : ''].filter(Boolean).join(' · ') || MISS],
      detIM: [orMiss(where),
        [useZone, sec, site ? '대지 ' + site : ''].filter(Boolean).join(' · ') || MISS,
        [gfa ? '연면적 ' + gfa : '', floors, L.rate ? '임대율 ' + L.rate : ''].filter(Boolean).join(' · ') || MISS],
      noteTM: 'NDA 체결 전 배포용 블라인드 요약본 — 렌트롤·임대료·가격 등 상세 정보는 NDA 후 IM에서 제공합니다.',
      noteIM: '본 자료는 자산 소개 목적의 정보 제공 자료로, 투자 권유가 아닙니다. 기재된 수치는 기준일 현재 확인된 내용이며, 실사 결과에 따라 달라질 수 있습니다.',
      faint: '물건 DB 기준 ' + asof
    };
    D.ov = {
      eyebrow: '01   ·   자산 개요',
      headline: [zone, sec, gfa ? '연면적 ' + gfa : ''].filter(Boolean).join(' · ') || (name + ' — 자산 개요'),
      intro: '본 자산은 ' + orMiss(where) + '에 위치한 ' + [zone, sec].filter(Boolean).join(' ') + ' 자산' + (gfa ? '으로, 연면적 ' + gfa + ' 규모입니다.' : '입니다.'),
      kpis: [
        ['대지면적', kclip(site), '', ''],
        ['연면적', kclip(gfa), '', ''],
        ['규모', kclip(floors), '', ''],
        ['준공', kclip(complete), '', ''],
        ['임대율', rateU[0], rateU[1], L.area ? '임대 ' + L.area : '']
      ],
      rows: [
        ['소재지', orMiss(where)],
        ['용도 · 권역', [sec, zone].filter(Boolean).join(' · ') || MISS],
        ['용도지역', orMiss(useZone)],
        ['대지면적', orMiss(site)],
        ['건폐율 / 용적률', [F['건폐율'], F['용적률']].filter(Boolean).join(' / ') || MISS],
        ['규모', orMiss(floors)],
        ['연면적', orMiss(gfa)],
        ['준공', orMiss(complete)],
        ['소유 · 운용', orMiss(owner + (fund && fund !== owner ? ' (' + fund + ')' : ''))],
        ['만기', orMiss(mat)],
        ['거래 현황', orMiss(status)]
      ],
      photoCap: '자산 전경 — 이미지 미확보',
      facts: [
        '•  소재지 — ' + orMiss(where),
        '•  규모 — ' + [orMiss(floors), gfa ? '연면적 ' + gfa : ''].filter(Boolean).join(' · '),
        '•  임대 현황 — ' + [L.rate ? '임대율 ' + L.rate : '임대율 미확보', L.wale ? 'WALE ' + L.wale : ''].filter(Boolean).join(' · '),
        '•  소유 · 운용 — ' + [owner || MISS, mat ? '만기 ' + mat : ''].filter(Boolean).join(' · ')
      ],
      takeaway: [zone, sec, gfa ? '연면적 ' + gfa : '', L.rate ? '임대율 ' + L.rate : '', L.wale ? 'WALE ' + L.wale : ''].filter(Boolean).join(' · ') || name,
      source: srcP
    };
    D.loc = {
      eyebrowTM: '02   ·   입지 및 교통 여건',
      eyebrowIM: '03   ·   입지 및 광역 교통 여건',
      headline: [where, zone].filter(Boolean).join(' · ') || '입지 및 교통 여건',
      intro: '소재지는 ' + orMiss(where) + '이며, 광역 권역은 ' + orMiss(zone) + '입니다.',
      caption: '위치 모식도 — 미확보',
      access: [['지하철역', MISS], ['고속도로 IC', MISS], ['공항', MISS]],
      features: ['•  소재지 — ' + orMiss(where), '•  권역 — ' + orMiss(zone), '•  용도지역 — ' + orMiss(useZone)],
      takeaway: [where, zone].filter(Boolean).join(' · ') + ' — 접근성·소요시간 데이터 미확보',
      source: srcP
    };
    D.tspec = {
      eyebrow: '03   ·   건물 스펙 및 층별 구성',
      headline: [floors, gfa ? '연면적 ' + gfa : ''].filter(Boolean).join(' · ') || (name + ' — 건물 스펙'),
      intro: '물건 DB 기록 기준 건물 스펙입니다. 확인되지 않은 항목은 미확보로 표기했습니다.',
      caption: '층별 스태킹 플랜 — 미확보',
      rows: [
        ['연면적', orMiss(gfa)], ['대지면적', orMiss(site)], ['용적률', orMiss(F['용적률'])], ['규모 (층수)', orMiss(floors)],
        ['주용도', orMiss(pick(F['용도'], sec))], ['준공', orMiss(complete)], ['주차', orMiss(F['주차'])], ['주구조', orMiss(F['구조'])],
        ['층고', orMiss(F['층고'])], ['승강기', orMiss(F['승강기'])], ['소유 · 운용', orMiss(owner)]
      ],
      bullets: ['•  연면적 — ' + orMiss(gfa), '•  규모 — ' + orMiss(floors), '•  준공 — ' + orMiss(complete)],
      takeaway: [sec, zone, gfa ? '연면적 ' + gfa : '', floors].filter(Boolean).join(' · ') || name,
      source: srcP
    };
    D.lease = {
      eyebrow: '04   ·   임대 현황 요약',
      headline: [L.rate ? '임대율 ' + L.rate : '', L.wale ? 'WALE ' + L.wale : ''].filter(Boolean).join(' · ') || '임대 현황 미확보',
      intro: '임대 현황은 물건 DB 기록 기준입니다. 확인되지 않은 항목은 미확보로 표기했습니다.',
      kpis: [
        ['임대율', rateU[0], rateU[1], L.area ? '임대 ' + L.area : ''],
        ['공실률', vacU[0], vacU[1], L.vac ? '' : '물건 DB에 공실률 기록 없음'],
        ['WALE (면적가중)', waleU[0], waleU[1], L.wale ? '' : '물건 DB에 WALE 기록 없음']
      ],
      donutCap: '임대가능면적 기준',
      expiryCap: '임대면적 기준 · 단위 ㎡',
      tenantsTitle: '주요 임차인',
      tenants: [],
      noTenantsNote: '물건 DB에 임차인별 렌트롤(층·면적·만기) 기록이 없습니다. NDA 체결 후 IM·데이터룸에서 제공합니다.',
      bullets: [
        '•  주요 임차인 — ' + orMiss(L.tenant),
        '•  계약기간 — ' + orMiss(L.period),
        '•  임대 면적 — ' + orMiss(L.area) + (L.mgmt ? ' · 관리비 ' + L.mgmt : ''),
        '•  임대료 — ' + orMiss(L.rent) + (L.dep ? ' · 보증금 ' + L.dep : '')
      ],
      takeaway: ['임대율 ' + orMiss(L.rate), 'WALE ' + orMiss(L.wale), L.tenant ? clip(L.tenant, 36) : ''].filter(Boolean).join(' · '),
      source: srcP
    };
    D.tproc = {
      eyebrow: '05   ·   거래 개요 및 담당 연락처',
      headline: '비공개 매각 — NDA 체결 후 IM·Data Room을 제공합니다.',
      intro: [[['본 자산은 사전 자격 심사를 통과한 투자자를 대상으로 비공개 매각 절차를 진행하며, 세부 자료는 ', {}], ['NDA 체결 후 공개', { bold: true, c: 'P' }], ['됩니다.', {}]]],
      steps: SAMPLE_STEPS_TM,
      disclaimer: "본 자료는 NAI Korea(이하 '회사')가 자산 소개 목적의 정보 제공을 위해 작성한 것으로, 투자 권유 또는 청약 권유를 목적으로 하지 않습니다. 본 자료에 기재된 자산·수치는 물건 DB 및 공개자료에 기반하며, 실사 및 권리관계 확인 결과에 따라 달라질 수 있습니다. 본 자료의 전부 또는 일부는 사전 서면 동의 없이 제3자에게 배포·복제·전달·활용될 수 없으며, 열람자는 제공된 정보를 비밀로 유지하여야 합니다. 아울러 본 자료는 법적 효력이 있는 계약서·제안서를 대체하지 않으며, 기준일(" + asOfLabel() + ") 현재 확인된 내용을 기준으로 작성되었습니다.",
      takeaway: '거래 문의 — NAI Korea Capital Markets · Advisory · 본 자료는 투자 권유가 아닙니다',
      source: '* Source : NAI Korea Capital Markets · Advisory · 기준일 ' + asOfLabel()
    };

    /* ── IM ── */
    D.exec = {
      eyebrow: '01   ·   EXECUTIVE SUMMARY   ·   투자 하이라이트',
      headline: name + ' — ' + [zone, sec, gfa ? '연면적 ' + gfa : ''].filter(Boolean).join(' · '),
      intro: '본 자산은 ' + orMiss(where) + '에 위치한 ' + [zone, sec].filter(Boolean).join(' ') + ' 자산으로, ' + [floors, gfa ? '연면적 ' + gfa : ''].filter(Boolean).join(' · ') + ' 규모입니다.',
      kpis: [
        ['연면적', kclip(gfa), '', ''],
        ['임대율', rateU[0], rateU[1], L.area ? '임대 ' + L.area : ''],
        ['WALE', waleU[0], waleU[1], ''],
        ['연 임대수입', kclip(L.annual), '', L.rent ? clip(L.rent, 18) : ''],
        ['NOI', MISS, '', '운영수지 미확보'],
        ['평균 NOC', MISS, '', '원/평·월 · 임대+관리']
      ],
      pillars: [
        ['01', '자산 개요', [orMiss(where), useZone, site ? '대지 ' + site : '', complete ? '준공 ' + complete : ''].filter(Boolean).join(' · '), '연면적 ' + orMiss(gfa) + ' · ' + orMiss(floors)],
        ['02', '입지 · 권역', '소재지 ' + orMiss(where) + ' · 권역 ' + orMiss(zone) + (useZone ? ' · ' + useZone : ''), '권역 ' + orMiss(zone)],
        ['03', '임대 현황', '주요 임차인 ' + orMiss(L.tenant) + ' · 임대율 ' + orMiss(L.rate) + ' · WALE ' + orMiss(L.wale), '임대율 ' + orMiss(L.rate) + ' · WALE ' + orMiss(L.wale)],
        ['04', '소유 · 거래 여건', '소유·운용 ' + orMiss(owner) + (fund ? ' (' + fund + ')' : '') + ' · 만기 ' + orMiss(mat) + ' · ' + orMiss(status), '만기 ' + orMiss(mat)]
      ],
      takeaway: [name, zone, sec, gfa ? '연면적 ' + gfa : '', L.rate ? '임대율 ' + L.rate : ''].filter(Boolean).join(' · '),
      source: srcP
    };
    D.asset = {
      eyebrow: '02   ·   ASSET OVERVIEW   ·   자산 개요 및 권리·소유 현황',
      headline: '자산 개요 — ' + [orMiss(where), useZone, gfa ? '연면적 ' + gfa : ''].filter(Boolean).join(' · '),
      intro: [['물건 DB·공개자료 요약 기준의 자산 프로필과 권리·소유 현황입니다. 확인되지 않은 항목은 미확보로 표기했습니다.']],
      profile: [
        ['자산명', name], ['소재지', orMiss(where)], ['용도지역 / 지구', orMiss(useZone)], ['대지면적', orMiss(site)],
        ['연면적', orMiss(gfa)], ['건폐율 / 용적률', [F['건폐율'], F['용적률']].filter(Boolean).join(' / ') || MISS],
        ['규모 / 주용도', [floors, sec].filter(Boolean).join(' / ') || MISS], ['준공', orMiss(complete)],
        ['소유 · 운용', orMiss(owner)], ['펀드 · 리츠', orMiss(fund)], ['만기', orMiss(mat)], ['거래 현황', orMiss(status)]
      ],
      profileNote: ['* Source : ' + srcShort, '  공시지가·권리관계는 실사·VDR 원본 서류로 확인 필요'],
      rightsTitle: '권리·소유 현황 (실사 전 · DB 기준)',
      rightsHdr: ['구분', '내용'],
      rights: [
        ['소유권', orMiss(owner)], ['근저당권 (1순위)', MISS], ['지상권 · 전세권', MISS], ['가압류 · 가처분', MISS],
        ['임대차 현황', [L.tenant || '임차인 미확보', L.area || '', L.rate ? '임대율 ' + L.rate : ''].filter(Boolean).join(' · ')],
        ['공시지가', MISS]
      ],
      boxes: [['매도인', clip(owner || MISS, 12), fund ? clip(fund, 16) : ''], ['자산', clip(name, 12), [gfa, floors].filter(Boolean).join(' · ') || ''], ['관리 · 자문', 'NAI Korea', 'Capital Markets']],
      bullets: [
        '•  권리관계 — 등기사항전부증명서·근저당 등 원본은 실사(데이터룸) 후 확인 필요',
        '•  자금구조 — ' + orMiss(clip(cap.txt || '', 110)),
        '•  소유구조 — ' + orMiss(owner + (fund && fund !== owner ? ' · ' + fund : ''))
      ],
      takeaway: [name, gfa ? '연면적 ' + gfa : '', owner].filter(Boolean).join(' · ') + ' — 권리관계는 실사 원본으로 확인',
      source: srcP
    };
    D.market = {
      eyebrow: '04   ·   MARKET OVERVIEW   ·   권역 시장 동향',
      headline: zone + ' 권역 시장 동향 — 물건 DB에 권역 리서치 기록이 없어 미확보입니다.',
      intro: [['아래 지표는 물건 DB·권역 리서치에서 입력하며, 확인되지 않은 항목은 미확보로 표기합니다.']],
      imgCap: '권역 시장 지표 차트 — 미확보',
      bullets: [
        '•  공실률 — ' + orMiss(L.vac),
        '•  명목임대료 — ' + orMiss(L.rent),
        '•  권역 시장 통계 — 미확보 (리서치 입력 슬롯)'
      ],
      cmpTitle: zone + ' vs 본 자산',
      cmpRows: [
        ['지표', zone + ' 평균', '본 자산'],
        ['공실률', MISS, orMiss(L.vac)],
        ['명목임대료 (원/평·월)', MISS, orMiss(clip(L.rent, 14))],
        ['NOC (원/평·월)', MISS, MISS],
        ['임대율', MISS, orMiss(L.rate)],
        ['WALE', MISS, orMiss(L.wale)],
        ['주요 임차인', '—', orMiss(clip(L.tenant, 14))]
      ],
      commentTitle: '시장 코멘터리',
      commentary: [
        '•  권역 시장 코멘터리 — 미확보 (실사·자문 단계에서 최신 리서치로 보완)',
        '•  본 자산 임대 현황 — 임대율 ' + orMiss(L.rate) + ' · WALE ' + orMiss(L.wale),
        '•  출처 — 물건 DB · ' + asof
      ],
      takeaway: zone + ' ' + sec + ' — 권역 시장 지표는 리서치 입력 후 반영',
      source: srcP
    };
    D.comps = {
      eyebrow: '05   ·   COMPARABLE SALES & LEASES   ·   거래·임대 사례 비교',
      headline: '인근 거래·임대 사례 — 물건 DB에 비교 사례 기록이 없어 미확보입니다.',
      intro: [['자산별 실거래·임대 사례를 입력하는 비교 템플릿입니다. 확인되지 않은 항목은 미확보로 표기합니다.']],
      sales: [['—', '—', '—', '—', '—', '—', '—', '비교 사례 미확보 — 리서치 입력 슬롯']],
      salesAvg: null,
      leaseRows: [['—', '—', '—', '—', '—', '—', '—', '—']],
      leaseOurs: ['본 자산', zone || '—', orMiss(L.area), '—', orMiss(clip(L.rent, 16)), orMiss(clip(L.mgmt, 14)), MISS, asof],
      notes: [
        '* 평당가 = 거래가액 ÷ 연면적(평) · Cap Rate = NOI ÷ 거래가액 · NOC = (임대료 + 관리비) × 3.3058㎡/평',
        '※ 비교 사례는 실제 딜 진행 시 인근 실거래·임대 사례로 대체 입력합니다. 본 자산 행은 렌트롤 기준 평균입니다.',
        '※ 비교 사례 미확보 시 「—」로 표기합니다.'
      ],
      takeaway: '비교 거래·임대 사례 — 미확보 · 본 자산 임대 현황은 렌트롤 기준',
      source: '* Source : 비교 사례 미확보 — 실사 시 검증 자료로 대체'
    };
    D.ispec = {
      eyebrow: '06   ·   BUILDING SPECS & ARCHITECTURE   ·   건축·설비 상세 스펙',
      headline: [sec, floors, gfa ? '연면적 ' + gfa : ''].filter(Boolean).join(' · ') + ' — 건축·설비 상세 스펙',
      intro: [['물건 DB 기록 기준 건축·설비 스펙입니다. 확인되지 않은 항목은 미확보로 표기했습니다.']],
      rows: [
        ['주구조', orMiss(F['구조'])], ['층수', orMiss(floors)], ['층고 / 천정고', orMiss(F['층고'])], ['바닥하중', orMiss(F['바닥하중'])],
        ['연면적', orMiss(gfa)], ['대지면적', orMiss(site)], ['용적률', orMiss(F['용적률'])], ['주차', orMiss(F['주차'])],
        ['승강기', orMiss(F['승강기'])], ['냉난방', orMiss(F['냉난방'])], ['주용도', orMiss(pick(F['용도'], sec))], ['준공', orMiss(complete)],
        ['소유 · 운용', orMiss(owner)]
      ],
      planeTitle: '기준층 평면 구성',
      planeNote: '기준층 평면 구성 — 미확보',
      planeBullets: [
        '•  규모 — ' + orMiss(floors), '•  연면적 — ' + orMiss(gfa) + ' · 대지면적 ' + orMiss(site),
        '•  용적률 — ' + orMiss(F['용적률']), '•  준공 — ' + orMiss(complete), '•  층별 면적 구성 — 미확보'
      ],
      takeaway: [name, floors, gfa ? '연면적 ' + gfa : ''].filter(Boolean).join(' · '),
      source: srcP
    };
    D.stacking = {
      eyebrow: '07   ·   STACKING PLAN & FLOOR AREA   ·   층별 스태킹 플랜 및 면적표',
      headline: '층별 스태킹 — 물건 DB에 층별 면적·임차인 기록이 없어 미확보입니다.',
      intro: [['층별 임대 현황과 면적 구성입니다. 확인되지 않은 항목은 미확보로 표기합니다.']],
      caption: '층별 스태킹 플랜 — 미확보',
      rows: [['—', MISS, MISS, MISS, MISS, '층별 면적 미확보']],
      note: ['※ 층별 스태킹·면적 구성은 물건 DB에 기록이 없습니다.', '  실사(건축물대장·설계도면)에서 반영합니다.'],
      takeaway: [name, gfa ? '연면적 ' + gfa : '', floors].filter(Boolean).join(' · ') + ' — 층별 스태킹 미확보',
      source: srcP
    };
    D.rentroll = {
      eyebrow: '08   ·   DETAILED RENT ROLL   ·   상세 렌트롤 (임차 현황)',
      headline: '상세 렌트롤 — ' + [L.rate ? '임대율 ' + L.rate : '임대율 미확보', L.wale ? 'WALE ' + L.wale : ''].filter(Boolean).join(' · '),
      intro: [['임대차 현황 요약입니다. 임차인별 상세 렌트롤은 물건 DB에 없으면 미확보로 표기합니다.']],
      kpis: [
        ['임대면적', kclip(L.area), '', ''], ['임대가능면적', MISS, '', ''], ['임대율', rateU[0], rateU[1], ''],
        ['월 임대료', kclip(L.rent), '', ''], ['평균 NOC', MISS, '', '원/평·월 · 임대료+관리비']
      ],
      tenants: [],
      noTenantsNote: '물건 DB에 임차인별 렌트롤(면적·보증금·임대료·관리비·NOC·계약기간) 기록이 없습니다. NDA 체결 후 IM·데이터룸에서 제공합니다.',
      notes: ['•  임대 상세 조건 — ' + orMiss(clip(L.period, 80)), '•  보증금 — ' + orMiss(L.dep), '•  연 임대료 — ' + orMiss(L.annual)],
      takeaway: ['임대율 ' + orMiss(L.rate), 'WALE ' + orMiss(L.wale), L.area ? '임대면적 ' + L.area : ''].filter(Boolean).join(' · '),
      source: srcP
    };
    D.expiry = {
      eyebrow: '09   ·   LEASE EXPIRY PROFILE & WALE   ·   만기 프로파일 및 임대차 조건',
      headline: '만기 프로파일 — ' + (L.wale ? '면적가중 WALE ' + L.wale : 'WALE 미확보'),
      intro: [['임대차계약서 기준 만기 도래 분포입니다. 확인되지 않은 항목은 미확보로 표기합니다.']],
      imgCap: '연도별 만기 도래 면적 차트 — 미확보',
      bullets: [
        '•  WALE — ' + orMiss(L.wale), '•  주요 계약기간 — ' + orMiss(L.period),
        '•  만기 도래 분포 — 미확보 (임차인별 만기 데이터 없음)', '•  갱신 반영 WALE — 미확보'
      ],
      rows: [['—', '임차인 미확보', MISS, MISS, MISS, MISS, '만기 데이터 없음']],
      total: null,
      kpis: [['WALE (면적가중)', waleU[0], waleU[1], '기준일 ' + asof], ['갱신 반영 WALE', MISS, '', ''], ['2년 내 만기', MISS, '', '']],
      waleBox: ['WALE 산정식', 'WALE = Σ(임대면적 × 잔존기간) ÷ 임대면적', '물건 DB에 렌트롤(임차인별 만기)이 없어 산정하지 않았습니다.', '기준일 ' + asof],
      takeaway: 'WALE ' + orMiss(L.wale) + ' — 만기 프로파일은 렌트롤 입력 후 산출',
      source: srcP
    };
    D.noi = {
      eyebrow: '10   ·   OPERATING INCOME SUMMARY   ·   운영수지 요약 (NOI)',
      headline: '운영수지 — 물건 DB에 운영수지(NOI) 기록이 없어 미확보입니다.',
      intro: [['임대차계약서 기준 연간 정상화 수익 구조입니다. 확인된 수치만 기재하며 미확보 항목은 비워 두지 않습니다.']],
      rows: [
        ['수입 · 잠재총임대료 (GPR)', MISS, '물건 DB 기록 없음', 'plain'],
        ['수입 · 공실 손실', MISS, '', 'minus'],
        ['유효총수입 (EGI)', MISS, '', 'sum'],
        ['비용 · 영업비용 계약', MISS, '', 'sum'],
        ['순영업수익 (NOI)', MISS, '렌트롤·OpEx 입력 후 산출', 'noi']
      ],
      notes: ['* 단위 백만원 · 연간 기준 (물건 DB에 운영수지 기록 없음)', '※ 관리비 수입·대응 운영비는 임차인 정산(별도)으로 순액 0 처리 · CapEx·보증금 운용수익 제외'],
      kpis: [['순영업수익 (NOI)', MISS, '', ''], ['유효총수입 (EGI)', MISS, '', ''], ['NOI 마진', MISS, '', ''], ['잠재총임대료 (GPR)', MISS, '', '']],
      assumptions: [
        '•  연 임대료(DB) — ' + orMiss(L.annual), '•  임대료 — ' + orMiss(clip(L.rent, 34)), '•  관리비 — ' + orMiss(clip(L.mgmt, 34)),
        '•  NOI 산출에는 공실 손실·OpEx(재산세·보험·유지보수) 입력이 필요합니다', '•  본 수치는 투자 권유·가격 제시가 아닙니다'
      ],
      takeaway: '운영수지(NOI) — 미확보 · 렌트롤·OpEx 입력 후 산출',
      source: srcP
    };
    D.iproc = {
      eyebrow: '11   ·   TRANSACTION STRUCTURE & SCHEDULE   ·   거래 구조·일정 및 담당 연락처',
      headline: '비공개 매각 — NDA 후 IM·VDR 열람, LOI·실사·SPA 순으로 진행합니다.',
      intro: [[['본 자산은 사전 자격 심사를 통과한 투자자를 대상으로 비공개 매각 절차를 진행하며, 세부 자료는 ', {}], ['NDA 체결 후 VDR을 통해 제공', { bold: true, c: 'P' }], ['됩니다.', {}]]],
      steps: SAMPLE_STEPS_IM,
      checkTitle: 'VDR · 실사 체크리스트',
      checklist: ['등기사항전부증명서 · 토지대장', '임대차계약서 전부', '임대료·관리비 정산 내역', '건축물대장 · 설계도면', '재산세·보험·유지보수 증빙', '시설·설비 점검 보고서'],
      disclaimer: '본 IM은 NDA 체결자에게만 제공되는 비공개 자료로, 자산 매각 검토 목적 외 사용하거나 제3자에게 배포·복제할 수 없습니다. 본 자료는 투자 권유·청약 권유가 아니며, 기재된 자산·수치는 물건 DB 및 공개자료에 기반합니다. 실사 및 권리관계 확인 결과에 따라 내용이 달라질 수 있으며, 법적 효력이 있는 계약서·제안서를 대체하지 않습니다. 기준일 ' + asOfLabel() + ' 현재 확인 내용 기준.',
      takeaway: '거래 문의 — NAI Korea Capital Markets · Advisory · 본 IM은 투자 권유가 아닙니다',
      source: '* Source : NAI Korea Capital Markets · Advisory · 기준일 ' + asOfLabel()
    };
    D.flyer = {
      eyebrow: 'LEASING FLYER   ·   임대 마케팅용',
      headline: name + (L.area ? ' — ' + clip(L.area, 24) + ' 임대' : ' — 임대 가능 공간 문의'),
      intro: [[[zone, sec, where].filter(Boolean).join(' · ') + ' — ', {}], ['임대 문의: NAI Korea', { bold: true, c: 'P' }]],
      photoCap: '자산 전경 — 이미지 미확보',
      kpis: [
        ['임대면적', kclip(L.area), '', ''], ['임대율', rateU[0], rateU[1], ''], ['WALE', waleU[0], waleU[1], ''], ['주차', kclip(F['주차']), '', '']
      ],
      rows: [
        ['자산명', name], ['소재지', orMiss(where)], ['규모', orMiss(floors)], ['연면적', orMiss(gfa)],
        ['임대 면적', orMiss(L.area)], ['임대 현황', '임대율 ' + orMiss(L.rate) + ' · WALE ' + orMiss(L.wale)],
        ['임대 조건', orMiss(clip(L.rent, 44))], ['문의', 'NAI Korea Capital Markets · Advisory']
      ],
      locBullets: ['•  소재지 — ' + orMiss(where), '•  권역 — ' + orMiss(zone), '•  용도지역 — ' + orMiss(useZone)],
      specBullets: ['•  규모 — ' + orMiss(floors) + ' · 연면적 ' + orMiss(gfa), '•  임대 현황 — 임대율 ' + orMiss(L.rate) + ' · WALE ' + orMiss(L.wale)],
      source: srcP
    };
    return D;
  }

  /* ═════════════════════════════════════════════════════════════════════════
     문서 조립 — 섹션 선택 · 페이지 번호 파생 · 텍스트 오버라이드
     ═════════════════════════════════════════════════════════════════════════ */
  function buildSection(secId, T, D, docType, sel, C) {
    switch (secId) {
      case 'overview': return tmOverview(T, D, C);
      case 'location': return locationSlide(T, D, docType, C);
      case 'specs': return docType === 'im' ? imSpecs(T, D, C) : tmSpecs(T, D, C);
      case 'leasing': return tmLeasing(T, D, C);
      case 'process': return docType === 'im' ? imProcess(T, D, sel, C) : tmProcess(T, D, sel, C);
      case 'exec': return imExec(T, D, C);
      case 'asset': return imAsset(T, D, C);
      case 'market': return imMarket(T, D, C);
      case 'comps': return imComps(T, D, C);
      case 'stacking': return imStacking(T, D, C);
      case 'rentroll': return imRentroll(T, D, C);
      case 'expiry': return imExpiry(T, D, C);
      case 'noi': return imNoi(T, D, C);
      case 'flyer': return flyerSlide(T, D, sel, C);
    }
    return new Slide();
  }

  function applyOverrides(st, docType, slides) {
    var f = st.f || {};
    slides.forEach(function (s) {
      var ops = s.slide.ops;
      for (var oi = 0; oi < ops.length; oi++) {
        var op = ops[oi];
        if (op.t !== 'text') continue;
        var key = docType + '|' + s.id + '#' + oi;
        op.k = key;
        if (typeof f[key] === 'string') {
          op.paras = [[{ t: f[key], ov: {} }]];
          op.override = true;
        }
      }
    });
  }

  /* order = (cover) + (toc) + 선택 섹션 · page = order.indexOf(sec)+1 · total = order.length */
  function getDoc(id) {
    var isSample = (id === SAMPLE_ID);
    var p = isSample ? null : propOf(id);
    if (!isSample && !p) return null;
    var st = stOf(id);
    var docType = st.docType, T = themeOf(st.theme);
    CUR_T = T;
    var D = isSample ? sampleFull() : propD(p);
    var sel = contactSel(st);
    var defs = SECTIONS[docType];
    var chosen = defs.filter(function (s) { return secOn(st, docType, s.id); });
    if (docType === 'flyer') chosen = [defs[0]];
    var order = docType === 'flyer' ? ['flyer'] : ['cover'].concat(docType === 'im' ? ['toc'] : [], chosen.map(function (s) { return s.id; }));
    var total = order.length;
    var fmtLabel = [fmtOn(st, 'pdf') ? 'PDF' : '', fmtOn(st, 'pptx') ? 'PPTX' : ''].filter(Boolean).join(' · ') || '선택 없음';
    D._ctx = { themeLabel: T.name, themeShort: '', contactN: sel.length, fmtLabel: fmtLabel };
    var docLabel = DOCTYPE_LABEL[docType];
    var slides = [];
    order.forEach(function (secId, i) {
      var page = i + 1;
      var C = { page: page, total: total, doc: docLabel, name: D.name };
      var slide;
      if (secId === 'cover') slide = coverSlide(T, D, docType, total);
      else if (secId === 'toc') slide = tocSlide(T, D, chosen, total);
      else slide = buildSection(secId, T, D, docType, sel, C);
      slides.push({ id: secId, page: page, slide: slide });
    });
    applyOverrides(st, docType, slides);
    CUR_T = null;
    return { id: id, isSample: isSample, p: p, st: st, docType: docType, theme: T, D: D, slides: slides, total: total, docLabel: docLabel, sel: sel, chosen: chosen };
  }

  /* ═════════════════════════════════════════════════════════════════════════
     HTML 렌더러 (화면 편집 · 인쇄 PDF 공용) — ops → 절대좌표(pt) DOM
     ═════════════════════════════════════════════════════════════════════════ */
  function assetUrl(name) { return (/^assets\//.test(name) || /^https?:/.test(name)) ? name : BASE + name; }
  function px(n) { return (Math.round(n * 100) / 100) + 'pt'; }
  function hex(c) { return String(c || '').replace('#', ''); }

  function cellSpec(op, ri, ci, raw, T) {
    var s = (raw && typeof raw === 'object') ? raw : { text: raw };
    var isHead = op.header && ri === 0;
    var out = {};
    if (isHead) {
      out.fill = (s.fill !== undefined) ? s.fill : op.headerFill;
      out.color = (s.color !== undefined) ? s.color : op.headerColor;
      out.bold = (s.bold !== undefined) ? s.bold : true;
      out.size = (s.size !== undefined) ? s.size : op.headerSize;
      out.align = (s.align !== undefined) ? s.align : 'center';
    } else {
      out.fill = (s.fill !== undefined) ? s.fill : ((ci === 0 && op.firstColFill) ? op.firstColFill : null);
      out.bold = (s.bold !== undefined) ? s.bold : (ci === 0 ? op.firstColBold : false);
      out.color = (s.color !== undefined) ? s.color : ((ci === 0 && op.firstColFill) ? op.firstColColor : op.bodyColor);
      out.size = (s.size !== undefined) ? s.size : op.fontSize;
      out.align = (s.align !== undefined) ? s.align : ((ci === 0 && op.firstColFill) ? 'center' : op.cellAlign);
    }
    out.text = (s.text == null) ? '' : String(s.text);
    out.sub = s.sub ? String(s.sub) : '';
    out.subSize = (s.subSize !== undefined) ? s.subSize : (out.size - 1);
    out.subColor = (s.subColor !== undefined) ? s.subColor : ((T && T.caption) || '#5B6573');
    out.pad = (s.pad !== undefined) ? s.pad : op.pad;
    return out;
  }

  function tableHTML(op, T) {
    var h = '<table class="v3-op v3-tbl" style="left:' + px(op.x) + ';top:' + px(op.y) + ';width:' + px(op.w) + '">';
    h += '<colgroup>' + op.colW.map(function (cw) { return '<col style="width:' + px(cw) + '">'; }).join('') + '</colgroup><tbody>';
    for (var ri = 0; ri < op.rows.length; ri++) {
      var row = op.rows[ri], rh = op.heights[ri] || op.rowH;
      h += '<tr style="height:' + px(rh) + '">';
      for (var ci = 0; ci < op.colW.length; ci++) {
        var cs = cellSpec(op, ri, ci, row[ci], T);
        var st = 'height:' + px(rh) + ';';
        if (cs.fill) st += 'background:' + cs.fill + ';';
        st += 'color:' + cs.color + ';font-size:' + cs.size + 'pt;font-weight:' + (cs.bold ? 700 : 400) + ';text-align:' + cs.align + ';';
        st += 'padding:0 ' + px(cs.pad) + ';border:0.5pt solid ' + op.border + ';';
        h += '<td' + (cs.text === MISS ? ' class="v3-miss"' : '') + ' style="' + st + '">' + esc(cs.text) +
          (cs.sub ? '<div class="v3-sub" style="font-size:' + cs.subSize + 'pt;color:' + cs.subColor + ';font-weight:400;line-height:1.15">' + esc(cs.sub) + '</div>' : '') + '</td>';
      }
      h += '</tr>';
    }
    h += '</tbody></table>';
    return h;
  }

  function opHTML(op, editable) {
    var a = '';
    if (op.a) for (var k in op.a) if (Object.prototype.hasOwnProperty.call(op.a, k)) a += ' ' + k + '="' + esc(op.a[k]) + '"';
    var cls = (op.cls ? ' ' + op.cls : '');
    if (op.t === 'rect') {
      var st = 'left:' + px(op.x) + ';top:' + px(op.y) + ';width:' + px(op.w) + ';height:' + px(op.h) + ';';
      st += 'background:' + (op.fill ? op.fill : 'transparent') + ';';
      if (op.line) st += 'border:' + px(op.lw) + ' solid ' + op.line + ';';
      return '<div class="v3-op' + cls + '"' + a + ' style="' + st + '"></div>';
    }
    if (op.t === 'line') {
      var dx = op.x2 - op.x1, dy = op.y2 - op.y1;
      if (Math.abs(dx) >= Math.abs(dy)) {
        var lx = Math.min(op.x1, op.x2);
        return '<div class="v3-op" style="left:' + px(lx) + ';top:' + px(op.y1 - op.lw / 2) + ';width:' + px(Math.abs(dx)) + ';height:' + px(op.lw) + ';background:' + op.color + '"></div>';
      }
      var ly = Math.min(op.y1, op.y2);
      return '<div class="v3-op" style="left:' + px(op.x1 - op.lw / 2) + ';top:' + px(ly) + ';width:' + px(op.lw) + ';height:' + px(Math.abs(dy)) + ';background:' + op.color + '"></div>';
    }
    if (op.t === 'img') {
      return '<img class="v3-op" src="' + esc(assetUrl(op.name)) + '" alt="" draggable="false" style="left:' + px(op.x) + ';top:' + px(op.y) + ';width:' + px(op.w) + ';height:' + px(op.h) + '">';
    }
    if (op.t === 'text') {
      var st2 = 'left:' + px(op.x) + ';top:' + px(op.y) + ';width:' + px(op.w) + ';height:' + px(op.h) + ';';
      st2 += 'font-size:' + op.size + 'pt;line-height:' + op.leading + ';color:' + op.color + ';';
      st2 += 'font-weight:' + (op.bold ? 700 : 400) + ';text-align:' + op.align + ';';
      if (op.valign === 'middle') st2 += 'justify-content:center;';
      else if (op.valign === 'bottom') st2 += 'justify-content:flex-end;';
      if (op.hanging) st2 += 'padding-left:' + px(op.hanging) + ';text-indent:-' + px(op.hanging) + ';';
      if (op.nowrap) st2 += 'white-space:nowrap;word-break:normal;';
      var isEd = !!(editable && op.k);
      var attr = isEd ? ' contenteditable="true" spellcheck="false" data-v3-k="' + esc(op.k) + '"' : '';
      var inner = '';
      for (var pi = 0; pi < op.paras.length; pi++) {
        var p = op.paras[pi], lastP = pi === op.paras.length - 1;
        var pst = (op.spaceAfter && !lastP) ? ' style="margin:0 0 ' + px(op.spaceAfter) + ' 0"' : '';
        inner += '<p' + pst + '>' + p.map(function (r) {
          var ov = r.ov || {};
          var rs = '';
          if (ov.size) rs += 'font-size:' + ov.size + 'pt;';
          if (ov.bold !== undefined) rs += 'font-weight:' + (ov.bold ? 700 : 400) + ';';
          if (ov.color) rs += 'color:' + ov.color + ';';
          return rs ? '<span style="' + rs + '">' + esc(r.t) + '</span>' : esc(r.t);
        }).join('') + '</p>';
      }
      var missCls = (op.paras.length === 1 && op.paras[0].length === 1 && String(op.paras[0][0].t).trim() === MISS) ? ' v3-miss' : '';
      return '<div class="v3-op v3-t' + missCls + (isEd ? ' v3-ed' : '') + '"' + attr + ' style="' + st2 + '">' + inner + '</div>';
    }
    return '';
  }

  function slideHTML(s, editable, T) {
    var ops = s.slide.ops.map(function (op) { return op.t === 'table' ? tableHTML(op, T) : opHTML(op, editable); }).join('');
    return '<section class="v3-slide" data-v3-slide="' + esc(s.id) + '" style="background:' + s.slide.bg + '">' + ops + '</section>';
  }
  function docHTML(doc, editable) {
    var T = doc.theme;
    return '<div class="v3-doc' + (editable ? ' v3-edit' : '') + '" style="--v3-accent:' + T.accent + ';--v3-primary:' + T.primary + '">' +
      doc.slides.map(function (s) { return slideHTML(s, editable, T); }).join('') + '</div>';
  }

  /* ═════════════════════════════════════════════════════════════════════════
     다운로드 — 파일명 NAI_{TM|IM|LeasingFlyer}_{자산명}_{YYYYMMDD}.{pdf|pptx}
     ═════════════════════════════════════════════════════════════════════════ */
  function fileBase(doc) {
    var code = doc.docType === 'tm' ? 'TM' : doc.docType === 'im' ? 'IM' : 'LeasingFlyer';
    var nm = String(doc.D.name || '').replace(/[\\/:*?"<>|]/g, ' ').replace(/[()]/g, ' ').replace(/\s+/g, '_').replace(/^_+|_+$/g, '') || '자산';
    return 'NAI_' + code + '_' + nm + '_' + dateStamp();
  }

  /* PDF — 780×540pt 인쇄 CSS(@page) 기반 벡터 인쇄/저장. 컨트롤 없는 문서 전용 창. */
  function openPrint(doc, base) {
    var cssBase = location.href.replace(/[?#].*$/, '').replace(/[^\/]*$/, '');
    var html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>' + esc(base) + '</title>' +
      '<link rel="stylesheet" href="' + cssBase + 'assets/dev/cm-teaser.css?v=20261230a">' +
      '<style>@page{size:780pt 540pt;margin:0}' +
      '@media print{html,body{background:#fff!important;margin:0!important;padding:0!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      'body.v3-pw{display:block;background:#fff;margin:0}.v3-pw .v3-doc{display:block;width:auto;background:#fff}' +
      '.v3-pw .v3-slide{margin:0;box-shadow:none;page-break-after:always;break-after:page;page-break-inside:avoid}' +
      '.v3-pw .v3-slide:last-child{page-break-after:auto;break-after:auto}}</style></head>' +
      '<body class="v3-pw">' + docHTML(doc, false) +
      '<script>window.onload=function(){setTimeout(function(){try{window.focus();window.print();}catch(e){}},350);};<\/script></body></html>';
    var w = window.open('', '_blank');
    if (!w) { toast('팝업이 막혀 인쇄 창을 열지 못했습니다 — 팝업 허용 후 다시 시도해 주세요.', true); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }

  /* PPTX — PptxGenJS(로컬 vendor)로 780×540pt 슬라이드 · 네이티브 편집 가능 텍스트·표 */
  var IMG_CACHE = {};
  function fetchDataUrl(name) {
    if (IMG_CACHE[name]) return Promise.resolve(IMG_CACHE[name]);
    return fetch(assetUrl(name)).then(function (r) {
      if (!r.ok) throw new Error('이미지 로드 실패: ' + name + ' (' + r.status + ')');
      return r.blob();
    }).then(function (b) {
      return new Promise(function (res, rej) {
        var fr = new FileReader();
        fr.onload = function () { IMG_CACHE[name] = fr.result; res(fr.result); };
        fr.onerror = function () { rej(new Error('이미지 변환 실패: ' + name)); };
        fr.readAsDataURL(b);
      });
    });
  }
  function inPt(v) { return v / 72; }

  function addOpToPptx(s, op, T, pptx) {
    if (op.t === 'rect') {
      s.addShape(pptx.ShapeType.rect, {
        x: inPt(op.x), y: inPt(op.y), w: inPt(op.w), h: inPt(op.h),
        fill: op.fill ? { color: hex(op.fill) } : { type: 'none' },
        line: op.line ? { color: hex(op.line), width: op.lw } : { type: 'none' }
      });
    } else if (op.t === 'line') {
      s.addShape(pptx.ShapeType.line, {
        x: inPt(op.x1), y: inPt(op.y1), w: inPt(op.x2 - op.x1), h: inPt(op.y2 - op.y1),
        line: { color: hex(op.color), width: op.lw, beginArrowType: 'none', endArrowType: 'none' }
      });
    } else if (op.t === 'img') {
      s.addImage({ data: IMG_CACHE[op.name], x: inPt(op.x), y: inPt(op.y), w: inPt(op.w), h: inPt(op.h) });
    } else if (op.t === 'text') {
      var runs = [];
      op.paras.forEach(function (p, pi) {
        var lastP = pi === op.paras.length - 1;
        p.forEach(function (r, ri) {
          var ov = r.ov || {};
          var lastRun = ri === p.length - 1;
          var o = {
            fontSize: ov.size || op.size,
            bold: (ov.bold !== undefined ? ov.bold : op.bold),
            color: hex(ov.color || op.color),
            fontFace: 'Noto Sans KR',
            align: op.align,
            breakLine: lastRun,
            lineSpacingMultiple: op.leading
          };
          if (op.spaceAfter && lastRun && !lastP) o.paraSpaceAfter = op.spaceAfter;
          runs.push({ text: String(r.t == null ? '' : r.t), options: o });
        });
      });
      s.addText(runs, {
        x: inPt(op.x), y: inPt(op.y), w: inPt(op.w), h: inPt(op.h),
        margin: 0, fontFace: 'Noto Sans KR', valign: op.valign, align: op.align, fit: 'none', wrap: true, isTextBox: true
      });
    } else if (op.t === 'table') {
      var rows = op.rows.map(function (row, ri) {
        return row.map(function (raw, ci) {
          var cs = cellSpec(op, ri, ci, raw, T);
          var textArr = [{ text: cs.text, options: { fontSize: cs.size, bold: cs.bold, color: hex(cs.color), fontFace: 'Noto Sans KR', align: cs.align, breakLine: !!cs.sub } }];
          if (cs.sub) textArr.push({ text: cs.sub, options: { fontSize: cs.subSize, color: hex(cs.subColor), fontFace: 'Noto Sans KR', align: cs.align, bold: false, breakLine: true } });
          return {
            text: textArr,
            options: {
              fill: cs.fill ? { color: hex(cs.fill) } : { type: 'none' },
              color: hex(cs.color), bold: cs.sub ? undefined : cs.bold, fontSize: cs.size, align: cs.align, valign: 'middle',
              margin: [1.5, cs.pad, 1.5, cs.pad], fontFace: 'Noto Sans KR', lineSpacingMultiple: 1.16
            }
          };
        });
      });
      s.addTable(rows, {
        x: inPt(op.x), y: inPt(op.y), w: inPt(op.w), colW: op.colW.map(inPt), rowH: op.heights.map(inPt),
        autoPage: false, border: { type: 'solid', pt: 0.6, color: hex(op.border) }, margin: 0,
        fontFace: 'Noto Sans KR', valign: 'middle', fill: { type: 'none' }, firstRow: false, bandRow: false
      });
    }
  }

  function buildPptx(doc) {
    if (typeof window.PptxGenJS === 'undefined') return Promise.reject(new Error('PptxGenJS 라이브러리가 로드되지 않았습니다.'));
    var pptx = new window.PptxGenJS();
    pptx.defineLayout({ name: 'NAIV3', width: W / 72, height: H / 72 });
    pptx.layout = 'NAIV3';
    pptx.author = 'NAI Korea';
    pptx.company = 'NAI Korea Capital Markets · Advisory';
    pptx.title = doc.D.name + ' — ' + doc.docLabel;
    pptx.subject = doc.docLabel;
    var names = {};
    doc.slides.forEach(function (sd) { sd.slide.ops.forEach(function (op) { if (op.t === 'img') names[op.name] = 1; }); });
    var nameList = Object.keys(names);
    return Promise.all(nameList.map(fetchDataUrl)).then(function () {
      doc.slides.forEach(function (sd) {
        var s = pptx.addSlide();
        s.background = { color: hex(sd.slide.bg) };
        sd.slide.ops.forEach(function (op) { addOpToPptx(s, op, doc.theme, pptx); });
      });
      return pptx.writeFile({ fileName: fileBase(doc) + '.pptx' });
    });
  }

  function doDownload(doc) {
    var st = doc.st;
    var wantPdf = fmtOn(st, 'pdf'), wantPptx = fmtOn(st, 'pptx');
    if (!wantPdf && !wantPptx) { toast('다운로드 포맷을 하나 이상 선택하세요 — [✓] PDF · [✓] PPTX', true); return; }
    var base = fileBase(doc);
    if (wantPdf) openPrint(doc, base);   /* 클릭 이벤트 안에서 동기로 창을 열어 팝업 차단을 피함 */
    if (wantPptx) {
      toast('PPTX 생성 중… (' + base + '.pptx)');
      buildPptx(doc).then(function () {
        toast('PPTX 저장 완료 — ' + base + '.pptx');
      }, function (e) {
        toast('PPTX 생성 실패: ' + (e && e.message ? e.message : e), true);
      });
    }
  }

  /* ═════════════════════════════════════════════════════════════════════════
     편집기 화면 — 선택형 컨트롤 5종 (문서 유형 · 포맷 테마 · 목차 섹션 · 담당자 · 다운로드)
     ═════════════════════════════════════════════════════════════════════════ */
  var CUR = null, SAVE_T = null, LAST_SAVE = '', DOC_PX_W = 1040;   /* 780pt = 1040px */

  function group(label, body, cls) {
    return '<div class="v3-grp' + (cls ? ' v3-grp-' + cls : '') + '"><div class="v3-gl">' + label + '</div>' + body + '</div>';
  }
  function docButtons(docType) {
    var seg = [['tm', 'TM'], ['im', 'IM'], ['flyer', 'Leasing Flyer']];
    return '<div class="tm-seg" role="group" aria-label="문서 유형">' + seg.map(function (s) {
      return '<button type="button" data-v3-doc="' + s[0] + '" class="' + (docType === s[0] ? 'on' : '') + '" title="' + esc(DOCTYPE_LABEL[s[0]]) + '">' + s[1] + '</button>';
    }).join('') + '</div>';
  }
  function themeButtons(cur) {
    return '<div class="v3-th" role="group" aria-label="포맷 테마">' + ['A', 'B', 'C'].map(function (k) {
      var T = themeOf(k);
      return '<button type="button" class="v3-thb' + (cur === k ? ' on' : '') + '" data-v3-theme="' + k + '" title="' + esc(T.label) + '">' +
        '<span class="v3-sw"><i style="background:' + T.primary + '"></i><i style="background:' + T.accent + '"></i><i style="background:' + T.coverBg + ';border:1px solid #cbd5e1"></i></span>' +
        esc(T.name) + '</button>';
    }).join('') + '</div>';
  }
  function sectionChecks(docType, st) {
    var defs = SECTIONS[docType];
    return defs.map(function (s) {
      if (docType === 'flyer') {
        return '<label class="v3-chk"><input type="checkbox" data-v3-sec="' + s.id + '" checked disabled><span>' + esc(s.label) + ' · 1페이지</span></label>';
      }
      var on = secOn(st, docType, s.id);
      return '<label class="v3-chk"><input type="checkbox" data-v3-sec="' + s.id + '"' + (on ? ' checked' : '') + '><span>' + (s.no ? '<b>' + s.no + '</b> ' : '') + esc(s.label) + '</span></label>';
    }).join('');
  }
  function contactChecks(st) {
    return CONTACTS.map(function (c) {
      var extra = (c.id === 'lisa') ? ' title="황지영 매니저 휴대번호 확인 메모: 010-7316-0452 가능성 — 기본 표기 010-4812-4676"' : '';
      return '<label class="v3-chk"' + extra + '><input type="checkbox" data-v3-ct="' + c.id + '"' + (st.contacts[c.id] !== false ? ' checked' : '') + '><span>' + esc(c.name) + '</span></label>';
    }).join('');
  }
  function fmtChecks(st) {
    return '<label class="v3-chk v3-chk-fmt"><input type="checkbox" data-v3-fmt="pdf"' + (fmtOn(st, 'pdf') ? ' checked' : '') + '><span>PDF</span></label>' +
      '<label class="v3-chk v3-chk-fmt"><input type="checkbox" data-v3-fmt="pptx"' + (fmtOn(st, 'pptx') ? ' checked' : '') + '><span>PPTX</span></label>';
  }
  function updateStat(doc) {
    var el = document.getElementById('v3Stat'); if (!el || !doc) return;
    var n = Object.keys(doc.st.f || {}).length;
    el.innerHTML = '<b>' + doc.total + '</b>페이지 · 글자 편집 <b>' + n + '</b>' + (LAST_SAVE ? ' · 저장 ' + esc(LAST_SAVE) : '');
  }
  function renderEditor(v, id) {
    var doc = getDoc(id);
    if (!doc) return renderList(v);
    CUR = doc;
    var st = doc.st, p = doc.p;
    var title = doc.isSample ? (doc.D.name + ' (가상 샘플)') : (p ? p.name : id);
    var badges = doc.isSample ? '<span class="tm-badge">SAMPLE · 가상 자산</span>' :
      ('<span class="tm-badge">' + esc(p.sec || '') + '</span>' + (zoneOf(p) ? '<span class="tm-badge">' + esc(zoneOf(p)) + '</span>' : ''));
    var h = '<div class="tm-wrap tm-ed v3-wrap">' +
      '<div class="tm-top v3-top"><div class="tm-top1">' +
        '<a class="tm-back" href="#/tm">← 티저·TM</a><h1>' + esc(title) + '</h1>' + badges +
        '<span class="sp"></span><span class="tm-stat" id="v3Stat"></span>' +
        '<button type="button" class="btn sm" data-v3-act="reset" title="문서 글자 편집을 모두 지우고 DB 자동값으로 되돌립니다">↺ 글자 편집 초기화</button>' +
      '</div>' +
      '<div class="v3-ctl">' +
        group('① 문서 유형', docButtons(doc.docType)) +
        group('② 포맷 테마', themeButtons(st.theme)) +
        group('③ 목차 (섹션)', '<div class="v3-checks v3-checks-sec">' + sectionChecks(doc.docType, st) + '</div>', 'sec') +
        group('④ 담당자', '<div class="v3-checks v3-checks-ct">' + contactChecks(st) + '</div>', 'ct') +
        group('⑤ 다운로드', '<div class="v3-checks v3-checks-fmt">' + fmtChecks(st) + '</div>' +
          '<button type="button" class="btn sm pri v3-dl" data-v3-act="download" title="선택한 포맷으로 내려받습니다 — 파일명 NAI_{TM|IM|LeasingFlyer}_{자산명}_{YYYYMMDD}">⬇ 다운로드</button>', 'dl') +
      '</div>' +
      '<div class="v3-hint"><b>' + esc(DOCTYPE_LABEL[doc.docType]) + '</b> · ' + doc.total + '페이지 · 포맷 ' + esc(doc.theme.name) + ' · 담당 ' + doc.sel.length + '명 — 문서의 글자를 눌러 바로 고칠 수 있고, 고친 값·선택 상태는 이 브라우저에 자산별로 저장됩니다. 목차 슬라이드의 체크박스 행을 눌러도 섹션이 토글됩니다.</div>' +
      '</div>' +
      '<div class="tmp-docwrap v3-docwrap" id="tmDocWrap">' + docHTML(doc, true) + '</div>' +
      '</div>';
    v.innerHTML = h;
    updateStat(doc);
    fitDoc();
  }

  function readText(el) {
    var t = String(el.innerText == null ? el.textContent : el.innerText);
    return t.replace(/\u00a0/g, ' ').replace(/\s*\n\s*/g, ' ').trim();
  }
  function rerender() {
    var v = document.getElementById('view'); if (!v || !CUR) return;
    var id = CUR.id, y = window.scrollY;
    renderEditor(v, id);
    window.scrollTo(0, y);
  }
  function fitDoc() {
    var wrap = document.getElementById('tmDocWrap'); if (!wrap) return;
    var docEl = wrap.querySelector('.v3-doc'); if (!docEl) return;
    var w = wrap.clientWidth - 24;
    var z = Math.min(1, w / DOC_PX_W);
    try { docEl.style.zoom = (z < 0.995) ? String(Math.max(0.3, z)) : ''; } catch (e) { /* noop */ }
  }

  /* ── 이벤트 ────────────────────────────────────────────────────────────── */
  function onClick3(e) {
    var t = e.target; if (!t || !t.closest || !CUR) return;
    var db = t.closest('[data-v3-doc]');
    if (db) { e.preventDefault(); CUR.st.docType = db.getAttribute('data-v3-doc'); save(); rerender(); return; }
    var tb = t.closest('[data-v3-theme]');
    if (tb) { e.preventDefault(); CUR.st.theme = tb.getAttribute('data-v3-theme'); save(); rerender(); return; }
    var act = t.closest('[data-v3-act]');
    if (act) {
      e.preventDefault();
      var a = act.getAttribute('data-v3-act');
      if (a === 'download') doDownload(CUR);
      else if (a === 'reset') {
        if (Object.keys(CUR.st.f || {}).length) {
          if (window.confirm('이 문서에서 고친 글자를 모두 지우고 DB 자동값으로 되돌릴까요?')) {
            CUR.st.f = {}; save(); rerender(); toast('글자 편집을 되돌렸습니다.');
          }
        } else toast('되돌릴 글자 편집이 없습니다.');
      }
      return;
    }
    var tg = t.closest('[data-v3-togglesec]');
    if (tg) {
      e.preventDefault();
      var sid = tg.getAttribute('data-v3-togglesec');
      if (CUR.docType === 'flyer') { toast('리징 플라이어는 1페이지 단일 문서입니다.'); return; }
      var o = CUR.st.sec[CUR.docType] || (CUR.st.sec[CUR.docType] = {});
      var cur = secOn(CUR.st, CUR.docType, sid);
      o[sid] = !cur;
      save(); rerender();
      return;
    }
  }
  function onChange3(e) {
    var t = e.target; if (!t || !CUR || !t.hasAttribute) return;
    if (t.hasAttribute('data-v3-sec')) {
      if (CUR.docType === 'flyer') { t.checked = true; return; }
      var o = CUR.st.sec[CUR.docType] || (CUR.st.sec[CUR.docType] = {});
      o[t.getAttribute('data-v3-sec')] = !!t.checked;
      save(); rerender();
      return;
    }
    if (t.hasAttribute('data-v3-ct')) {
      CUR.st.contacts[t.getAttribute('data-v3-ct')] = !!t.checked;
      save(); rerender();
      return;
    }
    if (t.hasAttribute('data-v3-fmt')) {
      CUR.st.exportFmt[t.getAttribute('data-v3-fmt')] = !!t.checked;
      save(); rerender();
      return;
    }
  }
  function onInput3(e) {
    var t = e.target;
    if (!t || !CUR || !t.getAttribute || !t.getAttribute('data-v3-k')) return;
    var k = t.getAttribute('data-v3-k');
    CUR.st.f[k] = readText(t);
    LAST_SAVE = hhmm();
    clearTimeout(SAVE_T);
    SAVE_T = setTimeout(function () { save(); updateStat(CUR); }, 300);
    updateStat(CUR);
  }
  function onKeyDown3(e) {
    var t = e.target;
    if (!t || !t.getAttribute || !t.getAttribute('data-v3-k')) return;
    if (e.key === 'Enter') e.preventDefault();
    else if (e.key === 'Escape') t.blur();
  }
  function onPaste3(e) {
    var t = e.target;
    if (!t || !t.getAttribute || !t.getAttribute('data-v3-k')) return;
    e.preventDefault();
    var txt = '';
    try { txt = (e.clipboardData || window.clipboardData).getData('text/plain') || ''; } catch (er) { /* noop */ }
    txt = txt.replace(/\s+/g, ' ').trim();
    try { document.execCommand('insertText', false, txt); } catch (er) { /* noop */ }
  }
  function bind(v) {
    if (v.__v3Bound) return;
    v.__v3Bound = 1;
    v.addEventListener('click', onClick3);
    v.addEventListener('change', onChange3);
    v.addEventListener('input', onInput3);
    v.addEventListener('keydown', onKeyDown3);
    v.addEventListener('paste', onPaste3);
    window.addEventListener('resize', function () { if (CUR) fitDoc(); });
  }

  /* ═════════════════════════════════════════════════════════════════════════
     목록 화면
     ═════════════════════════════════════════════════════════════════════════ */
  var UI = { q: '', sec: 'ALL', limit: 60 };
  var UKEY = 'jkcm:tm:ui:v3';
  try { var u0 = JSON.parse(localStorage.getItem(UKEY) || '{}'); if (u0) { UI.q = u0.q || ''; UI.sec = u0.sec || 'ALL'; UI.limit = u0.limit || 60; } } catch (e) { /* noop */ }
  function saveUI() { try { localStorage.setItem(UKEY, JSON.stringify(UI)); } catch (e) { /* noop */ } }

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
    var h = '<div class="tm-samples"><h2>v3 시안 샘플 — 테헤란 스퀘어 타워 (가상 샘플)</h2>' +
      '<p class="tm-slead">NAI Korea v3 리뉴얼 사양(2026-12-30)의 가상 자산 샘플입니다. 수치는 모두 예시이며 실제 자산·시세와 무관합니다. 문서 유형(TM 6p · IM 13p · Leasing Flyer 1p)과 포맷 A/B/C를 모두 전환해 볼 수 있습니다.</p>' +
      '<div class="tm-scards"><div class="tm-scard"><span class="k">SAMPLE · NAI Korea v3</span><b>테헤란 스퀘어 타워 (가상 샘플)</b>' +
      '<p>GBD 핵심 입지 · 지하 5층~지상 18층 · 연면적 21,487.60㎡(6,500.00평) · 임대율 94.2% · WALE 3.8년 · NOI 5,312.4백만원</p>' +
      '<div class="tm-sacts"><a class="pri" href="#/tm/' + SAMPLE_ID + '?d=tm">TM 열기 →</a><a href="#/tm/' + SAMPLE_ID + '?d=im">IM 열기</a><a href="#/tm/' + SAMPLE_ID + '?d=flyer">Leasing Flyer</a></div></div></div>' +
      '<div class="tm-real"><h3>실물 NAI Korea TM·Teaser (원본 양식 참고)</h3><ul>' + REAL.map(function (r) {
        return '<li><img src="assets/tm/samples/' + r[0] + '_p1.jpg" alt="" loading="lazy"><div><a href="assets/tm/samples/' + r[0] + '.pdf" target="_blank" rel="noopener">' + esc(r[1]) + '</a><span class="sub">' + esc(r[2]) + '</span></div></li>';
      }).join('') + '</ul></div></div>';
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
    h += '<div class="phead"><div><p class="k">NAI KOREA v3 — TEASER MEMORANDUM · INFORMATION MEMORANDUM · LEASING FLYER</p><h1>티저·TM</h1>' +
      '<p class="lead">물건을 고르면 물건 DB 값으로 채운 <b>TM</b>·<b>IM</b>·<b>Leasing Flyer</b> 문서가 NAI Korea v3 양식(780×540pt 가로)으로 열립니다. <b>문서 유형 · 포맷 테마(A/B/C) · 목차(섹션) · 담당자(1~5명) · 다운로드(PDF·PPTX)</b> 5가지를 선택해 내려받습니다. 없는 값은 비우지 않고 <b>미확보</b>로 둡니다.</p></div>' +
      '<span class="sp"></span><div class="asof">물건 DB 기준 ' + esc(META().asof || '') + '<br>NAI Korea · Capital Markets · Advisory</div></div>';
    h += '<div class="tm-tools"><input type="search" id="tmQ" placeholder="물건명·소재지·운용사·용도 검색" value="' + esc(UI.q || '') + '" autocomplete="off">' +
      secChip('ALL', '전체', all.length) + secs.map(function (s) { return secChip(s, s, all.filter(function (p) { return p.sec === s; }).length); }).join('') + '</div>';
    h += '<div class="tm-lst"><div class="tm-lrow hd"><div>물건 · 소재지</div><div>용도</div><div class="c-zone">권역</div><div class="c-area">면적</div><div class="c-own">소유 · 운용</div><div class="c-mat">만기</div><div class="tm-cta">문서</div></div>';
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
        '<div class="tm-cta"><a href="#/tm/' + esc(p.id) + '?d=tm">TM</a><a class="im" href="#/tm/' + esc(p.id) + '?d=im">IM</a><a class="fl" href="#/tm/' + esc(p.id) + '?d=flyer">Flyer</a></div></div>';
    });
    h += '</div>';
    if (list.length > shown.length) h += '<div class="tm-more"><button type="button" class="btn sm" id="tmMore">더 보기 (' + nf(list.length - shown.length) + ')</button></div>';
    h += '<p class="tm-notice">목록 ' + nf(list.length) + '건 / 물건 DB ' + nf(all.length) + '건. 검색어와 용도 필터는 이 브라우저에 기억됩니다. 각 행의 <b>TM</b>·<b>IM</b>·<b>Flyer</b>를 누르면 해당 문서가 바로 열립니다.</p>';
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

  /* ── 진입점 ────────────────────────────────────────────────────────────── */
  function view(arg) {
    var v = document.getElementById('view'); if (!v) return;
    bind(v);
    arg = String(arg == null ? '' : arg);
    var hash = String(location.hash || '');
    var qi = hash.indexOf('?'), qs = qi >= 0 ? hash.slice(qi + 1) : '';
    if (arg === 'sample-teaser') arg = SAMPLE_ID;
    if (arg === 'sample-im') { arg = SAMPLE_ID; if (!/d=|k=/.test(qs)) qs += '&d=im'; }
    var dm = qs.match(/(?:^|&)d=(tm|im|flyer)(?:&|$)/);
    var km = qs.match(/(?:^|&)k=(teaser|im)(?:&|$)/);
    var wantType = dm ? dm[1] : (km ? (km[1] === 'im' ? 'im' : 'tm') : '');
    if (arg === SAMPLE_ID || propOf(arg)) {
      if (wantType) {
        stOf(arg).docType = wantType; save();
        try { history.replaceState(null, '', location.pathname + location.search + '#/tm/' + encodeURIComponent(arg)); } catch (e) { /* noop */ }
      }
      return renderEditor(v, arg);
    }
    return renderList(v);
  }

  window.JKCM_TEASER = {
    view: view,
    _state: function () { return { ST: ST, UI: UI }; },
    _doc: function (id) { return getDoc(id); },
    _docHTML: function (id, editable) { var d = getDoc(id); return d ? docHTML(d, !!editable) : ''; },
    _sampleD: function () { return sampleFull(); },
    _theme: themeOf,
    _contacts: CONTACTS,
    _sections: SECTIONS,
    _fileBase: fileBase
  };
})();
