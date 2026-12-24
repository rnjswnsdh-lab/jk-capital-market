/* =============================================================================
   JK 캐피탈마켓 — 정보 공유 탭 (cm-share.js · 2026-12-24)
   -----------------------------------------------------------------------------
   사용자 지시(2026-12-24 통화):
     "딜브릿지에서 TR·매입·팀장회의 내용을 가져와서, 캐마에 '정보 공유' 탭을 하나 만들고
      물건 탭과 같은 구조로 정리해 넣어라. 팀원들에게 공유하려고 하는 것이니까 게이트
      로그인한 팀원 모두가 일반 모드에서 볼 수 있게 열어라. 개인 연락처·이메일·전화는 계속 빼라."

   데이터: assets/share_data.js (window.JKCM_SHARE_DATA) — 딜브릿지 라이브 시트 스냅샷.
     · pr  = 딜브릿지 접수 유형 TR(임차의뢰)
     · buy = 접수 유형 매입(투자 의향)
     · hq  = 팀장회의록(날짜별 회의 1건, 세부 항목 포함)
   원칙:
     · 관리자 전용 가드 없음 — 게이트를 통과한 팀원이면 일반 모드(?view=team 포함)에서 모두 봅니다.
     · 개인 연락처(전화·이메일)는 데이터 파일 단계에서 제거했습니다. 화면에는 다시 붙이지 않습니다.
     · 요청 주체는 딜브릿지의 블라인드 표기(blind_name)를 그대로 씁니다.
   ========================================================================== */
(function () {
  'use strict';

  var SKEY = 'jkcm:share:state:v1';
  var S = {
    tab: '', q: '', sort: 'recent', open: {}, limit: 200
  };
  try {
    var o = JSON.parse(localStorage.getItem(SKEY) || '{}');
    if (o && typeof o === 'object') {
      if (typeof o.q === 'string') S.q = o.q;
      if (o.sort === 'old' || o.sort === 'recent') S.sort = o.sort;
      if (o.open && typeof o.open === 'object') S.open = o.open;
    }
  } catch (e) { /* noop */ }
  function saveState() {
    try { localStorage.setItem(SKEY, JSON.stringify({ q: S.q, sort: S.sort, open: S.open })); } catch (e) { /* noop */ }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function nf(n) { try { return Number(n || 0).toLocaleString('ko-KR'); } catch (e) { return String(n || 0); } }
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ''); }
  function val(s, dflt) {
    var t = String(s == null ? '' : s).trim();
    return t ? esc(t) : '<span class="mut">' + esc(dflt || '미기재') + '</span>';
  }
  function D() {
    return window.JKCM_SHARE_DATA || { meta: {}, pr: [], buy: [], hq: [] };
  }
  function meta() { return D().meta || {}; }

  /* 물건 DB와 연결 — 있는 물건만 링크 */
  function propsMap() {
    var out = {}, P = (window.JKCM && window.JKCM.props) || [];
    for (var i = 0; i < P.length; i++) out[P[i].id] = P[i];
    return out;
  }
  var PM = null;
  function propOf(id) { if (!PM) PM = propsMap(); return PM[id] || null; }

  function dealTagsHTML(arr) {
    if (!arr || !arr.length) return '';
    return arr.map(function (t) { return '<span class="shq-mini on">' + esc(t) + '</span>'; }).join(' ');
  }

  /* ─────────────── 카드 목록 만들기 ─────────────── */
  function cardList(tab) {
    var d = D(), out = [];
    if (tab === '' || tab === 'pr') (d.pr || []).forEach(function (x) {
      out.push({ key: 'pr:' + x.id, kind: 'TR', date: x.date || '', at: x.at || x.date || '', o: x });
    });
    if (tab === '' || tab === 'buy') (d.buy || []).forEach(function (x) {
      out.push({ key: 'buy:' + x.id, kind: 'BUY', date: x.date || '', at: x.at || x.date || '', o: x });
    });
    if (tab === '' || tab === 'hq') (d.hq || []).forEach(function (x) {
      out.push({ key: 'hq:' + x.date, kind: 'HQ', date: x.date || '', at: x.date || '', o: x });
    });
    var q = norm(S.q);
    if (q) out = out.filter(function (c) { return hay(c).indexOf(q) >= 0; });
    out.sort(function (a, b) {
      var da = String(a.at || a.date), db = String(b.at || b.date);
      if (da !== db) return (S.sort === 'old') ? (da < db ? -1 : 1) : (da > db ? -1 : 1);
      var ord = { HQ: 0, TR: 1, BUY: 2 };
      return (ord[a.kind] || 0) - (ord[b.kind] || 0);
    });
    return out;
  }
  function hay(c) {
    var x = c.o, p = [];
    if (c.kind === 'HQ') {
      p.push(x.date, x.title, x.summary, (x.dealTags || []).join(' '));
      (x.sections || []).forEach(function (s) {
        p.push(s.name);
        (s.items || []).forEach(function (it) { p.push(it.title, it.summary, it.speaker, it.state, it.text, (it.dealTags || []).join(' ')); });
      });
      if (x.rawText) p.push(x.rawText.slice(0, 4000));
    } else {
      p.push(x.title, x.client, x.sector, x.region, x.area, x.price, x.rent, x.timeline, x.dealType, x.status, x.source, x.typeLabel);
      (x.memo || []).forEach(function (kv) { p.push(kv.k, kv.v); });
    }
    return norm(p.join(' '));
  }

  /* ─────────────── 카드 HTML ─────────────── */
  function tagHTML(c) {
    if (c.kind === 'TR') return '<span class="shq-tag pr">TR</span>';
    if (c.kind === 'BUY') return '<span class="shq-tag buy">매입</span>';
    return '<span class="shq-tag hq">팀장회의</span>';
  }
  function moneyLine(x) {
    if (x.kind === 'TR') return [x.rent, x.price].filter(Boolean).join(' · ');
    return [x.price, x.rent].filter(Boolean).join(' · ');
  }
  function cardHTML(c) {
    var x = c.o, open = !!S.open[c.key];
    var isHq = c.kind === 'HQ';
    var title, sub, own, mat, num, st, detail;
    if (isHq) {
      var itc = x.itemCount || 0;
      var secN = (x.sections || []).length;
      var bodyN = itc ? (itc + '개 항목') : ('원문 ' + nf((x.rawText || '').length) + '자');
      title = '팀장회의 ' + x.date;
      sub = (x.title && x.title !== '팀장회의록' ? x.title : (secN ? secN + '개 섹션' : '회의록'));
      own = '<span class="k">구분</span>팀장회의록';
      mat = '<span class="k">일자</span>' + esc(x.date);
      num = '<span class="k">분량</span>' + esc(bodyN) + (secN ? '<small>' + nf(secN) + '개 섹션</small>' : '');
      st = dealTagsHTML(x.dealTags) + '<span class="sub">게이트 팀원 공개</span>';
    } else {
      title = x.title || '제목 미기재';
      sub = [x.region, x.sector].filter(Boolean).join(' · ');
      own = '<span class="k">요청</span>' + esc(x.client || '비공개 수요처');
      mat = '<span class="k">일자</span>' + esc(x.date || '-');
      var a = x.area || '', m = moneyLine(x);
      num = (a ? '<span class="k">규모</span>' + esc(a) : '<span class="k">규모</span><span class="mut">미기재</span>') +
        (m ? '<small>' + esc(m) + '</small>' : '');
      st = '<span class="shq-mini' + (x.status === '후보제시' ? ' on' : '') + '">' + esc(x.status || '접수') + '</span>' +
        (x.sector ? '<span class="sub">' + esc(x.sector) + '</span>' : '');
    }
    return '<div class="liwrap' + (open ? ' open' : '') + '" id="shq-' + esc(c.key).replace(/[^a-zA-Z0-9_-]/g, '-') + '">' +
      '<div class="li shq" data-shq-open="' + esc(c.key) + '">' +
        '<div class="c-sec">' + tagHTML(c) + '</div>' +
        '<div class="c-nm"><b>' + esc(title) + '</b>' + (sub ? '<span class="sub">' + esc(sub) + '</span>' : '') + '</div>' +
        '<div class="c-own">' + own + '</div>' +
        '<div class="c-mat">' + mat + '</div>' +
        '<div class="c-num">' + num + '</div>' +
        '<div class="c-st">' + st + '</div>' +
        '<div class="c-pin"><span class="chev">' + (open ? '닫기' : '상세') + '</span></div>' +
      '</div>' +
      (open ? '<div class="detail shq-detail">' + detailHTML(c) + '</div>' : '') +
    '</div>';
  }

  /* ─────────────── 상세 HTML: TR·매입 ─────────────── */
  function kvRow(k, v) {
    return '<dt>' + esc(k) + '</dt><dd>' + v + '</dd>';
  }
  function reqDetailHTML(x) {
    var left = [];
    left.push(kvRow('유형', esc(x.typeLabel || (x.kind === 'TR' ? 'TR · 임차의뢰' : '매입 · 투자 의향'))));
    left.push(kvRow('요청 주체', val(x.client, '비공개 수요처')));
    left.push(kvRow('거래 구분', val(x.dealType)));
    left.push(kvRow('섹터', val(x.sector)));
    left.push(kvRow('권역', val(x.region)));
    left.push(kvRow('규모', val(x.area)));
    if (x.price) left.push(kvRow('예산 · 금액', esc(x.price)));
    if (x.rent) left.push(kvRow(x.kind === 'TR' ? '희망 임대료' : '임대료 · 조건', esc(x.rent)));
    left.push(kvRow('시기', val(x.timeline)));
    left.push(kvRow('상태', esc(x.status || '접수')));
    if (x.lat != null && x.lng != null) left.push(kvRow('좌표', esc(String(x.lat) + ', ' + String(x.lng))));

    var memo = x.memo || [];
    var right = memo.length
      ? '<dl class="kv shq-memo">' + memo.map(function (kv) { return kvRow(kv.k, esc(kv.v)); }).join('') + '</dl>'
      : '<p class="kv-val"><span class="mut">접수 메모가 없습니다.</span></p>';

    return '<div class="dsum">' +
        '<div><b>' + esc(x.date || '-') + '</b>접수일</div>' +
        '<div><b>' + esc(x.typeLabel || (x.kind === 'TR' ? 'TR' : '매입')) + '</b>유형</div>' +
        '<div><b>' + esc(x.status || '접수') + '</b>상태</div>' +
      '</div>' +
      '<div class="dcols">' +
        '<div class="dcol"><div class="dsec"><h3>요청 조건</h3><dl class="kv">' + left.join('') + '</dl></div></div>' +
        '<div class="dcol"><div class="dsec"><h3>접수 내용</h3>' + right + '</div>' +
          '<div class="dsec"><h3>출처</h3><p class="kv-val">딜브릿지 접수 · ' + val(x.source, '접수 경로 미기재') + '</p>' +
          '<p class="shq-detail-note">개인 연락처·이메일·전화는 제외했습니다. 요청 주체는 딜브릿지 블라인드 표기입니다.</p></div>' +
        '</div>' +
      '</div>';
  }

  /* ─────────────── 상세 HTML: 팀장회의 ─────────────── */
  function hqItemHTML(it) {
    var metaBits = [];
    if (it.speaker) metaBits.push('<span class="shq-mini">' + esc(it.speaker) + '</span>');
    if (it.state) metaBits.push('<span class="shq-mini on">' + esc(it.state) + '</span>');
    if (it.due) metaBits.push('<span class="shq-mini">기한 ' + esc(it.due) + '</span>');
    (it.dealTags || []).forEach(function (t) { metaBits.push('<span class="shq-mini">' + esc(t) + '</span>'); });
    var p = it.asset ? propOf(it.asset) : null;
    if (p) metaBits.push('<a class="lnk" href="#/asset/' + encodeURIComponent(it.asset) + '">' + esc(p.name) + ' 물건 보기 →</a>');
    return '<div class="shq-it">' +
      '<div class="shq-it-h">' + esc(it.title || '') + '</div>' +
      (metaBits.length ? '<div class="shq-it-m">' + metaBits.join('') + '</div>' : '') +
      (it.text ? '<p class="shq-it-t">' + esc(it.text) + '</p>' : '') +
    '</div>';
  }
  function hqDetailHTML(x) {
    var itc = x.itemCount || 0;
    var secN = (x.sections || []).length;
    var h = '<div class="dsum">' +
      '<div><b>' + esc(x.date) + '</b>회의일</div>' +
      (secN ? '<div><b>' + nf(secN) + '</b>섹션</div>' : '') +
      (itc ? '<div><b>' + nf(itc) + '</b>항목</div>' : '') +
      (x.rawText ? '<div><b>' + nf((x.rawText || '').length) + '</b>원문 글자</div>' : '') +
    '</div>';
    if (x.summary) h += '<p class="shq-detail-note">' + esc(x.summary) + '</p>';
    if ((x.dealTags || []).length) h += '<p style="margin:8px 0 0">' + dealTagsHTML(x.dealTags) + '</p>';
    h += '<p class="shq-detail-note">딜브릿지 원본은 관리자 전용 표기였던 팀장회의록입니다 — 팀 공유를 위해 게이트 통과 팀원 전원에게 공개합니다(사용자 지시 2026-12-24).</p>';

    if (secN) {
      h += (x.sections || []).map(function (sec) {
        return '<div class="shq-sec"><h3>' + esc(sec.name || '기타') + '</h3>' +
          (sec.items || []).map(hqItemHTML).join('') + '</div>';
      }).join('');
    }
    if (x.rawText) {
      if (secN) {
        h += '<details class="shq-raw-details"><summary>회의록 원문 전문 보기 (' + nf(x.rawText.length) + '자)</summary>' +
          '<div class="shq-rawtext">' + esc(x.rawText) + '</div></details>';
      } else {
        h += '<div class="dsec"><h3>회의록 원문' + (x.title && x.title !== '팀장회의록' ? ' — ' + esc(x.title) : '') + '</h3>' +
          '<div class="shq-rawtext">' + esc(x.rawText) + '</div></div>';
      }
    }
    h += '<div class="dsec"><h3>출처</h3><p class="kv-val">딜브릿지 행정(admin) 시트 · 팀장회의록 ' + esc(x.date) + '</p>' +
      '<p class="shq-detail-note">개인 연락처·이메일·전화는 제외했습니다. 회의록 원문에 섞인 이메일·전화번호도 지웠습니다.</p></div>';
    return h;
  }
  function detailHTML(c) {
    return c.kind === 'HQ' ? hqDetailHTML(c.o) : reqDetailHTML(c.o);
  }

  /* ─────────────── 화면 ─────────────── */
  function subTabs(items, curKey) {
    return '<div class="subtabs">' + items.map(function (it) {
      return '<a href="' + it[0] + '" class="' + (curKey === it[1] ? 'on' : '') + '">' + esc(it[1]) +
        (it[2] != null ? '<span class="n">' + nf(it[2]) + '</span>' : '') + '</a>';
    }).join('') + '</div>';
  }
  function tabKeyOf(arg) {
    var a = String(arg || '').toLowerCase();
    if (a === 'pr' || a === 'buy' || a === 'hq') return a;
    return '';
  }
  function tabLabelOf(key) {
    return { '': '전체', pr: 'TR · 임차의뢰', buy: '매입 · 투자 의향', hq: '팀장회의' }[key] || '전체';
  }

  function render(arg, arg2) {
    var v = document.getElementById('view');
    if (!v) return;
    var key = tabKeyOf(arg);
    S.tab = key;
    if (arg2) {
      var d2 = String(arg2);
      if (key === 'hq' || /^\d{4}-\d{2}-\d{2}$/.test(d2)) {
        S.open = {}; S.open['hq:' + d2.replace(/^hq[-:]/, '')] = 1; saveState();
      }
    }
    var d = D(), m = meta(), cs = m.counts || {};
    var prN = (d.pr || []).length, buyN = (d.buy || []).length, hqN = (d.hq || []).length;
    var hqItems = cs.hqItems != null ? cs.hqItems : (d.hq || []).reduce(function (n, x) { return n + (x.itemCount || 0); }, 0);
    var total = prN + buyN + hqN;

    var h = '<div class="phead"><div><h1>정보 공유</h1>' +
      '<p class="lead">딜브릿지에 접수된 <b>TR(임차의뢰)</b>·<b>매입(투자 의향)</b>과 <b>팀장회의록</b>을 물건 카드와 같은 목록·상세 구조로 모았습니다. 게이트로 들어온 팀원이면 누구나 일반 모드에서 봅니다. 개인 연락처·이메일·전화는 싣지 않았습니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(m.asOf || '2026-12-24') + '<br>딜브릿지 라이브 스냅샷' + (m.builtAt ? ' · ' + esc(m.builtAt) : '') + '</div></div>';

    h += subTabs([
      ['#/share', '전체', total],
      ['#/share/pr', 'TR · 임차의뢰', prN],
      ['#/share/buy', '매입 · 투자 의향', buyN],
      ['#/share/hq', '팀장회의', hqN]
    ], tabLabelOf(key));

    h += '<div class="sumline">' +
      '<div><b>' + nf(prN) + '</b>TR · 임차의뢰</div>' +
      '<div><b>' + nf(buyN) + '</b>매입 · 투자 의향</div>' +
      '<div><b>' + nf(hqN) + '</b>팀장회의</div>' +
      '<div><b>' + nf(hqItems) + '</b>회의 세부 항목</div>' +
      '<div class="ex"><b>' + nf(total) + '</b>카드 전체</div></div>';

    h += '<div class="tools">' +
      '<input type="search" id="shqQ" class="shq-q" placeholder="권역·섹터·물건·회의 내용 검색" value="' + esc(S.q) + '">' +
      '<select id="shqSort">' +
        '<option value="recent"' + (S.sort === 'recent' ? ' selected' : '') + '>최신순</option>' +
        '<option value="old"' + (S.sort === 'old' ? ' selected' : '') + '>오래된순</option>' +
      '</select>' +
      '<span class="sp"></span><span class="cnt">' + esc(tabLabelOf(key)) + '</span></div>';

    var list = cardList(key);
    h += '<div class="fcount"><b>' + nf(list.length) + '</b><span class="note">건 표시' +
      (S.q ? ' · 검색어 “' + esc(S.q) + '”' : ' · 검색 없음') + ' · 목록에서 상세를 엽니다</span></div>';

    if (!list.length) {
      h += '<div class="shq-empty">조건에 맞는 정보가 없습니다. 검색어를 지우거나 다른 하위 탭을 골라 보십시오.</div>';
    } else {
      var shown = list.slice(0, S.limit);
      h += '<div class="lst">' + shown.map(cardHTML).join('') + '</div>';
      if (list.length > shown.length) {
        h += '<div class="more"><button class="btn" id="shqMore" type="button">더 보기 (' + nf(list.length - shown.length) + ')</button></div>';
      }
    }

    h += '<p class="footnote">원본: 딜브릿지(DealBridge) 라이브 시트 — 접수(requests: TR 임차의뢰·매입) · 행정(admin: 팀장회의)을 ' +
      esc(m.builtAt || m.asOf || '2026-12-24') + '에 조회해 정적 스냅샷으로 담았습니다(자동 동기화 아님). ' +
      '개인 연락처·이메일·전화는 제외했고, 요청 주체는 딜브릿지 블라인드 표기를 씁니다. ' +
      '검증용으로 종결된 테스트 접수는 뺐습니다. 딜브릿지 접수 목록의 월간(월요)회의록은 이 탭의 팀장회의에 포함하지 않았습니다.</p>';

    v.innerHTML = h;
    bind(v);
  }

  function bind(v) {
    var items = v.querySelectorAll('[data-shq-open]');
    Array.prototype.forEach.call(items, function (el) {
      el.addEventListener('click', function (e) {
        if (e.target.closest('a')) return;
        e.preventDefault();
        var k = el.getAttribute('data-shq-open');
        var y = (typeof window.scrollY === 'number') ? window.scrollY : 0;
        if (S.open[k]) delete S.open[k]; else S.open[k] = 1;
        saveState();
        render(S.tab);
        window.scrollTo(0, y);
      });
    });
    var q = v.querySelector('#shqQ');
    if (q) {
      q.addEventListener('input', function () {
        clearTimeout(q._t);
        q._t = setTimeout(function () {
          S.q = String(q.value || '').trim();
          saveState();
          var y = (typeof window.scrollY === 'number') ? window.scrollY : 0;
          render(S.tab);
          window.scrollTo(0, y);
          var q2 = document.getElementById('shqQ');
          if (q2) { q2.focus(); try { q2.setSelectionRange(q2.value.length, q2.value.length); } catch (e) { /* noop */ } }
        }, 220);
      });
      q.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          S.q = String(q.value || '').trim(); saveState();
          var y = (typeof window.scrollY === 'number') ? window.scrollY : 0;
          render(S.tab); window.scrollTo(0, y);
        }
      });
    }
    var so = v.querySelector('#shqSort');
    if (so) so.addEventListener('change', function () {
      S.sort = so.value === 'old' ? 'old' : 'recent'; saveState();
      var y = (typeof window.scrollY === 'number') ? window.scrollY : 0;
      render(S.tab); window.scrollTo(0, y);
    });
    var mb = v.querySelector('#shqMore');
    if (mb) mb.addEventListener('click', function () {
      S.limit += 200;
      var y = (typeof window.scrollY === 'number') ? window.scrollY : 0;
      render(S.tab); window.scrollTo(0, y);
    });
  }

  window.JKCM_SHARE = {
    view: function (arg, arg2) {
      document.title = '정보 공유 · JK 캐피탈마켓';
      render(arg || '', arg2 || '');
    },
    counts: function () {
      var d = D();
      return { pr: (d.pr || []).length, buy: (d.buy || []).length, hq: (d.hq || []).length,
        total: (d.pr || []).length + (d.buy || []).length + (d.hq || []).length };
    },
    _state: S
  };
})();
