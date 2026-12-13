/* JK 캐피탈마켓 — 화면 스크립트 (2026-12-12 2차) */
(function () {
  'use strict';
  var D = window.JKCM || {};
  var A = D.assets || [], REFS = D.refs || [], LOG = D.logistics || [], OW = D.owners || [], DC = D.dc || [],
      SI = D.si || [], GT = D.gtree || [], PLAN = D.plan || [], OPP = D.opps || [],
      AG = D.agenda || [], MARKET = D.market || [], NOTES = D.notes || [], META = D.meta || {},
      CNT = D.counts || {}, CM = META.cm || {}, PROJ = D.cmProjects || [];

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
  var MK = A.filter(function (a) { return a.mk; });
  var EX = A.filter(function (a) { return !a.mk; });

  /* ── 상태 저장: 준오님 화면(브라우저) 로컬 ── */
  var SKEY = 'jkcm:state:v2';
  var ST = (function () { try { return JSON.parse(localStorage.getItem(SKEY) || '{}'); } catch (e) { return {}; } })();
  ST.pub = ST.pub || {}; ST.st = ST.st || {}; ST.log = ST.log || {}; ST.pin = ST.pin || {};
  function save() { try { localStorage.setItem(SKEY, JSON.stringify(ST)); } catch (e) {} }
  function isTeam() { return /(\?|&)view=team/.test(location.search); }
  function isPub(kind, id, dflt) {
    var v = ST.pub[kind + ':' + id];
    return v === undefined ? !!dflt : !!v;
  }
  function statusOf(kind, id, dflt) { return ST.st[kind + ':' + id] || dflt || '진행중'; }
  function pinned(kind, id) { return ST.pin[kind + ':' + id]; }

  var NAV = [
    { k: 'assets', label: '물건', n: MK.length },
    { k: 'log', label: '물류', n: LOG.length },
    { k: 'market', label: '시장분석', n: (window.MarketAnalytics ? window.MarketAnalytics.counts().comps : 0) },
    { k: 'owners', label: 'AMC·담당자', n: OW.length },
    { k: 'si', label: 'SI 고객', n: SI.length },
    { k: 'dc', label: 'DC', n: DC.length },
    { k: 'meeting', label: '회의', n: (AG ? AG.length : 0) },
    { k: 'plan', label: '2027 사업계획', n: PLAN.length }
  ];

  function navHTML(cur) {
    return '<a href="#/" class="' + (cur === 'home' ? 'on' : '') + '">홈</a>' + NAV.map(function (t) {
      return '<a href="#/' + t.k + '" class="' + (cur === t.k ? 'on' : '') + '">' + t.label +
        '<span class="n">' + nf.format(t.n) + '</span></a>';
    }).join('');
  }
  function tag(cls, txt) { return '<span class="tag ' + cls + '">' + esc(txt) + '</span>'; }
  function secTag(sec) { return tag({ '오피스': 'off', '물류': 'log', '호텔': 'hot' }[sec] || '', sec); }
  function ck(on) { return on ? '<span class="ck">✓</span>' : '<span class="ck no">·</span>'; }
  function chips(list, cur, attr) {
    return list.map(function (c) {
      return '<button type="button" class="chip ' + (cur === c.v ? 'on' : '') + '" data-' + attr + '="' + esc(c.v) + '">' +
        esc(c.label) + (c.n != null ? '<span class="n">' + nf.format(c.n) + '</span>' : '') + '</button>';
    }).join('');
  }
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
        if (st.key === k) st.dir = -st.dir; else { st.key = k; st.dir = 1; }
        redraw();
      });
    });
    var q = $('#q');
    if (q) {
      var timer;
      q.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          st.q = q.value.trim(); st.limit = 200; redraw();
          var n = $('#q'); if (n) { n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (e) {} }
        }, 200);
      });
    }
    var mb = $('#moreBtn');
    if (mb) mb.addEventListener('click', function () { st.limit += 300; var y = window.scrollY; redraw(); window.scrollTo(0, y); });
  }
  function bindChips(attr, st, key, redraw) {
    document.querySelectorAll('.chip[data-' + attr + ']').forEach(function (b) {
      b.addEventListener('click', function () { st[key] = b.getAttribute('data-' + attr); st.limit = 200; redraw(); });
    });
  }
  function statusBadge(kind, id, dflt, pubDflt) {
    var s = statusOf(kind, id, dflt);
    var pub = isPub(kind, id, pubDflt);
    var h = '';
    if (!pub) h += '<span class="badge b-priv">미등록</span>';
    if (s === '보류') h += '<span class="badge b-hold">보류</span>';
    else if (s === '삭제') h += '<span class="badge b-del">삭제</span>';
    else if (s === '나 제외') h += '<span class="badge b-ex">나 제외</span>';
    else if (s === '진행중') h += '<span class="badge b-run">진행중</span>';
    else h += '<span class="badge b-ex">' + esc(s) + '</span>';
    return h;
  }

  /* ── 물건 행 ── */
  function assetRows(rows, withCheck) {
    return rows.map(function (a) {
      return '<tr class="row" data-kind="asset" data-id="' + esc(a.id) + '">' +
        '<td>' + secTag(a.sec) + '</td>' +
        '<td class="nm">' + esc(a.name) + (a.why ? '<span class="sub">' + esc(a.why) + '</span>' : '') + '</td>' +
        '<td>' + esc(a.region || '-') + '</td><td>' + esc(a.owner || '미확인') + '</td>' +
        '<td>' + esc(a.mat || '미기재') + '</td><td class="num">' + (a.area ? num(a.area) : '-') + '</td>' +
        (withCheck ? '<td>' + ck(a.contact === 'yes') + '</td>' : '') +
        '<td class="tx">' + esc(a.note || '') + '</td></tr>';
    }).join('');
  }
  function assetCards(rows, withCheck) {
    return rows.map(function (a) {
      return '<div class="row" data-kind="asset" data-id="' + esc(a.id) + '"><div class="l1"><span class="t">' + esc(a.name) + '</span>' +
        (withCheck ? ck(a.contact === 'yes') : secTag(a.sec)) + '</div>' +
        '<div class="l2">' + esc(a.sec) + ' · ' + esc(a.region || '-') + ' · ' + esc(a.owner || '미확인') + '</div>' +
        '<div class="l3">만기 ' + esc(a.mat || '미기재') + (a.area ? ' · ' + num(a.area) + '평' : '') + '</div></div>';
    }).join('');
  }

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
        return '<div class="tk na">' + head + '<div class="v">시장지표 원본 미확보</div>' +
          '<div class="m">시계열 없음 · 거래사례 ' + nf.format(s.comps) + '건</div></div>';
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
    return '위 지표는 시장분석 탭과 같은 원본입니다. 호텔은 서울 전체 연간값만, 리테일·DC·골프는 시장지표 원본이 없어 거래사례만 둡니다(추정으로 채우지 않았습니다).' +
      (pub.length ? ' 공개 교차확인 — ' + String(MARKET[0].src || '').replace(' 코리아', '') + ': ' + pub.join(' / ') + '.' : '');
  }
  function homeView() {
    var contact = MK.filter(function (a) { return a.contact === 'yes'; }).length;
    var h = '<section class="hero"><p class="kicker">JK Capital Markets · ' + esc(META.asofLabel || '2026.12') + '</p>' +
      '<h1>JK 캐피탈마켓</h1>' +
      '<p class="purpose">' + esc(META.purpose || '') + '</p></section>';

    h += tickerHead() + '<section class="ticker" id="ticker" aria-label="시장 지표">' + marketTicker() +
      '</section><div class="tkbar"><div class="dots" id="dots"></div>' +
      '<span class="srcnote">' + esc(tickerNote()) + '</span></div>';

    h += '<div class="secs">' +
      secRow('#/assets', '물건', '2027 만기·매각', '우리가 영업해 볼 만기 도래 물건. 보유 AMC별로 묶어 보고, 물건을 누르면 매입가·취득시점·임대·만기까지 열립니다.', MK.length + '건') +
      secRow('#/log', '물류', '용도지역 확인', '물류 19건의 용도지역·지구·구역·법정 용적률을 토지이음에서 전수 확인한 목록. 물건을 누르면 지번·지목·면적·적용 용적률까지 열립니다.', LOG.length + '건') +
      secRow('#/owners', 'AMC·담당자', '운용사', '미팅에서 “지금 갖고 계신 게 뭔데”에 바로 답하는 리스트. 운용사 하나를 열면 그 운용사 보유 물건이 나옵니다.', OW.length + '곳') +
      secRow('#/si', 'SI 고객', '기업 매입·이전 수요', '사옥·물류·DC를 직접 매입·이전하는 기업. 성장 산업 / 부동산 보유 많은 기업 / 승계 국면 세 축으로 봅니다.', SI.length + '개사') +
      secRow('#/dc', 'DC', '데이터센터·후보지', '수도권·지방 데이터센터와 개발·인허가 후보지. 거래 진행·완료 건은 따로 표시합니다.', DC.length + '건') +
      secRow('#/plan', '2027 사업계획', '진행 점검', '팀워크샵 2027 사업계획 실행 과제와 최근 진행. 화요일 팀장회의 보고용.', PLAN.length + '과제') +
      '</div>';

    h += '<div class="block"><h2>기준일 요약</h2><p class="hint">물건과 AMC는 같은 모집단을 다르게 본 것입니다.</p>' +
      '<div class="sumline"><div><b>' + nf.format(MK.length) + '</b>영업 대상 물건</div>' +
      '<div><b>' + nf.format(contact) + '</b>매도인 접점 확인</div>' +
      '<div><b>' + nf.format((CNT.asset || 0)) + '</b>부동산 보유 많은 기업</div>' +
      '<div><b>' + nf.format((CNT.contact || 0)) + '</b>SI 컨택 확인</div>' +
      '<div><b>' + nf.format((CNT.ownerContacts || 0)) + '</b>AM 담당자</div>' +
      '<div><b>' + nf.format((CNT.fin || 0)) + '</b>재무 확인 기업</div>' +
      '<div><b>' + nf.format((META.expected && META.expected.total) || 0) + '</b>2027 만기 예상(리스트 ' + nf.format((META.expected && META.expected.list) || 0) + ')</div></div>' +
      '<p class="basis"><b>산출 기준</b> 통합 물건 DB 2026-12-13, 사내 2027 만기 물건 리스트 2026-12-13, 씨오파트너 2026-12-12, CM 공용폴더 담당자 2026-12-13. SI 모집단은 통합 DB 기업 고객 중 SI·대기업과 물류 화주·임차이고, 자금 출자자(블라인드 펀드·LP)는 기본 목록에서 뺐습니다. 담당자는 이름·직급·부서·역할만 싣고 연락처는 넣지 않았습니다.</p></div>';

    if (NOTES.length) {
      h += '<div class="block"><h2>확인 중인 시장 건</h2><p class="hint">매각·양도가 확인됐거나 확인이 필요한 건입니다.</p><div class="notes">' + NOTES.map(noteRow).join('') + '</div></div>';
    }
    view.innerHTML = h;
    startTicker();
  }
  function noteRow(n) {
    return '<div class="note-row"><div class="dt">' + esc(n.date || '') + '</div><div><b>' + esc(n.name) + '</b> — ' + esc(n.status) +
      '<span class="src">' + esc(n.src) + '</span></div></div>';
  }
  function secRow(href, nm, en, ds, ct) {
    var digits = (ct.match(/[\d,]+/) || ['0'])[0];
    var rest = ct.replace(/[\d,]+/, '');
    return '<a class="sec-row" href="' + href + '"><span class="nm">' + esc(nm) + '<span>' + esc(en) + '</span></span>' +
      '<span class="ds">' + esc(ds) + '</span><span class="ct"><b>' + esc(digits) + '</b>' + esc(rest) + '</span><span class="go">→</span></a>';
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

  /* ── 시장분석 (딜브릿지 공통 모듈 — assets/market/) ── */
  function marketView() {
    var M = window.MarketAnalytics;
    var meta = (M && M.meta) ? M.meta() : {};
    var c = marketCounts();
    var h = '<div class="phead"><div><p class="k">Market · 시장분석·사례</p><h1>시장분석</h1>' +
      '<p class="lead">섹터별 시장 추이 — 권역별 공실률·평당 임대료·관리비·Cap rate·분기 거래규모와 거래사례 ' + nf.format(c.comps) +
      '건입니다. 딜브릿지와 <b>같은 모듈·같은 데이터</b>로 그립니다. 딜브릿지 시장분석이 바뀌면 <code>scripts/sync_from_dealbridge.sh</code> 한 번으로 이 화면도 같이 바뀝니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(meta.asOf || '-') + '<br>딜브릿지 공통 모듈 ' + esc(M ? M.version : '-') + '</div></div>';
    h += '<p class="basis"><b>공개 원칙</b> 매도인·매수인 실명, Cap rate 개별값, 평당 임대료·NOC·렌트프리·대출금리는 이 화면에 넣지 않았습니다(권한자에게만 서버 경유로 내려가는 구조). 값이 없는 칸은 <b>미공개</b>이고 추정으로 채우지 않았습니다.</p>';
    if (M && M.source) {
      h += '<p class="basis"><b>동기화</b> 딜브릿지 시장분석 원본 · 커밋 <code>' + esc(String(M.source.commit || '').slice(0, 7)) +
        '</code> · 모듈 ' + esc(M.version) + ' (' + esc(M.schema) + ') — 이 화면은 손으로 고치지 않고 <code>scripts/sync_from_dealbridge.sh</code>로 받아옵니다.</p>';
    }
    h += '<div class="mk-root" id="mkHost"></div>';
    view.innerHTML = h;
    var host = $('#mkHost');
    if (!M) { host.innerHTML = '<div class="empty">시장분석 모듈을 불러오지 못했습니다. 새로고침해 주세요.</div>'; return; }
    try { M.render(host, { head: false }); }
    catch (e) { host.innerHTML = '<div class="empty">시장분석 화면을 그리지 못했습니다.</div>'; }
  }

  /* ── 물건 ── */
  var SA = { q: '', key: 'area', dir: -1, limit: 200 };
  function assetsView() {
    var st = SA;
    var ranked = MK.slice().sort(function (a, b) {
      if ((b.contact === 'yes') !== (a.contact === 'yes')) return (b.contact === 'yes') ? 1 : -1;
      return (Number(b.area) || 0) - (Number(a.area) || 0);
    });
    var pinnedList = MK.filter(function (a) { return pinned('asset', a.id); });
    var pid = {}; pinnedList.forEach(function (a) { pid[a.id] = 1; });
    var top = ranked.filter(function (a) { return !pid[a.id]; }).slice(0, 12);
    var rest = ranked.filter(function (a) { return !pid[a.id]; }).slice(12);
    var q = st.q;
    var f = function (a) { return pass(q, [a.name, a.region, a.owner, a.note, a.mat]); };
    var topList = top.filter(f), restList = rest.filter(f), exList = EX.filter(f);

    var h = '<div class="phead"><div><p class="k">Sell side · 영업 대상</p><h1>물건</h1>' +
      '<p class="lead">2027년 만기 도래·매각 예정 물건 중 자문사가 정해지지 않아 우리가 영업해 볼 수 있는 건입니다. 매도인 접점이 확인된 건부터 위에 놓았습니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(META.asof || '2026-12-11') + '<br>통합 물건 DB</div></div>';

    h += '<div class="sumline"><div><b>' + nf.format(A.length) + '</b>모집단</div>' +
      '<div><b>' + nf.format(MK.length) + '</b>영업 대상</div>' +
      '<div><b>' + nf.format(topList.length) + '</b>상위(접점 확인)</div>' +
      '<div class="ex"><b>' + nf.format(EX.length) + '</b>제외(진행·철회)</div>' +
      '<div><b>' + nf.format(CNT.cap || 0) + '</b>자본구조 확인</div></div>' +
      '<p class="basis"><b>자본구조 등급</b> A 공시 ' + nf.format(CNT.capA || 0) + ' · B 보도 2차 ' + nf.format(CNT.capB || 0) +
      ' · C 추정 ' + nf.format(CNT.capC || 0) + ' · X 미확인 ' + nf.format(CNT.capX || 0) +
      '. C·X는 추정·미확인 값이라 그대로 인용하지 말고 출처를 함께 봅니다.</p>';
    h += '<p class="basis"><b>제외</b> ' + (EX.length ? EX.map(function (a) { return esc(a.name) + '(' + esc(a.why) + ')'; }).join(' · ') : '없음') +
      ' · <b>별도</b> 2027년 준공·개관 ' + REFS.length + '건은 만기 도래가 아니어서 아래에 따로 두었습니다.</p>';

    h += '<div class="tools"><input type="search" id="q" placeholder="물건명·권역·매도인 검색" value="' + esc(q) + '">' +
      '<span class="sp"></span><span class="cnt">상위 ' + nf.format(topList.length) + ' · 후순위 ' + nf.format(restList.length) + '</span></div>';

    if (pinnedList.length) {
      h += '<div class="block" style="margin-top:0"><h2>지정 ' + pinnedList.length + '건</h2><p class="hint">타겟으로 지정한 건입니다. 지정 시각이 남습니다.</p>' +
        table(pinnedList, th('sec', '용도', '', st) + th('name', '물건', '', st) + th('region', '위치', '', st) + th('owner', '매도인', '', st) +
          th('mat', '만기', '', st) + th('area', '면적(평)', 'num', st) + '<th>지정</th><th>확인된 사실</th>',
          function (rows) { return assetRows(rows, true); }, function (a) { return assetCards([a], true); },
          { limit: 200, key: 'area', dir: -1 }, '') + '</div>';
    }

    h += '<div class="block" style="margin-top:0"><h2>지금 메시지를 넣을 수 있는 건</h2>' +
      '<p class="hint">매도인 접점이 확인된 건을 규모 순으로 올렸습니다. 행을 누르면 매입가·취득시점·임대·만기가 열립니다.</p>' +
      table(topList, th('sec', '용도', '', st) + th('name', '물건', '', st) + th('region', '위치', '', st) + th('owner', '매도인', '', st) +
        th('mat', '만기', '', st) + th('area', '면적(평)', 'num', st) + '<th>컨택</th><th>확인된 사실</th>',
        function (rows) { return assetRows(rows, true); }, function (a) { return assetCards([a], true); }, st, '접점이 확인된 건이 없습니다.') + '</div>';

    if (restList.length) {
      h += '<details class="block"><summary>후순위 — 접점·규모가 뒤인 ' + restList.length + '건 더 보기</summary>' +
        table(restList, th('sec', '용도', '', st) + th('name', '물건', '', st) + th('region', '위치', '', st) + th('owner', '매도인', '', st) +
          th('mat', '만기', '', st) + th('area', '면적(평)', 'num', st) + '<th>컨택</th><th>확인된 사실</th>',
          function (rows) { return assetRows(rows, true); }, function (a) { return assetCards([a], true); }, st) + '</details>';
    }

    /* AMC별 묶음 */
    var byOwner = {};
    MK.forEach(function (a) { (byOwner[a.owner || '미확인'] = byOwner[a.owner || '미확인'] || []).push(a); });
    var okeys = Object.keys(byOwner).sort(function (x, y) { return byOwner[y].length - byOwner[x].length; });
    h += '<div class="block"><h2>AMC별 보유·만기 도래 물건</h2><p class="hint">미팅에서 “지금 갖고 계신 게 뭔데”라고 물으면 이 묶음이 바로 답입니다. 운용사 이름을 누르면 그 운용사 화면이 열립니다.</p>' +
      '<div class="notes">' + okeys.map(function (k) {
        return '<div class="note-row"><div class="dt"><a href="#/owners" class="lnk">' + esc(k) + '</a></div><div><b>' + byOwner[k].length + '건</b> — ' +
          byOwner[k].map(function (a) { return '<a href="#/asset/' + esc(a.id) + '" class="lnk">' + esc(a.name) + '</a>'; }).join(' · ') + '</div></div>';
      }).join('') + '</div></div>';

    h += '<div class="block"><h2>제외 — 거래 진행·매각 철회 ' + exList.length + '건</h2>' +
      '<p class="hint">자문사가 정해져 진행 중이거나 매각을 철회한 건이라 영업 대상 집계에서 뺐습니다.</p>' +
      table(exList, th('sec', '용도', '', st) + th('name', '물건', '', st) + th('region', '위치', '', st) + th('owner', '매도인', '', st) +
        th('mat', '만기', '', st) + th('area', '면적(평)', 'num', st) + '<th>확인된 사실</th>',
        function (rows) { return assetRows(rows, false); }, function (a) { return assetCards([a], false); }, st) + '</div>';

    h += '<div class="block"><h2>참고 — 2027년 준공·개관 ' + REFS.length + '건</h2><p class="hint">만기 도래 건이 아니어서 집계에서 뺐습니다.</p>' +
      '<div class="tablewrap"><table><thead><tr><th>용도</th><th>물건</th><th>위치</th><th>일정</th><th>규모</th><th>보유·시행</th><th>확인된 사실</th></tr></thead><tbody>' +
      REFS.map(function (a) {
        return '<tr class="row" data-kind="asset" data-id="' + esc(a.id) + '"><td>' + secTag(a.sec) + '</td><td class="nm">' + esc(a.name) + '</td>' +
          '<td>' + esc(a.region || '-') + '</td><td>' + esc(a.sched || '-') + '</td><td class="tx">' + esc(a.scale || '-') + '</td>' +
          '<td>' + esc(a.owner || '미확인') + '</td><td class="tx">' + esc(a.note || '') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';

    if (NOTES.length) {
      h += '<div class="block"><h2>확인 중인 시장 건</h2><div class="notes">' + NOTES.map(noteRow).join('') + '</div></div>';
    }
    h += '<p class="footnote">면적은 매각면적·연면적 표기를 그대로 쓴 값입니다. 비어 있는 칸은 소스에 값이 없는 항목입니다. 예상 매각가는 실거래·감정가·주변 거래·캡레이트 근거가 없어 ‘추정 불가’로 두었습니다.</p>';
    view.innerHTML = h;
    bindTable(st, assetsView);
  }

  /* ── 물류 (용도지역 전수 확인) ── */
  var SL = { q: '', key: 'pyeong', dir: -1, limit: 200 };
  function logRows(rows) {
    return rows.map(function (x) {
      return '<tr class="row" data-kind="log" data-id="' + esc(x.id) + '">' +
        '<td>' + tag('log', x.zoneClass) + '</td>' +
        '<td class="nm">' + esc(x.name) + '</td>' +
        '<td class="tx jb">' + esc(x.jibun) + '</td>' +
        '<td>' + esc(x.zone) + (x.district ? '<span class="zsub">' + esc(x.district) + '</span>' : '') + '</td>' +
        '<td>' + esc(x.farLegal || '-') + '</td>' +
        '<td>' + esc(x.farApplied || '미확보') + '</td>' +
        '<td class="num">' + (x.pyeong ? num(x.pyeong) : '-') + '</td></tr>';
    }).join('');
  }
  function logCards(rows) {
    return rows.map(function (x) {
      return '<div class="row" data-kind="log" data-id="' + esc(x.id) + '"><div class="l1"><span class="t">' + esc(x.name) + '</span>' + tag('log', x.zoneClass) + '</div>' +
        '<div class="l2">' + esc(x.zone) + ' · ' + esc(x.region) + '</div>' +
        '<div class="l3">법정 ' + esc(x.farLegal || '-') + ' · 적용 ' + esc(x.farApplied || '미확보') + (x.pyeong ? ' · 대지 ' + num(x.pyeong) + '평' : '') + '</div></div>';
    }).join('');
  }
  function logisticsView() {
    var st = SL;
    var list = LOG.filter(function (x) { return pass(st.q, [x.name, x.jibun, x.zone, x.district, x.farLegal, x.farApplied, x.jimok]); });
    list = sortBy(list, st.key, st.dir, st.key === 'pyeong');
    var mg = LOG.filter(function (x) { return x.zoneClass === '관리지역'; }).length;
    var cy = LOG.length - mg;
    var far = LOG.filter(function (x) { return x.farApplied; }).length;
    var h = '<div class="phead"><div><p class="k">Logistics · 물류</p><h1>물류</h1>' +
      '<p class="lead">물류 19건의 용도지역·지구·구역·법정 용적률을 토지이음에서 전수 확인한 값입니다. 지번·지목·면적·적용 용적률은 함께 확인된 값만 실었고, 확인되지 않은 칸은 ‘미확보’로 두었습니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(META.asof || '2026-12-13') + '<br>토지이음 확인</div></div>';
    h += '<div class="sumline"><div><b>' + nf.format(LOG.length) + '</b>물류</div>' +
      '<div><b>' + nf.format(mg) + '</b>관리지역</div>' +
      '<div><b>' + nf.format(cy) + '</b>도시지역</div>' +
      '<div><b>' + nf.format(far) + '</b>적용 용적률 확인</div></div>';
    h += '<div class="tools"><input type="search" id="q" placeholder="물건명·지번·용도지역 검색" value="' + esc(st.q) + '">' +
      '<span class="sp"></span><span class="cnt">' + nf.format(list.length) + '건</span></div>';
    h += table(list, th('zoneClass', '구분', '', st) + th('name', '물건', '', st) + th('jibun', '지번', '', st) +
      th('zone', '용도지역', '', st) + th('farLegal', '법정 용적률', '', st) +
      th('farApplied', '적용 용적률', '', st) + th('pyeong', '대지면적(평)', 'num', st),
      function (rows) { return logRows(rows); }, function (a) { return logCards([a]); }, st, '조건에 맞는 물건이 없습니다.');
    h += '<p class="footnote">법정 용적률은 해당 용도지역의 법정 상한, 적용 용적률은 자산별로 확인된 실제 적용값입니다. 면적은 토지이음 필지면적·대지면적과 공시·보도 표기를 그대로 옮겼습니다. 확인되지 않은 값은 비워 두었습니다.</p>';
    view.innerHTML = h;
    bindTable(st, logisticsView);
  }

  /* ── AMC·담당자 ── */
  function ctTable(list) {
    if (!list || !list.length) return '<p class="kv-note">미확보</p>';
    return '<div class="tablewrap"><table class="fin"><thead><tr><th>이름</th><th>직급·직책</th><th>부서</th><th>구분</th></tr></thead><tbody>' +
      list.map(function (x) {
        return '<tr><td>' + esc(x.n) + '</td><td>' + esc(x.t || '-') + '</td><td>' + esc(x.dept || '-') + '</td><td>' + esc(x.typ || '-') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function ctPreview(o, n) {
    var l = (o.cts || []);
    return l.slice(0, n).map(function (x) { return x.n + (x.t ? ' ' + x.t : ''); }).join(', ') + (l.length > n ? ' 외' : '');
  }
  function projLine(p) {
    return '<b>' + esc(p.deal) + '</b> · ' + esc(p.pm || 'PM 미기재') + (p.status ? ' · ' + esc(p.status) : '');
  }
  var SO = { q: '', key: 'mkcnt', dir: -1, limit: 200 };
  function ownersView() {
    var st = SO;
    var list = OW.filter(function (o) { return pass(st.q, [o.n, o.type, o.assets.join(' ')]); });
    list = sortBy(list, st.key, st.dir, true);
    var h = '<div class="phead"><div><p class="k">Sell side · AMC·운용 담당</p><h1>AMC·담당자</h1>' +
      '<p class="lead">영업 우선 대상 ①운용사·AMC의 AM·운용 담당입니다. 운용사 하나를 누르면 그 운용사가 가진 2027 만기 물건과 제안할 수 있는 것이 함께 열립니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(META.asof || '2026-12-11') + '<br>통합 물건 DB</div></div>';
    h += '<div class="sumline"><div><b>' + nf.format(OW.length) + '</b>운용사</div>' +
      '<div><b>' + nf.format(OW.reduce(function (a, o) { return a + o.mkcnt; }, 0)) + '</b>대상 물건</div>' +
      '<div><b>' + nf.format(OW.filter(function (o) { return o.inBuyers === 'yes'; }).length) + '</b>기업 고객 명단 등록</div>' +
      '<div><b>' + nf.format(CNT.ownerContacts || 0) + '</b>AM·운용 담당자</div></div>';
    h += '<p class="basis"><b>제안할 수 있는 것</b> 매각 자문(만기 도래 자산) · 임차 자문(공실·재계약) · 매입 후보 소개(보유 물건의 매수 수요). <b>담당자</b>는 ' + nf.format(CNT.ownersWithCt || 0) + '개 운용사의 ' + nf.format(CNT.ownerContacts || 0) + '명을 CM 공용폴더 마케팅리스트(2026-11-26) 기준으로 이름·직급·부서만 실었습니다. 연락처는 화면에 싣지 않습니다.</p>';
    h += '<div class="tools"><input type="search" id="q" placeholder="운용사·유형·물건명 검색" value="' + esc(st.q) + '">' +
      '<span class="sp"></span><span class="cnt">' + nf.format(list.length) + '곳</span></div>';
    h += table(list, th('n', '운용사', '', st) + th('type', '유형', '', st) + th('mkcnt', '대상 물건', 'num', st) + '<th>보유 물건</th><th>기업 고객 명단</th><th>담당자</th>',
      function (rows) {
        return rows.map(function (o) {
          return '<tr class="row" data-kind="owner" data-id="' + esc(o.n) + '"><td class="nm">' + esc(o.n) + '</td>' +
            '<td>' + esc(o.type || '-') + '</td><td class="num">' + nf.format(o.mkcnt) + '</td>' +
            '<td class="tx">' + esc(o.assets.join(' · ')) + '</td>' +
            '<td>' + (o.inBuyers === 'yes' ? ck(true) + ' 등록' : tag('ex', '미등록')) + '</td>' +
            '<td class="tx">' + (o.ctn ? '<b>' + nf.format(o.ctn) + '명</b> <span class="sub" style="display:inline">' + esc(ctPreview(o, 3)) + '</span>' : tag('ex', '미확보')) +
            '<div>' + statusBadge('owner', o.n, '진행중') + '</div></td></tr>';
        }).join('');
      },
      function (o) {
        return '<div class="row" data-kind="owner" data-id="' + esc(o.n) + '"><div class="l1"><span class="t">' + esc(o.n) + '</span>' + (o.ctn ? tag('si', '담당자 ' + o.ctn + '명') : tag('ex', '담당자 미확보')) + '</div>' +
          '<div class="l2">' + esc(o.type || '-') + ' · 대상 ' + o.mkcnt + '건</div><div class="l3">' + esc(o.assets.join(' · ')) + (o.ctn ? ' · ' + esc(ctPreview(o, 2)) : '') + '</div></div>';
      }, st);
    h += '<p class="footnote">물건 행에서 매도인을 누르면 같은 내용이 열립니다. 담당자는 CM 공용폴더 마케팅리스트(2026-11-26)의 이름·직급·부서이고, 퇴사·이동 여부는 확인 전입니다. 전화·이메일은 싣지 않습니다.</p>';
    view.innerHTML = h;
    bindTable(st, ownersView);
  }

  /* ── SI 고객 ── */
  var SS = { axis: 'asset', g: 'ALL', q: '', list: 'ALL', listed: 'ALL', key: 'ast', dir: -1, limit: 200 };
  var SFL = { cat: 'ALL', only: 'ALL', q: '', key: 'ast', dir: -1, limit: 200 };
  function siName(c) { return '<a href="#/co/' + esc(c.id) + '" class="lnk">' + esc(c.name) + '</a>'; }
  function revLabel(c) { return c.rev != null ? nf.format(c.rev) + '억(' + c.revy + ')' : '미확보'; }
  function siRowHTML(rows, withStatus) {
    return rows.map(function (c) {
      return '<tr class="row" data-kind="co" data-id="' + esc(c.id) + '">' +
        '<td class="nm">' + esc(c.name) + (c.listed ? '<span class="sub">' + esc(c.listed) + '</span>' : '') + (c.dart ? '<span class="sub">DART 공시</span>' : '') + '</td>' +
        '<td>' + esc(c.ind || '미확보') + '</td>' +
        '<td class="num">' + esc(revLabel(c)) + '</td>' +
        '<td>' + esc(c.own || '미확보') + '</td>' +
        '<td class="tx">' + ((c.re && c.re.length) ? c.re.map(function (r) { return tag('rt', r); }).join(' ') : '미확보') + '</td>' +
        '<td class="tx">' + esc(c.case || '미확보') + '</td>' +
        '<td class="tx">' + esc(c.note || '미확보') + '</td>' +
        '<td>' + (c.ct ? esc(c.ct.n) + (c.ct.t ? ' <span class="sub">' + esc(c.ct.t) + '</span>' : '') + (c.cts && c.cts.length ? ' <span class="badge b-run">+' + c.cts.length + '</span>' : '') : tag('ex', '미확보')) + '</td>' +
        (withStatus ? '<td>' + statusBadge('si', c.id, '진행중') + '</td>' : '') + '</tr>';
    }).join('');
  }
  function siCards(rows, withStatus) {
    return rows.map(function (c) {
      return '<div class="row" data-kind="co" data-id="' + esc(c.id) + '"><div class="l1"><span class="t">' + esc(c.name) + '</span>' +
        (c.listed ? tag('si', c.listed) : '') + (c.dart ? tag('si', 'DART 공시') : '') + '</div>' +
        '<div class="l2">' + esc(c.ind || '미확보') + ' · 매출 ' + esc(revLabel(c)) + ' · ' + esc(c.own || '미확보') + '</div>' +
        '<div class="l3">' + esc((c.ct ? '컨택 ' + c.ct.n + (c.ct.t ? ' ' + c.ct.t : '') : '컨택 미확보')) + '</div></div>';
    }).join('');
  }
  function siView() {
    var st = SS;
    var q = st.q;
    var all = SI.filter(function (c) { return pass(q, [c.name, c.ind, c.case, c.note, c.ct ? c.ct.n : '', c.role]); });
    var axis = { asset: '부동산 보유 많은 기업', growth: '성장 산업', succ: '승계 국면' };
    var AC = CNT.asset || 0, GC = CNT.growth || 0, SC = CNT.succ || 0;

    var h = '<div class="phead"><div><p class="k">Buy side · SI 고객</p><h1>SI 고객</h1>' +
      '<p class="lead">기업이 사옥·물류·DC를 직접 매입·이전하는 수요입니다. 영업 우선 대상 ②SI. 세 축(성장 산업 / 부동산 보유 많은 기업 / 승계 국면)은 같은 항목 구조로 봅니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(META.asof || '2026-12-11') + '<br>통합 DB 기업 고객 · 씨오파트너</div></div>';

    h += '<div class="sumline"><div><b>' + nf.format(CNT.si || SI.length) + '</b>SI 고객 전체</div>' +
      '<div><b>' + nf.format(AC) + '</b>부동산 보유 많은 기업</div>' +
      '<div><b>' + nf.format(GC) + '</b>성장 산업</div>' +
      '<div><b>' + nf.format(SC) + '</b>승계 국면</div>' +
      '<div><b>' + nf.format(CNT.contact || 0) + '</b>컨택 확인</div></div>';
    h += '<p class="basis"><b>산출 기준</b> 통합 DB 기업 고객 중 <b>SI·대기업(' + nf.format(1082 - 461 + 5) + ')과 물류 화주·임차(461)</b>를 합친 ' + nf.format(CNT.si || SI.length) + '개사입니다. 자금 출자자(블라인드 펀드·LP·공제회)는 이 목록에서 뺐습니다. ' +
      '부동산 보유 많은 기업 = 총자산 5,000억 이상(2025, 씨오파트너·통합 DB) 또는 사옥·지분·투자 매입 이력이 있는 기업. 성장 산업 = 업종 기준(씨오파트너·DART 업종 표기). 승계 국면 = 2026-12-11 준오님 지정 4개사.</p>' +
      '<p class="basis"><b>우선 접촉</b> 전체 ' + nf.format(CNT.si || SI.length) + '개사 중 <b>우선 접촉 40개사</b>는 ‘컨택 확인 + 총자산 규모 상위’ 기준으로 뽑았습니다. 40개는 우선순위일 뿐 전체가 아니며, 아래 <b>전체 기업 목록</b>에서 검색·구분·상태 필터로 ' + nf.format(CNT.si || SI.length) + '개사를 끝까지 펼쳐 볼 수 있습니다.</p>';

    /* 지정 */
    var pinnedList = SI.filter(function (c) { return pinned('si', c.id); });
    var pinOnly = st.list === 'PIN';
    if (pinnedList.length) {
      h += '<div class="block" style="margin-top:0"><h2>지정 ' + pinnedList.length + '개사</h2><p class="hint">타겟으로 지정한 기업입니다. 지정 시각이 남습니다.</p>' +
        table(pinnedList, th('name', '기업명', '', st) + th('ind', '업종', '', st) + th('ast', '매출(기준연도)', 'num', st) + '<th>자가·임차</th><th>자산 성격</th><th>보유 부동산</th><th>매수·매각 움직임</th><th>컨택 포인트</th><th>상태</th>',
          function (r) { return siRowHTML(r, true); }, function (c) { return siCards([c], true); }, { limit: 200, key: 'ast', dir: -1 }) + '</div>';
    }

    h += '<div class="tools" style="margin-top:18px"><div class="chips">' +
      chips([{ v: 'asset', label: '부동산 보유 많은 기업', n: AC }, { v: 'growth', label: '성장 산업', n: GC }, { v: 'succ', label: '승계 국면', n: SC }], st.axis, 'axis') +
      '</div><span class="sp"></span>' +
      '<select id="listSel"><option value="ALL"' + (st.list === 'ALL' ? ' selected' : '') + '>목록: 축 전체</option>' +
      '<option value="PIN"' + (st.list === 'PIN' ? ' selected' : '') + '>지정한 것만</option>' +
      '<option value="CT"' + (st.list === 'CT' ? ' selected' : '') + '>컨택 확인만</option></select>' +
      '<span class="cnt">전체 ' + nf.format(SI.length) + '개사</span></div>';

    if (st.axis === 'growth') {
      h += '<div class="block" style="margin-top:0"><h2>성장 산업 — 업종</h2><p class="hint">업종을 누르면 그 업종 기업만 나옵니다. 업종은 씨오파트너·DART 업종 표기 기준입니다.</p>' +
        '<div class="chips wrap">' + chips([{ v: 'ALL', label: '업종 전체', n: GC }].concat(GT.map(function (g) { return { v: g.k, label: g.k, n: g.n }; })), st.g, 'g') + '</div></div>';
    }

    var rows = all.filter(function (c) {
      if (c.axes.indexOf(st.axis) < 0) return false;
      if (st.axis === 'growth' && st.g !== 'ALL' && c.growth !== st.g) return false;
      if (st.listed !== 'ALL' && (c.listed || '미확인') !== st.listed) return false;
      if (st.list === 'CT' && !c.ct) return false;
      if (pinOnly && !pinned('si', c.id)) return false;
      return true;
    });
    rows = sortBy(rows, 'ast', -1, true);

    h += '<div class="tools"><div class="chips">' +
      chips([{ v: 'ALL', label: '상장 여부 전체' }, { v: '상장', label: '상장' }, { v: '비상장', label: '비상장' }, { v: '확인 필요', label: '확인 필요' }], st.listed, 'listed') +
      '</div><input type="search" id="q" placeholder="기업명·업종·컨택 검색" value="' + esc(q) + '">' +
      '<span class="sp"></span><span class="cnt">' + esc(axis[st.axis]) + ' ' + nf.format(rows.length) + '개사</span></div>';

    h += table(rows,
      th('name', '기업명', '', st) + th('ind', '업종', '', st) + th('ast', '매출(기준연도)', 'num', st) + '<th>자가·임차</th><th>자산 성격</th><th>보유 부동산</th><th>매수·매각 움직임</th><th>컨택 포인트</th><th>상태</th>',
      function (r) { return siRowHTML(r, true); },
      function (c) { return siCards([c], true); }, st, '조건에 맞는 기업이 없습니다.');
    h += '<p class="footnote">표는 자산 규모(2025 총자산) 순입니다. 자산 규모를 확인하지 못한 기업은 뒤에 놓이고, 값이 없는 칸은 ‘미확보’입니다. 행을 누르면 기업 상세가 열립니다.</p>';

    /* 전체 목록 */
    var fl = SFL;
    var cats = ['ALL'], flat = SI.slice();
    flat.forEach(function (c) { if (c.cat && cats.indexOf(c.cat) < 0) cats.push(c.cat); });
    var flist = flat.filter(function (c) {
      if (fl.cat !== 'ALL' && c.cat !== fl.cat) return false;
      if (fl.only === 'CT' && !c.ct) return false;
      if (fl.only === 'AST' && c.axes.indexOf('asset') < 0) return false;
      if (fl.only === 'PIN' && !pinned('si', c.id)) return false;
      return pass(fl.q, [c.name, c.ind, c.case, c.note, c.ct ? c.ct.n : '', c.role]);
    });
    flist = sortBy(flist, fl.key === 'name' ? 'name' : 'ast', fl.dir, fl.key !== 'name');
    h += '<div class="block"><h2>전체 기업 목록</h2>' +
      '<p class="hint">전체 ' + nf.format(SI.length) + '개 중 <b>' + nf.format(Math.min(flist.length, fl.limit)) + '개 표시</b> — 검색·구분·상태로 좁히고, ‘더 보기’로 끝까지 펼칩니다.</p>' +
      '<div class="tools"><div class="chips">' + chips([{ v: 'ALL', label: '전체', n: SI.length }, { v: 'CT', label: '컨택 확인', n: CNT.contact || 0 }, { v: 'AST', label: '부동산 보유', n: AC }, { v: 'PIN', label: '지정', n: pinnedList.length }], fl.only, 'only') + '</div>' +
      '<select id="catSel2"><option value="ALL">구분 전체</option>' + cats.filter(function (c) { return c !== 'ALL'; }).map(function (c) {
        return '<option value="' + esc(c) + '"' + (fl.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
      '<input type="search" id="q2" placeholder="기업명·업종·보유 부동산 검색" value="' + esc(fl.q) + '"></div>' +
      table(flist, th('name', '기업명', '', fl) + th('ind', '업종', '', fl) + th('ast', '매출(기준연도)', 'num', fl) + '<th>자가·임차</th><th>자산 성격</th><th>보유 부동산</th><th>매수·매각 움직임</th><th>컨택 포인트</th><th>상태</th>',
        function (r) { return siRowHTML(r, true); }, function (c) { return siCards([c], true); }, fl) + '</div>';

    view.innerHTML = h;
    bindChips('axis', st, 'axis', function () { st.g = 'ALL'; siView(); });
    bindChips('g', st, 'g', siView);
    bindChips('listed', st, 'listed', siView);
    bindChips('only', fl, 'only', siView);
    var ls = $('#listSel'); if (ls) ls.addEventListener('change', function () { st.list = ls.value; siView(); });
    var cs = $('#catSel2'); if (cs) cs.addEventListener('change', function () { fl.cat = cs.value; fl.limit = 200; siView(); });
    bindTable(st, siView);
    var q2 = $('#q2');
    if (q2) {
      var t2;
      q2.addEventListener('input', function () {
        clearTimeout(t2);
        t2 = setTimeout(function () { fl.q = q2.value.trim(); fl.limit = 200; siView(); var n = $('#q2'); if (n) { n.focus(); try { n.setSelectionRange(n.value.length, n.value.length); } catch (e) {} } }, 200);
      });
    }
    var mb = $('#moreBtn');
    if (mb) mb.addEventListener('click', function () { fl.limit += 300; siView(); });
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
    h += '</tbody></table></div><p class="kv-note">출처 ' + esc(f.src) + ' · 기준 ' + esc(f.asof) + ' · 단위 억원(원문 천원 환산)</p>';
    return h;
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
    if (d.invLand != null || d.invBldg != null) {
      h += '<p class="kv-note">투자부동산 내역 — 토지 ' + eok(d.invLand) + '억 · 건물 ' + eok(d.invBldg) + '억</p>';
    }
    h += '<p class="kv-note">출처 ' + esc(d.src || 'DART 전자공시') + ' · ' + esc(d.report || '사업보고서 (2025.12)') +
      ' · 접수 ' + esc(d.date || '') + ' · 접수번호 ' + esc(d.rcp || '') + ' · 등급 ' + esc(d.grade || '공시 확정') +
      (d.land == null && d.bldg == null ? ' · 토지·건물 세부는 주석에 클래스별로 표시되지 않음' : '') + '</p>';
    return h;
  }
  function companyView(id) {
    var c = SI.filter(function (x) { return x.id === id; })[0];
    if (!c) { view.innerHTML = '<div class="empty">기업을 찾을 수 없습니다.</div>'; return; }
    var axes = { asset: '부동산 보유 많은 기업', growth: '성장 산업', succ: '승계 국면' };
    var stage = { asset: '① 자산 구조 파악', judge: '② 매각·활용 기회 판단', contact: '③ 컨택 확보', offer: '④ 만남 제안', none: '미착수' }[c.stage] || '미착수';
    var h = '<div class="phead"><div><p class="k">SI 고객 · 기업 상세</p><h1>' + esc(c.name) + '</h1>' +
      '<p class="lead">' + esc((c.axes || []).map(function (a) { return axes[a]; }).join(' · ') || '축 미지정') +
      (c.listed ? ' · ' + esc(c.listed) : '') + '</p></div><span class="sp"></span><div class="asof">씨오파트너 ' + esc(c.fin ? c.fin.asof : '미확인') + '<br>통합 물건 DB 2026-12-11</div></div>';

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
      (c.fin.eq[c.fin.eq.length - 1] ? (Math.round(c.fin.dbt[c.fin.dbt.length - 1] / c.fin.eq[c.fin.eq.length - 1] * 100)) + '%' : '미확보') + '</p>' +
      dartTable(c) :
      dartTable(c)) + '</div>';

    h += '<div class="grp"><h3>④ 보유·임차 부동산</h3>' +
      '<p class="kv-note">자산 성격: ' + ((c.re && c.re.length) ? c.re.map(function (r) { return tag('rt', r); }).join(' ') : '미확보') + '</p>' +
      '<p class="kv-note">' + esc(c.case || '미확보 — 자산 리스트(필지·건물 단위) 확인 전입니다.') + '</p>' +
      '<p class="kv-note">자가/임차: ' + esc(c.own || '미확보') + (c.role ? ' (근거: ' + esc(c.role) + ')' : '') + '</p>' +
      '<p class="kv-note">자산 성격은 통합 DB 고객 메모 문구에서 확인된 항목만 표시했습니다. 사옥만 보유한 기업과 임대·매각 여지가 있는 자산을 함께 보유한 기업을 구분해 보십시오.</p></div>';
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
      (c.cts && c.cts.length ? '<h3 style="margin-top:14px">추가 담당자 ' + c.cts.length + '명 <span class="kv-note">CM 공용폴더 마케팅리스트 2026-11-26</span></h3>' + ctTable(c.cts) +
        '<p class="kv-note">이름·직급·부서만 실었습니다. 퇴사·부서 이동은 확인 전입니다.</p>' : '') + '</div>';

    h += '<div class="grp"><h3>⑦ 연락 시점 · 접촉 이슈</h3><p class="kv-note">연락 시점: ' + esc(c.touch || '미확인') + '</p>' +
      '<p class="kv-note">접촉 이슈: ' + esc(c.issue || '미확인 — 자산 구조·매각 가능성 판단이 서면 한 줄로 정리합니다.') + '</p></div>';

    h += '<div class="grp"><h3>⑧ 기록 · 다음 액션</h3><div id="recWrap"></div></div>';
    h += '<div class="pinrow">' + ownerCtl('si', c.id, c.name) + '</div>';

    view.innerHTML = h;
    var rw = $('#recWrap');
    if (rw) rw.innerHTML = logBlock('si', c.id);
    var pb = $('#pinBtn');
    if (pb) pb.addEventListener('click', function () {
      var on = !pinned('si', c.id);
      if (on) ST.pin['si:' + c.id] = { at: nowStr() }; else delete ST.pin['si:' + c.id];
      save(); companyView(c.id);
    });
    bindOwnerCtl('si', c.id, function () { companyView(c.id); });
  }
  function nowStr() { return new Date().toISOString().slice(0, 16).replace('T', ' '); }
  function ownerCtl(kind, id, label) {
    if (isTeam()) return '<span class="kv-note">팀 열람 모드 — 수정은 준오님 화면에서만 됩니다.</span>';
    var s = statusOf(kind, id, '진행중'), pub = isPub(kind, id, kind !== 'opp');
    return '<div class="ctlrow"><span class="ctl-l">' + esc(label) + '</span>' +
      '<button class="btn sm' + (pinned(kind, id) ? ' on' : '') + '" id="pinBtn" type="button">' + (pinned(kind, id) ? '지정 해제' : '타겟 지정') + '</button>' +
      (pinned(kind, id) ? '<span class="kv-note">지정 ' + esc(pinned(kind, id).at || '') + '</span>' : '') +
      '<span id="pubBtnW">' + (pub ? '<button class="btn sm" id="unpubBtn" type="button">팀에서 내리기</button>' : '<button class="btn sm" id="pubBtn" type="button">등록</button>') + '</span>' +
      ['진행중', '보류', '삭제', '나 제외'].map(function (v) {
        return '<button class="btn sm' + (s === v ? ' on' : '') + '" data-st="' + esc(v) + '" data-st-kind="' + esc(kind) + '" data-st-id="' + esc(id) + '" type="button">' + v + '</button>';
      }).join('') + '<span class="kv-note">' + statusBadge(kind, id, '진행중', kind !== 'opp') + '</span></div>';
  }
  function bindOwnerCtl(kind, id, redraw) {
    if (isTeam()) return;
    document.querySelectorAll('[data-st-kind]').forEach(function (b) {
      b.addEventListener('click', function () {
        ST.st[kind + ':' + b.getAttribute('data-st-id')] = b.getAttribute('data-st');
        save(); redraw();
      });
    });
    var pb = $('#pubBtn'); if (pb) pb.addEventListener('click', function () { ST.pub[kind + ':' + id] = 1; save(); redraw(); });
    var ub = $('#unpubBtn'); if (ub) ub.addEventListener('click', function () { ST.pub[kind + ':' + id] = 0; save(); redraw(); });
    bindLog(kind, id);
  }

  /* ── DC ── */
  var SD = { region: 'ALL', type: 'ALL', q: '', key: 'region', dir: 1, limit: 200 };
  var REGIONS = ['서울', '수도권', '충청', '호남', '영남', '강원·제주'];
  var DCTYPES = ['인허가', '기존DC', '거래', '국공유지·공공후보지', '민간공매·유휴부지'];
  function dcView() {
    var st = SD, cnt = {};
    REGIONS.forEach(function (r) { cnt[r] = DC.filter(function (x) { return x.region === r; }).length; });
    var inDeal = DC.filter(function (x) { return x.deal && /거래진행|거래완료|컨버전|계약/.test(x.deal); });
    var list = DC.filter(function (x) {
      if (st.region !== 'ALL' && x.region !== st.region) return false;
      if (st.type !== 'ALL' && x.type !== st.type) return false;
      return pass(st.q, [x.name, x.sgg, x.sido, x.stage, x.op, x.deal]);
    });
    list = sortBy(list, st.key, st.dir, st.key === 'mw' || st.key === 'gfa');
    var h = '<div class="phead"><div><p class="k">Region · DC</p><h1>DC</h1>' +
      '<p class="lead">수도권·지방 데이터센터와 개발·인허가 후보지입니다. 거래가 진행 중이거나 완료된 건은 후보에서 빼고 따로 표시했습니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(META.dcAsof || '2026-11-23') + '<br>DC 스크리닝</div></div>';
    h += '<div class="sumline"><div><b>' + nf.format(DC.length) + '</b>모집단</div>' +
      '<div><b>' + nf.format(DC.length - inDeal.length) + '</b>마케팅 후보</div>' +
      '<div class="ex"><b>' + nf.format(inDeal.length) + '</b>거래 진행·완료</div>' +
      '<div><b>' + cnt['서울'] + '</b>서울</div><div><b>' + cnt['수도권'] + '</b>수도권</div></div>';
    h += '<p class="basis"><b>산출 기준</b> DC 스크리닝 2026-11-23 · 변전소 736건 제외. 거래 진행·완료 ' + inDeal.length + '건은 후보 수에서 뺐습니다.</p>';
    h += '<div class="tools"><div class="chips">' +
      chips([{ v: 'ALL', label: '전체', n: DC.length }].concat(REGIONS.map(function (r) { return { v: r, label: r, n: cnt[r] }; })), st.region, 'region') + '</div>' +
      '<select id="dcType"><option value="ALL">유형 전체</option>' + DCTYPES.map(function (t) {
        return '<option value="' + esc(t) + '"' + (st.type === t ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>' +
      '<input type="search" id="q" placeholder="자산명·시군구·사업주체 검색" value="' + esc(st.q) + '">' +
      '<span class="sp"></span><span class="cnt">' + nf.format(list.length) + '건</span></div>';
    h += table(list,
      th('region', '권역', '', st) + th('type', '유형', '', st) + th('name', '자산명', '', st) + th('stage', '단계', '', st) +
      th('mw', '수전(MW)', 'num', st) + th('gfa', '연면적(㎡)', 'num', st) + th('permit', '허가일', '', st) + '<th>거래 상태</th><th>사업주체</th>',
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
      }, st);
    view.innerHTML = h;
    bindChips('region', st, 'region', dcView);
    var ts = $('#dcType'); if (ts) ts.addEventListener('change', function () { st.type = ts.value; st.limit = 200; dcView(); });
    bindTable(st, dcView);
  }

  /* ── 2027 사업계획 진행 ── */
  function planView() {
    var h = '<div class="phead"><div><p class="k">2027 EXECUTION · 팀장회의 보고용</p><h1>2027 사업계획 진행</h1>' +
      '<p class="lead">12/15 팀워크샵 사업계획(7쪽 실행 로드맵·11쪽 논의)의 실행 과제와, 그 뒤 실제 진행입니다. 화요일 팀장회의에서 이 화면만 보고 보고할 수 있게 한 장에 담았습니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 2026-12-12<br>덱 7·11쪽 · 진행 기록</div></div>';

    var run = PLAN.filter(function (p) { return statusOf('plan', p.id, p.status) === '진행중'; }).length;
    var hold = PLAN.filter(function (p) { return statusOf('plan', p.id, p.status) === '보류'; }).length;
    h += '<div class="sumline"><div><b>' + PLAN.length + '</b>과제</div><div><b>' + run + '</b>진행중</div><div><b>' + hold + '</b>보류</div>' +
      '<div><b>' + OPP.filter(function (o) { return isPub('opp', o.id, 0); }).length + '/' + OPP.length + '</b>메일 건 팀 등록</div>' +
      '<div><b>' + PROJ.length + '</b>진행 프로젝트</div>' +
      '<div><b>' + nf.format(CNT.si || 0) + '</b>SI 고객</div></div>';

    h += '<div class="grp"><h3>실행 과제</h3><div class="tablewrap"><table class="plan"><thead><tr>' +
      '<th>분기</th><th>과제</th><th>담당</th><th>상태</th><th>최근 진행</th><th>다음 액션</th><th>막힌 것</th></tr></thead><tbody>' +
      PLAN.map(function (p) {
        var last = (p.last && p.last.length) ? p.last.map(function (l) { return '<span class="ld">' + esc(l.d) + '</span> ' + esc(l.t); }).join('<br>') : '<span class="mut">기록 없음</span>';
        return '<tr><td><b>' + esc(p.q) + '</b></td><td class="nm">' + esc(p.task) + '<span class="sub">' + esc(p.src) + '</span></td>' +
          '<td>' + esc(p.owner) + '</td><td>' + statusBadge('plan', p.id, p.status) +
          (isTeam() ? '' : '<div class="ctlrow" style="margin:4px 0 0">' + ['진행중', '보류', '삭제', '나 제외'].map(function (v) {
            return '<button class="btn sm' + (statusOf('plan', p.id, p.status) === v ? ' on' : '') + '" data-pl-st="' + esc(v) + '" data-pl="' + esc(p.id) + '" type="button">' + v + '</button>';
          }).join('') + '</div>') + '</td>' +
          '<td class="tx">' + last + '</td><td class="tx">' + esc(p.next || '미확인') + '</td>' +
          '<td class="tx">' + esc(p.block || '미확인') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<p class="footnote">상태는 준오님 화면에서만 바뀝니다(진행중·보류·삭제·나 제외). 팀원은 열람 전용입니다.</p></div>';

    /* 진행 프로젝트 · 프로젝트 담당 (CM 공용폴더) */
    if (PROJ.length) {
      var pmN = PROJ.filter(function (p) { return p.pm; }).length;
      h += '<div class="grp"><h3>진행 프로젝트 · 프로젝트 담당 ' + PROJ.length + '건 <span class="kv-note">CM팀 전체 DEAL 260824 · Project Status 261204</span></h3>' +
        '<p class="kv-note">CM팀이 지금 움직이는 딜입니다. PM ' + pmN + '건 기재, ' + (PROJ.length - pmN) + '건 공란(IBG-2·3, 종로플레이스, 김포고촌 KMTC). ' +
        'Share는 원문 표기 그대로입니다. 물건 탭에 있는 건은 프로젝트명을 누르면 물건 화면이 열리고, 물건 상세의 <b>진행 프로젝트</b>에도 같은 담당이 붙습니다.</p>' +
        '<div class="tablewrap"><table class="plan"><thead><tr><th>프로젝트</th><th>매도인</th><th>PM</th><th>RFP 수령</th><th>컨소시엄</th><th>진행상황</th><th class="num">Share</th></tr></thead><tbody>' +
        PROJ.map(function (p) {
          var nm = p.match ? '<a href="#/asset/' + esc(p.match) + '" class="lnk">' + esc(p.deal) + '</a>' : esc(p.deal);
          return '<tr><td class="nm">' + nm + '</td><td>' + esc(p.seller || '-') + '</td>' +
            '<td>' + (p.pm ? esc(p.pm) : '<span class="mut">미기재</span>') + '</td>' +
            '<td>' + esc(p.rfp || '-') + '</td>' +
            '<td>' + esc(p.consortium || '-') + (p.cons_setup ? '<span class="sub">구성 ' + esc(p.cons_setup) + '</span>' : '') + '</td>' +
            '<td class="tx">' + esc(p.status || '확인 필요') + '</td>' +
            '<td class="num">' + (p.share ? (Number(p.share) * 100).toFixed(2) + '%' : '-') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<div class="rows">' + PROJ.map(function (p) {
          return '<div class="row"><div class="l1"><span class="t">' + esc(p.deal) + '</span><span class="sub">' + (p.share ? (Number(p.share) * 100).toFixed(2) + '%' : '') + '</span></div>' +
            '<div class="l2">' + esc(p.seller || '-') + ' · PM ' + esc(p.pm || '미기재') + '</div>' +
            '<div class="l3">' + (p.rfp ? 'RFP 수령 ' + esc(p.rfp) : '') + (p.consortium ? ' · ' + esc(p.consortium) : '') + (p.status ? ' · ' + esc(p.status) : '') + '</div></div>';
        }).join('') + '</div>' +
        '<p class="footnote">출처 ' + esc(CM.src || 'CM팀 공용폴더') + ' · 프로젝트 담당은 2026-08-24, 진행상황은 2026-12-04 추적표 기준입니다. 이후 배정 변경은 반영되지 않았습니다.</p></div>';
    }

    /* 메일 요청·오퍼튜니티 */
    h += '<div class="grp"><h3>메일로 들어온 요청·오퍼튜니티 <span class="kv-note">회사 메일 · 2026-12-07~12-12 확인분</span></h3>' +
      '<p class="kv-note">새로 들어온 건은 여기에 먼저 쌓이고 <b>미등록</b> 상태입니다. 준오님이 <b>등록</b>을 눌러야 팀 열람 화면에 나타납니다.</p>' +
      '<div class="tablewrap"><table class="plan"><thead><tr><th>접수</th><th>건</th><th>유형</th><th>보낸사람</th><th>상태</th><th>' + (isTeam() ? '' : '처리') + '</th></tr></thead><tbody>' +
      OPP.map(function (o) {
        if (isTeam() && !isPub('opp', o.id, 0)) return '';
        var stt = statusOf('opp', o.id, o.status);
        if (stt === '삭제') return '';
        return '<tr class="' + (isPub('opp', o.id, 0) ? '' : 'priv') + '"><td>' + esc(o.d) + '</td>' +
          '<td class="nm">' + esc(o.name) + '<span class="sub">' + esc(o.subj) + '</span></td>' +
          '<td>' + esc(o.type) + '</td><td>' + esc(o.from) + '</td>' +
          '<td>' + statusBadge('opp', o.id, o.status, 0) + '</td>' +
          '<td>' + (isTeam() ? '' : oppCtl(o)) + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';

    /* 회의 아젠다 */
    h += '<div class="grp"><h3>화요일 팀장회의 순서</h3><div class="notes">' + AG.map(function (a) {
      return '<div class="note-row"><div class="dt">' + esc(a.n) + '</div><div><b>' + esc(a.k) + '</b><span class="src">' + esc(a.d) + '</span></div></div>';
    }).join('') + '</div><p class="kv-note">회의에서 나온 ‘알아보기로 함’은 해당 기업·물건의 기록에 담당·기한과 함께 남깁니다.</p></div>';

    view.innerHTML = h;
    if (!isTeam()) {
      OPP.forEach(function (o) {
        var pb = $('#oppPub-' + o.id);
        if (pb) pb.addEventListener('click', function () { ST.pub['opp:' + o.id] = 1; save(); planView(); });
        var ub = $('#oppUnpub-' + o.id);
        if (ub) ub.addEventListener('click', function () { ST.pub['opp:' + o.id] = 0; save(); planView(); });
      });
    }
  }
  function oppCtl(o) {
    var pub = isPub('opp', o.id, 0), s = statusOf('opp', o.id, '진행중');
    return '<span class="ctlrow">' +
      (pub ? '<button class="btn sm" id="oppUnpub-' + esc(o.id) + '" type="button">내리기</button>' : '<button class="btn sm" id="oppPub-' + esc(o.id) + '" type="button">등록</button>') +
      ['보류', '나 제외', '삭제'].map(function (v) {
        return '<button class="btn sm' + (s === v ? ' on' : '') + '" data-opp="' + esc(o.id) + '" data-opp-st="' + esc(v) + '" type="button">' + v + '</button>';
      }).join('') + '</span>';
  }

  /* ── 드로어 ── */
  var currentDrawer = null;
  function openDrawer(kind, id) {
    var title = '', rows = [], extra = '';
    if (kind === 'asset') {
      var a = A.concat(REFS).filter(function (x) { return x.id === id; })[0];
      if (!a) return;
      title = a.name;
      rows = [['용도', a.sec], ['위치', a.region || '-'], ['매도인', a.owner || '미확인'],
        ['만기', a.mat || (a.sched || '미기재')], ['만기 일정', a.msch || '미기재'],
        ['면적', a.area ? num(a.area) + '평' : (a.scale || '-')],
        ['취득 시점', a.buyAt || '미확보'], ['매입가', a.buy ? nf.format(a.buy) + '억' : '미확보'],
        ['자본구조', a.cap ? a.cap.txt : '미확보'],
        ['자본구조 신뢰도', a.cap ? a.cap.conf : '미확보'],
        ['진행 상황', a.status || '미기재'],
        ['임대 현황', a.lease || '미확보'], ['예상 매각가', a.expPrice || '추정 불가'],
        ['영업 대상', a.mk ? '해당(자문사 미선정)' : (a.why || '대상 아님')],
        ['매도인 접점', a.mk ? (a.contact === 'yes' ? '기업 고객 명단 등록' : '컨택 미확보') : '-'],
        ['담당자', a.proj ? (a.proj.pm ? a.proj.pm + (a.proj.rfp && a.proj.rfp !== a.proj.pm ? ' (RFP 수령 ' + a.proj.rfp + ')' : '') : 'PM 미기재 — 진행 프로젝트 참조') : '미확인']];
      extra = (a.note ? '<h3>확인된 사실</h3><p class="kv-note">' + esc(a.note) + '</p>' : '') +
        (a.cap ? '<h3>자본구조 출처·등급</h3><p class="kv-note">' + esc(a.cap.src || '확인된 출처 없음') +
          '<br>등급 ' + esc(a.cap.conf || '미확인') + ' — A 공시·B 보도 2차·C 추정·X 미확인</p>' : '') +
        (a.det && a.det !== a.note ? '<h3>통합 물건 DB 기록</h3><p class="kv-note">' + esc(a.det) + '</p>' : '') +
        (a.src || a.upd ? '<h3>출처·갱신</h3><p class="kv-note">' + esc(a.src || '') +
          (a.upd ? '<br>갱신 ' + esc(a.upd) : '') + '</p>' : '') +
        (a.proj ? '<h3>진행 프로젝트</h3><p class="kv-note"><b>' + esc(a.proj.deal) + '</b> · PM ' + esc(a.proj.pm || '미기재') +
          (a.proj.rfp ? ' · RFP 수령 ' + esc(a.proj.rfp) : '') + (a.proj.consortium ? ' · 컨소시엄 ' + esc(a.proj.consortium) : '') +
          (a.proj.status ? ' · ' + esc(a.proj.status) : '') + '<br>출처 ' + esc(a.proj.src) + '</p>' : '') +
        '<h3>예상 매각가 근거</h3><p class="kv-note">' + esc(a.expBasis || '실거래·감정가·주변 거래 근거 미확보') + '</p>' +
        '<h3>제안</h3><p class="kv-note">“예전에 얼마에 사셨으니 지금 이 정도 예상됩니다. 저희가 한번 해보겠습니다” — 매입가·취득시점은 위 값, 예상 매각가는 근거가 확보되면 이 자리에 적습니다.</p>' +
        '<h3>컨택 포인트</h3><p class="kv-note">미확보 — 리멤버·CM팀 공유 폴더에서 담당자(이름·소속·직급·역할)를 확인하면 이 자리에 적습니다. 연락처는 화면에 싣지 않습니다.</p>' +
        '<h3>접촉 경로</h3><p class="kv-note">① 아는 사람·소개로 연결 ② 기존 관계(약속·미팅) ③ 운용사 경유</p>';
    } else if (kind === 'log') {
      var g = LOG.filter(function (x) { return x.id === id; })[0];
      if (!g) return;
      title = g.name;
      rows = [['구분', g.zoneClass], ['지번', g.jibun], ['용도지역', g.zone], ['지구·구역', g.district || '-'],
        ['법정 용적률', g.farLegal || '-'], ['적용 용적률', g.farApplied || '미확보'], ['지목', g.jimok || '-'],
        ['필지면적', g.parcel || '-'], ['대지면적', g.site || '-']];
      extra = '<h3>확인된 사실</h3><p class="kv-note">용도지역·지구·구역·법정 용적률은 토지이음에서 전수 확인한 값입니다. 적용 용적률은 자산별 확인값을 원문 표기 그대로 실었습니다.</p>' +
        '<h3>출처</h3><p class="kv-note">' + esc(g.src || '') + '</p>' +
        '<h3>활용</h3><p class="kv-note">용도지역·법정 용적률은 매수자 검토에서 개발 가능 규모의 기준이 됩니다. 적용 용적률과 대지면적으로 현실 규모를 함께 봅니다.</p>';
    } else if (kind === 'owner') {
      var o = OW.filter(function (x) { return x.n === id; })[0];
      if (!o) return;
      title = o.n;
      var mine = MK.filter(function (a) { return a.owner === o.n; });
      rows = [['유형', o.type || '-'], ['영업 대상 물건', o.mkcnt + '건'], ['보유 물건', o.cnt + '건'],
        ['기업 고객 명단', o.inBuyers === 'yes' ? '등록됨' : '미등록'],
        ['담당자', o.ctn ? o.ctn + '명 (CM 공용폴더 2026-11-26)' : '미확인']];
      extra = '<h3>보유·만기 물건 ' + mine.length + '건</h3><p class="kv-note">' + (mine.length ? mine.map(function (a) {
        return '<a href="#/asset/' + esc(a.id) + '" class="lnk">' + esc(a.name) + '</a> · ' + esc(a.mat || '만기 미기재') + (a.area ? ' · ' + num(a.area) + '평' : '');
      }).join('<br>') : '영업 대상 물건 없음') + '</p>' +
        (o.projs && o.projs.length ? '<h3>진행 프로젝트 ' + o.projs.length + '건</h3><p class="kv-note">' + o.projs.map(projLine).join('<br>') + '</p>' : '') +
        '<h3>제안할 수 있는 것</h3><p class="kv-note">매각 자문(만기 도래 자산) · 임차 자문(공실·재계약) · 매입 후보 소개</p>' +
        '<h3>컨택 포인트 — 담당자 ' + (o.ctn || 0) + '명</h3>' + ctTable(o.cts) +
        '<p class="kv-note">출처 ' + esc(o.ctsrc || CM.src || '') + ' · 연락처는 화면에 싣지 않습니다. 퇴사·부서 이동은 확인 전입니다.</p>';
    } else if (kind === 'dc') {
      var x = DC.filter(function (d) { return d.id === id; })[0];
      if (!x) return;
      title = x.name;
      rows = [['유형', x.type], ['권역', x.region + ' · ' + (x.sido + ' ' + x.sgg).trim()], ['단계', x.stage || '-'],
        ['수전', x.mw ? num(x.mw) + 'MW' : '-'], ['연면적', x.gfa ? num(x.gfa) + '㎡' : '-'],
        ['허가일', x.permit || '-'], ['거래 상태', x.deal || '미확인'], ['사업주체', x.op || '미확인']];
    }
    $('#drawerTitle').textContent = title;
    var extra2 = '<div class="pinrow">' + ownerCtl(kind, id, title) + '</div>' + extra;
    if (kind !== 'co') extra2 += '<h3>기록</h3><div id="recWrap"></div>';
    $('#drawerBody').innerHTML = '<dl>' + rows.map(function (r) {
      return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>';
    }).join('') + '</dl>' + extra2;
    currentDrawer = { kind: kind, id: id };
    $('#drawer').classList.add('open');
    $('#drawer').setAttribute('aria-hidden', 'false');
    $('#mask').classList.add('on');
    var rw = $('#recWrap'); if (rw) rw.innerHTML = logBlock(kind, id);
    var pb = $('#pinBtn');
    if (pb) pb.addEventListener('click', function () {
      var on = !pinned(kind, id);
      if (on) ST.pin[kind + ':' + id] = { at: nowStr() }; else delete ST.pin[kind + ':' + id];
      save(); route();
    });
    bindOwnerCtl(kind, id, function () { route(); if (currentDrawer) openDrawer(kind, id); });
  }
  function closeDrawer() {
    $('#drawer').classList.remove('open');
    $('#drawer').setAttribute('aria-hidden', 'true');
    $('#mask').classList.remove('on');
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
      '<div class="loglist" id="logList">' + (items.length ? items.slice(0, 8).map(function (r) {
        return '<div class="logrow"><span class="ld">' + esc(r.date) + '</span><span class="lm">' + esc(r.memo) +
          (r.next ? ' <b>→ ' + esc(r.next) + '</b>' : '') + '</span></div>';
      }).join('') : '<p class="kv-note mut">기록 없음</p>') + '</div>' +
      (team ? '' : '<p class="kv-note" style="font-size:11.5px;color:#8b9096;margin-top:6px">이 브라우저에만 저장됩니다. 팀과 함께 쓰려면 저장 경로를 서버에 붙여야 합니다.</p>');
  }
  function bindLog(kind, id) {
    var b = $('#logSave');
    if (!b) return;
    b.addEventListener('click', function () {
      var m = $('#logMemo'), n = $('#logNext'), d = $('#logDate');
      if (!m || !m.value.trim()) { if (m) m.focus(); return; }
      var arr = readLog(kind, id);
      arr.push({ date: (d && d.value) || '', memo: m.value.trim(), next: (n && n.value.trim()) || '' });
      ST.log[logKey(kind, id)] = arr; save();
      route(); if (currentDrawer && currentDrawer.kind === kind) openDrawer(kind, id);
    });
  }

  /* ── 라우팅 ── */

  /* ── 회의: 오늘의 안건 ── */
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function mtgStore() { ST.mtg = ST.mtg || {}; ST.topics = ST.topics || {}; return ST.mtg; }
  function topicsOf(day) { mtgStore(); return ST.topics[day] || []; }
  function matchItems(kw) {
    if (!kw) return { a: [], c: [] };
    return {
      a: A.concat(REFS).filter(function (x) { return pass(kw, [x.name, x.region, x.owner, x.note]); }).slice(0, 8),
      c: SI.filter(function (x) { return pass(kw, [x.name, x.ind, x.case, x.note]); }).slice(0, 8)
    };
  }
  function linkList(items) {
    if (!items || !items.length) return '<span class="mut">연결된 항목 없음</span>';
    return items.map(function (x) { return '<a class="lnk" href="#/' + (x.id && x.id.indexOf('si') === 0 ? 'co/' : 'asset/') + esc(x.id) + '">' + esc(x.name) + '</a>'; }).join(' · ');
  }
  function meetingView() {
    var day = todayStr();
    var mins = mtgStore();
    var mine = mins[day] = mins[day] || {};
    var topics = topicsOf(day);
    var custom = topics.map(function (t) {
      var m = matchItems(t);
      return { id: 'x:' + t, n: '주제 · ' + t, d: '직접 적은 안건 — 연결된 물건·기업을 자동으로 붙였습니다.', a: m.a, c: m.c };
    });
    var defs = [
      { id: 'a1', n: '① 지난 미팅 정리', d: '지난 미팅·통화 결과를 해당 기업·물건 기록에 붙입니다.', a: [], c: [] },
      { id: 'a2', n: '② 최근 아티클·시장 이슈', d: '“어제 이런 일이 있었다” — 각자 한 줄씩. 아티클 데이터 연결 전이라 시장지표·확인 중인 시장 건만 붙습니다.', a: [], c: [] },
      { id: 'a3', n: '③ 2027 만기·매각 예상 물건 중 볼 만한 건', d: '자문사 미선정·매도 의사 확인 건에서 고릅니다.', a: MK.slice(0, 6), c: [] },
      { id: 'a4', n: '④ 만날 기업·물건 결정', d: '지정한 기업·물건을 우선 봅니다.', a: MK.filter(function (x) { return pinned('asset', x.id); }).slice(0, 6), c: SI.filter(function (x) { return pinned('si', x.id); }).slice(0, 6) },
      { id: 'a5', n: '⑤ 다음 액션 배정', d: '“신한엘타워 현재 상황 체크” 같은 액션을 담당·기한과 함께 남깁니다.', a: [], c: [] }
    ];
    var ags = custom.concat(defs);
    var h = '<div class="phead"><div><p class="k">MEETING · 오늘의 안건</p><h1>회의</h1>' +
      '<p class="lead">회의는 오늘의 안건으로 시작합니다. 안건을 누르면 거기 붙은 물건·기업이 펼쳐지고, 거기서 남긴 메모·다음 액션이 그 안건의 회의 기록으로 이어집니다.</p></div>' +
      '<span class="sp"></span><div class="asof">' + esc(day) + '<br>화요일 팀장회의</div></div>';
    h += '<div class="tools"><input type="search" id="topicIn" placeholder="안건 추가 — 예: 신한 엘타워, 생활식품 (엔터)" value="">' +
      (isTeam() ? '<span class="cnt">팀 열람 모드 · 안건 추가는 준오님만</span>' : '<button class="btn sm" id="topicAdd" type="button">안건 추가</button>') + '</div>';
    h += '<div class="grp" style="border-top:0;padding-top:6px"><h3>오늘의 안건 ' + ags.length + '</h3>';
    ags.forEach(function (a) {
      var rec = mine[a.id] || {};
      h += '<details class="ag"' + (a.id === 'a1' ? ' open' : '') + '><summary><b>' + esc(a.n) + '</b><span class="sub">' + esc(a.d) + '</span>' +
        (rec.note ? ' <span class="badge b-run">기록 있음</span>' : '') + '</summary><div class="agb">' +
        (a.a.length || a.c.length ? '<p class="kv-note">물건: ' + linkList(a.a) + (a.c.length ? '<br>기업: ' + linkList(a.c) : '') + '</p>' : '') +
        (a.id === 'a2' && NOTES.length ? '<div class="notes">' + NOTES.slice(0, 3).map(noteRow).join('') + '</div>' : '') +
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
    var days = Object.keys(mins).filter(function (d2) { return Object.keys(mins[d2]).length; }).sort().reverse();
    if (days.length) {
      h += '<div class="grp"><h3>지난 회의</h3><div class="notes">' + days.map(function (d2) {
        return '<div class="note-row"><div class="dt">' + esc(d2) + '</div><div>' + Object.keys(mins[d2]).map(function (k) {
          var r = mins[d2][k]; return '<b>' + esc(k) + '</b> ' + esc(r.note || '') + (r.act ? ' → ' + esc(r.act) : '');
        }).join('<br>') + '</div></div>';
      }).join('') + '</div></div>';
    }
    view.innerHTML = h;
    if (!isTeam()) {
      var ta = $('#topicAdd');
      if (ta) ta.addEventListener('click', function () {
        var v = ($('#topicIn') || {}).value || '';
        if (!v.trim()) return;
        mtgStore(); ST.topics[day] = (ST.topics[day] || []).concat([v.trim()]); save(); meetingView();
      });
      document.querySelectorAll('[data-mn]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-mn');
          var note = ($('#mn-' + id) || {}).value || '', act = ($('#ma-' + id) || {}).value || '';
          ST.mtg[day][id] = { note: note, act: act }; save(); meetingView();
        });
      });
    }
  }

  function route() {
    closeDrawer();
    var h = (location.hash || '#/').replace(/^#\/?/, '').split('?')[0];
    var parts = h.split('/');
    var cur = { '': 'home', 'assets': 'assets', 'log': 'log', 'market': 'market', 'owners': 'owners', 'si': 'si', 'dc': 'dc', 'plan': 'plan', 'meeting': 'meeting', 'co': 'co', 'asset': 'assets' }[parts[0]] || 'home';
    $('#nav').innerHTML = navHTML(cur);
    $('#who').innerHTML = isTeam() ? '<span class="badge b-team">팀 열람</span>' : '<span class="badge b-own">관리자</span>';
    if (tickerTimer) { clearInterval(tickerTimer); tickerTimer = null; }
    if (cur === 'assets' && parts[0] === 'asset') { assetsView(); openDrawer('asset', parts[1]); return; }
    if (cur === 'log' && parts[0] === 'log' && parts[1]) { logisticsView(); openDrawer('log', parts[1]); return; }
    if (cur === 'assets') { document.title = '물건 · JK 캐피탈마켓'; assetsView(); }
    else if (cur === 'log') { document.title = '물류 · JK 캐피탈마켓'; logisticsView(); }
    else if (cur === 'market') { document.title = '시장분석 · JK 캐피탈마켓'; marketView(); }
    else if (cur === 'owners') { document.title = 'AMC·담당자 · JK 캐피탈마켓'; ownersView(); }
    else if (cur === 'si') { document.title = 'SI 고객 · JK 캐피탈마켓'; siView(); }
    else if (cur === 'co') { document.title = '기업 상세 · JK 캐피탈마켓'; companyView(parts[1]); }
    else if (cur === 'dc') { document.title = 'DC · JK 캐피탈마켓'; dcView(); }
    else if (cur === 'meeting') { document.title = '회의 · JK 캐피탈마켓'; meetingView(); }
    else if (cur === 'plan') { document.title = '2027 사업계획 진행 · JK 캐피탈마켓'; planView(); }
    else { document.title = 'JK 캐피탈마켓'; homeView(); }
    window.scrollTo(0, 0);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var fa = $('#footAsof');
    if (fa && META.asof) fa.textContent = META.asof.replace(/-/g, '.');
    window.addEventListener('hashchange', route);
    document.body.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) { closeDrawer(); return; }
      if (e.target.closest('a')) return;
      var r = e.target.closest('[data-kind]');
      if (r) { openDrawer(r.getAttribute('data-kind'), r.getAttribute('data-id')); }
    });
    document.body.addEventListener('click', function (e) {
      var pb2 = e.target.closest('[data-pl-st]');
      if (pb2 && !isTeam()) { ST.st['plan:' + pb2.getAttribute('data-pl')] = pb2.getAttribute('data-pl-st'); save(); planView(); return; }
      var b = e.target.closest('[data-opp-st]');
      if (b && !isTeam()) {
        ST.st['opp:' + b.getAttribute('data-opp')] = b.getAttribute('data-opp-st'); save(); planView(); return;
      }
      var pi = e.target.closest('[data-pin]');
      if (pi && !isTeam()) { route(); return; }
    });
    var mask = $('#mask'); if (mask) mask.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); });
    route();
  });
})();
