/* JK 캐피탈마켓 — 화면 스크립트 (2026-12-13 3차: 물건·고객 두 축 / 물건 필터·탭핑) */
(function () {
  'use strict';
  window.__JKERR = window.__JKERR || [];
  window.addEventListener('error', function (e) { window.__JKERR.push('error: ' + (e.message || '')); });
  window.addEventListener('unhandledrejection', function (e) { window.__JKERR.push('reject: ' + e.reason); });

  var D = window.JKCM || {};
  var PROPS = D.props || [], OW = D.owners || [], LOG = D.logistics || [], DC = D.dc || [],
      SI = D.si || [], GT = D.gtree || [], PLAN = D.plan || [], AG = D.agenda || [],
      MARKET = D.market || [], META = D.meta || {}, CNT = D.counts || {}, CM = META.cm || {},
      PROJ = D.cmProjects || [], ART = D.articles || [], ADV = D.advisorBoard || [],
      ADVS = D.advisors || [], REFS = D.refs || [];

  /* 물건 좌표 — 자산 DB에 등록된 위경도(assets/coords.js). 없는 물건은 미확보로 둡니다. */
  var CO = window.JKCM_COORDS || { rows: {} }, COMETA = CO.meta || {}, COR = CO.rows || {};

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var view = $('#view');
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var nf = new Intl.NumberFormat('ko-KR');
  var num = function (v) { return (v === '' || v == null) ? '' : nf.format(Math.round(Number(v))); };
  var col = new Intl.Collator('ko', { numeric: true });

  /* ── 상태 ── */
  var SKEY = 'jkcm:state:v2';
  var ST = (function () { try { return JSON.parse(localStorage.getItem(SKEY) || '{}'); } catch (e) { return {}; } })();
  ST.pin = ST.pin || {}; ST.st = ST.st || {}; ST.log = ST.log || {}; ST.f = ST.f || {}; ST.contacts = ST.contacts || {}; ST.proj = ST.proj || {};
  function save() { try { localStorage.setItem(SKEY, JSON.stringify(ST)); } catch (e) {} }
  function isTeam() { return /(\?|&)view=team/.test(location.search); }
  function statusOf(kind, id, dflt) { return ST.st[kind + ':' + id] || dflt || '진행중'; }
  function pinned(kind, id) { return ST.pin[kind + ':' + id]; }
  function nowStr() { return new Date().toISOString().slice(0, 16).replace('T', ' '); }

  /* ── 표기 규칙 ── */
  var SECS = ['오피스', '물류', '호텔', '데이터센터', '골프'];
  var ZONES = ['CBD', 'GBD', 'YBD', 'BBD', '기타'];
  var QTRS = ['2027 1Q', '2027 2Q', '2027 3Q', '2027 4Q', '미정·기타'];
  var AREAS = [
    { v: '1만평 이하', f: function (a) { return a != null && a <= 10000; } },
    { v: '1만~2만', f: function (a) { return a != null && a > 10000 && a <= 20000; } },
    { v: '2만~3만', f: function (a) { return a != null && a > 20000 && a <= 30000; } },
    { v: '3만~6만', f: function (a) { return a != null && a > 30000 && a <= 60000; } },
    { v: '6만평 이상', f: function (a) { return a != null && a > 60000; } },
    { v: '미기재', f: function (a) { return a == null; } }
  ];
  PROPS.forEach(function (p) { p.qi = QTRS.indexOf(p.q); });
  PROPS.forEach(function (p) {
    var c = COR[p.id];
    if (!c) return;
    p.lat = c.lat; p.lng = c.lng; p.cg = c.g || '좌표 확인'; p.cp = c.p || ''; p.ca = c.a || '';
    if (!p.where && c.a) p.where = c.a;
  });
  function coordN() { return PROPS.filter(function (p) { return p.lat && p.lng; }).length; }
  function noCoordN() { return PROPS.length - coordN(); }
  var SEC_CLASS = { '오피스': 'off', '물류': 'log', '호텔': 'hot', '데이터센터': 'dc', '골프': 'golf' };
  var STAGE_LABEL = { tf: '티저·마케팅', rfp: 'RFP·입찰', ex: '우협', spa: '매매계약', done: '종결' };
  var ADVMAP = {};
  ADVS.forEach(function (a) { ADVMAP[a.id] = a.name; });
  ADV.forEach(function (a) { ADVMAP[a.id] = a.name; });

  function tag(cls, txt) { return '<span class="tag ' + cls + '">' + esc(txt) + '</span>'; }
  function secTag(sec) { return tag(SEC_CLASS[sec] || '', sec); }
  function ck(on) { return on ? '<span class="ck">✓</span>' : '<span class="ck no">·</span>'; }
  function pass(q, fields) {
    if (!q) return true;
    var s = q.toLowerCase().replace(/\s+/g, '');
    return fields.some(function (f) { return String(f == null ? '' : f).toLowerCase().replace(/\s+/g, '').indexOf(s) >= 0; });
  }
  function sortBy(arr, key, dir, numeric) {
    return arr.slice().sort(function (a, b) {
      var x = a[key], y = b[key];
      if (numeric) {
        x = (x === '' || x == null) ? -1 : Number(x); y = (y === '' || y == null) ? -1 : Number(y);
        return x === y ? col.compare(a.name || '', b.name || '') : (x - y) * dir;
      }
      return col.compare(String(x == null ? '' : x), String(y == null ? '' : y)) * dir;
    });
  }
  function thp(label, cls) { return '<th class="' + (cls || '') + '">' + esc(label) + '</th>'; }
  function th(key, label, cls, st) {
    return '<th data-sort="' + key + '" class="' + (st && st.key === key ? 'sorted ' : '') + (cls || '') + '">' + esc(label) +
      (st && st.key === key ? '<span class="ar">' + (st.dir > 0 ? '▲' : '▼') + '</span>' : '') + '</th>';
  }
  function table(list, headHTML, rowHTML, mobileHTML, st, emptyTxt) {
    if (!list.length) return '<div class="empty">' + esc(emptyTxt || '조건에 맞는 항목이 없습니다.') + '</div>';
    var shown = list.slice(0, st.limit);
    return '<div class="tablewrap"><table><thead><tr>' + headHTML + '</tr></thead><tbody>' + rowHTML(shown) + '</tbody></table></div>' +
      '<div class="rows">' + shown.map(mobileHTML).join('') + '</div>' +
      (list.length > shown.length ? '<div class="more"><button class="btn" id="moreBtn" type="button">더 보기 (' + nf.format(list.length - shown.length) + ')</button></div>' : '');
  }
  function bindTable(st, redraw) {
    document.querySelectorAll('th[data-sort]').forEach(function (t) {
      t.addEventListener('click', function () {
        var k = t.getAttribute('data-sort');
        if (!k) return;
        if (st.key === k) st.dir = -st.dir; else { st.key = k; st.dir = 1; }
        redraw();
      });
    });
    var mb = $('#moreBtn');
    if (mb) mb.addEventListener('click', function () { st.limit += 300; var y = window.scrollY; redraw(); window.scrollTo(0, y); });
  }
  function searchBind(sel, st, key, redraw) {
    var el = $(sel);
    if (!el) return;
    var timer;
    el.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        st[key] = el.value.trim(); st.limit = 200; redraw();
        var n = $(sel); if (n) { n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (e) {} }
      }, 200);
    });
  }

  /* ── 내비게이션: 물건 / 고객 / 진행 두 축 ── */
  function navHTML(cur) {
    var link = function (k, label, n) {
      return '<a href="#/' + k + '" class="' + (cur === k ? 'on' : '') + '">' + label +
        (n != null ? '<span class="n">' + nf.format(n) + '</span>' : '') + '</a>';
    };
    return '<a href="#/" class="' + (cur === 'home' ? 'on' : '') + '">홈</a>' +
      link('assets', '물건', PROPS.length) +
      link('customers', '고객', amcCount() + SI.length) +
      link('market', '시장분석', (window.MarketAnalytics ? window.MarketAnalytics.counts().comps : 0)) +
      link('advisors', '자문사', ADV.length) +
      link('map', '지도', coordN()) +
      link('meeting', '회의', AG.length) +
      link('plan', '2027 사업계획', PLAN.length);
  }
  function subTabs(items, cur) {
    return '<div class="subtabs">' + items.map(function (it) {
      return '<a href="' + it[0] + '" class="' + (cur === it[1] ? 'on' : '') + '">' + esc(it[1]) +
        (it[2] != null ? '<span class="n">' + nf.format(it[2]) + '</span>' : '') + '</a>';
    }).join('') + '</div>';
  }
  function secCount(sec) { return PROPS.filter(function (p) { return p.sec === sec; }).length; }

  /* ── 홈 ── */
  var tickerTimer = null;
  function dnum(v, d) {
    if (v == null || v === '') return '—';
    var f = Math.pow(10, d == null ? 1 : d);
    return nf.format(Math.round(Number(v) * f) / f);
  }
  function srcShort(s) {
    var t = String(s || '').split('/')[0].split(' · ')[0].trim();
    return t.length > 46 ? t.slice(0, 45) + '…' : t;
  }
  function shortName(s, n) {
    var t = String(s == null ? '' : s);
    return t.length > n ? t.slice(0, n - 1) + '…' : t;
  }
  /* 시장분석 원본(같은 데이터 파일)에서 섹터별 최신 거래사례를 뽑습니다. */
  function dashSectors() {
    var d = window.JKCM_MKT_DASH || window.OAAB_MKT_DASH || {};
    return d.sectors || {};
  }
  function topComps(key, n) {
    var s = dashSectors()[key] || {};
    return (s.comps || []).slice().sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); }).slice(0, n || 2);
  }
  /* 홈 시장 지표는 시장분석 탭과 같은 모듈·같은 원본에서 섹터별 최신값만 뽑습니다. */
  function marketCounts() {
    return window.MarketAnalytics ? window.MarketAnalytics.counts() : { sectors: 0, series: 0, comps: 0 };
  }
  function tickerHead() {
    var c = marketCounts();
    return '<div class="tkh"><b>시장 지표</b><span>' + c.sectors + '개 섹터 · 시계열 ' + c.series + '종 · 거래사례 ' +
      nf.format(c.comps) + '건</span><a href="#/market" class="lnk">시장분석·사례 →</a></div>';
  }
  function marketTicker() {
    var M = window.MarketAnalytics;
    if (!M) return '<div class="tk na"><div class="s"><i></i>시장</div><div class="v">모듈 미로드</div></div>';
    return M.summaries().map(function (s) {
      var items = (s.items || []).slice(0, 3);
      var head = '<div class="s"><i></i>' + esc(s.label) + '</div>';
      if (!items.length) {
        /* 시계열이 없는 섹터(리테일·DC·골프)는 같은 원본의 거래사례 최신건으로 채웁니다. */
        var cs = topComps(s.key, 2);
        if (!cs.length) {
          return '<div class="tk na">' + head + '<div class="v">지표·사례 원본 미확보</div>' +
            '<div class="m">시계열 없음 · 거래사례 0건</div></div>';
        }
        return '<div class="tk">' + head + cs.map(function (c) {
          return '<div class="kv"><span>' + esc(shortName(c.name, 16)) + (c.sub ? ' · ' + esc(shortName(c.sub, 10)) : '') + '</span>' +
            '<b>' + (c.price ? nf.format(c.price) + '<small>억</small>' : '가격 미공개') + '</b>' +
            '<em>' + esc(c.date || '') + '</em>' + (c.status ? '<u>' + esc(c.status) + '</u>' : '') + '</div>';
        }).join('') + '<div class="m">시계열 없음 · 거래사례 ' + nf.format(s.comps) + '건 · ' + esc(srcShort(cs[0].src)) + '</div></div>';
      }
      return '<div class="tk">' + head + items.map(function (it) {
        return '<div class="kv"><span>' + esc(it.k) + (it.basis ? ' · ' + esc(it.basis) : '') + '</span>' +
          '<b>' + dnum(it.v, 1) + '<small>' + esc(it.unit) + '</small></b>' +
          (it.d ? '<em>' + esc(it.d) + '</em>' : '') + '</div>';
      }).join('') + '<div class="m">' + esc(srcShort(items[0].src)) + (items[0].asOf ? ' · ' + esc(items[0].asOf) : '') +
        ' · 사례 ' + nf.format(s.comps) + '건</div></div>';
    }).join('');
  }
  function tickerNote() {
    var pub = (MARKET || []).filter(function (m) { return m.items && m.items.length; }).map(function (m) {
      return m.sector + ' ' + m.items.map(function (it) { return it.k + ' ' + it.v; }).join('·');
    });
    return '위 지표는 시장분석 탭과 같은 원본입니다. 리테일·데이터센터·골프는 시장 시계열(임대료·공실률·Cap) 원본이 없어 같은 원본의 최신 거래사례로 채웠습니다(추정으로 채우지 않았습니다).' +
      (pub.length ? ' 공개 교차확인 — ' + String(MARKET[0].src || '').replace(' 코리아', '') + ': ' + pub.join(' / ') + '.' : '');
  }
  function homeView() {
    var h = '<section class="hero"><p class="kicker">' + esc(META.asofLabel || '2026.12') + ' 기준 · 개인 데스크</p>' +
      '<h1>JK 캐피탈마켓</h1></section>';

    /* 시장지표 — 원본 사이트 홈 "섹터별 3Q 지표" 타일 양식(카드 전환·점·누르면 섹터 리포트) */
    h += mktStripHTML();

    /* 아티클 — 시장지표 바로 아래 */
    if (ART.length) {
      h += '<div class="block"><h2>시장·딜 아티클 <span style="font-weight:400;color:var(--muted);font-size:13px">' + ART.length + '건</span></h2>' +
        '<p class="hint">공개 아티클 · ' + esc(META.articlesAsOf || '') + ' 기준 · 제목을 누르면 팝업으로 본문이 열립니다</p>' +
        '<div class="art-list" id="artList">' + ART.map(artItemHTML).join('') + '</div>' +
        '<div class="art-foot"><span class="art-count">' + ART.length + '건 · 최신순</span></div></div>';
    }

    /* 자문사별 매각 자문 진행현황 */
    if (ADV.length) {
      var sorted = ADV.slice().sort(function (a, b) { return (b.live - a.live) || (b.total - a.total); });
      var mx = Math.max.apply(null, sorted.map(function (a) { return a.live; }).concat([1]));
      h += '<div class="block"><h2>자문사별 매각 자문 진행현황</h2>' +
        '<p class="hint">자문사 딜 76건(2026-12-12 기준) · 한 딜에 자문사가 여럿이면 각 자문사에 한 번씩 잡혀 합계 93건 · 진행 = 종결 전 단계 합계</p>' +
        '<div class="tablewrap"><table class="adv"><thead><tr><th>자문사</th><th class="num">진행</th><th class="num">티저</th>' +
        '<th class="num">RFP</th><th class="num">우협</th><th class="num">계약</th><th class="num">종결</th><th class="num">전체</th><th>진행 규모</th></tr></thead><tbody>' +
        sorted.map(function (a) {
          var s = a.stages || {};
          return '<tr class="row" data-adv="' + esc(a.id) + '"><td class="nm">' + esc(a.name) + '</td><td class="num">' + nf.format(a.live) + '</td>' +
            '<td class="num">' + nf.format(s.tf || 0) + '</td><td class="num">' + nf.format(s.rfp || 0) + '</td>' +
            '<td class="num">' + nf.format(s.ex || 0) + '</td><td class="num">' + nf.format(s.spa || 0) + '</td>' +
            '<td class="num">' + nf.format(s.done || 0) + '</td><td class="num"><b>' + nf.format(a.total) + '</b></td>' +
            '<td class="bar"><span class="barin"><i style="width:' + Math.round((a.live / mx) * 100) + '%"></i></span></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<p class="footnote">출처 자문사 딜 76건 · 2026-12-12 기준. 단계는 티저·마케팅 → RFP·입찰 → 우협 → 매매계약 → 종결 순서이고, 진행은 종결 전 단계 합계입니다.</p></div>';
    }

    h += '<p class="basis" style="margin-top:26px">기준 2026-12-13 · 통합 물건 DB · 2027 만기 물건 리스트 · 자문사 딜 76건 · DC 스크리닝 2026-11-23 · 씨오파트너 2026-12-12 · CM 공용폴더 담당자. 담당자는 이름·직급·부서·역할만 싣고 연락처는 넣지 않았습니다.' +
      ' 물건 ' + nf.format(PROPS.length) + '건 중 매도인 접점 확인 ' + nf.format(PROPS.filter(function (p) { return p.contact; }).length) + '건입니다.</p>';
    view.innerHTML = h;
    document.querySelectorAll('[data-adv]').forEach(function (r) { r.addEventListener('click', function () { location.hash = '#/advisors/' + r.getAttribute('data-adv'); }); });
    bindMktStrip();
  }
  function secRow(href, nm, ct, sub) {
    var digits = (String(ct).match(/[\d,]+/) || ['0'])[0];
    var rest = String(ct).replace(/[\d,]+/, '');
    return '<a class="sec-row" href="' + href + '"><span class="nm">' + esc(nm) + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</span>' +
      '<span class="ct"><b>' + esc(digits) + '</b>' + esc(rest) + '</span><span class="go">→</span></a>';
  }
  function startTicker() {
    if (tickerTimer) { clearInterval(tickerTimer); tickerTimer = null; }
    var box = $('#ticker'), dots = $('#dots');
    if (!box) return;
    var cells = Array.prototype.slice.call(box.querySelectorAll('.tk'));
    if (!cells.length) return;
    if (dots) dots.innerHTML = cells.map(function () { return '<b></b>'; }).join('');
    var i = 0;
    var tick = function () {
      cells.forEach(function (c, k) { c.classList.toggle('hot', k === i); });
      if (dots) Array.prototype.forEach.call(dots.children, function (d, k) { d.classList.toggle('on', k === i); });
      i = (i + 1) % cells.length;
    };
    tick();
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    tickerTimer = setInterval(tick, 3200);
  }

  /* ── 시장분석 (공통 모듈 — assets/market/) ── */
  function marketView() {
    var M = window.MarketAnalytics;
    var meta = (M && M.meta) ? M.meta() : {};
    var c = marketCounts();
    var h = '<div class="phead"><div><h1>시장분석</h1>' +
      '<p class="lead">섹터별 시장 추이 — 권역별 공실률·평당 임대료·관리비·Cap rate·분기 거래규모와 거래사례 ' + nf.format(c.comps) +
      '건입니다. 시장분석 원본과 <b>같은 모듈·같은 데이터</b>로 그립니다. 원본이 바뀌면 <code>scripts/sync_market.sh</code> 한 번으로 이 화면도 같이 바뀝니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(meta.asOf || '-') + '<br>공통 모듈 ' + esc(M ? M.version : '-') + '</div></div>';
    h += '<p class="basis"><b>공개 원칙</b> 매도인·매수인 실명, Cap rate 개별값, 평당 임대료·NOC·렌트프리·대출금리는 이 화면에 넣지 않았습니다(권한자에게만 서버 경유로 내려가는 구조). 값이 없는 칸은 <b>미공개</b>이고 추정으로 채우지 않았습니다.</p>';
    if (M && M.source) {
      h += '<p class="basis"><b>동기화</b> 시장분석 원본 · 커밋 <code>' + esc(String(M.source.commit || '').slice(0, 7)) +
        '</code> · 모듈 ' + esc(M.version) + ' (' + esc(M.schema) + ') — 이 화면은 손으로 고치지 않고 <code>scripts/sync_market.sh</code>로 받아옵니다.</p>';
    }
    h += '<div class="mk-root" id="mkHost"></div>';
    view.innerHTML = h;
    var host = $('#mkHost');
    if (!M) { host.innerHTML = '<div class="empty">시장분석 모듈을 불러오지 못했습니다. 새로고침해 주세요.</div>'; return; }
    try { M.render(host, { head: false }); }
    catch (e) { host.innerHTML = '<div class="empty">시장분석 화면을 그리지 못했습니다.</div>'; }
  }

  /* ── 물건 모집단: 필터 ── */
  function fState(tab, sec) {
    var s = ST.f[tab];
    if (!s) s = ST.f[tab] = {};
    if (s.sec === undefined) s.sec = sec || 'ALL';
    ['zone', 'qtr', 'area', 'owner', 'year', 'tap'].forEach(function (k) { if (s.zone === undefined) s.zone = 'ALL'; if (s[k] === undefined) s[k] = 'ALL'; });
    if (s.txt === undefined) s.txt = '';
    if (s.key === undefined) s.key = 'qi';
    if (s.dir === undefined) s.dir = 1;
    if (s.limit === undefined) s.limit = 200;
    return s;
  }
  function propMatch(p, st, skip) {
    if (skip !== 'sec' && st.sec !== 'ALL' && p.sec !== st.sec) return false;
    if (skip !== 'zone' && st.zone !== 'ALL' && p.zone !== st.zone) return false;
    if (skip !== 'qtr' && st.qtr !== 'ALL' && p.q !== st.qtr) return false;
    if (skip !== 'area' && st.area !== 'ALL') {
      var b = AREAS.filter(function (x) { return x.v === st.area; })[0];
      if (b && !b.f(p.area)) return false;
    }
    if (skip !== 'owner' && st.owner !== 'ALL' && p.owner !== st.owner) return false;
    if (skip !== 'year' && st.year && st.year !== 'ALL' && matYear(p) !== st.year) return false;
    if (skip !== 'tap' && st.tap && st.tap !== 'ALL') {
      if (st.tap === 'pin' ? !pinned('asset', p.id) : !!pinned('asset', p.id)) return false;
    }
    if (st.txt && !pass(st.txt, [p.name, p.owner, p.where, p.region, p.note, p.status])) return false;
    return true;
  }
  /* ── 만기 연도 축 — 원본 사이트 shell.js pipelineYears()·yearOf() 구조를 이 사이트 물건 DB(mat)에 맞춘 것 ──
     연도는 하드코딩하지 않고 올해부터 5년(2026~2031)까지 계산합니다. 표기에 연도가 없으면 '미기재'. */
  function pipelineYears() {
    var nowY = new Date().getFullYear(), ys = [];
    for (var i = 0; i <= 5; i++) ys.push(String(nowY + i));
    return ys;
  }
  /* ── 만기 표기 정규화(화면 표시 전용) ──
     원본 데이터는 그대로 두고 보이는 글자만 다듬습니다.
     ① 두 자리 연도(26.4Q) → 네 자리(2026.4Q)
     ② 연도 없이 쓰인 반기(2026.4Q~2H) → 앞 연도 다음 해로 풀어 2026.4Q~2027.2H(E) 로 표기 + (E)=추정
     ③ H1=상반기 · H2=하반기 범례는 화면 하단에 한 줄로 적습니다. */
  function fmtMat(m) {
    var t = String(m == null ? '' : m).trim();
    if (!t) return '미기재';
    var out = t.replace(/(^|[^0-9])(\d{2})(\s*[.년])/g, function (all, pre, yy, tail) {
      var n = parseInt(yy, 10);
      return pre + (n >= 20 ? '20' : '19') + yy + tail;
    });
    out = out.replace(/(^|[^0-9])([12]H)(?!\s*년)/g, function (all, pre, h) {
      if (/(\d{4})[.\s]?\d?$/.test(pre)) return all;
      var ys = out.match(/(\d{4})/g) || [];
      var y = ys.length ? Number(ys[ys.length - 1]) + 1 : null;
      return pre + (y ? y + '.' + h + '(E)' : h);
    });
    return out;
  }
  var MAT_LEGEND = '만기 표기 범례 — H1 = 상반기 · H2 = 하반기 · (E) = 추정(원문에 연도 표기가 없어 앞 연도 기준으로 풀어 쓴 값) · 경과 = 만기 지난 건';

  function matYear(p) {
    var t = String(p.mat || '') + ' ' + String(p.matType || '');
    if (!t.trim()) return '미기재';
    var ys = pipelineYears();
    for (var i = 0; i < ys.length; i++) {
      var y = ys[i], yy = y.slice(2);
      if (new RegExp('(^|[^0-9])(' + y + '|' + yy + ')(\\s*[.년]|$|[^0-9])').test(t)) return y;
    }
    if (/경과|도래/.test(t)) return '경과';
    return '미기재';
  }
  function tapBarHTML(pop, st) {
    var n = pop.filter(function (p) { return pinned('asset', p.id); }).length;
    return '<div class="frow"><span class="fl">탭핑</span><div class="chips">' +
      '<button type="button" class="chip' + (st.tap === 'ALL' ? ' on' : '') + '" data-tap="ALL">전체 <b>' + nf.format(pop.length) + '</b></button>' +
      '<button type="button" class="chip' + (st.tap === 'normal' ? ' on' : '') + '" data-tap="normal">정상 진행 <b>' + nf.format(pop.length - n) + '</b></button>' +
      '<button type="button" class="chip' + (st.tap === 'pin' ? ' on' : '') + '" data-tap="pin">탭핑 보류 <b>' + nf.format(n) + '</b></button>' +
      '</div></div><p class="hint" style="margin:-2px 0 8px">탭핑은 <b>지금은 내놓지 않음(보류)</b> 표시입니다. 우선순위를 올리지 않고 목록 순서도 그대로 두며, 다시 누르면 진행으로 돌아옵니다.</p>';
  }
  function yearBarHTML(pop, st) {
    var ys = pipelineYears(), cnt = {};
    pop.forEach(function (p) { var y = matYear(p); cnt[y] = (cnt[y] || 0) + 1; });
    var keys = ys.concat(['경과', '미기재']);
    return '<div class="frow"><span class="fl">만기 연도</span><div class="chips">' +
      '<button type="button" class="chip' + (st.year === 'ALL' ? ' on' : '') + '" data-year="ALL">전체 <b>' + nf.format(pop.length) + '</b></button>' +
      keys.map(function (y) {
        return '<button type="button" class="chip' + (st.year === y ? ' on' : '') + '" data-year="' + y + '">' + (y === '경과' || y === '미기재' ? y : y + '년') + ' <b>' + nf.format(cnt[y] || 0) + '</b></button>';
      }).join('') + '</div></div>' +
      '<p class="hint" style="margin:-2px 0 8px">만기 연도는 물건 DB의 만기 표기(mat)에서 읽습니다. 표기가 비어 있거나 연도를 특정할 수 없는 건은 <b>미기재</b>로 두었습니다(추정 없음). 데이터센터는 임대 만기 개념이 약해 이 축에서 제외했습니다.</p>';
  }
  function setYear(y) {
    Object.keys(ST.f).forEach(function (k) { ST.f[k].year = y; });
    route();
  }
  function facet(pop, st, key, val) {
    var c = 0, o = {};
    for (var k in st) o[k] = st[k];
    o[key] = val;
    pop.forEach(function (p) { if (propMatch(p, o)) c++; });
    return c;
  }
  function frowHTML(label, key, opts, st, pop) {
    return '<div class="frow"><span class="fl">' + esc(label) + '</span><div class="chips">' +
      opts.map(function (o) {
        var n = facet(pop, st, key, o.v);
        return '<button type="button" class="chip' + (st[key] === o.v ? ' on' : '') + (n === 0 && st[key] !== o.v ? ' x' : '') +
          '" data-f="' + key + '" data-v="' + esc(o.v) + '">' + esc(o.v === 'ALL' ? '전체' : o.v) +
          '<span class="n">' + nf.format(n) + '</span></button>';
      }).join('') + '</div></div>';
  }
  function fbarHTML(pop, st, hideSec) {
    var h = '<div class="fbar">';
    if (!hideSec) h += frowHTML('용도', 'sec', [{ v: 'ALL' }].concat(SECS.map(function (s) { return { v: s }; })), st, pop);
    h += frowHTML('권역', 'zone', [{ v: 'ALL' }].concat(ZONES.map(function (z) { return { v: z }; })), st, pop);
    h += frowHTML('만기 분기', 'qtr', [{ v: 'ALL' }].concat(QTRS.map(function (q) { return { v: q }; })), st, pop);
    h += frowHTML('면적', 'area', [{ v: 'ALL' }].concat(AREAS.map(function (a) { return { v: a.v }; })), st, pop);
    /* 운영사 — 목록이 길어 select */
    var own = {};
    var otmp = {};
    for (var kk in st) otmp[kk] = st[kk];
    otmp.owner = 'ALL';
    pop.forEach(function (p) { if (propMatch(p, otmp)) own[p.owner] = (own[p.owner] || 0) + 1; });
    var okeys = Object.keys(own).sort(function (a, b) { return own[b] - own[a] || col.compare(a, b); });
    h += '<div class="frow"><span class="fl">운용사</span><div class="chips" style="align-items:center">' +
      '<select id="ownSel"><option value="ALL">전체 (' + pop.filter(function (p) { return propMatch(p, otmp); }).length + ')</option>' +
      okeys.map(function (k) {
        return '<option value="' + esc(k) + '"' + (st.owner === k ? ' selected' : '') + '>' + esc(k) + ' (' + own[k] + ')</option>';
      }).join('') + '</select>' +
      '<input type="search" id="pq" placeholder="물건명·위치·상태 검색" value="' + esc(st.txt) + '">' +
      '<button type="button" class="chip" id="fReset">필터 해제</button></div></div>';
    return h + '</div>';
  }
  function bindFbar(st, redraw) {
    document.querySelectorAll('.chip[data-f]').forEach(function (b) {
      b.addEventListener('click', function () {
        st[b.getAttribute('data-f')] = b.getAttribute('data-v');
        st.limit = 200; redraw();
      });
    });
    var os = $('#ownSel');
    if (os) os.addEventListener('change', function () { st.owner = os.value; st.limit = 200; redraw(); });
    var rs = $('#fReset');
    if (rs) rs.addEventListener('click', function () { st.sec = 'ALL'; st.zone = 'ALL'; st.qtr = 'ALL'; st.area = 'ALL'; st.owner = 'ALL'; st.txt = ''; st.limit = 200; redraw(); });
    searchBind('#pq', st, 'txt', redraw);
  }

  /* ── 물건 행 ── */
  function pinBtn(id, extra) {
    var on = !!pinned('asset', id);
    return '<button type="button" class="pinbtn' + (on ? ' on' : '') + '" data-pin="' + esc(id) + '">' + (on ? '탭핑 해제' : '탭핑 지정') + '</button>';
  }
  /* 물건 행에서 바로 지도로 — 좌표가 있는 건만 */
  function mapBtn(p) {
    if (!(p.lat && p.lng)) return '<span class="mut">좌표 없음</span>';
    return '<button type="button" class="mapbtn" data-mapgo="' + esc(p.id) + '" title="지도에서 보기">지도</button>';
  }
  function advNames(p) {
    if (p.advs && p.advs.length) return p.advs.map(function (a) { return ADVMAP[a] || a; }).join(' · ');
    if (p.stage) return STAGE_LABEL[p.stage] || p.stage;
    return '';
  }
  function propRows(rows) {
    return rows.map(function (p) {
      return '<tr class="row" data-kind="asset" data-id="' + esc(p.id) + '"><td>' + secTag(p.sec) + '</td>' +
        '<td class="nm">' + esc(p.name) + (advNames(p) ? '<span class="sub">자문사 ' + esc(advNames(p)) + '</span>' : (p.gap ? '<span class="sub">자문사 선정 전 — 편입 검토</span>' : '')) + '</td>' +
        '<td class="tx jb">' + esc(p.where || p.region || '-') + '</td>' +
        '<td>' + esc(p.owner) + '</td>' +
        '<td>' + esc(fmtMat(p.mat)) + (p.q !== '미정·기타' && String(p.mat || '').indexOf('Q') < 0 ? ' <span class="kv-mini">' + esc(p.q) + '</span>' : '') + '</td>' +
        '<td class="num">' + (p.area ? num(p.area) : '-') + '</td>' +
        '<td class="num">' + (p.value ? num(p.value) : '-') + (p.basis ? ' <span class="kv-mini">' + esc(p.basis) + '</span>' : '') + '</td>' +
        '<td class="tx st">' + esc(p.status || '-') + '</td>' +
        '<td class="pinc">' + pinBtn(p.id) + '</td><td class="mapc">' + mapBtn(p) + '</td></tr>';
    }).join('');
  }
  function propCards(rows) {
    if (!Array.isArray(rows)) rows = [rows];
    return rows.map(function (p) {
      return '<div class="row" data-kind="asset" data-id="' + esc(p.id) + '"><div class="l1"><span class="t">' + esc(p.name) + '</span>' +
        secTag(p.sec) + '</div>' +
        '<div class="l2">' + esc(p.zone) + ' · ' + esc(p.owner) + ' · 만기 ' + esc(fmtMat(p.mat)) + '</div>' +
        '<div class="l3">' + (p.area ? num(p.area) + '평 · ' : '') + (p.value ? num(p.value) + '억 · ' : '') + esc(p.status || '') +
        ' ' + pinBtn(p.id) + ' ' + mapBtn(p) + '</div></div>';
    }).join('');
  }
  var PROPS_HEAD = ['용도', '물건', '위치', '운용사', '만기', '면적(평)', '금액(억)', '상태', '탭핑', '지도'];
  var PROPS_KEY = ['sec', 'name', 'where', 'owner', 'qi', 'area', 'value', 'status', '', ''];
  function propsHead(st) {
    return PROPS_HEAD.map(function (l, i) {
      if (i === 8) return '<th class="pin">탭핑</th>';
      if (i === 9) return '<th class="map">지도</th>';
      return th(PROPS_KEY[i], l, (i === 5 || i === 6) ? 'num' : '', st);
    }).join('');
  }

  function pinBoxHTML(list, title) {
    if (!list.length) return '';
    return '<div class="pinbox"><h2>' + esc(title || '탭핑 보류') + ' ' + nf.format(list.length) + '건</h2>' +
      '<p class="hint">탭핑은 우선순위가 아니라 <b>지금은 내놓지 않음</b> 표시입니다. 아래 표의 순서는 그대로이고, 이 상자에서만 따로 모아 봅니다. 한 번 더 누르면 진행으로 돌아옵니다.</p><div class="pinlist">' +
      list.map(function (p) {
        return '<div class="pinrow2">' + secTag(p.sec) + '<a class="nm lnk" href="#/asset/' + esc(p.id) + '">' + esc(p.name) + '</a>' +
          '<span class="mt">' + esc(p.owner) + ' · 만기 ' + esc(fmtMat(p.mat)) + (p.area ? ' · ' + num(p.area) + '평' : '') +
          ' · 지정 ' + esc((pinned('asset', p.id) || {}).at || '') + '</span><span class="sp"></span>' + pinBtn(p.id) + '</div>';
      }).join('') + '</div></div>';
  }


  function zoningHTML() {
    return '<details class="block"><summary>용도지역 전수 확인 ' + LOG.length + '건 — 토지이음 2026-12-13 확인</summary>' +
      '<div class="tablewrap"><table><thead><tr><th>구분</th><th>물건</th><th>지번</th><th>용도지역</th><th>법정 용적률</th><th>적용 용적률</th><th class="num">대지면적(평)</th></tr></thead><tbody>' +
      LOG.map(function (x) {
        return '<tr class="row" data-kind="log" data-id="' + esc(x.id) + '"><td>' + tag('log', x.zoneClass) + '</td><td class="nm">' + esc(x.name) + '</td>' +
          '<td class="tx jb">' + esc(x.jibun) + '</td><td>' + esc(x.zone) + '</td><td>' + esc(x.farLegal || '-') + '</td>' +
          '<td>' + esc(x.farApplied || '미확보') + '</td><td class="num">' + (x.pyeong ? num(x.pyeong) : '-') + '</td></tr>';
      }).join('') + '</tbody></table></div></details>';
  }
  function dcScreenHTML() {
    return '<details class="block"><summary>DC 스크리닝 모집단 ' + DC.length + '건 — 2026-11-23 기준</summary>' +
      '<p class="hint">전국 데이터센터·후보지입니다. 변전소 736건은 뺐습니다.</p>' +
      '<div class="tablewrap"><table><thead><tr><th>권역</th><th>유형</th><th>자산명</th><th>단계</th><th class="num">수전(MW)</th><th>거래 상태</th><th>사업주체</th></tr></thead><tbody>' +
      DC.slice(0, 200).map(function (x) {
        return '<tr class="row" data-kind="dc" data-id="' + esc(x.id) + '"><td>' + esc(x.region) + '</td><td>' + tag('dc', x.type) + '</td>' +
          '<td class="nm">' + esc(x.name) + '<span class="sub">' + esc((x.sido + ' ' + x.sgg).trim()) + '</span></td>' +
          '<td class="tx">' + esc(x.stage || '-') + '</td><td class="num">' + (x.mw ? num(x.mw) : '-') + '</td>' +
          '<td>' + esc(x.deal || '-') + '</td><td>' + esc(x.op || '-') + '</td></tr>';
      }).join('') + '</tbody></table></div></details>';
  }
  /* ══ 아티클 팝업 · 섹터 지표 타일 — 원본 사이트 양식 이식 ══════════════════════
     · 목록/모달 : 원본 사이트 home.js artItemHTML()·openArticle()·articleBody()·openModal()·closeModal()
     · 지표 타일 : 원본 사이트 home.js sectorStripHTML()·mktApply()·bindMktRot()
     · 섹터 리포트: 원본 사이트 report.js open() (assets/report.js 로 이식)
     · 본문 고유명사 링크: 원본 사이트 entlink.js link() 원칙(긴 이름 우선·데이터에 있는 이름만)
     ───────────────────────────────────────────────────────────────────────── */

  /* ── 본문 고유명사 → 물건 링크 (데이터에 있는 이름만 · 추정 금지) ── */
  var ENT = null;
  function entIndex() {
    if (ENT) return ENT;
    var seen = {}, out = [];
    PROPS.forEach(function (p) {
      [p.name, String(p.name || '').replace(/\s*\([^)]*\)\s*$/, '')].forEach(function (k) {
        k = String(k || '').trim();
        if (k.length < 3 || seen[k]) return;
        seen[k] = 1; out.push({ k: k, id: p.id });
      });
    });
    out.sort(function (a, b) { return b.k.length - a.k.length; });
    ENT = out; return ENT;
  }
  function entLink(text) {
    var idx = entIndex();
    if (!idx.length || !text) return text;
    var map = {};
    idx.forEach(function (e) { if (map[e.k] === undefined) map[e.k] = e.id; });
    var re = new RegExp('(' + idx.map(function (e) { return e.k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')');
    return String(text).split(re).map(function (t, i) {
      if (i % 2 === 1 && map[t] !== undefined) {
        return '<button type="button" class="rd-ent" data-kind="asset" data-id="' + esc(map[t]) + '" title="물건 정보 열기">' + t + '</button>';
      }
      return t;
    }).join('');
  }

  /* ── 아티클 목록 한 줄 (원본 사이트 artItemHTML) ── */
  function artItemHTML(a, i) {
    return '<div class="art-item" role="button" tabindex="0" data-art="' + i + '" aria-label="아티클 열기">' +
      '<span class="ai-date">' + esc(a.date || '') + (/데일리\s*딜\s*브리핑/.test(String(a.title || '')) ? '<em class="ai-badge">데일리</em>' : '') + '</span>' +
      '<span class="ai-title">' + entLink(esc(a.title || '(제목 없음)')) + '</span>' +
      '<span class="ai-sum">' + entLink(esc(a.summary || '')) + '</span></div>';
  }

  /* ── 아티클 팝업 (원본 사이트 openModal·openArticle) ── */
  var modalEl = null;
  function escKey(e) { if (e.key === 'Escape') closeModal(); }
  function closeModal() {
    if (modalEl && modalEl.parentNode) modalEl.parentNode.removeChild(modalEl);
    modalEl = null;
    document.removeEventListener('keydown', escKey);
  }
  function openModal(title, bodyHTML, opts) {
    closeModal();
    opts = opts || {};
    modalEl = document.createElement('div');
    modalEl.className = 'home-modal' + (opts.wide ? ' wide' : '');
    modalEl.innerHTML = '<div class="hm-card" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="hm-head"><strong>' + esc(title) + '</strong><button type="button" class="hm-close" aria-label="닫기">×</button></div>' +
      '<div class="hm-body">' + bodyHTML + '</div></div>';
    document.body.appendChild(modalEl);
    modalEl.addEventListener('click', function (e) {
      if (e.target === modalEl || e.target.closest('.hm-close')) closeModal();
    });
    document.addEventListener('keydown', escKey);
    return modalEl;
  }
  function articleBodyHTML(a) {
    var body = String(a.body || '');
    if (body.trim()) {
      return /^\s*</.test(body) ? body : body.split(/\n{2,}/).map(function (x) {
        return '<p>' + entLink(esc(x)).replace(/\n/g, '<br>') + '</p>';
      }).join('');
    }
    return '';   /* 본문이 데이터에 없으면 요약(read-sum)만 보여 줍니다 — 같은 문장을 두 번 쓰지 않음 */
  }
  function openArticle(i) {
    var a = ART[i];
    if (!a) return;
    var tags = String(a.tags || '').split(',').map(function (t) { return t.trim(); }).filter(Boolean);
    var body = '<div class="read-meta">' + esc(a.date || '') + (a.source ? ' · ' + esc(a.source) : '') + '</div>' +
      '<h2 class="read-title">' + esc(a.title || '') + '</h2>' +
      (a.summary ? '<p class="read-sum">' + entLink(esc(a.summary)) + '</p>' : '') +
      (articleBodyHTML(a) ? '<div class="read-body">' + articleBodyHTML(a) + '</div>' : '<p class="rp-hint">본문 원문은 아직 이 화면에 연결되지 않았습니다. 아래 출처·태그로 확인하십시오.</p>') +
      (tags.length ? '<div class="rd-tags">' + tags.map(function (t) { return '<span class="rd-tag">#' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
      (a.url ? '<p class="rp-hint"><a class="lnk" href="' + esc(a.url) + '" target="_blank" rel="noopener">원문 보기 →</a></p>' : '') +
      '<p class="rp-hint">요약문에서 <b>밑줄</b>이 그어진 물건명을 누르면 그 물건 정보가 열립니다.</p>';
    openModal('📰 ' + (a.title || '아티클'), body, { wide: true });
  }

  /* ── 섹터 지표 타일 (원본 사이트 sectorStripHTML·mktApply) ── */
  var MKTR = { data: [], timer: null };
  function mktData() {
    var R = window.JKCM_MARKET_REPORT_2026Q3 || {};
    if ((R.sectors_home_metrics || []).length) return R.sectors_home_metrics;
    return [];
  }
  function mktMetrics(key) {
    for (var i = 0; i < MKTR.data.length; i++) if (MKTR.data[i].key === key) return MKTR.data[i].metrics || [];
    return [];
  }
  function mktApply(tile, i, anim) {
    var list = mktMetrics(tile.getAttribute('data-sector'));
    if (!list.length) return;
    var n = list.length;
    i = ((i % n) + n) % n;
    tile.setAttribute('data-i', String(i));
    var m = list[i];
    function put(role, html) { var el = tile.querySelector('[data-role="' + role + '"]'); if (el) el.innerHTML = html; }
    put('label', esc(m.label));
    put('val', esc(m.value) + (m.unit ? '<small> ' + esc(m.unit) + '</small>' : ''));
    put('delta', esc(m.delta || ''));
    put('src', esc([m.src, m.as_of].filter(Boolean).join(' · ')));
    var dots = tile.querySelectorAll('.mkt-dot');
    for (var k = 0; k < dots.length; k++) dots[k].classList.toggle('on', k === i);
    if (anim) { var b = tile.querySelector('.mkt-body'); if (b) { b.classList.remove('swap'); void b.offsetWidth; b.classList.add('swap'); } }
  }
  function mktStripHTML() {
    var R = window.JKCM_MARKET_REPORT_2026Q3 || {};
    MKTR.data = mktData();
    if (!MKTR.data.length) return tickerHead() + '<section class="ticker" id="ticker">' + marketTicker() + '</section>';
    var badge = {};
    (R.sectors_home || []).forEach(function (x) { badge[x.key] = x.badge || ''; });
    var total = MKTR.data.reduce(function (n, x) { return n + (x.metrics || []).length; }, 0);
    var upd = (R.meta && R.meta.sectors_updated) || '';
    var h = '<div class="tkh"><b>섹터별 3Q 지표</b><span>' + MKTR.data.length + '개 섹터 · 지표 ' + total + ' · 카드가 5초마다 다음 지표로 넘어갑니다 · 카드를 누르면 섹터 리포트</span>' +
      '<a href="#/market" class="lnk">시장분석·사례 →</a></div>';
    h += '<div class="mkt-grid" id="mktGrid">';
    MKTR.data.forEach(function (x) {
      var list = x.metrics || [];
      var m = list[0] || { label: '', value: '-', unit: '', delta: '', src: '', as_of: '' };
      var dots = list.length > 1 ? '<span class="mkt-dots">' + list.map(function (_, j) {
        return '<span class="mkt-dot' + (j === 0 ? ' on' : '') + '" data-j="' + j + '"></span>';
      }).join('') + '</span>' : '';
      h += '<button type="button" class="mkt-tile" data-sector="' + esc(x.key) + '" data-i="0" title="' + esc(x.name) + ' 3Q 지표 — 누르면 섹터 리포트">' +
        '<span class="mkt-top"><span class="mkt-i">' + esc(x.icon || '') + '</span><span class="mkt-n">' + esc(x.name) + '</span>' +
        (badge[x.key] ? '<span class="mkt-new">' + esc(badge[x.key]) + '</span>' : '') + '</span>' +
        '<span class="mkt-mlabel" data-role="label">' + esc(m.label) + '</span>' +
        '<span class="mkt-body"><b data-role="val">' + esc(m.value) + (m.unit ? '<small> ' + esc(m.unit) + '</small>' : '') + '</b>' +
        '<span class="mkt-d" data-role="delta">' + esc(m.delta || '') + '</span></span>' +
        '<span class="mkt-src" data-role="src">' + esc([m.src, m.as_of].filter(Boolean).join(' · ')) + '</span>' + dots + '</button>';
    });
    h += '</div><p class="srcnote" style="margin-top:8px">' + (upd ? esc(upd) + ' 갱신 · ' : '') +
      '시장 집계값만 실었습니다. 개별 딜의 매도인·매수인·Cap·임대료·NOC·렌트프리는 공개 화면에 넣지 않았습니다.</p>';
    return h;
  }
  function bindMktStrip() {
    var grid = $('#mktGrid');
    if (!grid) return;
    if (MKTR.timer) { clearInterval(MKTR.timer); MKTR.timer = null; }
    if (!grid._bound) {
      grid._bound = 1;
      grid.addEventListener('click', function (e) {
        var tile = e.target.closest('.mkt-tile');
        if (!tile) return;
        var dot = e.target.closest('.mkt-dot');
        if (dot) { e.preventDefault(); mktApply(tile, Number(dot.getAttribute('data-j')), true); return; }
        if (window.JKCM_REPORT) window.JKCM_REPORT.open(tile.getAttribute('data-sector'));
      });
      var sx = 0, cur = null;
      grid.addEventListener('pointerdown', function (e) { var t = e.target.closest('.mkt-tile'); if (t) { cur = t; sx = e.clientX; } });
      grid.addEventListener('pointerup', function (e) {
        if (!cur) return;
        var dx = e.clientX - sx;
        if (Math.abs(dx) > 28) mktApply(cur, Number(cur.getAttribute('data-i') || 0) + (dx < 0 ? 1 : -1), true);
        cur = null;
      });
    }
    var tiles = Array.prototype.slice.call(grid.querySelectorAll('.mkt-tile'));
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    MKTR.timer = setInterval(function () {
      tiles.forEach(function (t) { mktApply(t, Number(t.getAttribute('data-i') || 0) + 1, true); });
    }, 5000);
  }

  /* ── 물건 탭 ── */
  function assetsView(sub) {
    var st = fState('props');
    if (sub) st.sec = sub;
    var pop = PROPS;
    var list = pop.filter(function (p) { return propMatch(p, st); });
    list = sortBy(list, st.key, st.dir, st.key === 'area' || st.key === 'value' || st.key === 'qi');
    var pins = pop.filter(function (p) { return pinned('asset', p.id); });
    var bySec = {};
    pop.forEach(function (p) { bySec[p.sec] = (bySec[p.sec] || 0) + 1; });

    var h = '<div class="phead"><div><h1>물건</h1>' +
      '<p class="lead">2027년 만기·매각 예상 물건입니다. 용도·권역·만기 분기·면적·운용사로 좁히고, 탭핑할 건을 그 자리에서 지정합니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(META.propsAsOf || META.asof || '2026-12-13') + '<br>만기 리스트 · 자문사 딜 · 자산 DB</div></div>';

    h += subTabs([['#/assets', '전체', pop.length]].concat(SECS.map(function (x) { return ['#/assets/' + x, x, bySec[x] || 0]; })), st.sec === 'ALL' ? '전체' : st.sec);
    h += '<div class="sumline"><div><b>' + nf.format(pop.length) + '</b>전체</div>' +
      SECS.map(function (s) { return '<div><b>' + nf.format(bySec[s] || 0) + '</b>' + esc(s) + '</div>'; }).join('') +
      '<div class="ex"><b>' + nf.format(pins.length) + '</b>탭핑 대상</div></div>';

    if (st.sec !== '데이터센터') h += yearBarHTML(pop, st);
    h += tapBarHTML(pop, st);
    h += fbarHTML(pop, st, false);
    h += '<div class="fcount"><b>' + nf.format(list.length) + '</b><span class="note">건 표시 ' +
      (st.sec !== 'ALL' || st.zone !== 'ALL' || st.qtr !== 'ALL' || st.area !== 'ALL' || st.owner !== 'ALL' || st.txt ? '· 필터 적용' : '· 필터 없음') +
      ' · 면적 미기재 ' + nf.format(list.filter(function (p) { return p.area == null; }).length) + '건</span></div>';

    h += pinBoxHTML(pins, '우선 탭핑 대상');
    h += table(list, propsHead(st), propRows, propCards, st, '조건에 맞는 물건이 없습니다. 필터를 풀어 보십시오.');
    h += '<p class="hint">' + esc(MAT_LEGEND) + '</p>';

    if (st.sec === '물류') h += zoningHTML();
    if (st.sec === '데이터센터') h += dcScreenHTML();
    h += '<p class="footnote">모집단은 2027 만기·매각 예상 75건, 자문사 딜 76건 중 만기 목록에 없는 물건, 자산 DB 22건을 합쳐 이름·자산 ID 로 중복을 뺀 ' + nf.format(pop.length) + '건입니다. ' +
      '면적은 연면적·대지·매각면적 원문 표기에서 평 단위 하나를 뽑았고, 원문이 실·홀 단위뿐인 건은 미기재입니다. 금액은 매입가·거론가·감정가이며 현재 가치가 아닙니다. ' +
      '만기 분기는 2027 1~4분기만 나누고, 연도만 있는 표기·상하반기·경과·미정은 ‘미정·기타’로 묶었습니다(표의 만기 칸에 원문 표기).</p>';
    view.innerHTML = h;
    bindFbar(st, function () { assetsView(st.sec === 'ALL' ? '' : st.sec); });
    bindTable(st, function () { assetsView(st.sec === 'ALL' ? '' : st.sec); });
  }

  /* ── 용도별 탭 (물류·호텔·데이터센터) ── */
  function sectorPage(sec, tab, lead, asof) {
    var st = fState(tab, sec);
    st.sec = sec;
    var pop = PROPS.filter(function (p) { return p.sec === sec; });
    var list = pop.filter(function (p) { return propMatch(p, st); });
    list = sortBy(list, st.key, st.dir, st.key === 'area' || st.key === 'value' || st.key === 'qi');
    var pins = pop.filter(function (p) { return pinned('asset', p.id); });

    var h = '<div class="phead"><div><h1>' + esc(sec) + '</h1><p class="lead">' + esc(lead) + '</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(asof) + '<br>' + esc(sec) + '</div></div>';
    h += '<div class="sumline"><div><b>' + nf.format(pop.length) + '</b>만기·매각 대상</div>' +
      '<div><b>' + nf.format(pop.filter(function (p) { return p.area != null; }).length) + '</b>면적 확인</div>' +
      '<div><b>' + nf.format(Object.keys(pop.reduce(function (o, p) { o[p.owner] = 1; return o; }, {})).length) + '</b>운용사</div>' +
      '<div class="ex"><b>' + nf.format(pins.length) + '</b>탭핑 대상</div></div>';
    if (sec !== '데이터센터') h += yearBarHTML(pop, st);
    h += tapBarHTML(pop, st);
    h += fbarHTML(pop, st, true);
    h += '<div class="fcount"><b>' + nf.format(list.length) + '</b><span class="note">건 표시' +
      (st.zone !== 'ALL' || st.qtr !== 'ALL' || st.area !== 'ALL' || st.owner !== 'ALL' || st.txt ? ' · 필터 적용' : ' · 필터 없음') + '</span></div>';
    h += pinBoxHTML(pins, '우선 탭핑 대상');
    h += table(list, propsHead(st), propRows, propCards, st, '조건에 맞는 물건이 없습니다.');
    h += '<p class="hint">' + esc(MAT_LEGEND) + '</p>';
    return { html: h, st: st, pop: pop };
  }

  function logisticsView() {
    var r = sectorPage('물류', 'log', '만기·매각 대상 물류센터입니다. 권역·만기 분기·면적·운용사로 좁히고 탭핑할 건을 지정합니다. 아래에 용도지역 전수 확인 목록을 함께 둡니다.', META.asof || '2026-12-13');
    var h = r.html;
    var stL = ST.fl || (ST.fl = { q: '', key: 'pyeong', dir: -1, limit: 200 });
    var lo = LOG.filter(function (x) { return pass(stL.q, [x.name, x.jibun, x.zone, x.district, x.farLegal, x.farApplied, x.jimok]); });
    lo = sortBy(lo, stL.key, stL.dir, stL.key === 'pyeong');
    h += '<details class="block"' + (LOG.length && !r.pop.length ? ' open' : '') + '><summary>용도지역 전수 확인 ' + LOG.length + '건 — 토지이음 2026-12-13 확인</summary>' +
      '<p class="hint">법정 용적률·적용 용적률·지목·필지면적을 토지이음에서 확인한 값입니다. 확인되지 않은 칸은 ‘미확보’입니다.</p>' +
      '<div class="tools"><input type="search" id="lq" placeholder="물건명·지번·용도지역 검색" value="' + esc(stL.q) + '"><span class="sp"></span><span class="cnt">' + nf.format(lo.length) + '건</span></div>' +
      table(lo, thp('구분') + thp('물건') + thp('지번') + thp('용도지역') + thp('법정 용적률') + thp('적용 용적률') + thp('대지면적(평)', 'num'),
        function (rows) {
          return rows.map(function (x) {
            return '<tr class="row" data-kind="log" data-id="' + esc(x.id) + '"><td>' + tag('log', x.zoneClass) + '</td><td class="nm">' + esc(x.name) + '</td>' +
              '<td class="tx jb">' + esc(x.jibun) + '</td><td>' + esc(x.zone) + (x.district ? '<span class="zsub">' + esc(x.district) + '</span>' : '') + '</td>' +
              '<td>' + esc(x.farLegal || '-') + '</td><td>' + esc(x.farApplied || '미확보') + '</td><td class="num">' + (x.pyeong ? num(x.pyeong) : '-') + '</td></tr>';
          }).join('');
        },
        function (x) {
          return '<div class="row" data-kind="log" data-id="' + esc(x.id) + '"><div class="l1"><span class="t">' + esc(x.name) + '</span>' + tag('log', x.zoneClass) + '</div>' +
            '<div class="l2">' + esc(x.zone) + ' · ' + esc(x.region) + '</div><div class="l3">법정 ' + esc(x.farLegal || '-') + ' · 적용 ' + esc(x.farApplied || '미확보') + '</div></div>';
        }, stL) + '</details>';
    view.innerHTML = h;
    bindFbar(r.st, logisticsView);
    bindTable(r.st, logisticsView);
    searchBind('#lq', stL, 'q', logisticsView);
  }

  function hotelView() {
    var r = sectorPage('호텔', 'hotel', '만기·매각 대상 호텔입니다. 자문사가 붙은 건은 진행 단계를 함께 표시합니다.', META.asof || '2026-12-13');
    view.innerHTML = r.html + '<p class="footnote">객실·성급만 확인된 건은 면적이 미기재입니다. 금액은 매입가·거론가이며 현재 가치가 아닙니다.</p>';
    bindFbar(r.st, hotelView);
    bindTable(r.st, hotelView);
  }

  /* ── 데이터센터 단계 구분 ──
     임대 만기 축은 DC에 쓰지 않습니다(임대 만기 개념이 약함). 대신 단계로 나눕니다.
     ① 매각·매입 진행 ② 운영(준공·기존DC) ③ 개발·인허가. 어느 쪽인지 데이터로 판정되지 않으면 '개발·인허가'가 아니라 '미분류'로 둡니다. */
  function dcGroup(x) {
    var d = String(x.deal || ''), st = String(x.stage || ''), ty = String(x.type || '');
    if (/거래진행|거래 완료|거래완료|매물|매각|매수|매도/.test(d) || /매각|매도|매수/.test(st)) return 'deal';
    if (/준공|운영/.test(st) || ty === '기존DC') return 'run';
    if (/착공 전|공사 중|인허가/.test(st) || ty === '인허가') return 'dev';
    return 'etc';
  }
  function dcGroupLabel(g) {
    return { deal: '① 매각·매입 진행', run: '② 운영 중', dev: '③ 개발·인허가', etc: '미분류' }[g] || g;
  }
  function dcView() {
    var r = sectorPage('데이터센터', 'dc', '만기·매각 대상 데이터센터입니다. 아래에 DC 스크리닝 모집단(전국 DC·후보지)을 함께 둡니다.', META.propsAsOf || '2026-12-13');
    var stD = ST.fd || (ST.fd = { region: 'ALL', type: 'ALL', stage: 'ALL', q: '', key: 'region', dir: 1, limit: 200 });
    var REGIONS = ['서울', '수도권', '충청', '호남', '영남', '강원·제주'];
    var DCTYPES = ['인허가', '기존DC', '거래', '국공유지·공공후보지', '민간공매·유휴부지'];
    var cnt = {};
    REGIONS.forEach(function (rg) { cnt[rg] = DC.filter(function (x) { return x.region === rg; }).length; });
    if (stD.stage === undefined) stD.stage = 'ALL';
    var list = DC.filter(function (x) {
      if (stD.stage !== 'ALL' && dcGroup(x) !== stD.stage) return false;
      if (stD.region !== 'ALL' && x.region !== stD.region) return false;
      if (stD.type !== 'ALL' && x.type !== stD.type) return false;
      return pass(stD.q, [x.name, x.sgg, x.sido, x.stage, x.op, x.deal]);
    });
    list = sortBy(list, stD.key, stD.dir, stD.key === 'mw' || stD.key === 'gfa');

    var h = r.html;
    var gCnt = { deal: 0, run: 0, dev: 0, etc: 0 };
    DC.forEach(function (x) { gCnt[dcGroup(x)] = (gCnt[dcGroup(x)] || 0) + 1; });
    h += '<details class="block" open><summary>데이터센터 전수 ' + nf.format(DC.length) + '건 — 단계별 (2026-11-23 기준)</summary>' +
      '<p class="hint">매각 중인 건만이 아니라 전국 데이터센터·후보지 전수입니다. 전력 인프라점(변전소) 736건은 빼고, 실제 DC·후보지 ' + nf.format(DC.length) + '건을 실었습니다.</p>' +
      '<div class="tools"><div class="chips">' +
      ['deal', 'run', 'dev', 'etc'].filter(function (g) { return gCnt[g] > 0 || g === 'deal'; }).map(function (g) {
        return '<button type="button" class="chip' + (stD.stage === g ? ' on' : '') + '" data-dcstg="' + g + '">' + dcGroupLabel(g) + '<span class="n">' + nf.format(gCnt[g] || 0) + '</span></button>';
      }).join('') +
      '<button type="button" class="chip' + (stD.stage === 'ALL' ? ' on' : '') + '" data-dcstg="ALL">전체<span class="n">' + nf.format(DC.length) + '</span></button>' +
      '</div></div>' +
      '<div class="tools"><div class="chips">' +
      [{ v: 'ALL', label: '전체', n: DC.length }].concat(REGIONS.map(function (rg) { return { v: rg, label: rg, n: cnt[rg] }; })).map(function (c) {
        return '<button type="button" class="chip' + (stD.region === c.v ? ' on' : '') + '" data-dcreg="' + esc(c.v) + '">' + esc(c.label) + '<span class="n">' + nf.format(c.n) + '</span></button>';
      }).join('') + '</div>' +
      '<select id="dcType"><option value="ALL">유형 전체</option>' + DCTYPES.map(function (t) {
        return '<option value="' + esc(t) + '"' + (stD.type === t ? ' selected' : '') + '>' + esc(t) + '</option>';
      }).join('') + '</select>' +
      '<input type="search" id="dq" placeholder="자산명·시군구·사업주체 검색" value="' + esc(stD.q) + '">' +
      '<span class="sp"></span><span class="cnt">' + nf.format(list.length) + '건</span></div>' +
      table(list, thp('권역') + thp('유형') + thp('자산명') + thp('단계') + thp('수전(MW)', 'num') + thp('연면적(㎡)', 'num') + thp('허가일') + thp('거래 상태') + thp('사업주체'),
        function (rows) {
          return rows.map(function (x) {
            return '<tr class="row" data-kind="dc" data-id="' + esc(x.id) + '"><td>' + esc(x.region) + '</td>' +
              '<td>' + tag(x.type === '인허가' ? 'off' : x.type === '기존DC' ? 'log' : 'dc', x.type) + '</td>' +
              '<td class="nm">' + esc(x.name) + '<span class="sub">' + esc((x.sido + ' ' + x.sgg).trim()) + '</span></td>' +
              '<td class="tx">' + esc(x.stage || '-') + '</td><td class="num">' + (x.mw ? num(x.mw) : '-') + '</td>' +
              '<td class="num">' + (x.gfa ? num(x.gfa) : '-') + '</td><td>' + esc(x.permit || '-') + '</td>' +
              '<td>' + esc(x.deal || '-') + '</td><td>' + esc(x.op || '-') + '</td></tr>';
          }).join('');
        },
        function (x) {
          return '<div class="row" data-kind="dc" data-id="' + esc(x.id) + '"><div class="l1"><span class="t">' + esc(x.name) + '</span>' + tag('dc', x.type) + '</div>' +
            '<div class="l2">' + esc(x.region) + ' · ' + esc((x.sido + ' ' + x.sgg).trim()) + '</div>' +
            '<div class="l3">' + esc(x.stage || '-') + (x.mw ? ' · ' + num(x.mw) + 'MW' : '') + (x.deal ? ' · ' + esc(x.deal) : '') + '</div></div>';
        }, stD) + '</details>';
    view.innerHTML = h + '<p class="footnote">만기·매각 대상은 만기 리스트·자문사 딜에서, 스크리닝 모집단은 DC 스크리닝(2026-11-23)에서 가져왔습니다. 두 목록은 기준 시점이 다릅니다.</p>';
    bindFbar(r.st, dcView);
    bindTable(r.st, dcView);
    document.querySelectorAll('[data-dcstg]').forEach(function (b) {
      b.addEventListener('click', function () { stD.stage = b.getAttribute('data-dcstg'); stD.limit = 200; dcView(); });
    });
    document.querySelectorAll('[data-dcreg]').forEach(function (b) {
      b.addEventListener('click', function () { stD.region = b.getAttribute('data-dcreg'); stD.limit = 200; dcView(); });
    });
    var ts = $('#dcType'); if (ts) ts.addEventListener('change', function () { stD.type = ts.value; stD.limit = 200; dcView(); });
    searchBind('#dq', stD, 'q', dcView);
  }


  function custHead(cur) {
    return subTabs([['#/customers/amc', 'AMC·담당자', amcCount()], ['#/customers/si', 'SI 고객', SI.length]], cur);
  }
  function customersView(tab) {
    if (tab === 'si') { document.title = 'SI 고객 · JK 캐피탈마켓'; siView(custHead('SI 고객')); }
    else { document.title = 'AMC·담당자 · JK 캐피탈마켓'; ownersView(custHead('AMC·담당자')); }
  }
  /* 담당자 구분 — 부서명으로 투자 PART / AM PART 를 나누고, 부서가 비어 있으면 미기재로 둠니다(추정하지 않음). */
  function partOf(c) {
    var d = String(c.dept || '');
    if (/자산관리|AM\s*(팀|파트|부문|본부)|KAM|운용관리|리츠사업|자산운용실|운용\d*팀|운용부문/.test(d)) return 'AM PART';
    if (/투자|개발|CM|리얼에셋|대체투자|전략자산/.test(d)) return '투자 PART';
    if (c.typ === 'REITs') return 'AM PART';
    return '부서 미기재';
  }
  function maskMail(e) {
    var s = String(e || '').trim();
    var at = s.indexOf('@');
    if (at < 1) return s;
    return s.slice(0, Math.min(2, at)) + '•••' + s.slice(at);
  }
  function ctTablePart(list, ownerName) {
    if (!list || !list.length) return '<p class="kv-note">담당자 미확보 — 확인되는 대로 아래 양식으로 등록할 수 있습니다.</p>';
    return ['투자 PART', 'AM PART', '부서 미기재'].map(function (part) {
      var rows = list.filter(function (c) { return partOf(c) === part; });
      if (!rows.length) return '';
      return '<h3>' + part + ' ' + rows.length + '명</h3><div class="tablewrap"><table class="fin"><thead><tr><th>이름</th><th>직급·직책</th><th>부서</th><th>이메일</th></tr></thead><tbody>' +
        rows.map(function (x) {
          var saved = (ST.contacts[ownerName + ':' + x.n] || {}).email || '';
          var em = x.email || saved;
          return '<tr><td>' + esc(x.n) + '</td><td>' + esc(x.t || '-') + '</td><td>' + esc(x.dept || '-') + '</td><td>' +
            (em ? '<a class="lnk" href="mailto:' + esc(em) + '">' + esc(em) + '</a>'
              : (isTeam() ? '<span class="mut">미확보</span>'
                : '<button class="btn sm" type="button" data-ctmail="' + esc(ownerName) + '" data-ctwho="' + esc(x.n) + '">메일 등록</button>')) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }).join('');
  }
  function contactFormHTML(scope, key) {
    if (isTeam()) return '';
    return '<h3>컨택포인트 등록</h3><div class="logform cform">' +
      '<input id="cf-n" type="text" placeholder="이름"><input id="cf-t" type="text" placeholder="직급·부서">' +
      '<input id="cf-e" type="email" placeholder="이메일 (확인된 것만)"><input id="cf-p" type="text" placeholder="전화·대표번호">' +
      '<button class="btn" type="button" data-cf="' + esc(scope) + '" data-cfk="' + esc(key) + '">등록</button></div>' +
      '<div id="cfList">' + contactListHTML(scope, key) + '</div>' +
      '<p class="kv-note">등록 내용은 이 브라우저에만 저장됩니다.</p>';
  }
  function contactListHTML(scope, key) {
    var arr = ST.contacts[scope + ':' + key + ':list'] || [];
    if (!arr.length) return '';
    return '<div class="loglist">' + arr.map(function (c) {
      return '<div class="logrow"><span class="lm"><b>' + esc(c.n) + '</b> ' + esc(c.t || '') +
        (c.e ? ' · <a class="lnk" href="mailto:' + esc(c.e) + '">' + esc(c.e) + '</a>' : '') +
        (c.p ? ' · ' + esc(c.p) : '') + '</span></div>';
    }).join('') + '</div>';
  }
  /* ── 고객①: AMC·담당자 (운용사 → 컨택트 → 탭핑 물건) ── */
  function normOwn(s) {
    return String(s || '').split(/[(\（]/)[0].replace(/㈜/g, '').replace(/\s*개발$/, '').trim();
  }
  var OWNCT = (function () {
    var m = {};
    OW.forEach(function (o) { m[normOwn(o.n)] = o; });
    /* 기존 명부에 없던 운용사 담당자 — 공용폴더 마케팅리스트에서 이름·직급·부서만 보강 */
    var EX = (window.JKCM_OWNER_CTS || {}).owners || {};
    Object.keys(EX).forEach(function (k) {
      var key = normOwn(k);
      if (m[key]) return;
      m[key] = { n: k, cts: EX[k].cts || [], ctsrc: EX[k].src || '', ctasof: EX[k].asof || '' };
    });
    return m;
  })();
  function ctOf(name) {
    if (OWNCT[name]) return OWNCT[name];
    for (var k in OWNCT) { if (k.indexOf(name) === 0 || name.indexOf(k) === 0) return OWNCT[k]; }
    return null;
  }
  function typeOf(name, ct) {
    if (ct && ct.type) return ct.type;
    if (/자산신탁|토지신탁/.test(name)) return '신탁사';
    if (/리츠/.test(name)) return '리츠';
    if (/자산운용|투자운용/.test(name)) return '자산운용사(AM)';
    if (/CC|클럽|골프/.test(name)) return '골프장';
    if (name === '미확인') return '미확인';
    return '기타';
  }
  function amcRows() {
    var m = {};
    PROPS.forEach(function (p) {
      var k = p.owner || '미확인';
      var o = m[k] || (m[k] = { n: k, cnt: 0, items: [], q: {}, pin: 0, contact: 0, advs: {} });
      o.cnt++; o.items.push(p); o.q[p.q] = (o.q[p.q] || 0) + 1;
      if (p.contact) o.contact++;
      if (pinned('asset', p.id)) o.pin++;
      (p.advs || []).forEach(function (a) { o.advs[a] = 1; });
    });
    return Object.keys(m).map(function (k) {
      var o = m[k], ct = ctOf(k);
      o.ct = ct; o.type = typeOf(k, ct); o.cts = (ct && ct.cts) || [];
      o.ctn = o.cts.length;
      return o;
    }).sort(function (a, b) {
      if ((a.n === '미확인') !== (b.n === '미확인')) return a.n === '미확인' ? 1 : -1;
      return (b.pin - a.pin) || (b.cnt - a.cnt) || col.compare(a.n, b.n);
    });
  }
  function ownLabel(n) { return n === '미확인' ? '운용사 미확인' : n; }
  function amcCount() { return amcRows().filter(function (o) { return o.cnt > 0; }).length; }

  var SO = { q: '', key: 'pin', dir: -1, limit: 200 };
  function ownersView(head) {
    var st = SO;
    var rows = amcRows();
    var list = rows.filter(function (o) { return pass(st.q, [o.n, o.type]); });
    list = sortBy(list, st.key, st.dir, true);
    var pins = PROPS.filter(function (p) { return pinned('asset', p.id); });
    var pinOwners = {};
    pins.forEach(function (p) { pinOwners[p.owner] = 1; });
    var withCt = pins.filter(function (p) { var c = ctOf(p.owner); return c && c.cts && c.cts.length; }).length;
    var ctTotal = rows.reduce(function (a, o) { return a + o.ctn; }, 0);

    var h = '<div class="phead"><div><h1>AMC·담당자</h1>' +
      '<p class="lead">운용사가 곧 고객입니다. 운용사 → 그 운용사의 담당자 → 이번에 고른 탭핑 물건이 그 운용사에서 나오는지 순서로 봅니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(META.asof || '2026-12-13') + '<br>만기 리스트 · CM 공용폴더 담당자</div></div>';

    if (head) h = head + h;
    h += '<div class="sumline"><div><b>' + nf.format(rows.length) + '</b>운용사</div>' +
      '<div><b>' + nf.format(ctTotal) + '</b>담당자</div>' +
      '<div><b>' + nf.format(rows.reduce(function (a, o) { return a + o.cnt; }, 0)) + '</b>보유·만기 물건</div>' +
      '<div class="ex"><b>' + nf.format(pins.length) + '</b>탭핑 대상</div>' +
      '<div><b>' + nf.format(withCt) + '</b>탭핑 건 중 담당자 확인</div></div>';

    /* ① 이번 탭핑 대상 — 운용사별 접점 */
    h += '<div class="pinbox"><h2>이번 탭핑 대상 — 운용사별 접점 ' + nf.format(pins.length) + '건</h2>' +
      '<p class="hint">고른 물건이 어느 운용사에서 나오는지, 그 운용사에 담당자가 있는지 바로 봅니다.</p>';
    if (!pins.length) {
      h += '<p class="kv-note muted">아직 탭핑 대상이 없습니다. 물건 탭에서 지정하면 여기에 운용사와 함께 붙습니다.</p>';
    } else {
      h += '<div class="pinlist">' + pins.slice().sort(function (a, b) { return col.compare(a.owner, b.owner); }).map(function (p) {
        var ct = ctOf(p.owner);
        var cts = (ct && ct.cts) || [];
        return '<div class="pinrow2">' + secTag(p.sec) + '<a class="nm lnk" href="#/asset/' + esc(p.id) + '">' + esc(p.name) + '</a>' +
          '<span class="mt">' + esc(p.owner) + ' · 만기 ' + esc(p.mat || '미기재') + '</span><span class="sp"></span>' +
          (cts.length
            ? '<span class="badge b-run">담당자 ' + cts.length + '명</span> <span class="mt">' + esc(cts.slice(0, 2).map(function (c) { return c.n + (c.t ? ' ' + c.t : ''); }).join(', ')) + (cts.length > 2 ? ' 외' : '') + '</span>'
            : '<span class="badge b-priv">담당자 미확보</span>') + pinBtn(p.id) + '</div>';
      }).join('') + '</div>';
    }
    h += '</div>';

    /* 담당자 미확보 운용사 — 이름이라도 등록해 둘 곳을 한 번에 보여 줍니다. */
    var noCt = rows.filter(function (o) { return !o.ctn && pass(st.q, [o.n, o.type]); });
    var noCtProps = noCt.reduce(function (a, o) { return a + o.cnt; }, 0);
    if (noCt.length) {
      h += '<details class="block" open><summary>담당자 미확보 운용사 ' + noCt.length + '곳 — 물건 ' + nf.format(noCtProps) + '건</summary>' +
        '<p class="hint">마케팅리스트에 담당자가 없거나, 운용사명만 확인된 곳입니다. 행을 누르면 담당자·메일을 그 자리에서 등록할 수 있습니다.</p>' +
        '<div class="tablewrap"><table><thead><tr><th>운용사</th><th>유형</th><th class="num">물건</th><th class="num">탭핑</th><th>만기 분기</th><th>지도</th></tr></thead><tbody>' +
        noCt.map(function (o) {
          var qs = QTRS.filter(function (q) { return o.q[q]; }).map(function (q) { return q.replace('2027 ', '') + ' ' + o.q[q]; }).join(' · ');
          var np = o.items.filter(function (p) { return p.lat && p.lng; }).length;
          return '<tr class="row" data-kind="owner" data-id="' + esc(o.n) + '"><td class="nm">' + esc(ownLabel(o.n)) + '</td><td>' + esc(o.type) + '</td>' +
            '<td class="num">' + o.cnt + '</td><td class="num">' + (o.pin || '-') + '</td><td class="kv-mini">' + esc(qs || '-') + '</td>' +
            '<td>' + (np ? '<a class="lnk" href="#/map/own/' + encodeURIComponent(o.n) + '">' + np + '건</a>' : '<span class="mut">좌표 없음</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<p class="footnote">운용사명마저 비어 있는 물건은 “운용사 미확인”으로 묶었습니다. 담당자 이름·직급·부서는 마케팅리스트 기준이고, 전화·직통은 싣지 않습니다(메일은 등록한 것만 표시).</p></details>';
    }

    h += '<div class="tools"><input type="search" id="oq" placeholder="운용사·유형 검색" value="' + esc(st.q) + '">' +
      '<span class="sp"></span><span class="cnt">' + nf.format(list.length) + '곳</span></div>';

    h += table(list,
      th('n', '운용사', '', st) + '<th>유형</th>' + th('ctn', '담당자', 'num', st) + th('cnt', '보유·만기 물건', 'num', st) +
      '<th>만기 분기</th>' + th('pin', '이번 탭핑', 'num', st) + '<th>자문사 진행</th>',
      function (rws) {
        return rws.map(function (o) {
          var qs = QTRS.filter(function (q) { return o.q[q]; }).map(function (q) { return q.replace('2027 ', '') + ' ' + o.q[q]; }).join(' · ');
          var adv = Object.keys(o.advs).map(function (a) { return ADVMAP[a] || a; }).join(' · ');
          return '<tr class="row" data-kind="owner" data-id="' + esc(o.n) + '"><td class="nm">' + esc(ownLabel(o.n)) + '</td>' +
            '<td>' + esc(o.type) + '</td>' +
            '<td class="tx">' + (o.ctn ? '<b>' + o.ctn + '명</b> <span class="kv-mini">' + esc(o.cts.slice(0, 2).map(function (c) { return c.n + (c.t ? ' ' + c.t : ''); }).join(', ')) + (o.ctn > 2 ? ' 외' : '') + '</span>' : tag('ex', '미확보')) + '</td>' +
            '<td class="num">' + nf.format(o.cnt) + '</td>' +
            '<td class="kv-mini">' + esc(qs) + '</td>' +
            '<td class="num">' + (o.pin ? '<b>' + o.pin + '</b>' : '-') + '</td>' +
            '<td class="tx">' + esc(adv || '-') + '</td></tr>';
        }).join('');
      },
      function (o) {
        return '<div class="row" data-kind="owner" data-id="' + esc(o.n) + '"><div class="l1"><span class="t">' + esc(ownLabel(o.n)) + '</span>' +
          (o.ctn ? tag('si', '담당자 ' + o.ctn + '명') : tag('ex', '미확보')) + '</div>' +
          '<div class="l2">' + esc(o.type) + ' · 물건 ' + o.cnt + '건' + (o.pin ? ' · 탭핑 ' + o.pin + '건' : '') + '</div>' +
          '<div class="l3">' + (o.ctn ? esc(o.cts.slice(0, 2).map(function (c) { return c.n; }).join(', ')) + (o.ctn > 2 ? ' 외' : '') : '담당자 확인 필요') + '</div></div>';
      }, st);
    h += '<p class="footnote">담당자는 CM 공용폴더 마케팅리스트(2026-11-26)의 이름·직급·부서·역할이고, 전화·이메일은 싣지 않습니다. 퇴사·부서 이동은 확인 전입니다. ' +
      '운용사는 원문 표기에서 대표 운용사 하나만 남겼습니다(괄호 안 펀드·수탁·지분 표기는 뺌). 담당자는 ' + nf.format(rows.filter(function (o) { return o.ctn; }).length) + '개 운용사에서 확인됐습니다.</p>';
    view.innerHTML = h;
    searchBind('#oq', st, 'q', function () { ownersView(head); });
    bindTable(st, function () { ownersView(head); });
  }

  /* ── 고객②: SI 고객 ── */
  var SS = { axis: 'asset', g: 'ALL', q: '', list: 'ALL', listed: 'ALL', key: 'ast', dir: -1, limit: 200 };
  var SFL = { cat: 'ALL', only: 'ALL', q: '', key: 'ast', dir: -1, limit: 200 };
  function revLabel(c) { return c.rev != null ? nf.format(c.rev) + '억(' + c.revy + ')' : '미확보'; }
  function siRowHTML(rows) {
    return rows.map(function (c) {
      return '<tr class="row" data-kind="co" data-id="' + esc(c.id) + '">' +
        '<td class="nm">' + esc(c.name) + (c.listed ? '<span class="sub">' + esc(c.listed) + '</span>' : '') + (c.dart ? '<span class="sub">DART 공시</span>' : '') + '</td>' +
        '<td>' + esc(c.ind || '미확보') + '</td>' +
        '<td class="num">' + esc(revLabel(c)) + '</td>' +
        '<td>' + esc(c.own || '미확보') + '</td>' +
        '<td class="tx">' + ((c.re && c.re.length) ? c.re.map(function (r) { return tag('rt', r); }).join(' ') : '미확보') + '</td>' +
        '<td class="tx">' + esc(c.case || '미확보') + '</td>' +
        '<td class="tx">' + esc(c.note || '미확보') + '</td>' +
        '<td>' + (c.ct ? esc(c.ct.n) + (c.ct.t ? ' <span class="sub">' + esc(c.ct.t) + '</span>' : '') + (c.cts && c.cts.length ? ' <span class="badge b-run">+' + c.cts.length + '</span>' : '') : tag('ex', '미확보')) + '</td></tr>';
    }).join('');
  }
  function siCards(rows) {
    if (!Array.isArray(rows)) rows = [rows];
    return rows.map(function (c) {
      return '<div class="row" data-kind="co" data-id="' + esc(c.id) + '"><div class="l1"><span class="t">' + esc(c.name) + '</span>' +
        (c.listed ? tag('si', c.listed) : '') + (c.dart ? tag('si', 'DART 공시') : '') + '</div>' +
        '<div class="l2">' + esc(c.ind || '미확보') + ' · 매출 ' + esc(revLabel(c)) + ' · ' + esc(c.own || '미확보') + '</div>' +
        '<div class="l3">' + esc((c.ct ? '컨택 ' + c.ct.n + (c.ct.t ? ' ' + c.ct.t : '') : '컨택 미확보')) + '</div></div>';
    }).join('');
  }
  function siView(head) {
    var st = SS;
    var q = st.q;
    var all = SI.filter(function (c) { return pass(q, [c.name, c.ind, c.case, c.note, c.ct ? c.ct.n : '', c.role]); });
    var axis = { asset: '부동산 보유 많은 기업', growth: '성장 산업', succ: '승계 국면' };
    var AC = CNT.asset || 0, GC = CNT.growth || 0, SC = CNT.succ || 0;

    var h = '<div class="phead"><div><h1>SI 고객</h1>' +
      '<p class="lead">사옥·물류·데이터센터를 직접 매입·이전하는 기업입니다. 부동산 보유 / 성장 산업 / 승계 국면 세 축으로 봅니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(META.asof || '2026-12-13') + '<br>통합 DB 기업 고객 · 씨오파트너</div></div>';

    if (head) h = head + h;
    h += '<div class="sumline"><div><b>' + nf.format(CNT.si || SI.length) + '</b>SI 고객 전체</div>' +
      '<div><b>' + nf.format(AC) + '</b>부동산 보유 많은 기업</div>' +
      '<div><b>' + nf.format(GC) + '</b>성장 산업</div>' +
      '<div><b>' + nf.format(SC) + '</b>승계 국면</div>' +
      '<div><b>' + nf.format(CNT.contact || 0) + '</b>컨택 확인</div></div>';

    h += '<div class="tools"><input type="search" id="q" placeholder="기업명·업종·컨택 검색" value="' + esc(q) + '">' +
      '<span class="sp"></span><span class="cnt">' + esc(axis[st.axis]) + ' ' + nf.format(all.filter(function (c) { return c.axes.indexOf(st.axis) >= 0; }).length) + '개사</span></div>';

    var rows = all.filter(function (c) {
      if (c.axes.indexOf(st.axis) < 0) return false;
      if (st.axis === 'growth' && st.g !== 'ALL' && c.growth !== st.g) return false;
      if (st.list === 'CT' && !c.ct) return false;
      return true;
    });
    rows = sortBy(rows, 'ast', -1, true);

    h += '<div class="tools"><div class="chips">' +
      [{ v: 'asset', label: '부동산 보유 많은 기업', n: AC }, { v: 'growth', label: '성장 산업', n: GC }, { v: 'succ', label: '승계 국면', n: SC }].map(function (c) {
        return '<button type="button" class="chip' + (st.axis === c.v ? ' on' : '') + '" data-axis="' + c.v + '">' + esc(c.label) + '<span class="n">' + nf.format(c.n) + '</span></button>';
      }).join('') + '</div><span class="sp"></span>' +
      '<select id="listSel"><option value="ALL"' + (st.list === 'ALL' ? ' selected' : '') + '>목록: 축 전체</option>' +
      '<option value="CT"' + (st.list === 'CT' ? ' selected' : '') + '>컨택 확인만</option></select>' +
      '<span class="cnt">' + nf.format(rows.length) + '개사</span></div>';

    if (st.axis === 'growth') {
      h += '<div class="block" style="margin-top:0"><h2>성장 산업 — 업종</h2><div class="chips wrap">' +
        [{ v: 'ALL', label: '업종 전체', n: GC }].concat(GT.map(function (g) { return { v: g.k, label: g.k, n: g.n }; })).map(function (c) {
          return '<button type="button" class="chip' + (st.g === c.v ? ' on' : '') + '" data-g="' + esc(c.v) + '">' + esc(c.label) + '<span class="n">' + nf.format(c.n) + '</span></button>';
        }).join('') + '</div></div>';
    }

    h += table(rows,
      th('name', '기업명', '', st) + th('ind', '업종', '', st) + th('ast', '매출(기준연도)', 'num', st) + '<th>자가·임차</th><th>자산 성격</th><th>보유 부동산</th><th>매수·매각 움직임</th><th>컨택 포인트</th>',
      siRowHTML, siCards, st, '조건에 맞는 기업이 없습니다.');
    h += '<p class="footnote">표는 자산 규모(2025 총자산) 순입니다. 값이 없는 칸은 ‘미확보’입니다. 행을 누르면 기업 상세가 열립니다.</p>';

    /* 전체 목록 */
    var fl = SFL;
    var cats = ['ALL'], flat = SI.slice();
    flat.forEach(function (c) { if (c.cat && cats.indexOf(c.cat) < 0) cats.push(c.cat); });
    var flist = flat.filter(function (c) {
      if (fl.cat !== 'ALL' && c.cat !== fl.cat) return false;
      if (fl.only === 'CT' && !c.ct) return false;
      if (fl.only === 'AST' && c.axes.indexOf('asset') < 0) return false;
      return pass(fl.q, [c.name, c.ind, c.case, c.note, c.ct ? c.ct.n : '', c.role]);
    });
    flist = sortBy(flist, fl.key === 'name' ? 'name' : 'ast', fl.dir, fl.key !== 'name');
    h += '<div class="block"><h2>전체 기업 목록</h2>' +
      '<p class="hint">전체 ' + nf.format(SI.length) + '개 중 <b>' + nf.format(Math.min(flist.length, fl.limit)) + '개 표시</b> — 검색·구분으로 좁히고 ‘더 보기’로 끝까지 펼칩니다.</p>' +
      '<div class="tools"><div class="chips">' +
      [{ v: 'ALL', label: '전체', n: SI.length }, { v: 'CT', label: '컨택 확인', n: CNT.contact || 0 }, { v: 'AST', label: '부동산 보유', n: AC }].map(function (c) {
        return '<button type="button" class="chip' + (fl.only === c.v ? ' on' : '') + '" data-only="' + c.v + '">' + esc(c.label) + '<span class="n">' + nf.format(c.n) + '</span></button>';
      }).join('') + '</div>' +
      '<select id="catSel2"><option value="ALL">구분 전체</option>' + cats.filter(function (c) { return c !== 'ALL'; }).map(function (c) {
        return '<option value="' + esc(c) + '"' + (fl.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>';
      }).join('') + '</select>' +
      '<input type="search" id="q2" placeholder="기업명·업종·보유 부동산 검색" value="' + esc(fl.q) + '"></div>' +
      table(flist, th('name', '기업명', '', fl) + th('ind', '업종', '', fl) + th('ast', '매출(기준연도)', 'num', fl) + '<th>자가·임차</th><th>자산 성격</th><th>보유 부동산</th><th>매수·매각 움직임</th><th>컨택 포인트</th>',
        siRowHTML, siCards, fl) + '</div>';

    view.innerHTML = h;
    document.querySelectorAll('[data-axis]').forEach(function (b) {
      b.addEventListener('click', function () { st.axis = b.getAttribute('data-axis'); st.g = 'ALL'; siView(head); });
    });
    document.querySelectorAll('[data-g]').forEach(function (b) {
      b.addEventListener('click', function () { st.g = b.getAttribute('data-g'); siView(head); });
    });
    document.querySelectorAll('[data-only]').forEach(function (b) {
      b.addEventListener('click', function () { fl.only = b.getAttribute('data-only'); fl.limit = 200; siView(head); });
    });
    var ls = $('#listSel'); if (ls) ls.addEventListener('change', function () { st.list = ls.value; st.limit = 200; siView(head); });
    var cs = $('#catSel2'); if (cs) cs.addEventListener('change', function () { fl.cat = cs.value; fl.limit = 200; siView(head); });
    searchBind('#q', st, 'q', function () { siView(head); });
    searchBind('#q2', fl, 'q', function () { siView(head); });
    bindTable(st, function () { siView(head); });
  }

  /* ── 기업 상세 ── */
  function finTable(f) {
    if (!f) return '<p class="kv-note">재무 미확보 — 씨오파트너에서 아직 확인하지 않은 기업입니다.</p>';
    var Y = f.years || [];
    var R = ['매출액', '영업이익', '당기순이익', '자산', '부채', '자본'];
    var K = ['rev', 'op', 'np', 'ast', 'dbt', 'eq'];
    var h = '<div class="tablewrap"><table class="fin"><thead><tr><th>구분(억원)</th>' + Y.map(function (y) { return '<th class="num">' + y + '</th>'; }).join('') + '</tr></thead><tbody>';
    R.forEach(function (r, i) {
      h += '<tr><td>' + r + '</td>' + (f[K[i]] || []).map(function (v) {
        return '<td class="num">' + (v == null ? '미확보' : nf.format(v)) + '</td>';
      }).join('') + '</tr>';
    });
    return h + '</tbody></table></div><p class="kv-note">출처 ' + esc(f.src) + ' · 기준 ' + esc(f.asof) + ' · 단위 억원(원문 천원 환산)</p>';
  }
  function eok(v) { return v == null ? '미확보' : nf.format(Math.round(v)); }
  function dartTable(c) {
    var d = c.dart;
    if (!d) {
      return '<p class="kv-note">부동산 관련 계정(투자부동산·토지·건물·사용권자산): 미확보 — ' +
        esc(c.dart_reason || 'DART 사업보고서에서 확인되지 않았습니다.') + '</p>';
    }
    var rows = [['투자부동산', d.invprop, 0], ['유형자산', d.ppe, 0], ['　· 토지', d.land, 1], ['　· 건물', d.bldg, 1], ['사용권자산', d.rou, 0]];
    var h = '<div class="tablewrap"><table class="fin"><thead><tr><th>부동산 관련 계정(억원)</th><th class="num">' +
      esc(d.scope || '연결') + ' ' + esc(d.period || '2025-12-31') + '</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr><td' + (r[2] ? ' class="sub"' : '') + '>' + esc(r[0]) + '</td><td class="num">' + eok(r[1]) + '</td></tr>';
    });
    h += '</tbody></table></div>';
    if (d.invLand != null || d.invBldg != null) h += '<p class="kv-note">투자부동산 내역 — 토지 ' + eok(d.invLand) + '억 · 건물 ' + eok(d.invBldg) + '억</p>';
    return h + '<p class="kv-note">출처 ' + esc(d.src || 'DART 전자공시') + ' · ' + esc(d.report || '사업보고서 (2025.12)') +
      ' · 접수 ' + esc(d.date || '') + ' · 접수번호 ' + esc(d.rcp || '') + ' · 등급 ' + esc(d.grade || '공시 확정') +
      (d.land == null && d.bldg == null ? ' · 토지·건물 세부는 주석에 클래스별로 표시되지 않음' : '') + '</p>';
  }
  function companyView(id) {
    var c = SI.filter(function (x) { return x.id === id; })[0];
    if (!c) { view.innerHTML = '<div class="empty">기업을 찾을 수 없습니다.</div>'; return; }
    var axes = { asset: '부동산 보유 많은 기업', growth: '성장 산업', succ: '승계 국면' };
    var stage = { asset: '① 자산 구조 파악', judge: '② 매각·활용 기회 판단', contact: '③ 컨택 확보', offer: '④ 만남 제안', none: '미착수' }[c.stage] || '미착수';
    var h = '<div class="phead"><div><h1>' + esc(c.name) + '</h1>' +
      '<p class="lead">' + esc((c.axes || []).map(function (a) { return axes[a]; }).join(' · ') || '축 미지정') +
      (c.listed ? ' · ' + esc(c.listed) : '') + '</p></div><span class="sp"></span><div class="asof">씨오파트너 ' + esc(c.fin ? c.fin.asof : '미확인') + '<br>통합 물건 DB</div></div>';

    h += '<div class="sumline"><div><b>' + (c.ast != null ? nf.format(c.ast) : '미확보') + '</b>자산(2025, 억원)</div>' +
      '<div><b>' + (c.rev != null ? nf.format(c.rev) : '미확보') + '</b>매출(' + (c.revy || '-') + ', 억원)</div>' +
      '<div><b>' + esc(c.own || '미확보') + '</b>자가·임차</div>' +
      '<div><b>' + (c.ct ? esc(c.ct.n) : '미확보') + '</b>컨택 포인트</div></div>';

    h += '<div class="block" style="margin-top:4px"><h2>진행 단계</h2><div class="steps">' +
      ['① 자산 구조 파악', '② 매각·활용 기회 판단', '③ 컨택 확보', '④ 만남 제안'].map(function (s) {
        return '<span class="step ' + (s === stage ? 'on' : '') + '">' + esc(s) + '</span>';
      }).join('') + '<span class="kv-note" style="margin-left:8px">현재: ' + esc(stage) + '</span></div></div>';

    h += '<div class="grp"><h3>① 기업 개요</h3>' + (c.cop ?
      '<dl><dt>설립</dt><dd>' + esc(c.cop.founded) + '</dd><dt>업종</dt><dd>' + esc(c.cop.industry) + '</dd>' +
      '<dt>상장</dt><dd>' + esc(c.cop.market || '비상장') + '</dd><dt>종업원</dt><dd>' + esc(nf.format(c.cop.emp)) + '명</dd>' +
      '<dt>기업 규모</dt><dd>' + esc(c.cop.size) + '</dd><dt>주요 제품</dt><dd>' + esc(c.cop.products) + '</dd></dl>' +
      '<p class="kv-note">출처 ' + esc(c.cop.src) + '</p>' :
      '<p class="kv-note">업종 ' + esc(c.ind || '미확보') + ' · 상장 ' + esc(c.listed || '확인 필요') + ' — 설립·종업원·상장 여부는 씨오파트너 미확인</p>') + '</div>';

    h += '<div class="grp"><h3>② 매출·영업이익 5개년 추이</h3>' + finTable(c.fin) + '</div>';
    h += '<div class="grp"><h3>③ 주요 재무지표</h3>' + (c.fin && c.fin.ast && c.fin.ast.length ?
      '<p class="kv-note">2025년 자산 ' + nf.format(c.fin.ast[c.fin.ast.length - 1] || 0) + '억 · 부채 ' + nf.format(c.fin.dbt[c.fin.dbt.length - 1] || 0) + '억 · 자본 ' + nf.format(c.fin.eq[c.fin.eq.length - 1] || 0) + '억 · 부채비율 ' +
      (c.fin.eq[c.fin.eq.length - 1] ? (Math.round(c.fin.dbt[c.fin.dbt.length - 1] / c.fin.eq[c.fin.eq.length - 1] * 100)) + '%' : '미확보') + '</p>' + dartTable(c) : dartTable(c)) + '</div>';

    h += '<div class="grp"><h3>④ 보유·임차 부동산</h3>' +
      '<p class="kv-note">자산 성격: ' + ((c.re && c.re.length) ? c.re.map(function (r) { return tag('rt', r); }).join(' ') : '미확보') + '</p>' +
      '<p class="kv-note">' + esc(c.case || '미확보 — 자산 리스트(필지·건물 단위) 확인 전입니다.') + '</p>' +
      '<p class="kv-note">자가/임차: ' + esc(c.own || '미확보') + (c.role ? ' (근거: ' + esc(c.role) + ')' : '') + '</p></div>';
    if (c.succ) {
      h += '<div class="grp"><h3>승계 국면</h3><dl><dt>승계인</dt><dd>' + esc(c.succ.who) + '</dd><dt>시기</dt><dd>' + esc(c.succ.when) + '</dd>' +
        '<dt>지분 구조</dt><dd>' + esc(c.succ.stake) + '</dd><dt>진행 단계</dt><dd>' + esc(c.succ.stage) + '</dd>' +
        '<dt>이슈</dt><dd>' + esc(c.succ.issue) + '</dd></dl><p class="kv-note">출처 ' + esc(c.succ.src) + '</p></div>';
    }
    h += '<div class="grp"><h3>⑤ 부동산 움직임</h3><p class="kv-note">' + esc(c.note || '미확보') + '</p></div>';

    h += '<div class="grp"><h3>⑥ 컨택 포인트</h3>' + (c.ct ?
      '<dl><dt>이름</dt><dd>' + esc(c.ct.n) + '</dd><dt>직급·직책</dt><dd>' + esc(c.ct.t || '미확인') + '</dd>' +
      '<dt>출처</dt><dd>' + esc(c.ct.src) + ' · ' + esc(c.ct.asof) + '</dd></dl><p class="kv-note">연락처는 화면에 싣지 않습니다.</p>' :
      '<p class="kv-note">미확보 — 리멤버·CM팀 공유 폴더에서 담당자를 확인하면 채웁니다.</p>') +
      (c.cts && c.cts.length ? '<h3 style="margin-top:14px">추가 담당자 ' + c.cts.length + '명 <span class="kv-note">CM 공용폴더 마케팅리스트 2026-11-26</span></h3>' + ctTable(c.cts) : '') + '</div>';

    h += '<div class="grp"><h3>⑦ 연락 시점 · 접촉 이슈</h3><p class="kv-note">연락 시점: ' + esc(c.touch || '미확인') + '</p>' +
      '<p class="kv-note">접촉 이슈: ' + esc(c.issue || '미확인') + '</p></div>';
    h += '<div class="grp"><h3>⑧ 기록 · 다음 액션</h3><div id="recWrap"></div></div>';
    view.innerHTML = h;
    var rw = $('#recWrap');
    if (rw) rw.innerHTML = logBlock('si', c.id);
    bindLog('si', c.id, function () { companyView(c.id); });
  }
  function ctTable(list) {
    if (!list || !list.length) return '<p class="kv-note">미확보</p>';
    return '<div class="tablewrap"><table class="fin"><thead><tr><th>이름</th><th>직급·직책</th><th>부서</th><th>구분</th></tr></thead><tbody>' +
      list.map(function (x) {
        return '<tr><td>' + esc(x.n) + '</td><td>' + esc(x.t || '-') + '</td><td>' + esc(x.dept || '-') + '</td><td>' + esc(x.typ || '-') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ── 2027 사업계획 ── */
  function planView() {
    var h = '<div class="phead"><div><h1>2027 사업계획 진행</h1>' +
      '<p class="lead">팀워크샵 사업계획 실행 과제와 최근 진행입니다. 화요일 팀장회의에서 이 화면으로 보고합니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 2026-12-12<br>덱 7·11쪽 · 진행 기록</div></div>';

    var run = PLAN.filter(function (p) { return statusOf('plan', p.id, p.status) === '진행중'; }).length;
    var hold = PLAN.filter(function (p) { return statusOf('plan', p.id, p.status) === '보류'; }).length;
    h += '<div class="sumline"><div><b>' + PLAN.length + '</b>과제</div><div><b>' + run + '</b>진행중</div><div><b>' + hold + '</b>보류</div>' +
      '<div><b>' + PROJ.length + '</b>진행 프로젝트</div><div><b>' + nf.format(CNT.si || 0) + '</b>SI 고객</div></div>';


    /* 2027 Project status */
    var CATS = ['진행 중', '사전 마케팅 중', '비전속 마케팅 중', '제안서 작성 중'];
    function projCat(p) {
      var o = ST.proj[p.deal] || {};
      if (o.win) return '진행 중';
      if (o.cat) return o.cat;
      var t = p.status || '';
      if (/마케팅|진행|수의|SPA|선정완료/.test(t)) return '진행 중';
      if (/선정대기|제안|RFP/.test(t)) return '제안서 작성 중';
      return '사전 마케팅 중';
    }
    var feeSum = PROJ.reduce(function (a, p) { return a + (Number((ST.proj[p.deal] || {}).fee) || 0); }, 0);
    h += '<div class="grp"><h3>2027 Project status</h3>' +
      '<p class="kv-note">수임을 체크하면 진행 중으로 올라갑니다. 컨소시엄·예상 보수(억원)·클로징 가능성을 건별로 입력할 수 있습니다(이 브라우저 저장).</p>' +
      '<div class="fee10"><b>예상 보수 합계 ' + nf.format(feeSum) + '억원</b> / 10억원 기준 ' +
      '<span class="barin wide"><i style="width:' + Math.min(100, Math.round(feeSum / 10 * 100)) + '%"></i></span> ' +
      Math.round(feeSum / 10 * 100) + '%</div>' +
      '<div class="projgrid">' + CATS.map(function (cat) {
        var items = PROJ.filter(function (p) { return projCat(p) === cat; });
        return '<div class="projcol"><h4>' + cat + ' ' + items.length + '건</h4>' + (items.length ? items.map(function (p) {
          var o = ST.proj[p.deal] || {};
          return '<div class="projcard"><b>' + esc(p.deal) + '</b><span class="mt">' + esc(p.seller || '-') +
            (p.pm ? ' · PM ' + esc(p.pm) : '') + (p.status ? ' · ' + esc(p.status) : '') + '</span>' +
            (isTeam() ? '' :
            '<label class="chk"><input type="checkbox" data-pwin="' + esc(p.deal) + '"' + (o.win ? ' checked' : '') + '> 수임</label>' +
            '<select data-pcat="' + esc(p.deal) + '">' + CATS.map(function (c2) {
              return '<option value="' + c2 + '"' + (cat === c2 ? ' selected' : '') + '>' + c2 + '</option>';
            }).join('') + '</select>' +
            '<input type="text" placeholder="컨소시엄 구성" value="' + esc(o.cons || p.consortium || '') + '" data-pcons="' + esc(p.deal) + '">' +
            '<input type="number" step="0.1" placeholder="예상 보수(억원)" value="' + esc(o.fee || '') + '" data-pfee="' + esc(p.deal) + '">' +
            '<select data-pclose="' + esc(p.deal) + '"><option value="">클로징 가능성</option>' +
            ['상', '중', '하'].map(function (v) { return '<option value="' + v + '"' + (o.close === v ? ' selected' : '') + '>' + v + '</option>'; }).join('') +
            '</select>') + '</div>';
        }).join('') : '<p class="kv-note mut">없음</p>') + '</div>';
      }).join('') + '</div></div>';

    /* 사업계획 ①~⑦ */
    var SEC7 = [
      ['① 회사소개·섹터별 전략 Material', ['p2'], []],
      ['② 오피스 예상매물 사전검토 (신한L타워·오투타워)', ['p3'], ['오피스']],
      ['③ 물류 딜 예상매물 사전검토·수임 및 물류화주 TFT 출범', ['p4', 'p5'], ['물류']],
      ['④ 호텔 딜 예상매물 사전검토·수임', ['p6'], ['호텔']],
      ['⑤ 데이터센터 딜 예상매물 사전검토·수임', ['p7'], ['데이터센터']],
      ['⑥ 진행 중 딜 10억 기준 진행', ['p9'], SECS.slice()],
      ['⑦ 고객 초청세미나', ['p10'], []]
    ];
    var logBySec = {};
    Object.keys(ST.log).forEach(function (k) {
      var i = k.indexOf(':'), kind = k.slice(0, i), id = k.slice(i + 1);
      var sec = '기타';
      if (kind === 'asset') { var p0 = PROPS.filter(function (x) { return x.id === id; })[0]; sec = p0 ? p0.sec : '기타'; }
      else if (kind === 'si' || kind === 'co') sec = '고객';
      else if (kind === 'owner') sec = '운용사';
      logBySec[sec] = (logBySec[sec] || 0) + (ST.log[k] || []).length;
    });
    h += '<div class="grp"><h3>2027 사업계획 구성 ①~⑦</h3>' +
      '<p class="hint">진척도는 그 블록의 과제 상태이고, 아래에 그 블록에 걸린 물건·탭핑·활동 기록을 다른 탭에서 그대로 가져와 붙였습니다.</p>' +
      '<div class="plan7">' + SEC7.map(function (sec, i) {
      var tasks = PLAN.filter(function (p) { return sec[1].indexOf(p.id) >= 0; });
      var done = tasks.filter(function (p) { return statusOf('plan', p.id, p.status) === '진행중'; }).length;
      var pct = i === 5 ? Math.min(100, Math.round(feeSum / 10 * 100)) : (tasks.length ? Math.round(done / tasks.length * 100) : 0);
      var props = sec[2].length ? PROPS.filter(function (p) { return sec[2].indexOf(p.sec) >= 0; }) : [];
      var pins = props.filter(function (p) { return pinned('asset', p.id); });
      var logs = sec[2].reduce(function (a, s) { return a + (logBySec[s] || 0); }, 0) + (i === 6 ? (logBySec['고객'] || 0) : 0);
      return '<div class="plan7row"><b>' + esc(sec[0]) + '</b>' +
        '<span class="barin wide"><i style="width:' + pct + '%"></i></span><span>' + pct + '%</span>' +
        '<span class="mt">' + tasks.map(function (p) {
          return esc(p.task) + ' (' + esc(statusOf('plan', p.id, p.status)) + (p.next ? ' · 다음: ' + esc(p.next) : '') + ')';
        }).join('<br>') +
        (i === 5 ? '<br>예상 보수 ' + nf.format(feeSum) + '억원 / 10억원' : '') +
        '<br>' + (sec[2].length ? '물건 ' + nf.format(props.length) + '건 · 탭핑 ' + nf.format(pins.length) + '건' : (i === 6 ? 'SI 고객 ' + nf.format(CNT.si || 0) + '개사' : '재료·과제 중심')) +
        ' · 활동 기록 ' + nf.format(logs) + '건</span></div>';
    }).join('') + '</div></div>';

    h += '<div class="grp"><h3>실행 과제</h3><div class="tablewrap"><table class="plan"><thead><tr>' +
      '<th>분기</th><th>과제</th><th>담당</th><th>상태</th><th>최근 진행</th><th>다음 액션</th><th>막힌 것</th></tr></thead><tbody>' +
      PLAN.map(function (p) {
        var last = (p.last && p.last.length) ? p.last.map(function (l) { return '<span class="ld">' + esc(l.d) + '</span> ' + esc(l.t); }).join('<br>') : '<span class="mut">기록 없음</span>';
        return '<tr><td><b>' + esc(p.q) + '</b></td><td class="nm">' + esc(p.task) + '<span class="sub">' + esc(p.src) + '</span></td>' +
          '<td>' + esc(p.owner) + '</td><td>' + statusBadge(p.status) +
          (isTeam() ? '' : '<div class="ctlrow" style="margin:4px 0 0">' + ['진행중', '보류', '삭제', '나 제외'].map(function (v) {
            return '<button class="btn sm' + (statusOf('plan', p.id, p.status) === v ? ' on' : '') + '" data-pl-st="' + esc(v) + '" data-pl="' + esc(p.id) + '" type="button">' + v + '</button>';
          }).join('') + '</div>') + '</td>' +
          '<td class="tx">' + last + '</td><td class="tx">' + esc(p.next || '미확인') + '</td>' +
          '<td class="tx">' + esc(p.block || '미확인') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="footnote">상태는 이 브라우저에서만 바뀝니다.</p></div>';

    if (PROJ.length) {
      var pmN = PROJ.filter(function (p) { return p.pm; }).length;
      h += '<div class="grp"><h3>진행 프로젝트 · 프로젝트 담당 ' + PROJ.length + '건 <span class="kv-note">CM 공용폴더 Project Status 261204</span></h3>' +
        '<p class="kv-note">PM ' + pmN + '건 기재, ' + (PROJ.length - pmN) + '건 공란입니다.</p>' +
        '<div class="tablewrap"><table class="plan"><thead><tr><th>프로젝트</th><th>매도인</th><th>PM</th><th>RFP 수령</th><th>컨소시엄</th><th>진행상황</th><th class="num">Share</th></tr></thead><tbody>' +
        PROJ.map(function (p) {
          var nm = p.match ? '<a href="#/asset/' + esc(p.match) + '" class="lnk">' + esc(p.deal) + '</a>' : esc(p.deal);
          return '<tr><td class="nm">' + nm + '</td><td>' + esc(p.seller || '-') + '</td>' +
            '<td>' + (p.pm ? esc(p.pm) : '<span class="mut">미기재</span>') + '</td><td>' + esc(p.rfp || '-') + '</td>' +
            '<td>' + esc(p.consortium || '-') + (p.cons_setup ? '<span class="sub">구성 ' + esc(p.cons_setup) + '</span>' : '') + '</td>' +
            '<td class="tx">' + esc(p.status || '확인 필요') + '</td>' +
            '<td class="num">' + (p.share ? (Number(p.share) * 100).toFixed(2) + '%' : '-') + '</td></tr>';
        }).join('') + '</tbody></table></div></div>';
    }

    h += '<div class="grp"><h3>화요일 팀장회의 순서</h3><div class="notes">' + AG.map(function (a) {
      return '<div class="note-row"><div class="dt">' + esc(a.n) + '</div><div><b>' + esc(a.k) + '</b><span class="src">' + esc(a.d) + '</span></div></div>';
    }).join('') + '</div></div>';

    view.innerHTML = h;
    if (!isTeam()) {
      var pset = function (deal, k, v) { ST.proj[deal] = ST.proj[deal] || {}; ST.proj[deal][k] = v; save(); };
      document.querySelectorAll('[data-pwin]').forEach(function (el) {
        el.addEventListener('change', function () { pset(el.getAttribute('data-pwin'), 'win', el.checked); planView(); });
      });
      document.querySelectorAll('[data-pcat]').forEach(function (el) {
        el.addEventListener('change', function () { pset(el.getAttribute('data-pcat'), 'cat', el.value); planView(); });
      });
      document.querySelectorAll('[data-pcons]').forEach(function (el) {
        el.addEventListener('change', function () { pset(el.getAttribute('data-pcons'), 'cons', el.value); });
      });
      document.querySelectorAll('[data-pfee]').forEach(function (el) {
        el.addEventListener('change', function () { pset(el.getAttribute('data-pfee'), 'fee', el.value); planView(); });
      });
      document.querySelectorAll('[data-pclose]').forEach(function (el) {
        el.addEventListener('change', function () { pset(el.getAttribute('data-pclose'), 'close', el.value); });
      });
      document.querySelectorAll('[data-pl-st]').forEach(function (b) {
        b.addEventListener('click', function () {
          ST.st['plan:' + b.getAttribute('data-pl')] = b.getAttribute('data-pl-st'); save(); planView();
        });
      });
    }
  }
  function statusBadge(s) {
    var m = { '진행중': 'b-run', '보류': 'b-hold', '삭제': 'b-del', '나 제외': 'b-ex' };
    return '<span class="badge ' + (m[s] || 'b-ex') + '">' + esc(s || '미착수') + '</span>';
  }

  /* ── 회의 ── */
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function mtgStore() { ST.mtg = ST.mtg || {}; ST.topics = ST.topics || {}; return ST.mtg; }
  function topicsOf(day) { mtgStore(); return ST.topics[day] || []; }
  function matchItems(kw) {
    if (!kw) return { a: [], c: [] };
    return {
      a: PROPS.filter(function (x) { return pass(kw, [x.name, x.where, x.owner, x.note]); }).slice(0, 8),
      c: SI.filter(function (x) { return pass(kw, [x.name, x.ind, x.case, x.note]); }).slice(0, 8)
    };
  }
  function linkList(items) {
    if (!items || !items.length) return '<span class="mut">연결된 항목 없음</span>';
    return items.map(function (x) { return '<a class="lnk" href="#/' + (x.id && String(x.id).indexOf('si') === 0 ? 'co/' : 'asset/') + esc(x.id) + '">' + esc(x.name) + '</a>'; }).join(' · ');
  }
  /* 기록 키("asset:off-015")를 화면에 읽히는 이름으로 — 회의 탭 날짜별 취합에 씁니다. */
  function labelOf(k) {
    var s = String(k || ''), i = s.indexOf(':');
    var kind = i >= 0 ? s.slice(0, i) : s, id = i >= 0 ? s.slice(i + 1) : '';
    if (kind === '회의') return s;
    var map = { asset: '물건', log: '물건·용도지역', owner: '운용사', co: '기업', si: '기업', dc: '데이터센터' };
    var nm = id;
    if (kind === 'asset') { var p = PROPS.filter(function (x) { return x.id === id; })[0]; nm = p ? p.name : id; }
    else if (kind === 'log') { var g = LOG.filter(function (x) { return x.id === id; })[0]; nm = g ? g.name : id; }
    else if (kind === 'owner') { nm = ownLabel(id); }
    else if (kind === 'si' || kind === 'co') { var c = SI.filter(function (x) { return x.id === id; })[0]; nm = c ? c.name : id; }
    else if (kind === 'dc') { var x2 = DC.filter(function (x) { return x.id === id; })[0]; nm = x2 ? x2.name : id; }
    return (map[kind] || kind) + ' · ' + nm;
  }
  function meetingView(dayArg) {
    var day = dayArg || todayStr();
    var mins = mtgStore();
    var mine = mins[day] = mins[day] || {};
    var topics = topicsOf(day);
    var custom = topics.map(function (t) {
      var m = matchItems(t);
      return { id: 'x:' + t, n: '주제 · ' + t, d: '직접 적은 안건 — 연결된 물건·기업을 자동으로 붙였습니다.', a: m.a, c: m.c };
    });
    var pins = PROPS.filter(function (x) { return pinned('asset', x.id); });
    var defs = [
      { id: 'a1', n: '① 지난 미팅 정리', d: '지난 미팅·통화 결과를 해당 기업·물건 기록에 붙입니다.', a: [], c: [] },
      { id: 'a2', n: '② 최근 아티클·시장 이슈', d: '“어제 이런 일이 있었다” — 각자 한 줄씩.', a: [], c: [] },
      { id: 'a3', n: '③ 2027 만기·매각 물건 중 볼 만한 건', d: '탭핑 대상과 만기 임박 건에서 고릅니다.', a: pins.slice(0, 6).concat(PROPS.slice(0, 4)), c: [] },
      { id: 'a4', n: '④ 만날 운용사·기업 결정', d: '탭핑 대상의 운용사와 지정 기업을 우선 봅니다.', a: pins.slice(0, 6), c: SI.filter(function (x) { return pinned('si', x.id); }).slice(0, 6) },
      { id: 'a5', n: '⑤ 다음 액션 배정', d: '담당·기한과 함께 남깁니다.', a: [], c: [] }
    ];
    var ags = custom.concat(defs);
    var h = '<div class="phead"><div><h1>회의</h1>' +
      '<p class="lead">오늘의 안건입니다. 안건을 누르면 붙은 물건·기업이 펼쳐지고, 남긴 메모가 그 안건의 회의 기록으로 이어집니다.</p></div>' +
      '<span class="sp"></span><div class="asof">' + esc(day) + '<br>화요일 팀장회의</div></div>';
    h += '<div class="tools"><input type="date" id="mtgDate" value="' + esc(day) + '">' +
      '<button class="btn sm" type="button" id="mtgToday">오늘</button>' +
      '<span class="cnt">날짜를 바꾸면 그날 안건·기록을 봅니다. 아래에 전체 기록을 날짜별로 모아 둡니다.</span></div>';
    h += '<div class="tools"><input type="search" id="topicIn" placeholder="안건 추가 — 예: 신한 엘타워, 생활식품" value="">' +
      (isTeam() ? '<span class="cnt">팀 열람 모드 · 안건 추가는 준오님만</span>' : '<button class="btn sm" id="topicAdd" type="button">안건 추가</button>') + '</div>';
    h += '<div class="grp" style="border-top:0;padding-top:6px"><h3>오늘의 안건 ' + ags.length + '</h3>';
    ags.forEach(function (a) {
      var rec = mine[a.id] || {};
      h += '<details class="ag"' + (a.id === 'a1' ? ' open' : '') + '><summary><b>' + esc(a.n) + '</b><span class="sub">' + esc(a.d) + '</span>' +
        (rec.note ? ' <span class="badge b-run">기록 있음</span>' : '') + '</summary><div class="agb">' +
        (a.a.length || a.c.length ? '<p class="kv-note">물건: ' + linkList(a.a) + (a.c.length ? '<br>기업: ' + linkList(a.c) : '') + '</p>' : '') +
        (a.id === 'a2' && ART.length ? '<div class="arts">' + ART.slice(0, 3).map(function (t) {
          return '<div class="art"><div class="dt">' + esc(t.date) + '</div><div><div class="tt">' + esc(t.title) + '</div></div></div>';
        }).join('') + '</div>' : '') +
        (a.id === 'a1' ? '<p class="kv-note">최근 기록: ' + (Object.keys(ST.log).slice(-4).map(function (k) {
          var arr = ST.log[k]; var last = arr[arr.length - 1];
          return esc(k) + ' — ' + esc((last && last.date) + ' ' + (last && last.memo));
        }).join('<br>') || '없음') + '</p>' : '') +
        (a.id === 'a5' ? '<p class="kv-note">' + PLAN.filter(function (p) { return p.next; }).slice(0, 5).map(function (p) {
          return '· ' + esc(p.next) + ' <span class="sub">(' + esc(p.owner) + ')</span>';
        }).join('<br>') + '</p>' : '') +
        (isTeam() ? '' : '<div class="logform" style="margin-top:8px"><input id="mn-' + esc(a.id) + '" type="text" maxlength="200" placeholder="논의 한 줄" value="' + esc(rec.note || '') + '">' +
          '<input id="ma-' + esc(a.id) + '" type="text" maxlength="120" placeholder="다음 액션" value="' + esc(rec.act || '') + '">' +
          '<button class="btn" type="button" data-mn="' + esc(a.id) + '">남기기</button></div>') +
        (rec.note ? '<p class="kv-note">기록: ' + esc(rec.note) + (rec.act ? ' → ' + esc(rec.act) : '') + '</p>' : '') +
        '</div></details>';
    });
    h += '</div>';
    var allRec = [];
    Object.keys(ST.log).forEach(function (k) {
      (ST.log[k] || []).forEach(function (r) { allRec.push({ date: r.date || '', k: k, memo: r.memo, next: r.next }); });
    });
    Object.keys(mins).forEach(function (d2) {
      Object.keys(mins[d2]).forEach(function (k) {
        var r = mins[d2][k];
        if (r.note) allRec.push({ date: d2, k: '회의 ' + k, memo: r.note, next: r.act });
      });
    });
    allRec.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    if (allRec.length) {
      var byDay = {};
      allRec.forEach(function (r) { var d3 = r.date || '날짜 미기재'; (byDay[d3] = byDay[d3] || []).push(r); });
      var dayKeys = Object.keys(byDay).sort().reverse();
      h += '<div class="grp"><h3>전체 기록 — 날짜별 자동 취합 ' + allRec.length + '건 · ' + dayKeys.length + '일</h3>' +
        '<p class="hint">물건·고객·운용사 화면에서 남긴 메모와 회의 탭에 적은 안건 기록을 날짜로 모아 보여 줍니다.</p>' +
        '<div class="days">' + dayKeys.slice(0, 60).map(function (d3) {
          var rs = byDay[d3];
          return '<div class="day"><div class="dhead2"><b>' + esc(d3) + '</b><span>' + rs.length + '건</span></div>' +
            rs.map(function (r) {
              return '<div class="note-row"><div class="dt">' + esc(labelOf(r.k)) + '</div><div>' + esc(r.memo || '') + (r.next ? ' <b>→ ' + esc(r.next) + '</b>' : '') + '</div></div>';
            }).join('') + '</div>';
        }).join('') + '</div></div>';
    }
    var days = Object.keys(mins).filter(function (d2) { return Object.keys(mins[d2]).length; }).sort().reverse();
    if (days.length) {
      h += '<div class="grp"><h3>지난 회의</h3><div class="notes">' + days.map(function (d2) {
        return '<div class="note-row"><div class="dt">' + esc(d2) + '</div><div>' + Object.keys(mins[d2]).map(function (k) {
          var r = mins[d2][k]; return '<b>' + esc(k) + '</b> ' + esc(r.note || '') + (r.act ? ' → ' + esc(r.act) : '');
        }).join('<br>') + '</div></div>';
      }).join('') + '</div></div>';
    }
    view.innerHTML = h;
    var md = $('#mtgDate');
    if (md) md.addEventListener('change', function () { if (md.value) meetingView(md.value); });
    var mt = $('#mtgToday');
    if (mt) mt.addEventListener('click', function () { meetingView(); });
    if (!isTeam()) {
      var ta = $('#topicAdd');
      if (ta) ta.addEventListener('click', function () {
        var v = ($('#topicIn') || {}).value || '';
        if (!v.trim()) return;
        mtgStore(); ST.topics[day] = (ST.topics[day] || []).concat([v.trim()]); save(); meetingView(day);
      });
      document.querySelectorAll('[data-mn]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-mn');
          var note = ($('#mn-' + id) || {}).value || '', act = ($('#ma-' + id) || {}).value || '';
          ST.mtg[day][id] = { note: note, act: act }; save(); meetingView(day);
        });
      });
    }
  }

  /* ── 기록 ── */
  function logKey(kind, id) { return kind + ':' + id; }
  function readLog(kind, id) { return ST.log[logKey(kind, id)] || []; }
  function logBlock(kind, id) {
    var items = readLog(kind, id).slice().reverse();
    var team = isTeam();
    return (team ? '' : '<div class="logform"><input id="logMemo" type="text" maxlength="120" placeholder="한 줄 메모">' +
      '<input id="logNext" type="text" maxlength="80" placeholder="다음 액션">' +
      '<input id="logDate" type="date" value="' + new Date().toISOString().slice(0, 10) + '">' +
      '<button class="btn" id="logSave" type="button">남기기</button></div>') +
      '<div class="loglist">' + (items.length ? items.slice(0, 8).map(function (r) {
        return '<div class="logrow"><span class="ld">' + esc(r.date) + '</span><span class="lm">' + esc(r.memo) +
          (r.next ? ' <b>→ ' + esc(r.next) + '</b>' : '') + '</span></div>';
      }).join('') : '<p class="kv-note mut">기록 없음</p>') + '</div>' +
      (team ? '' : '<p class="kv-note" style="font-size:11.5px;color:#8b9096;margin-top:6px">이 브라우저에만 저장됩니다.</p>');
  }
  function bindLog(kind, id, redraw) {
    var b = $('#logSave');
    if (!b) return;
    b.addEventListener('click', function () {
      var m = $('#logMemo'), n = $('#logNext'), d = $('#logDate');
      if (!m || !m.value.trim()) { if (m) m.focus(); return; }
      var arr = readLog(kind, id);
      arr.push({ date: (d && d.value) || '', memo: m.value.trim(), next: (n && n.value.trim()) || '' });
      ST.log[logKey(kind, id)] = arr; save();
      if (redraw) redraw();
    });
  }

  /* ── 드로어 ── */
  var currentDrawer = null;
  function openDrawer(kind, id) {
    if (modalEl) closeModal();   /* 아티클 팝업 위에서 물건을 누르면 팝업을 닫고 상세를 엽니다 */
    var title = '', rows = [], extra = '';
    if (kind === 'asset') {
      var a = PROPS.filter(function (x) { return x.id === id; })[0];
      if (!a) return;
      title = a.name;
      rows = [['용도', a.sec], ['권역', a.zone], ['위치', a.where || a.region || '-'],
        ['운용사', a.owner + (a.ownerRaw && normOwn(a.ownerRaw) !== a.ownerRaw ? ' (원문 ' + a.ownerRaw + ')' : '')],
        ['만기', fmtMat(a.mat) + (a.matType ? ' · ' + a.matType : '')],
        ['만기 분기', a.q], ['면적', a.size || (a.area ? num(a.area) + '평' : '미기재')],
        ['금액', a.value ? nf.format(a.value) + '억 (' + (a.basis || '보도 금액') + ')' : '미공개'],
        ['상태', a.status || '미기재'],
        ['자문사', advNames(a) || '미정'],
        ['신뢰도', a.conf || '미확인']];
      if (a.buy) rows.push(['매입가·시점', nf.format(a.buy) + '억 · ' + (a.buyAt || '미상')]);
      if (a.lease) rows.push(['임대', a.lease]);
      if (a.proj) rows.push(['진행 프로젝트', a.proj.deal + ' · PM ' + (a.proj.pm || '미기재') + (a.proj.rfp ? ' · RFP 수령 ' + a.proj.rfp : '') + (a.proj.status ? ' · ' + a.proj.status : '')]);
      extra = '<div class="pinrow">' + pinBtn(a.id) + '<a class="lnk" href="#/map/' + esc(a.id) + '">지도에서 보기 →</a>' + '<span class="kv-note">' + (pinned('asset', a.id) ? '탭핑 지정 ' + esc((pinned('asset', a.id) || {}).at || '') : '우선 탭핑 대상으로 지정') + '</span></div>' +
        (a.cap && a.cap.txt ? '<h3>자본구조</h3><p class="kv-note">' + esc(a.cap.txt) + '<br>' + esc(a.cap.conf || '') + (a.cap.src ? '<br>출처 ' + esc(a.cap.src) : '') + '</p>' : '') +
        (a.note ? '<h3>확인된 사실</h3><p class="kv-note">' + esc(a.note) + '</p>' : '') +
        (a.prep ? '<h3>다음에 확인할 것</h3><p class="kv-note">' + esc(a.prep) + '</p>' : '') +
        (a.det && a.det !== a.note ? '<h3>통합 물건 DB 기록</h3><p class="kv-note">' + esc(a.det) + '</p>' : '') +
        (a.src ? '<h3>출처</h3><p class="kv-note">' + esc(Array.isArray(a.src) ? a.src.map(function (s) { return s.label || s; }).join(' · ') : a.src) + '</p>' : '') +
        '<h3>제안</h3><p class="kv-note">“예전에 얼마에 사셨으니 지금 이 정도 예상됩니다. 저희가 한번 해보겠습니다” — 금액 근거가 확보되면 이 자리에 적습니다.</p>' +
        '<h3>기록</h3><div id="recWrap"></div>';
    } else if (kind === 'log') {
      var g = LOG.filter(function (x) { return x.id === id; })[0];
      if (!g) return;
      title = g.name;
      rows = [['구분', g.zoneClass], ['지번', g.jibun], ['용도지역', g.zone], ['지구·구역', g.district || '-'],
        ['법정 용적률', g.farLegal || '-'], ['적용 용적률', g.farApplied || '미확보'], ['지목', g.jimok || '-'],
        ['필지면적', g.parcel || '-'], ['대지면적', g.site || '-']];
      extra = '<h3>출처</h3><p class="kv-note">' + esc(g.src || '') + '</p>';
    } else if (kind === 'owner') {
      var o = amcRows().filter(function (x) { return x.n === id; })[0];
      if (!o) return;
      title = ownLabel(o.n);
      rows = [['유형', o.type], ['담당자', o.ctn ? o.ctn + '명' : '미확보'],
        ['보유·만기 물건', o.cnt + '건'], ['이번 탭핑', o.pin + '건'],
        ['만기 분기', QTRS.filter(function (q) { return o.q[q]; }).map(function (q) { return q + ' ' + o.q[q]; }).join(' · ') || '-']];
      extra = '<div class="pinrow">' + (o.ctn ? '<span class="badge b-run">담당자 ' + o.ctn + '명</span>' : '<span class="badge b-priv">담당자 미확보</span>') +
        '<a class="lnk" href="#/map/own/' + encodeURIComponent(o.n) + '">이 운용사 물건 지도에서 보기 →</a></div>' +
        '<h3>컨택트 포인트 ' + o.ctn + '명 (투자/AM PART 구분)</h3>' + ctTablePart(o.cts, o.n) + contactFormHTML('owner', o.n) +
        '<p class="kv-note">출처 ' + esc((o.ct && (o.ct.ctsrc || CM.src)) || CM.src || '') + ' · 연락처는 싣지 않습니다.</p>' +
        '<h3>보유·만기 물건 ' + o.items.length + '건 — 자본구조·대출·매입가격</h3><div class="tablewrap"><table><thead><tr><th>용도</th><th>물건</th><th>만기</th><th class="num">매입가(억)</th><th>자본구조·대출</th><th>탭핑</th></tr></thead><tbody>' +
        o.items.map(function (p) {
          return '<tr class="row" data-kind="asset" data-id="' + esc(p.id) + '"><td>' + secTag(p.sec) + '</td><td class="nm">' + esc(p.name) + '</td>' +
            '<td>' + esc(fmtMat(p.mat)) + '</td><td class="num">' + (p.buy ? num(p.buy) : (p.value ? num(p.value) : '-')) + '</td><td class="tx">' + esc(p.cap && p.cap.txt ? p.cap.txt : '미확보') + '</td><td>' + pinBtn(p.id) + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<h3>제안할 수 있는 것</h3><p class="kv-note">매각 자문(만기 도래 자산) · 임차 자문(공실·재계약) · 매입 후보 소개</p>' +
        '<h3>컨택·마케팅·회의 기록</h3><div id="recWrap"></div>';

    } else if (kind === 'co') {
      var c = SI.filter(function (x) { return x.id === id; })[0];
      if (!c) return;
      title = c.name;
      rows = [['업종', c.ind || '미확보'], ['상장', c.listed || '미확보'],
        ['매출', revLabel(c)], ['자산(2025)', c.ast != null ? nf.format(c.ast) + '억원' : '미확보'],
        ['자가·임차', c.own || '미확보'],
        ['보유 부동산', c.case || '미확보'], ['매수·매각 움직임', c.note || '미확보']];
      var cts = [];
      if (c.ct) cts.push(c.ct);
      (c.cts || []).forEach(function (x) { cts.push(x); });
      extra = '<h3>컨택포인트 ' + cts.length + '명</h3>' + (cts.length ?
        '<div class="tablewrap"><table class="fin"><thead><tr><th>이름</th><th>직급·직책</th><th>부서</th><th>이메일·전화</th></tr></thead><tbody>' +
        cts.map(function (x) {
          var em = x.email || x.e || '', ph = x.phone || x.tel || x.p || '';
          return '<tr><td>' + esc(x.n) + '</td><td>' + esc(x.t || '-') + '</td><td>' + esc(x.dept || '-') + '</td><td>' +
            (em ? '<a class="lnk" href="mailto:' + esc(em) + '">' + esc(em) + '</a>' : (ph ? esc(ph) : '<span class="mut">미확보</span>')) + '</td></tr>';
        }).join('') + '</tbody></table></div>' :
        '<p class="kv-note">컨택포인트 미확보 — 대표번호 확인 후 아래 양식으로 등록하세요.</p>') +
        contactFormHTML('co', c.id) +
        '<h3>미팅·회의 기록</h3><div id="recWrap"></div>' +
        '<p style="margin-top:14px"><a class="lnk" href="#/co/' + esc(c.id) + '">기업 상세 전체 보기 →</a></p>';
    } else if (kind === 'dc') {
      var x = DC.filter(function (d) { return d.id === id; })[0];
      if (!x) return;
      title = x.name;
      rows = [['유형', x.type], ['권역', x.region + ' · ' + (x.sido + ' ' + x.sgg).trim()], ['단계', x.stage || '-'],
        ['수전', x.mw ? num(x.mw) + 'MW' : '-'], ['연면적', x.gfa ? num(x.gfa) + '㎡' : '-'],
        ['허가일', x.permit || '-'], ['거래 상태', x.deal || '미확인'], ['사업주체', x.op || '미확인']];
    }
    $('#drawerTitle').textContent = title;
    var body = '<dl>' + rows.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl>' + extra;
    $('#drawerBody').innerHTML = body;
    currentDrawer = { kind: kind, id: id };
    $('#drawer').classList.add('open');
    $('#drawer').setAttribute('aria-hidden', 'false');
    $('#mask').classList.add('on');
    var rw = $('#recWrap');
    if (rw) rw.innerHTML = logBlock(kind, id);
    bindLog(kind, id, function () { route(); if (currentDrawer) openDrawer(kind, id); });
  }
  function closeDrawer() {
    $('#drawer').classList.remove('open');
    $('#drawer').setAttribute('aria-hidden', 'true');
    $('#mask').classList.remove('on');
    currentDrawer = null;
  }


  /* ── 자문사 ── */
  var ADVST = { stage: 'ALL', q: '' };
  function stageGroup(p) {
    if (!p.advs || !p.advs.length) return '선정 전';
    if (p.stage === 'done') return '종료';
    if (p.stage === 'rfp') return '입찰';
    return '선정·진행';
  }
  function advisorsView(selId) {
    var st = ADVST;
    var groups = ['선정 전', '선정·진행', '입찰', '종료'];
    var sorted = ADV.slice().sort(function (a, b) { return (b.live - a.live) || (b.total - a.total); });
    var h = '<div class="phead"><div><h1>자문사별 매각 자문 진행현황</h1>' +
      '<p class="lead">자문사 딜 76건(2026-12-12 기준)입니다. 자문사를 누르면 맡은 딜을 단계별로 확인할 수 있습니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 2026-12-12<br>자문사 딜 76건</div></div>';
    h += '<div class="sumline">' + groups.map(function (g) {
      return '<div><b>' + nf.format(PROPS.filter(function (p) { return stageGroup(p) === g; }).length) + '</b>' + g + '</div>';
    }).join('') + '</div>';
    h += '<div class="tools"><div class="chips">' +
      [{ v: 'ALL', label: '전체' }].concat(groups.map(function (g) { return { v: g, label: g }; })).map(function (c) {
        return '<button type="button" class="chip' + (st.stage === c.v ? ' on' : '') + '" data-advstage="' + esc(c.v) + '">' + esc(c.label) + '</button>';
      }).join('') + '</div><input type="search" id="advq" placeholder="자문사·물건 검색" value="' + esc(st.q) + '"></div>';
    h += '<div class="tablewrap"><table class="adv"><thead><tr><th>자문사</th><th class="num">진행</th><th class="num">티저</th><th class="num">RFP·입찰</th><th class="num">우협</th><th class="num">계약</th><th class="num">종료</th><th class="num">전체</th></tr></thead><tbody>' +
      sorted.map(function (a) {
        var s2 = a.stages || {};
        return '<tr class="row' + (selId === a.id ? ' sel' : '') + '" data-advrow="' + esc(a.id) + '"><td class="nm">' + esc(a.name) + '</td>' +
          '<td class="num">' + nf.format(a.live) + '</td><td class="num">' + nf.format(s2.tf || 0) + '</td>' +
          '<td class="num">' + nf.format(s2.rfp || 0) + '</td><td class="num">' + nf.format(s2.ex || 0) + '</td>' +
          '<td class="num">' + nf.format(s2.spa || 0) + '</td><td class="num">' + nf.format(s2.done || 0) + '</td>' +
          '<td class="num"><b>' + nf.format(a.total) + '</b></td></tr>';
      }).join('') + '</tbody></table></div>';
    var sel = selId ? ADV.filter(function (a) { return a.id === selId; })[0] : null;
    var deals = PROPS.filter(function (p) {
      if (sel && (p.advs || []).indexOf(sel.id) < 0) return false;
      if (st.stage !== 'ALL' && stageGroup(p) !== st.stage) return false;
      return pass(st.q, [p.name, p.owner, advNames(p)]);
    });
    h += '<div class="block"><h2>' + (sel ? esc(sel.name) + ' 담당 딜' : '전체 딜') + ' ' + nf.format(deals.length) + '건</h2>' +
      '<p class="hint">구분: 선정 전(자문사 없음) · 선정·진행(티저·우협·계약) · 입찰(RFP) · 종료(종결)</p>' +
      '<div class="tablewrap"><table><thead><tr><th>구분</th><th>물건</th><th>용도</th><th>운용사</th><th>단계</th><th>자문사</th><th>상태</th></tr></thead><tbody>' +
      deals.slice(0, 200).map(function (p) {
        return '<tr class="row" data-kind="asset" data-id="' + esc(p.id) + '"><td>' + tag('si', stageGroup(p)) + '</td>' +
          '<td class="nm">' + esc(p.name) + '</td><td>' + secTag(p.sec) + '</td><td>' + esc(p.owner) + '</td>' +
          '<td>' + esc(STAGE_LABEL[p.stage] || '-') + '</td><td class="tx">' + esc(advNames(p) || '-') + '</td>' +
          '<td class="tx">' + esc(p.status || '-') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
    view.innerHTML = h;
    document.querySelectorAll('[data-advrow]').forEach(function (r) {
      r.addEventListener('click', function () { location.hash = '#/advisors/' + r.getAttribute('data-advrow'); });
    });
    document.querySelectorAll('[data-advstage]').forEach(function (b) {
      b.addEventListener('click', function () { st.stage = b.getAttribute('data-advstage'); advisorsView(selId); });
    });
    searchBind('#advq', st, 'q', function () { advisorsView(selId); });
  }

  /* ── 지도 (카카오맵) ── */
  var MAPST = { sec: 'ALL', q: '', sel: '', own: '', fitNext: false };
  function mapView(selId, ownArg) {
    var st = MAPST;
    var explicit = !!selId;
    if (selId) st.sel = selId;
    if (ownArg !== undefined) st.own = ownArg || '';
    var base = PROPS.filter(function (p) {
      if (st.sec !== 'ALL' && p.sec !== st.sec) return false;
      if (st.own && p.owner !== st.own) return false;
      return pass(st.q, [p.name, p.where, p.region, p.owner]);
    });
    var list = base.filter(function (p) { return p.lat && p.lng; });
    var missing = base.filter(function (p) { return !(p.lat && p.lng); });
    var sel = PROPS.filter(function (p) { return p.id === st.sel; })[0] || list[0] || null;
    var q = sel ? ((sel.where || sel.region || '') + ' ' + sel.name) : '서울';
    var ownList = {};
    PROPS.forEach(function (p) { if (p.lat && p.lng) ownList[p.owner] = (ownList[p.owner] || 0) + 1; });
    var ownKeys = Object.keys(ownList).sort(function (a, b) { return ownList[b] - ownList[a] || col.compare(a, b); });
    var grade = {};
    list.forEach(function (p) { grade[p.cg] = (grade[p.cg] || 0) + 1; });

    var h = '<div class="phead"><div><h1>지도</h1>' +
      '<p class="lead">물건을 지도에서 바로 봅니다. 왼쪽 목록이나 마커를 누르면 그 자리로 이동하고, 물건 상세·카카오맵으로 이어집니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(COMETA.asOf || META.asof || '-') + '<br>좌표 ' + nf.format(coordN()) + '건 · 미확보 ' + nf.format(noCoordN()) + '건</div></div>';
    h += '<div class="tools"><div class="chips">' +
      [{ v: 'ALL', label: '전체' }].concat(SECS.map(function (x) { return { v: x, label: x }; })).map(function (c) {
        return '<button type="button" class="chip' + (st.sec === c.v ? ' on' : '') + '" data-mapsec="' + esc(c.v) + '">' + esc(c.label) + '</button>';
      }).join('') + '</div>' +
      '<select id="mapOwn"><option value="">운용사 전체</option>' + ownKeys.map(function (k) {
        return '<option value="' + esc(k) + '"' + (st.own === k ? ' selected' : '') + '>' + esc(ownLabel(k)) + ' (' + ownList[k] + ')</option>';
      }).join('') + '</select>' +
      '<input type="search" id="mapq" placeholder="물건명·위치·운용사 검색" value="' + esc(st.q) + '">' +
      '<span class="cnt">지도 ' + nf.format(list.length) + '건' + (missing.length ? ' · 좌표 미확보 ' + nf.format(missing.length) + '건' : '') + '</span></div>';
    if (st.own) h += '<div class="tools"><span class="cnt">운용사 <b>' + esc(ownLabel(st.own)) + '</b> 물건만 보고 있습니다.</span><button class="btn sm" type="button" id="mapOwnClear">전체 운용사</button></div>';

    h += '<div class="mapgrid"><div class="maplist">' + list.slice(0, 300).map(function (p) {
      return '<button type="button" class="maprow' + (sel && p.id === sel.id ? ' on' : '') + '" data-mapsel="' + esc(p.id) + '">' +
        secTag(p.sec) + '<span class="nm">' + esc(p.name) + '</span><span class="mt">' + esc(p.where || p.region || '-') + ' · ' + esc(p.owner) + '</span>' +
        '<span class="cg">' + esc(p.cg) + '</span></button>';
    }).join('') + (missing.length ? missing.map(function (p) {
      return '<button type="button" class="maprow no" data-mapsel="' + esc(p.id) + '">' +
        secTag(p.sec) + '<span class="nm">' + esc(p.name) + '</span><span class="mt">' + esc(p.where || p.region || '-') + ' · ' + esc(p.owner) + '</span>' +
        '<span class="cg no">좌표 미확보</span></button>';
    }).join('') : '') + '</div><div class="mapbox">' +
      (sel ? '<div class="maphead"><b>' + esc(sel.name) + '</b><span>' + esc(sel.where || sel.region || '-') + '</span>' +
        '<span class="cgh">좌표 ' + esc(sel.cg || '미확보') + (sel.cp && sel.cp !== sel.cg ? ' (' + esc(sel.cp) + ')' : '') + '</span>' +
        '<a class="lnk" href="#/asset/' + esc(sel.id) + '">물건 상세 →</a>' +
        '<a class="lnk" target="_blank" rel="noopener" href="https://map.kakao.com/?q=' + encodeURIComponent(q) + '">카카오맵에서 보기 →</a></div>' : '') +
      '<div class="kmap" id="kmap"><div class="kmap-load">지도를 불러오는 중입니다…</div></div>' +
      '<div class="kmapbar"><div class="lg">' + SECS.map(function (s) {
        return '<span><i style="background:' + ((window.JKMap && JKMap.colors[s]) || '#0f4c81') + '"></i>' + esc(s) + ' ' + nf.format(list.filter(function (p) { return p.sec === s; }).length) + '</span>';
      }).join('') + '</div><span class="kmap-cap"></span><button class="btn sm" type="button" id="mapType">' +
      ((window.JKMap && JKMap.type && JKMap.type() === 'HYBRID') ? '일반지도' : '위성지도') + '</button><button class="btn sm" type="button" id="mapFit">전체 보기</button></div>' +
      '<p class="kv-note">마커는 자산 DB에 등록된 좌표에 찍습니다. 좌표 등급은 ' + Object.keys(grade).sort(function (a, b) { return grade[b] - grade[a]; }).map(function (k) { return esc(k) + ' ' + grade[k]; }).join(' · ') +
      '입니다. 같은 자리에 여러 건이 있으면 숫자로 묶어 보여 줍니다. 좌표 미확보 ' + nf.format(missing.length) + '건은 목록 아래쪽에 회색으로 두었습니다.</p>' +
      '</div></div>';
    if (missing.length) {
      h += '<details class="block"><summary>좌표 미확보 ' + missing.length + '건 — 주소만 확인된 물건</summary>' +
        '<p class="hint">주소·지번으로 위치를 확인할 수 있지만 자산 DB에 좌표가 없습니다. 추정 좌표를 넣지 않았습니다.</p>' +
        '<div class="tablewrap"><table><thead><tr><th>용도</th><th>물건</th><th>위치</th><th>운용사</th><th>이유</th></tr></thead><tbody>' +
        missing.map(function (p) {
          return '<tr class="row" data-kind="asset" data-id="' + esc(p.id) + '"><td>' + secTag(p.sec) + '</td><td class="nm">' + esc(p.name) + '</td>' +
            '<td class="tx">' + esc(p.where || p.region || '-') + '</td><td>' + esc(p.owner) + '</td><td class="tx">' +
            esc(/2개|3곳|3개동|포트폴리오|일대|외 \d/.test(p.name) ? '여러 자산 묶음 — 대표 좌표 없음' : '좌표 미등록') + '</td></tr>';
        }).join('') + '</tbody></table></div></details>';
    }
    view.innerHTML = h;
    var host = $('#kmap');
    var fitNow = !!st.fitNext; st.fitNext = false;
    if (host && window.JKMap) {
      window.JKMap.render(host, {
        items: list, selectedId: explicit && sel && sel.lat ? sel.id : '', fit: fitNow,
        onSelect: function (id) { st.sel = id; mapView(id); }
      });
    } else if (host) {
      host.innerHTML = '<div class="kmap-fail"><b>지도 모듈을 불러오지 못했습니다.</b><span>목록·물건 상세는 그대로 쓸 수 있습니다.</span></div>';
    }
    document.querySelectorAll('[data-mapsec]').forEach(function (b) {
      b.addEventListener('click', function () { st.sec = b.getAttribute('data-mapsec'); st.fitNext = true; mapView(); });
    });
    document.querySelectorAll('[data-mapsel]').forEach(function (b) {
      b.addEventListener('click', function () { var id = b.getAttribute('data-mapsel'); st.sel = id; mapView(id); });
    });
    var os = $('#mapOwn');
    if (os) os.addEventListener('change', function () { st.own = os.value; st.fitNext = true; mapView(); });
    var oc = $('#mapOwnClear');
    if (oc) oc.addEventListener('click', function () { st.own = ''; st.fitNext = true; mapView(); });
    var fb = $('#mapFit');
    if (fb) fb.addEventListener('click', function () { if (window.JKMap) window.JKMap.fit(); });
    var tb = $('#mapType');
    if (tb) tb.addEventListener('click', function () {
      if (!window.JKMap) return;
      var next = window.JKMap.type() === 'HYBRID' ? 'ROADMAP' : 'HYBRID';
      window.JKMap.setType(next);
      tb.textContent = next === 'HYBRID' ? '일반지도' : '위성지도';
    });
    searchBind('#mapq', st, 'q', function () { st.fitNext = true; mapView(); });
  }
  /* ── 라우팅 ── */
  function route() {
    closeDrawer();
    var h = (location.hash || '#/').replace(/^#\/?/, '').split('?')[0];
    var parts = h.split('/');
    var cur = { '': 'home', 'assets': 'assets', 'log': 'assets', 'hotel': 'assets', 'market': 'market', 'owners': 'customers', 'si': 'customers', 'customers': 'customers', 'dc': 'assets', 'plan': 'plan', 'meeting': 'meeting', 'co': 'customers', 'asset': 'assets', 'advisors': 'advisors', 'map': 'map' }[parts[0]] || 'home';
    $('#nav').innerHTML = navHTML(cur);
    $('#who').innerHTML = isTeam() ? '<span class="badge b-team">팀 열람</span>' : '<span class="badge b-own">관리자</span>';
    if (tickerTimer) { clearInterval(tickerTimer); tickerTimer = null; }
    if (parts[0] === 'asset' && parts[1]) { assetsView(); openDrawer('asset', parts[1]); return; }
    if (parts[0] === 'log') { assetsView('물류'); if (parts[1]) openDrawer('log', parts[1]); return; }
    if (parts[0] === 'hotel') { assetsView('호텔'); if (parts[1]) openDrawer('asset', parts[1]); return; }
    if (parts[0] === 'dc') { assetsView('데이터센터'); return; }
    if (parts[0] === 'assets' && parts[1]) { document.title = '물건 · JK 캐피탈마켓'; assetsView(decodeURIComponent(parts[1])); return; }
    if (cur === 'assets') { document.title = '물건 · JK 캐피탈마켓'; assetsView(); }
    else if (parts[0] === 'owners') { customersView('amc'); }
    else if (parts[0] === 'si') { customersView('si'); }
    else if (cur === 'customers') { customersView(parts[1]); }
    else if (cur === 'advisors') { document.title = '자문사 · JK 캐피탈마켓'; advisorsView(parts[1]); }
    else if (cur === 'map') {
      document.title = '지도 · JK 캐피탈마켓';
      if (parts[1] === 'own' && parts[2]) mapView('', decodeURIComponent(parts[2]));
      else mapView(parts[1]);
    }
    else if (cur === 'hotel') { document.title = '호텔 · JK 캐피탈마켓'; hotelView(); }
    else if (cur === 'market') { document.title = '시장분석 · JK 캐피탈마켓'; marketView(); }
    else if (cur === 'owners') { document.title = 'AMC·담당자 · JK 캐피탈마켓'; ownersView(); }
    else if (cur === 'si') { document.title = 'SI 고객 · JK 캐피탈마켓'; siView(); }
    else if (cur === 'co') { document.title = '기업 상세 · JK 캐피탈마켓'; companyView(parts[1]); }
    else if (cur === 'dc') { document.title = '데이터센터 · JK 캐피탈마켓'; dcView(); }
    else if (cur === 'meeting') { document.title = '회의 · JK 캐피탈마켓'; meetingView(); }
    else if (cur === 'plan') { document.title = '2027 사업계획 · JK 캐피탈마켓'; planView(); }
    else { document.title = 'JK 캐피탈마켓'; homeView(); }
    window.scrollTo(0, 0);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var fa = $('#footAsof');
    if (fa && META.asof) fa.textContent = META.asof.replace(/-/g, '.');
    window.addEventListener('hashchange', route);
    document.body.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { closeDrawer(); return; }
      var mg = e.target.closest('[data-mapgo]');
      if (mg) {
        e.preventDefault(); e.stopPropagation();
        location.hash = '#/map/' + mg.getAttribute('data-mapgo');
        return;
      }
      var pb = e.target.closest('[data-pin]');
      if (pb) {
        e.preventDefault(); e.stopPropagation();
        var pid = pb.getAttribute('data-pin');
        if (pinned('asset', pid)) delete ST.pin['asset:' + pid];
        else ST.pin['asset:' + pid] = { at: nowStr() };
        save();
        var y = window.scrollY, cur = currentDrawer;
        route();
        window.scrollTo(0, y);
        if (cur) openDrawer(cur.kind, cur.id);
        return;
      }
      var cm2 = e.target.closest('[data-ctmail]');
      if (cm2) {
        e.preventDefault(); e.stopPropagation();
        var ow = cm2.getAttribute('data-ctmail'), who = cm2.getAttribute('data-ctwho');
        var addr = window.prompt(esc(who) + ' 님의 회사 메일 주소', '');
        if (!addr || !addr.trim()) return;
        ST.contacts[ow + ':' + who] = ST.contacts[ow + ':' + who] || {};
        ST.contacts[ow + ':' + who].email = addr.trim();
        save();
        if (currentDrawer) openDrawer(currentDrawer.kind, currentDrawer.id);
        return;
      }
      var cf = e.target.closest('[data-cf]');
      if (cf) {
        var n = ($('#cf-n') || {}).value || '';
        if (!n.trim()) { var nn = $('#cf-n'); if (nn) nn.focus(); return; }
        var kk = cf.getAttribute('data-cf') + ':' + cf.getAttribute('data-cfk') + ':list';
        ST.contacts[kk] = (ST.contacts[kk] || []).concat([{ n: n.trim(), t: ($('#cf-t') || {}).value || '', e: ($('#cf-e') || {}).value || '', p: ($('#cf-p') || {}).value || '' }]);
        save();
        var cl = $('#cfList'); if (cl) cl.innerHTML = contactListHTML(cf.getAttribute('data-cf'), cf.getAttribute('data-cfk'));
        return;
      }
      if (e.target.closest('a')) return;
      var r = e.target.closest('[data-kind]');
      if (r) { openDrawer(r.getAttribute('data-kind'), r.getAttribute('data-id')); return; }
      var tc = e.target.closest('[data-tap]');
      if (tc) {
        var tv = tc.getAttribute('data-tap');
        Object.keys(ST.f).forEach(function (k) { ST.f[k].tap = tv; });
        var yy = window.scrollY; route(); window.scrollTo(0, yy); return;
      }
      var yc = e.target.closest('[data-year]');
      if (yc) { setYear(yc.getAttribute('data-year')); return; }
      var ar = e.target.closest('[data-art]');
      if (ar) { openArticle(Number(ar.getAttribute('data-art'))); }
    });
    var mask = $('#mask'); if (mask) mask.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });
    route();
  });
})();
