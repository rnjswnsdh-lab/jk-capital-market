/*! 시장분석 공통 모듈 — 자동 생성 파일입니다. 직접 고치지 마세요.
 *  원본  rnjswnsdh-lab/Jk-asset--map main @ 4dd9b89  (shell.js MK-MODULE:BEGIN 구간)
 *  생성  scripts/sync_market.sh  ·  모듈 1.1.0  ·  스키마 mk-dash@1
 *  같은 원본이면 몇 번을 돌려도 같은 바이트가 나옵니다(생성 시각은 VERSION.json 에만 기록).
 */
(function (global) {
  'use strict';
  var MK_HEAD = false;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  /* 원본 pageHead 자리 — head:true 로 부를 때만 머리말을 그립니다. */
  function pageHead(title, sub) {
    if (!MK_HEAD) return '';
    return '<div class="mk-pagehead"><h1>' + esc(title) + '</h1><p>' + esc(sub) + '</p></div>';
  }

  /* ↓↓↓ 원본 shell.js MK-MODULE:BEGIN 구간 원문(수정 금지) ↓↓↓ */
  var MK_COLORS = ['#0f4c81', '#0e9f6e', '#c2410c', '#7c3aed', '#0891b2', '#be123c'];
  var MK_SECTOR_ORDER = ['office', 'logistics', 'hotel', 'retail', 'dc', 'golf'];

  function mkD() { return window.JKCM_MKT_DASH || { sectors: {} }; }
  function mkEsc(v) { return esc(v == null ? '' : String(v)); }
  function mkNum(v, d) {
    if (v === null || v === undefined || v === '') return '';
    var n = Number(v);
    if (!isFinite(n)) return String(v);
    var f = Math.pow(10, d == null ? 1 : d);
    var r = Math.round(n * f) / f;
    return String(r).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function mkEmpty(txt) { return '<span class="mk-na">' + mkEsc(txt || '미공개') + '</span>'; }
  function mkVal(v, empty) {
    return (v !== null && v !== undefined && String(v) !== '') ? mkEsc(v) : mkEmpty(empty || '미공개');
  }
  function mkPct(v, empty) {
    return (v === null || v === undefined || v === '') ? mkEmpty(empty || '미공개') : mkNum(v, 2) + '%';
  }
  function mkBuyer(c) {
    if (c.buyer) return mkEsc(c.buyer);
    return (c.status && c.status !== '거래종결') ? '<span class="mk-na">진행·예정(미정)</span>' : mkEmpty('미공개');
  }

  function mkLatest(list) {
    for (var i = list.length - 1; i >= 0; i--) { if (list[i] !== null && list[i] !== undefined) return list[i]; }
    return null;
  }

  function mkChart(se, sec) {
    var labels = se.labels || [], vals = se.values || [];
    var all = [];
    vals.forEach(function (arr) { (arr || []).forEach(function (v) { if (typeof v === 'number' && isFinite(v)) all.push(v); }); });
    if (!all.length) return '<div class="mk-chart-empty">시계열 값이 없습니다.</div>';
    var min = Math.min.apply(null, all), max = Math.max.apply(null, all);
    if (min === max) { min = min - 1; max = max + 1; }
    var span = max - min;
    var n = labels.length;
    function X(i) { return n <= 1 ? 0 : 100 * i / (n - 1); }
    function Y(v) { return 100 * (1 - (v - min) / span); }
    var g = '';
    for (var k = 0; k <= 4; k++) {
      var yv = 100 * k / 4;
      g += '<line x1="0" x2="100" y1="' + yv.toFixed(2) + '" y2="' + yv.toFixed(2) + '" vector-effect="non-scaling-stroke" class="mk-grid"/>';
    }
    var lines = '';
    vals.forEach(function (arr, si) {
      var color = MK_COLORS[si % MK_COLORS.length];
      var seg = [], segs = [];
      (arr || []).forEach(function (v, i) {
        if (typeof v === 'number' && isFinite(v)) seg.push(X(i).toFixed(2) + ',' + Y(v).toFixed(2));
        else { if (seg.length) segs.push(seg); seg = []; }
      });
      if (seg.length) segs.push(seg);
      segs.forEach(function (sg) {
        if (sg.length === 1) {
          var p = sg[0].split(',');
          lines += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.4" fill="' + color + '" vector-effect="non-scaling-stroke"/>';
        } else {
          lines += '<polyline points="' + sg.join(' ') + '" fill="none" stroke="' + color + '" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>';
        }
      });
    });
    var names = se.keys || sec.regions || [];
    var legend = vals.map(function (arr, si) {
      var nm = names[si] || ('계열 ' + (si + 1));
      var lastIdx = -1;
      (arr || []).forEach(function (v, i) { if (typeof v === 'number' && isFinite(v)) lastIdx = i; });
      var lv = lastIdx >= 0 ? mkNum(arr[lastIdx], 1) : '-';
      return '<span class="mk-lg"><i style="background:' + MK_COLORS[si % MK_COLORS.length] + '"></i>' + mkEsc(nm) +
        ' <b>' + lv + '</b></span>';
    }).join('');
    var tick = Math.max(1, Math.ceil(n / 5));
    var xs = '';
    for (var i = 0; i < n; i += tick) xs += '<span>' + mkEsc(labels[i]) + '</span>';
    if ((n - 1) % tick !== 0) xs += '<span>' + mkEsc(labels[n - 1]) + '</span>';
    return '<div class="mk-chart-head"><b>' + mkEsc(se.label) + '</b><span class="mk-unit">' + mkEsc(se.unit) + '</span>' +
      '<span class="mk-badge">' + mkEsc(se.grade) + '</span></div>' +
      '<div class="mk-legend">' + legend + '</div>' +
      '<div class="mk-chart-wrap"><div class="mk-ylab"><span>' + mkNum(max, 1) + '</span><span>' + mkNum(min, 1) + '</span></div>' +
      '<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="mk-chart">' + g + lines + '</svg></div>' +
      '<div class="mk-xaxis">' + xs + '</div>' +
      '<div class="mk-range">범위 ' + mkNum(min, 1) + ' ~ ' + mkNum(max, 1) + mkEsc(se.unitShort ? ' ' + se.unitShort : '') +
      ' · 기준일 ' + mkEsc(se.asOf) + '</div>' +
      '<div class="mk-src">출처: ' + mkEsc(se.src) + (se.note ? ' · ' + mkEsc(se.note) : '') + '</div>';
  }

  function mkSeriesGrid(sec) {
    var s = sec.series || [];
    if (!s.length) {
      return '<div class="mk-note-box">' + mkEsc(sec.note || '이 섹터의 시장 시계열 자료는 아직 확보하지 못했습니다.') + '</div>';
    }
    return '<div class="mk-charts">' + s.map(function (se) { return '<div class="mk-chart-card">' + mkChart(se, sec) + '</div>'; }).join('') + '</div>' +
      (sec.note ? '<div class="mk-note-box">' + mkEsc(sec.note) + '</div>' : '');
  }

  function mkSortComps(list) {
    return (list || []).slice().sort(function (a, b) {
      var da = String(a.date || ''), db = String(b.date || '');
      return db.localeCompare(da);
    });
  }

  function mkCompDetail(c) {
    var note = [c.note, c.extra].filter(function (x) { return x; }).join(' · ');
    return '<div class="mk-detail">' +
      '<div class="mk-dl"><b>자산</b><span>' + mkEsc(c.name) + '</span></div>' +
      '<div class="mk-dl"><b>소재지</b><span>' + mkEsc(c.addr || c.sub || '-') + '</span></div>' +
      '<div class="mk-dl"><b>준공</b><span>' + mkEsc(c.built || '미확인') + '</span></div>' +
      '<div class="mk-dl"><b>연면적</b><span>' + (c.py ? mkNum(c.py, 1) + '평' : '미공개') + '</span></div>' +
      '<div class="mk-dl"><b>매매가</b><span>' + (c.price ? mkNum(c.price, 1) + '억원' : '미공개') + '</span></div>' +
      '<div class="mk-dl"><b>평당가</b><span>' + (c.ppp ? mkNum(c.ppp, 0) + '만원/평' : '계산 불가(면적·가격 중 미공개)') + '</span></div>' +
      '<div class="mk-dl"><b>계약·잔금</b><span>' + mkEsc(c.date || '미확인') + '</span></div>' +
      '<div class="mk-dl"><b>매도인</b><span>' + mkVal(c.seller) + '</span></div>' +
      '<div class="mk-dl"><b>매수인</b><span>' + mkBuyer(c) + '</span></div>' +
      '<div class="mk-dl"><b>매수자 유형</b><span>' + mkVal(c.buyerType) + '</span></div>' +
      '<div class="mk-dl"><b>매각 구조</b><span>' + mkVal(c.structure) + '</span></div>' +
      '<div class="mk-dl"><b>임차인</b><span>' + mkVal(c.tenant) + '</span></div>' +
      '<div class="mk-dl"><b>임대료</b><span>' + mkVal(c.rent) + '</span></div>' +
      '<div class="mk-dl"><b>관리비</b><span>' + mkVal(c.opex) + '</span></div>' +
      '<div class="mk-dl"><b>NOC(임대료+관리비)</b><span>' + mkVal(c.noc) + '</span></div>' +
      '<div class="mk-dl"><b>보증금</b><span>' + mkVal(c.deposit) + '</span></div>' +
      '<div class="mk-dl"><b>렌트프리</b><span>' + mkVal(c.rentFree) + '</span></div>' +
      '<div class="mk-dl"><b>Cap rate</b><span>' + mkPct(c.cap) + (c.capStab != null ? ' (안정화 ' + mkNum(c.capStab, 2) + '%)' : '') + '</span></div>' +
      '<div class="mk-dl"><b>대출금리</b><span>' + mkPct(c.loanRate) + '</span></div>' +
      (note ? '<div class="mk-dl wide"><b>비고</b><span>' + mkEsc(note) + '</span></div>' : '') +
      '<div class="mk-dl wide"><b>출처·등급</b><span>' + mkEsc(c.src) + (c.grade ? ' · ' + mkEsc(c.grade) : '') + (c.url ? ' · <a href="' + mkEsc(c.url) + '" target="_blank" rel="noopener">기사</a>' : '') + '</span></div>' +
      '</div>';
  }

  function mkCompCells(c, skipGrade) {
    return '<span class="mk-name">' + mkEsc(c.name) + '</span>' +
      '<span>' + mkEsc(c.sub || c.addr || '-') + '</span>' +
      '<span>' + mkEsc(c.built || '미확인') + '</span>' +
      '<span>' + (c.sqm ? mkNum(c.sqm, 0) : mkEmpty('미공개')) + '</span>' +
      '<span>' + (c.py ? mkNum(c.py, 1) : mkEmpty('미공개')) + '</span>' +
      '<span>' + (c.price ? mkNum(c.price, 1) : mkEmpty('미공개')) + '</span>' +
      '<span>' + (c.ppp ? mkNum(c.ppp, 0) : mkEmpty('계산 불가')) + '</span>' +
      '<span>' + mkEsc(c.date || '미확인') + '</span>' +
      '<span class="mk-st">' + mkEsc(c.status) + '</span>' +
      '<span title="' + mkEsc(c.seller || '') + '">' + mkVal(c.seller) + '</span>' +
      '<span title="' + mkEsc(c.buyer || '') + '">' + mkBuyer(c) + '</span>' +
      '<span title="' + mkEsc(c.noc || '') + '">' + mkVal(c.noc) + '</span>' +
      '<span>' + mkPct(c.cap) + '</span>' +
      (skipGrade ? '' : '<span class="mk-gd">' + mkEsc(c.grade || '-') + '</span>');
  }

  function mkCompsTable(sec) {
    var rows = mkSortComps(sec.comps);
    if (!rows.length) return '<div class="mk-note-box">등록된 사례가 없습니다.</div>';
    var head = ['자산명', '소재지', '준공', '연면적(㎡)', '연면적(평)', '매매가(억)', '평당(만원)', '계약시점', '상태',
      '매도인', '매수인', 'NOC(원/평·월)', 'Cap(%)', '출처·등급'];
    var h = '<div class="mk-table"><div class="mk-hrow mk-g14">' + head.map(function (x) { return '<span>' + mkEsc(x) + '</span>'; }).join('') + '</div>';
    rows.forEach(function (c) {
      h += '<details class="mk-row"><summary class="mk-rrow mk-g14">' + mkCompCells(c) + '</summary>' + mkCompDetail(c) + '</details>';
    });
    h += '</div>';
    return h;
  }

  /* 전체 탭 — 섹터를 가리지 않고 모든 거래사례를 한 표에 모읍니다. */
  function mkAllCompsTable(secs) {
    var all = [];
    MK_SECTOR_ORDER.forEach(function (k) {
      var s = secs[k] || {};
      (s.comps || []).forEach(function (c) { all.push({ c: c, sec: (s.icon || '•') + ' ' + (s.label || k) }); });
    });
    all.sort(function (a, b) { return String(b.c.date || '').localeCompare(String(a.c.date || '')); });
    if (!all.length) return '<div class="mk-note-box">등록된 사례가 없습니다.</div>';
    var head = ['섹터', '자산명', '소재지', '준공', '연면적(㎡)', '연면적(평)', '매매가(억)', '평당(만원)', '계약시점', '상태',
      '매도인', '매수인', 'NOC(원/평·월)', 'Cap(%)'];
    var h = '<div class="mk-table"><div class="mk-hrow mk-g14 mk-gall">' + head.map(function (x) { return '<span>' + mkEsc(x) + '</span>'; }).join('') + '</div>';
    all.forEach(function (o) {
      h += '<div class="mk-row mk-arow mk-g14 mk-gall"><span class="mk-sec">' + mkEsc(o.sec) + '</span>' + mkCompCells(o.c, true) + '</div>';
    });
    h += '</div>';
    return h;
  }

  function mkSectorSummary(sec) {
    var out = [];
    (sec.series || []).forEach(function (se) {
      var arrs = se.values || [];
      var arr = arrs.length ? (arrs[0] || []) : [];
      var last = null, lastLabel = '';
      for (var i = arr.length - 1; i >= 0; i--) {
        if (typeof arr[i] === 'number' && isFinite(arr[i])) { last = arr[i]; lastLabel = (se.labels || [])[i] || ''; break; }
      }
      var basis = (se.keys && se.keys[0]) ? se.keys[0] : '';
      out.push('<div class="mk-kpi"><span class="k">' + mkEsc(se.label) + (basis ? ' · ' + mkEsc(basis) : '') + '</span><b>' +
        (last === null ? '-' : mkNum(last, 1)) + '<small>' + mkEsc(se.unitShort || '') + '</small></b>' +
        '<span class="d">' + mkEsc(lastLabel) + '</span></div>');
    });
    return out.join('');
  }

  function viewMarket() {
    var R = window.JKCM_MARKET_REPORT_2026Q3 || {};
    var D = mkD();
    var secs = D.sectors || {};
    var meta = D.meta || R.meta || {};
    var count = {};
    MK_SECTOR_ORDER.forEach(function (k) { count[k] = ((secs[k] || {}).comps || []).length; });
    var totalComps = MK_SECTOR_ORDER.reduce(function (a, k) { return a + count[k]; }, 0);

    var body = '<div class="sh-tools-line"><button type="button" class="sh-btn primary" data-go="report">📊 2026 3Q 통합 마켓 리포트 열기</button>' +
      '<span class="sh-sub2">데이터 기준일 ' + mkEsc(meta.asOf || '-') + ' · 사례 <b>' + mkNum(totalComps, 0) + '건</b> (' +
      MK_SECTOR_ORDER.map(function (k) { return mkEsc((secs[k] || {}).label || k) + ' ' + mkNum(count[k], 0) + '건'; }).join(' · ') + ')</span></div>';

    if (R.headline && R.headline.length) {
      body += '<ul class="sh-headlines">' + R.headline.slice(0, 4).map(function (h) { return '<li>' + mkEsc(h) + '</li>'; }).join('') + '</ul>';
    }

    /* 섹터 탭 — 라디오 입력 + 라벨 + 패널 (자바스크립트 없이 동작) */
    var tabs = [['all', '전체', '📈']].concat(MK_SECTOR_ORDER.map(function (k) {
      var s = secs[k] || {};
      return [k, s.label || k, s.icon || '•'];
    }));
    var radios = tabs.map(function (t, i) {
      return '<input type="radio" name="mkTab" id="mkTab-' + t[0] + '"' + (i === 0 ? ' checked' : '') + '>';
    }).join('');
    var labels = tabs.map(function (t) {
      return '<label for="mkTab-' + t[0] + '">' + t[2] + ' ' + mkEsc(t[1]) +
        '<small>' + (t[0] === 'all' ? mkNum(totalComps, 0) : mkNum(count[t[0]], 0)) + '</small></label>';
    }).join('');

    var panels = '<div class="mk-panel" data-mk="all">' + mkAllPanel(secs, count) + '</div>';
    MK_SECTOR_ORDER.forEach(function (k) {
      var s = secs[k] || {};
      panels += '<div class="mk-panel" data-mk="' + k + '">' +
        '<div class="sh-kpis mk-kpis">' + mkSectorSummary(s) + '</div>' +
        '<h3 class="sh-h3">시장 추이</h3>' + mkSeriesGrid(s) +
        '<h3 class="sh-h3">거래사례 <span class="mk-cnt">' + mkNum((s.comps || []).length, 0) + '건</span>' +
        ' <span class="mk-cnt">— 전체 ' + mkNum(totalComps, 0) + '건 중</span></h3>' +
        mkCompsTable(s) +
        '<div class="mk-caution">행을 누르면 상세가 펼쳐집니다. 매도인·매수인·Cap rate·임대료·NOC·렌트프리·대출금리는 공개 보도와 공개된 시장 자료에서 확인된 값을 그대로 표시합니다. 값이 없는 칸은 <b>미공개</b>이며 추정으로 채우지 않았습니다.</div>' +
        '</div>';
    });

    body += '<div class="mk-tabs">' + radios + '<div class="mk-tabbar">' + labels + '</div><div class="mk-panels">' + panels + '</div></div>';
    return pageHead('📈 물건분석 · 시장분석·사례', '섹터별 시장 추이와 거래사례 — 오피스·물류·호텔·리테일·DC·골프', '') + body;
  }

  function mkAllPanel(secs, count) {
    var D = mkD();
    var cards = MK_SECTOR_ORDER.map(function (k) {
      var s = secs[k] || {};
      return '<div class="mk-sum"><div class="mk-sum-top"><span>' + (s.icon || '•') + '</span><b>' + mkEsc(s.label || k) + '</b>' +
        '<em>' + mkNum((s.comps || []).length, 0) + '건</em></div>' +
        '<div class="mk-sum-body">' + (mkSectorSummary(s) || '<span class="mk-na">시장 시계열 미확보</span>') + '</div>' +
        '<div class="mk-sum-src">' + ((s.series || []).length ? '시계열 ' + (s.series || []).length + '종' : '시계열 없음') +
        ' · ' + ((s.comps || []).length ? '사례 ' + (s.comps || []).length + '건' : '사례 없음') + '</div></div>';
    }).join('');

    var cover = [
      ['오피스', '5종(공실률·임대료·관리비·Cap·거래규모)', (count.office || 0) + '건', '통합 리서치 시장 집계·거래사례', '시장 집계 확보'],
      ['물류센터', '4종(임대료·공실률·관리비·Cap)', (count.logistics || 0) + '건', 'Rsquare 물류 DB 25.4Q + 공개 보도', '시장 집계 확보'],
      ['호텔', '6종(서울 OCC·ADR·RevPAR — 2025 CoStar·CBRE / 2015~2024 한국호텔업협회)', (count.hotel || 0) + '건', 'CBRE 호텔 리포트 · 한국호텔업협회 + 공개 보도', '거래사례는 공개 보도'],
      ['리테일', '1종(일반상가 공실률 2026 1~3Q)', (count.retail || 0) + '건', '한국부동산원 3Q 임대동향 + 공개 보도', '공실률·임대지수 확보 · Cap 시계열 원본 미확보'],
      ['데이터센터', '1종(수도권 상면임대료 2019·2025)', (count.dc || 0) + '건', 'CBRE Research + 공개 보도', 'Cap·임대료 리서치값(보도)'],
      ['골프장', '1종(내장객 2022~2025)', (count.golf || 0) + '건', '한국골프장경영협회 + 공개 보도', '가격은 우협가·보도 기준']
    ];
    var rows = cover.map(function (r) {
      return '<tr><td><b>' + mkEsc(r[0]) + '</b></td><td>' + mkEsc(r[1]) + '</td><td>' + mkEsc(r[2]) + '</td><td>' + mkEsc(r[3]) + '</td><td>' + mkEsc(r[4]) + '</td></tr>';
    }).join('');

    var totalComps = MK_SECTOR_ORDER.reduce(function (a, k) { return a + (count[k] || 0); }, 0);
    var mix = MK_SECTOR_ORDER.map(function (k) { return mkEsc((secs[k] || {}).label || k) + ' ' + mkNum(count[k] || 0, 0) + '건'; }).join(' · ');
    return '<div class="mk-sums">' + cards + '</div>' +
      '<h3 class="sh-h3">전체 거래사례 <span class="mk-cnt">' + mkNum(totalComps, 0) + '건</span> <span class="mk-cnt">— ' + mix + '</span></h3>' +
      mkAllCompsTable(secs) +
      '<h3 class="sh-h3">자료 커버리지</h3><div class="sh-table-wrap"><table class="sh-table"><thead><tr>' +
      '<th>섹터</th><th>시계열 지표</th><th>사례</th><th>출처</th><th>비고</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="mk-caution">공실률·임대료·Cap·거래량 같은 <b>시장 집계값은 공개</b>입니다. 개별 딜의 매도인·매수인·Cap·임대료·NOC·렌트프리·대출금리는 공개 보도와 공개된 시장 자료에서 확인된 값을 그대로 표시하며, 확인되지 않은 칸은 <b>미공개</b>로 두었습니다(추정으로 채우지 않음). 미공표 분기는 빈 칸으로 두었습니다.</div>';
  }
  /* ↑↑↑ 원문 끝 ↑↑↑ */

  /* ── 모듈 API (CM·다른 화면이 쓰는 창구) ── */
  function mkData() { return global.JKCM_MKT_DASH || { sectors: {} }; }
  function latestOf(arr) {
    var v = null, at = '';
    for (var i = (arr || []).length - 1; i >= 0; i--) {
      if (typeof arr[i] === 'number' && isFinite(arr[i])) { v = arr[i]; return { v: v, i: i }; }
    }
    return { v: null, i: -1 };
  }
  function summaries() {
    var secs = mkData().sectors || {};
    return MK_SECTOR_ORDER.map(function (k) {
      var s = secs[k] || {};
      var items = (s.series || []).map(function (se) {
        var arr = (se.values || []).length ? (se.values[0] || []) : [];
        var hit = latestOf(arr);
        return {
          k: se.label, basis: (se.keys && se.keys[0]) || '', v: hit.v,
          unit: se.unitShort || se.unit || '',
          d: hit.i >= 0 ? ((se.labels || [])[hit.i] || '') : '',
          grade: se.grade || '', asOf: se.asOf || '', src: se.src || ''
        };
      });
      return {
        key: s.key || k, label: s.label || k, icon: s.icon || '',
        comps: (s.comps || []).length, seriesCount: (s.series || []).length,
        items: items, note: s.note || '',
        src: (items.length && items[0].src) || '', asOf: (items.length && items[0].asOf) || ''
      };
    });
  }
  function counts() {
    var s = summaries();
    return {
      sectors: s.length,
      series: s.reduce(function (a, x) { return a + x.seriesCount; }, 0),
      comps: s.reduce(function (a, x) { return a + x.comps; }, 0)
    };
  }
  /* 원본의 '마켓 리포트 열기' 버튼은 CM에 그 화면이 없어 뺍니다. */
  function stripReportButton(html) {
    return String(html).replace(/<button[^>]*data-go="report"[\s\S]*?<\/button>/, '');
  }
  var api = {
    version: '1.1.0', schema: 'mk-dash@1',
    source: { repo: 'rnjswnsdh-lab/Jk-asset--map', ref: 'main', commit: '4dd9b8985c1ca9295ebfc0f7ec7b72c7c2d4ae9c' },
    meta: function () { return mkData().meta || {}; },
    sectors: function () { return MK_SECTOR_ORDER.slice(); },
    summaries: summaries,
    counts: counts,
    html: function (opts) {
      MK_HEAD = !!(opts && opts.head);
      try { return stripReportButton(viewMarket()); } finally { MK_HEAD = false; }
    },
    render: function (el, opts) {
      if (el) el.innerHTML = api.html(opts);
      return el;
    }
  };
  global.MarketAnalytics = api;
})(window);
