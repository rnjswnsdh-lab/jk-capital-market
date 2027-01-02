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
  /* Project GD — 강남 18블록(44필지) 지도 — assets/gn18.js (2026-12-18 · 2026-12-23 삼성동 143-5 포함).
     화면에 보이는 이름은 Project GD 로 통일합니다(해시 #/gn18·변수 gn18 은 링크 호환용으로 유지).
     외부 공개용이므로 매도인 실명·가격·권리관계 상세는 넣지 않습니다. */
  var GN = window.JKCM_GN18 || { blocks: [] }, GNB = GN.blocks || [], GNM = GN.meta || {};
  /* 종전부동산 — gov_move_data.js(2026-12-20, 100건) 목록. 물건 DB와 섞지 않고 별도 탭에서 봅니다.
     2026-12-23 보강판: 누락 좌표 지오코딩(99/100) + 기관별 하위 보유·개발 부동산(sub_assets, 16개 기관 53건 — 최근 인수·개발 매칭 8건 병합 포함).
     2026-12-24 보강③: 2026-12-23 「제2차 공공기관 지방이전 계획」 확정 174개 기관(gm-101~gm-274) + 부산 배치 세종→부산 2개 기관(gm-275~gm-276) 추가 → 모두 276건.
     최근 인수·개발 48건(신규 7개 기관)은 public_recent_data.js(JKCM_GOVMOVE_RECENT) 별도 섹션·지도 핀. */
  var GM = window.JKCM_GOVMOVE || [], GMO = window.JKCM_GOVMOVE_OVERVIEW || {};
  var GMM = (window.NAI_GOVMOVE_DATA_ENRICHED && window.NAI_GOVMOVE_DATA_ENRICHED.meta) || {};
  /* 🏢 공제회·공공기관 최근(2023~2026) 인수·개발 48건 (신규 7개 기관) — assets/public_recent_data.js (2026-12-23) */
  var GMR = window.JKCM_GOVMOVE_RECENT || { meta: {}, items: [], fund_mandates: [], no_recent_confirmed: [] };
  var GMRITEMS = (GMR && Array.isArray(GMR.items)) ? GMR.items : [];
  var GOV_ALL = GM.concat(GMRITEMS);

  /* ── 🏛️ 종전부동산 / 공공기관 — 탭·2D·3D 지도 공용 카드 빌더 (2026-12-23) ──
     · 지도 레이어(map.js · dev/map3d.js)와 종전부동산 탭이 같은 카드 HTML 을 씁니다(window.JKCM_GOV).
     · 카드 안의 [📍 지도에서 보기]·[종전부동산 탭에서 보기]는 document 위임 핸들러가 처리합니다. */
  function govHasCoord(o) { return !!(o && typeof o.lat === 'number' && typeof o.lng === 'number' && isFinite(o.lat) && isFinite(o.lng)); }
  function govById(id) { for (var i = 0; i < GOV_ALL.length; i++) if (GOV_ALL[i].id === id) return GOV_ALL[i]; return null; }
  function govRecentById(id) { for (var i = 0; i < GMRITEMS.length; i++) if (GMRITEMS[i].id === id) return GMRITEMS[i]; return null; }
  function govPinCls(r) { return (r && r.kind === 'recent') ? ('r-' + (r.badge || 'unknown')) : ('g-' + govGradeCls(r && r.grade)); }
  function govGradeCls(g) { if (g === '확정') return 'confirmed'; if (g === '높음') return 'high'; if (g === '검토 중') return 'review'; return 'unknown'; }
  function govSubCls(st) {
    st = String(st || '');
    if (st.indexOf('개발') >= 0) return 'dev';
    if (st.indexOf('매각 완료') >= 0) return 'sold';
    if (st.indexOf('매각') >= 0) return 'sell';
    if (st.indexOf('임대') >= 0 || st.indexOf('임차') >= 0) return 'lease';
    return 'own';
  }
  function govAreaText(r) {
    var s = r.site || '미확인', f = r.floor || '미확인';
    if (s === '미확인' && f === '미확인') return '미확인';
    return '대지 ' + s + ' · 연면적 ' + f;
  }
  /* 하위 보유·개발 부동산 목록 — opt.tab: 종전부동산 탭(상세·출처·📍 지도에서 보기), 기본: 지도 플로팅 카드(행 클릭 → 이동) */
  function govSubListHTML(r, opt) {
    opt = opt || {};
    var subs = (r && Array.isArray(r.sub_assets)) ? r.sub_assets : [];
    if (!subs.length) return '<div class="gmv-subs gmv-subs-none">하위 보유·개발 부동산 — <b>' + esc(r.sub_assets_status || '공개자료 미확인') + '</b></div>';
    var h = '<div class="gmv-subs"><div class="gmv-subh">하위 보유·개발 부동산 <b>' + subs.length + '건</b>' +
      (opt.tab ? '' : '<span>항목을 누르면 해당 위치로 이동</span>') + '</div>';
    if (opt.tab) {
      h += '<ul class="gmv-sublist">';
      subs.forEach(function (s, idx) {
        var ok = govHasCoord(s);
        h += '<li class="gmv-subitem" data-gov-subitem="' + esc(r.id) + '|' + idx + '">' +
          '<div class="gmv-subtop"><span class="gmv-sub-st st-' + govSubCls(s.status) + '">' + esc(s.status || '미확인') + '</span>' +
          '<b class="gmv-subnm">' + esc(s.name || '') + '</b></div>' +
          '<div class="gmv-subad">' + esc(s.address || '미확인') + (s.area && s.area !== '미확인' ? ' · ' + esc(s.area) : '') + '</div>' +
          (s.note ? '<div class="gmv-subnt">' + esc(s.note) + '</div>' : '') +
          (s.sources && s.sources.length ? '<div class="gmv-subs-src">' + s.sources.slice(0, 6).map(function (x) {
            return x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.name) + '</a>' : esc(x.name);
          }).join(' · ') + '</div>' : '') +
          '<div class="gmv-submaprow">' + (ok
            ? '<button type="button" class="btn sm" data-gov-submap="' + esc(r.id) + '|' + idx + '">📍 지도에서 보기</button>'
            : '<span class="gmv-nocoord">좌표 미확인 — 지도에 표시하지 않습니다</span>') + '</div></li>';
      });
      h += '</ul></div>';
      return h;
    }
    subs.forEach(function (s, idx) {
      var ok = govHasCoord(s);
      h += '<button type="button" class="gmv-subrow' + (ok ? '' : ' is-nocoord') + '" data-gov-sub="' + idx + '"' +
        (ok ? '' : ' disabled title="좌표 미확인 — 지도에서 이동할 수 없습니다"') + '>' +
        '<span class="gmv-sub-st st-' + govSubCls(s.status) + '">' + esc(s.status || '미확인') + '</span>' +
        '<span class="gmv-subnm">' + esc(s.name || '') + '</span>' +
        '<span class="gmv-subad">' + esc(s.address || '미확인') + (s.area && s.area !== '미확인' ? ' · ' + esc(s.area) : '') + (ok ? '' : ' · 좌표 미확인') + '</span></button>';
    });
    h += '</div>';
    return h;
  }
  function govSrcHTML(r, n) {
    if (!r.sources || !r.sources.length) return '';
    n = n || 6;
    var h = '<div class="gmv-src"><i>출처</i>';
    r.sources.slice(0, n).forEach(function (s) {
      h += '<div class="gmv-srcrow">' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.name) + '</a>' : esc(s.name)) + (s.date ? ' <span>' + esc(s.date) + '</span>' : '') + '</div>';
    });
    if (r.sources.length > n) h += '<div class="gmv-srcrow gmv-srcmore">외 ' + (r.sources.length - n) + '건 (종전부동산 탭 상세에서 전체 보기)</div>';
    h += '</div>';
    return h;
  }
  /* 지도(2D·3D) 위 플로팅 카드 — 종전부동산 상세내역 + 하위 보유·개발 부동산 목록 */
  function govCardHTML(r, group) {
    var h = '<div class="gmv-card" data-gov-card="' + esc(r.id) + '">' +
      '<button type="button" class="gmv-x" data-gov-close aria-label="닫기">✕</button>' +
      '<div class="gmv-top"><span class="gmv-grade g-' + govGradeCls(r.grade) + '">' + esc(r.grade || '미확인') + '</span>' +
      '<span class="gmv-cat">' + esc(r.category || '') + '</span></div>' +
      '<b class="gmv-org">' + esc(r.org) + '</b>' +
      '<div class="gmv-bld">' + esc(r.building || '') + '</div>';
    if (group && group.length > 1) {
      h += '<div class="gmv-tabs">' + group.map(function (x) {
        return '<button type="button" class="gmv-tab' + (x.id === r.id ? ' on' : '') + '" data-gov-tabitem="' + esc(x.id) + '">' + esc(String(x.org || '').slice(0, 14)) + '</button>';
      }).join('') + '</div>';
    }
    h += '<div class="gmv-rows">' +
      '<div class="gmv-full"><i>주소</i><b>' + esc(r.address || '미확인') + (r.jibun && r.jibun !== '미확인' ? ' <span class="gmv-jb">(' + esc(r.jibun) + ')</span>' : '') + '</b></div>' +
      '<div><i>면적</i><b>' + esc(govAreaText(r)) + '</b></div>' +
      '<div><i>이전·처분</i><b>' + esc(r.dest || '미확인') + '</b></div>' +
      '<div><i>단계</i><b>' + esc(r.stage || '미확인') + '</b></div>' +
      '<div><i>시기</i><b>' + esc(r.timing || '미확인') + '</b></div>' +
      (r.tenure ? '<div><i>소유</i><b>' + esc(r.tenure) + '</b></div>' : '') +
      '</div>';
    if (r.areaNote) h += '<div class="gmv-an">' + esc(r.areaNote) + '</div>';
    if (r.gradeBasis) h += '<div class="gmv-basis">' + esc(r.gradeBasis) + '</div>';
    if (r.note) h += '<div class="gmv-note2">' + esc(r.note) + '</div>';
    h += govSubListHTML(r);
    h += govSrcHTML(r, 5);
    h += '<div class="gmv-act"><button type="button" class="btn sm" data-gov-tab="' + esc(r.id) + '">종전부동산 탭에서 보기</button>' +
      '<span class="gmv-asof">기준일 ' + esc(r.asof || '2026-12-20') + '</span></div></div>';
    return h;
  }
  function govSubCardHTML(r, s, idx) {
    var h = '<div class="gmv-card gmv-subcard" data-gov-subcard="' + esc(r.id) + '|' + idx + '">' +
      '<button type="button" class="gmv-x" data-gov-close aria-label="닫기">✕</button>' +
      '<div class="gmv-top"><span class="gmv-sub-st st-' + govSubCls(s.status) + '">' + esc(s.status || '미확인') + '</span>' +
      '<span class="gmv-cat">' + esc(r.org) + ' · 하위 보유·개발 부동산</span></div>' +
      '<b class="gmv-org">' + esc(s.name || '') + '</b>' +
      '<div class="gmv-rows"><div class="gmv-full"><i>주소</i><b>' + esc(s.address || '미확인') + '</b></div>' +
      '<div class="gmv-full"><i>면적</i><b>' + esc(s.area || '미확인') + '</b></div></div>';
    if (s.note) h += '<div class="gmv-note2">' + esc(s.note) + '</div>';
    if (s.coordNote) h += '<div class="gmv-an">좌표: ' + esc(s.coordNote) + '</div>';
    if (s.sources && s.sources.length) {
      h += '<div class="gmv-src"><i>출처</i>';
      s.sources.slice(0, 5).forEach(function (x) {
        h += '<div class="gmv-srcrow">' + (x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.name) + '</a>' : esc(x.name)) + (x.date ? ' <span>' + esc(x.date) + '</span>' : '') + '</div>';
      });
      h += '</div>';
    }
    h += '<div class="gmv-act"><button type="button" class="btn sm" data-gov-back="' + esc(r.id) + '">← 기관 상세로</button>' +
      '<span class="gmv-asof">기준일 2026-12-23</span></div></div>';
    return h;
  }
  /* 최근 인수·개발 카드 — 2D·3D 지도 플로팅 카드 (기관·자산명·거래유형·금액·상태·일정·출처) */
  function govRecentCardHTML(r, group) {
    var h = '<div class="gmv-card gmv-rcard" data-gov-card="' + esc(r.id) + '">' +
      '<button type="button" class="gmv-x" data-gov-close aria-label="닫기">✕</button>' +
      '<div class="gmv-top"><span class="gmv-rbadge r-' + esc(r.badge) + '">' + esc(r.badge_label || '') + '</span>' +
      '<span class="gmv-cat">최근 인수·개발 · ' + esc(r.institution) + '</span></div>' +
      '<b class="gmv-org">' + esc(r.name) + '</b>' +
      '<div class="gmv-rows">' +
        '<div class="gmv-full"><i>주소</i><b>' + esc(r.address || '미확인') + '</b></div>' +
        '<div><i>면적</i><b>' + esc(r.area || '미확인') + '</b></div>' +
        '<div><i>거래유형</i><b>' + esc(r.deal_type || '미확인') + '</b></div>' +
        '<div class="gmv-full"><i>금액</i><b>' + esc(r.amount || '미확인') + '</b></div>' +
        '<div class="gmv-full"><i>상태</i><b>' + esc(r.status || '미확인') + '</b></div>' +
        '<div class="gmv-full"><i>일정</i><b>' + esc(r.timeline || '미확인') + '</b></div>' +
      '</div>';
    if (r.note) h += '<div class="gmv-note2">' + esc(r.note) + '</div>';
    if (r.coord_note) h += '<div class="gmv-an">좌표: ' + esc(r.coord_note) + '</div>';
    h += govSrcHTML(r, 5);
    h += '<div class="gmv-act"><button type="button" class="btn sm" data-gov-tab="' + esc(r.id) + '">종전부동산 탭에서 보기</button>' +
      '<span class="gmv-asof">기준일 ' + esc(r.asof || '2026-12-23') + '</span></div></div>';
    return h;
  }
  window.JKCM_GOV = { items: GOV_ALL, hasCoord: govHasCoord, byId: govById, cardHTML: function (r, g) { return (r && r.kind === 'recent') ? govRecentCardHTML(r, g) : govCardHTML(r, g); }, recentCardHTML: govRecentCardHTML, subCardHTML: govSubCardHTML, subListHTML: govSubListHTML, areaText: govAreaText, gradeCls: govGradeCls, subCls: govSubCls, pinCls: govPinCls, recentItems: GMRITEMS };

  /* 지도 [🏛️ 종전부동산 / 공공기관] 레이어 상태 — 2D·3D 가 같은 localStorage 값을 씁니다(기본 꺼짐). */
  var GOVKEY = 'jkcm:govlayer:v1';
  var GOVL = { on: (function () { try { return localStorage.getItem(GOVKEY) === '1'; } catch (e) { return false; } })() };
  var GOVPEND = null;
  function govSaveOn(on) { GOVL.on = !!on; try { localStorage.setItem(GOVKEY, GOVL.on ? '1' : '0'); } catch (e) { /* noop */ } }
  function govGoMap(id, sub) {
    GOVPEND = { id: id, sub: (sub == null ? -1 : sub) };
    govSaveOn(true);
    if ((location.hash || '') === '#/map') mapView(); else location.hash = '#/map';
  }
  window.JKCM_GOV_TAB = function (id) {
    if (id) { if (govRecentById(id)) ST.govROpen = id; else ST.govOpen = id; save(); }
    if ((location.hash || '') === '#/gov') govView(); else location.hash = '#/gov';
    if (id) setTimeout(function () {
      var el = document.querySelector('[data-gr-id="' + id + '"]') || document.getElementById('gmRecent');
      if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: 'center' }); } catch (e) { /* noop */ } }
    }, 260);
  };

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
  ST.pin = ST.pin || {}; ST.st = ST.st || {}; ST.log = ST.log || {}; ST.f = ST.f || {}; ST.contacts = ST.contacts || {}; ST.proj = ST.proj || {}; ST.moved = ST.moved || {}; ST.sict = ST.sict || {};
  ST.judge = ST.judge || {}; ST.judgeAt = ST.judgeAt || {};
  function save() { try { localStorage.setItem(SKEY, JSON.stringify(ST)); } catch (e) {} }
  /* 자산 판단 상태 — 2026-12-24 지시로 '수임 추진'·'보류'·'미정' 3개로 축소.
     표시 라벨은 2026-12-24 지시로 '패스' → '보류'로 변경(내부 값·저장값 'pass' 와 옛 표기 '패스'는 그대로 호환).
     옛 값('review'·'검토'·'me'·'내가 할 가능성 있음')은 읽을 때 'none'(미정)으로 정규화합니다. */
  var JUDGE_OPTS = [['go', '수임 추진'], ['pass', '보류'], ['none', '미정']];
  function judgeNorm(v) {
    v = String(v == null ? '' : v).trim();
    if (v === 'go' || v === '수임 추진') return 'go';
    if (v === 'pass' || v === '패스' || v === '보류') return 'pass';
    return 'none';
  }
  function judgeLabel(v) { var k = judgeNorm(v); return k === 'go' ? '수임 추진' : k === 'pass' ? '보류' : '미정'; }
  /* 판단(수임 추진·보류) — 같은 물건의 모든 [data-judge] 요소(물건 리스트 행·역산 매각가 표 순위 칸·상세 칩)를
     한 상태로 맞춥니다. data-judge="id|옵션" · data-jtoggle="1" 이면 같은 옵션을 다시 누를 때 해제(미정). */
  function syncJudge(id) {
    var cur = judgeNorm((ST.judge || {})[id]);
    var els = document.querySelectorAll('[data-judge]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var v = String(el.getAttribute('data-judge') || '').split('|');
      if (v[0] !== String(id)) continue;
      var on = judgeNorm(v[1]) === cur;
      var cl = String(el.className || '').replace(/\bon\b/g, ' ').replace(/\s+/g, ' ').trim();
      el.className = cl + (on ? ' on' : '');
      if (el.tagName === 'LABEL') { var inp = el.querySelector('input'); if (inp) inp.checked = on; }
    }
  }
  /* 2026-12-25 지시 — '수임 추진'(go)과 '탭핑 지정'(ST.pin['asset:<id>'])은 같은 상태입니다.
     판단(ST.judge)을 바꾸는 이 한 곳에서 상단 「수임 추진 물건」 목록(=탭핑 기록 ST.pin)·활동 기록을 함께 맞춥니다.
     · 수임 추진으로 바꾸면 탭핑 지정: ST.pin['asset:<id>'] = { at } (지정 시각) · 기록 「수임 추진 — 회의 안건으로 올림」
     · 보류·미정으로 바꾸면 탭핑 해제: ST.pin 기록을 지우고 · 기록 「수임 추진 해제 — 재개」 */
  function setJudge(id, v) {
    var to = judgeNorm(v), prev = judgeNorm((ST.judge || {})[id]);
    var at = nowStr();
    ST.judge = ST.judge || {}; ST.judge[id] = to;
    ST.judgeAt = ST.judgeAt || {}; ST.judgeAt[id] = at;
    ST.pin = ST.pin || {};
    var pk = 'asset:' + id;
    if (to === 'go') {
      if (!ST.pin[pk]) ST.pin[pk] = { at: at };
      if (prev !== 'go') tapAct(id, '수임 추진 — 회의 안건으로 올림');
    } else if (prev === 'go') {
      delete ST.pin[pk];
      tapAct(id, '수임 추진 해제 — 재개');
    }
    save();
    cmJudgePush(id);   /* 서버에도 비동기로 저장 — 실패해도 이 브라우저 값은 그대로 (2026-12-28) */
  }
  function tapAct(id, note) {
    var arr = readAct('asset', id);
    arr.push({ d: todayStr(), type: '수임 추진', who: '', note: note, next: '', nd: '', at: nowStr() });
    writeAct('asset', id, arr);
  }
  window.JKCM_JUDGE = {
    get: function (id) { return judgeNorm((ST.judge || {})[id]); },
    set: function (id, v) { if (isTeam()) return; setJudge(id, v); syncJudge(id); }
  };
  /* ── 수임 추진·보류(판단) 서버 동기화 — 2026-12-28 지시 ─────────────────────────
     · 지금까지 판단(ST.judge)·탭핑 지정(ST.pin['asset:<id>'])은 이 브라우저(localStorage jkcm:state:v2)에만 있어
       다른 기기·브라우저에서 열거나 로그아웃 뒤 다시 들어오면 사라졌습니다.
     · 저장: Apps Script `meta` 시트 key-value 한 줄(키 cm_judge_state:jkcm) — CmJudgeState.gs
         GET  ?type=cm_judge_state&token=…                              → { ok, judge:{ <id>:{ v, at } } }
         POST  action=cm_judge_save { token, judge:{ <id>:{ v, at } } }  → 서버가 물건별 at 최신 우선으로 병합해 돌려줍니다
     · 인증: 접속 게이트 토큰(jkcm:gate:v1 의 tok — 접속코드 해시 또는 이메일 OTP 세션 토큰). 서버가 관리자만 허용합니다.
     · 화면: 누르는 즉시 localStorage 에 저장(즉시 반응) → 서버에는 비동기로 보냅니다.
       실패하면 `jkcm:judgequeue:v1` 에 남겨 두고 다음 접속·다음 판단 변경 때 다시 보냅니다(로컬 값은 그대로 유지).
     · 병합: 물건별 시각(at, KST 'YYYY-MM-DD HH:mm')이 더 새로운 쪽이 이깁니다. 'none' 도 at 과 함께 남겨 지운 것도 전파합니다. */
  var CJS = { busy: false, again: false, state: 'idle', retry: 0 };
  var CJQ = 'jkcm:judgequeue:v1';
  function cmJudgeTok() {
    var g = gateState();
    return String((g && g.tok) || CTS.tok || '');
  }
  function cmJudgeQRead() {
    try { var o = JSON.parse(localStorage.getItem(CJQ) || '{}'); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; } catch (e) { return {}; }
  }
  function cmJudgeQWrite(q) {
    try { if (q && Object.keys(q).length) localStorage.setItem(CJQ, JSON.stringify(q)); else localStorage.removeItem(CJQ); } catch (e) {}
  }
  /* 이 브라우저의 판단 기록 — 값과 물건별 시각(at). 시각이 없는 옛 기록은 at '' 로 둡니다. */
  function cmJudgeLocalRecs() {
    var out = {}, j = ST.judge || {}, ja = ST.judgeAt || {}, pin = ST.pin || {};
    Object.keys(j).forEach(function (id) {
      var v = judgeNorm(j[id]);
      out[id] = { v: v, at: String(ja[id] || (v === 'go' ? ((pin['asset:' + id] || {}).at || '') : '') || '') };
    });
    /* 2026-12-25 이전 '탭핑 지정'만 있고 판단이 없던 기록 → unifyPinJudge 와 같은 해석으로 '수임 추진' */
    Object.keys(pin).forEach(function (k) {
      if (k.indexOf('asset:') !== 0) return;
      var id = k.slice(6);
      if (out[id]) return;
      out[id] = { v: 'go', at: String((pin[k] || {}).at || '') };
    });
    return out;
  }
  function cmJudgeSnap() {
    var j = ST.judge || {}, o = {};
    Object.keys(j).sort().forEach(function (id) { o[id] = judgeNorm(j[id]) + '|' + String((ST.judgeAt || {})[id] || ''); });
    return JSON.stringify(o);
  }
  /* 서버 상태를 이 브라우저에 합칩니다 — 물건별 at 이 더 새로운 쪽이 이깁니다. 바뀌면 true. */
  function cmJudgeMerge(serverJudge) {
    var before = cmJudgeSnap();
    var loc = cmJudgeLocalRecs(), ids = {}, out = {};
    Object.keys(loc).forEach(function (id) { ids[id] = 1; });
    Object.keys(serverJudge || {}).forEach(function (id) { ids[id] = 1; });
    Object.keys(ids).forEach(function (id) {
      var L = loc[id] || null, S = (serverJudge || {})[id] || null;
      if (!S && !L) return;
      var la = L ? String(L.at || '') : '', sa = S ? String(S.at || '') : '';
      var pick = (S && (!L || sa > la)) ? S : L;
      out[id] = { v: judgeNorm(pick.v), at: String(pick.at || '') };
    });
    ST.judge = ST.judge || {}; ST.judgeAt = ST.judgeAt || {}; ST.pin = ST.pin || {};
    Object.keys(out).forEach(function (id) {
      var r = out[id], pk = 'asset:' + id;
      ST.judge[id] = r.v;
      if (r.at) ST.judgeAt[id] = r.at;
      if (r.v === 'go') { if (!ST.pin[pk]) ST.pin[pk] = { at: r.at || nowStr() }; else if (r.at) ST.pin[pk].at = r.at; }
      else delete ST.pin[pk];
    });
    save();
    return before !== cmJudgeSnap();
  }
  function cmJudgeRedraw() {
    try { var y = (typeof window.scrollY === 'number') ? window.scrollY : 0; route(); window.scrollTo(0, y); } catch (e) {}
  }
  function cmJudgeToast(msg) { try { if (typeof window.naiToast === 'function') window.naiToast(msg, true); } catch (e) {} }
  /* 이 브라우저에만 있는(또는 서버보다 새로운) 기록을 대기열에 올립니다. */
  function cmJudgeQueueLocal(srv) {
    var loc = cmJudgeLocalRecs(), q = cmJudgeQRead(), n = 0;
    Object.keys(loc).forEach(function (id) {
      var L = loc[id], S = (srv || {})[id];
      if (judgeNorm(L.v) === 'none' && !L.at) return;   /* 옛 '미정' 메모는 굳이 올리지 않습니다 */
      var same = S && judgeNorm(S.v) === judgeNorm(L.v) && String(S.at || '') === String(L.at || '');
      var newer = S && String(L.at || '') > String(S.at || '');
      if (!same && (!S || newer)) { q[id] = L; n++; }
    });
    if (n) cmJudgeQWrite(q);
    return n;
  }
  function cmJudgePush(id) {
    var recs = cmJudgeLocalRecs();
    if (!recs[id]) return;
    var q = cmJudgeQRead();
    q[id] = recs[id];
    cmJudgeQWrite(q);
    cmJudgeFlush();
  }
  function cmJudgeFlush() {
    if (CJS.busy) { CJS.again = true; return; }
    if (CJS.state === 'denied') return;
    var tok = cmJudgeTok(); if (!tok) return;
    var q = cmJudgeQRead(); var ids = Object.keys(q);
    if (!ids.length) return;
    var now = nowStr(), sent = {};
    ids.forEach(function (id) { if (!q[id].at) q[id].at = now; sent[id] = String(q[id].at || ''); });
    cmJudgeQWrite(q);
    CJS.busy = true;
    fetch(CMAPI, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'cm_judge_save', token: tok, judge: q }) })
      .then(function (r) { return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { return null; } })
      .then(function (j) {
        if (!j || !j.ok) {
          if (j && (j.error === 'readonly' || j.error === 'unauthorized')) { CJS.state = 'denied'; return; }
          throw new Error((j && j.error) || 'save_failed');
        }
        CJS.state = 'ready';
        var cur = cmJudgeQRead();
        Object.keys(sent).forEach(function (id) { if (cur[id] && String(cur[id].at || '') <= sent[id]) delete cur[id]; });
        cmJudgeQWrite(cur);
        if (j.judge) { var ch = cmJudgeMerge(j.judge); if (ch && !memLoginPending()) cmJudgeRedraw(); }
      })
      .catch(function () {
        CJS.state = 'fail';
        cmJudgeToast('수임 추진 서버 저장 실패 — 이 브라우저에 보관하고 다시 시도합니다');
        clearTimeout(CJS.retry);
        CJS.retry = setTimeout(function () { cmJudgeFlush(); }, 20000);
      })
      .then(function () {
        CJS.busy = false;
        if (CJS.again) { CJS.again = false; cmJudgeFlush(); }
      });
  }
  /* 페이지를 열면(게이트 통과 후) 서버의 판단을 받아 이 브라우저 값과 합칩니다. */
  function cmJudgePull() {
    var tok = cmJudgeTok();
    if (!tok) { CJS.state = 'noauth'; return; }
    CJS.state = 'loading';
    ctApiGet('type=cm_judge_state&token=' + encodeURIComponent(tok)).then(function (j) {
      if (!j) { CJS.state = 'fail'; return; }
      if (!j.ok) { CJS.state = (j.error === 'readonly' || j.error === 'unauthorized') ? 'denied' : 'fail'; return; }
      CJS.state = 'ready';
      var srv = j.judge || {};
      var changed = cmJudgeMerge(srv);
      if (changed && !memLoginPending()) cmJudgeRedraw();
      if (cmJudgeQueueLocal(srv)) cmJudgeFlush();
    }).catch(function () { CJS.state = 'fail'; });
  }
  /* ── 물건 상태·실거래 오버라이드 (2026-12-24 지시) ─────────────────────────
     물건 목록·역산 매각가 표의 「상태 · 실거래」 칸에서 고친 값을 이 브라우저에만 저장합니다.
     ST.propState = { '<assetId>': { status, amount, date, buyer, at } } — 원본 assets/data.js 는 건드리지 않습니다.
     화면(cm-exit.js)은 오버라이드가 있으면 그것을, 없으면 원본을 보여 줍니다.
     ⚠ 여기(한 군데)에서만 쓰고, cm-exit.js 는 window.JKCM_PROPSTATE 로만 읽고 씁니다(같은 ST·같은 localStorage 키). */
  window.JKCM_PROPSTATE = {
    all: function () { ST.propState = ST.propState || {}; return ST.propState; },
    get: function (id) { return (ST.propState || {})[id] || null; },
    set: function (id, o) { ST.propState = ST.propState || {}; ST.propState[id] = o; save(); },
    del: function (id) { if (ST.propState && ST.propState[id]) { delete ST.propState[id]; save(); } },
    reset: function () { ST.propState = {}; save(); },
    count: function () { return Object.keys(ST.propState || {}).length; }
  };
  /* 물건 목록·상세에 보이는 상태 문구 — 오버라이드가 있으면 그것을 우선합니다. */
  function propStatusText(p) {
    var o = (ST.propState || {})[(p && p.id) || ''];
    if (o && String(o.status || '').trim()) return String(o.status).trim();
    return (p && p.status) ? String(p.status) : '';
  }
  function propStateCount() { return Object.keys(ST.propState || {}).length; }
  /* ── 일반 모드 — 이메일 인증으로 들어온 캐피탈마켓 팀원(NBL 본인 인증 구조와 같음) ──
     · 접속코드(관리자)로 들어오면 그대로 관리자 모드.
     · 이메일 인증(gate.who 가 메일)으로 들어오면 이름+회사 메일로 본인을 밝힙니다.
     · 명단(JKCM 멤버)에 있는 메일만 통과. 통과하면 일반 모드(팀원) — 담당 업무·반응 기록을 남기고,
       계정 관리·금액 확정 같은 관리자 기능은 열지 않습니다. */
  var SESSKEY = 'jkcm:session:v1', MEMKEY = 'jkcm:members:v1';
  function sessGet() { try { return JSON.parse(localStorage.getItem(SESSKEY) || 'null'); } catch (e) { return null; } }
  function sessSave(o) { try { localStorage.setItem(SESSKEY, JSON.stringify(o)); } catch (e) {} }
  function membersGet() {
    var def = [
      { name: '권준오', title: '상무', email: 'jk@naikorea.com', role: 'admin' },
      { name: '정현아', title: '차장', email: 'heidi@naikorea.com', role: 'member' },
      { name: '양영준', title: '대리', email: 'jack@naikorea.com', role: 'member' },
      { name: '황지영', title: '매니저', email: 'lisa@naikorea.com', role: 'member' }
    ];
    try { var m = JSON.parse(localStorage.getItem(MEMKEY) || 'null'); if (Array.isArray(m) && m.length) return m; } catch (e) {}
    return def;
  }
  function membersSave(m) { try { localStorage.setItem(MEMKEY, JSON.stringify(m)); } catch (e) {} }
  /* ── 관리자 「일반 모드 미리보기」 (2026-12-25 · NBL 2026-12-22 패턴 그대로) ─────────
     · 실제 로그인 세션(localStorage 'jkcm:session:v1')과 게이트 토큰은 절대 바꾸지 않고,
       미리보기 중에만 권한 판정(isAdminMode)·팀 모드(isTeam)를 일반 모드 기준으로 바꿉니다.
     · 상태는 sessionStorage 'jkcm_preview_member' 에만 둡니다 — 탭을 닫으면 사라지고,
       새로 고침해도 실제 관리자 세션(localStorage)은 그대로라 언제든 관리자로 복귀합니다.
     · 실제 세션이 관리자가 아니면 미리보기는 항상 꺼진 것으로 봅니다(일반 모드에는 토글 자체가 안 보임). */
  var PREVIEW_KEY = 'jkcm_preview_member';
  function isTeamRaw() {
    if (/(\?|&)view=team/.test(location.search)) return true;
    var s = sessGet();
    return !!(s && s.role === 'member');
  }
  function previewFlag() { try { return sessionStorage.getItem(PREVIEW_KEY) === '1'; } catch (e) { return false; } }
  function isRealAdmin() {
    if (isTeamRaw()) return false;
    var s = sessGet();
    if (s && s.role && s.role !== 'admin') return false;
    return true;
  }
  function isPreview() { return previewFlag() && isRealAdmin(); }
  function setPreview(on) {
    var v = isRealAdmin() && !!on;
    try { if (v) sessionStorage.setItem(PREVIEW_KEY, '1'); else sessionStorage.removeItem(PREVIEW_KEY); } catch (e) { /* 저장소 차단 시 메모리 상태만 */ }
    return v;
  }
  function isTeam() { return isTeamRaw() || isPreview(); }
  /* 관리자 판정 — 수임 추진·보류 저장, 자본구조·배포용 비고 편집, 사전검토 후보, 회의 기록 등
     서버·공유 데이터를 바꾸는 기능은 관리자만.
     (2026-12-28 지시 — 밸류에이션 상세·개략설계·밸류에이션 탭과 로컬 시뮬레이션은 팀원·미리보기도 사용합니다.)
     CM 의 현존 재원만 씁니다 — 팀 모드(?view=team 또는 세션 role==='member')와 미리보기는 비관리자,
     세션 없음(접속코드 게이트) 또는 role==='admin'은 관리자. */
  function isAdminMode() { return isRealAdmin() && !isPreview(); }
  /* 미리보기 중 화면에 보여 줄 일반 멤버(첫 비관리자 팀원) — NBL 과 같은 방식. */
  function previewMember() {
    var list = membersGet();
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].role !== 'admin') return list[i];
    return null;
  }
  /* 헤더 계정 표시 · 「일반 모드」↔「관리자 복귀」 토글 · 미리보기 배지. */
  function renderChrome() {
    var prev = isPreview();
    var pv = $('#previewBtn');
    if (pv) {
      pv.style.display = isRealAdmin() ? '' : 'none';
      pv.textContent = prev ? '↩ 관리자 복귀' : '👁 일반 모드';
      pv.className = 'btn sm ' + (prev ? 'pv-on' : 'line');
      pv.title = prev ? '눌러서 관리자 화면으로 돌아갑니다' : '관리자 세션은 그대로 두고 일반 모드(팀원) 화면을 미리 봅니다';
    }
    var bd = $('#pvBadge'); if (bd) bd.classList.toggle('hide', !prev);
    try { document.documentElement.classList.toggle('pv-mode', prev); } catch (e0) { /* noop */ }
    var who = $('#who');
    if (who) {
      if (prev) {
        var pm = previewMember() || {};
        who.innerHTML = '<span class="badge b-team">' + esc(pm.name || '일반 멤버') + ' · 일반 모드 <span class="pv-opt">미리보기</span></span>';
      } else {
        var s = sessGet();
        if (s && s.role === 'member') who.innerHTML = '<span class="badge b-team">' + esc(s.name) + ' · 일반 모드</span>';
        else if (s && s.role === 'admin') who.innerHTML = '<span class="badge b-own">' + esc(s.name) + ' · 관리자</span>';
        else who.innerHTML = isTeam() ? '<span class="badge b-team">팀 열람</span>' : '<span class="badge b-own">관리자</span>';
      }
    }
    /* 2026-12-28 지시 — 메일 발송은 팀원(일반 모드·미리보기)도 엽니다. 버튼을 숨기지 않습니다. */
    var mbt = $('#mailBtn'); if (mbt) mbt.style.display = '';
  }
  /* 2026-12-28 지시 — 개략설계(mass)·밸류에이션(val) 탭도 팀원(일반 모드·미리보기)에게 개방.
     탭 안의 가정 수정·시뮬레이션은 이 브라우저에만 적용되는 로컬 미리보기이고,
     서버 저장(수임 추진·보류·자본구조·배포용 비고 등)은 isAdminMode() 로 계속 막습니다. */
  var ADMIN_ONLY_TABS = {};
  function emailGate() { var g = gateState(); return !!(g && g.who && String(g.who) !== 'code' && String(g.who).indexOf('@') > 0); }
  function memLoginPending() { return emailGate() && !sessGet(); }
  function statusOf(kind, id, dflt) { return ST.st[kind + ':' + id] || dflt || '진행중'; }
  /* 2026-12-25 지시 — 물건의 '탭핑 지정'은 판단 '수임 추진'(ST.judge[id]==='go') 하나로 정합니다.
     두 상태가 따로 놀지 않게, 읽는 쪽(pinned)은 판단만 보고 ST.pin['asset:<id>']은 지정 시각(at)만 보관합니다. */
  function pinned(kind, id) {
    if (kind === 'asset') {
      if (judgeNorm((ST.judge || {})[id]) !== 'go') return undefined;
      var o = (ST.pin || {})['asset:' + id];
      return { at: (o && o.at) || '' };
    }
    return ST.pin[kind + ':' + id];
  }
  function nowStr() { return kstNow(); }
  /* 옛 기록(한 줄 메모)을 날짜 기록으로 옮깁니다 — 지우지 않고 그대로 살립니다. */
  (function migrateLogs() {
    ST.act = ST.act || {};
    Object.keys(ST.log || {}).forEach(function (k) {
      var cur = actArr(ST.act[k]);
      ST.act[k] = cur;
      if (cur.length) return;
      var old = Array.isArray(ST.log[k]) ? ST.log[k] : [];
      old.forEach(function (r) {
        if (!r) return;
        ST.act[k].push({ d: r.date || '', type: '메모', who: '', note: r.memo || '', next: r.next || '', nd: '', at: (r.date || '') + ' 00:00' });
      });
    });
    try { localStorage.setItem(SKEY, JSON.stringify(ST)); } catch (e) {}
  })();
  /* 옛 프로젝트 스테이터스(18건) 숨김 상태 정리 — 새 On-going Deal 목록(pj*)과 섞이지 않게
     한 번 보관(pjArch)하고 비웁니다. 새 목록의 숨김은 pjDel 로만 다룹니다. */
  (function pjMigrate() {
    if (ST.pjMig1) return;
    if (ST.cmDel && Object.keys(ST.cmDel).length) {
      ST.pjArch = ST.pjArch || {};
      ST.pjArch.cmDel = { at: nowStr(), keys: Object.keys(ST.cmDel), note: '옛 프로젝트 18건 숨김 상태(2026-12-15 보관)' };
      delete ST.cmDel;
    }
    ST.pjMig1 = 1;
    try { localStorage.setItem(SKEY, JSON.stringify(ST)); } catch (e) {}
  })();
  /* 2026-12-25 지시 — 수임 추진 = 탭핑 지정 일원화에 맞춘 옛 상태 정리(여러 번 돌아도 결과가 같습니다).
     · 옛 '탭핑 지정'만 있고 판단이 없으면 → 판단 '수임 추진'(go)
     · 판단이 '수임 추진'인데 탭핑 기록이 없으면 → ST.pin['asset:<id>'] = { at } (상단 목록에 오릅니다)
     · 옛 활동 기록의 '탭핑' 라벨 → '수임 추진' */
  (function unifyPinJudge() {
    ST.judge = ST.judge || {}; ST.pin = ST.pin || {};
    var changed = false;
    Object.keys(ST.pin).forEach(function (k) {
      if (k.indexOf('asset:') !== 0) return;
      var id = k.slice(6);
      if (judgeNorm(ST.judge[id]) !== 'go') { ST.judge[id] = 'go'; changed = true; }
    });
    Object.keys(ST.judge).forEach(function (id) {
      if (judgeNorm(ST.judge[id]) === 'go' && !ST.pin['asset:' + id]) {
        ST.pin['asset:' + id] = { at: nowStr() };
        changed = true;
      }
    });
    Object.keys(ST.act || {}).forEach(function (k) {
      if (!Array.isArray(ST.act[k])) { ST.act[k] = actArr(ST.act[k]); changed = true; }
      actArr(ST.act[k]).forEach(function (r) {
        if (!r) return;
        if (r.type === '탭핑') { r.type = '수임 추진'; changed = true; }
        if (typeof r.note === 'string' && /^탭핑\s/.test(r.note)) { r.note = r.note.replace(/^탭핑/, '수임 추진'); changed = true; }
      });
    });
    if (changed) save();
  })();

  /* ── 표기 규칙 ── */
  var SECS = ['오피스', '물류', '호텔', '데이터센터', '골프', '리테일', '주거'];
  /* 권역은 고정 목록을 쓰지 않고, 화면을 그릴 때 그 용도의 물건에 실제로 있는 값만 계산합니다.
     오피스·호텔은 권역 구분(CBD·GBD·YBD·BBD·기타)을, 물류·데이터센터·골프는 데이터에 적힌 지역(경기·인천·부산…)을 씁니다.
     아래 ZONE_RANK 는 '목록'이 아니라 이미 있는 값의 표시 순서만 정하는 값입니다. */
  /* 2026-12-24 — 물류 권역 라벨(zone: 수도권 서부/동부 · 충청권 · 동남권 · 호남권 · 강원권 · 해외)을 추가했습니다.
     오피스·호텔은 CBD/GBD/YBD/BBD/기타, 물류는 zone 의 권역 라벨, 데이터센터·골프는 region(시·도)을 씁니다. */
  var ZONE_RANK = { 'CBD': 1, 'GBD': 2, 'YBD': 3, 'BBD': 4, '수도권 서부': 1, '수도권 동부': 2, '충청권': 3, '동남권': 4, '호남권': 5, '강원권': 6, '해외': 7, '기타': 9 };
  /* 권역을 지역(시·도) 표기로 읽는 용도 — 데이터의 zone 이 전부 '기타'라 권역 축이 되지 못함 (물류는 2026-12-24 부터 zone 에 권역 라벨) */
  function zoneIsRegion(sec) { return sec === '데이터센터' || sec === '골프'; }
  function zoneValOf(p, sec) {
    if (!p) return '';
    return zoneIsRegion(sec) ? String(p.region || '') : String(p.zone || '');
  }
  /* 선택된 용도(전체 포함)의 물건에 실제로 있는 권역만 — 개수 많은 순, 권역 구분은 CBD→기타 순 */
  function zoneOptsFor(st) {
    var sec = (st && st.sec) || 'ALL', cnt = {}, out = [];
    PROPS.forEach(function (p) {
      if (sec !== 'ALL' && p.sec !== sec) return;
      var v = zoneValOf(p, sec);
      if (!v) return;
      if (cnt[v] === undefined) { cnt[v] = 0; out.push(v); }
      cnt[v]++;
    });
    out.sort(function (a, b) {
      var ra = ZONE_RANK[a] || 99, rb = ZONE_RANK[b] || 99;
      if (ra !== rb) return ra - rb;
      return cnt[b] - cnt[a] || col.compare(a, b);
    });
    return out;
  }
  /* 용도를 바꿔 이미 고른 권역이 새 목록에 없으면 '전체 권역'으로 되돌립니다(빈 화면 방지). */
  function fixZone(st) {
    if (!st || st.zone === 'ALL' || st.zone === undefined) return;
    if (zoneOptsFor(st).indexOf(st.zone) < 0) st.zone = 'ALL';
  }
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
  var SEC_CLASS = { '오피스': 'off', '물류': 'log', '호텔': 'hot', '데이터센터': 'dc', '골프': 'golf', '리테일': 'rt', '주거': 'rt' };
  var STAGE_LABEL = { tf: '티저·마케팅', rfp: 'RFP·입찰', ex: '우협', spa: '매매계약', done: '종결' };
  var ADVMAP = {};
  ADVS.forEach(function (a) { ADVMAP[a.id] = a.name; });
  ADV.forEach(function (a) { ADVMAP[a.id] = a.name; });

  /* ── 보강 데이터 — 운용사 인덱스 · 컨택(이메일) · 자본구조 · 조사분석 ─────────
     생성: scripts/build_cm_data.py
     · 값은 원천에 적힌 것만 싣습니다. 없는 칸은 '미확보'입니다.
     · 이메일은 DB에 있는 주소만 쓰고, 만들어 넣지 않습니다. */
  var X = window.JKCM_DATA || {};
  var XO = X.owners || {}, XOF = X.ownerOf || {}, XCT = X.contacts || {},
      XA = X.assets || {}, XSIA = X.siAlias || {}, XM = X.meta || {};
  var OWNER_CARD = { amc: 1, trust: 1, reit: 1, pe: 1, other: 1 };

  /* ── 🔒 프라이빗 미팅 메모 숨김 (2026-12-28 지시) ────────────────────────────
     대표·자문사·담당자 메모(memo)와 물건 기록의 구두 청취·미팅 메모를
     팀 모드(isTeam(): role=member · ?view=team · 관리자 「일반 모드」 미리보기)에서는 가립니다.
     data.js · cm-data.js 는 그대로 두고, 읽을 때(isTeam 일 때만) 가려 돌려줍니다.
     관리자(!isTeam)는 모든 메모와 구두 청취를 그대로 봅니다.
     · 지우는 단위: 문단(' / '·' | '·줄바꿈) → 문장('. ') → 절(' · '). 비공개 표시가 있는 문장/절을 뺍니다.
     · 비공개 표시: 구두 청취·청취(미팅 청취·점심 청취 포함) · 미팅 · 발화 · 전언 · 근거 C · (C) · 통화 중계.
       ('구두류 제조업' 같은 업종 표기는 제외.)
     · 자세한 지우개: stripPriv() · isPrivText() · stripPrivFacts() — 이 파일에서만 씁니다. */
  var PRIV_RE = /구두(?!류)|청취|미팅|발화|전언|근거\s*C|\(C\)|통화(?!량|정책|위원|협정|단위|화폐|가치|수단)/;
  function isPrivText(s) { return s != null && PRIV_RE.test(String(s)); }
  /* depth 0 인 구분자로만 나눕니다(괄호 안 구분자 무시). */
  function splitPrivTop(s, delim) {
    var out = [], depth = 0, start = 0, i = 0, d = delim.length;
    while (i < s.length) {
      var ch = s.charAt(i);
      if (ch === '(' || ch === '[' || ch === '{') depth++;
      else if (ch === ')' || ch === ']' || ch === '}') { if (depth > 0) depth--; }
      if (depth === 0 && s.substr(i, d) === delim) { out.push(s.slice(start, i)); i += d; start = i; continue; }
      i++;
    }
    out.push(s.slice(start));
    return out;
  }
  /* 문단 구분: ' / ' · ' | ' · 줄바꿈 (top-level) → [{sep: 앞 구분자, t: 본문}] */
  function splitPrivPara(s) {
    var out = [], depth = 0, start = 0, sep = '', i = 0;
    while (i < s.length) {
      var ch = s.charAt(i);
      if (ch === '(' || ch === '[' || ch === '{') depth++;
      else if (ch === ')' || ch === ']' || ch === '}') { if (depth > 0) depth--; }
      if (depth === 0) {
        var three = s.substr(i, 3);
        if (three === ' / ' || three === ' | ') { out.push({ sep: sep, t: s.slice(start, i) }); sep = three; i += 3; start = i; continue; }
        if (ch === '\n') { out.push({ sep: sep, t: s.slice(start, i) }); sep = '\n'; i += 1; start = i; continue; }
      }
      i++;
    }
    out.push({ sep: sep, t: s.slice(start) });
    return out;
  }
  /* 문장 구분: depth 0 의 '.' + 공백 */
  function splitPrivSent(s) {
    var out = [], depth = 0, start = 0, i = 0;
    while (i < s.length) {
      var ch = s.charAt(i);
      if (ch === '(' || ch === '[' || ch === '{') depth++;
      else if (ch === ')' || ch === ']' || ch === '}') { if (depth > 0) depth--; }
      if (depth === 0 && ch === '.' && i + 1 < s.length && /\s/.test(s.charAt(i + 1))) {
        out.push(s.slice(start, i + 1));
        start = i + 1;
        while (start < s.length && /\s/.test(s.charAt(start))) start++;
        i = start; continue;
      }
      i++;
    }
    if (start < s.length) out.push(s.slice(start));
    return out;
  }
  /* 괄호 안이 ' · ' 목록이고 일부만 비공개면 그 항목만 빼고 괄호를 남깁니다(예: 출처 괄호 속 '… · 조욱상 전무 미팅'). */
  function cleanPrivParens(s) {
    var out = '', i = 0, n = s.length;
    while (i < n) {
      var ch = s.charAt(i);
      if (ch === '(') {
        var depth = 1, j = i + 1;
        while (j < n && depth > 0) {
          if (s.charAt(j) === '(') depth++;
          else if (s.charAt(j) === ')') depth--;
          j++;
        }
        var inner = s.slice(i + 1, j - 1);
        if (isPrivText(inner)) {
          var parts = splitPrivTop(inner, ' · ');
          if (parts.length > 1) {
            var ck = parts.filter(function (p) { return !isPrivText(p); });
            if (ck.length && ck.length < parts.length) { out += '(' + ck.join(' · ') + ')'; i = j; continue; }
          }
        }
        out += s.slice(i, j); i = j; continue;
      }
      out += ch; i++;
    }
    return out;
  }
  /* 문단 하나 정리 — 비공개 문장/절을 빼고 남은 문장을 돌려줍니다. */
  function cleanPrivPara(t, keepTail) {
    if (!isPrivText(t)) return t;
    var sents = splitPrivSent(t), kept = [], drop = false;
    for (var i = 0; i < sents.length; i++) {
      var s = sents[i];
      if (!isPrivText(s)) { if (!drop) kept.push(s); continue; }
      var cls = splitPrivTop(s, ' · ');
      if (cls.length > 1 && (keepTail || !isPrivText(cls[0]))) {
        var ck = cls.filter(function (c) { return !isPrivText(c); });
        if (ck.length) { kept.push(ck.join(' · ')); drop = true; continue; }
      }
      var s2 = cleanPrivParens(s);
      if (!isPrivText(s2)) { if (!drop) kept.push(s2); continue; }
      drop = true;
    }
    return kept.join(' ').replace(/^\s+|\s+$/g, '');
  }
  /* 문자열에서 비공개 문단·문장·절을 지웁니다. 팀 모드가 아니면 원문 그대로. */
  function stripPriv(s, keepTail) {
    if (s == null || typeof s !== 'string' || !s) return s;
    if (!isTeam() || !isPrivText(s)) return s;
    var paras = splitPrivPara(s), res = '';
    for (var i = 0; i < paras.length; i++) {
      var t = cleanPrivPara(paras[i].t, keepTail);
      if (!t) continue;
      res += (res ? (paras[i].sep || ' / ') : '') + t;
    }
    return res.replace(/^\s+|\s+$/g, '');
  }
  /* 출처(src) — 배열이면 비공개 항목을 빼고, 문자열이면 stripPriv. */
  function stripPrivSrc(src) {
    if (!isTeam() || src == null) return src;
    if (Array.isArray(src)) {
      var out = [];
      for (var i = 0; i < src.length; i++) {
        var s = src[i];
        if (s && typeof s === 'object') { if (!isPrivText(s.label || s.url || '')) out.push(s); }
        else if (typeof s === 'string') { if (!isPrivText(s)) out.push(s); }
      }
      return out;
    }
    return typeof src === 'string' ? stripPriv(src) : src;
  }
  /* facts — 비공개 항목(라벨 또는 값)을 빼고, 섞인 값은 비공개 부분만 지웁니다. */
  function stripPrivFacts(facts) {
    if (!isTeam() || !Array.isArray(facts)) return facts;
    var out = [];
    for (var i = 0; i < facts.length; i++) {
      var f = facts[i];
      if (!f || typeof f !== 'object') continue;
      if (isPrivText(f.l)) continue;
      var v = f.v == null ? '' : String(f.v);
      if (isPrivText(v)) {
        v = stripPriv(v, true);
        if (!v) continue;
      }
      out.push({ l: f.l, v: v });
    }
    return out;
  }
  /* 필드 게터 래핑 — 읽는 순간 isTeam() 이면 가린 값을 돌려줍니다(관리자·미리보기 전환 즉시 반영). */
  function privWrapStr(o, k, mode) {
    if (!o || typeof o !== 'object' || !Object.prototype.hasOwnProperty.call(o, k)) return;
    var raw = o[k];
    if (typeof raw !== 'string') return;
    try {
      Object.defineProperty(o, k, {
        configurable: true, enumerable: true,
        get: function () {
          if (!isTeam()) return raw;
          if (mode === 'hide') return '';
          return stripPriv(raw);
        },
        set: function (v) { raw = v; }
      });
    } catch (e0) { /* noop */ }
  }
  function privWrapSrc(o, k) {
    if (!o || typeof o !== 'object' || !Object.prototype.hasOwnProperty.call(o, k)) return;
    var raw = o[k];
    if (raw == null) return;
    try {
      Object.defineProperty(o, k, {
        configurable: true, enumerable: true,
        get: function () { return isTeam() ? stripPrivSrc(raw) : raw; },
        set: function (v) { raw = v; }
      });
    } catch (e0) { /* noop */ }
  }
  function privWrapFacts(o, k) {
    if (!o || typeof o !== 'object' || !Object.prototype.hasOwnProperty.call(o, k)) return;
    var raw = o[k];
    if (!Array.isArray(raw)) return;
    try {
      Object.defineProperty(o, k, {
        configurable: true, enumerable: true,
        get: function () { return isTeam() ? stripPrivFacts(raw) : raw; },
        set: function (v) { raw = v; }
      });
    } catch (e0) { /* noop */ }
  }
  (function privInstall() {
    var STR_F = ['status', 'note', 'det', 'prep', 'conf', 'ownerRaw', 'buyConf'];
    function wrapProps(arr) {
      (arr || []).forEach(function (p) {
        if (!p || typeof p !== 'object') return;
        STR_F.forEach(function (k) { privWrapStr(p, k); });
        privWrapSrc(p, 'src');
      });
    }
    wrapProps(D.props); wrapProps(D.deals); wrapProps(D.expected); wrapProps(D.assets);
    (D.owners || []).forEach(function (o) { privWrapStr(o, 'memo', 'hide'); });
    (D.advisors || []).forEach(function (a) { privWrapStr(a, 'memo', 'hide'); });
    Object.keys(XA).forEach(function (id) {
      var a = XA[id]; if (!a || typeof a !== 'object') return;
      privWrapStr(a, 'status');
      privWrapFacts(a, 'facts');
      if (a.cm && typeof a.cm === 'object') Object.keys(a.cm).forEach(function (k) { privWrapStr(a.cm, k); });
    });
    Object.keys(XO).forEach(function (k) { privWrapStr(XO[k], 'memo', 'hide'); });
    Object.keys(XCT).forEach(function (k) {
      (XCT[k] || []).forEach(function (c) { privWrapStr(c, 'memo', 'hide'); privWrapStr(c, 'src'); });
    });
  })();
  window.JKCM_PRIV = { isTeam: function () { return isTeam(); }, isPrivText: isPrivText, strip: stripPriv };

  /* ══ 담당자 연락처 — 화면에는 주소를 쓰지 않습니다(가림). 메일 쓰기에만 서버에서 받아 채웁니다 ══════
     · cm-data.js·owner-contacts.js 에는 이름·직급·부서만 있고 이메일·전화는 없습니다(hasMail 불리언만).
     · 이메일은 접속 게이트를 통과한 사내 세션에서만 서버(Apps Script)에서 받아 **메모리**에 둡니다.
       - 이메일 인증 세션: gate_data 로 담당자 주소 파일을 한 번에 받습니다(등록된 경우).
       - 접속코드 세션: 담당자를 누를 때 그 사람만 서버에 조회합니다(type=remember, 관리자 코드 전용).
     · 외부 계정·비로그인에는 서버도 화면도 주소를 내리지 않고, 전화번호는 어느 화면에도 쓰지 않습니다. */
  var CMAPI = 'https://script.google.com/macros/s/AKfycbz2Kxvr6Mow5LBWLZcCxK1jE-XTWIiVnFxNEBCeoDjAvwOiWAR_419LvLkAepQtqknz/exec';
  var GKEY = 'jkcm:gate:v1';
  var CTS = { state: 'idle', role: '', tok: '', idx: {}, n: 0, note: '' };
  function gateState() {
    try { return JSON.parse(localStorage.getItem(GKEY) || '{}') || {}; } catch (e) { return {}; }
  }
  /* ── 로그아웃 — 접속 게이트 통과 기록과 메모리 내 게이트 연락처·세션 상태를 모두 비우고 접속 화면으로 돌아갑니다. ── */
  function logout() {
    try { localStorage.removeItem(GKEY); localStorage.removeItem(SESSKEY); } catch (e) { }
    CTS.state = 'idle'; CTS.role = ''; CTS.tok = ''; CTS.idx = {}; CTS.n = 0; CTS.note = '';
    location.replace('index.html');
  }
  function ctInternal() {
    /* 2026-12-28 지시 — 팀원(일반 모드, role=member)도 메일 발송기를 씁니다. 서버 gate_data 는 jkcm 허용 명단이면
       역할과 무관하게 담당자 주소를 내려 주므로(member 포함), 팀원 세션도 사내 세션으로 봅니다.
       관리자 전용 담당자(via:'rm' 리멤버 명함첩)는 ctShow·isAdminMode 로 그대로 관리자만 보입니다. */
    if (CTS.role) return /^(admin|internal|logi|logistics_tft|member|code)$/.test(CTS.role);
    var g = gateState();
    /* 게이트를 통과했으면 내부 화면입니다. 이메일 세션의 역할을 서버가 알려 주면 그 값을 우선하고,
       확인이 실패해도 화면을 잠그지 않습니다(주소는 서버에서만 오므로 노출 위험은 없습니다). */
    return !!(g && g.at);
  }
  function ctReady() { return CTS.state === 'ready' && CTS.n > 0; }
  function ctLookupable() { return CTS.state === 'code'; }
  function ctStatusText() {
    if (!ctInternal()) return '연락처 비공개 — 외부 계정에는 주소를 내리지 않습니다';
    if (ctReady()) return '서버 연결 · 메일 주소 ' + nf.format(CTS.n) + '명분(화면에는 표시하지 않음)';
    if (ctLookupable()) return '서버 연결 · 담당자를 누르면 그 사람 주소만 서버에서 확인';
    if (CTS.state === 'idle') return '서버 확인 중…';
    return '서버 미연결 — 담당자를 누르면 받는 사람을 직접 적어 메일을 씁니다';
  }
  function ctKey(owner, name) { return normOwn(owner) + '|' + normN(name); }
  function ctVal(owner, name) { return CTS.idx[ctKey(owner, name)] || null; }
  function ctApiGet(q) {
    return fetch(CMAPI + (CMAPI.indexOf('?') < 0 ? '?' : '&') + q + '&_=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.text(); })
      .then(function (t) { try { return JSON.parse(t); } catch (e) { return null; } });
  }
  /* 세션 확인 → 사내면 주소 자료를 받아 둡니다(화면 표시 없음). 실패해도 화면은 그대로 뜹니다. */
  function ctBoot() {
    var g = gateState(), tok = String(g.tok || '');
    CTS.tok = tok;
    if (!tok) {
      CTS.state = (g.who === 'code') ? 'fail' : 'anon';
      return;
    }
    var isCode = (String(g.who || '') === 'code');
    ctApiGet('type=gate_session&token=' + encodeURIComponent(tok)).then(function (j) {
      if (j && j.ok && j.role) {
        CTS.role = String(j.role);
        if (!ctInternal()) { CTS.state = 'blocked'; return; }
        return ctApiGet('type=gate_data&site=jkcm&key=contacts&token=' + encodeURIComponent(tok)).then(function (k) {
          if (k && k.ok && k.text) {
            try {
              var d = JSON.parse(k.text), rows = d.rows || d.contacts || d || [];
              rows.forEach(function (r) {
                var o = r.o || r.c || r.company || '', n = r.n || r.name || '', e = r.e || r.mail || r.email || '';
                if (!o || !n || !e) return;
                CTS.idx[ctKey(o, n)] = { mail: e };
                CTS.n++;
              });
              CTS.state = 'ready';
            } catch (e2) { CTS.state = 'fail'; }
          } else { CTS.state = 'fail'; }
        });
      }
      /* 여기까지 왔으면 게이트 세션이 아닙니다(접속코드 해시 토큰). 그 토큰으로 사람 단위 조회가 됩니다.
         이메일로 들어온 세션인데 확인이 실패했으면 연락처를 열지 않습니다(외부 계정 보호). */
      CTS.role = isCode ? 'code' : '';
      CTS.state = isCode ? 'code' : 'fail';
    }).catch(function () {
      CTS.role = isCode ? 'code' : '';
      CTS.state = isCode ? 'code' : 'fail';
    })
      .then(function () {
        applyPeople();
        if (location.hash && /^#\/(customers|owners)/.test(location.hash)) route();
      });
  }
  /* 담당자 한 사람의 주소만 서버에 묻습니다(관리자 코드 세션). 없으면 빈 값. */
  function ctServerMail(owner, name) {
    if (!CTS.tok || !ctLookupable()) return Promise.resolve('');
    return ctApiGet('type=remember&q=' + encodeURIComponent(name) + '&token=' + encodeURIComponent(CTS.tok))
      .then(function (j) {
        var hits = (j && j.hits) || [], want = normOwn(owner);
        var pick = null;
        hits.forEach(function (h) {
          var mail = String(h.email || '').split(/[,;]/)[0].trim();
          if (mail.indexOf('@') < 0) return;
          var co = normOwn(h.company || '');
          if (!pick && co && (co === want || co.indexOf(want) >= 0 || want.indexOf(co) >= 0)) pick = { mail: mail };
        });
        if (!pick) hits.forEach(function (h) {
          var mail = String(h.email || '').split(/[,;]/)[0].trim();
          if (!pick && mail.indexOf('@') >= 0) pick = { mail: mail };
        });
        return pick ? pick.mail : '';
      }).catch(function () { return ''; });
  }
  function normN(s) {
    return String(s || '').replace(/[()\[\]{}*·.,\s]/g, '')
      .replace(/대표이사|본부장|부사장|전무|상무|이사|부장|차장|팀장|과장|대리|주임|사원|선임|책임|매니저|파트너|실장/g, '');
  }

  /* 팀 구분 — 부서·직책 문자열에서만 뽑습니다. 판단이 안 되면 '기타'(추정 금지). */
  var TEAM_INV = /투자|AM(?!C)|펀드|[Ff]und|대체투자|리얼에셋|전략자산|리츠사업|개발|CM|Capital Market|블라인드/;
  var TEAM_OPS = /AMC|자산관리|운영|운용|PM|KAM|자산운용실|시설|Facility|관리/;
  function teamOf(c) {
    var s = String(c.dept || '') + ' ' + String(c.t || '');
    if (TEAM_INV.test(s)) return '투자';
    if (TEAM_OPS.test(s)) return '운영';
    var ty = String(c.typ || '');
    if (/^(fund|pe|vc)/i.test(ty)) return '투자';
    if (/^reits?$/i.test(ty)) return '운영';
    return '기타';
  }
  function teamClass(t) { return t === '투자' ? 'badge b-inv' : (t === '운영' ? 'badge b-ops' : 'badge b-etc'); }

  /* 소속 이동 — 새 소속 담당자 목록으로 옮깁니다. 옛 소속 자리에는 표시를 남기지 않습니다. */
  function applyMove(prev, name, cur, opt) {
    var arr = XCT[prev] || [];
    var c = arr.filter(function (x) { return normN(x.n) === normN(name); })[0];
    if (c) { c.moved = true; c.cur = cur || ''; c.mvDate = opt.date || ''; c.mvBasis = opt.basis || ''; }
    if (!cur) return;
    var tgt = XCT[cur] || (XCT[cur] = []);
    var t = tgt.filter(function (x) { return normN(x.n) === normN(name); })[0];
    if (t) {
      t.moved = true; t.cur = cur; if (!t.prev && prev) t.prev = prev;
      t.mvDate = opt.date || ''; t.mvBasis = opt.basis || '';
      t.mvAsOfCur = opt.asofCur || ''; t.mvAsOfPrev = opt.asofPrev || '';
      t.team = t.team || teamOf(t);
    } else if (c) {
      tgt.push({ n: c.n, t: '', dept: '', typ: '', src: '', asof: '', moved: true, cur: cur, prev: prev,
        mvDate: opt.date || '', mvBasis: opt.basis || '', team: c.team || teamOf(c) });
    }
  }
  /* 담당자에 서버에서 받은 주소를 붙입니다 — 값이 있을 때만 채우고, 없으면 비워 둡니다(추정 금지).
     화면에는 주소를 쓰지 않으므로 여기서 붙인 mail 은 메일 쓰기 창에서만 읽습니다. */
  function applyPeople() {
    var EX = (window.JKCM_OWNER_CTS || {}).owners || {};
    var groups = [];
    Object.keys(XCT).forEach(function (k) { if (XCT[k]) groups.push([k, XCT[k]]); });
    Object.keys(EX).forEach(function (k) { if (!XCT[k] && EX[k].cts) groups.push([k, EX[k].cts]); });
    groups.forEach(function (g) {
      (g[1] || []).forEach(function (c) {
        c.team = c.team || teamOf(c);
        var v = ctVal(g[0], c.n);
        if (v && v.mail) c.mail = v.mail; else delete c.mail;
        delete c.phone;                      /* 전화번호는 화면·메일 어디에도 쓰지 않습니다 */
      });
    });
    Object.keys(ST.moved || {}).forEach(function (k) {
      var p = k.split('|'), mv = ST.moved[k];
      applyMove(p[0], p[1], mv.to || '', { date: mv.date || '', basis: mv.basis || '수동 지정' });
    });
    /* SI 고객 — 회사명+이름 매칭으로 연락처를 채우고, 팀은 직책 문자열에서만 뽑습니다. */
    SI.forEach(function (c) {
      if (!c.ct) return;
      var v = ctVal(c.name, c.ct.n);
      if (v && v.mail) c.ct.mail = v.mail; else delete c.ct.mail;
      delete c.ct.phone;
      c.ct.team = c.ct.team || teamOf({ t: c.ct.t });
      var mv2 = ST.moved[c.name + '|' + c.ct.n];
      if (mv2) { c.ct.moved = true; c.ct.cur = mv2.to || ''; c.ct.mvBasis = mv2.basis || '수동 지정'; }
    });
  }
  applyPeople();
  function ownInfo(raw) { return XOF[raw] || { keys: [], kind: 'unknown', note: '' }; }
  function ownCard(k) { return !!(XO[k] && OWNER_CARD[XO[k].kind]); }
  function ownKeys(raw) {
    return (ownInfo(raw).keys || []).filter(function (k) { return ownCard(k); });
  }
  /* 물건의 owner 문자열 → 운용사 카드 링크. 운용사가 아닌 값은 '소유주 미기재'로 드러냅니다. */
  function ownLink(raw) {
    var ks = ownKeys(raw);
    if (ks.length) {
      return ks.map(function (k) {
        return '<button type="button" class="lnk ownlink" data-kind="owner" data-id="' + esc(k) + '">' + esc(k) + '</button>';
      }).join(' <span class="mut">·</span> ');
    }
    var info = ownInfo(raw);
    var label = (raw === '미확인' || !raw) ? '운용사 미확인' : (info.kind === 'asset' ? '소유주 미기재' : raw);
    var note = info.kind === 'asset' ? ' — 자산명·운영사 표기(운용사 아님)'
      : (info.kind === 'multi' ? ' — 복수 표기(정리 필요)' : (info.kind === 'pe' ? ' — 투자자(PE)' : ''));
    return '<span class="mut">' + esc(label) + '</span>' + (note ? '<span class="sub2">' + esc(note) + '</span>' : '');
  }
  function ownerTypeLabel(kind) {
    return { amc: '자산운용사(AM)', trust: '신탁사', reit: '리츠', pe: '투자자(PE)', other: '회사',
      asset: '자산명·운영사', spc: 'SPC', multi: '복수 표기', unknown: '미확인' }[kind] || '기타';
  }
  function capGrade(g) {
    var t = String(g || '');
    if (/^A/.test(t)) return 'A · 확인';
    if (/^B/.test(t)) return 'B · 2차자료';
    if (/^C/.test(t)) return 'C · 추정';
    if (/^X/.test(t)) return 'X · 미확인';
    return '등급 미기재';
  }
  function capClass(g) {
    var t = String(g || '');
    return /^A/.test(t) ? 'b-run' : /^B/.test(t) ? 'b-hold' : /^C/.test(t) ? 'b-ex' : 'b-priv';
  }
  function assetX(id) { return XA[id] || {}; }

  /* 🧊 3D로 보기 (2027-01-01) — 물건 상세의 버튼·지도 3D 와 같은 JKCM_3D.open 에 opts.focus(물건 id)를 넘깁니다.
     그러면 3D 지도는 그 물건 하나만 찍고, 스펙 기반 추정 매스와 3D 정보 패널(실내외 3D 시뮬레이션 버튼)을 엽니다. */
  function openAsset3D(id) {
    if (!window.JKCM_3D) { window.alert('3D 지도 모듈을 불러오지 못했습니다 — 새로 고침해 주세요.'); return; }
    var p = PROPS.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    if (!(p.lat && p.lng)) { window.alert('좌표 미확인 — 3D로 열지 않습니다. 「📍 위치 확인」으로 주소를 확인해 주세요.'); return; }
    var a = assetX(p.id) || {}; var o = {};
    for (var k in p) o[k] = p[k];
    if (a.price) o.priceTxt = a.price;
    window.JKCM_3D.open([o], function (id2) { location.hash = '#/asset/' + id2; }, { focus: id });
  }
  function capOf(p) { return (XA[p.id] || {}).cap || p.cap || null; }
  function capTxt(p) { var c = capOf(p); return c ? (c.txt || '') : ''; }
  /* 연간 기록·다음 액션 — 날짜가 붙은 마케팅·회의 기록 */
  /* 날짜는 한국시간(KST) 기준으로 표시·저장합니다. */
  function todayStr() { return kstDate(new Date()); }
  function kstDate(d) {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
    catch (e) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  }
  function kstNow() {
    try {
      var p = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date());
      return p.replace('T', ' ');
    } catch (e) { return new Date().toISOString().slice(0, 16).replace('T', ' '); }
  }
  function actKey(kind, id) { return kind + ':' + id; }
  /* 옛 저장본 호환 (2026-12-28 회의 탭 오류 수정) — 기록은 배열이 원칙이지만,
     문자열 한 줄·객체 하나·null 이 섞여 저장된 옛 값이 있어도 화면이 멈추지 않게 레코드 모양으로 바꿔 읽습니다. */
  function actRec(r) {
    if (r == null) return null;
    if (typeof r !== 'object') return { d: '', type: '메모', note: String(r) };
    return r;
  }
  function actArr(v) {
    if (!v) return [];
    if (!Array.isArray(v)) v = (typeof v === 'object') ? [v] : [{ d: '', type: '메모', note: String(v) }];
    return v.map(actRec).filter(Boolean);
  }
  function readAct(kind, id) { ST.act = ST.act || {}; return actArr(ST.act[actKey(kind, id)]); }
  function writeAct(kind, id, arr) { ST.act = ST.act || {}; ST.act[actKey(kind, id)] = arr; save(); }
  function nearestNext(kind, id) {
    var t = todayStr(), best = null;
    readAct(kind, id).forEach(function (r) {
      if (r.nd && (!best || r.nd < best.nd)) best = { nd: r.nd, next: r.next || r.note || '', overdue: r.nd < t };
    });
    return best;
  }
  function allActs() {
    ST.act = ST.act || {};
    var out = [];
    Object.keys(ST.act).forEach(function (k) {
      actArr(ST.act[k]).forEach(function (r) { out.push({ k: k, r: r }); });
    });
    return out;
  }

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
  /* ── 검색 입력 (2026-12-28 수정) ──────────────────────────────────────────
     예전에는 입력 후 200ms 만에 화면 전체를 다시 그려 <input> 노드 자체가 새것으로 바뀌었고,
     st[key] 에 trim() 한 값을 넣어 다시 채우고 포커스·캐럿을 끝으로 옮겼습니다.
     → 한글 조합(IME) 중에 노드가 바뀌어 자모가 끊기고, 띄어쓰기가 사라지고, 빠르게 치면 글자가 빠졌습니다.
     이제는 ① 조합 중에는 다시 그리지 않고(compositionstart~compositionend),
             ② 다시 그린 뒤에도 살아 있는 원래 <input> 노드를 그 자리에 되돌려 넣어 입력값(공백 포함)·포커스·캐럿·
                모바일 키보드를 그대로 유지하며,
             ③ 필터에는 trim 한 값만 쓰고 입력칸에 보이는 값은 건드리지 않습니다. */
  function searchBind(sel, st, key, redraw) {
    var el = $(sel);
    if (!el) return;
    var timer = null, composing = false;
    function apply() {
      var cur = $(sel);
      if (!cur || composing) return;
      var q = cur.value.trim();
      if (q === st[key]) return;                 /* 검색어가 그대로면 다시 그리지 않습니다 */
      var focused = (document.activeElement === cur);
      var ss = null, se = null;
      try { ss = cur.selectionStart; se = cur.selectionEnd; } catch (e) { }
      st[key] = q; st.limit = 200;
      redraw();
      var n = $(sel);
      if (n && n !== cur && cur.parentNode !== n.parentNode) {
        /* redraw 가 view.innerHTML 를 통째로 바꿔 cur 가 문서에서 떨어져 나갔으므로,
           새로 그린 입력칸 자리에 원래 입력칸 노드를 그대로 다시 끼웁니다. */
        if (n.parentNode) n.parentNode.replaceChild(cur, n);
      }
      if (focused && cur !== document.activeElement) {
        try { cur.focus({ preventScroll: true }); } catch (e2) { try { cur.focus(); } catch (e3) { } }
        try { if (ss != null) cur.setSelectionRange(ss, se == null ? ss : se); } catch (e4) { }
      }
    }
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(apply, 200);
    }
    el.addEventListener('compositionstart', function () { composing = true; clearTimeout(timer); });
    el.addEventListener('compositionend', function () { composing = false; schedule(); });
    el.addEventListener('input', function (e) {
      if (composing || (e && e.isComposing)) return;
      schedule();
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) { clearTimeout(timer); setTimeout(apply, 0); }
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
      link('share', '정보 공유', (window.JKCM_SHARE && window.JKCM_SHARE.counts ? window.JKCM_SHARE.counts().total : null)) +
      link('tm', '티저·TM', null) +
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

    /* 🏗️ 섹터별 공사비 · LH 표준건축비 위젯은 홈 맨 아래로 이동 (2026-12-24 지시: "위에 옮겨 놓지 말고") */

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
        '<p class="hint">자문사 딜 ' + nf.format(META.advisorDeals || 0) + '건(' + esc(META.advisorAsOf || '') + ' 기준) · 한 딜에 자문사가 여럿이면 각 자문사에 한 번씩 잡혀 합계 ' + nf.format(META.advisorAssignments || 0) + '건 · 진행 = 종결 전 단계 합계</p>' +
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
        '<p class="footnote">출처 자문사 딜 ' + nf.format(META.advisorDeals || 0) + '건 · ' + esc(META.advisorAsOf || '') + ' 기준. 단계는 티저·마케팅 → RFP·입찰 → 우협 → 매매계약 → 종결 순서이고, 진행은 종결 전 단계 합계입니다.</p></div>';
    }

    h += '<p class="basis" style="margin-top:26px">기준 ' + esc(META.propsAsOf || META.asof || '2026-12-13') + ' · 통합 물건 DB · 2027 만기 물건 리스트 · 자문사 딜 ' + nf.format(META.advisorDeals || 0) + '건 · DC 스크리닝 2026-11-23 · 씨오파트너 2026-12-12. 담당자는 이름·직급·부서·역할만 싣고 연락처는 넣지 않았습니다.' +
      ' 물건 ' + nf.format(PROPS.length) + '건 중 매도인 접점 확인 ' + nf.format(PROPS.filter(function (p) { return p.contact; }).length) + '건입니다.</p>';

    /* 🏗️ 섹터별 공사비 · LH 표준건축비 — 홈 최하단(자문사별 매각 자문 진행현황·기준 각주 다음 맨 끝 · 2026-12-24 지시) */
    if (window.ConstructionCost && window.ConstructionCost.sectionHTML) h += window.ConstructionCost.sectionHTML();
    view.innerHTML = h;
    document.querySelectorAll('[data-adv]').forEach(function (r) { r.addEventListener('click', function () { location.hash = '#/advisors/' + r.getAttribute('data-adv'); }); });
    bindMktStrip();
    if (window.ConstructionCost && window.ConstructionCost.afterRender) { try { window.ConstructionCost.afterRender(); } catch (e3) { } }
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
  /* ── 물류센터 캡레이트 참고자료 (2026-12-29 반영) ─────────────────────
     · 데이터: assets/cm-logistics-cap.js (window.JKCM_LOGISTICS_CAP)
     · 시장분석 탭 안, 섹터 거래사례 아래에 붙습니다 — 새 탭·메뉴를 만들지 않습니다.
     · 팀 열람 모드(isTeam)에서도 그대로 보입니다(관리자 전용 필터 없음).
     · 공개 리서치(Savills)와 IM 내부 참고는 배지로 구분하고 출처·기준시점을 각각 적습니다. */
  function capKindBadge(kind) {
    var im = String(kind || '') === 'IM 내부 참고';
    return '<span class="badge ' + (im ? 'b-priv' : 'b-team') + '">' + esc(kind || '') + '</span>';
  }
  function capPctText(v, d) {
    return (v == null || v === '' || !isFinite(Number(v))) ? '—' : Number(v).toFixed(d == null ? 2 : d) + '%';
  }
  function logisticsCapHTML() {
    var C = window.JKCM_LOGISTICS_CAP;
    if (!C) return '';
    var deals = C.cap_deals || [], rs = C.regional_stats || [], sc = C.subject_caps || [];
    var h = '<div class="dsec" id="mkCapRef" style="margin-top:26px">' +
      '<h3>물류센터 캡레이트 참고자료 <span class="sub2">공개 리서치 거래사례 ' + deals.length + '건 · 권역/유형 통계 · IM 본건 Cap(내부 참고) — 출처·구분 배지 분리</span></h3>' +
      '<p class="basis">' + esc((C.meta && C.meta.note) || '') + '</p>';

    /* 1) 권역 평균 — 표본 3건 이상만 */
    if ((C.zone_avg || []).length) {
      var zsh = C.zone_avg.filter(function (z) { return z.display; });
      var zlow = C.zone_avg.filter(function (z) { return !z.display; });
      h += '<h4 style="margin:16px 0 6px;font-size:14px">권역 평균 캡레이트 <span class="sub2">공개 리서치 개별 거래사례 ' + ((C.all_avg || {}).n || 0) + '건 단순평균 · 표본 3건 이상만 표시</span></h4>' +
        '<div style="overflow-x:auto"><table class="fin"><thead><tr><th>권역</th><th class="num">표본</th><th class="num">평균 Cap</th><th>범위</th></tr></thead><tbody>';
      zsh.forEach(function (z) {
        h += '<tr><td><b>' + esc(z.zone) + '</b></td><td class="num">' + z.n + '건</td><td class="num"><b>' + capPctText(z.avg) + '</b></td><td>' + Number(z.min).toFixed(2) + ' ~ ' + Number(z.max).toFixed(2) + '%</td></tr>';
      });
      h += '</tbody></table></div>';
      if (zlow.length) {
        h += '<p class="basis" style="margin-top:6px">표본 3건 미만이라 평균을 내지 않은 권역: ' + zlow.map(function (z) { return '<span class="badge b-hold">표본 부족</span> ' + esc(z.zone) + ' ' + z.n + '건(' + Number(z.min).toFixed(2) + '%)'; }).join(' · ') + '</p>';
      }
      if ((C.type_avg || []).length) {
        h += '<h4 style="margin:16px 0 6px;font-size:14px">유형별 캡레이트 <span class="sub2">같은 ' + deals.length + '건 단순평균</span></h4>' +
          '<div style="overflow-x:auto"><table class="fin"><thead><tr><th>유형</th><th class="num">표본</th><th class="num">평균 Cap</th><th>최저~최고</th></tr></thead><tbody>';
        C.type_avg.forEach(function (t) {
          h += '<tr><td><b>' + esc(t.type) + '</b></td><td class="num">' + t.n + '건</td><td class="num"><b>' + capPctText(t.avg) + '</b></td><td>' + Number(t.min).toFixed(2) + ' ~ ' + Number(t.max).toFixed(2) + '%</td></tr>';
        });
        if (C.all_avg) h += '<tr><td><b>전체</b></td><td class="num">' + C.all_avg.n + '건</td><td class="num"><b>' + capPctText(C.all_avg.avg) + '</b></td><td>' + Number(C.all_avg.min).toFixed(2) + ' ~ ' + Number(C.all_avg.max).toFixed(2) + '%</td></tr>';
        h += '</tbody></table></div>';
      }
    }

    /* 2) 권역별·전국 시장 통계 (문서 원문 값) */
    if (rs.length) {
      var rsMain = rs.filter(function (r) { return r.zone !== '물류센터 (시계열 전망)'; });
      var rsFore = rs.filter(function (r) { return r.zone === '물류센터 (시계열 전망)'; });
      h += '<h4 style="margin:16px 0 6px;font-size:14px">권역별·전국 시장 통계 <span class="sub2">문서 원문 값 그대로 · 중앙권은 원문에 수치 없음</span></h4>' +
        '<div style="overflow-x:auto"><table class="fin"><thead><tr><th>구분</th><th class="num">Cap</th><th>평당 매매가</th><th>E.Rent</th><th class="num">거래금액</th><th>기준시점</th><th>출처</th></tr></thead><tbody>';
      rsMain.forEach(function (r) {
        h += '<tr><td><b>' + esc(r.zone || '') + '</b>' + (r.type ? ' <span class="sub2">' + esc(r.type) + '</span>' : '') +
          ((r.cap_label || r.note) ? '<div class="sub2" style="margin-left:0;display:block">' + esc(r.cap_label || '') + (r.cap_label && r.note ? ' · ' : '') + esc(r.note || '') + '</div>' : '') + '</td>' +
          '<td class="num">' + (r.cap_pct != null ? '<b>' + Number(r.cap_pct) + '%</b>' : '<span class="badge b-hold">수치 없음</span>') + '</td>' +
          '<td>' + esc(r.price_per_py || '—') + '</td><td>' + esc(r.e_rent || '—') + '</td>' +
          '<td class="num">' + (r.volume_eok != null ? nf.format(r.volume_eok) + '억원' + (r.area_man_py != null ? '<div class="sub2" style="margin-left:0;display:block">' + esc(r.area_man_py) + '만평</div>' : '') : '—') + '</td>' +
          '<td>' + esc(r.asof || '') + '</td><td style="font-size:12px;color:var(--faint)">' + esc(r.src || '') + '</td></tr>';
      });
      h += '</tbody></table></div>';
      if (rsFore.length) {
        h += '<p class="basis" style="margin-top:6px">참고(전망, C&amp;W Research · 2024.12 드림물류센터 IM p43): ' +
          rsFore.map(function (r) { return esc(r.cap_label || '') + ' ' + (r.cap_pct != null ? Number(r.cap_pct) + '%' : '—'); }).join(' · ') +
          ' — 2024년 작성 전망치로 현재 실측(수도권 5.3%, 2026.1Q)과 어긋납니다(참고용).</p>';
      }
    }

    /* 3) IM 본건 Cap — IM 내부 참고 / 공개 리서치 구분 배지 · 출처·기준시점 분리 */
    if (sc.length) {
      h += '<h4 style="margin:16px 0 6px;font-size:14px">IM 본건 Cap <span class="sub2">내부 참고 — 공개 리서치와 구분 배지로 나눠 표시</span></h4>';
      sc.forEach(function (s) {
        var isIm = String(s.kind || '') === 'IM 내부 참고';
        h += '<div style="border:1px solid var(--line2);border-radius:4px;padding:11px 13px;margin:9px 0' + (isIm ? ';border-left:3px solid #8c4b3f' : '') + '">' +
          '<div style="margin-bottom:6px"><b>' + esc(s.asset || '') + '</b> ' + capKindBadge(s.kind) +
          ' <span class="sub2">' + esc(s.doc || '') + ' · 기준 ' + esc(s.asof || '') + '</span></div>' +
          '<div style="overflow-x:auto"><table class="fin"><thead><tr><th>항목</th><th class="num">Cap</th></tr></thead><tbody>' +
          (s.items || []).map(function (it) {
            return '<tr><td>' + esc(it.label || '') + '</td><td class="num"><b>' + capPctText(it.cap_pct) + '</b></td></tr>';
          }).join('') + '</tbody></table></div>' +
          '<p class="basis" style="margin:8px 0 0">출처: ' + esc(s.src || '') + ' · 기준 ' + esc(s.asof || '') + (isIm ? ' · <b>IM 내부 참고(대외 공유 금지)</b>' : '') + '</p>' +
          (s.note ? '<p class="basis" style="margin:4px 0 0">' + esc(s.note) + '</p>' : '') + '</div>';
      });
    }

    /* 4) 개별 거래사례 20건 (Savills 공개 리서치 표) */
    if (deals.length) {
      h += '<h4 style="margin:16px 0 6px;font-size:14px">개별 거래사례 <span class="sub2">' + deals.length + '건 — 자산별 Cap rate(공개 리서치)</span></h4>' +
        '<div style="overflow-x:auto"><table class="fin"><thead><tr><th>자산</th><th>소재지</th><th>권역</th><th>유형</th><th>거래시점</th><th class="num">매매가(억)</th><th class="num">평당(만원)</th><th class="num">연면적(평)</th><th class="num">Cap</th><th>매도 → 매수 (투자자)</th><th>구분·출처</th></tr></thead><tbody>';
      deals.forEach(function (d) {
        h += '<tr><td><b>' + esc(d.name || '') + '</b>' + (d.note ? '<div class="sub2" style="margin-left:0;display:block">괴리 주석 ↓</div>' : '') + '</td>' +
          '<td>' + esc(d.city || '') + '</td><td>' + esc(d.zone || '') + '</td><td>' + esc(d.type || '') + '</td>' +
          '<td>' + esc(d.deal_date || '') + '</td>' +
          '<td class="num">' + (d.price_eok != null ? nf.format(d.price_eok) : '—') + '</td>' +
          '<td class="num">' + (d.ppp_man != null ? nf.format(d.ppp_man) : '—') + '</td>' +
          '<td class="num">' + (d.area_py != null ? nf.format(d.area_py) : '—') + '</td>' +
          '<td class="num"><b>' + capPctText(d.cap_pct) + '</b></td>' +
          '<td>' + esc([d.seller, d.buyer].filter(Boolean).join(' → ')) + (d.investor ? ' <span class="sub2" style="margin-left:0">(' + esc(d.investor) + ')</span>' : '') + '</td>' +
          '<td style="font-size:12px">' + capKindBadge(d.kind) + '<div class="sub2" style="margin-left:0;display:block">' + esc(d.grade || '') + '<br>' + esc(d.src || '') + '</div></td></tr>';
      });
      h += '</tbody></table></div>';
      var dn = deals.filter(function (d) { return d.note; });
      if (dn.length) h += '<p class="basis" style="margin-top:6px">괴리 주석 — ' + dn.map(function (d) { return '<b>' + esc(d.name) + '</b>: ' + esc(d.note); }).join(' / ') + '</p>';
      h += '<p class="basis" style="margin-top:4px">개별 거래사례 20건 출처: Savills Korea Research &amp; Consultancy, 안양물류센터 매입 시장조사(2026.08.10) p38(상온 10건)·p39(복합 10건) — 공개 리서치 표 인용값. 기준시점은 각 거래시점(분기). 시장분석 탭의 거래사례(Rsquare 물류 DB 25.4Q)와는 출처·기준이 달라 같은 거래라도 Cap 값이 다를 수 있습니다.</p>';
    }
    return h + '</div>';
  }

  function marketView() {
    var M = window.MarketAnalytics;
    var meta = (M && M.meta) ? M.meta() : {};
    var c = marketCounts();
    var h = '<div class="phead"><div><h1>시장분석</h1>' +
      '<p class="lead">섹터별 시장 추이 — 권역별 공실률·평당 임대료·관리비·Cap rate·분기 거래규모와 거래사례 ' + nf.format(c.comps) +
      '건입니다.</p></div>' +
      '<span class="sp"></span><div class="asof">데이터 기준일 ' + esc(meta.asOf || '-') + '</div></div>';
    h += '<p class="basis"><b>데이터 기준</b> 매도인·매수인·Cap rate·임대료·NOC·렌트프리·대출금리는 공개 보도와 공개된 시장 자료에서 확인된 값을 그대로 표시합니다. 확인된 값이 없는 칸은 <b>미공개</b>이고 추정으로 채우지 않았습니다.</p>';
    h += '<div class="mk-root" id="mkHost"></div>';
    h += '<div id="mkCapHost"></div>';
    view.innerHTML = h;
    var host = $('#mkHost');
    if (!M) { host.innerHTML = '<div class="empty">시장분석 모듈을 불러오지 못했습니다. 새로고침해 주세요.</div>'; return; }
    try { M.render(host, { head: false }); }
    catch (e) { host.innerHTML = '<div class="empty">시장분석 화면을 그리지 못했습니다.</div>'; }
    var capHost = $('#mkCapHost');
    if (capHost) {
      try { capHost.innerHTML = logisticsCapHTML(); }
      catch (e) { capHost.innerHTML = '<div class="empty">물류 캡레이트 참고자료를 그리지 못했습니다.</div>'; }
    }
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
    if (skip !== 'zone' && st.zone !== 'ALL' && zoneValOf(p, st.sec) !== st.zone) return false;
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
  /* ── 만기 표기 정규화(화면 표시 전용) ──
     원본 데이터는 그대로 두고 보이는 글자만 다듬습니다.
     ① 두 자리 연도(26.4Q) → 네 자리(2026.4Q)
     ② 연도 없이 쓰인 반기(2026.4Q~2H) → 앞 연도 다음 해로 풀어 2026.4Q~2027.2H(E)
     ③ 이미 연도가 붙은 반기(2027.1H)는 그대로 — 다시 연도를 붙이지 않습니다.
     ④ H1=상반기 · H2=하반기 · (E)=추정 범례는 목록·상세에 한 줄로 적습니다. */
  function fmtMat(m) {
    var t = String(m == null ? '' : m).trim();
    if (!t) return '미기재';
    var out = t.replace(/(^|[^0-9])(\d{2})(\s*[.년])/g, function (all, pre, yy, tail) {
      var n = parseInt(yy, 10);
      return pre + (n >= 20 ? '20' : '19') + yy + tail;
    });
    out = out.replace(/(^|[^0-9])([12]H)(?!\s*년)/g, function (all, pre, h, off, str) {
      var before = str.slice(0, off);
      if (/(\d{4})[.\s년]?$/.test(before)) return all;          /* 연도가 이미 앞에 있음 */
      var ys = out.match(/(\d{4})/g) || [];
      var y = ys.length ? Number(ys[ys.length - 1]) + 1 : null;
      return pre + (y ? y + '.' + h + '(E)' : h);
    });
    return out;
  }
  var MAT_LEGEND = '만기 표기 범례 — H1 = 상반기 · H2 = 하반기 · (E) = 추정(원문에 연도가 없어 앞 연도 기준으로 풀어 쓴 값) · 경과 = 만기 지난 건';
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
    return '<div class="frow"><span class="fl">수임 추진</span><div class="chips">' +
      '<button type="button" class="chip' + (st.tap === 'ALL' ? ' on' : '') + '" data-tap="ALL">전체 <b>' + nf.format(pop.length) + '</b></button>' +
      '<button type="button" class="chip' + (st.tap === 'normal' ? ' on' : '') + '" data-tap="normal">수임 추진 외 <b>' + nf.format(pop.length - n) + '</b></button>' +
      '<button type="button" class="chip' + (st.tap === 'pin' ? ' on' : '') + '" data-tap="pin">수임 추진 <b>' + nf.format(n) + '</b></button>' +
      '</div></div><p class="hint" style="margin:-2px 0 8px"><b>수임 추진</b>을 누르면 그 물건이 <b>회의 안건</b>으로 넘어가고 위 「수임 추진 물건」 목록에 바로 올라옵니다. 지정한 날짜가 물건 기록에 남고, 회의 탭에서 논의·다음 액션을 날짜별로 쌓습니다. 다시 누르면 해제됩니다.</p>';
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
    h += frowHTML('권역', 'zone', [{ v: 'ALL' }].concat(zoneOptsFor(st).map(function (z) { return { v: z }; })), st, pop);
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
    return '<button type="button" class="pinbtn' + (on ? ' on' : '') + '" data-pin="' + esc(id) + '">' + (on ? '수임 추진 해제' : '수임 추진') + '</button>';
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
  /* ── 2026-12-25 지시 — 자문사명 · 우협 대상자 표기 ─────────────────────────────
     · 자문사 선정 물건(p.advs)은 「상태 · 실거래」 칸과 배포용 「진행 상황」에 자문사명을 함께 표시합니다.
     · 우협 단계 물건은 우협 대상자명을 표시합니다 — 아래 map 은 각 물건의 prep·price·deal(예상매물대장)에
       확인된 대상자만 옮긴 것입니다. 확인되지 않은 건은 넣지 않습니다(추측 없음).
     · 배포용은 당사(nai·'당사') 표기를 빼고 타 자문사 실명만 표시합니다(2026-12-09 외부 NAI 제거 규칙). */
  var UYUP_TARGET = {
    'deal-abl': '코람코자산신탁',                            /* prep: 10/7 코람코자산신탁 우협(하드디파짓 조건) */
    'deal-renesq': '한국토지신탁',                            /* prep: 11/24 한국토지신탁 우협 6,750억 */
    'off-fnd-097': '이지스자산운용',                           /* prep: 10/29 이지스 우협 */
    'off-rst-025': 'GRE자산운용(한화갤러리아·우미글로벌 컨소시엄)', /* prep: 10/27 GRE자산운용(한화갤러리아·우미글로벌 컨소) 우협 */
    'deal-gwangmyeong-u': '베스타스자산운용',                    /* prep: 10/29 베스타스자산운용 우협 */
    'off-woori-dt': '그래비티자산운용',                         /* prep: 7/3 그래비티자산운용 우협 */
    'off-rst-041': '한화갤러리아·코람코자산신탁 컨소시엄',          /* prep: 10/29 한화갤러리아·코람코자산신탁 컨소시엄 우협(공시) */
    'off-063': 'HDC자산운용',                               /* prep: 12/1~2 HDC자산운용 우협 선정 */
    'log-093': '이지스자산운용',                              /* prep: 11/26 이지스자산운용 우협 */
    'deal-mokdong-samsungfire': 'CBRE투자자문(하이컨시 컨소시엄)',   /* prep: 8/6 CBRE투자자문(하이컨시 컨소시엄) 우협 */
    'dc-040': '캡스톤자산운용',                               /* prep: 캡스톤자산운용 우협(2026-11-30) */
    'log-063': '이지스+베인',                                /* status: 이지스+베인 우협 선정, 클로징 진행 중 */
    'exp-exp-22': '골드만삭스 주도 컨소시엄'                    /* deal-timewalk prep: 골드만삭스 주도 컨소시엄이 우협 */
  };
  /* 물건의 자문사 이름 목록 — advs 코드를 이름으로. off-063 은 advs 'etc' 이나 prep 에 자문사 실명(알스퀘어·에이커트리)이 확인됨. */
  function advisorListOf(p) {
    if (!p || !p.advs || !p.advs.length) return [];
    if (p.id === 'off-063') return ['알스퀘어', '에이커트리'];
    var out = [];
    p.advs.forEach(function (a) { var nm = ADVMAP[a] || a; if (nm && out.indexOf(nm) < 0) out.push(nm); });
    return out;
  }
  /* 배포용 자문사 이름 — 당사(nai·'당사')와 실명이 아닌 분류(기타 중개·증권)는 뺍니다. */
  function distAdvisorListOf(p) {
    return advisorListOf(p).filter(function (nm) { return !/NAI|당사/.test(nm) && !/^기타\s/.test(nm); });
  }
  function uyupTargetOf(p) { return (p && UYUP_TARGET[p.id]) ? UYUP_TARGET[p.id] : ''; }
  /* 상태 문구에 대상자명이 이미 들어 있으면(예: '이지스+베인 우협 선정') 중복 표시하지 않습니다. */
  function uyupExtraOf(p) {
    var t = uyupTargetOf(p);
    if (!t) return '';
    var s = String(propStatusText(p) || '').replace(/\s+/g, '');
    if (s.indexOf(t.replace(/\s+/g, '')) >= 0) return '';
    return t;
  }
  window.JKCM_ADV_LIST = advisorListOf;
  window.JKCM_UYUP_EXTRA = uyupExtraOf;
  window.JKCM_UYUP_TARGET = uyupTargetOf;
  function propSortSel(st, redraw) {
    var opt = [['qi', '만기 분기'], ['value', '금액'], ['area', '면적'], ['name', '물건명'], ['owner', '운용사']];
    return '<select id="propSort">' + opt.map(function (o) {
      return '<option value="' + o[0] + '"' + (st.key === o[0] ? ' selected' : '') + '>' + o[1] + ' 순</option>';
    }).join('') + '</select>';
  }
  /* 2026-12-24 지시 — 물건 리스트 행에서 '수임 추진 / 보류' 체크박스를 바로 누르게(상세 안 열고도).
     역산 매각가 표 순위 칸의 체크박스(cm-exit.js rankJudgeChips)와 같은 상태를 씁니다(data-jtoggle). */
  function judgeChips(p) {
    var cur = judgeNorm((ST.judge || {})[p.id]);
    /* 팀원(일반 모드)은 수임 추진·보류를 바꾸지 못하고 현재 상태만 봅니다(2026-12-28). */
    if (isTeam()) {
      return '<div class="jchips">' + [['go', '수임 추진'], ['pass', '보류']].map(function (s) {
        var on = cur === s[0];
        return '<span class="jchk ro jc-' + s[0] + (on ? ' on' : '') + '" title="관리자만 변경"><span>' + s[1] + '</span></span>';
      }).join('') + '</div>';
    }
    return '<div class="jchips">' + [['go', '수임 추진'], ['pass', '보류']].map(function (s) {
      var on = cur === s[0];
      return '<label class="jchk jc-' + s[0] + (on ? ' on' : '') + '" data-judge="' + esc(p.id) + '|' + s[0] + '" data-jtoggle="1">' +
        '<input type="checkbox"' + (on ? ' checked' : '') + '><span>' + s[1] + '</span></label>';
    }).join('') + '</div>';
  }
  /* 권역 배지 — cm-exit.js regionOf 재사용(데이터 표기 그대로, 없으면 기존 판정) */
  function regBadge(p) {
    try { return (window.JKCM_EXIT && window.JKCM_EXIT.regionBadge) ? window.JKCM_EXIT.regionBadge(p) : ''; } catch (e) { return ''; }
  }
  /* 2026-12-24 — NAI가 자문·주관 진행(했)던 물건 표기. 근거는 데이터만:
     ① props[].advs 에 'nai'  ② CM_PROJECTS(진행 딜)의 assetId·이름 일치  ③ 그 밖의 추정 없음. */
  function isNaiDeal(p) {
    if (!p) return false;
    if ((p.advs || []).indexOf('nai') >= 0) return true;
    try {
      var cps = (window.CM_PROJECTS && window.CM_PROJECTS.projects) || [];
      var key = String(p.name || '').replace(/\s+/g, '').toLowerCase();
      for (var i = 0; i < cps.length; i++) {
        var cp = cps[i] || {};
        if (cp.assetId && cp.assetId === p.id) return true;
        if (cp.name && key && String(cp.name).replace(/\s+/g, '').toLowerCase() === key) return true;
      }
    } catch (e) { /* noop */ }
    return false;
  }
  function naiTag(p) { return isNaiDeal(p) ? '<span class="snai" title="NAI 자문·진행 물건">NAI</span>' : ''; }
  window.JKCM_IS_NAI_DEAL = isNaiDeal;
  function propListHTML(rows) {
    if (!rows.length) return '<div class="nodata">조건에 맞는 물건이 없습니다. 필터를 풀어 보십시오.</div>';
    return '<div class="lst">' + rows.map(function (p) {
      var c = capOf(p), open = isOpen('asset', p.id);
      /* 2026-12-23 — 자문사 선정·거래 완료 물건은 회색톤(클릭·상세는 그대로) */
      var exg = (window.JKCM_EXIT && window.JKCM_EXIT.grayOf) ? window.JKCM_EXIT.grayOf(p) : null;
      return '<div class="liwrap' + (open ? ' open' : '') + (exg && exg.tone ? ' exgraywrap exgraywrap-' + exg.tone : '') + '" id="w-asset-' + esc(p.id) + '">' +
        '<div class="li asset" data-kind="asset" data-id="' + esc(p.id) + '">' +
          '<div class="c-sec">' + secTag(p.sec) + '</div>' +
          '<div class="c-nm">' + naiTag(p) + '<b>' + esc(p.name) + '</b> ' + (p.form ? '<span class="badge b-hold">' + esc(p.form) + '</span> ' : '') + regBadge(p) +
            '<span class="sub">' + esc(p.where || p.region || '-') +
            (advNames(p) ? ' · 자문사 ' + esc(advNames(p)) : (p.gap ? ' · 자문사 미선정' : '')) + '</span>' +
            /* 위치 확인 — 캐마 지도로 가기(상세의 「지도에서 보기」·「지도로 가기」)와 별개로 외부 지도·주소·좌표를 교차 확인 (2026-12-25) */
            '<button type="button" class="locchk-btn" data-locchk="' + esc(p.id) + '" aria-expanded="false" title="주소·좌표를 외부 지도(카카오맵·네이버지도)에서 교차 확인">📍 위치 확인</button>' +
            asNotesHTML(p) + '</div>' +
          '<div class="c-own"><span class="k">운용사</span>' + ownLink(p.owner) + '</div>' +
          '<div class="c-mat"><span class="k">만기</span>' + esc(fmtMat(p.mat)) + '</div>' +
          '<div class="c-num"><span class="k">면적</span>' + (p.area ? num(p.area) + '평' : '미기재') +
            '<span class="k">금액</span>' + (p.value ? num(p.value) + '억' : '미확보') + '</div>' +
          '<div class="c-st">' + judgeChips(p) + (c ? '<span class="badge ' + capClass(c.grade) + '">' + esc(capGrade(c.grade)) + '</span>' : '<span class="badge b-priv">자본구조 미확보</span>') +
            (c && (c.ltv || c.rate) ? '<span class="sub">' + (c.ltv ? 'LTV ' + esc(shortName(c.ltv, 12)) + ' ' : '') + (c.rate ? '금리 ' + esc(shortName(c.rate, 12)) : '') + '</span>' : '') +
            (exg && exg.tone ? '<span class="exbadge exb-' + exg.tone + '" title="' + esc(exg.note || exg.label) + '">' + esc(exg.label) + '</span>' : '') +
            '<span class="sub">' + esc(propStatusText(p) || '-') + (propStatusText(p) !== String(p.status || '') ? ' <span class="badge b-hold">수정됨</span>' : '') + '</span>' +
            (advisorListOf(p).length ? '<span class="sub st-adv"><span class="k">자문사</span>' + esc(advisorListOf(p).join(' · ')) + '</span>' : '') +
            (uyupExtraOf(p) ? '<span class="sub st-uyup">' + esc(uyupExtraOf(p)) + ' 우협</span>' : '') + '</div>' +
          '<div class="c-pin"><span class="chev">' + (open ? '닫기' : '상세') + '</span></div>' +
        '</div>' +
        (open ? '<div class="detail">' + assetDetailHTML(p) + '</div>' : '') +
      '</div>';
    }).join('') + '</div>';
  }
  function propCards(rows) {
    if (!Array.isArray(rows)) rows = [rows];
    return rows.map(function (p) {
      return '<div class="row" data-kind="asset" data-id="' + esc(p.id) + '"><div class="l1">' + naiTag(p) + '<span class="t">' + esc(p.name) + '</span>' +
        secTag(p.sec) + regBadge(p) + '</div>' +
        '<div class="l2">' + esc(zoneValOf(p, p.sec)) + ' · ' + esc(p.owner) + ' · 만기 ' + esc(fmtMat(p.mat)) + '</div>' +
        '<div class="l3">' + (p.area ? num(p.area) + '평 · ' : '') + (p.value ? num(p.value) + '억 · ' : '') + esc(propStatusText(p) || '') +
        ' ' + pinBtn(p.id) + ' ' + mapBtn(p) + '</div></div>';
    }).join('');
  }
  var PROPS_HEAD = ['용도', '물건', '위치', '운용사', '만기', '면적(평)', '금액(억)', '상태', '수임 추진', '지도'];
  var PROPS_KEY = ['sec', 'name', 'where', 'owner', 'qi', 'area', 'value', 'status', '', ''];
  function propsHead(st) {
    return PROPS_HEAD.map(function (l, i) {
      if (i === 8) return '<th class="pin">수임 추진</th>';
      if (i === 9) return '<th class="map">지도</th>';
      return th(PROPS_KEY[i], l, (i === 5 || i === 6) ? 'num' : '', st);
    }).join('');
  }

  function pinBoxHTML(list, title) {
    if (!list.length) {
      return '<div class="pinbox"><h2>' + esc(title || '수임 추진 물건') + ' 0건</h2>' +
        '<p class="hint">아직 없습니다. 목록에서 <b>수임 추진</b>을 누르면 그 물건이 회의 안건으로 올라오고, 여기와 회의 탭에 함께 붙습니다.</p></div>';
    }
    return '<div class="pinbox"><h2>' + esc(title || '수임 추진 물건') + ' ' + nf.format(list.length) + '건</h2>' +
      '<p class="hint">수임 추진한 물건은 <b>회의 안건</b>입니다. 여기서 물건을 누르면 상세가 펼쳐지고, 운용사를 누르면 그 운용사 카드가 열립니다. 회의에서 정한 논의·다음 액션은 물건 기록에 날짜로 쌓입니다. 「수임 추진 해제」를 누르면 판단도 미정으로 돌아갑니다.</p><div class="pinlist">' +
      list.map(function (p) {
        var open = isOpen('asset', p.id), nx = nearestNext('asset', p.id);
        return '<div class="liwrap' + (open ? ' open' : '') + '" id="w-pin-' + esc(p.id) + '">' +
          '<div class="li pin" data-kind="asset" data-id="' + esc(p.id) + '">' + secTag(p.sec) +
          '<div class="c-nm"><b>' + esc(p.name) + '</b> ' + regBadge(p) + '<span class="sub">' + esc(fmtMat(p.mat)) + (p.area ? ' · ' + num(p.area) + '평' : '') + '</span></div>' +
          '<div class="c-own"><span class="k">운용사</span>' + ownLink(p.owner) + '</div>' +
          '<div class="c-next"><span class="k">다음 액션</span>' + (nx ? (nx.overdue ? '<span class="badge b-priv">기한 지남</span> ' : '') + esc(nx.nd) + ' ' + esc(shortName(nx.next, 40)) : '<span class="mut">미정</span>') + '</div>' +
          '<div class="c-pin">' + pinBtn(p.id) + '</div></div>' +
          (open ? '<div class="detail">' + assetDetailHTML(p) + '</div>' : '') + '</div>';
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
  /* ── 데이터센터 전수(177건) ──
     물건 탭의 용도=데이터센터 화면과 #/dc 가 같은 함수를 씁니다(한 벌).
     접힌 블록으로 숨기지 않고 펼친 상태로 두고, 단계·권역·유형·검색으로 좁힙니다.
     임대 만기 축은 DC에 쓰지 않습니다(임대 개념이 약함). 데이터로 판정되지 않으면 '미분류'. */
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
  function dcState() {
    var s = ST.fd || (ST.fd = {});
    if (s.region === undefined) s.region = 'ALL';
    if (s.type === undefined) s.type = 'ALL';
    if (s.stage === undefined) s.stage = 'ALL';
    if (s.q === undefined) s.q = '';
    if (s.limit === undefined) s.limit = 200;
    return s;
  }
  function dcFullHTML() {
    var stD = dcState();
    /* 권역·유형 선택지도 데이터에서 계산합니다(하드코딩 목록 없음). */
    var cnt = {}, types = [], gCnt = { deal: 0, run: 0, dev: 0, etc: 0 };
    DC.forEach(function (x) {
      var rg = String(x.region || '');
      if (rg) cnt[rg] = (cnt[rg] || 0) + 1;
      var ty = String(x.type || '');
      if (ty && types.indexOf(ty) < 0) types.push(ty);
      gCnt[dcGroup(x)] = (gCnt[dcGroup(x)] || 0) + 1;
    });
    var regions = Object.keys(cnt).sort(function (a, b) { return cnt[b] - cnt[a] || col.compare(a, b); });
    if (stD.region !== 'ALL' && regions.indexOf(stD.region) < 0) stD.region = 'ALL';
    if (stD.type !== 'ALL' && types.indexOf(stD.type) < 0) stD.type = 'ALL';
    var list = DC.filter(function (x) {
      if (stD.stage !== 'ALL' && dcGroup(x) !== stD.stage) return false;
      if (stD.region !== 'ALL' && String(x.region || '') !== stD.region) return false;
      if (stD.type !== 'ALL' && String(x.type || '') !== stD.type) return false;
      return pass(stD.q, [x.name, x.sgg, x.sido, x.stage, x.op, x.deal]);
    });
    var head = '<div class="dchead"><h2>데이터센터 전수 ' + nf.format(DC.length) + '건 <span class="mut">— 단계별 · 2026-11-23 기준</span></h2>' +
      '<p class="hint">매각 중인 건만이 아니라 전국 데이터센터·후보지 전수입니다. 전력 인프라점(변전소) 736건은 빼고 실제 DC·후보지 ' + nf.format(DC.length) + '건을 실었습니다.</p></div>';
    var bars = '<div class="tools"><div class="chips">' +
      ['deal', 'run', 'dev', 'etc'].map(function (g) {
        return '<button type="button" class="chip' + (stD.stage === g ? ' on' : '') + '" data-dcstg="' + g + '">' + dcGroupLabel(g) + '<span class="n">' + nf.format(gCnt[g] || 0) + '</span></button>';
      }).join('') +
      '<button type="button" class="chip' + (stD.stage === 'ALL' ? ' on' : '') + '" data-dcstg="ALL">전체<span class="n">' + nf.format(DC.length) + '</span></button>' +
      '</div></div>' +
      '<div class="tools"><div class="chips">' +
      [{ v: 'ALL', label: '전체 권역', n: DC.length }].concat(regions.map(function (rg) { return { v: rg, label: rg, n: cnt[rg] }; })).map(function (c) {
        return '<button type="button" class="chip' + (stD.region === c.v ? ' on' : '') + '" data-dcreg="' + esc(c.v) + '">' + esc(c.label) + '<span class="n">' + nf.format(c.n) + '</span></button>';
      }).join('') + '</div>' +
      '<select id="dcType"><option value="ALL">유형 전체</option>' + types.map(function (t) {
        return '<option value="' + esc(t) + '"' + (stD.type === t ? ' selected' : '') + '>' + esc(t) + '</option>';
      }).join('') + '</select>' +
      '<input type="search" id="dq" placeholder="자산명·시군구·사업주체 검색" value="' + esc(stD.q) + '">' +
      '<span class="sp"></span><span class="cnt">' + nf.format(list.length) + '건</span></div>';
    var body = table(list, thp('권역') + thp('유형') + thp('자산명') + thp('단계') + thp('수전(MW)', 'num') + thp('연면적(㎡)', 'num') + thp('허가일') + thp('거래 상태') + thp('사업주체'),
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
      }, stD, '조건에 맞는 데이터센터가 없습니다.');
    return '<section class="dcblock">' + head + bars + body + '</section>';
  }
  /* 전수 블록의 단계·권역·유형·검색 바인딩 — 다시 그릴 화면을 넘겨받습니다. */
  function bindDc(redraw) {
    var stD = dcState();
    document.querySelectorAll('[data-dcstg]').forEach(function (b) {
      b.addEventListener('click', function () { stD.stage = b.getAttribute('data-dcstg'); stD.limit = 200; redraw(); });
    });
    document.querySelectorAll('[data-dcreg]').forEach(function (b) {
      b.addEventListener('click', function () { stD.region = b.getAttribute('data-dcreg'); stD.limit = 200; redraw(); });
    });
    var ts = $('#dcType'); if (ts) ts.addEventListener('change', function () { stD.type = ts.value; stD.limit = 200; redraw(); });
    searchBind('#dq', stD, 'q', redraw);
    bindTable(stD, redraw);
  }
  /* ══ 아티클 팝업 · 섹터 지표 타일 — 원본 사이트 양식 이식 ══════════════════════
     · 목록/모달 : 원본 사이트 home.js artItemHTML()·openArticle()·articleBody()·openModal()·closeModal()
     · 지표 타일 : 원본 사이트 home.js sectorStripHTML()·mktApply()·bindMktRot()
     · 섹터 리포트: 원본 사이트 report.js open() (assets/report.js 로 이식)
     · 본문 고유명사 링크: 원본 사이트 entlink.js link() 원칙(긴 이름 우선·데이터에 있는 이름만)
     ───────────────────────────────────────────────────────────────────────── */

  /* ── 본문 고유명사 → 물건·고객사 링크 (데이터에 있는 이름만 · 추정 금지) ──
     · 물건(PROPS) + 고객사(자문사 ADV·ADVS · SI 기업 · 운용사 XO 카드)를 한 색인으로 묶습니다.
     · 공백 차이(신라스테이천안 ↔ 신라스테이 천안)를 흡수하고, 긴 이름을 먼저 맞춥니다.
     · HTML 본문은 태그를 건드리지 않고 텍스트 노드만 치환합니다(제목 h1~h4·버튼·링크 내부 제외). */
  var ENT_TRIE = null;
  var ENT_BLOCK = {
    '미확인': 1, '당사': 1, '기타': 1, '기타중개·증권': 1, '자산운용': 1, '신탁': 1, '리츠': 1,
    '부동산': 1, '투자운용': 1, 'AMC': 1, 'SI': 1, 'PF': 1, 'SPC': 1, '플랫폼': 1,
    /* 기사 출처로만 쓰이는 언론사 — 고객사 링크로 만들지 않습니다 */
    '조선비즈': 1, '이투데이': 1, '이데일리': 1, '뉴스핌': 1, '아시아경제': 1, '뉴시스': 1, '뉴스1': 1, '더벨': 1,
    '매일경제': 1, '머니투데이': 1, '한국경제': 1, '서울경제': 1, '파이낸셜뉴스': 1, '헤럴드경제': 1,
    '연합뉴스': 1, '뉴스토마토': 1, '딜북뉴스': 1, '인베스트조선': 1, '블로터': 1, '딜사이트': 1,
    '조선일보': 1, '중앙일보': 1, '동아일보': 1, '한겨레': 1, '경향신문': 1, '국민일보': 1, '세계일보': 1,
    'YTN': 1, 'SBS': 1, 'KBS': 1, 'MBC': 1, 'JTBC': 1, '포브스코리아': 1, '한경비즈니스': 1
  };
  function entCompact(s) { return String(s == null ? '' : s).replace(/\s+/g, ''); }
  function entTrie() {
    if (ENT_TRIE) return ENT_TRIE;
    var root = { c: Object.create(null), e: null };
    function add(kind, id, name) {
      var nm = String(name || '').trim();
      if (!nm) return;
      var forms = [nm];
      var base = nm.replace(/\s*\([^)]*\)\s*$/, '').trim();
      if (base && base !== nm) forms.push(base);
      forms.forEach(function (f) {
        var c = entCompact(f);
        if (c.length < 3 || ENT_BLOCK[c]) return;
        var n = root;
        for (var i = 0; i < c.length; i++) {
          var ch = c.charAt(i);
          var nx = n.c[ch];
          if (!nx) { nx = { c: Object.create(null), e: null }; n.c[ch] = nx; }
          n = nx;
        }
        if (!n.e) n.e = { kind: kind, id: id, label: nm, orig: f, key: c };
      });
    }
    /* 우선순위: 물건 → 자문사 → 기업(SI) → 운용사 — 같은 이름이 겹치면 앞의 것이 이깁니다. */
    PROPS.forEach(function (p) { add('asset', p.id, p.name); });
    ADV.forEach(function (a) { if (a && a.id && a.id !== 'etc') add('adv', a.id, a.name); });
    ADVS.forEach(function (a) {
      if (!a || !a.id || a.id === 'etc' || a.id === 'nai') return;
      if (ADV.some(function (x) { return x.id === a.id; })) add('adv', a.id, a.name);
    });
    SI.forEach(function (c) { if (c && c.name) add('co', c.id, c.name); });
    Object.keys(XO).forEach(function (k) { if (ownCard(k)) add('owner', k, k); });
    ENT_TRIE = root;
    return root;
  }
  function entKindTitle(kind) {
    return kind === 'asset' ? '물건 정보 열기'
      : kind === 'owner' ? '운용사 정보·보유매물 열기'
      : kind === 'adv' ? '자문사 진행현황 열기'
      : '고객사 정보·보유매물 열기';
  }
  function entMakeBtn(text, ent) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'rd-ent';
    b.setAttribute('data-kind', ent.kind);
    b.setAttribute('data-id', ent.id);
    b.setAttribute('title', entKindTitle(ent.kind));
    b.textContent = text;
    return b;
  }
  var ENT_PARTICLE = /^(은|는|이|가|을|를|의|에|서|로|으로|와|과|도|만|에서|에는|에도|까지|부터|에서의|으로의)/;
  function entBoundaryOk(v, os, oe, key, ent) {
    var prev = os > 0 ? v.charAt(os - 1) : '';
    var next = oe < v.length ? v.charAt(oe) : '';
    if (/[A-Za-z0-9]/.test(key.charAt(0)) && /[A-Za-z0-9]/.test(prev)) return false;
    if (/[A-Za-z0-9]/.test(key.charAt(key.length - 1)) && /[A-Za-z0-9]/.test(next)) return false;
    if (key.length <= 3) {
      if (/[가-힣]/.test(prev)) return false;
      if (/[가-힣]/.test(next) && !ENT_PARTICLE.test(v.slice(oe, oe + 5))) return false;
    }
    var normalized = /\s/.test(v.slice(os, oe)) || /\s/.test(ent.orig || '');
    if (normalized) {
      if (/[가-힣A-Za-z0-9]/.test(prev)) return false;
      if (/[가-힣A-Za-z0-9]/.test(next)) {
        if (/[A-Za-z0-9]/.test(next) || !ENT_PARTICLE.test(v.slice(oe, oe + 5))) return false;
      }
    }
    return true;
  }
  function entLinkNode(node, root) {
    var v = node.nodeValue || '';
    if (!v) return;
    var chars = [], map = [];
    for (var i = 0; i < v.length; i++) {
      var ch = v.charAt(i);
      if (/\s/.test(ch)) continue;
      chars.push(ch); map.push(i);
    }
    if (chars.length < 3) return;
    var cs = chars.join('');
    var out = null, last = 0, k = 0;
    while (k < cs.length) {
      var n = root, j = k, cands = [];
      while (j < cs.length) {
        n = n.c[cs.charAt(j)];
        if (!n) break;
        j++;
        if (n.e) cands.push({ cs: k, ce: j, ent: n.e });
      }
      var picked = null;
      for (var q = cands.length - 1; q >= 0; q--) {
        var cand = cands[q];
        var os = map[cand.cs], oe = map[cand.ce - 1] + 1;
        var keyText = v.slice(os, oe);
        if (!entBoundaryOk(v, os, oe, entCompact(keyText), cand.ent)) continue;
        cand.os = os; cand.oe = oe; cand.text = keyText; picked = cand; break;
      }
      if (picked) {
        if (!out) out = [];
        if (picked.os > last) out.push(document.createTextNode(v.slice(last, picked.os)));
        out.push(entMakeBtn(picked.text, picked.ent));
        last = picked.oe;
        k = picked.ce;
      } else k++;
    }
    if (!out) return;
    if (last < v.length) out.push(document.createTextNode(v.slice(last)));
    var frag = document.createDocumentFragment();
    out.forEach(function (x) { frag.appendChild(x); });
    if (node.parentNode) node.parentNode.replaceChild(frag, node);
  }
  function entSkipEl(el) {
    while (el && el.nodeType === 1) {
      var tag = el.tagName;
      if (tag === 'A' || tag === 'BUTTON' || tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || tag === 'PRE' || tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4') return true;
      el = el.parentNode;
    }
    return false;
  }
  function entLinkIn(rootEl) {
    var root = entTrie();
    var walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    nodes.forEach(function (node) {
      if (!node.nodeValue || node.nodeValue.length < 3) return;
      if (entSkipEl(node.parentNode)) return;
      entLinkNode(node, root);
    });
  }
  /* 일반 텍스트(제목·요약 등) → 링크 HTML */
  function entLinkText(raw) {
    var s = String(raw == null ? '' : raw);
    if (!s) return '';
    var box = document.createElement('span');
    box.textContent = s;
    entLinkIn(box);
    return box.innerHTML;
  }
  /* HTML 본문 → 텍스트 노드만 치환 */
  function entLinkHTML(html) {
    var s = String(html || '');
    if (!s) return s;
    var box = document.createElement('div');
    box.innerHTML = s;
    entLinkIn(box);
    return box.innerHTML;
  }

  /* ── 아티클 목록 한 줄 (원본 사이트 artItemHTML) ── */
  function artItemHTML(a, i) {
    return '<div class="art-item" role="button" tabindex="0" data-art="' + i + '" aria-label="아티클 열기">' +
      '<span class="ai-date">' + esc(a.date || '') + (/데일리\s*딜\s*브리핑/.test(String(a.title || '')) ? '<em class="ai-badge">데일리</em>' : '') + '</span>' +
      '<span class="ai-title">' + entLinkText(a.title || '(제목 없음)') + '</span>' +
      '<span class="ai-sum">' + entLinkText(a.summary || '') + '</span></div>';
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
      return /^\s*</.test(body) ? entLinkHTML(body) : body.split(/\n{2,}/).map(function (x) {
        return '<p>' + entLinkText(x).replace(/\n/g, '<br>') + '</p>';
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
      (a.summary ? '<p class="read-sum">' + entLinkText(a.summary) + '</p>' : '') +
      (articleBodyHTML(a) ? '<div class="read-body">' + articleBodyHTML(a) + '</div>' : '<p class="rp-hint">본문 원문은 아직 이 화면에 연결되지 않았습니다. 아래 출처·태그로 확인하십시오.</p>') +
      (tags.length ? '<div class="rd-tags">' + tags.map(function (t) { return '<span class="rd-tag">#' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
      (a.url ? '<p class="rp-hint"><a class="lnk" href="' + esc(a.url) + '" target="_blank" rel="noopener">원문 보기 →</a></p>' : '') +
      '<p class="rp-hint">밑줄이 그어진 <b>물건명·고객사</b>를 누르면 해당 물건 상세(지도에서 보기 포함) 또는 고객사 정보·보유매물이 열립니다.</p>';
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
      '시장 집계값과 거래사례별 매도인·매수인·Cap·임대료·NOC·렌트프리(공개 보도·공개 시장자료 확인값)를 표시합니다. 값이 없는 칸은 미공개입니다.</p>';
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
  /* 2026-12-24 지시 — 물건 탭 하위 탭(Project GD · 종전부동산) 공통 머리: 물건 하위 탭 막을 맨 위에 끼우고
     기존 gn18View / govView 본문을 그대로 물건 탭 안에서 렌더합니다. */
  function assetsSubTabBar(curKey) {
    return subTabs([['#/assets', '전체', PROPS.length]].concat(SECS.map(function (x) { return ['#/assets/' + x, x, secCount(x)]; })).concat([
      ['#/assets/gn18', 'Project GD', GNB.length],
      ['#/assets/gov', '종전부동산', GM.length]
    ]), curKey);
  }
  /* Project GD 자문·진행 한 줄 — 내부(관리자·내부용)에서만 NAI Korea 이름을 보이고,
     배포용(dist)·일반 모드·팀 열람에서는 이름과 '당사' 표현을 빼고 사실만 보입니다. */
  function gdAdvCanName() { return isAdminMode() && asMode() !== 'dist'; }
  function gdAdvText() {
    var a = GNM.adv || {};
    if (!a || (!a.name && !a.label && !a.status)) return '';
    if (gdAdvCanName()) return (a.name ? '자문사 ' + a.name + ' · ' : '') + [a.label, a.status].filter(Boolean).join(' · ');
    /* 배포용(dist)·일반 모드·팀 열람: 자문사 이름과 '당사' 표현이 든 label 은 쓰지 않고, 계약 체결(signed)일 때만 계약 문구를 붙입니다. */
    return [a.contract === 'signed' ? '자문 계약 완료' : '', a.status].filter(Boolean).join(' · ');
  }
  window.JKCM_GD_ADV_TEXT = function () { return gdAdvText(); };

  /* 물건 하위 탭 안에서 지도·목록 화면(gn18View / govView)을 다시 그릴 때도 탭 막과 분석 우선순위 링크를 유지합니다. */
  function assetsSubDetailChrome(which) {
    var isGD = which === 'gn18';
    var bar = document.createElement('div');
    bar.innerHTML = assetsSubTabBar(isGD ? 'Project GD' : '종전부동산');
    var back = document.createElement('div');
    back.className = 'lsttools gdgov-back';
    back.innerHTML = '<a class="btn sm" href="#/assets/' + which + '">📈 역산 매각가 우선순위 보기</a>' +
      '<span class="note">' + (isGD ? 'Project GD 18개 블록' : '종전부동산 276건') + ' 분석 우선순위 표로 돌아갑니다.</span>';
    if (view.firstChild) {
      view.insertBefore(back, view.firstChild);
      view.insertBefore(bar.firstChild, back);
    } else {
      view.appendChild(bar.firstChild);
      view.appendChild(back);
    }
  }
  function assetsGdGovDetailRerender(which) {
    var y = (typeof window.scrollY === 'number') ? window.scrollY : 0;
    if (which === 'gn18') gn18View(); else govView();
    view.className = 'wrap mapwide';
    assetsSubDetailChrome(which);
    window.scrollTo(0, y);
  }
  function assetsSubView(which, arg) {
    ST.sec = which;
    var isGD = which === 'gn18';
    var key = isGD ? 'Project GD' : '종전부동산';
    var a = arg ? decodeURIComponent(arg) : '';
    /* 물건 탭 하위 탭(Project GD · 종전부동산)의 기본 화면은 물건 탭과 같은 「역산 매각가 우선순위」 분석 표입니다.
       지도·전체 목록은 각각 #/assets/gn18/map · #/assets/gov/list (옛 #/gn18 · #/gov 포함)에서 그대로 봅니다. */
    var detail = isGD ? (a === 'map' || /^\d+$/.test(a)) : (a === 'list' || a === 'map');
    document.title = key + ' · 물건 · JK 캐피탈마켓';
    view.className = 'wrap mapwide';
    if (detail) {
      if (isGD) gn18View(a === 'map' ? '' : a); else govView();
      assetsSubDetailChrome(which);
    } else if (window.JKCM_GDGOV && window.JKCM_GDGOV.blockHTML) {
      if (window.JKCM_EXIT && window.JKCM_EXIT.sector) { try { window.JKCM_EXIT.sector(key); } catch (e) { /* noop */ } }
      var h = assetsSubTabBar(key) +
        '<div class="lsttools gdgov-detail-link"><a class="btn sm" href="#/assets/' + which + (isGD ? '/map' : '/list') + '">' +
        (isGD ? '🗺️ 지도·블록 목록 보기' : '📋 기관 목록·지도 보기') + '</a>' +
        '<span class="note">' + (isGD ? '강남 18개 블록의 지도·필지 경계·블록 목록을 봅니다.' : '276개 기관·청사의 목록과 지도에서 보기를 봅니다.') + '</span></div>' +
        window.JKCM_GDGOV.blockHTML(key);
      view.innerHTML = h;
    } else {
      /* 분석 모듈을 불러오지 못하면 기존 지도·목록 화면으로 되돌립니다. */
      if (isGD) gn18View(''); else govView();
      assetsSubDetailChrome(which);
    }
    window.scrollTo(0, 0);
    setTimeout(mountOpenAna, 30);
  }

  /* ── 물건 탭(2027년 만기·매각 예상 물건) 배포용 · 내부용 (2026-12-24 지시) ──────────────────────────
     · 대상은 '물건' 탭(#/assets, PROPS 166건)입니다 — '2027 수익·손익' 딜리스트(PL_DEALS)가 아닙니다. Project GD·종전부동산 하위 탭은 assetsSubView가 따로 그리므로 이 토글의 영향을 받지 않습니다.
     · 배포용(asMode() === 'dist'): IRR·역산 매각가·탭핑·내부 메모·자본구조를 싣지 않고
       구분(용도) · 물건명 · 권역/소재지 · 규모(면적) · 운용사/소유 · 만기(원문) · 금액(매입/거론가) · 진행 상황 · 배포용 비고 9열만 표시.
       진행 상황(2026-12-25 지시)은 p.status 를 배포용으로 정리한 짧은 배지(매각 완료·자문사 선정·우협 선정·매매계약·RFP·입찰·매각 추진·매각 철회·중단·리파이낸싱·만기 연장·보유)로만 적고,
       자문사는 타 자문사 실명만(당사·NAI 제외 — 2026-12-09 규칙), 우협 건은 우협 대상자명을 덧붙입니다.
       등급 표시((C))·구두 청취·확인 필요·철회설·'당사' 표기·내부 메모는 뺍니다(asDistStatus · asDistStatHTML).
       NAI KOREA 워터마크(td::after 글자 — 배경 그래픽 설정과 무관하게 인쇄) + 「PDF로 저장」(A4 가로).
     · 내부용: 기존 물건 화면 전체 유지 + 물건마다 「자본구조」(prop:<id>:cap) · 「배포용 비고」(prop:<id>:pn) 제자리 편집(ST.eo 저장).
       내부용에서 적은 「배포용 비고」가 배포용 표의 비고 칸에 그대로 들어갑니다.
     · 자본구조 초기값은 기존 데이터에 있는 값만 옮깁니다 — capOf(p).txt(자본구조 정리) 또는 자산 facts(펀드/리츠 · 매입가 · 매입시기 · 차입).
       없는 물건은 빈칸(새 사실을 넣지 않습니다).
     · 선택은 ST.asMode(jkcm:state:v2)에 저장 — 기본 내부용(정상 물건 화면). 관리자·팀원 모두 「내부용 ↔ 배포용」 토글로 볼 수 있습니다.
       (2026-12-28 지시 — 팀원을 배포용으로 강제하지 않고 정상 물건 화면을 보여 줍니다. 수임 추진·자본구조·배포용 비고 편집은 관리자만.) */
  function asMode() { return ST.asMode === 'dist' ? 'dist' : 'int'; }
  /* 물건별 자본구조 기본 문구 — 데이터에 실제로 있는 값만: ① 자본구조 정리(capOf(p).txt) ② 자산 facts(펀드/리츠·소유·차입·매입가·매입시기) */
  function asCapDef(p) {
    var c = capOf(p);
    if (c && String(c.txt || '').trim()) return String(c.txt).trim();
    var fs = {};
    (assetX(p.id).facts || []).forEach(function (f) { if (f && f.l) fs[f.l] = String(f.v == null ? '' : f.v).trim(); });
    function ok(v) { return !!v && !/^(미공개|미확인|미기재|없음|-)$/.test(v); }
    var out = [];
    ['펀드/리츠', '소유·운용', '소유주', '차입'].forEach(function (k) { if (ok(fs[k])) out.push(k + ' ' + fs[k]); });
    ['매입가', '매입가/추정가', '매입가·취득원가'].forEach(function (k) { if (ok(fs[k])) out.push('매입가 ' + fs[k]); });
    if (ok(fs['매입시기'])) out.push('매입 ' + fs['매입시기']);
    if (ok(fs['매입/준공 시기'])) out.push('매입·준공 ' + fs['매입/준공 시기']);
    return out.join(' · ');
  }
  /* 내부용 물건 행 — 이름 아래 「자본구조」·「배포용 비고」 제자리 편집 칸 */
  function asNotesHTML(p) {
    var pfx = 'prop:' + p.id + ':';
    /* 팀원(일반 모드)은 자본구조·배포용 비고를 편집하지 못하고 저장된 값만 봅니다(2026-12-28). */
    if (isTeam()) {
      var capV = eoGet(pfx + 'cap', asCapDef(p)), pnV = eoGet(pfx + 'pn', '');
      return '<span class="asd-notes">' +
        '<span class="asd-sub asd-capline"><span class="asd-l asd-cap-l">자본구조</span><span class="asd-ro">' + (capV ? esc(capV) : '<span class="mut">—</span>') + '</span></span>' +
        '<span class="asd-sub asd-pnline"><span class="asd-l asd-pn-l">배포용 비고</span><span class="asd-ro">' + (pnV ? esc(pnV).replace(/\n/g, '<br>') : '<span class="mut">—</span>') + '</span></span>' +
        '</span>';
    }
    return '<span class="asd-notes">' +
      '<span class="asd-sub asd-capline"><span class="asd-l asd-cap-l">자본구조</span>' + edMulti(pfx + 'cap', asCapDef(p), 'ed-cap asd-ed') + '</span>' +
      '<span class="asd-sub asd-pnline"><span class="asd-l asd-pn-l">배포용 비고</span>' + edMulti(pfx + 'pn', '', 'ed-pn asd-ed') + ' ' + edRowBadge(pfx) + '</span>' +
      '</span>';
  }
  function asModeBarHTML() {
    var m = asMode(), team = isTeam();
    return '<div class="asd-mode" role="group" aria-label="물건 리스트 구분">' +
      '<span class="asd-mode-l">리스트</span>' +
      '<button class="btn sm asd-mbtn' + (m === 'int' ? ' on' : '') + '" type="button" data-asmode="int" aria-pressed="' + (m === 'int') + '">내부용</button>' +
      '<button class="btn sm asd-mbtn' + (m === 'dist' ? ' on' : '') + '" type="button" data-asmode="dist" aria-pressed="' + (m === 'dist') + '">배포용</button>' +
      (m === 'dist' ? '<button class="btn sm asd-pdf" type="button" data-aspdf="1">PDF로 저장</button>' : '') +
      '<span class="cnt">' + (team
        ? (m === 'dist'
          ? '일반 모드 · 배포용 — IRR·역산 매각가·수임 추진·내부 자본구조를 숨기고 외부 공개 항목, 진행 상황 배지, 「배포용 비고」만 표시합니다'
          : '일반 모드 · 내부용 — 물건 목록 전체와 상세를 봅니다(수임 추진·자본구조·배포용 비고 편집은 관리자만)')
        : (m === 'dist'
          ? '배포용 — IRR·역산 매각가·수임 추진·내부 자본구조를 숨기고 외부 공개 항목, 진행 상황 배지(타 자문사·우협 대상자 포함), 「배포용 비고」만 표시합니다'
          : '내부용 — 기존 물건 목록 전체와 물건별 「자본구조」·「배포용 비고」를 함께 편집합니다')) + '</span>' +
      '</div>';
  }
  function bindAsMode(redraw) {
    document.querySelectorAll('[data-asmode]').forEach(function (b) {
      b.addEventListener('click', function () {
        ST.asMode = b.getAttribute('data-asmode') === 'dist' ? 'dist' : 'int';
        save();
        var y = (typeof window.scrollY === 'number') ? window.scrollY : 0;
        redraw(); window.scrollTo(0, y);
      });
    });
    document.querySelectorAll('[data-aspdf]').forEach(function (b) {
      b.addEventListener('click', function () { try { window.print(); } catch (e) {} });
    });
  }
  /* 배포용 필터 요약 — 문서 머리(기준일 옆)에 적는 문구 */
  function asFilterSummary(st) {
    var f = [];
    if (st.sec && st.sec !== 'ALL') f.push('용도 ' + st.sec);
    if (st.zone && st.zone !== 'ALL') f.push('권역 ' + st.zone);
    if (st.qtr && st.qtr !== 'ALL') f.push('만기 분기 ' + st.qtr);
    if (st.year && st.year !== 'ALL') f.push('만기 연도 ' + st.year);
    if (st.area && st.area !== 'ALL') f.push('면적 ' + st.area);
    if (st.owner && st.owner !== 'ALL') f.push('운용사 ' + st.owner);
    if (st.txt) f.push('검색 ' + st.txt);
    return f.length ? ('필터 — ' + f.join(' · ')) : '필터 없음';
  }
  function asDistAreaHTML(p) {
    if (p.area != null && p.area !== '') return num(p.area) + '평';
    var s = String(p.size || '').trim();
    if (s && !/^(미공개|미확인|미기재|-)$/.test(s)) return esc(s);
    return '<span class="mut">—</span>';
  }
  /* 배포용 금액 — 있는 것만. 내부 성격(당사 제안·차입 등)의 기준은 싣지 않습니다 */
  function asDistAmtHTML(p) {
    if (p.value == null || p.value === '') return '<span class="mut">—</span>';
    var b = String(p.basis || '').trim();
    if (/당사|제안서|내부|수수료|차입/.test(b)) return '<span class="mut">—</span>';
    return '<b>' + num(p.value) + '억</b>' + (b && b !== '미공개' ? '<span class="asd-b">' + esc(b) + '</span>' : '');
  }
  /* 배포용 「진행 상황」 — p.status 원문을 배포용으로 정리한 짧은 배지 + 덧말로 바꿉니다(2026-12-25 지시).
     싣지 않는 것: 당사 자문 표기(nai·'당사'), 등급 표시((C)), 구두 청취, 확인 필요, 철회설, 클로징 가능성, 내부 메모.
     타 자문사 실명과 우협 대상자명은 확인된 것만 표시합니다(2026-12-25 지시 — asDistStatHTML).
     매각 완료는 날짜·금액만 남기고(매수자 이름은 뺌) status 가 비면 stage 로만 짧게 채웁니다. */
  function asDistStatus(p) {
    var s = String(p.status || '').trim();
    var stg = String(p.stage || '');
    var hasAdv = !!(p.advs && p.advs.length);
    var m;
    /* 매각 완료 — 괄호 안에서 날짜와 금액만 */
    if ((m = s.match(/^매각\s*완료\s*\(([^)]+)\)/)) || stg === 'done') {
      var bits = (m ? m[1] : '').split('·').map(function (x) { return x.trim(); }).filter(Boolean);
      var date = '', amt = '';
      bits.forEach(function (x) { if (!date && /^\d{4}[-.]\d{1,2}[-.]\d{1,2}$/.test(x)) date = x; if (/원$/.test(x)) amt = x; });
      return { cat: 'done', label: '매각 완료', detail: [date, amt].filter(Boolean).join(' · ') };
    }
    /* 매매계약 */
    if (/^매매계약/.test(s) || stg === 'spa') return { cat: 'deal', label: '매매계약', detail: /진행\s*중/.test(s) ? '진행 중' : '' };
    /* 우협 — '우협 선정 예정'은 입찰 단계로 보냅니다. 우협 대상자명은 확인된 것만 표시합니다(2026-12-25 지시) */
    if (/우협\s*선정\s*예정/.test(s)) return { cat: 'bid', label: 'RFP·입찰', detail: '우협 선정 예정' };
    if (s.indexOf('우협') >= 0 && !/무산|철회/.test(s)) {
      var ut0 = uyupTargetOf(p);
      return { cat: 'deal', label: '우협 선정', detail: [ut0 ? (ut0 + ' 우협') : '', /클로징\s*진행/.test(s) ? '클로징 진행 중' : ''].filter(Boolean).join(' · ') };
    }
    /* 리파이낸싱·만기 연장 */
    if (/만기\s*연장\s*가능성|연장\s*가능성/.test(s)) return { cat: 'refi', label: '만기 연장 가능성', detail: s.indexOf('리파이낸싱') >= 0 ? '리파이낸싱' : '' };
    if (/만기\s*연장\s*예상|만기연장\s*예상/.test(s)) return { cat: 'refi', label: '만기 연장 예상', detail: '' };
    if (/만기\s*경과로\s*연장/.test(s)) return { cat: 'refi', label: '만기 연장 완료', detail: '' };
    if (s.indexOf('리파이낸싱') >= 0 && s.indexOf('재결정') >= 0) {
      m = s.match(/(\d{4}\.\d+)\s*리파이낸싱/);
      return { cat: 'refi', label: '리파이낸싱 예정', detail: m ? (m[1] + ' 후 매각 재결정') : '매각 재결정' };
    }
    if (s.indexOf('리파이낸싱') >= 0 && s.indexOf('재매각') >= 0) return { cat: 'refi', label: '리파이낸싱', detail: '후 재매각 예정' };
    if (s.indexOf('차환') >= 0) {
      m = s.match(/펀드\s*만기\s*([0-9.]+)/);
      return { cat: 'refi', label: '리파이낸싱 추진', detail: m ? (m[1] + ' 만기') : '' };
    }
    /* RFP·입찰 */
    if (s === 'RFP·입찰') return { cat: 'bid', label: 'RFP·입찰', detail: '' };
    if (s.indexOf('패키지 경쟁입찰') >= 0) return { cat: 'bid', label: 'RFP·입찰', detail: '패키지 경쟁입찰' };
    if (/입찰\s*진행\s*중,\s*우협/.test(s)) return { cat: 'bid', label: 'RFP·입찰', detail: '우협 선정 예정' };
    if ((m = s.match(/^매각\s*입찰\s*\((\d{4}-\d{2}-\d{2})\)/))) return { cat: 'bid', label: 'RFP·입찰', detail: m[1] + ' 입찰' };
    if (/RFP\s*예정/.test(s)) { m = s.match(/(\d{4}년\s*\d+월)/); return { cat: 'bid', label: 'RFP 예정', detail: m ? m[1] : '' }; }
    if (s.indexOf('RFP 재발송') >= 0) return { cat: 'bid', label: 'RFP·입찰', detail: '2027 상반기 재입찰 예정' };
    if (s.indexOf('RFP 진행') >= 0) return { cat: 'bid', label: 'RFP·입찰', detail: '2027년 클로징 전망' };
    /* 자문사 선정 · 마케팅 단계 */
    if (s.indexOf('자문사 선정 완료') === 0) return { cat: 'adv', label: '자문사 선정', detail: '티저·마케팅 · 2027 상반기 입찰 예정' };
    if (/^자문사 선정\(/.test(s)) return { cat: 'adv', label: '자문사 선정', detail: '입찰·매수 제안 접수' };
    if (s.indexOf('회생절차') >= 0) return { cat: 'adv', label: '자문사 선정', detail: '티저·마케팅 · 회생절차 매각' };
    if (s.indexOf('티저·마케팅') === 0) return hasAdv ? { cat: 'adv', label: '자문사 선정', detail: '티저·마케팅' } : { cat: 'adv', label: '티저·마케팅', detail: '' };
    if (s.indexOf('매물화 완료') === 0) return { cat: 'adv', label: '티저·마케팅', detail: '' };
    if (s.indexOf('매각자문사 선정 착수') >= 0) return { cat: 'adv', label: '자문사 선정', detail: '선정 착수' };
    if (s.indexOf('매각 주관 진행') === 0) return { cat: 'adv', label: '자문사 선정', detail: '매각 진행 중' };
    if (s.indexOf('매각 자문 진행') === 0) return { cat: 'adv', label: '자문사 선정', detail: '매각 자문 진행 중' };
    /* 매각 철회·중단 */
    if (s.indexOf('매각 철회') >= 0) { m = s.match(/2027\s*상반기\s*재입찰\s*예상/); return { cat: 'stop', label: '매각 철회', detail: m ? m[0] : '' }; }
    if (s.indexOf('매각 중단') >= 0 || s.indexOf('자문 후 중단') >= 0) { m = s.match(/2027\s*하반기\s*재개\s*예상/); return { cat: 'stop', label: '매각 중단', detail: m ? m[0] : '' }; }
    if (s.indexOf('매각 미종결') >= 0) { m = s.match(/(\d{4})년/); return { cat: 'stop', label: '매각 중단', detail: m ? (m[1] + '년 미종결') : '' }; }
    if (s.indexOf('매각 제외') === 0) return { cat: 'hold', label: '매각 제외 · 보유', detail: '' };
    if (s.indexOf('매각 재추진') >= 0) return { cat: 'sale', label: '매각 재추진 예정', detail: '임대 재구성 후' };
    /* 매각 추진 · 검토 */
    if (s === '매각 추진') return { cat: 'sale', label: '매각 추진', detail: '' };
    if (s === '매각 추진(티저)') return { cat: 'sale', label: '매각 추진', detail: '티저' };
    if (s === '매각 추진(TM)') return { cat: 'sale', label: '매각 추진', detail: 'TM' };
    if (s === '매각 검토 중') return { cat: 'sale', label: '매각 검토', detail: '' };
    if (s.indexOf('매각 검토') === 0) { m = s.match(/2027\s*상반기\s*착수\s*예정/); return { cat: 'sale', label: '매각 검토', detail: m ? m[0] : '' }; }
    if (s.indexOf('리모델링') >= 0) return { cat: 'sale', label: '매각 검토', detail: '임대 안정화 후' };
    if (s.indexOf('잠재 매수자 물색') >= 0) return { cat: 'sale', label: '매각 추진', detail: '잠재 매수자 물색' };
    if (s.indexOf('수의계약 마케팅') >= 0) return { cat: 'sale', label: '매각 추진', detail: '수의계약 마케팅' };
    if (s.indexOf('티저·IM 배포') === 0) return { cat: 'sale', label: '매각 추진', detail: '티저·IM 배포' };
    if (s.indexOf('포트폴리오 중') === 0) return { cat: 'sale', label: '매각 추진', detail: '포트폴리오 2개 자산' };
    if (s.indexOf('보유자산 매각 방침') === 0) return { cat: 'sale', label: '매각 예정', detail: '2027년' };
    if (s.indexOf('밸류애드 후 매각') >= 0) return { cat: 'sale', label: '매각 예정', detail: '밸류애드 후' };
    if (s.indexOf('원매자 접촉') === 0) return { cat: 'sale', label: '매각 검토', detail: '2027년 착수' };
    if (s === '상시 매각') return { cat: 'sale', label: '상시 매각', detail: '' };
    if (s.indexOf('선매입 구조') === 0) return { cat: 'sale', label: '매각 검토', detail: '선매입 구조' };
    if (s.indexOf('펀드 만기 2027.7') >= 0) return { cat: 'sale', label: '매각 예정', detail: '2027 상반기 매각 목표' };
    /* 보유 · 만기 */
    if (s.indexOf('보유 —') === 0) return { cat: 'hold', label: '보유', detail: s.indexOf('매각 후보') >= 0 ? '2027 매각 후보' : '' };
    if (s.indexOf('펀드 만기 도래') === 0) { m = s.match(/\((\d{4}\.\d+[HQ])\)/); return { cat: 'hold', label: '펀드 만기 도래', detail: m ? m[1] : '' }; }
    if (s.indexOf('펀드 만기 대응') === 0) return { cat: 'hold', label: '펀드 만기 대응', detail: '' };
    if (s === '출현 예상') return { cat: 'hold', label: '출현 예상', detail: '' };
    /* 기타 */
    if (s === '인수 추진') return { cat: 'etc', label: '인수 추진', detail: '' };
    if (s.indexOf('개발 전환') === 0) return { cat: 'etc', label: '개발 전환', detail: 'PF 만기' };
    if (s.indexOf('개발·매각 검토') === 0) return { cat: 'sale', label: '개발·매각 검토', detail: 'RFP 추진 중' };
    if (s.indexOf('개발중') === 0) return { cat: 'etc', label: '개발 진행', detail: '미착공' };
    if (s === '선임차 제안') return { cat: 'etc', label: '선임차 제안', detail: '' };
    /* 원문에 없는 새 문구는 만들지 않습니다 — stage 로만 짧게, 그것도 없으면 첫 절만 */
    if (stg === 'tf') return hasAdv ? { cat: 'adv', label: '자문사 선정', detail: '티저·마케팅' } : { cat: 'adv', label: '티저·마케팅', detail: '' };
    if (stg === 'rfp') return { cat: 'bid', label: 'RFP·입찰', detail: '' };
    if (stg === 'ex') { var ut1 = uyupTargetOf(p); return { cat: 'deal', label: '우협 선정', detail: ut1 ? (ut1 + ' 우협') : '' }; }
    var head = s.split(/[—(]/)[0].trim().slice(0, 16);
    return { cat: 'etc', label: head || '—', detail: '' };
  }
  function asDistStatHTML(p) {
    var x = asDistStatus(p);
    var ut = uyupTargetOf(p);
    var det = x.detail || '';
    /* 우협 대상자명은 확인된 것만 명확히 — 아직 detail 에 없으면 덧붙입니다(2026-12-25 지시). */
    if (ut && det.indexOf(ut) < 0) det = det ? (ut + ' 우협 · ' + det) : (ut + ' 우협');
    var advs = distAdvisorListOf(p);
    return '<span class="asds asds-' + x.cat + '">' + esc(x.label) + '</span>' +
      (det ? '<span class="asds-d">' + esc(det) + '</span>' : '') +
      (advs.length ? '<span class="asds-d asds-advline">자문 ' + esc(advs.join(' · ')) + '</span>' : '');
  }
  function asDistRowHTML(p) {
    var pn = eoGet('prop:' + p.id + ':pn', '');
    var zn = zoneValOf(p, p.sec);
    var ow = String(p.owner || '').trim();
    if (/^(미확인|미기재|-)$/.test(ow)) ow = '';
    return '<tr data-asdist="' + esc(p.id) + '">' +
      '<td class="asd-sec">' + secTag(p.sec) + '</td>' +
      '<td class="nm"><b>' + esc(p.name) + '</b></td>' +
      '<td class="asd-loc">' + (zn ? '<b>' + esc(zn) + '</b>' : '') +
        (p.where ? '<span class="asd-where">' + esc(p.where) + '</span>' : '') +
        /* 위치 확인 — 배포용 표에서도 한 번에 외부 지도로 교차 확인. 인쇄(PDF)에는 나오지 않습니다. */
        '<button type="button" class="asd-locchk no-print" data-locchk="' + esc(p.id) + '" aria-expanded="false" title="주소·좌표를 외부 지도에서 교차 확인">📍 위치 확인</button></td>' +
      '<td class="num">' + asDistAreaHTML(p) + '</td>' +
      '<td class="asd-own">' + (ow ? esc(ow) : '<span class="mut">—</span>') + '</td>' +
      '<td class="asd-mat">' + esc(fmtMat(p.mat)) + (p.matType ? '<span class="asd-b">' + esc(p.matType) + '</span>' : '') + '</td>' +
      '<td class="num asd-amt">' + asDistAmtHTML(p) + '</td>' +
      '<td class="asd-st">' + asDistStatHTML(p) + '</td>' +
      '<td class="asd-pn">' + (pn ? esc(pn).replace(/\n/g, '<br>') : '<span class="mut">—</span>') + '</td></tr>';
  }
  function asDistBlockHTML(st, list) {
    var asof = META.propsAsOf || META.asof || '2026-12-24';
    return '<div class="asd-dist-sec" id="asdist">' +
      '<div class="asd-dist-hd">' +
        '<div class="asd-brand" aria-hidden="true">NAI <b>KOREA</b></div>' +
        '<h3>2027년 만기·매각 예상 물건 <span class="asd-tag">배포용</span></h3>' +
        '<div class="asd-meta">기준 ' + esc(asof) + ' · ' + esc(asFilterSummary(st)) + ' · 총 ' + lang(list.length) + '건 · NAI Korea Capital Markets</div>' +
      '</div>' +
      '<div class="tablewrap asd-wrap"><table class="asdtable asdist">' +
        '<colgroup><col style="width:6.5%"><col style="width:17%"><col style="width:16.5%"><col style="width:8%"><col style="width:10.5%"><col style="width:8.5%"><col style="width:9.5%"><col style="width:10.5%"><col style="width:13%"></colgroup>' +
        '<thead><tr>' +
        '<th class="asd-sec">구분</th><th>물건명</th><th>권역 / 소재지</th><th class="num">규모(면적)</th><th>운용사 / 소유</th><th class="asd-mat">만기(원문)</th><th class="num">금액</th><th class="asd-st">진행 상황</th><th>배포용 비고</th></tr></thead><tbody>' +
        list.map(asDistRowHTML).join('') +
        (list.length ? '' : '<tr><td colspan="9" class="empty">조건에 맞는 물건이 없습니다.</td></tr>') +
      '</tbody></table></div>' +
      '<p class="kv-note asd-dist-foot no-print">배포용 — IRR·역산 매각가·수임 추진, 자본구조(에쿼티·대출·LTV·금리)와 내부 메모는 싣지 않습니다. 진행 상황은 공개된 매각·자문·리파이낸싱 단계와 타 자문사·우협 대상자만 요약한 배지입니다(당사 자문 표기는 제외). 금액은 매입가·거론가·보도 금액이며 현재 가치가 아닙니다. 문서 전체에 NAI KOREA 워터마크가 표시됩니다.</p>' +
      '</div>';
  }
  /* 배포용 화면 — 내부 항목을 싣지 않은 표만. 필터·정렬은 내부용과 같은 ST.f.props 를 씁니다. */
  function assetsDistView(st, pop, list, bySec) {
    document.body.classList.add('asdist-on');
    var redraw = function () { assetsView(st.sec === 'ALL' ? '' : st.sec); };
    var h = '<div class="phead no-print"><div><h1>물건</h1>' +
      '<p class="lead">2027년 만기·매각 예상 물건입니다. 용도·권역·만기·면적으로 좁혀 배포용 표로 보고, 「PDF로 저장」으로 NAI KOREA 워터마크가 들어간 A4 가로 PDF를 만듭니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(META.propsAsOf || META.asof || '2026-12-24') + '<br>배포용 리스트 · 배포 가능 항목만</div></div>';
    h += '<div class="no-print">' + subTabs([['#/assets', '전체', pop.length]].concat(SECS.map(function (x) { return ['#/assets/' + x, x, bySec[x] || 0]; })).concat([
      ['#/assets/gn18', 'Project GD', GNB.length],
      ['#/assets/gov', '종전부동산', GM.length]
    ]), st.sec === 'ALL' ? '전체' : st.sec) + '</div>';
    h += '<div class="no-print">' + asModeBarHTML() + '</div>';
    h += '<div class="no-print">' + (st.sec !== '데이터센터' ? yearBarHTML(pop, st) : '') + fbarHTML(pop, st, false) + '</div>';
    h += '<div class="fcount no-print"><b>' + nf.format(list.length) + '</b><span class="note">건 표시 ' +
      (st.sec !== 'ALL' || st.zone !== 'ALL' || st.qtr !== 'ALL' || st.area !== 'ALL' || st.owner !== 'ALL' || st.txt || (st.year && st.year !== 'ALL') ? '· 필터 적용' : '· 필터 없음') + '</span></div>';
    h += '<div class="lsttools no-print">' + propSortSel(st, null) + '<span class="note">배포용 표 — 행을 눌러도 상세가 열리지 않습니다. 「배포용 비고」는 내부용에서 고칩니다.</span></div>';
    h += asDistBlockHTML(st, list);
    h += '<p class="hint no-print">' + esc(MAT_LEGEND) + '</p>';
    view.innerHTML = h;
    bindFbar(st, redraw);
    bindAsMode(redraw);
    var ps = $('#propSort');
    if (ps) ps.addEventListener('change', function () {
      Object.keys(ST.f).forEach(function (k) { ST.f[k].key = ps.value; ST.f[k].dir = 1; });
      redraw();
    });
  }

  function assetsView(sub) {
    var st = fState('props');
    /* 2026-12-24 지시 — 상단 용도 탭(#/assets = 전체)을 상단 탭 한 곳에서만 이동하게 통일하며, 「전체」를 누르면 용도 필터를 ALL 로 되돌립니다.
       (전에는 다른 용도 탭을 본 뒤 #/assets 로 오면 st.sec 이 그 용도로 남아 「전체」가 전체를 보여 주지 않았습니다.) */
    st.sec = sub || 'ALL';
    /* 2026-12-24 — Project GD · 종전부동산 목록에서 「역산 매각가 검토」로 넘어오면 '전체' 탭으로 되돌립니다. */
    if (!sub && window.JKCM_GDGOV && window.JKCM_GDGOV.takeJumpAll && window.JKCM_GDGOV.takeJumpAll()) st.sec = 'ALL';
    fixZone(st);   /* 용도를 바꾸면 그 용도에 없는 권역 선택은 전체로 되돌립니다 */
    var pop = PROPS;
    var list = pop.filter(function (p) { return propMatch(p, st); });
    list = sortBy(list, st.key, st.dir, st.key === 'area' || st.key === 'value' || st.key === 'qi');
    var pins = pop.filter(function (p) { return pinned('asset', p.id); });
    var bySec = {};
    pop.forEach(function (p) { bySec[p.sec] = (bySec[p.sec] || 0) + 1; });

    /* 2026-12-24 지시 — 물건 탭 배포용/내부용. 배포용은 탭핑(내부 항목) 필터를 적용하지 않고 필터·정렬만으로 표를 그립니다. */
    if (asMode() === 'dist') {
      var sd = {}; for (var kd in st) sd[kd] = st[kd];
      sd.tap = 'ALL';
      var dlist = pop.filter(function (p) { return propMatch(p, sd); });
      dlist = sortBy(dlist, st.key, st.dir, st.key === 'area' || st.key === 'value' || st.key === 'qi');
      assetsDistView(st, pop, dlist, bySec);
      return;
    }
    document.body.classList.remove('asdist-on');

    var h = '<div class="phead"><div><h1>물건</h1>' +
      '<p class="lead">2027년 만기·매각 예상 물건입니다. 용도·권역·만기 분기·면적·운용사로 좁히고, 수임 추진할 건을 그 자리에서 지정합니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(META.propsAsOf || META.asof || '2026-12-13') + '<br>만기 리스트 · 자문사 딜 · 자산 DB</div></div>';

    /* 2026-12-24 지시 — Project GD · 종전부동산을 물건 탭 하위 탭으로 통합(같은 목록·상세 구조로 따로 검토) */
    h += subTabs([['#/assets', '전체', pop.length]].concat(SECS.map(function (x) { return ['#/assets/' + x, x, bySec[x] || 0]; })).concat([
      ['#/assets/gn18', 'Project GD', GNB.length],
      ['#/assets/gov', '종전부동산', GM.length]
    ]), st.sec === 'ALL' ? '전체' : st.sec);
    /* 2026-12-24 지시 — 물건 탭(2027 만기·매각 예상 물건) 내부용 / 배포용 토글 — subTabs 바로 아래 */
    h += asModeBarHTML();
    h += '<div class="sumline"><div><b>' + nf.format(pop.length) + '</b>전체</div>' +
      SECS.map(function (s) { return '<div><b>' + nf.format(bySec[s] || 0) + '</b>' + esc(s) + '</div>'; }).join('') +
      (st.sec === '데이터센터' ? '<div><b>' + nf.format(DC.length) + '</b>DC 전수</div>' : '') +
      '<div class="ex"><b>' + nf.format(pins.length) + '</b>수임 추진</div></div>';

    if (st.sec !== '데이터센터') h += yearBarHTML(pop, st);
    h += tapBarHTML(pop, st);
    h += fbarHTML(pop, st, false);
    h += '<div class="fcount"><b>' + nf.format(list.length) + '</b><span class="note">건 표시 ' +
      (st.sec !== 'ALL' || st.zone !== 'ALL' || st.qtr !== 'ALL' || st.area !== 'ALL' || st.owner !== 'ALL' || st.txt ? '· 필터 적용' : '· 필터 없음') +
      ' · 면적 미기재 ' + nf.format(list.filter(function (p) { return p.area == null; }).length) + '건</span></div>';

    h += pinBoxHTML(pins, '수임 추진 물건');
    /* 2026-12-24 지시 — 역산 매각가 · 매도인 IRR 우선순위는 상단 용도 탭(subTabs: 전체·오피스·물류·호텔·데이터센터·골프)을
       그대로 따릅니다. 전에는 st.sec === 'ALL' 일 때만 떠서 용도 탭을 누르면 표가 사라졌고, 대신 표 안의 섹터 탭이 상단 용도 탭과 중복이었습니다.
       이제 필터(list — 용도·권역·만기 분기·면적·운용사·검색·만기 연도)를 그대로 넘겨 표와 아래 물건 목록이 함께 좁혀집니다. */
    if (window.JKCM_EXIT) {
      try {
        if (window.JKCM_EXIT.sector) window.JKCM_EXIT.sector((st.sec && st.sec !== 'ALL') ? st.sec : '전체');
        h += window.JKCM_EXIT.rankBlockHTML(list, { embed: true, sec: st.sec || 'ALL' });
      } catch (e) { /* noop */ }
    }
    h += '<div class="lsttools">' + propSortSel(st, null) + '<span class="note">행을 누르면 그 자리에서 상세가 펼쳐집니다.</span></div>';
    h += propListHTML(list);
    h += '<p class="hint">' + esc(MAT_LEGEND) + '</p>';

    if (st.sec === '물류') h += zoningHTML();
    if (st.sec === '데이터센터') h += dcFullHTML();
    h += '<p class="footnote">모집단은 2027 만기·매각 예상 ' + nf.format((D.expected || []).length) + '건, 자문사 딜 ' + nf.format(META.advisorDeals || 0) + '건 중 만기 목록에 없는 물건, 자산 DB ' + nf.format((D.assets || []).length) + '건을 합쳐 이름·자산 ID 로 중복을 뺀 ' + nf.format(pop.length) + '건입니다. ' +
      '면적은 연면적·대지·매각면적 원문 표기에서 평 단위 하나를 뽑았고, 원문이 실·홀 단위뿐인 건은 미기재입니다. 금액은 매입가·거론가·감정가이며 현재 가치가 아닙니다. ' +
      '만기 분기는 2027 1~4분기만 나누고, 연도만 있는 표기·상하반기·경과·미정은 ‘미정·기타’로 묶었습니다(표의 만기 칸에 원문 표기).</p>';
    view.innerHTML = h;
    bindFbar(st, function () { assetsView(st.sec === 'ALL' ? '' : st.sec); });
    bindAsMode(function () { assetsView(st.sec === 'ALL' ? '' : st.sec); });
    if (st.sec === '데이터센터') bindDc(function () { assetsView('데이터센터'); });
    var ps = $('#propSort');
    if (ps) ps.addEventListener('change', function () {
      Object.keys(ST.f).forEach(function (k) { ST.f[k].key = ps.value; ST.f[k].dir = (ps.value === 'name' || ps.value === 'owner') ? 1 : 1; });
      assetsView(st.sec === 'ALL' ? '' : st.sec);
    });
  }

  /* ── 용도별 탭 (물류·호텔·데이터센터) ── */
  function sectorPage(sec, tab, lead, asof) {
    var st = fState(tab, sec);
    st.sec = sec;
    fixZone(st);
    var pop = PROPS.filter(function (p) { return p.sec === sec; });
    var list = pop.filter(function (p) { return propMatch(p, st); });
    list = sortBy(list, st.key, st.dir, st.key === 'area' || st.key === 'value' || st.key === 'qi');
    var pins = pop.filter(function (p) { return pinned('asset', p.id); });

    var h = '<div class="phead"><div><h1>' + esc(sec) + '</h1><p class="lead">' + esc(lead) + '</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(asof) + '<br>' + esc(sec) + '</div></div>';
    h += '<div class="sumline"><div><b>' + nf.format(pop.length) + '</b>만기·매각 대상</div>' +
      '<div><b>' + nf.format(pop.filter(function (p) { return p.area != null; }).length) + '</b>면적 확인</div>' +
      '<div><b>' + nf.format(Object.keys(pop.reduce(function (o, p) { o[p.owner] = 1; return o; }, {})).length) + '</b>운용사</div>' +
      '<div class="ex"><b>' + nf.format(pins.length) + '</b>수임 추진</div></div>';
    if (sec !== '데이터센터') h += yearBarHTML(pop, st);
    h += tapBarHTML(pop, st);
    h += fbarHTML(pop, st, true);
    h += '<div class="fcount"><b>' + nf.format(list.length) + '</b><span class="note">건 표시' +
      (st.zone !== 'ALL' || st.qtr !== 'ALL' || st.area !== 'ALL' || st.owner !== 'ALL' || st.txt ? ' · 필터 적용' : ' · 필터 없음') + '</span></div>';
    h += pinBoxHTML(pins, '수임 추진 물건');
    h += '<div class="lsttools">' + propSortSel(st, null) + '<span class="note">행을 누르면 그 자리에서 상세가 펼쳐집니다.</span></div>';
    h += propListHTML(list);
    h += '<p class="hint">' + esc(MAT_LEGEND) + '</p>';
    return { html: h, st: st, pop: pop };
  }

  function logisticsView() {
    var r = sectorPage('물류', 'log', '만기·매각 대상 물류센터입니다. 권역·만기 분기·면적·운용사로 좁히고 수임 추진할 건을 지정합니다. 아래에 용도지역 전수 확인 목록을 함께 둡니다.', META.asof || '2026-12-13');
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
    var ps2 = $('#propSort');
    if (ps2) ps2.addEventListener('change', function () { Object.keys(ST.f).forEach(function (k) { ST.f[k].key = ps2.value; }); logisticsView(); });
    searchBind('#lq', stL, 'q', logisticsView);
  }

  function hotelView() {
    var r = sectorPage('호텔', 'hotel', '만기·매각 대상 호텔입니다. 자문사가 붙은 건은 진행 단계를 함께 표시합니다.', META.asof || '2026-12-13');
    view.innerHTML = r.html + '<p class="footnote">객실·성급만 확인된 건은 면적이 미기재입니다. 금액은 매입가·거론가이며 현재 가치가 아닙니다.</p>';
    bindFbar(r.st, hotelView);
    var ps3 = $('#propSort');
    if (ps3) ps3.addEventListener('change', function () { Object.keys(ST.f).forEach(function (k) { ST.f[k].key = ps3.value; }); hotelView(); });
  }



  /* 2026-12-24 준오 님 지시 — '담당자 전체' 탭 없앰(통화 "이 탭은 필요 없는 탭"). 옛 링크(#/customers/contacts)는 고객 탭 첫 화면으로 돌립니다. */
  function custHead(cur) {
    return subTabs([['#/customers/amc', 'AMC·투자사', amcCount()],
      ['#/customers/si', 'SI 고객', SI.length]], cur);
  }
  function customersView(tab) {
    if (tab === 'si') { document.title = 'SI 고객 · JK 캐피탈마켓'; siView(custHead('SI 고객')); }
    else if (tab === 'contacts') { location.replace('#/customers'); return; }
    else { document.title = 'AMC·투자사 · JK 캐피탈마켓'; ownersView(custHead('AMC·투자사')); }
  }

  /* ══ 연락처 상태 줄 — 파일을 고르는 자리가 아니라, 서버 연결 상태만 한 줄로 알립니다 ══ */
  function rollBarHTML() {
    return '<div class="rollbar' + (ctInternal() ? ' on' : '') + '">' +
      '<div class="rb-l"><b>담당자 연락처</b> ' + esc(ctStatusText()) + '</div>' +
      '<div class="rb-r"><button class="btn sm" type="button" id="mailLaunchBtn" title="캐마 투자자 메일 발송기 — 레이아웃 4종·테마·그룹 개별 발송·발송 로그">✉ 메일 발송기 · 그룹</button></div>' + '</div>';
  }

  /* ══ 담당자 전체(2026-12-24 탭 제거 — 함수는 보존, 화면에서는 쓰지 않음) — 운용사 담당자를 한 줄로 모아 팀(투자·운영)으로 가름 ══ */
  var CTQ = { q: '' };
  function allContacts() {
    var out = [];
    Object.keys(XCT).forEach(function (own) {
      if (!ownCard(own)) return;
      (XCT[own] || []).forEach(function (c) { if (ctShow(c)) out.push({ o: own, c: c }); });
    });
    return out;
  }
  function contactsView(head) {
    var all = allContacts();
    var live = all.filter(function (x) { return !isPrevCt(x.c, x.o); });
    var tn = { '투자': 0, '운영': 0, '기타': 0 };
    live.forEach(function (x) { var t = x.c.team || teamOf(x.c); tn[t] = (tn[t] || 0) + 1; });
    var q = CTQ.q || '';
    var rows = live.filter(function (x) {
      var t = x.c.team || teamOf(x.c);
      if (CTF.team !== 'ALL' && t !== CTF.team) return false;
      return pass(q, [x.c.n, x.o, x.c.dept, x.c.t, t]);
    });
    var h = '<div class="phead"><div><h1>담당자 전체</h1>' +
      '<p class="lead">회사 담당자를 한 줄로 모았습니다. 팀(투자·운영)으로 걸러 보고, 담당자를 누르면 메일 쓰기가 열립니다. 주소는 화면에 쓰지 않고, 메일 쓰기 창에서만 채웁니다.</p></div>' +
      '<span class="sp"></span><div class="asof">' + (ctInternal() ? '사내 세션<br>메일 쓰기 연결' : '외부 화면<br>연락처 비공개') + '</div></div>';
    if (head) h = head + h;
    h += rollBarHTML();
    h += '<div class="sumline"><div><b>' + lang(live.length) + '</b>담당자</div><div><b>' + lang(tn['투자']) + '</b>투자</div>' +
      '<div><b>' + lang(tn['운영']) + '</b>운영</div><div><b>' + lang(tn['기타']) + '</b>미분류</div></div>';
    h += '<div class="tools"><input type="search" id="cq" placeholder="이름·회사·부서 검색" value="' + esc(q) + '"><div class="chips">' +
      [['ALL', '전체', live.length], ['투자', '투자', tn['투자']], ['운영', '운영', tn['운영']], ['기타', '미분류', tn['기타']]].map(function (x) {
        return '<button type="button" class="chip' + (CTF.team === x[0] ? ' on' : '') + '" data-ctf="' + x[0] + '">' + x[1] + '<span class="n">' + lang(x[2]) + '</span></button>';
      }).join('') + '</div><span class="sp"></span><span class="cnt">' + lang(rows.length) + '명</span></div>';
    h += '<div class="cts">' + (rows.slice(0, 400).map(function (x) { return ctRowHTML(x.c, x.o, true); }).join('') || '<p class="kv-note">조건에 맞는 담당자가 없습니다.</p>') + '</div>';
    h += '<p class="footnote">팀 구분(투자·운영)은 부서·직책 문자열만으로 나누고, 판단이 안 되면 <b>미분류</b>로 둡니다. 주소는 화면에 쓰지 않고, 담당자를 누르면 메일 쓰기 창에서만 채웁니다.</p>';
    view.innerHTML = h;
    searchBind('#cq', CTQ, 'q', function () { var y = window.scrollY; contactsView(head); window.scrollTo(0, y); });
  }
  /* 담당자 구분 — 부서명으로 투자 PART / AM PART 를 나누고, 부서가 비어 있으면 미기재로 둠니다(추정하지 않음). */
  function partOf(c) {
    var d = String(c.dept || '');
    if (/자산관리|AM\s*(팀|파트|부문|본부)|KAM|운용관리|리츠사업|자산운용실|운용\d*팀|운용부문/.test(d)) return 'AM PART';
    if (/투자|개발|CM|리얼에셋|대체투자|전략자산/.test(d)) return '투자 PART';
    if (c.typ === 'REITs') return 'AM PART';
    return '부서 미기재';
  }
  /* 목록에는 주소를 쓰지 않습니다. 담당자를 누르면 메일 쓰기 창에만 채워집니다. */
  var CTF = { team: 'ALL' };
  /* 관리자 전용 담당자(via:'rm')는 관리자 모드에서만 씁니다. 팀원 화면에는 기존 담당자만 보입니다. */
  function ctShow(c) { return !(c && c.via === 'rm') || isAdminMode(); }
  function isPrevCt(c, owner) { return !!(c.moved && c.cur && normOwn(c.cur) !== normOwn(owner)); }
  function ctRowHTML(c, ownerName, showOwner) {
    var team = c.team || teamOf(c);
    var has = !!(c.mail || c.hasMail);
    var meta = [c.t, c.dept].filter(Boolean).join(' · ') || '직급·부서 미기재';
    var basis = c.via === 'rm' ? (isAdminMode() ? '리멤버 명함첩 ' + (c.asof || '') : '') : [c.src, c.asof].filter(Boolean).join(' ');
    var ce = !ctInternal() ? '<span class="sub">연락처 비공개</span>'
      : (has ? '<span class="badge b-run">메일 연결</span><span class="sub">눌러서 메일 쓰기</span>'
             : '<span class="badge b-priv">메일 미확보</span><span class="sub">눌러서 메일 앱 열기</span>');
    return '<div class="ctrow" data-ctrow="' + esc(ownerName) + '|' + esc(c.n) + '" role="button" tabindex="0">' +
      '<div class="cn">' + (showOwner ? '<span class="own">' + esc(ownerName) + '</span>' : '') +
        '<b>' + esc(c.n) + '</b><span class="sub">' + esc(meta) + '</span>' +
        (c.memo ? '<span class="sub2"> · ' + esc(c.memo) + '</span>' : '') +
        '<span class="ctb"><span class="' + teamClass(team) + '">' + esc(team) + '</span></span></div>' +
      '<div class="ce">' + ce + '</div>' +
      '<div class="cs">' + esc(basis) + '</div></div>';
  }
  function ctTablePart(list, ownerName) {
    list = (list || []).filter(ctShow);
    if (!list.length) {
      return '<p class="kv-note">담당자 미확보 — 확인되는 대로 채웁니다.</p>';
    }
    var live = list.filter(function (c) { return !isPrevCt(c, ownerName); });
    var tn = { '투자': 0, '운영': 0, '기타': 0 };
    live.forEach(function (c) { var t = c.team || teamOf(c); tn[t] = (tn[t] || 0) + 1; });
    var cur = CTF.team;
    var shown = cur === 'ALL' ? live : live.filter(function (c) { return (c.team || teamOf(c)) === cur; });
    var rows = shown;
    var withMail = live.filter(function (c) { return c.mail || c.hasMail; }).length;
    return '<div class="ctsum"><b>' + lang(list.length) + '</b>명 · 투자 <b>' + lang(tn['투자']) + '</b> · 운영 <b>' + lang(tn['운영']) + '</b> · 미분류 <b>' + lang(tn['기타']) + '</b> ' +
        '<span class="' + (ctInternal() ? 'badge b-run' : 'badge b-priv') + '">' + (ctInternal() ? '사내 세션 · 메일 쓰기 연결' : '외부 화면 · 연락처 비공개') + '</span></div>' +
      '<div class="ctfchips">' + [['ALL', '전체', live.length], ['투자', '투자', tn['투자']], ['운영', '운영', tn['운영']], ['기타', '미분류', tn['기타']]].map(function (x) {
        return '<button type="button" class="chip' + (cur === x[0] ? ' on' : '') + '" data-ctf="' + x[0] + '">' + x[1] + '<span class="n">' + lang(x[2]) + '</span></button>';
      }).join('') + '</div>' +
      '<p class="kv-note">' + (ctInternal()
        ? '이메일이 있는 사람 <b>' + lang(withMail) + '</b>명. 주소는 목록에 쓰지 않고, 담당자를 누르면 메일 쓰기 창에만 채웁니다(발송은 확인 후).'
        : '외부 화면에서는 연락처를 내리지 않습니다. 사내 계정으로 들어오면 담당자를 눌러 메일을 쓸 수 있습니다.') + '</p>' +
      '<div class="cts">' + rows.map(function (c) { return ctRowHTML(c, ownerName); }).join('') + '</div>';
  }
  function lang(n) { return nf.format(n || 0); }
  function contactFormHTML(scope, key) {
    if (isTeam()) return '';
    return '<h3>컨택포인트 등록</h3><div class="logform cform">' +
      '<input id="cf-n" type="text" placeholder="이름"><input id="cf-t" type="text" placeholder="직급·부서">' +
      '<button class="btn" type="button" data-cf="' + esc(scope) + '" data-cfk="' + esc(key) + '">등록</button></div>' +
      '<div id="cfList">' + contactListHTML(scope, key) + '</div>' +
      '<p class="kv-note">이름·직급만 적습니다. 주소는 화면에 남기지 않고, 메일은 서버에서 확인해 쓰기 창에만 채웁니다.</p>';
  }
  function contactListHTML(scope, key) {
    var arr = ST.contacts[scope + ':' + key + ':list'] || [];
    if (!arr.length) return '';
    return '<div class="loglist">' + arr.map(function (c) {
      return '<div class="logrow"><span class="lm"><b>' + esc(c.n) + '</b> ' + esc(c.t || '') + '</span></div>';
    }).join('') + '</div>';
  }
  /* ── 고객①: AMC·투자사 (운용사·투자사 → 컨택트 → 탭핑 물건) ── */
  function normOwn(s) {
    return String(s || '').split(/[(\（]/)[0].replace(/㈜/g, '').replace(/\s*개발$/, '').trim();
  }
  var OWNCT = (function () {
    var m = {};
    OW.forEach(function (o) { m[normOwn(o.n)] = o; });
    /* 기존 명부에 없던 운용사 담당자 — 이름·직급·부서만 보강 */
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
    function add(k, p) {
      var o = m[k] || (m[k] = { n: k, cnt: 0, items: [], q: {}, pin: 0 });
      if (!p) return o;
      o.cnt++; o.items.push(p); o.q[p.q] = (o.q[p.q] || 0) + 1;
      if (pinned('asset', p.id)) o.pin++;
      return o;
    }
    PROPS.forEach(function (p) { ownKeys(p.owner).forEach(function (k) { add(k, p); }); });
    Object.keys(XO).forEach(function (k) { if (ownCard(k)) add(k, null); });
    return Object.keys(m).map(function (k) {
      var o = m[k], cts = (XCT[k] || []).filter(ctShow);
      o.cts = cts; o.ctn = cts.length;
      o.prevn = cts.filter(function (c) { return isPrevCt(c, k); }).length;
      o.mailn = cts.filter(function (c) { return (c.mail || c.hasMail) && !isPrevCt(c, k); }).length;
      o.teamn = { '투자': 0, '운영': 0, '기타': 0 };
      cts.forEach(function (c) { if (isPrevCt(c, k)) return; var t = c.team || teamOf(c); o.teamn[t] = (o.teamn[t] || 0) + 1; });
      o.kind = (XO[k] || {}).kind || 'other';
      o.grp = (XO[k] || {}).grp || '';
      o.type = o.grp || ownerTypeLabel(o.kind);
      o.next = nearestNext('owner', k);
      o.actn = readAct('owner', k).length;
      var last = readAct('owner', k).slice().sort(function (a, b) { return String(b.d || '').localeCompare(String(a.d || '')); })[0];
      o.last = last ? last.d : '';
      o.soon = o.items.filter(function (p) { return /경과|2026|2027\.1Q|2027\.2Q/.test(String(p.mat || '')); }).length;
      return o;
    }).sort(function (a, b) {
      if (SO.key === 'soon') return (b.soon - a.soon) || (b.cnt - a.cnt) || col.compare(a.n, b.n);
      if (SO.key === 'cnt') return (b.cnt - a.cnt) || (b.soon - a.soon) || col.compare(a.n, b.n);
      if (SO.key === 'name') return col.compare(a.n, b.n);
      return (b.soon - a.soon) || (b.pin - a.pin) || (b.cnt - a.cnt) || col.compare(a.n, b.n);
    });
  }
  function amcCount() { return amcRows().length; }
  function ownLabel(n) { return n === '미확인' ? '운용사 미확인' : n; }

  var SO = { q: '', only: 'ALL', grp: 'ALL', limit: 250 };
  /* 아티클에서 연 운용사 카드 — 목록 상한·필터에 가리지 않도록 맨 앞으로 끌어올립니다. */
  var OWN_FOCUS = '';
  /* 2026-12-24 준오 님 지시 — 그룹 분리(AMC/해외 투자사 · 증권/PB·WM · SI/LP) · 기타 그룹 없앰 · LP는 맨 아래 */
  var OWN_GRPS = ['AMC', '해외 투자사', '증권', 'PB·WM', '개발·시공', 'SI', '자문사·매매', '자문사·LM·TR', 'LP'];
  function ownGrp(o) {
    var g = String(o.grp || '');
    if (g === '자문사·매입매각') return '자문사·매매';
    if (g === 'AMC·해외') return 'AMC';
    if (g === '증권·PB·WM') return '증권';
    if (g === 'LP·SI·법인') return 'SI';
    return g;
  }
  function ownFilter(o, only) {
    if (only === 'HASCT') return o.ctn > 0;
    if (only === 'NOCT') return o.ctn === 0;
    if (only === 'MAIL') return o.mailn > 0;
    if (only === 'PIN') return o.pin > 0;
    return true;
  }
  function ownerListHTML(list, limit) {
    if (!list.length) return '<div class="nodata">조건에 맞는 회사가 없습니다.</div>';
    var show = list.slice(0, limit || 250);
    return '<div class="lst">' + show.map(function (o) {
      return ownerItemHTML(o, 'owner');
    }).join('') + '</div>' +
      (list.length > show.length
        ? '<p class="kv-note">' + lang(list.length) + '곳 중 ' + lang(show.length) + '곳만 보입니다 — 검색하거나 유형을 좁혀 주세요.</p>' : '');
  }
  /* 회사 한 곳 — 검색하기 좋은 **짧은 한 줄 카드**. 누르면 그 자리에서 담당자·기록·물건이 펼쳐집니다. */
  function ownerItemHTML(o, wrapPrefix) {
    var open = isOpen('owner', o.n), nx = nearestNext('owner', o.n);
    var mail = o.mailn ? '<span class="k">메일</span>' + lang(o.mailn) + '명' : '<span class="mut">메일 미확보</span>';
    return '<div class="liwrap' + (open ? ' open' : '') + '" id="w-owner-' + esc(o.n) + '">' +
      '<div class="li owner compact' + (o.pin ? ' pinon' : '') + '" data-kind="owner" data-id="' + esc(o.n) + '">' +
        '<div class="c-nm"><b>' + esc(o.n) + '</b><span class="sub">' + esc(ownGrp(o)) + (o.pin ? ' · 수임 추진 ' + lang(o.pin) + '건' : '') + '</span></div>' +
        '<div class="c-ct"><span class="k">담당</span>' + lang(o.ctn) + '명 ' + mail + '</div>' +
        '<div class="c-num"><span class="k">보유·만기</span>' + lang(o.cnt) + '건' +
          (nx ? '<span class="k">다음</span>' + esc(nx.nd || '') : '') + '</div>' +
        '<div class="c-pin"><span class="chev">' + (open ? '닫기' : '상세') + '</span></div>' +
      '</div>' + (open ? '<div class="detail">' + ownerDetailHTML(o) + '</div>' : '') + '</div>';
  }
  function ownerDetailHTML(o) {
    var x = XO[o.n] || {};
    var h = '';
    h += '<div class="dsum"><div><b>' + lang(o.cnt) + '</b>보유·만기 물건</div><div><b>' + lang(o.pin) + '</b>수임 추진</div>' +
      '<div><b>' + lang(o.ctn) + '</b>컨택</div><div><b>' + lang(o.mailn) + '</b>이메일 확보</div>' +
      '<div><b>' + lang(o.actn) + '</b>기록</div></div>';
    if (x.memo) h += '<p class="kv-note"><b>운용사 메모</b> — ' + esc(x.memo) + '</p>';
    if (!o.cnt && x.note) h += '<p class="kv-note">' + esc(x.note) + '</p>';

    /* ① 컨택 포인트 + 바로 메일 */
    h += '<div class="dsec"><h3>① 컨택 포인트 ' + lang(o.ctn) + '명</h3>' + ctTablePart(o.cts, o.n) +
      '<p class="kv-note">기준 ' + esc((XM.asOf || '2026-12-15')) + '. 주소·전화는 화면에 쓰지 않습니다. 담당자를 누르면 메일 쓰기 창이 열리고, 주소는 사내 세션에서 서버로만 확인해 채웁니다(자동 발송 없음).</p></div>';

    /* ② 마케팅·회의 기록 — 날짜가 붙은 기록 */
    h += '<div class="dsec"><h3>② 활동 기록 ' + lang(o.actn) + '건 <span class="sub2">접촉 단계 ' + esc(contactStage('owner', o.n)) + '</span></h3>' +
      actListHTML('owner', o.n) + actFormHTML('owner', o.n) + contactFormHTML('owner', o.n) + '</div>';

    /* ③ 보유·만기 물건 — 자문사는 물건별로만 */
    h += '<div class="dsec"><h3>③ 보유·만기 물건 ' + lang(o.cnt) + '건</h3>';
    if (!o.items.length) {
      h += '<p class="kv-note">이 화면의 물건 목록에서 확인된 보유 자산이 없습니다.</p>';
    } else {
      h += '<div class="lst sub">' + o.items.map(function (p) {
        var c = capOf(p);
        return '<div class="li stripe" data-kind="asset" data-id="' + esc(p.id) + '">' + secTag(p.sec) +
          '<div class="c-nm"><b>' + esc(p.name) + '</b><span class="sub">' + esc(p.where || p.region || '-') + ' · 만기 ' + esc(fmtMat(p.mat)) + '</span></div>' +
          '<div class="c-num"><span class="k">면적</span>' + (p.area ? num(p.area) + '평' : '미기재') + '<span class="k">금액</span>' + (p.value ? num(p.value) + '억' : '미확보') + '</div>' +
          '<div class="c-st"><span class="k">자문사</span>' + (advNames(p) ? esc(advNames(p)) : (p.advNote ? '<span class="mut">자문사 미확인</span>' : '<span class="mut">자문사 미선정</span>')) +
            (p.stage ? ' <span class="badge b-hold">' + esc(STAGE_LABEL[p.stage] || p.stage) + '</span>' : '') + '</div>' +
          '<div class="c-own"><span class="k">자본구조</span>' + (c ? '<span class="badge ' + capClass(c.grade) + '">' + esc(capGrade(c.grade)) + '</span>' : '<span class="mut">미확보</span>') + '</div>' +
          '<div class="c-pin">' + pinBtn(p.id) + '</div></div>';
      }).join('') + '</div>';
      h += '<p class="kv-note">자문사는 <b>물건별</b> 값입니다(운용사 대표값 아님). 물건을 누르면 그 물건 상세가 열립니다.</p>';
      /* 2026-12-23 — 매입가 기준 수익성 · 밸류애드 가능성 순위 (잣대 v1 · 모든 운용사 공통, cm-score.js) */
      if (window.JKCM_SCORE) { try { h += window.JKCM_SCORE.ownerBlockHTML(o.n); } catch (e) { /* noop */ } }
    }
    h += '</div>';

    h += '<div class="dsec"><h3>④ 제안할 수 있는 것</h3><p class="kv-note">매각 자문(만기 도래 자산) · 임차 자문(공실·재계약) · 매입 후보 소개</p></div>';
    return h;
  }
  function ownersView(head) {
    var st = SO;
    var rows = amcRows();
    var gcnt = {};
    rows.forEach(function (o) { var g = ownGrp(o); gcnt[g] = (gcnt[g] || 0) + 1; });
    var list = rows.filter(function (o) {
      if (st.grp !== 'ALL' && ownGrp(o) !== st.grp) return false;
      return pass(st.q, [o.n, o.type, o.grp]);
    });
    if (OWN_FOCUS) {
      var fi = -1;
      for (var ii = 0; ii < list.length; ii++) if (list[ii].n === OWN_FOCUS) { fi = ii; break; }
      if (fi > 0) { var foe = list.splice(fi, 1)[0]; list.unshift(foe); }
      else if (fi < 0) {
        var fo = rows.filter(function (r) { return r.n === OWN_FOCUS; })[0];
        if (fo) list.unshift(fo);
      }
      if (fi === 0 || fi > 0 || fi < 0) OWN_FOCUS = '';
    }
    var withMail = rows.filter(function (o) { return o.mailn; }).length;

    var h = '<div class="phead"><div><h1>AMC·투자사</h1>' +
      '<p class="lead">회사가 곧 고객입니다. 회사 이름을 검색해 짧은 카드에서 고르면, 그 자리에서 담당자·기록·보유 물건이 펼쳐집니다. 담당자를 누르면 메일 쓰기가 열립니다(주소는 화면에 표시하지 않음).</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(XM.asOf || META.asof || '2026-12-15') + '</div></div>';
    if (head) h = head + h;
    h += rollBarHTML();
    h += '<div class="sumline"><div><b>' + lang(rows.length) + '</b>회사</div>' +
      '<div><b>' + lang(rows.reduce(function (a, o) { return a + o.ctn; }, 0)) + '</b>담당자</div>' +
      '<div><b>' + lang(withMail) + '</b>메일 있는 회사</div>' +
      '<div><b>' + lang(rows.reduce(function (a, o) { return a + o.cnt; }, 0)) + '</b>보유·만기 물건</div>' +
      '<div class="ex"><b>' + lang(rows.reduce(function (a, o) { return a + o.pin; }, 0)) + '</b>수임 추진</div></div>';

    h += '<div class="tools"><input type="search" id="oq" placeholder="회사명·유형 검색 (예: 코람코, 증권, 자문)" value="' + esc(st.q) + '">' +
      '<div class="chips">' +
      [['ALL', '전체', rows.length]].concat(OWN_GRPS.filter(function (g) { return gcnt[g]; }).map(function (g) {
        return [g, g, gcnt[g]];
      })).map(function (c) {
        return '<button type="button" class="chip' + (st.grp === c[0] ? ' on' : '') + '" data-owng="' + esc(c[0]) + '">' + esc(c[1]) + '<span class="n">' + lang(c[2]) + '</span></button>';
      }).join('') + '</div><span class="sp"></span><span class="cnt">' + lang(list.length) + '곳</span></div>';

    h += ownerListHTML(list, st.limit);
    h += '<p class="footnote">명부는 회사·이름·직급·부서입니다(519개사·1,957명). 이메일·전화 원문은 <b>저장소에 넣지 않았고</b>(hasMail 유무만), 사내 세션에서 서버로만 받아 담당자를 누를 때 메일 쓰기 창에만 씁니다. ' +
      '물건의 소유주 값이 회사가 아닌 경우(골프장·호텔 자산명, SPC, 미확인)는 회사로 세지 않고 <b>소유주 미기재</b>로 표시합니다.</p>';
    view.innerHTML = h;
    searchBind('#oq', st, 'q', function () { ownersView(head); });
    document.querySelectorAll('[data-owng]').forEach(function (b) {
      b.addEventListener('click', function () { st.grp = b.getAttribute('data-owng'); ownersView(head); });
    });
  }
  var SS = { axis: 'asset', g: 'ALL', q: '', list: 'ALL', listed: 'ALL', key: 'ast', dir: -1, limit: 200 };
  var SFL = { cat: 'ALL', only: 'ALL', q: '', key: 'ast', dir: -1, limit: 200 };
  function revLabel(c) { return c.rev != null ? nf.format(c.rev) + '억(' + c.revy + ')' : '미확보'; }
  /* ── 기업(si) — 영업 대상분류(cat)와 부동산 자산 성격(re)을 분리해 보여 줍니다.
     `re` 는 기업 레코드에 적힌 근거(보유·임차 기술·비고)에서 다시 뽑은 값입니다(scripts/build_cm_data.py). */
  function siRe(c) {
    /* 자산 성격은 기업 레코드에 한 벌로 붙어 있습니다(reN·basisN·noteN).
       cm-data.js 의 si 인덱스(1,088건 두 벌)는 2026-12-15에 없앴습니다 — 값은 그대로입니다.
       출처 문장은 모든 레코드가 같아 파일에 반복해 쓰지 않고 기준일로 조립합니다. */
    if (c.reN && c.reN.length) {
      return { re: c.reN, basis: c.basisN || '', src: c.srcN || ('통합 물건 DB si 레코드(보유·임차 기술·비고) 기준 ' + (XM.asOf || '2026-12-15')) };
    }
    return { re: c.re || [], basis: '', src: '' };
  }
  function reTags(c) {
    var r = siRe(c);
    if (!r.re.length) return '<span class="badge b-priv">미기재</span><span class="sub2">물류 외 자산 미확인</span>';
    return r.re.map(function (t) { return '<span class="tag rt">' + esc(t) + '</span>'; }).join(' ');
  }
  function catBadge(c) {
    return '<span class="badge ' + (c.cat === '물류 화주/임차' ? 'b-team' : 'b-hold') + '">' + esc(c.cat || '분류 미기재') + '</span>';
  }
  function siIsAlias(id) { return !!XSIA[id]; }
  /* SI 명부 후보 — 연락처 파일의 회사명 일치만으로 추립니다(자동 확정 금지, 고르면 그 사람으로 채움). */
  function siCand(c) {
    /* SI 명부 후보 — 회사명이 같은 담당자 중에서 이름·직급만 추립니다(자동 확정 금지). */
    if (!ctInternal()) return [];
    var k = normOwn(c.name), out = [];
    Object.keys(XCT).forEach(function (own) {
      if (normOwn(own) !== k) return;
      (XCT[own] || []).forEach(function (r) {
        if (!ctShow(r)) return;
        out.push({ n: r.n, t: r.t, d: r.dept, mail: '', p: '', team: r.team || teamOf({ dept: r.dept, t: r.t }),
          src: r.src || '', asof: r.asof || '' });
      });
    });
    return out;
  }
  function siCandHTML(c) {
    var cand = siCand(c);
    if (!cand.length) return '';
    return '<div class="candbox"><h4>명부 후보 ' + lang(cand.length) + '명 <span class="sub2">회사명 일치 — 고르면 그 사람으로 채움</span></h4>' +
      cand.slice(0, 10).map(function (x) {
        return '<div class="candrow"><span class="cn"><b>' + esc(x.n) + '</b> <span class="sub">' + esc([x.t, x.d].filter(Boolean).join(' · ')) + '</span></span>' +
          '<span class="' + teamClass(x.team) + '">' + esc(x.team) + '</span>' +
          '<span class="cs">' + esc(x.asof) + '</span>' +
          '<button class="btn sm" type="button" data-ctpick="' + esc(c.id) + '|' + esc(x.n) + '">이 사람으로</button></div>';
      }).join('') + '</div>';
  }
  function caseList(c) {
    var s = String(c.case || '').trim();
    if (!s) return [];
    return s.split(/\s*;\s*/).filter(Boolean);
  }
  function coDetailHTML(c) {
    var r = siRe(c), axes = { asset: '부동산 보유 많은 기업', growth: '성장 산업', succ: '승계 기업', hotel: '호텔 Op.co', dc: '데이터센터 Op.co', logi: '물류기업' };
    var h = '<div class="dsum">' +
      '<div><b>' + (c.ast != null ? nf.format(c.ast) : '미확보') + '</b>자산(' + esc(c.revy || '-') + ', 억원)</div>' +
      '<div><b>' + (c.rev != null ? nf.format(c.rev) : '미확보') + '</b>매출(' + esc(c.revy || '-') + ')</div>' +
      '<div><b>' + esc(c.own || '미기재') + '</b>자가·임차</div>' +
      '<div><b>' + lang(caseList(c).length) + '</b>확인된 보유 부동산</div>' +
      '<div><b>' + lang((c.ct ? 1 : 0) + ((c.cts || []).length)) + '</b>컨택</div></div>';

    h += '<div class="dcols"><div class="dcol">';
    h += '<div class="dsec"><h3>① 회사 개요</h3><dl class="kv">' +
      '<dt>업종</dt><dd>' + esc(c.ind || '미기재') + '</dd>' +
      '<dt>영업 대상분류</dt><dd>' + catBadge(c) + ' <span class="sub2">물류 화주 TFT 관점 분류 — 부동산 성격과 별개</span></dd>' +
      '<dt>부동산 자산 성격</dt><dd>' + reTags(c) + (r.basis ? '<span class="sub2">근거: ' + esc(r.basis) + '</span>' : '') + '</dd>' +
      '<dt>성장산업·축</dt><dd>' + ((c.axes || []).map(function (a) { return '<span class="tag rt">' + esc(axes[a] || a) + '</span>'; }).join(' ') || '미기재') + '</dd>' +
      '<dt>상장</dt><dd>' + esc(c.listed || '확인 전') + '</dd>' +
      '<dt>자가·임차</dt><dd>' + esc(c.own || '미기재') + '</dd></dl>' +
      '<p class="kv-note">자산 성격은 이 화면에 있는 자료(통합 물건 DB si 레코드의 보유·임차 기술·비고)에서 확인된 것만 복수로 표시했습니다. ' +
      '없는 성격은 <b>미기재</b>이며 ‘없다’는 뜻이 아닙니다.</p></div>';
    h += '<div class="dsec"><h3>② 보유 부동산 ' + lang(caseList(c).length) + '건 <span class="sub2">확인된 것만</span></h3>';
    if (!caseList(c).length) h += '<p class="kv-note">보유 부동산 목록 미기재 — 자산 리스트(필지·건물 단위) 확인 전입니다.</p>';
    else h += '<ul class="blist">' + caseList(c).map(function (t) {
      return '<li>' + esc(t) + '</li>';
    }).join('') + '</ul>' +
      '<p class="kv-note">출처 통합 물건 DB si 레코드(보유·임차 기술) · 기준 ' + esc((XM.asOf || '2026-12-15')) + '. 자산명·권역·면적은 건별 자산 DB와 대조되면 물건 상세에서 확인합니다.</p>';
    h += '</div>';
    if (c.succ) {
      var sc = c.succ;
      h += '<div class="dsec"><h3>승계 기업 <span class="sub2">2·3세 경영권 승계</span></h3><dl class="kv">' +
        '<dt>승계 주체</dt><dd>' + esc(sc.who || '확인 필요') + '</dd>' +
        '<dt>시점·사건</dt><dd>' + esc(sc.when || '확인 필요') + '</dd>' +
        '<dt>지분</dt><dd>' + esc(sc.stake || '확인 필요') + '</dd>' +
        '<dt>국면</dt><dd>' + esc(sc.stage || '확인 필요') + '</dd>' +
        '<dt>부동산·딜 관점</dt><dd>' + esc(sc.issue || '확인 필요') + '</dd></dl>' +
        '<p class="kv-note">출처: ' + esc(sc.src || '확인 필요') + ' · 확인되지 않은 값은 <b>확인 필요</b>로 표시했습니다.</p></div>';
    }
    h += '</div><div class="dcol">';

    h += '<div class="dsec"><h3>③ 매수·매각·임차 움직임</h3>';
    if (c.note) h += '<p class="kv-val">' + esc(c.note) + '</p>';
    else h += '<p class="kv-note">움직임 기록 미기재.</p>';
    h += '<p class="kv-note">출처 통합 물건 DB si 레코드 · 기준 ' + esc((XM.asOf || '2026-12-15')) + '. 진행/완료 구분은 원문에 적힌 경우만 표시합니다.</p></div>';

    h += '<div class="dsec"><h3>④ 재무 <span class="sub2">' + esc((c.fin && c.fin.asof) || '미확인') + '</span></h3>' + finTable(c.fin, c.finNote) + '<h4 class="sub2" style="margin:12px 0 4px;font-weight:700">부동산 관련 계정 — DART 공시</h4>' + dartTable(c) + '</div>';
    h += '<div class="dsec"><h3>⑤ 컨택 포인트</h3>';
    var cts = [];
    var pick = (ST.sict || {})[c.id];
    if (pick) cts.push({ n: pick.n, t: pick.t, dept: pick.d || '', typ: '', mail: pick.mail || '', phone: pick.p || '',
      src: pick.src || '', asof: pick.asof || '', team: pick.team || teamOf({ t: pick.t }) });
    if (c.ct) cts.push({ n: c.ct.n, t: c.ct.t, dept: '', typ: '', mail: c.ct.mail || '', phone: c.ct.phone || '',
      src: c.ct.src, asof: c.ct.asof, team: c.ct.team || teamOf({ t: c.ct.t }) });
    (c.cts || []).forEach(function (x) { cts.push({ n: x.n, t: x.t, dept: x.dept, typ: '', mail: x.mail || '', phone: x.phone || '',
      src: '', asof: '2026-11-26', team: x.team || teamOf(x) }); });
    if (isAdminMode()) {
      /* 관리자 모드 — 기업명에 연결된 담당자 중 관리자 전용(via:'rm')만 보탬 */
      var xk = XCT[c.name] ? c.name : '';
      if (!xk) { var xnn = normOwn(c.name); Object.keys(XCT).forEach(function (kk) { if (!xk && normOwn(kk) === xnn) xk = kk; }); }
      (xk ? (XCT[xk] || []) : []).forEach(function (x) {
        if (x.via !== 'rm') return;
        if (cts.some(function (y) { return normN(y.n) === normN(x.n); })) return;
        cts.push({ n: x.n, t: x.t, dept: x.dept, typ: '', mail: '', phone: '', src: '', asof: x.asof, team: x.team || teamOf(x), via: 'rm' });
      });
    }
    h += ctTablePart(cts, c.name);
    h += siCandHTML(c);
    h += '<p class="kv-note">컨택이 비어 있으면 <b>명부 후보</b>에서 고를 수 있습니다(자동 확정 아님). 출처·기준일을 보고 고르십시오.</p></div>';
    h += '<div class="dsec"><h3>⑥ 마케팅·회의 기록 ' + lang(readAct('co', c.id).length + readAct('si', c.id).length) + '건</h3>' +
      actListHTML('co', c.id) + actListHTML('si', c.id) + actFormHTML('co', c.id) + '</div>';
    h += '</div></div>';
    return h;
  }
  function siRowHTML(rows) {
    return rows.map(function (c) {
      var open = isOpen('co', c.id) || isOpen('si', c.id);
      var id = isOpen('si', c.id) ? c.id : c.id;
      return '<div class="liwrap' + (open ? ' open' : '') + '" id="w-co-' + esc(c.id) + '">' +
        '<div class="li co" data-kind="co" data-id="' + esc(c.id) + '">' +
        '<div class="c-nm"><b>' + esc(c.name) + '</b><span class="sub">' + esc(c.ind || '미기재') + (c.listed ? ' · ' + esc(c.listed) : '') + '</span></div>' +
        '<div class="c-sec">' + catBadge(c) + '</div>' +
        '<div class="c-re">' + reTags(c) + '</div>' +
        '<div class="c-num"><span class="k">매출</span>' + esc(revLabel(c)) + '<span class="k">자산</span>' + (c.ast != null ? nf.format(c.ast) : '미확보') + '</div>' +
        '<div class="c-ct">' + (c.ct ? esc(shortName(c.ct.n, 12)) + (c.cts && c.cts.length ? ' <span class="badge b-run">+' + c.cts.length + '</span>' : '') : (siCand(c).length ? '<span class="badge b-hold">명부 후보 ' + siCand(c).length + '</span>' : '<span class="badge b-priv">컨택 미확보</span>')) + '</div>' +
        '<div class="c-pin"><span class="chev">' + (open ? '닫기' : '상세') + '</span></div></div>' +
        (open ? '<div class="detail">' + coDetailHTML(c) + '</div>' : '') + '</div>';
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
    var all = SI.filter(function (c) { return !siIsAlias(c.id) && pass(q, [c.name, c.ind, c.case, c.note, c.ct ? c.ct.n : '', c.role]); });
    var axis = { asset: '부동산 보유 많은 기업', growth: '성장 산업', succ: '승계 기업', hotel: '호텔 Op.co', dc: '데이터센터 Op.co', logi: '물류기업' };
    var AC = CNT.asset || 0, GC = CNT.growth || 0, SC = CNT.succ || 0, HC = CNT.hotel || 0, DCC = CNT.dc || 0, LG = CNT.logi || 0;

    var h = '<div class="phead"><div><h1>SI 고객</h1>' +
      '<p class="lead">사옥·물류·데이터센터를 직접 매입·이전하는 기업입니다. 부동산 보유 많은 기업 / 성장 산업 / 승계 기업 / 호텔 Op.co / 데이터센터 Op.co / 물류기업 여섯 축으로 봅니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(META.asof || '2026-12-13') + '<br>통합 DB 기업 고객 · 씨오파트너</div></div>';

    if (head) h = head + h;
    h += '<div class="sumline"><div><b>' + nf.format(CNT.si || SI.length) + '</b>SI 고객 전체</div>' +
      '<div><b>' + nf.format(AC) + '</b>부동산 보유 많은 기업</div>' +
      '<div><b>' + nf.format(GC) + '</b>성장 산업</div>' +
      '<div><b>' + nf.format(SC) + '</b>승계 기업</div>' +
      '<div><b>' + nf.format(HC) + '</b>호텔 Op.co</div>' +
      '<div><b>' + nf.format(DCC) + '</b>데이터센터 Op.co</div>' +
      '<div><b>' + nf.format(LG) + '</b>물류기업</div>' +
      '<div><b>' + nf.format(CNT.contact || 0) + '</b>컨택 확인</div></div>';

    h += '<div class="tools"><input type="search" id="q" placeholder="기업명·업종·컨택 검색" value="' + esc(q) + '">' +
      '<span class="sp"></span><span class="cnt">' + esc(axis[st.axis]) + ' ' + nf.format(all.filter(function (c) { return c.axes.indexOf(st.axis) >= 0; }).length) + '개사</span></div>';

    var rows = all.filter(function (c) {
      if (c.axes.indexOf(st.axis) < 0) return false;
      if (st.axis === 'growth' && st.g !== 'ALL' && c.growth !== st.g) return false;
      if (st.list === 'CT' && !c.ct) return false;
      return true;
    });
    rows = st.axis === 'hotel' ? sortBy(rows, 'name', 1, false) : sortBy(rows, 'ast', -1, true);

    h += '<div class="tools"><div class="chips">' +
      [{ v: 'asset', label: '부동산 보유 많은 기업', n: AC }, { v: 'growth', label: '성장 산업', n: GC }, { v: 'succ', label: '승계 기업', n: SC }, { v: 'hotel', label: '호텔 Op.co', n: HC }, { v: 'dc', label: '데이터센터 Op.co', n: DCC }, { v: 'logi', label: '물류기업', n: LG }].map(function (c) {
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

    h += '<div class="lst">' + siRowHTML(rows) + '</div>';
    h += '<p class="footnote">' + (st.axis === 'hotel' ? '표는 기업명 순입니다. 출처: 외감법인 호텔업체 리스트(2026년 갱신·준오 님 제공). ' : '표는 자산 규모(최근 결산연도 총자산) 순입니다. ') + '값이 없는 칸은 ‘미확보’입니다. 행을 누르면 기업 상세가 열립니다.</p>';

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
      '<div class="lst">' + siRowHTML(flist.slice(0, fl.limit)) + '</div></div>';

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
    var fs = $('#fSort'); if (fs) fs.addEventListener('change', function () { st.key = fs.value; siView(head); });
  }

  /* ── 기업 상세 ── */
  function finTable(f, note) {
    if (!f) return '<p class="kv-note">' + (note ? esc(note) : '재무 미확보 — 씨오파트너에서 아직 확인하지 않은 기업입니다.') + '</p>';
    var Y = f.years || [];
    var R = ['매출액', '영업이익', '당기순이익', '자산', '부채', '자본'];
    var K = ['rev', 'op', 'np', 'ast', 'dbt', 'eq'];
    var h = '<div class="tablewrap"><table class="fin"><thead><tr><th>구분(억원)</th>' + Y.map(function (y) { return '<th class="num">' + y + '</th>'; }).join('') + '</tr></thead><tbody>';
    R.forEach(function (r, i) {
      h += '<tr><td>' + r + '</td>' + (f[K[i]] || []).map(function (v) {
        return '<td class="num">' + (v == null ? '미확보' : nf.format(v)) + '</td>';
      }).join('') + '</tr>';
    });
    return h + '</tbody></table></div><p class="kv-note">출처 ' + esc(f.src) + ' · 기준 ' + esc(f.asof) + ' · 단위 억원(원문 천원 환산)' + (note ? ' · ' + esc(note) : '') + '</p>';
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
    document.title = c.name + ' · JK 캐피탈마켓';
    view.innerHTML = '<div class="phead"><div><h1>' + esc(c.name) + '</h1><p class="lead">' + esc(c.ind || '업종 미기재') +
      ' · ' + esc(c.listed || '상장 확인 전') + '</p></div><span class="sp"></span><div class="asof">기준 ' + esc(XM.asOf || '2026-12-15') +
      '<br>통합 물건 DB · 씨오파트너</div></div><div class="detail open">' + coDetailHTML(c) + '</div>' +
      '<p class="footnote"><a class="lnk" href="#/customers/si">← 기업 목록으로</a></p>';
  }
  function ctTable(list) {
    if (!list || !list.length) return '<p class="kv-note">미확보</p>';
    return '<div class="tablewrap"><table class="fin"><thead><tr><th>이름</th><th>직급·직책</th><th>부서</th><th>구분</th></tr></thead><tbody>' +
      list.map(function (x) {
        return '<tr><td>' + esc(x.n) + '</td><td>' + esc(x.t || '-') + '</td><td>' + esc(x.dept || '-') + '</td><td>' + esc(x.typ || '-') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  /* ── 2027 사업계획 ── */
  /* ── 2027 사업계획 — 인게이지먼트 · 예산 · 캐피탈마켓 수익 인식 ─────────────
     기준 데이터는 덱에서 온 plan 12건(1Q~4Q·상시). 상태는 클릭해 고르고, 삭제는 이력을 남깁니다.
     표기는 ‘이름 (상태)’ 한 줄 — 세부는 그 아래 하위로 펼칩니다. */
  var PLAN_ST = ['진행 중', '보류', '완료'];
  /* 사업계획 항목 — 덱 12건을 기준으로 하되, 확정 전 물건명은 제목에서 빼고 메모로 내립니다.
     예상매물 사전검토는 섹터별로 각각 별개 항목(오피스 / 물류 / 호텔)으로 세웁니다. */
  var PLAN_MEMO = {
    p3: '오피스 섹터 물건은 아래 「물건분석 사전검토 후보」에 자동으로 올라갑니다(2026-12-24). 호텔 전환·데이터센터 전환만 물건 상세에서 지정합니다.',
    p5: '대상·규모만 표기합니다. 물건·협업처는 후보·검토 중(미확정).',
    p6: '대상 호텔 자산·협업처 모두 후보·검토 중(미확정).'
  };

  /* ── 2027 사업계획에 붙는 정적 자료 (2026-12-22 반영) ─────────────────────
     · 미팅 기록: 구글 캘린더 2026-11-12~2027-01-12 일정 중 운용사·기업·자문사 만남만 추렸고,
       요약은 memory/episodes·topics 에 남은 기록만 적었습니다. 기록이 없으면 '기록 미확인'.
       개인 일정(정비·가족·교회·세입자 통화 등)은 뺐습니다.
     · 자문사 협업: 이미 만난 자문사(담당)와 만날 예정(일정). LP 는 아직 만난 곳이 없습니다.
     · 담당자 목록·수익 인식 금액·실행 기록은 이 브라우저(localStorage)에 저장합니다. */
  /* NBL(물류 TFT 앱) 진행 상황 — p4 물류 화주 TFT 출범 항목에 연결 */
  var NBL_INFO = {
    url: 'https://rnjswnsdh-lab.github.io/nbl/',
    asOf: '2026-12-20',
    rows: [
      ['운영', '물류 TFT 전용 앱 배포(2026-12-11) · 접속 게이트(이메일 인증/접속코드) · 최근 갱신 2026-12-20'],
      ['화주 고객', '210곳(중복 제거 후 관리 대상) / 명함 69 별도 · 화주 사용센터 355'],
      ['TR·매입 수요', '19건 (임차 16 · 매입 3)'],
      ['물류 물건(LM)', '287건 (LM 4) + 임대 리스팅 685'],
      ['개발·인허가', '109건 (착공 전 86 · 공사중 23) · 물류 가능 부지(MPL) 107건'],
      ['미연결', '멤버 간 데이터 공유·메일함 자동 수신은 서버(Mbl.gs) 배포 후 — 지금은 이 브라우저 저장']
    ]
  };

  function planItems() {
    var out = [], seen = {};
    function push(o) { if (seen[o.id]) return; seen[o.id] = 1; out.push(o); }
    /* ⓐ AM 네트워크 접촉 개시 — 운용사별 접촉 상태 관리 */
    push({ id: 'p1', q: '1Q', task: 'AM 네트워크 접촉 개시 (손일성 상무 합류)', owner: '권준오 상무 · 손일성 상무',
      status: '진행 중', next: '운용사별 접촉 상태 정리 → 1차 미팅 주선', block: '손 상무 합류 일정(1월) 미확정', main: true,
      due: '2027-02 말', pred: '', src: '덱 8쪽 1Q · 통합 DB 운용사', memo: 'AMC 미팅·접촉 결과는 그 운용사 활동 기록에 날짜로 쌓입니다. 이 항목은 활동 기록(누구를 어디서 만났는지·어떤 협의를 했는지)만 적고 수익 인식 금액은 넣지 않습니다.' });
    /* ① 소개서·전략 Material — 2027년 1~2월 완성(1월 우선) */
    push({ id: 'p2', q: '1Q', task: '회사소개서·섹터별 전략 Material 작성', owner: '권준오 상무',
      status: '진행 중', next: '섹터별 전략 장 조립 → 검수 후 확정', block: '', main: true,
      due: '2027-02 말', pred: '', src: '덱 8쪽 1Q · 메일 2026-12-09', memo: '1월 완성 우선, 넘기면 2월까지. 핵심 액션 플랜이라 수익 인식 금액은 넣지 않고 활동 기록만 남깁니다.' });
    /* ②~④ 섹터별 예상매물 사전검토 — ①이 끝난 뒤, 미착수 · 물건분석 [사전검토 후보]와 연동 */
    ['오피스', '물류', '호텔'].forEach(function (sec, i) {
      push({ id: 'p3-' + i, q: '1Q', task: sec + ' 예상매물 사전검토', owner: '권준오 상무',
        status: '미착수', next: '', block: '', main: true, due: '2027-01 말', pred: '① 이후',
        src: '덱 8쪽 1Q · 덱 11쪽', seed: sec === '오피스', precheck: sec,
        partner: sec === '호텔' ? '딜로이트 강동남 상무' : '',
        memo: sec === '호텔' ? '보조 항목의 「호텔 예상매물 사전검토」를 이 항목으로 통합했습니다(2026-12-22). 호텔 전환이 가능한 물건만 물건 상세의 「호텔 전환」으로 지정합니다.' : (sec === '오피스' ? PLAN_MEMO.p3 : '물류 섹터 물건은 아래 「물건분석 사전검토 후보」에 자동으로 올라갑니다(2026-12-24).') });
    });
    /* ⑤ 물류 화주 TFT — ②~④ 뒤 · NBL 진행 상황 연결 */
    push({ id: 'p4', q: '1Q', task: '물류 화주 TFT 출범 · 파일럿 딜 3~5건', owner: '권준오 상무(TFT 총괄)',
      status: '진행 중', next: '', block: '', main: true, due: '2027-02 말', pred: '②~④ 이후', nbl: true,
      partner: '최병록 이사 · 박태현(캘빈) 이사 · 서호섭 이사 (TFT)',
      src: '덱 10·11쪽 · NBL 배포 2026-12-11 · NBL 2026-12-20 갱신', memo: 'NBL(NAI 비스킷 로지스틱스) 진행 상황을 아래에 연결해 표시합니다.' });
    /* 보조 항목 — 덱의 나머지 (호텔 사전검토 p6 는 핵심 항목 p3-2 로 통합해 뺐습니다) */
    PLAN.forEach(function (p) {
      if (p.id === 'p1' || p.id === 'p2' || p.id === 'p3' || p.id === 'p4' || p.id === 'p6') return;
      var task = p.task;
      if (p.id === 'p5') task = '물류 2만평급 예상매물 사전검토';
      task = task.replace(/\s*\(신한L타워·오투타워\)\s*/, '').replace(/\s*—\s*페블스톤 인천 원창동·켄달스퀘어 2~3건\s*/, ' ').replace(/\s*\(KPMG 협업\)\s*/, '').replace(/\s*—\s*딜로이트 강동남 상무 협업체계\s*/, '');
      var o = { id: p.id, q: p.q, task: task, owner: p.owner, status: p.status, next: p.next,
        block: p.block, src: p.src, last: p.last, memo: PLAN_MEMO[p.id] || '', due: p.q === '1Q' ? '2027-03 말' : (p.q === '상시' ? '상시' : '2027-12 말'), pred: '', main: false };
      if (p.id === 'p5') { o.partner = 'KPMG'; }
      if (p.id === 'p7') { o.precheck = 'DC'; o.partner = 'KPMG 윤승구 상무'; o.memo = '물건 상세의 [사전검토 후보]에서 「데이터센터 전환」으로 지정한 물건이 여기로 올라옵니다.'; }
      if (p.id === 'p8') { o.advisors = true; o.rev = true; o.memo = '자문사 협업 기록(기 만남·예정)과 LP 예상매물 선점 계획을 이 자리에 씁니다. LP 는 아직 만난 곳이 없어 계획으로만 입력합니다.'; }
      if (p.id === 'p9') { o.rev = true; o.closing = true; }
      if (p.id === 'p11') { o.exec = true; o.memo = '예산이 아니라 실행 기록 칸입니다 — 앞 항목들과 연결해 일정을 잡고 무엇을 어떻게 실행했는지 적습니다. 같은 직급·연배 고객·자문사 정기 만남은 주니어 팀원 실행 영역으로 AI 활용도 제고와 연계합니다.'; }
      if (p.id === 'p12') { o.memo = '같은 직급·연배 고객·자문사 정기 만남은 시니어가 아니라 주니어 팀원이 실행하는 영역입니다(AI 활용도 제고와 연계). 담당을 주니어 팀원으로 두고 월 2회 이상 만남을 기록합니다.'; }
      push(o);
    });
    return out;
  }
  /* 담당자 목록 — 등록해 두고 항목마다 골라 넣습니다(localStorage). */
  function planOwners() {
    if (!ST.planOwners) { ST.planOwners = ['권준오 상무', '손일성 상무', '주니어 팀원']; save(); }
    return ST.planOwners;
  }
  function planOwner(id, dflt) { return (ST.planOwner || {})[id] || dflt || ''; }
  /* 사전검토 후보 — 2026-12-24 지시: 오피스·물류는 섹터가 같으면 자동으로 그 섹터 후보에 올라갑니다.
     호텔 전환·데이터센터 전환(ST.precheck[assetId] = '호텔'|'DC')만 물건 상세에서 지정합니다.
     옛 브라우저에 남은 ST.precheck = '오피스'|'물류' 지정도 그대로 인정합니다. */
  var PRECHECK_AUTO = { '오피스': 1, '물류': 1 };
  var PRECHECK_CHIPS = [['호텔', '호텔 전환'], ['DC', '데이터센터 전환']];
  function precheckName(v) { return v === 'DC' ? '데이터센터 전환' : v === '호텔' ? '호텔 전환' : v; }
  function precheckAutoOf(p) { return (p && PRECHECK_AUTO[p.sec]) ? p.sec : ''; }
  function precheckStored(id) {
    var v = String((ST.precheck || {})[id] || '');
    if (!v) return '';
    var p = PROPS.filter(function (x) { return x.id === id; })[0];
    if (p && precheckAutoOf(p) === v) return '';   /* 섹터 자동과 같은 값은 따로 지정한 것으로 보지 않음 */
    return v;
  }
  function precheckList(sec) {
    var out = [], seen = {};
    if (PRECHECK_AUTO[sec]) {
      PROPS.forEach(function (p) { if (p.sec === sec) { out.push(p); seen[p.id] = 1; } });
    }
    Object.keys(ST.precheck || {}).forEach(function (id) {
      if (seen[id] || String(ST.precheck[id]) !== sec) return;
      var p = PROPS.filter(function (x) { return x.id === id; })[0];
      if (p) { out.push(p); seen[id] = 1; }
    });
    return out;
  }
  function planRevNum(id) {
    var v = String(planAmt(id, 'rev') || '').replace(/,/g, '').trim();
    if (!v) return 0;
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }
  function planNotes(id) {
    ST.planNotes = ST.planNotes || {};
    if (!ST.planNotes[id]) {
      var it = planItems().filter(function (x) { return x.id === id; })[0] || {};
      if (it.id && /^p3-/.test(id)) {
        ST.planNotes[id] = [{ d: '2026-12-15', t: '2026-12-15 현재 미착수 — 섹터 사전검토 착수 전', at: nowStr() }];
        save();
      } else { ST.planNotes[id] = []; }
    }
    return ST.planNotes[id];
  }
  function pitem(id) { return planItems().filter(function (x) { return x.id === id; })[0] || null; }

  function planPV(p, f) { return eoGet('plan:' + p.id + ':' + f, p[f] == null ? '' : p[f]); }
  function planSt(id, dflt) { ST.planSt = ST.planSt || {}; return ST.planSt[id] || dflt || '진행 중'; }
  function planDel(id) { ST.planDel = ST.planDel || {}; return !!ST.planDel[id]; }
  function planAmt(id, k) { ST.planAmt = ST.planAmt || {}; return (ST.planAmt[id] || {})[k] || ''; }
  /* 협업 — 누구와 협업하는지. 덱이 이름을 밝힌 항목만 초기값(p.partner)을 두고, 사용자가 저장한 값(ST.planPartner[id])이 있으면 그것을 씁니다.
     빈 문자열로 저장하면 '사용자가 지움'이라 초기값으로 되돌리지 않고 '미기재'로 보입니다. */
  function planPartner(id, dflt) {
    var s = ST.planPartner || {};
    if (Object.prototype.hasOwnProperty.call(s, id)) return String(s[id] == null ? '' : s[id]);
    return dflt || '';
  }
  function partnerBlockHTML(p) {
    var cur = planPartner(p.id, p.partner);
    var pmod = Object.prototype.hasOwnProperty.call(ST.planPartner || {}, p.id);
    return '<div class="dsec pl-partner"><h3>협업 <span class="sub2">누구와 협업하는지 — 비우면 미기재</span> ' + (pmod ? '<span class="badge b-hold">수정됨</span>' : '') + '</h3>' +
      '<div class="actform"><label class="fld wide"><span>협업 파트너</span><input type="text" class="pl-pt" value="' + esc(cur) + '" placeholder="예: KPMG"></label>' +
      '<button class="btn sm" type="button" data-ppartner="' + esc(p.id) + '">협업 저장</button></div>' +
      (p.partner ? '<p class="kv-note">덱이 이름을 밝힌 초기값입니다 — 고치거나 비우면 이 브라우저에 저장됩니다.</p>' : '') + '</div>';
  }
  function planHist(push) {
    ST.planHist = ST.planHist || [];
    if (push) { ST.planHist.push(push); save(); }
    return ST.planHist;
  }
  function planItemHTML(p) {
    var st = planSt(p.id, p.status), open = isOpen('plan', p.id);
    var own = planOwner(p.id, p.owner);
    var numHTML;
    if (p.main) {
      numHTML = '<span class="k">활동</span>' + lang(planNotes(p.id).length) + '건 <span class="k">· 수익 인식 없음</span>';
    } else {
      numHTML = '<span class="k">예산</span>' + (planAmt(p.id, 'budget') ? nf.format(Number(planAmt(p.id, 'budget'))) + '억' : '미확보') +
        '<span class="k">수익 인식</span>' + (planAmt(p.id, 'rev') ? nf.format(Number(planAmt(p.id, 'rev'))) + '억' : '미확보');
    }
    return '<div class="liwrap' + (open ? ' open' : '') + '" id="w-plan-' + esc(p.id) + '">' +
      '<div class="li plan" data-kind="plan" data-id="' + esc(p.id) + '">' +
      '<div class="c-nm"><b><span data-edmirror="plan:' + esc(p.id) + ':task">' + esc(planPV(p, 'task')) + '</span> <span class="pst">(' + esc(st) + ')</span></b> ' + edRowBadge('plan:' + p.id + ':') +
      '<span class="sub"><b>' + esc(planPV(p, 'q') || p.q || '') + '</b> · 기한 <span data-edmirror="plan:' + esc(p.id) + ':due">' + esc(planPV(p, 'due') || '2027-01 말') + '</span>' + (planPV(p, 'pred') ? ' · 선행 <span data-edmirror="plan:' + esc(p.id) + ':pred">' + esc(planPV(p, 'pred')) + '</span>' : '') + ' · 담당 ' + esc(own || '담당 미기재') +
      (planPartner(p.id, p.partner) ? ' · 협업 ' + esc(planPartner(p.id, p.partner)) : '') + '</span></div>' +
      '<div class="c-num">' + numHTML + '</div>' +
      '<div class="c-next"><span class="k">다음</span><span data-edmirror="plan:' + esc(p.id) + ':next">' + esc(shortName(planPV(p, 'next') || '미기재', 46)) + '</span></div>' +
      '<div class="c-pin"><span class="chev">' + (open ? '닫기' : '상세') + '</span></div></div>' +
      (open ? '<div class="detail">' + planDetailHTML(p) + '</div>' : '') + '</div>';
  }
  function planOwnerSelect(p) {
    var cur = planOwner(p.id, p.owner);
    var list = planOwners().slice();
    if (cur && list.indexOf(cur) < 0) list.unshift(cur);
    var h = '<select class="pl-own-sel" data-pselown="' + esc(p.id) + '">' + list.map(function (o) {
      return '<option value="' + esc(o) + '"' + (o === cur ? ' selected' : '') + '>' + esc(o) + '</option>';
    }).join('') + '</select>';
    return h;
  }
  function precheckBlockHTML(p) {
    var list = precheckList(p.precheck);
    var isAuto = !!PRECHECK_AUTO[p.precheck];
    var h = '<div class="dsec"><h3>물건분석 사전검토 후보 ' + lang(list.length) + '건 <span class="sub2">' + esc(p.precheck) + (isAuto ? ' 섹터 자동 포함' : ' · 물건 상세 [사전검토 후보]') + '</span></h3>';
    if (!list.length) h += '<p class="kv-note">' + (isAuto ? '해당 섹터 물건이 없습니다.' : '아직 지정한 물건이 없습니다. 물건 탭에서 물건 상세를 펼쳐 물건 분석 바로 아래에서 「사전검토 후보」를 누르면 이 목록으로 올라옵니다.') + '</p>';
    else h += '<div class="lst">' + list.map(function (x) {
      var stored = precheckStored(x.id);
      return '<div class="li stripe"><div class="c-nm"><b><a class="lnk" href="#/asset/' + esc(x.id) + '">' + esc(x.name) + '</a></b>' +
        '<span class="sub">' + esc(x.sec) + ' · ' + esc(x.owner || '') + ' · ' + esc(x.mat || '') + (stored ? ' · ' + esc(precheckName(stored)) : '') + '</span></div>' +
        (stored ? '<div class="c-pin"><button class="btn sm" type="button" data-punpre="' + esc(x.id) + '">해제</button></div>' : '') + '</div>';
    }).join('') + '</div>';
    h += '<div class="tools"><a class="btn sm" href="#/assets">물건 탭에서 지정 →</a><span class="cnt">' + (isAuto ? '오피스·물류는 섹터가 같으면 자동으로 올라갑니다 · ' : '') + '지정한 물건은 이 브라우저에 남고, 물건 상세에도 표시됩니다.</span></div></div>';
    return h;
  }
  function nblBlockHTML() {
    var h = '<div class="dsec"><h3>NBL(물류 TFT 앱) 진행 상황 <span class="sub2">기준 ' + esc(NBL_INFO.asOf) + '</span></h3>' +
      '<div class="tablewrap"><table class="fin"><thead><tr><th>구역</th><th>현황</th></tr></thead><tbody>' +
      NBL_INFO.rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td></tr>'; }).join('') +
      '</tbody></table></div>' +
      '<div class="tools"><a class="btn sm" href="' + esc(NBL_INFO.url) + '" target="_blank" rel="noopener">NBL 열기 →</a>' +
      '<span class="cnt">화주 고객·TR·물건(LM)·인허가·부지 현황은 NBL 사이트에서 계속 갱신됩니다.</span></div></div>';
    return h;
  }
  /* 자문사 협업 기록 — 빈 입력 양식만 둡니다(2026-12-22 지시).
     개인 미팅 이력·상대 실명·협의 내용을 미리 채우지 않습니다 — 쓰는 사람이 자기 화면에서 입력합니다. */
  function advisorBlockHTML(p) {
    var log = ST.advLog || [];
    var h = '<div class="dsec"><h3>자문사 협업 기록 ' + lang(log.length) + '건 <span class="sub2">빈 양식에 직접 입력 — 미리 채우지 않음</span></h3>' +
      (log.length ? '<div class="tablewrap"><table class="fin"><thead><tr><th>자문사</th><th>담당</th><th>구분</th><th>일정</th><th>협업 논의 내용</th><th class="pin"></th></tr></thead><tbody>' +
        log.map(function (a2, i) {
          return '<tr><td><b>' + esc(a2.org || '-') + '</b></td><td>' + esc(a2.who || '-') + '</td>' +
            '<td>' + (a2.st === '예정' ? '<span class="badge b-hold">예정</span>' : '<span class="badge b-run">만남</span>') + '</td>' +
            '<td>' + esc(a2.when || '-') + '</td><td>' + esc(a2.note || '-') + '</td>' +
            '<td class="pinc"><button class="btn sm" type="button" data-advdel="' + i + '">지우기</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="kv-note">기록 없음 — 아래 빈 양식에 자문사 협업(만남·예정)을 직접 입력합니다.</p>') +
      '<div class="salegrid">' +
      '<label class="fld"><span>자문사</span><input type="text" id="advOrg" placeholder="자문사명"></label>' +
      '<label class="fld"><span>담당</span><input type="text" id="advWho" placeholder="성명·직급"></label>' +
      '<label class="fld"><span>구분</span><select id="advSt"><option>만남</option><option>예정</option></select></label>' +
      '<label class="fld"><span>일정</span><input type="text" id="advWhen" placeholder="예: 2027-01-15 11:30"></label>' +
      '<label class="fld wide"><span>협업 논의 내용</span><input type="text" id="advNote" placeholder="논의·합의 사항 한 줄"></label>' +
      '</div><button class="btn sm" type="button" id="advAdd">자문사 기록 추가</button></div>';
    h += '<div class="dsec"><h3>LP 예상매물 선점 계획 <span class="sub2">아직 만난 LP 없음 — 계획 항목으로 입력</span></h3>' +
      (lpList().length ? '<div class="acts">' + lpList().map(function (t, i) {
        return '<div class="actrow"><div class="ad">계획</div><div class="ab">' + esc(t) + ' <button class="btn sm" type="button" data-plpdel="' + i + '">지우기</button></div></div>';
      }).join('') + '</div>' : '<p class="kv-note">기록 없음 — LP는 아직 만난 곳이 없습니다. 만나야 할 LP·예상매물 선점 계획을 아래에 입력하십시오.</p>') +
      '<div class="actform" data-scope="plan|lp"><label class="fld wide"><span>LP 선점 계획 한 줄</span><input class="plp-t" placeholder="예: 연기금·공제회 LP 3곳 접촉 — 2027 1Q / 자문사 소개로 LP 미팅 주선"></label>' +
      '<button class="btn" type="button" id="plpAdd">계획 추가</button></div></div>';
    return h;
  }
  function lpList() { return ST.lpPlan || []; }
  function closingBlockHTML(p) {
    var rows = pjRows();
    var doneSt = ['매각 완료', '컨설팅 완료'];
    var closed = rows.filter(function (r) { return doneSt.indexOf(r.status) >= 0; }).length;
    var hold = rows.filter(function (r) { var g = pjPhase(r.status); return g && g.k === '보류·종료'; }).length;
    var active = rows.length - closed - hold;
    var goal = Number(ST.closeGoal || 0);
    var left = Math.max(0, goal - closed);
    var pct = goal ? Math.min(100, Math.round(closed / goal * 100)) : 0;
    var h = '<div class="dsec"><h3>진행 중 클로징 목표 관리 <span class="sub2">아래 프로젝트 스테이터스(On-going Deal)와 자동 연동</span></h3>' +
      '<div class="sumline" style="border:0"><div><b>' + lang(goal) + '</b>클로징 목표(건)</div>' +
      '<div><b>' + lang(active) + '</b>진행 중(클로징 전)</div>' +
      '<div><b>' + lang(closed) + '</b>클로징 완료</div>' +
      '<div class="ex"><b>' + lang(left) + '</b>남은 목표</div>' +
      '<div><b>' + lang(hold) + '</b>보류·종료</div></div>' +
      '<div class="progwrap"><div class="progbar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="progtxt">완료 ' + lang(closed) + '/' + lang(goal) + '건 = ' + pct + '%</div></div>' +
      '<div class="tools"><span class="cnt">클로징 목표 건수</span><input type="text" id="closeGoal" value="' + esc(goal ? String(goal) : '') + '" style="width:80px" placeholder="예: 3">' +
      '<button class="btn sm" type="button" id="closeGoalSave">목표 저장</button>' +
      '<span class="cnt">상태를 바꾸면(매각 완료·컨설팅 완료) 완료 건수에 바로 반영됩니까 — 프로젝트 스테이터스에서 바꿉니다.</span></div>' +
      '<p class="kv-note">상단 ‘진행 중’은 사업계획 항목 상태이고, 이 표는 프로젝트 스테이터스(On-going Deal)의 건수입니다. 클로징되면 그 건이 ‘매각 완료·컨설팅 완료’로 넘어가면서 이 목표 관리가 마무리됩니다.' +
      ' <a class="lnk" href="#pjsec" data-pjump="pjsec">프로젝트 스테이터스 보기 →</a></p></div>';
    return h;
  }
  function ownerBlockHTML() {
    var list = planOwners();
    var h = '<div class="dsec"><h3>담당자 목록 ' + lang(list.length) + '명 <span class="sub2">등록해 두고 항목마다 담당을 골라 넣습니다</span></h3>' +
      '<div class="acts">' + list.map(function (o) {
        return '<div class="actrow"><div class="ad">담당</div><div class="ab">' + esc(o) + ' <button class="btn sm" type="button" data-plowndel="' + esc(o) + '">빼기</button></div></div>';
      }).join('') + '</div>' +
      '<div class="tools"><span class="cnt">담당자 추가</span><input type="text" id="plOwnerNew" placeholder="예: 박팀원 대리" style="width:160px">' +
      '<button class="btn sm" type="button" id="plOwnerAdd">추가</button>' +
      '<span class="cnt">항목마다 펼쳐 내부의 담당 목록에서 고릅니다.</span></div></div>';
    var mem = membersGet();
    var hm = '<div class="dsec"><h3>일반 모드 팀원 명단 ' + lang(mem.length) + '명 <span class="sub2">이메일 인증으로 들어오는 캐피탈마켓 팀원 — 관리자만 등록</span></h3><div class="tablewrap"><table class="fin"><thead><tr><th>이름</th><th>직급</th><th>회사 메일</th><th>권한</th></tr></thead><tbody>' +
      mem.map(function (m) {
        return '<tr><td>' + esc(m.name) + '</td><td>' + esc(m.title || '-') + '</td><td>' + esc(m.email || '미등록 — 첫 로그인 때 묶임') + '</td><td>' + (m.role === 'admin' ? '관리자' : '일반 모드') + '</td></tr>';
      }).join('') + '</tbody></table></div>' +
      '<div class="tools"><span class="cnt">팀원 등록</span><input type="text" id="plMemName" placeholder="이름" style="width:90px"><input type="text" id="plMemEmail" placeholder="name@naikorea.com" style="width:190px">' +
      '<button class="btn sm" type="button" id="plMemAdd">명단에 추가</button><span class="cnt">명단은 이 브라우저에 저장됩니다.</span></div>' +
      '<p class="kv-note">이메일 인증 게이트를 통과한 뒤 이름+회사 메일이 명단과 맞으면 일반 모드(팀원)로 들어옵니다. 접속코드(관리자)는 그대로 관리자 모드입니다.</p></div>';
    return h + hm;
  }
  /* 운용사·기업·자문사 미팅 기록 — 빈 입력 양식(2026-12-22 지시: 미리 채우지 않음).
     개인 미팅 이력·상대 실명·통화/미팅 요약은 화면에 미리 넣지 않고, 쓰는 사람이 직접 입력합니다. */
  function meetingBlockHTML() {
    var log = ST.mtLog || [];
    function row(m, i) {
      var kindCls = m.kind === '운용사' ? 'b-own' : (m.kind === '자문사' ? 'b-team' : 'b-run');
      return '<div class="actrow"><div class="ad">' + esc((m.d || '') + ' ' + (m.type || '')) + '</div><div class="ab">' +
        '<span class="badge ' + kindCls + '">' + esc(m.kind || '기타') + '</span> <b>' + esc(m.org || '') + '</b> ' + esc(m.who || '') +
        (m.topic ? ' <span class="sub2">' + esc(m.topic) + '</span>' : '') +
        (m.sum ? '<br><span class="sub">' + esc(m.sum) + '</span>' : '') +
        ' <button class="btn sm" type="button" data-mtdel="' + i + '">지우기</button></div></div>';
    }
    var h = '<div class="dsec" id="planMeetings"><h3>운용사·기업·자문사 미팅 기록 ' + lang(log.length) + '건 <span class="sub2">빈 양식에 직접 입력 — 개인 미팅 이력은 미리 채우지 않음</span></h3>' +
      (log.length ? '<div class="acts">' + log.map(row).join('') + '</div>' : '<p class="kv-note">기록 없음 — 아래 빈 양식에 만난 일정과 내용을 직접 남깁니다.</p>') +
      '<div class="salegrid">' +
      '<label class="fld"><span>날짜</span><input type="date" id="mtDate" value="' + todayStr() + '"></label>' +
      '<label class="fld"><span>구분</span><select id="mtKind"><option>운용사</option><option>기업</option><option>자문사</option><option>기타</option></select></label>' +
      '<label class="fld"><span>회사·기관</span><input type="text" id="mtOrg" placeholder="예: 운용사명"></label>' +
      '<label class="fld"><span>담당</span><input type="text" id="mtWho" placeholder="성명·직급"></label>' +
      '<label class="fld"><span>방식</span><input type="text" id="mtType" placeholder="예: 미팅 · 점심 · 통화"></label>' +
      '<label class="fld"><span>안건</span><input type="text" id="mtTopic" placeholder="한 줄 안건"></label>' +
      '<label class="fld wide"><span>핵심 요약 (2~3줄)</span><input type="text" id="mtSum" placeholder="내용·결론·다음 액션"></label>' +
      '</div><button class="btn sm" type="button" id="mtAdd">미팅 기록 추가</button>' +
      '<p class="kv-note">기록은 이 브라우저에만 저장됩니다. 공유 화면·저장소 데이터에는 미팅 내용이 실리지 않습니다.</p></div>';
    return h;
  }
  function planDetailHTML(p) {
    var h = '<div class="dsec"><h3>상태 <span class="sub2">눌러서 고릅니다</span></h3><div class="chips">' +
      PLAN_ST.map(function (s) {
        return '<button type="button" class="chip' + (planSt(p.id, p.status) === s ? ' on' : '') + '" data-pstat="' + esc(p.id) + '|' + esc(s) + '">' + esc(s) + '</button>';
      }).join('') + '</div></div>';
    var pp = 'plan:' + p.id + ':';
    h += '<div class="dsec" data-edrow="' + esc(pp) + '"><h3>진행 <span class="sub2">글자를 눌러 그 자리에서 고칩니다 — 고치면 이 브라우저에 저장</span> ' + edRowBadge(pp) + '</h3><dl class="kv">' +
      '<dt>분기</dt><dd>' + edHTML(pp + 'q', p.q, 'ed-sm') + '</dd>' +
      '<dt>과제</dt><dd>' + edHTML(pp + 'task', p.task, 'ed-wide') + '</dd>' +
      '<dt>담당</dt><dd>' + planOwnerSelect(p) + '</dd>' +
      '<dt>최근</dt><dd>' + ((p.last && p.last.length) ? p.last.map(function (l) { return esc(l.d) + ' ' + esc(l.t); }).join('<br>') : '미기재') + '</dd>' +
      '<dt>다음</dt><dd>' + edHTML(pp + 'next', p.next || '', 'ed-wide') + '</dd>' +
      '<dt>애로</dt><dd>' + edHTML(pp + 'block', p.block || '', 'ed-wide') + '</dd>' +
      '<dt>기한</dt><dd>' + edHTML(pp + 'due', p.due || '2027-01 말', 'ed-sm') + '</dd>' +
      '<dt>선행 항목</dt><dd>' + edHTML(pp + 'pred', p.pred || '', 'ed-sm') + '</dd>' +
      '<dt>비고</dt><dd>' + edMulti(pp + 'memo', p.memo || '', 'ed-wide') + '</dd>' +
      '<dt>출처</dt><dd class="srcq">' + edHTML(pp + 'src', p.src || '', 'ed-wide') + '</dd></dl></div>';
    h += partnerBlockHTML(p);
    if (p.main) {
      h += '<div class="dsec"><h3>수익 인식 금액 <span class="sub2">핵심 액션 플랜에는 넣지 않습니다</span></h3>' +
        '<p class="kv-note">핵심 액션 플랜은 활동 기록(누구를 어디서 만났는지·어떤 협의를 했는지)만 적습니다. 수익 인식 금액은 아래 보조 항목에서 적고 맨 아래 합계 줄로 합산합니다.</p></div>';
    } else if (p.exec) {
      h += '<div class="dsec"><h3>실행 기록 <span class="sub2">예산이 아니라 실행 칸입니다</span></h3>' +
        '<p class="kv-note">앞 항목들과 연결해 일정을 잡고 무엇을 어떻게 실행했는지 아래 「실행 기록」에 적습니다. 같은 직급·연배 고객·자문사 정기 만남은 주니어 팀원 실행 영역으로 AI 활용도 제고와 연계합니다.</p></div>';
    } else if (p.rev) {
      h += '<div class="dsec"><h3>예산·수익 인식 금액</h3><div class="salegrid">' +
        '<label class="fld"><span>예산(억)</span><input type="text" class="pa-b" value="' + esc(planAmt(p.id, 'budget')) + '"></label>' +
        '<label class="fld"><span>수익 인식(억)</span><input type="text" class="pa-r" value="' + esc(planAmt(p.id, 'rev')) + '"></label>' +
        '<label class="fld"><span>근거·출처</span><input type="text" class="pa-s" value="' + esc(planAmt(p.id, 'src')) + '"></label>' +
        '<label class="fld"><span>기준일</span><input type="date" class="pa-d" value="' + esc(planAmt(p.id, 'd') || todayStr()) + '"></label>' +
        '</div><button class="btn" type="button" data-pamt="' + esc(p.id) + '">금액 저장</button>' +
        '<p class="kv-note">금액은 덱·회계 자료에서 확인된 것만 넣습니다(추정 금지). 비어 있으면 <b>미확보</b>로 표시합니다.</p></div>';
    } else {
      h += '<div class="dsec"><h3>수익 인식 금액 <span class="sub2">이 항목은 수익 인식 대상이 아닙니다</span></h3>' +
        '<p class="kv-note">수익 인식 금액은 자문사·LP 선점, 클로징 목표 관리 등 수익과 바로 이어지는 항목에만 적습니다.</p></div>';
    }
    if (p.precheck) h += precheckBlockHTML(p);
    if (p.nbl) h += nblBlockHTML();
    if (p.advisors) h += advisorBlockHTML(p);
    if (p.closing) h += closingBlockHTML(p);
    if (p.id === 'p2') {
      var R = window.JKCM_MARKET_REPORT_2026Q3 || {}, sd = R.sectors_detail || [];
      h += '<div class="dsec"><h3>섹터별 전략 Material 재료 <span class="sub2">시장분석 탭과 같은 원본</span></h3>';
      if (!sd.length) h += '<p class="kv-note">시장 분석 원본이 연결되지 않았습니다.</p>';
      else h += '<div class="lst">' + sd.map(function (se) {
        var kp = (se.kpis || []).slice(0, 2).map(function (x) { return esc(x.label) + ' ' + esc(x.value) + (x.unit ? esc(x.unit) : ''); }).join(' · ');
        return '<div class="li stripe"><div class="c-nm"><b>' + esc(se.icon || '') + ' ' + esc(se.name) +
          ' <span class="pst">(' + esc(se.grade || '등급 미기재') + ')</span></b>' +
          '<span class="sub">' + esc(shortName(se.lead || '', 110)) + '</span></div>' +
          '<div class="c-num"><span class="k">지표</span>' + (kp || '미확보') + '</div>' +
          '<div class="c-pin"><button class="btn sm" type="button" data-gomarket="' + esc(se.key || '') + '">시장분석 →</button></div></div>';
      }).join('') + '</div>';
      h += '<p class="kv-note">작성 여부는 위 상태를 그대로 봅니다(미착수 섹터는 미착수). 숫자는 3Q 리포트 한 벌만 씁니다.</p></div>';
    }
    if (p.id === 'p1') {
      var T0 = todayStr(), ym = T0.slice(0, 7);
      var ny = (function () { var d = new Date(T0); d.setMonth(d.getMonth() + 1); return kstDate(d).slice(0, 7); })();
      var goal = Number(ST.amcGoal || 20);
      var meets = [], metSet = {}, upsM = [], lastM = [], nextM = [], visits = 0;
      allActs().forEach(function (x) {
        if (x.k.split(':')[0] !== 'owner') return;
        var d = String(x.r.d || '');
        if (x.r.type === '미팅' && d.slice(0, 7) === ym) {
          var dept = /투자|개발|CM|자본/.test(String(x.r.org || '')) ? '투자팀' : (/자산관리|AM|운용|리츠/.test(String(x.r.org || '')) ? 'AM팀' : '부서 미기재');
          metSet[x.k + '|' + dept] = dept; visits++;
        }
        if (d.slice(0, 7) === ym && (x.r.next || x.r.nd)) upsM.push(x);
        if (x.r.type === '미팅' && d.slice(0, 7) && d.slice(0, 7) < ym && lastM.indexOf(x.k) < 0) lastM.push(x.k);
        if (x.r.nd && String(x.r.nd).slice(0, 7) === ny) nextM.push(x);
      });
      var noTouch = amcRows().filter(function (o) { return contactStage('owner', o.n) === '미접촉'; }).length;
      meets = Object.keys(metSet);
      var sub = { 'AM팀': 0, '투자팀': 0, '부서 미기재': 0 };
      meets.forEach(function (k) { var d2 = metSet[k]; sub[d2] = (sub[d2] || 0) + 1; });
      var pct = goal ? Math.min(100, Math.round(meets.length / goal * 100)) : 0;
      var left = Math.max(0, goal - meets.length);
      h += '<div class="dsec"><h3>이번 달 AMC 미팅 목표 <span class="sub2">' + esc(ym) + ' · 목표 ' + lang(goal) + '곳 = 100%</span></h3>' +
        '<div class="sumline" style="border:0"><div><b>' + lang(meets.length) + '</b>이번 달 만난 곳</div>' +
        '<div><b>' + lang(goal) + '</b>목표 곳수</div>' +
        '<div class="ex"><b>' + lang(left) + '</b>남은 곳</div>' +
        '<div><b>' + lang(noTouch) + '</b>미접촉 AMC</div>' +
        '<div><b>' + lang(nextM.length) + '</b>다음 달 예정</div>' +
        '<div><b>' + lang(sub['AM팀']) + '</b>AM팀 · <b>' + lang(sub['투자팀']) + '</b>투자팀</div></div>' +
        '<div class="progwrap"><div class="progbar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="progtxt">' + lang(meets.length) + '/' + lang(goal) + '곳 = ' + pct + '% (방문 ' + lang(visits) + '회) ' +
        (meets.length >= goal ? '<span class="badge b-run">달성</span>' : '<span class="badge b-priv">미달</span>') +
        ' · 지난달 미팅 ' + lang(lastM.length) + '곳 · 이번 달 후속 액션 ' + lang(upsM.length) + '건</div></div>' +
        '<div class="tools"><span class="cnt">월 목표</span><input type="text" id="amcGoal" value="' + esc(String(goal)) + '" style="width:80px">' +
        '<button class="btn sm" type="button" id="amcGoalSave">목표 저장</button>' +
        '<span class="cnt">기본 20곳. 바꾸면 이 브라우저에 그 값으로 남습니다.</span></div>' +
        '<p class="kv-note">같은 회사라도 <b>부서가 다르면 각각</b> 세고, 같은 부서를 여러 번 만나면 <b>1곳</b>으로 셉니다(방문 횟수는 따로 표시). 운용사 활동 기록에서 그대로 세므로 중복 입력이 없습니다. 금액(10억·인식 예상액)은 위 인게이지먼트 진행률에서 따로 봅니다 — 접촉 목표와 섞지 않습니다.</p></div>';
    }
    if (p.id === 'p1') {
      var rowsO = amcRows();
      var noCt = rowsO.filter(function (o) { return contactStage('owner', o.n) === '미접촉'; });
      h += '<div class="dsec"><h3>운용사 접촉 현황 ' + lang(rowsO.length) + '곳 <span class="sub2">미접촉 ' + lang(noCt.length) + '곳</span></h3>' +
        '<div class="lst">' + rowsO.map(function (o) {
          var cs = contactStage('owner', o.n), nx = nearestNext('owner', o.n);
          return '<div class="li stripe" data-kind="owner" data-id="' + esc(o.n) + '">' +
            '<div class="c-nm"><b>' + esc(o.n) + ' <span class="pst">(' + esc(cs) + ')</span></b>' +
            '<span class="sub">' + esc(o.type) + ' · 컨택 ' + lang(o.ctn) + '명 · 이메일 ' + lang(o.mailn) + '명</span></div>' +
            '<div class="c-next"><span class="k">다음 미팅</span>' + (nx ? esc(nx.nd) + ' ' + esc(shortName(nx.next, 24)) : '<span class="mut">미정</span>') + '</div>' +
            '<div class="c-pin"><span class="chev">운용사 카드</span></div></div>';
        }).join('') + '</div>' +
        '<p class="kv-note">접촉 상태는 그 운용사의 활동 기록에서 자동으로 올라갑니다(미접촉 → 연락 → 미팅 → RFP·입찰 → 종결). 운용사를 누르면 카드가 열려 기록을 남길 수 있습니다.</p></div>';
    }
    var actTitle = p.main ? '활동 기록' : (p.exec ? '실행 기록' : '날짜별 진행');
    var actPh = p.main ? '예: 누구를 어디서 만났는지 · 어떤 협의를 했는지 · 다음 액션' : (p.exec ? '예: 미팅 준비·회의록 정리를 AI로 자동화 — 담당자별 실행 기록' : '예: 오피스 사전검토 착수 · 대상 3건 추림');
    var actBtn = p.main ? '활동 남기기' : (p.exec ? '실행 기록 남기기' : '진행 남기기');
    h += '<div class="dsec"><h3>' + actTitle + '</h3><div class="acts">' + (planNotes(p.id).length ? planNotes(p.id).map(function (n, ni) {
      var np = 'pnote:' + p.id + ':' + ni + ':';
      var nd = eoGet(np + 'd', n.d || '');
      return '<div class="actrow" data-edrow="' + esc(np) + '"><div class="ad"><input type="date" class="pn-ed" data-edate="' + esc(np + 'd') + '" data-ed="' + esc(n.d || '') + '" value="' + esc(nd) + '"> ' + edRowBadge(np) + '</div><div class="ab">' + edHTML(np + 't', n.t || '', 'ed-wide') + '</div></div>';
    }).join('') : '<p class="kv-note">기록 없음</p>') + '</div>' +
      '<div class="actform" data-scope="plan|' + esc(p.id) + '"><label class="fld"><span>날짜</span><input type="date" class="pn-d" value="' + todayStr() + '"></label>' +
      '<label class="fld wide"><span>' + (p.main ? '활동 한 줄 (누구를 어디서 만났는지·어떤 협의를 했는지)' : (p.exec ? '실행 한 줄 (일정·연결 항목·어떻게 실행했는지)' : '진행 한 줄')) + '</span><input class="pn-t" placeholder="' + esc(actPh) + '"></label>' +
      '<button class="btn" type="button" data-pnote="' + esc(p.id) + '">' + actBtn + '</button></div></div>';
    h += '<div class="dsec"><h3>삭제</h3><button class="btn sm" type="button" data-pdel="' + esc(p.id) + '">이 항목 삭제</button>' +
      '<p class="kv-note">삭제해도 이력은 남고, ‘삭제한 항목 보기’에서 되돌릴 수 있습니다.</p></div>';
    return h;
  }
  function projDetailHTML(x) {
    var st = (ST.projSt || {})[x.deal] || x.status || '진행 중';
    var a = (ST.projAmt || {})[x.deal] || {};
    var h = '<div class="dsec"><h3>상태 <span class="sub2">눌러서 고릅니다 · 클로징/완료는 진행률에 자동 반영</span></h3><div class="chips">' +
      PLAN_ST.map(function (s2) {
        return '<button type="button" class="chip' + (st === s2 ? ' on' : '') + '" data-projst="' + esc(x.deal) + '|' + esc(s2) + '">' + esc(s2) + '</button>';
      }).join('') + '</div></div>';
    h += '<div class="dsec"><h3>기본</h3><dl class="kv">' +
      '<dt>매도인</dt><dd>' + esc(x.seller || '미기재') + '</dd>' +
      '<dt>PM·RFP</dt><dd>' + esc([x.pm, x.rfp].filter(Boolean).join(' · ') || '미기재') + '</dd>' +
      '<dt>자문사</dt><dd>' + esc(x.consortium || '미기재') + (x.cons_setup ? ' (구성 ' + esc(x.cons_setup) + ')' : '') + '</dd>' +
      '<dt>지분</dt><dd>' + esc(x.share || '미확보') + '</dd>' +
      '<dt>출처</dt><dd class="srcq">' + esc(x.src || '미기재') + '</dd></dl></div>';
    h += '<div class="dsec"><h3>인식 예상액</h3><div class="salegrid">' +
      '<label class="fld"><span>예상 거래가(억)</span><input type="text" class="pj-p" value="' + esc(a.price || x.price || '') + '"></label>' +
      '<label class="fld"><span>수수료율(%)</span><input type="text" class="pj-f" value="' + esc(a.fee || x.fee_rate || '') + '"></label>' +
      '<label class="fld"><span>지분(%)</span><input type="text" class="pj-s" value="' + esc(a.share || x.share || '') + '"></label>' +
      '</div><button class="btn" type="button" data-projamt="' + esc(x.deal) + '">금액 저장</button>' +
      '<p class="kv-note">세 값이 모두 있어야 계산됩니다(거래가 × 수수료율 × 지분). 없으면 금액 미확보로 둡니다 — 추정 금지.</p></div>';
    var hist = (ST.projHist || []).filter(function (y) { return y.deal === x.deal; }).slice(-6).reverse();
    h += '<div class="dsec"><h3>날짜별 이력</h3><div class="acts">' + (hist.length ? hist.map(function (y) {
      return '<div class="actrow"><div class="ad">' + esc(y.d) + '</div><div class="ab">' + esc(y.kind) + ' · ' + esc(y.from || '') + ' → <b>' + esc(y.to || '') + '</b></div></div>';
    }).join('') : '<p class="kv-note">기록 없음</p>') + '</div></div>';
    return h;
  }

  /* ── 프로젝트 스테이터스 (On-going Deal) ────────────────────────────────
     원본: Capital Markets Project Status_On-going Deal_261204 (엑셀 Deal Status 시트)
     · 원본 값은 assets/cm-projects.js(파서 scripts/build_cm_projects.py 생성)에 있고,
       화면에서 고친 값은 이 브라우저에 남깁니다. 병합은 '수정 우선' —
       엑셀을 다시 받아도 사용자가 고친 칸은 덮이지 않습니다.
     · 금액·수수료·수익 인식 칸은 싣지 않습니다(진행은 상태·날짜·건수만). */
  var PJSRC = window.CM_PROJECTS || {}, PJM = PJSRC.meta || {}, PJIX = PJSRC.index || {};
  var PJF = ['name', 'seller', 'road', 'jibun', 'use', 'status', 'areaM2', 'areaPyeong', 'rfp', 'bid', 'closing', 'owner', 'note'];
  var PJLAB = { name: '프로젝트', seller: '매도인', road: '주소(도로명)', jibun: '주소(지번)', use: '주용도',
    status: '진행상황', areaM2: '매각면적(㎡)', areaPyeong: '매각면적(평)', rfp: 'RFP 배포일', bid: '입찰일',
    closing: 'Closing Date', owner: '담당', note: '메모' };
  /* 상태 분류 — 원본 Index 시트의 28단계를 단계 묶음으로만 나눕니다(값은 원문 그대로). */
  var PJ_GROUPS = [
    { k: '준비', cls: 'b-ex', st: ['제안서 작성 중', '용역계약서 검토', 'TM 진행 중', 'IM 진행 중', 'IM 배포완료', '마케팅자료 작성 중', '보고서 작성 중'] },
    { k: '자문사', cls: 'b-own', st: ['자문사 선정대기', '자문사 선정완료', '자문사 선정제외', '인터뷰 대기', '인터뷰 완료', '우협 선정'] },
    { k: '마케팅·입찰', cls: 'b-team', st: ['마케팅 진행 중', '입찰 준비', '입찰 완료', '자산 실사', 'MOU 체결예정', 'MOU 체결', '수의계약 전환'] },
    { k: '클로징', cls: 'b-run', st: ['SPA 체결예정', 'SPA 체결', '매각 완료', '컨설팅 완료'] },
    { k: '보류·종료', cls: 'b-del', st: ['진행 보류', '매각 철회', '용역 종료', '용역 종료(E)'] }
  ];
  function pjPhase(s) {
    for (var i = 0; i < PJ_GROUPS.length; i++) if (PJ_GROUPS[i].st.indexOf(s) >= 0) return PJ_GROUPS[i];
    return null;
  }
  function pjCls(s) { var g = pjPhase(s); return g ? g.cls : 'b-ex'; }
  function pjStatusList() {
    var out = [], seen = {};
    PJ_GROUPS.forEach(function (g) { g.st.forEach(function (s) { if (!seen[s]) { seen[s] = 1; out.push(s); } }); });
    (PJIX.statuses || []).forEach(function (s) { if (!seen[s]) { seen[s] = 1; out.push(s); } });
    return out;
  }
  function pjUseList() {
    var out = [], seen = {};
    (PJIX.uses || []).forEach(function (s) { if (s && !seen[s]) { seen[s] = 1; out.push(s); } });
    return out;
  }
  function pjStatusSelect(cls, v) {
    var list = pjStatusList();
    var h = '<select class="' + cls + '">';
    if (v && list.indexOf(v) < 0) h += '<option value="' + esc(v) + '" selected>' + esc(v) + '</option>';
    if (!v) h += '<option value="">— 고르기 —</option>';
    PJ_GROUPS.forEach(function (g) {
      var opts = g.st.filter(function (s) { return list.indexOf(s) >= 0; });
      if (!opts.length) return;
      h += '<optgroup label="' + esc(g.k) + '">' + opts.map(function (s) {
        return '<option value="' + esc(s) + '"' + (s === v ? ' selected' : '') + '>' + esc(s) + '</option>';
      }).join('') + '</optgroup>';
    });
    return h + '</select>';
  }
  /* 병합 — 원본 행 + 이 브라우저에서 고친 칸(수정 우선) */
  function pjRowOf(rec) {
    var o = rec.src || {}, e = (ST.pjEdit || {})[rec.key], r = { key: rec.key, added: !!rec.added, edited: false };
    PJF.forEach(function (k) { r[k] = (o[k] == null) ? '' : o[k]; });
    /* 물건 DB 연결·기준일은 원본에서만 옵니다(사용자가 고치는 칸이 아님). */
    r.assetId = o.assetId || ''; r.assetWhy = o.assetWhy || ''; r.upd = o.upd || '';
    if (e && e.f) {
      var any = false;
      Object.keys(e.f).forEach(function (k) {
        if (PJF.indexOf(k) < 0) return;
        if (String(r[k]) !== String(e.f[k])) any = true;
        r[k] = e.f[k];
      });
      r.edited = any;
      if (any) { r.edD = e.d; r.edAt = e.at; }
    }
    return r;
  }
  function pjRows() {
    var out = [], del = ST.pjDel || {};
    (PJSRC.projects || []).forEach(function (o) { out.push(pjRowOf({ key: o.key, src: o })); });
    (ST.pjNew || []).forEach(function (n) { out.push(pjRowOf({ key: n.key, src: n, added: true })); });
    return out.filter(function (r) { return !del[r.key]; });
  }
  function pjGone() {
    var out = [], del = ST.pjDel || {};
    (PJSRC.projects || []).forEach(function (o) { out.push(pjRowOf({ key: o.key, src: o })); });
    (ST.pjNew || []).forEach(function (n) { out.push(pjRowOf({ key: n.key, src: n, added: true })); });
    return out.filter(function (r) { return !!del[r.key]; });
  }
  function pjGet(key) {
    var all = pjRows().concat(pjGone());
    for (var i = 0; i < all.length; i++) if (all[i].key === key) return all[i];
    return null;
  }
  function pjPushHist(p) {
    ST.pjHist = ST.pjHist || [];
    p.at = nowStr(); p.d = todayStr(); p.by = '나 (이 브라우저)';
    ST.pjHist.push(p);
    if (ST.pjHist.length > 300) ST.pjHist = ST.pjHist.slice(-300);
    save();
  }
  /* 면적 — 원본 값(소수 둘째 자리)을 그대로 살리고 끝의 0만 뺍니다. */
  function pjArea(v) {
    var n = Number(String(v == null ? '' : v).replace(/,/g, ''));
    if (!v || isNaN(n)) return '';
    var s = n.toFixed(2).replace(/0+$/, '').replace(/\.$/, ''), p = s.split('.');
    return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (p[1] ? '.' + p[1] : '');
  }
  function pjDate(v) { return String(v || '').trim() || '-'; }
  function pjNoteOne(v) { return String(v || '').replace(/\s*\n\s*/g, ' · ').trim(); }
  function pjHistLine(p) {
    var chg = (p.chg || []).map(function (c) {
      return esc(PJLAB[c.f] || c.f) + ' ' + (c.from ? '<span class="mut">' + esc(shortName(c.from, 16)) + '</span> → ' : '') +
        '<b>' + esc(shortName(c.to, 24)) + '</b>';
    }).join(' · ');
    return '<div class="actrow"><div class="ad">' + esc(p.d || '') + '</div><div class="ab">' +
      '<b>' + esc(p.name || p.key) + '</b> <span class="sub2">' + esc(p.kind) + '</span>' +
      (chg ? ' — ' + chg : '') +
      '<span class="src">' + esc(p.by || '') + ' ' + esc(p.at || '') + '</span></div></div>';
  }
  /* 상태 빠른 변경 — 행의 상태 배지를 누르면 그 행 아래에 단계 칩이 열립니다. */
  function pjPickHTML(r) {
    var h = '<tr class="pjpick"><td colspan="11"><div class="pjpickin">';
    PJ_GROUPS.forEach(function (g) {
      h += '<div class="pjgrp"><span class="k">' + esc(g.k) + '</span>' +
        g.st.map(function (s) {
          return '<button type="button" class="chip' + (r.status === s ? ' on' : '') + '" data-pjsetst="' + esc(r.key) + '|' + esc(s) + '">' + esc(s) + '</button>';
        }).join('') + '</div>';
    });
    h += '<div class="pjgrp"><span class="k">그만두기</span><button type="button" class="chip x" data-pjstp="">닫기</button></div>';
    return h + '</div></td></tr>';
  }
  function pjFormHTML(mode, r) {
    var vals = {};
    PJF.forEach(function (k) { vals[k] = r && r[k] != null ? r[k] : ''; });
    var uses = pjUseList();
    var h = '<div class="dsec pjform" id="pjform"><h3>' +
      (mode === 'new' ? '프로젝트 추가' : '수정 — ' + esc(vals.name || '')) +
      ' <span class="sub2">' + (mode === 'new' ? '채운 칸만 저장됩니다' : '고친 칸만 저장하고, 엑셀을 다시 받아도 그 칸은 그대로 둡니다') + '</span></h3>' +
      '<div class="salegrid">';
    h += '<label class="fld"><span>프로젝트</span><input type="text" class="pjc-name" value="' + esc(vals.name) + '"></label>';
    h += '<label class="fld"><span>매도인</span><input type="text" class="pjc-seller" value="' + esc(vals.seller) + '"></label>';
    h += '<label class="fld"><span>주용도</span><input type="text" class="pjc-use" list="pjUses" value="' + esc(vals.use) + '">' +
      '<datalist id="pjUses">' + uses.map(function (u) { return '<option value="' + esc(u) + '"></option>'; }).join('') + '</datalist></label>';
    h += '<label class="fld"><span>진행상황</span>' + pjStatusSelect('pjc-status', vals.status) + '</label>';
    h += '<label class="fld"><span>매각면적(평)</span><input type="text" class="pjc-areaPyeong" inputmode="decimal" value="' + esc(vals.areaPyeong) + '"></label>';
    h += '<label class="fld"><span>매각면적(㎡)</span><input type="text" class="pjc-areaM2" inputmode="decimal" value="' + esc(vals.areaM2) + '"></label>';
    h += '<label class="fld"><span>RFP 배포일</span><input type="text" class="pjc-rfp" placeholder="2026-01-12 · 수의" value="' + esc(vals.rfp) + '"></label>';
    h += '<label class="fld"><span>입찰일</span><input type="text" class="pjc-bid" placeholder="2026-07-01 · 수의" value="' + esc(vals.bid) + '"></label>';
    h += '<label class="fld"><span>Closing Date</span><input type="text" class="pjc-closing" placeholder="2027-01 (E)" value="' + esc(vals.closing) + '"></label>';
    h += '<label class="fld"><span>담당</span><input type="text" class="pjc-owner" placeholder="이름·직급 (없으면 비움)" value="' + esc(vals.owner) + '"></label>';
    h += '<label class="fld"><span>주소(도로명)</span><input type="text" class="pjc-road" value="' + esc(vals.road) + '"></label>';
    h += '<label class="fld"><span>주소(지번)</span><input type="text" class="pjc-jibun" value="' + esc(vals.jibun) + '"></label>';
    h += '</div>';
    h += '<label class="fld wide"><span>메모 <span class="mut">— 원본 Status 열의 문구(예: 12/20 SPA 예정)</span></span>' +
      '<textarea class="pjc-note" rows="2">' + esc(vals.note) + '</textarea></label>';
    h += '<div class="tools" style="margin-top:10px">' +
      '<button class="btn" type="button" data-pjsave="1" data-pjmode="' + esc(mode) + '" data-pjkey="' + esc(r ? r.key : '') + '">' +
      (mode === 'new' ? '추가 저장' : '수정 저장') + '</button>' +
      '<button class="btn sm" type="button" data-pjclose="1">취소</button>' +
      '<span class="cnt">금액·수수료 칸은 두지 않습니다 — 진행은 상태·날짜·건수만 봅니다.</span></div>';
    return h + '</div>';
  }
  function pjTableHTML(rows) {
    var h = '<div class="tablewrap"><table class="fin pj"><thead><tr>' +
      '<th>프로젝트</th><th>매도인</th><th>주용도</th><th>진행상황</th><th>가능성</th><th class="num">면적(평)</th>' +
      '<th>RFP 배포일</th><th>입찰일</th><th>담당</th><th>최근 업데이트</th><th class="pin"></th></tr></thead><tbody>';
    var pick = ST.pjStatusPick || '';
    h += rows.map(function (r) {
      var nm = r.assetId
        ? '<a class="lnk" href="#/asset/' + esc(r.assetId) + '">' + esc(r.name) + '</a>'
        : esc(r.name || '(이름 없음)');
      var marks = (r.added ? ' <span class="badge b-team">추가</span>' : '') +
        (r.edited ? ' <span class="badge b-hold" title="' + esc((r.edD || '') + ' ' + (r.edAt || '')) + '">수정됨</span>' : '');
      var sub = [r.road, r.jibun].filter(Boolean).join(' · ') || '주소 미기재';
      if (r.assetId) sub += ' · 물건 DB 연결(' + (r.assetWhy || '') + ')';
      var note = pjNoteOne(r.note);
      var pjP = eoGet('pj:' + r.key + ':poss', '—');
      var tr = '<tr class="row pjrow" data-edrow="pj:' + esc(r.key) + ':" data-pjkey="' + esc(r.key) + '">' +
        '<td class="nm">' + nm + marks + ' ' + edRowBadge('pj:' + r.key + ':') + '<span class="sub">' + esc(sub) + '</span></td>' +
        '<td>' + esc(r.seller || '-') + '</td>' +
        '<td>' + esc(r.use || '-') + '</td>' +
        '<td><button type="button" class="pjbadgewrap" data-pjstp="' + esc(r.key) + '" title="눌러서 진행상황 바꾸기">' +
          '<span class="badge ' + pjCls(r.status) + '">' + esc(r.status || '미기재') + '</span></button></td>' +
        '<td>' + possSelect('pj:' + r.key + ':poss', pjP, '—', '') + '</td>' +
        '<td class="num">' + (pjArea(r.areaPyeong) || '-') + '</td>' +
        '<td>' + esc(pjDate(r.rfp)) + '</td>' +
        '<td>' + esc(pjDate(r.bid)) + '</td>' +
        '<td>' + (r.owner ? esc(r.owner) : '<span class="mut">미기재</span>') + '</td>' +
        '<td class="tx st">' + esc(r.closing && r.closing !== '-' ? '클로징 ' + r.closing : '클로징 미정') +
          (note ? '<span class="zsub">' + esc(note) + '</span>' : '') +
          '<span class="zsub">' + esc(r.upd ? '기준 ' + r.upd : '기준일 미상') + (r.edD ? ' · 수정 ' + r.edD : '') + '</span></td>' +
        '<td class="pinc">' +
          (r.assetId && dealRoomMod(r.assetId) ? '<button class="btn sm" type="button" data-droomopen="' + esc(r.assetId) + '">📚 딜 자료실</button> ' : '') +
          '<button class="btn sm" type="button" data-pjedit="' + esc(r.key) + '">수정</button> ' +
          '<button class="btn sm" type="button" data-pjdel="' + esc(r.key) + '">삭제</button></td></tr>';
      if (pick === r.key) tr += pjPickHTML(r);
      return tr;
    }).join('');
    if (!rows.length) h += '<tr><td colspan="11" class="empty">조건에 맞는 프로젝트가 없습니다.</td></tr>';
    return h + '</tbody></table></div>';
  }
  /* ── Opportunity (발굴 중) — 수익표와 같은 프로젝트(딜) 마스터에서 grp 가 '발굴 중'·'신규 후보'인 것 (2026-12-24 지시) ──
     · 이름·구분·가능성·비고·대상 자산·협업·금액을 그 자리에서 고치고, 「＋ Opportunity 추가」로 행을 더합니다.
     · 추가한 딜은 수익표에도 같은 딜로 나오고 금액을 넣으면 합계에도 들어갑니다. · 삭제는 수익표와 같은 기록을 지웁니다.
     · 원본 스냅샷 assets/cm-projects.js 는 손대지 않습니다. */
  function oppDeals() { return dealsAll().filter(function (r) { return r.grp === '발굴 중' || r.grp === '신규 후보'; }); }
  function pjOppHTML() {
    var list = oppDeals();
    var nC = list.filter(function (o) { return o.grp === '발굴 중'; }).length;
    var nN = list.filter(function (o) { return o.grp === '신규 후보'; }).length;
    var h = '<div class="dsec2 pjopp" id="pjopp"><h4>Opportunity (발굴 중) ' + lang(list.length) + '건 ' +
      '<span class="sub2">발굴 중 ' + lang(nC) + '건 · 신규 후보 ' + lang(nN) + '건 — 제자리 수정 · 가능성 상·중·하 클릭 변경 · 「＋ Opportunity 추가」</span></h4>' +
      '<div class="tools pjopp-tools"><button class="btn sm" type="button" data-oppadd="1">＋ Opportunity 추가</button>' +
      '<span class="cnt">위 수익표와 같은 딜 기록입니다 — 금액을 바꾸면 수익표 합계에도 바로 반영됩니다. 이름·비고·협업 등은 글자를 눌러 그 자리에서 고칩니다.</span></div>' +
      plAddFormHTML('opp') +
      '<div class="tablewrap"><table class="fin pj opp"><thead><tr><th>구분</th><th>딜</th><th>협업·파트너</th><th>가능성</th>' +
      '<th>진행 상태·비고</th><th>대상 자산·규모</th><th class="num">기본수수료(억)<span class="th2">NAI 전체 수익</span></th><th class="num">가져오는 비율(%)</th><th class="num">수익인식(억)<span class="th2">CM팀 수익</span></th><th class="pin"></th></tr></thead><tbody>';
    list.forEach(function (o) {
      var pfx = 'deal:' + o.id + ':';
      var b = plBaseOf(o.id) || {};
      var cmIn = pnlNum(o.cm), auto = plCmAuto(o);
      var cmShow = cmIn != null ? String(o.cm) : (auto != null ? pnlFmt(auto) : '');
      var cmAuto = cmIn == null ? '1' : '0';
      h += '<tr class="opprow opp-' + esc(o.grp === '신규 후보' ? 'new' : 'cand') + '" data-pldeal2="' + esc(o.id) + '" data-edrow="' + esc(pfx) + '">' +
        '<td>' + plGrpSel(o.id, o.grp, true) + '</td>' +
        '<td class="nm"><b>' + edHTML(pfx + 'deal', b.deal || '', 'ed-nm') + '</b>' +
          (o.added ? ' <span class="badge b-team">추가</span>' : '') + ' ' + edRowBadge(pfx) + '</td>' +
        '<td>' + edHTML(pfx + 'partner', b.partner || '—', 'ed-partner') + '</td>' +
        '<td class="poss">' + possSelect(pfx + 'poss', o.poss, b.poss || '', '') + '</td>' +
        '<td class="tx st">' + edMulti(pfx + 'note', b.note || '', 'ed-note') + '</td>' +
        '<td class="tx">' + edMulti(pfx + 'spec', b.spec || '—', 'ed-spec') + '</td>' +
        '<td class="num"><input type="text" class="pl-nai" inputmode="decimal" value="' + esc(o.nai) + '" placeholder="미정"></td>' +
        '<td class="num"><input type="text" class="pl-ratio" inputmode="decimal" value="' + esc(o.ratio) + '" placeholder="%"></td>' +
        '<td class="num"><input type="text" class="pl-cm" inputmode="decimal" data-auto="' + cmAuto + '" value="' + esc(cmShow) + '" placeholder="자동"><span class="pl-auto">' + (cmIn == null ? (auto != null ? '자동 ' + pnlFmt(auto) + '억' : '자동') : '직접 입력') + '</span></td>' +
        '<td class="pinc"><button class="btn sm" type="button" data-dsave="' + esc(o.id) + '">저장</button>' +
          '<button class="btn sm" type="button" data-ddel="' + esc(o.id) + '">삭제</button></td></tr>';
    });
    if (!list.length) h += '<tr><td colspan="10" class="empty">Opportunity 항목이 없습니다 — 「＋ Opportunity 추가」로 더하거나 「기본값 복원」으로 되돌리십시오.</td></tr>';
    h += '</tbody></table></div>' +
      '<p class="kv-note">발굴 중 8건은 덱 5쪽 원문 — 기본수수료·수익인식은 비워 두었습니다(0으로 채우지 않음). 가능성은 덱 5쪽 값(중 5 · 하 3)이고, 신규 후보 5건은 덱 6쪽에 가능성·기본수수료가 없어 「—」·미정입니다. ' +
      '구분·가능성은 드롭다운으로 바꾸고, 이름·협업·비고·대상 자산·금액은 그 자리에서 고칩니다. 고친 행에는 「수정됨」 표시가 붙고 이 브라우저에 저장됩니다. ' +
      '「기본값 복원」은 원래 덱 기준 Opportunity 13건으로 되돌립니다.</p></div>';
    return h;
  }
  function pjSectionHTML() {
    if (!PJSRC.projects || !PJSRC.projects.length) {
      return '<div class="dsec"><h3>프로젝트 스테이터스 (On-going Deal)</h3>' +
        '<p class="kv-note">원본(Capital Markets Project Status)이 연결되지 않았습니다. scripts/build_cm_projects.py 를 돌려 assets/cm-projects.js 를 만들면 표시됩니다.</p></div>';
    }
    ST.pjF = ST.pjF || {};
    var f = ST.pjF, live = pjRows(), gone = pjGone();
    var scope = ST.pjScope || 'all';
    var showOg = scope !== 'opp', showOpp = scope !== 'og';
    var cnt = {}, order = [];
    live.forEach(function (r) {
      var s = r.status || '미기재';
      if (cnt[s] == null) { cnt[s] = 0; order.push(s); }
      cnt[s]++;
    });
    var ranked = pjStatusList().filter(function (s) { return cnt[s]; })
      .concat(order.filter(function (s) { return pjStatusList().indexOf(s) < 0; }));
    var shown = live.filter(function (r) {
      if (f.st && (r.status || '미기재') !== f.st) return false;
      if (f.use && r.use !== f.use) return false;
      return true;
    });
    var h = '<div class="dsec" id="pjsec"><h3>프로젝트 스테이터스 — On-going Deal ' + lang(live.length) + '건 · Opportunity (발굴 중) ' + lang(oppDeals().length) + '건' +
      ' <span class="sub2">On-going 원본 기준 ' + esc(PJM.asOf || '미상') + ' · ' + esc(PJM.src || 'Capital Markets Project Status') + ' · Opportunity 덱 5·6쪽 (2026-12-22)</span></h3>' +
      '<div class="chips wrap pjscope">' +
      '<button type="button" class="chip' + (scope === 'all' ? ' on' : '') + '" data-pjscope="all">전체 <span class="n">' + lang(live.length + oppDeals().length) + '</span></button>' +
      '<button type="button" class="chip' + (scope === 'og' ? ' on' : '') + '" data-pjscope="og">On-going Deal <span class="n">' + lang(live.length) + '</span></button>' +
      '<button type="button" class="chip' + (scope === 'opp' ? ' on' : '') + '" data-pjscope="opp">Opportunity (발굴 중) <span class="n">' + lang(oppDeals().length) + '</span></button>' +
      '</div>';
    if (showOg) {
    /* 요약 — 상태별 건수 */
    h += '<div class="pjsum"><div class="chips wrap">' +
      '<button type="button" class="chip' + (f.st ? '' : ' on') + '" data-pjsf="">전체 <span class="n">' + lang(live.length) + '</span></button>' +
      ranked.map(function (s) {
        return '<button type="button" class="chip' + (f.st === s ? ' on' : '') + '" data-pjsf="' + esc(s) + '">' +
          esc(s) + ' <span class="n">' + lang(cnt[s]) + '</span></button>';
      }).join('') + '</div>';
    var pjL = PJ_GROUPS.map(function (g) {
      var n = 0;
      g.st.forEach(function (s) { n += cnt[s] || 0; });
      return '<span class="pjph"><span class="badge ' + g.cls + '">' + esc(g.k) + '</span>' + lang(n) + '</span>';
    }).join('');
    h += '<div class="pjphase">' + pjL + '</div></div>';
    /* 최근 변경 — 이 브라우저에서 바꾼 이력 → 없으면 원본 메모 */
    var hist = (ST.pjHist || []).slice(-3).reverse();
    var noted = live.filter(function (r) { return String(r.note || '').trim(); });
    h += '<div class="dsec2"><h4>최근 변경</h4><div class="acts">';
    if (hist.length) h += hist.map(pjHistLine).join('');
    else h += '<p class="kv-note">아직 이 브라우저에서 바꾼 기록이 없습니다. 아래는 원본에 적힌 최근 문구입니다.</p>';
    if (noted.length) {
      h += noted.slice(0, 3).map(function (r) {
        return '<div class="actrow"><div class="ad">' + esc(r.upd || PJM.asOf || '') + '</div><div class="ab">' +
          '<b>' + esc(r.name) + '</b> <span class="sub2">원본 메모</span> — ' + esc(pjNoteOne(r.note)) + '</div></div>';
      }).join('');
    }
    h += '</div></div>';
    /* 도구 — 전체 보기 · 상태·용도 필터 · 추가 */
    var uses = live.map(function (r) { return r.use; }).filter(Boolean);
    uses = uses.filter(function (u, i) { return uses.indexOf(u) === i; });
    h += '<div class="tools pjtools">' +
      '<button class="btn sm' + (ST.pjOpen ? ' on' : '') + '" type="button" data-pjopen="1">' + (ST.pjOpen ? '접기' : '전체 보기') + '</button>' +
      '<span class="cnt">상태</span><select id="pjFSt"><option value="">전체</option>' +
      ranked.map(function (s) { return '<option value="' + esc(s) + '"' + (f.st === s ? ' selected' : '') + '>' + esc(s) + ' (' + cnt[s] + ')</option>'; }).join('') +
      '</select><span class="cnt">용도</span><select id="pjFUse"><option value="">전체</option>' +
      uses.map(function (u) { return '<option value="' + esc(u) + '"' + (f.use === u ? ' selected' : '') + '>' + esc(u) + '</option>'; }).join('') +
      '</select>' +
      '<span class="sp"></span>' +
      '<button class="btn sm" type="button" data-pjadd="1">+ 프로젝트 추가</button>' +
      '<button class="btn sm" type="button" data-plreset="1">기본값 복원</button></div>';
    if (ST.pjOpen) {
      if (f.st || f.use) h += '<p class="kv-note">' + lang(live.length) + '건 중 ' + lang(shown.length) + '건' +
        (f.st ? ' · 상태 ' + esc(f.st) : '') + (f.use ? ' · 용도 ' + esc(f.use) : '') + '</p>';
      if (ST.pjForm && ST.pjForm.mode === 'new') h += pjFormHTML('new', null);
      if (ST.pjForm && ST.pjForm.mode === 'edit') {
        var er = pjGet(ST.pjForm.key);
        if (er) h += pjFormHTML('edit', er);
      }
      h += pjTableHTML(shown);
      h += '<p class="footnote">진행상황 배지를 누르면 그 자리에서 상태를 바꿉니다. 상태·용도로 좁혀 보고, 오른쪽 <b>수정</b>에서 나머지 칸을 고칩니다. ' +
        '이 표는 금액·수수료 칸을 두지 않습니다 — 진행은 상태·날짜·건수만 봅니다. ' +
        '엑셀을 다시 받아도 이 브라우저에서 고친 칸은 그대로 남습니다(수정 우선).</p>';
    }
    }
    if (showOpp) h += pjOppHTML();
    if (showOg) {
    if (gone.length) {
      h += '<details class="block"><summary>삭제한 프로젝트 ' + lang(gone.length) + '건 — 되돌리기</summary><div class="acts">' +
        gone.map(function (r) {
          var d = (ST.pjDel || {})[r.key] || {};
          return '<div class="actrow"><div class="ad">' + esc(d.at || '') + '</div><div class="ab">' + esc(r.name) +
            ' <span class="sub2">직전 상태 ' + esc(r.status || '미기재') + '</span> ' +
            '<button class="btn sm" type="button" data-pjback="' + esc(r.key) + '">되돌리기</button></div></div>';
        }).join('') + '</div></details>';
    }
    if ((ST.pjHist || []).length) {
      h += '<details class="block"><summary>변경 이력 ' + lang(ST.pjHist.length) + '건 — 누가·언제·옛값→새값</summary><div class="acts">' +
        (ST.pjHist || []).slice(-40).reverse().map(pjHistLine).join('') + '</div></details>';
    }
    }
    return h + '</div>';
  }
  function pjBind() {
    document.querySelectorAll('[data-pjscope]').forEach(function (b) {
      b.addEventListener('click', function () {
        ST.pjScope = b.getAttribute('data-pjscope') || 'all'; save(); planView();
      });
    });
    document.querySelectorAll('[data-pjopen]').forEach(function (b) {
      b.addEventListener('click', function () {
        ST.pjOpen = !ST.pjOpen; if (!ST.pjOpen) { ST.pjStatusPick = ''; ST.pjForm = null; }
        save(); planView();
      });
    });
    document.querySelectorAll('[data-pjsf]').forEach(function (b) {
      b.addEventListener('click', function () {
        ST.pjF = ST.pjF || {};
        ST.pjF.st = b.getAttribute('data-pjsf') || '';
        ST.pjOpen = true; save(); planView();
      });
    });
    var fs = $('#pjFSt');
    if (fs) fs.addEventListener('change', function () {
      ST.pjF = ST.pjF || {}; ST.pjF.st = fs.value || ''; save(); planView();
    });
    var fu = $('#pjFUse');
    if (fu) fu.addEventListener('change', function () {
      ST.pjF = ST.pjF || {}; ST.pjF.use = fu.value || ''; save(); planView();
    });
    document.querySelectorAll('[data-pjadd]').forEach(function (b) {
      b.addEventListener('click', function () {
        ST.pjOpen = true; ST.pjStatusPick = ''; ST.pjForm = { mode: 'new' };
        save(); planView();
        var el = $('#pjform'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
      });
    });
    document.querySelectorAll('[data-pjedit]').forEach(function (b) {
      b.addEventListener('click', function () {
        ST.pjOpen = true; ST.pjStatusPick = ''; ST.pjForm = { mode: 'edit', key: b.getAttribute('data-pjedit') };
        save(); planView();
        var el = $('#pjform'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
      });
    });
    document.querySelectorAll('[data-pjclose]').forEach(function (b) {
      b.addEventListener('click', function () { ST.pjForm = null; save(); planView(); });
    });
    document.querySelectorAll('[data-pjstp]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-pjstp');
        ST.pjStatusPick = (ST.pjStatusPick === k) ? '' : k;
        save(); planView();
      });
    });
    document.querySelectorAll('[data-pjsetst]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = String(b.getAttribute('data-pjsetst')).split('|');
        var key = v[0], to = v.slice(1).join('|');
        var r = pjGet(key); if (!r) return;
        var from = r.status || '';
        pjSaveEdit(key, { status: to }, from === to);
        ST.pjStatusPick = '';
        save(); planView();
      });
    });
    document.querySelectorAll('[data-pjsave]').forEach(function (b) {
      b.addEventListener('click', function () {
        var box = document.getElementById('pjform');
        if (!box) return;
        var vals = {};
        PJF.forEach(function (f) {
          var e = box.querySelector('.pjc-' + f);
          vals[f] = e ? String(e.value || '').trim() : '';
        });
        if (!vals.name) { window.alert('프로젝트 이름을 넣어 주세요.'); return; }
        if (b.getAttribute('data-pjmode') === 'new') {
          var key = 'u-' + Date.now().toString(36);
          ST.pjNew = ST.pjNew || [];
          vals.key = key; vals.upd = todayStr();
          ST.pjNew.push(vals);
          pjPushHist({ key: key, name: vals.name, kind: '추가', chg: [{ f: 'status', from: '', to: vals.status || '미기재' }] });
          ST.pjForm = null; ST.pjF = {}; ST.pjOpen = true;
          save(); planView();
        } else {
          var k2 = b.getAttribute('data-pjkey');
          pjSaveEdit(k2, vals, false);
          ST.pjForm = null; save(); planView();
        }
      });
    });
    document.querySelectorAll('[data-pjdel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var key = b.getAttribute('data-pjdel'), r = pjGet(key);
        if (!r) return;
        if (!window.confirm('이 프로젝트를 목록에서 지울까요?\n' + (r.name || '') + ' · ' + (r.status || '미기재') + '\n(이력은 남고 되돌릴 수 있습니다)')) return;
        ST.pjDel = ST.pjDel || {};
        ST.pjDel[key] = { at: nowStr(), d: todayStr(), name: r.name, prev: r };
        pjPushHist({ key: key, name: r.name, kind: '삭제', chg: [{ f: 'status', from: r.status || '', to: '목록에서 숨김' }] });
        if (ST.pjStatusPick === key) ST.pjStatusPick = '';
        save(); planView();
      });
    });
    document.querySelectorAll('[data-pjback]').forEach(function (b) {
      b.addEventListener('click', function () {
        var key = b.getAttribute('data-pjback'), d = (ST.pjDel || {})[key] || {};
        ST.pjDel = ST.pjDel || {}; delete ST.pjDel[key];
        pjPushHist({ key: key, name: d.name || key, kind: '되돌림', chg: [{ f: 'status', from: '삭제', to: '복원' }] });
        save(); planView();
      });
    });
  }
  /* 수정 저장 — 바뀐 칸만 남깁니다(수정 우선 병합). 원본과 같아진 칸은 수정 기록에서 뺍니다. */
  function pjSaveEdit(key, vals, silent) {
    var cur = pjGet(key); if (!cur) return;
    var base = null;
    (PJSRC.projects || []).forEach(function (o) { if (o.key === key) base = o; });
    (ST.pjNew || []).forEach(function (n) { if (n.key === key) base = n; });
    base = base || {};
    ST.pjEdit = ST.pjEdit || {};
    var e = ST.pjEdit[key] || { f: {} };
    var chg = [];
    PJF.forEach(function (f) {
      if (!(f in vals)) return;
      var nv = String(vals[f] == null ? '' : vals[f]);
      var ov = String(cur[f] == null ? '' : cur[f]);
      if (nv === ov) return;
      chg.push({ f: f, from: ov, to: nv });
      if (String(base[f] == null ? '' : base[f]) === nv) delete e.f[f];
      else e.f[f] = nv;
    });
    if (Object.keys(e.f).length) { e.at = nowStr(); e.d = todayStr(); ST.pjEdit[key] = e; }
    else delete ST.pjEdit[key];
    if (chg.length) pjPushHist({ key: key, name: cur.name, kind: '수정', chg: chg });
    else if (!silent) window.alert('바뀐 칸이 없습니다.');
    save();
  }

  /* ── 2027 사업계획 — 제자리 편집 공통 헬퍼 (2026-12-24 지시) ─────────────────
     화면에서 고친 값은 이 브라우저에만 저장합니다: ST.eo[키] = 값(문자열).
     · 원래 값과 같아지면 키를 지웁니다(기본값 복원 = ST.eo 비우기).
     · 키 — 수익표·Opportunity·프로젝트 스테이터스 공용 딜: deal:<id>:<field>
             항목 상세: plan:<id>:<field> · 진행 기록: pnote:<id>:<i>:t|d
             덱 대조: dkp:<gi>:<ri>:<f> · dka:<i>:<f> · dkc:<i>:<f> · dkm:<i>:<f> · dkptot:<f>
             On-going 가능성: pj:<key>:poss
     · contenteditable 칸은 focusout 때, select·date 는 change 때 저장합니다(아래 위임 핸들러). */
  function eoStore() { ST.eo = ST.eo || {}; return ST.eo; }
  function eoHas(key) { var s = ST.eo || {}; return Object.prototype.hasOwnProperty.call(s, key); }
  function eoDef(v) { return v == null ? '' : String(v); }
  function eoGet(key, dflt) { var s = ST.eo || {}; return Object.prototype.hasOwnProperty.call(s, key) ? eoDef(s[key]) : eoDef(dflt); }
  function eoPrefixCount(pfx) { var s = ST.eo || {}, n = 0; Object.keys(s).forEach(function (k) { if (k.indexOf(pfx) === 0) n++; }); return n; }
  function eoSet(key, val, dflt) {
    var s = eoStore(), nv = eoDef(val), dv = eoDef(dflt);
    if (nv === dv) delete s[key]; else s[key] = nv;
    save();
  }
  function eoKeyPrefix(key) { var i = String(key || '').lastIndexOf(':'); return i > 0 ? key.slice(0, i + 1) : ''; }
  function edHTML(key, dflt, cls) {
    var cur = eoGet(key, dflt), on = eoHas(key) && cur !== eoDef(dflt);
    return '<span class="ed ' + (cls || '') + (on ? ' ed-on' : '') + '" contenteditable="true" spellcheck="false"' +
      ' data-eo="' + esc(key) + '" data-ed="' + esc(eoDef(dflt)) + '">' + esc(cur) + '</span>';
  }
  function edMulti(key, dflt, cls) {
    var cur = eoGet(key, dflt), on = eoHas(key) && cur !== eoDef(dflt);
    return '<span class="ed ed-multi ' + (cls || '') + (on ? ' ed-on' : '') + '" contenteditable="true" spellcheck="false" data-ed-multi="1"' +
      ' data-eo="' + esc(key) + '" data-ed="' + esc(eoDef(dflt)) + '">' + esc(cur) + '</span>';
  }
  function edRowBadge(pfx) {
    return '<span class="badge b-hold edmod' + (eoPrefixCount(pfx) ? '' : ' hid') + '" data-edbadge="' + esc(pfx) + '">수정됨</span>';
  }
  function edRowSync(pfx) {
    var n = eoPrefixCount(pfx);
    document.querySelectorAll('[data-edbadge]').forEach(function (b) {
      if (b.getAttribute('data-edbadge') === pfx) b.classList.toggle('hid', !n);
    });
  }
  function edTextOf(el) {
    var s = String(el.innerText != null ? el.innerText : el.textContent || '');
    s = s.replace(/\u00a0/g, ' ');
    if (el.getAttribute('data-ed-multi') === '1') return s.replace(/\r/g, '').replace(/^\s+|\s+$/g, '');
    return s.replace(/\s*\n\s*/g, ' ').replace(/^\s+|\s+$/g, '');
  }
  function edMirrorSync(key, val) {
    document.querySelectorAll('[data-edmirror]').forEach(function (el) {
      if (el.getAttribute('data-edmirror') === key) el.textContent = val;
    });
  }
  function possSelect(key, cur, dflt, cls) {
    cur = cur == null ? '' : String(cur);
    var opts = ['상', '중', '하', '—'];
    if (opts.indexOf(cur) < 0) opts.unshift(cur);
    return '<select class="poss-sel ' + (cls || '') + '" data-eosel="' + esc(key) + '" data-ed="' + esc(eoDef(dflt)) + '" title="가능성">' +
      opts.map(function (o) { return '<option value="' + esc(o) + '"' + (o === cur ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
  }

  /* ── 2027 수익·손익 — 프로젝트별 「NAI 전체 수익 → 가져오는 비율 → CM팀 수익」 (2026-12-24 지시) ──
     원 사업계획 덱(2026-12-22) 3·5쪽 구조 — 딜마다 NAI 전체 수익(기본수수료)에 비율을 곱해 CM팀 수익(수익인식)이 됩니다.
     · 프로젝트(딜) 마스터 PL_DEALS — 덱 5쪽 파이프라인 15건 + 덱 6쪽 추가 파이프라인 5건.
       같은 딜 기록을 아래 Opportunity (발굴 중) 목록도 같이 씁니다.
     · nai = NAI 전체 수익(억) · ratio = 가져오는 비율(%) · cm = 직접 입력(비우면 자동 = nai × ratio ÷ 100)
     · 추가 행 ST.plRows[id] · 삭제 ST.dealDel[id] · 합계 직접입력 ST.plTotals{nai,ratio,cm}
     · 비용·손익 2행은 기존 ST.plAmt[nai|cm]{cost,pnl,src,d,at} 그대로 — 수익 칸은 위 합계에서 자동. */
  var PL_DEALS = [
    { id: 'd1', grp: '진행 중', deal: '청담빌딩 매각', partner: '', poss: '하', nai: '2.0', ratio: '100', note: "마케팅 진행 중 · 용역기간 '27.06.30까지 연장", spec: '', fee: '2.0억', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd2', grp: '진행 중', deal: '호텔 카푸치노 · 용인 연수원부지 매각', partner: '/w 조형래 전무', poss: '상', nai: '4.0', ratio: '100', note: '12/20 SPA 예정 · 1월 중 거래종결 예정', spec: '', fee: '4.0억', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd3', grp: '진행 중', deal: '분당 이노베이션센터 매각자문', partner: '', poss: '하', nai: '2.0', ratio: '100', note: '마케팅 진행 중', spec: '', fee: '2.0억', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd4', grp: '신규 수임', deal: '종로플레이스 매각자문 (캐피탈랜드투자운용)', partner: '', poss: '상', nai: '2.4', ratio: '100', note: '12/4 제안서 PT 완료', spec: '', fee: '2.4억', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd5', grp: '신규 수임', deal: '부산 와이즈파크 매각자문', partner: '/w 최은미 이사', poss: '하', nai: '3.2', ratio: '50', note: '수익인식 50% · 수수료 정정(2026-12-24 사용자 확인) — 최소 650억 가정 650억×0.5%=3.25억 → 3.2억. 요율: 670억 미만 0.5% · 670~700억 이하 0.6% · 700억 초과 0.7% (670억 4.02억 · 680억 4.08억 · 700억 4.2억 / 수익인식 50%: 2.01 · 2.04 · 2.1억). 덱 5쪽 원문 1.5억 · 0.75억', spec: '', fee: '3.2억', kind: '', src: '덱 5쪽 · 수수료 정정 2026-12-24', d: '2026-12-24' },
    { id: 'd6', grp: '신규 수임', deal: '김포 KMTC 물류센터 매각자문', partner: '/w 김헌수 팀장', poss: '중', nai: '1.0', ratio: '40', note: '자문사 선정 완료 · 수익인식 40%', spec: '', fee: '1.0억', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd7', grp: '신규 수임', deal: '용산 포르쉐타워 매각·임대자문', partner: '/w 최은미 이사', poss: '하', nai: '', ratio: '', note: '선마케팅 후 협의', spec: '', fee: '협의', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd8', grp: '발굴 중', deal: '명동 호텔 개발 투자유치', partner: '', poss: '중', nai: '', ratio: '', note: '인허가·국공유지 매입 이슈 처리 후 진행', spec: '', fee: '미정', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd9', grp: '발굴 중', deal: '천안 물류센터 개발부지 매각', partner: '', poss: '하', nai: '', ratio: '', note: '선마케팅 후 자문계약', spec: '', fee: '미정', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd10', grp: '발굴 중', deal: '일본 골프장 매각·매입자문', partner: 'st골프 심재훈 대표 · 소노인터내셔널아시아', poss: '중', nai: '', ratio: '', note: 'st골프 심재훈 대표 · 소노인터내셔널아시아', spec: '', fee: '미정', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd11', grp: '발굴 중', deal: '양평동 오피스 매입·매각자문', partner: '/w 홍석현 이사', poss: '중', nai: '', ratio: '', note: '발굴 단계', spec: '', fee: '미정', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd12', grp: '발굴 중', deal: '이천 설성 물류센터 매각자문', partner: '', poss: '하', nai: '', ratio: '', note: "'27 자문사 선정 예정 · 사전 마케팅 후 참여 결정", spec: '', fee: '미정', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd13', grp: '발굴 중', deal: '포항MBC 매각자문', partner: '', poss: '하', nai: '', ratio: '', note: '현금 매각 단일안 정리 완료', spec: '', fee: '미정', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd14', grp: '발굴 중', deal: '광희동 부지 HBU컨설팅·매각자문', partner: '/w 딜로이트 강동남 상무', poss: '중', nai: '', ratio: '', note: 'RFP 작성 지원 중 · 1월 중 예상', spec: '', fee: '미정', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd15', grp: '발굴 중', deal: '삼성·대치 부동산 매각자문', partner: '/w 바른법무법인', poss: '중', nai: '', ratio: '', note: '매각자문', spec: '', fee: '미정', kind: '', src: '덱 5쪽', d: '2026-12-22' },
    { id: 'd16', grp: '신규 후보', deal: '양산공장(DC) 매각자문 (삼양패키징)', partner: '', poss: '—', nai: '', ratio: '', note: '매수인 롱리스트 44곳 · 한전 사전문의 · 익명 티저 (12/18)', spec: '경남 양산 북정동 872-1 외 2필지 · 대지 6,779평 · 연면적 3,285평 · 매도 희망 169억 원 · 154kV 20~30MW DC 전환 검토', fee: '미정', kind: 'DC', src: '덱 6쪽', d: '2026-12-22' },
    { id: 'd17', grp: '신규 후보', deal: '용산 오피스 선매각(임차)자문 (블리츠자산운용)', partner: '', poss: '—', nai: '', ratio: '', note: '특계7·8 투자 IM 작성 완료 (12/18)', spec: '용산 전자상가 특별계획구역 7 · 연면적 8,873평 · 업무 7,776평 선임차 · 특별계획구역 8 · 연면적 47,006평 · 2031.05 준공 목표', fee: '미정', kind: '오피스', src: '덱 6쪽', d: '2026-12-22' },
    { id: 'd18', grp: '신규 후보', deal: '물류센터(부지) 인수자문 (V사) (베스타스자산운용)', partner: '', poss: '—', nai: '', ratio: '', note: '12/16 미팅 · 신축 수지·역산 매입가 분석 (12/17)', spec: '용인·오산·화성·수원 3만 평급 물류센터 · 후보 5건 · 개발·매입 후 리모델링 인수 검토', fee: '미정', kind: '물류', src: '덱 6쪽', d: '2026-12-22' },
    { id: 'd19', grp: '신규 후보', deal: '센터플레이스 매각자문 (HL리츠운용)', partner: '', poss: '—', nai: '', ratio: '', note: 'NAI·젠스타메이트 컨소시엄 예정', spec: '서울 중구 다동 155 · 연면적 42,541.7㎡(12,869평) · 운용면적 32,718㎡(9,897평) · 매입가 2,513억 원 · 리츠 만기 2027.3Q', fee: '미정', kind: '오피스', src: '덱 6쪽', d: '2026-12-22' },
    { id: 'd20', grp: '신규 후보', deal: '라스트마일 물류센터 부지 거래자문 (쿠팡 CLS · KB자산운용)', partner: '', poss: '—', nai: '', ratio: '', note: '시흥 정왕동 1256(A안 7,000평) 1순위 · 12/17 KB운용 미팅', spec: '수도권 4개 권역(안양·시흥·광명·의정부) · 5,000~10,000평급 · 검토 부지 8곳 (라스트마일 5건 · 내부 DB 2건 · 보거스 부천공장)', fee: '미정', kind: '물류', src: '덱 6쪽', d: '2026-12-22' }
  ];
  var PL_GRPS = ['진행 중', '신규 수임', '발굴 중', '신규 후보'];
  var PL_GRP_LAB = { '진행 중': '진행 중', '신규 수임': '신규 수임', '발굴 중': '발굴 중', '신규 후보': '신규 후보' };
  var PL_GRP_CLS = { '진행 중': 'b-run', '신규 수임': 'b-team', '발굴 중': 'b-hold', '신규 후보': 'b-ex' };
  /* ── 2027 딜리스트 배포용 · 내부용 (2026-12-24 지시) ──
     · 배포용(plMode() === 'dist'): 수수료·비율·수익인식·합계·비용손익 같은 내부 숫자와 내부 메모·자본구조·신규 후보 스펙은 싣지 않고
       구분 · 프로젝트(딜) · 가능성 · 배포용 비고 · 근거·출처 · 기준일만 표시. NAI KOREA 워터마크(연한 회색 대각선 반복) + 「PDF로 저장」(A4 가로).
     · 내부용: 기존 표 그대로 + 딜마다 「자본구조」·「배포용 비고」 제자리 편집(deal:<id>:cap · deal:<id>:pn — ST.eo 저장).
     · 초기값은 기존 데이터(note · partner · ratio)에 있는 사실만 옮깁니다 — 없는 딜은 빈칸. 새 사실은 넣지 않습니다. */
  var PL_CAP_DEF = {
    d2: '/w 조형래 전무',
    d5: '수익인식 50% · /w 최은미 이사',
    d6: '수익인식 40% · /w 김헌수 팀장',
    d7: '/w 최은미 이사',
    d10: 'st골프 심재훈 대표 · 소노인터내셔널아시아',
    d11: '/w 홍석현 이사',
    d14: '/w 딜로이트 강동남 상무',
    d15: '/w 바른법무법인',
    d19: 'NAI·젠스타메이트 컨소시엄 예정'
  };
  var PL_PN_DEF = {
    d1: "마케팅 진행 중 · 용역기간 '27.06.30까지 연장",
    d3: '마케팅 진행 중',
    d4: '12/4 제안서 PT 완료',
    d7: '선마케팅 후 협의',
    d9: '선마케팅 후 자문계약',
    d11: '발굴 단계',
    d12: "'27 자문사 선정 예정 · 사전 마케팅 후 참여 결정",
    d13: '현금 매각 단일안 정리 완료',
    d14: 'RFP 작성 지원 중 · 1월 중 예상',
    d15: '매각자문'
  };
  function plCapDef(id) { return PL_CAP_DEF[id] || ''; }
  function plPnDef(id) { return PL_PN_DEF[id] || ''; }
  /* 배포용 / 내부용 — 관리자 기본은 내부용, 팀 열람 모드(isTeam)는 늘 배포용. 선택은 ST.plMode 에 저장. */
  function plMode() { if (isTeam()) return 'dist'; return ST.plMode === 'dist' ? 'dist' : 'int'; }
  function pnlNum(v) {
    var s = String(v == null ? '' : v).replace(/,/g, '').trim();
    if (!s) return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function pnlFmt(n) { return nf.format(Math.round(n * 100) / 100); }
  function plRound(n) { return Math.round(n * 100) / 100; }
  function plBaseOf(id) {
    for (var i = 0; i < PL_DEALS.length; i++) if (PL_DEALS[i].id === id) return PL_DEALS[i];
    return (ST.plRows || {})[id] || null;
  }
  function plIsAdded(id) { return !PL_DEALS.some(function (x) { return x.id === id; }); }
  function plRow(id) {
    var b = plBaseOf(id); if (!b) return null;
    function g(f) { return eoGet('deal:' + id + ':' + f, b[f] == null ? '' : b[f]); }
    return { id: id, added: plIsAdded(id), grp: g('grp'), deal: g('deal'), partner: g('partner'), poss: g('poss'),
      nai: g('nai'), ratio: g('ratio'), cm: g('cm'), note: g('note'), spec: g('spec'), fee: g('fee'), kind: g('kind'), src: g('src'), d: g('d'),
      cap: eoGet('deal:' + id + ':cap', plCapDef(id)), pn: eoGet('deal:' + id + ':pn', plPnDef(id)) };
  }
  function dealsAll() {
    var out = [], del = ST.dealDel || {};
    PL_DEALS.forEach(function (x) { if (!del[x.id]) out.push(plRow(x.id)); });
    Object.keys(ST.plRows || {}).forEach(function (id) { if (!del[id]) { var r = plRow(id); if (r) out.push(r); } });
    var ord = {};
    PL_GRPS.forEach(function (g, i) { ord[g] = i; });
    out.sort(function (a, b) {
      var oa = ord[a.grp] == null ? 9 : ord[a.grp], ob = ord[b.grp] == null ? 9 : ord[b.grp];
      if (oa !== ob) return oa - ob;
      var ai = PL_DEALS.indexOf(plBaseOf(a.id)), bi = PL_DEALS.indexOf(plBaseOf(b.id));
      if (ai < 0 && bi < 0) return 0; if (ai < 0) return 1; if (bi < 0) return -1;
      return ai - bi;
    });
    return out;
  }
  function plCmAuto(r) { var a = pnlNum(r.nai), b = pnlNum(r.ratio); if (a == null || b == null) return null; return plRound(a * b / 100); }
  function plCmVal(r) { var c = pnlNum(r.cm); if (c != null) return c; return plCmAuto(r); }
  function dealTotals() {
    var rows = dealsAll(), nai = 0, cm = 0, rsum = 0, rn = 0, nIn = 0, nBlank = 0;
    var pc = { '상': 0, '중': 0, '하': 0, '—': 0 };
    rows.forEach(function (r) {
      var a = pnlNum(r.nai); if (a != null) { nai += a; nIn++; } else nBlank++;
      var rv = pnlNum(r.ratio); if (rv != null) { rsum += rv; rn++; }
      var c = plCmVal(r); if (c != null) cm += c;
      if (pc[r.poss] != null) pc[r.poss]++;
    });
    return { n: rows.length, nIn: nIn, nBlank: nBlank, nai: plRound(nai), cm: plRound(cm), rsum: plRound(rsum), ravg: rn ? plRound(rsum / rn) : null, rn: rn, pc: pc };
  }
  function plTotGet(k) { var t = ST.plTotals || {}; return t[k] == null ? '' : String(t[k]); }
  function plTotalVal(k) { var T = dealTotals(), ov = pnlNum(plTotGet(k)); return ov != null ? ov : T[k]; }
  function plRatioAutoTxt(T) { return T.rn ? ('합산 ' + pnlFmt(T.rsum) + '% · 평균 ' + pnlFmt(T.ravg) + '%') : '—'; }
  function plNextId() { return 'px' + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100).toString(36); }
  function plGrpSel(id, cur, onlyOpp) {
    var opts = onlyOpp ? ['발굴 중', '신규 후보'] : PL_GRPS;
    if (opts.indexOf(cur) < 0) opts = opts.concat([cur]);
    var base = plBaseOf(id) || {};
    return '<select class="pl-grp-sel" data-eosel="deal:' + esc(id) + ':grp" data-ed="' + esc(base.grp || '') + '" title="구분">' +
      opts.map(function (g) { return '<option value="' + esc(g) + '"' + (g === cur ? ' selected' : '') + '>' + esc(PL_GRP_LAB[g] || g) + '</option>'; }).join('') + '</select>';
  }
  function plRowHTML(r) {
    var cmIn = pnlNum(r.cm), auto = plCmAuto(r);
    var cmShow = cmIn != null ? String(r.cm) : (auto != null ? pnlFmt(auto) : '');
    var cmAuto = cmIn == null ? '1' : '0';
    var pfx = 'deal:' + r.id + ':';
    var b = plBaseOf(r.id) || {};
    return '<tr class="pld-row' + (r.grp === '신규 후보' ? ' pld-extra' : '') + '" data-pldeal="' + esc(r.id) + '" data-edrow="' + esc(pfx) + '">' +
      '<td class="pl-grp">' + plGrpSel(r.id, r.grp, false) + '</td>' +
      '<td class="nm">' + edHTML(pfx + 'deal', b.deal || '', 'ed-nm') +
        (r.added ? ' <span class="badge b-team">추가</span>' : '') + ' ' + edRowBadge(pfx) +
        '<span class="pl-sub">' + edMulti(pfx + 'note', b.note || '', 'ed-note') + '</span>' +
        '<span class="pl-sub pl-cap"><span class="pl-cap-l">자본구조</span>' + edMulti(pfx + 'cap', plCapDef(r.id), 'ed-cap') + '</span>' +
        '<span class="pl-sub pl-pnline"><span class="pl-pn-l">배포용 비고</span>' + edMulti(pfx + 'pn', plPnDef(r.id), 'ed-pn') + '</span></td>' +
      '<td class="num"><input type="text" class="pl-nai" inputmode="decimal" value="' + esc(r.nai) + '" placeholder="미정"></td>' +
      '<td class="num"><input type="text" class="pl-ratio" inputmode="decimal" value="' + esc(r.ratio) + '" placeholder="%"></td>' +
      '<td class="num"><input type="text" class="pl-cm" inputmode="decimal" data-auto="' + cmAuto + '" value="' + esc(cmShow) + '" placeholder="자동">' +
        '<span class="pl-auto">' + (cmIn == null ? (auto != null ? '자동 ' + pnlFmt(auto) + '억' : '자동') : '직접 입력') + '</span></td>' +
      '<td class="pl-poss">' + possSelect(pfx + 'poss', r.poss, b.poss || '', '') + '</td>' +
      '<td>' + edHTML(pfx + 'src', b.src || '', 'ed-src') + '</td>' +
      '<td><input type="date" class="pl-d" data-edate="' + esc(pfx + 'd') + '" data-ed="' + esc(b.d || '') + '" value="' + esc(r.d) + '"></td>' +
      '<td class="pinc"><button class="btn sm" type="button" data-dsave="' + esc(r.id) + '">저장</button>' +
        '<button class="btn sm" type="button" data-ddel="' + esc(r.id) + '">삭제</button></td></tr>';
  }
  function plTotalsHTML() {
    var T = dealTotals();
    var ovN = pnlNum(plTotGet('nai')), ovC = pnlNum(plTotGet('cm')), ovR = plTotGet('ratio');
    var naiShow = ovN != null ? String(ovN) : pnlFmt(T.nai);
    var cmShow = ovC != null ? String(ovC) : pnlFmt(T.cm);
    var rShow = ovR || plRatioAutoTxt(T);
    return '<tr class="tot pl-totrow" id="plTotals">' +
      '<td><b>합계</b></td>' +
      '<td class="nm">' + lang(T.n) + '건 <span class="sub">금액 입력 ' + lang(T.nIn) + '건 · 금액 미정 ' + lang(T.nBlank) + '건</span></td>' +
      '<td class="num"><input type="text" id="plTotNai" class="pl-tot" data-auto="' + (ovN == null ? '1' : '0') + '" value="' + esc(naiShow) + '" title="기본수수료(NAI 전체 수익) 합계 — 직접 입력하면 그 값 우선, 비우면 자동"></td>' +
      '<td class="num"><input type="text" id="plTotRatio" class="pl-tot pl-tot-ratio" data-auto="' + (ovR ? '0' : '1') + '" value="' + esc(rShow) + '" title="가져오는 비율 합산·평균 — 직접 입력하면 그 값 우선, 비우면 자동"></td>' +
      '<td class="num"><input type="text" id="plTotCm" class="pl-tot" data-auto="' + (ovC == null ? '1' : '0') + '" value="' + esc(cmShow) + '" title="수익인식(CM팀 수익) 합계 — 직접 입력하면 그 값 우선, 비우면 자동"></td>' +
      '<td class="pl-tot-poss">상 ' + lang(T.pc['상']) + ' · 중 ' + lang(T.pc['중']) + ' · 하 ' + lang(T.pc['하']) + (T.pc['—'] ? ' · — ' + lang(T.pc['—']) : '') + '</td>' +
      '<td colspan="2" class="mut pl-tot-note">합계 칸도 직접 고칠 수 있습니다(비우면 자동)</td>' +
      '<td class="pinc"><button class="btn sm" type="button" data-pltsave="1">합계 저장</button></td></tr>';
  }
  function plTableHTML(rows) {
    var h = '<div class="tablewrap pnlwrap"><table class="fin pnl pldt"><thead><tr>' +
      '<th>구분</th><th>프로젝트(딜)</th><th class="num">기본수수료(억)<span class="th2">NAI 전체 수익</span></th><th class="num">가져오는 비율(%)</th>' +
      '<th class="num">수익인식(억)<span class="th2">CM팀 수익</span></th><th>가능성</th><th>근거·출처</th><th>기준일</th><th class="pinc"></th></tr></thead><tbody>' +
      rows.map(plRowHTML).join('') +
      (rows.length ? '' : '<tr><td colspan="9" class="empty">표시할 프로젝트가 없습니다 — 「＋ 프로젝트 추가」로 더하거나 「기본값 복원」으로 되돌리십시오.</td></tr>') +
      '</tbody></table></div>';
    return h;
  }
  function plAddFormHTML(mode) {
    if (!ST.plForm || (mode === 'opp' ? ST.plForm !== 'opp' : ST.plForm === 'opp')) return '';
    var grps = mode === 'opp' ? ['발굴 중', '신규 후보'] : PL_GRPS;
    return '<div class="dsec2 pl-addform" id="plAddForm"><h4>＋ ' + (mode === 'opp' ? 'Opportunity 추가' : '프로젝트 추가') +
      ' <span class="sub2">추가하면 수익표와 합계에 바로 반영됩니다 — 구분을 「발굴 중」·「신규 후보」로 고르면 Opportunity 목록에도 함께 나옵니다</span></h4>' +
      '<div class="salegrid">' +
      '<label class="fld"><span>프로젝트(딜)명 *</span><input type="text" id="plAddName" placeholder="예: ○○빌딩 매각자문"></label>' +
      '<label class="fld"><span>구분</span><select id="plAddGrp">' + grps.map(function (g) { return '<option value="' + esc(g) + '">' + esc(PL_GRP_LAB[g]) + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld"><span>기본수수료(억) = NAI 전체 수익</span><input type="text" id="plAddNai" inputmode="decimal" placeholder="미정이면 비움"></label>' +
      '<label class="fld"><span>가져오는 비율(%)</span><input type="text" id="plAddRatio" inputmode="decimal" placeholder="예: 50"></label>' +
      '<label class="fld"><span>수익인식(억) = CM팀 수익</span><input type="text" id="plAddCm" inputmode="decimal" placeholder="비우면 자동"></label>' +
      '<label class="fld"><span>가능성</span><select id="plAddPoss"><option>—</option><option>상</option><option>중</option><option>하</option></select></label>' +
      '<label class="fld"><span>협업·파트너</span><input type="text" id="plAddPartner" placeholder="예: /w ○○ 이사"></label>' +
      '<label class="fld"><span>근거·출처</span><input type="text" id="plAddSrc" placeholder="예: 직접 발굴"></label>' +
      '<label class="fld"><span>기준일</span><input type="date" id="plAddD" value="' + esc(todayStr()) + '"></label>' +
      '<label class="fld wide"><span>비고</span><input type="text" id="plAddNote" placeholder="진행 상태·비고"></label>' +
      '</div><div class="tools"><button class="btn" type="button" data-pladdsave="' + esc(mode || 'pl') + '">추가 저장</button>' +
      '<button class="btn sm" type="button" data-pladdcancel="1">취소</button>' +
      '<span class="cnt">' + (mode === 'opp' ? '발굴 중 13건 목록과 수익표에 같은 딜로 들어갑니다.' : '수익표·Opportunity 목록이 같은 딜 기록을 씁니다.') + '</span></div></div>';
  }
  function plTotTableHTML() {
    return '<div class="tablewrap pnlwrap pl-tottwrap"><table class="fin pnl pldt pl-tottbl"><thead><tr>' +
      '<th>구분</th><th>프로젝트(딜)</th><th class="num">기본수수료(억)<span class="th2">NAI 전체 수익</span></th><th class="num">가져오는 비율(%)</th>' +
      '<th class="num">수익인식(억)<span class="th2">CM팀 수익</span></th><th>가능성</th><th>근거·출처</th><th>기준일</th><th class="pinc"></th></tr></thead><tbody>' +
      plTotalsHTML() + '</tbody></table></div>';
  }
  /* 덱 4·5쪽 원문 합계(기본수수료 12.9억 · 수익인식 11.55억)와 사이트 합계의 차이 — 와이즈파크 수수료 정정분. */
  function pnlDeckNoteHTML(T) {
    var dn = 12.9, dc = 11.55;
    var dN = plRound(T.nai - dn), dC = plRound(T.cm - dc);
    function sg(x) { return (x > 0 ? '+' : '') + pnlFmt(x); }
    return '<p class="kv-note" id="pnlDeckNote"><b>12-18 덱 4·5쪽 원문과의 차이</b> — 덱 합계: 기본수수료 12.9억 · 수익인식 11.55억 · 가능성 상 2건 6.4억 / 중 6건 1.0억 / 하 7건 5.5억 · 마케팅 8.0억(62%) · 신규 수임 4.9억. ' +
      '이 표 합계는 부산 와이즈파크 수수료를 사용자 정정(2026-12-24)으로 반영한 값입니다 — 기본수수료 <b>' + pnlFmt(T.nai) + '억</b> · 수익인식 <b>' + pnlFmt(T.cm) + '억</b> (덱 합계와 차이 ' + sg(dN) + '억 / ' + sg(dC) + '억, 와이즈파크분). ' +
      '와이즈파크 요율(사용자 확인): 670억 미만 0.5% · 670~700억 이하 0.6% · 700억 초과 0.7% — 최소 650억 가정 650억×0.5%=3.25억 → <b>3.2억</b>(수익인식 50% <b>1.6억</b>), 참고 670억 4.02억 · 680억 4.08억 · 700억 4.2억(수익인식 50%: 2.01 · 2.04 · 2.1억). 덱 5쪽 원문은 1.5억 · 0.75억. 금액 칸을 고치고 저장하면 합계와 이 차이가 다시 계산됩니다.</p>';
  }
  function pnlBlockHTML() {
    var rows = dealsAll();
    var main = rows.filter(function (r) { return r.grp !== '신규 후보'; });
    var extra = rows.filter(function (r) { return r.grp === '신규 후보'; });
    var T = dealTotals();
    var h = '<div class="dsec" id="pnlsec"><h3>2027 수익·손익 <span class="sub2">프로젝트별 — 기본수수료(NAI 전체 수익) × 가져오는 비율 = 수익인식(CM팀 수익, 자동) · 덱 5쪽 「기본수수료 / 수익인식」과 같은 기준(부산 와이즈파크만 12-24 정정 반영)</span></h3>' +
      plModeBarHTML() +
      '<div class="tools pnl-tools">' +
      '<button class="btn sm" type="button" data-pladd="1">＋ 프로젝트 추가</button>' +
      '<button class="btn sm" type="button" data-plexport="1">CSV 내보내기</button>' +
      '<button class="btn sm" type="button" data-plreset="1">기본값 복원</button>' +
      '<span class="cnt">프로젝트 ' + lang(T.n) + '건 · 금액 입력 ' + lang(T.nIn) + '건 · 금액 미정 ' + lang(T.nBlank) + '건 — 기본수수료(NAI 전체 수익)나 비율을 바꾸면 수익인식(CM팀 수익)·합계가 바로 다시 계산됩니다.</span></div>' +
      plAddFormHTML('pl') +
      '<div class="dsec2"><h4>파이프라인 프로젝트 — 덱 5쪽 15건 ' + (main.length !== 15 ? '<span class="sub2">현재 ' + lang(main.length) + '건</span>' : '') + '</h4>' +
      plTableHTML(main) + '</div>' +
      plTotTableHTML() + pnlDeckNoteHTML(T);
    if (extra.length) {
      h += '<div class="dsec2"><h4>추가 후보 — 덱 6쪽 5건 (금액 미정) <span class="sub2">현재 ' + lang(extra.length) + '건 · 기본 비어 있음</span></h4>' + plTableHTML(extra) + '</div>';
    }
    h += plCostBlockHTML();
    return h + '</div>';
  }
  /* 비용·손익 — 기존 NAI·CM팀 2행(ST.plAmt) 유지. 수익 칸은 위 프로젝트별 표 합계에서 자동. */
  var PNL_ROWS = [
    { k: 'nai', lab: 'NAI', sub: '기본수수료(NAI 전체 수익) 합계 기준' },
    { k: 'cm', lab: 'CM팀', sub: 'Capital Markets · 수익인식(CM팀 수익) 합계 기준' }
  ];
  function plCostBlockHTML() {
    var A = ST.plAmt || {}, sum = 0, nIn = 0;
    var h = '<div class="dsec2 pl-costblk" id="plcost"><h4>비용·손익 — NAI · CM팀 2행 <span class="sub2">수익은 위 프로젝트별 표 합계에서 자동 · 비용·손익은 확인된 것만 기입</span></h4>' +
      '<div class="tablewrap"><table class="fin pnl"><thead><tr><th>구분</th><th class="num">수익(억)</th><th class="num">비용(억)</th><th class="num">손익(억)</th>' +
      '<th>근거·출처</th><th>기준일</th><th class="pin"></th></tr></thead><tbody>';
    PNL_ROWS.forEach(function (r) {
      var a = A[r.k] || {};
      var rv = plTotalVal(r.k);
      var cs = pnlNum(a.cost);
      var auto = cs != null ? plRound(rv - cs) : null;
      var v = pnlNum(a.pnl); if (v == null) v = auto;
      if (v != null) { sum += v; nIn++; }
      h += '<tr class="plamt-row" id="plamt-' + esc(r.k) + '"><td class="nm"><b>' + esc(r.lab) + '</b><span class="sub">' + esc(r.sub) + '</span></td>' +
        '<td class="num"><span class="pl-revro" id="plrev-' + esc(r.k) + '">' + pnlFmt(rv) + '</span></td>' +
        '<td class="num"><input type="text" class="pl-cost" inputmode="decimal" value="' + esc(a.cost || '') + '" placeholder="미기입"></td>' +
        '<td class="num"><input type="text" class="pl-pnl" inputmode="decimal" value="' + esc(a.pnl || '') + '" placeholder="' + (auto != null ? '자동 ' + pnlFmt(auto) + '억' : '자동') + '">' +
        (auto != null && pnlNum(a.pnl) == null ? '<span class="pl-auto">계산 ' + pnlFmt(auto) + '억 (자동)</span>' : '') + '</td>' +
        '<td><input type="text" class="pl-src" value="' + esc(a.src || '') + '" placeholder="근거·출처"></td>' +
        '<td><input type="date" class="pl-d" value="' + esc(a.d || '') + '"></td>' +
        '<td class="pinc"><button class="btn sm" type="button" data-plamt="' + esc(r.k) + '">저장</button>' +
        (a.at ? '<span class="pl-at">' + esc(a.at) + '</span>' : '') + '</td></tr>';
    });
    h += '</tbody></table></div>' +
      '<div class="pnlsum" id="pnlPnlSum"><span class="k">손익 합계</span>' +
      (nIn ? '<b>' + pnlFmt(sum) + '억</b><span class="sub2">2행 중 ' + lang(nIn) + '행 입력</span>' : '<b>미기입</b><span class="sub2">두 행 모두 손익 미기입</span>') +
      '</div>' +
      '<p class="kv-note">손익 칸을 비우면 수익−비용으로 자동 계산하고, 직접 입력하면 그 값이 우선합니다. 수익 칸은 위 프로젝트별 표의 합계(기본수수료 · 수익인식, 직접 입력한 합계가 있으면 그 값)를 씁니다. 금액은 확인된 것만 넣습니다(추정 금지).</p></div>';
    return h;
  }
  function plLiveRecalc() {
    /* 표 입력칸을 고칠 때마다 CM팀 수익(자동)·합계·비용표의 수익을 바로 다시 계산합니다. */
    var rows = document.querySelectorAll('#pnlsec tr[data-pldeal]');
    var nai = 0, cm = 0, rsum = 0, rn = 0;
    Array.prototype.forEach.call(rows, function (tr) {
      var aEl = tr.querySelector('.pl-nai'), rEl = tr.querySelector('.pl-ratio'), cEl = tr.querySelector('.pl-cm');
      if (!aEl || !rEl || !cEl) return;
      var a = pnlNum(aEl.value), r = pnlNum(rEl.value), cAuto = cEl.getAttribute('data-auto') !== '0';
      var c = cAuto ? ((a != null && r != null) ? plRound(a * r / 100) : null) : pnlNum(cEl.value);
      if (cAuto) cEl.value = c == null ? '' : pnlFmt(c);
      var hint = tr.querySelector('.pl-auto');
      if (hint) hint.textContent = cAuto ? (c != null ? '자동 ' + pnlFmt(c) + '억' : '자동') : '직접 입력';
      if (a != null) nai += a;
      if (r != null) { rsum += r; rn++; }
      if (c != null) cm += c;
    });
    nai = plRound(nai); cm = plRound(cm); rsum = plRound(rsum);
    var tN = document.getElementById('plTotNai'), tR = document.getElementById('plTotRatio'), tC = document.getElementById('plTotCm');
    if (tN && tN.getAttribute('data-auto') !== '0') tN.value = pnlFmt(nai);
    if (tR && tR.getAttribute('data-auto') !== '0') tR.value = rn ? ('합산 ' + pnlFmt(rsum) + '% · 평균 ' + pnlFmt(plRound(rsum / rn)) + '%') : '—';
    if (tC && tC.getAttribute('data-auto') !== '0') tC.value = pnlFmt(cm);
    var rN = document.getElementById('plrev-nai'), rC = document.getElementById('plrev-cm');
    if (rN && tN && tN.getAttribute('data-auto') !== '0') rN.textContent = tN.value;
    if (rC && tC && tC.getAttribute('data-auto') !== '0') rC.textContent = tC.value;
  }
  function plSyncNums(id, fromRow) {
    /* 같은 딜이 수익표와 Opportunity 목록에 함께 있을 때 입력칸 값을 서로 맞춥니다. */
    var rows = document.querySelectorAll('[data-pldeal="' + id + '"], [data-pldeal2="' + id + '"]');
    Array.prototype.forEach.call(rows, function (tr) {
      if (tr === fromRow) return;
      ['pl-nai', 'pl-ratio', 'pl-cm'].forEach(function (cl) {
        var s = fromRow.querySelector('.' + cl), d = tr.querySelector('.' + cl);
        if (!s || !d) return;
        d.value = s.value;
        if (cl === 'pl-cm') d.setAttribute('data-auto', s.getAttribute('data-auto') === '0' ? '0' : '1');
      });
    });
  }
  function plSaveRow(id, rowEl) {
    var b = plBaseOf(id) || {};
    var tr = rowEl || document.querySelector('tr[data-pldeal="' + id + '"]') || document.querySelector('tr[data-pldeal2="' + id + '"]');
    if (!tr) return;
    var nEl = tr.querySelector('.pl-nai'), rEl = tr.querySelector('.pl-ratio'), cEl = tr.querySelector('.pl-cm');
    if (nEl) eoSet('deal:' + id + ':nai', nEl.value.trim(), b.nai || '');
    if (rEl) eoSet('deal:' + id + ':ratio', rEl.value.trim(), b.ratio || '');
    if (cEl) { var auto = cEl.getAttribute('data-auto') !== '0'; eoSet('deal:' + id + ':cm', auto ? '' : cEl.value.trim(), b.cm || ''); }
    var dEl = tr.querySelector('.pl-d');
    if (dEl) eoSet('deal:' + id + ':d', dEl.value, b.d || '');
    save();
  }
  function plExportCsv() {
    var rows = dealsAll();
    function q(s) { s = String(s == null ? '' : s).replace(/"/g, '""'); return '"' + s + '"'; }
    var lines = [['구분', '프로젝트(딜)', '기본수수료(억)=NAI 전체 수익', '가져오는 비율(%)', '수익인식(억)=CM팀 수익', '가능성', '근거·출처', '기준일'].map(q).join(',')];
    rows.forEach(function (r) {
      var a = pnlNum(r.nai), ra = pnlNum(r.ratio), c = plCmVal(r);
      lines.push([r.grp, r.deal, a == null ? '' : a, ra == null ? '' : ra, c == null ? '' : c, r.poss, r.src, r.d].map(q).join(','));
    });
    var T = dealTotals();
    lines.push(['합계', '', plTotalVal('nai'), plTotGet('ratio') || plRatioAutoTxt(T), plTotalVal('cm'), '', '', ''].map(q).join(','));
    var A = ST.plAmt || {};
    PNL_ROWS.forEach(function (r) {
      var a = A[r.k] || {};
      lines.push([r.lab + ' 비용·손익', '', plTotalVal(r.k), '', pnlNum(a.cost) == null ? '' : a.cost, pnlNum(a.pnl) == null ? '' : a.pnl, a.src || '', a.d || ''].map(q).join(','));
    });
    try {
      var blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var aEl = document.createElement('a'); aEl.href = url; aEl.download = '캐마_2027_수익손익.csv';
      document.body.appendChild(aEl); aEl.click(); document.body.removeChild(aEl);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    } catch (e) { window.alert('CSV 내보내기에 실패했습니다: ' + e.message); }
  }
  function planResetAll() {
    if (!window.confirm('2027 사업계획 탭에서 수정·추가·삭제한 내용을 모두 지우고 기본값(덱 기준)으로 되돌립니다.\n활동·미팅·진행 기록은 그대로 둡니다. 계속할까요?')) return;
    ST.eo = {}; ST.plRows = {}; ST.dealDel = {}; ST.plTotals = {}; ST.plForm = null; ST.plAmt = {};
    ST.planSt = {}; ST.planPartner = {}; ST.planAmt = {}; ST.planOwner = {}; ST.planDel = {};
    ST.pjEdit = {}; ST.pjNew = []; ST.pjDel = {}; ST.pjScope = 'all'; ST.pjF = {}; ST.pjForm = null; ST.pjStatusPick = '';
    save(); planView();
  }

  /* ── 2027 사업계획 덱 대조 — 2027_사업계획_팀워크샵_20261222.pptx (덱 3·4·5·6·8·10쪽) 원문 그대로 ── */
  var DECK_PIPE = [
    { g: '진행 중', rows: [
      { deal: '청담빌딩 매각', partner: '', fee: '2.0억', rev: '2.0억', poss: '하', note: "마케팅 진행 중 · 용역기간 '27.06.30까지 연장" },
      { deal: '호텔 카푸치노 · 용인 연수원부지 매각', partner: '/w 조형래 전무', fee: '4.0억', rev: '4.0억', poss: '상', note: '12/20 SPA 예정 · 1월 중 거래종결 예정' },
      { deal: '분당 이노베이션센터 매각자문', partner: '', fee: '2.0억', rev: '2.0억', poss: '하', note: '마케팅 진행 중' }
    ] },
    { g: '신규 수임', rows: [
      { deal: '종로플레이스 매각자문 (캐피탈랜드투자운용)', partner: '', fee: '2.4억', rev: '2.4억', poss: '상', note: '12/4 제안서 PT 완료' },
      { deal: '부산 와이즈파크 매각자문', partner: '/w 최은미 이사', fee: '1.5억', rev: '0.75억', poss: '하', note: '수익인식 50%' },
      { deal: '김포 KMTC 물류센터 매각자문', partner: '/w 김헌수 팀장', fee: '1.0억', rev: '0.40억', poss: '중', note: '자문사 선정 완료 · 수익인식 40%' },
      { deal: '용산 포르쉐타워 매각·임대자문', partner: '/w 최은미 이사', fee: '협의', rev: '—', poss: '하', note: '선마케팅 후 협의' }
    ] },
    { g: '발굴 중', rows: [
      { deal: '명동 호텔 개발 투자유치', partner: '', fee: '—', rev: '—', poss: '중', note: '인허가·국공유지 매입 이슈 처리 후 진행' },
      { deal: '천안 물류센터 개발부지 매각', partner: '', fee: '—', rev: '—', poss: '하', note: '선마케팅 후 자문계약' },
      { deal: '일본 골프장 매각·매입자문', partner: 'st골프 심재훈 대표 · 소노인터내셔널아시아', fee: '—', rev: '—', poss: '중', note: 'st골프 심재훈 대표 · 소노인터내셔널아시아' },
      { deal: '양평동 오피스 매입·매각자문', partner: '/w 홍석현 이사', fee: '—', rev: '—', poss: '중', note: '발굴 단계' },
      { deal: '이천 설성 물류센터 매각자문', partner: '', fee: '—', rev: '—', poss: '하', note: "'27 자문사 선정 예정 · 사전 마케팅 후 참여 결정" },
      { deal: '포항MBC 매각자문', partner: '', fee: '—', rev: '—', poss: '하', note: '현금 매각 단일안 정리 완료' },
      { deal: '광희동 부지 HBU컨설팅·매각자문', partner: '/w 딜로이트 강동남 상무', fee: '—', rev: '—', poss: '중', note: 'RFP 작성 지원 중 · 1월 중 예상' },
      { deal: '삼성·대치 부동산 매각자문', partner: '/w 바른법무법인', fee: '—', rev: '—', poss: '중', note: '매각자문' }
    ] }
  ];
  var DECK_ADD = [
    { kind: 'DC', deal: '양산공장(DC) 매각자문 (삼양패키징)', spec: '경남 양산 북정동 872-1 외 2필지 · 대지 6,779평 · 연면적 3,285평 · 매도 희망 169억 원 · 154kV 20~30MW DC 전환 검토', note: '매수인 롱리스트 44곳 · 한전 사전문의 · 익명 티저 (12/18)' },
    { kind: '오피스', deal: '용산 오피스 선매각(임차)자문 (블리츠자산운용)', spec: '용산 전자상가 특별계획구역 7 · 연면적 8,873평 · 업무 7,776평 선임차 · 특별계획구역 8 · 연면적 47,006평 · 2031.05 준공 목표', note: '특계7·8 투자 IM 작성 완료 (12/18)' },
    { kind: '물류', deal: '물류센터(부지) 인수자문 (V사) (베스타스자산운용)', spec: '용인·오산·화성·수원 3만 평급 물류센터 · 후보 5건 · 개발·매입 후 리모델링 인수 검토', note: '12/16 미팅 · 신축 수지·역산 매입가 분석 (12/17)' },
    { kind: '오피스', deal: '센터플레이스 매각자문 (HL리츠운용)', spec: '서울 중구 다동 155 · 연면적 42,541.7㎡(12,869평) · 운용면적 32,718㎡(9,897평) · 매입가 2,513억 원 · 리츠 만기 2027.3Q', note: 'NAI·젠스타메이트 컨소시엄 예정' },
    { kind: '물류', deal: '라스트마일 물류센터 부지 거래자문 (쿠팡 CLS · KB자산운용)', spec: '수도권 4개 권역(안양·시흥·광명·의정부) · 5,000~10,000평급 · 검토 부지 8곳 (라스트마일 5건 · 내부 DB 2건 · 보거스 부천공장)', note: '시흥 정왕동 1256(A안 7,000평) 1순위 · 12/17 KB운용 미팅' }
  ];
  /* 탭 항목(분기·이름) vs 덱 8쪽 분기 실행과제·10쪽 TFT */
  var DECK_CMP = [
    { cls: '문구 다름', tab: '1Q · AM 네트워크 접촉 개시 (손일성 상무 합류)', deck: '8쪽 1Q · 손일성 상무 합류 → AM팀 접촉 개시', res: '분기 같음 — 제목을 「AM 네트워크 접촉 개시」로 바꾸고 「손일성 상무 합류」를 괄호로 옮김' },
    { cls: '일치', tab: '1Q · 회사소개서·섹터별 전략 Material 작성', deck: '8쪽 1Q · 회사소개·섹터별 전략 Material 작성', res: '같음(제목에 「서」 한 글자 추가)' },
    { cls: '문구 다름', tab: '1Q · 오피스 예상매물 사전검토', deck: '8쪽 1Q · 오피스 예상매물 사전검토 — 신한L타워·오투타워', res: '분기 같음 — 대상 물건명 제외' },
    { cls: '탭에만 있음', tab: '1Q · 물류 예상매물 사전검토', deck: '— (덱은 2Q 「물류 2만평 이상」)', res: '덱 8쪽 1Q 과제에 없음 — 탭에서 1Q 물류 사전검토 항목을 새로 둠' },
    { cls: '분기 다름', tab: '1Q · 호텔 예상매물 사전검토', deck: '8쪽 2Q · 호텔 — 딜로이트 강동남 상무 협업체계 구축', res: '덱 2Q → 탭 1Q로 앞당김 — 이름을 「호텔 예상매물 사전검토」로 바꾸고 덱의 호텔 항목(p6)을 여기에 통합' },
    { cls: '일치', tab: '1Q · 물류 화주 TFT 출범 · 파일럿 딜 3~5건', deck: '8쪽 1Q · 물류 화주 TFT 출범 · 파일럿 딜 3~5건 (10쪽 TFT 설계)', res: '같음 — 덱 10쪽 TFT 설계(3 Tracks·운영 리듬·로드맵)는 탭 항목 p4 하나에 묶임' },
    { cls: '문구 다름', tab: '2Q · 물류 2만평급 예상매물 사전검토', deck: '8쪽 2Q · 물류 2만평 이상 — 페블스톤 인천 원창동·켄달스퀘어 2~3건 (KPMG 협업)', res: '분기 같음 — 물건명 제외, 「KPMG 협업」은 협업 칸으로 분리' },
    { cls: '문구 다름', tab: '2Q · 데이터센터 지방 포함 177건 선제 수임', deck: '8쪽 2Q · 데이터센터 — 지방 포함 177건 선제 수임 (KPMG 윤승구 상무 · 변전소 736건 제외)', res: '분기 같음 — 괄호의 협업·제외 조건을 협업 칸으로 분리' },
    { cls: '문구 다름', tab: '2Q · 자문사·LP 예상매물 선점', deck: '8쪽 2Q · 자문사·LP와 예상매물 선점 — 연기금·공제회·해외투자사·SI', res: '분기 같음 — 대상(연기금·공제회·해외투자사·SI) 제외' },
    { cls: '일치', tab: '3Q · 진행 딜 클로징 목표 관리 (기본수수료 12.9억 중 클로징분)', deck: '8쪽 3Q · 1·2분기 진행 중인 딜 클로징 목표 — 12.9억 중 클로징분 진척 점검', res: '같음(요약)' },
    { cls: '일치', tab: '4Q · 고객 초청 세미나 · 2028 예상매물 리스트', deck: '8쪽 4Q · 고객사 초청 세미나 — 실시간 매칭 시연·시장 전망 / 2028년 예상매물 리스트 확정', res: '덱 4Q 두 과제를 한 항목으로 묶음' },
    { cls: '문구 다름', tab: '상시 · AI 활용도 제고 — AI와 협업하는 업무 모델', deck: '8쪽 상시 ① · AI 활용도 제고 — 생으로 오래 붙잡지 말고 AI와 협업하는 모델 구축, 검증·체크 병행', res: '같음(요약)' },
    { cls: '문구 다름', tab: '상시 · 관계 활동 — 같은 직급·연배 고객·자문사 정기 만남', deck: '8쪽 상시 ② · 시간을 비우고 같은 직급·연배 고객·자문사와 자주 만나는 관계 활동', res: '같음(요약)' }
  ];
  var DECK_MISS = [
    { q: '1Q', task: '손 상무 출근 후 주요 타겟 리스트 정리', src: '덱 8쪽 1Q' },
    { q: '3Q', task: 'TFT 트랙레코드·데이터 퍼포먼스 점검', src: '덱 8쪽 3Q' },
    { q: '4Q', task: '차년도 수임 목표·인력 배분 확정', src: '덱 8쪽 4Q' },
    { q: '10쪽', task: '물류 화주 TFT 세부 — 화주 전담(TR)·자산·개발 전담(LM/Dev) 3 Tracks, 운영 리듬(주간·월간·분기), 추진 로드맵 3단계', src: '덱 10~11쪽 (탭 p4 항목 하나에 묶임)' }
  ];
  function deckBlockHTML() {
    var h = '<details class="block deckblk" id="deckblk"><summary>2027 파이프라인 — 덱 3·4·5쪽 (15건) · 덱 6쪽 추가 5건 · 덱 대조</summary>' +
      '<p class="kv-note">원문: 2027년 사업계획 팀워크샵 덱(deliverables/2027_사업계획_팀워크샵_20261218.pptx — 12-22 사본은 10·12쪽 TFT 역할 분담·스플릿 초안만 추가) — 덱 3·4·5·6·8·10쪽 셀 값 그대로입니다. 금액 단위는 억 원입니다. <b>단 부산 와이즈파크만은 예외</b> — 2026-12-24 사용자 정정으로 위 「2027 수익·손익」 표는 기본수수료 3.2억 · 수익인식 1.6억을 쓰고, 이 덱 원문 블록에는 덱 5쪽 값(1.5억 · 0.75억)을 그대로 둡니다.</p>';
    /* 1) 파이프라인 15건 */
    h += '<div class="dsec"><h3>파이프라인 15건 — 덱 5쪽 <span class="sub2">진행 중 3 · 신규 수임 4 · 발굴 중 8 · 수수료 계약 7건</span></h3>' +
      '<div class="tablewrap"><table class="fin deckt"><thead><tr><th>구분</th><th>딜</th><th>협업·파트너</th><th class="num">기본수수료</th>' +
      '<th class="num">수익인식</th><th>가능성</th><th>진행 상태·비고</th></tr></thead><tbody>';
    DECK_PIPE.forEach(function (g, gi) {
      g.rows.forEach(function (r, i) {
        var pfx = 'dkp:' + gi + ':' + i + ':';
        var pv = eoGet(pfx + 'poss', r.poss);
        h += '<tr class="pipe-' + esc(g.g) + '" data-edrow="' + esc(pfx) + '">' +
          (i === 0 ? '<td rowspan="' + g.rows.length + '"><b>' + esc(g.g) + '</b><span class="sub">' + lang(g.rows.length) + '건</span></td>' : '') +
          '<td class="nm"><b>' + edHTML(pfx + 'deal', r.deal, 'ed-nm') + '</b> ' + edRowBadge(pfx) + '</td>' +
          '<td>' + edHTML(pfx + 'partner', r.partner || '—', 'ed-partner') + '</td>' +
          '<td class="num">' + edHTML(pfx + 'fee', r.fee, 'ed-sm') + '</td><td class="num">' + edHTML(pfx + 'rev', r.rev, 'ed-sm') + '</td>' +
          '<td class="poss poss-' + esc(pv) + '">' + possSelect(pfx + 'poss', pv, r.poss, '') + '</td>' +
          '<td class="tx st">' + edMulti(pfx + 'note', r.note, 'ed-note') + '</td></tr>';
      });
    });
    h += '<tr class="tot" data-edrow="dkptot:"><td colspan="2"><b>합계</b> — 수수료 계약 7건 (포르쉐타워 금액 미정)</td><td>' + edHTML('dkptot:partner', '—', 'ed-sm') + '</td>' +
      '<td class="num">' + edHTML('dkptot:fee', '12.9억', 'ed-sm') + '</td><td class="num">' + edHTML('dkptot:rev', '11.55억', 'ed-sm') + '</td><td>—</td>' +
      '<td>' + edHTML('dkptot:note', '가능성 상2·중6·하7 · 마케팅 8.0억 · 신규 수임 4.9억', 'ed-note') + ' ' + edRowBadge('dkptot:') + '</td></tr></tbody></table></div>' +
      '<p class="kv-note">시사점(덱 5쪽) — “수수료가 걸린 7건에 인력을 집중하되, 발굴 8건 중 ‘중’ 5건은 1분기 안에 자문계약 전환을 시도한다.” ' +
      '일본 골프장은 덱 5쪽에서 파트너가 비고 칸에 적혀 있어 협업·파트너 칸에도 그대로 옮겨 적었습니다. ' +
      '부산 와이즈파크는 덱 원문 1.5억·0.75억이나, 2026-12-24 사용자 정정(요율: 670억 미만 0.5% · 670~700억 이하 0.6% · 700억 초과 0.7%, 최소 650억 가정 → 3.25억을 3.2억으로 반영)으로 사이트 수익표는 3.2억·1.6억입니다 — 사이트 합계 14.6억·12.4억(덱 합계 12.9억·11.55억 대비 +1.7억·+0.85억).</p></div>';
    /* 2) 발굴 중 8건 — 한 눈에 */
    var cand = DECK_PIPE[2].rows;
    h += '<div class="dsec"><h3>발굴 중 8건 — 덱 5쪽 <span class="sub2">기본수수료·수익인식 미정(—) · 가능성 중 5 · 하 3 · 기본수수료 —</span></h3>' +
      '<div class="tablewrap"><table class="fin deckt"><thead><tr><th>딜</th><th>협업·파트너</th><th>가능성</th><th>진행 상태·비고</th></tr></thead><tbody>';
    cand.forEach(function (r, i) {
      var pfx2 = 'dkp:2:' + i + ':';
      var pv2 = eoGet(pfx2 + 'poss', r.poss);
      h += '<tr data-edrow="' + esc(pfx2) + '"><td class="nm"><b>' + edHTML(pfx2 + 'deal', r.deal, 'ed-nm') + '</b> ' + edRowBadge(pfx2) + '</td><td>' + edHTML(pfx2 + 'partner', r.partner || '—', 'ed-partner') + '</td>' +
        '<td class="poss poss-' + esc(pv2) + '">' + possSelect(pfx2 + 'poss', pv2, r.poss, '') + '</td><td class="tx st">' + edMulti(pfx2 + 'note', r.note, 'ed-note') + '</td></tr>';
    });
    h += '</tbody></table></div><p class="kv-note">이 8건은 탭 13개 항목(p1~p12 · 호텔 사전검토 분리)에 딜 이름이 없습니다 — 덱 대조의 「덱에 있으나 탭에 없는 것」에 이 목록이 그대로 잡힙니다. 프로젝트 스테이터스의 Opportunity (발굴 중) 그룹에도 같은 8건이 들어가 있습니다.</p></div>';
    /* 3) 덱 6쪽 추가 5건 */
    h += '<div class="dsec"><h3>추가 파이프라인 5건 — 덱 6쪽 <span class="sub2">기본수수료·수익인식 미정</span></h3>' +
      '<div class="tablewrap"><table class="fin deckt"><thead><tr><th>구분</th><th>딜</th><th>대상 자산 · 규모</th><th>진행 상태 · 비고</th></tr></thead><tbody>';
    DECK_ADD.forEach(function (r, i) {
      var pfx3 = 'dka:' + i + ':';
      h += '<tr data-edrow="' + esc(pfx3) + '"><td>' + edHTML(pfx3 + 'kind', r.kind, 'ed-sm') + '</td><td class="nm"><b>' + edHTML(pfx3 + 'deal', r.deal, 'ed-nm') + '</b> ' + edRowBadge(pfx3) + '</td>' +
        '<td class="tx">' + edMulti(pfx3 + 'spec', r.spec, 'ed-spec') + '</td><td class="tx st">' + edMulti(pfx3 + 'note', r.note, 'ed-note') + '</td></tr>';
    });
    h += '</tbody></table></div><p class="kv-note">시사점(덱 6쪽) — “추가 5건의 기본수수료·수익인식은 미정 — 자산·규모와 검토 단계를 기준으로 2027년 수임 전환을 관리한다.” ' +
      '덱 6쪽 각주 — 수치는 각 산출물 기준일 기준(양산·용산 2026.12.18, 베스타스 2026.12.16~17, 센터플레이스 2026.12.13, 라스트마일 2026.12.17).</p></div>';
    /* 4) 덱 대조 */
    h += '<div class="dsec"><h3>덱 대조 — 탭 13개 항목(분기) vs 덱 8쪽 분기 실행과제 · 10쪽 TFT <span class="sub2">탭 항목 ' + lang(DECK_CMP.length) + '건(3Q·4Q·상시 포함, p3 섹터 분할 포함)</span></h3>' +
      '<ul class="deckcmp-sum">' +
      '<li><b>탭에 있으나 덱에 없는 것</b> — 1건: 1Q 물류 예상매물 사전검토(덱 8쪽 1Q에는 오피스 사전검토만 있음).</li>' +
      '<li><b>덱에 있으나 탭에 없는 것</b> — 덱 8쪽 실행과제 3건(1Q 타겟 리스트 정리 · 3Q TFT 트랙레코드 점검 · 4Q 차년도 수임 목표·인력 배분)과 덱 10쪽 TFT 세부, 그리고 파이프라인 <b>발굴 중 8건</b>·<b>덱 6쪽 추가 5건</b> — 딜 이름은 탭 13개 항목에 하나도 없습니다.</li>' +
      '<li><b>분기·문구가 다른 것</b> — 8건: 분기 1건(호텔 덱 2Q → 탭 1Q) · 문구 축약 7건(오피스·물류·DC·자문사·LP·AM·상시 2건 — 대상 물건명·협업 파트너는 협업 칸으로 분리).</li></ul>' +
      '<div class="tablewrap"><table class="fin deckt"><thead><tr><th>대조 결과</th><th>탭 항목 (분기 · 이름)</th><th>덱 (쪽 · 분기 · 과제)</th><th>비고</th></tr></thead><tbody>';
    var DKC_OPTS = ['일치', '문구 다름', '탭에만 있음', '분기 다름'];
    DECK_CMP.forEach(function (c, i) {
      var pfx4 = 'dkc:' + i + ':';
      var cv = eoGet(pfx4 + 'cls', c.cls);
      var cl = cv === '일치' ? 'b-run' : (cv === '탭에만 있음' ? 'b-team' : (cv === '분기 다름' ? 'b-own' : 'b-hold'));
      var opts = DKC_OPTS.indexOf(cv) < 0 ? DKC_OPTS.concat([cv]) : DKC_OPTS;
      h += '<tr data-edrow="' + esc(pfx4) + '"><td><span class="badge ' + cl + '">' + esc(cv) + '</span> ' +
        '<select class="dkc-sel" data-eosel="' + esc(pfx4 + 'cls') + '" data-ed="' + esc(c.cls) + '" title="대조 결과">' +
        opts.map(function (o) { return '<option value="' + esc(o) + '"' + (o === cv ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>' +
        ' ' + edRowBadge(pfx4) + '</td><td class="nm"><b>' + edHTML(pfx4 + 'tab', c.tab, 'ed-nm') + '</b></td>' +
        '<td class="tx">' + edMulti(pfx4 + 'deck', c.deck, 'ed-spec') + '</td><td class="tx st">' + edMulti(pfx4 + 'res', c.res, 'ed-note') + '</td></tr>';
    });
    h += '</tbody></table></div>';
    h += '<div class="dsec2"><h4>덱에 있으나 탭에 없는 실행과제 — 덱 8·10쪽</h4><div class="tablewrap"><table class="fin deckt"><thead><tr><th>분기</th><th>과제</th><th>출처</th></tr></thead><tbody>' +
      DECK_MISS.map(function (m, i) {
        var pfx5 = 'dkm:' + i + ':';
        return '<tr data-edrow="' + esc(pfx5) + '"><td>' + edHTML(pfx5 + 'q', m.q, 'ed-sm') + '</td><td class="nm"><b>' + edHTML(pfx5 + 'task', m.task, 'ed-nm') + '</b> ' + edRowBadge(pfx5) + '</td><td class="tx st">' + edHTML(pfx5 + 'src', m.src, 'ed-note') + '</td></tr>';
      }).join('') +
      '</tbody></table></div>' +
      '<p class="kv-note">탭에서는 호텔 항목(p6, 덱 2Q 「호텔 — 딜로이트 강동남 상무 협업체계 구축」)이 2026-12-22 호텔 예상매물 사전검토(p3-2)로 통합되어 화면에 단독 항목으로 나오지 않습니다 — p6의 협업은 p3-2의 협업 칸에 «딜로이트 강동남 상무»로 들어 있습니다. ' +
      '탭의 항목별 예산·수익 인식 입력 칸(보조 항목)은 이 대조와 별개로 그대로 씁니다.</p></div></div>';
    return h + '</details>';
  }

  /* ── 2027 사업계획 — 프로젝트별 수익표·Opportunity 버튼 바인딩 (planView가 다시 그릴 때마다) ── */
  function plBind() {
    function qv(id) { var e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; }
    document.querySelectorAll('[data-pladd],[data-oppadd]').forEach(function (b) {
      b.addEventListener('click', function () {
        ST.plForm = b.hasAttribute('data-oppadd') ? 'opp' : 'pl';
        var y = (typeof window.scrollY === 'number') ? window.scrollY : 0;
        save(); planView(); window.scrollTo(0, y);
        var f = document.getElementById('plAddForm'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'center' });
      });
    });
    document.querySelectorAll('[data-pladdcancel]').forEach(function (b) {
      b.addEventListener('click', function () { ST.plForm = null; save(); planView(); });
    });
    document.querySelectorAll('[data-pladdsave]').forEach(function (b) {
      b.addEventListener('click', function () {
        var nm = qv('plAddName'); if (!nm) { window.alert('프로젝트(딜)명을 입력하십시오.'); var e = document.getElementById('plAddName'); if (e) e.focus(); return; }
        var id = plNextId();
        ST.plRows = ST.plRows || {};
        ST.plRows[id] = { id: id, grp: qv('plAddGrp') || '발굴 중', deal: nm, partner: qv('plAddPartner'), poss: qv('plAddPoss') || '—',
          nai: qv('plAddNai'), ratio: qv('plAddRatio'), cm: qv('plAddCm'), note: qv('plAddNote'), spec: '', fee: '미정', kind: '',
          src: qv('plAddSrc') || '직접 추가', d: qv('plAddD') || todayStr() };
        ST.plForm = null; save(); planView();
      });
    });
    document.querySelectorAll('[data-plexport]').forEach(function (b) { b.addEventListener('click', plExportCsv); });
    document.querySelectorAll('[data-plreset]').forEach(function (b) { b.addEventListener('click', planResetAll); });
    document.querySelectorAll('[data-dsave]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-dsave');
        plSaveRow(id, b.closest('tr'));
        planView();
      });
    });
    document.querySelectorAll('[data-ddel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-ddel'); var r = plRow(id);
        if (!window.confirm('「' + ((r && r.deal) || id) + '」 프로젝트 행을 삭제할까요? (수익표·Opportunity 목록에서 함께 빠지고 합계도 다시 계산됩니다)')) return;
        if (plIsAdded(id)) {
          if (ST.plRows) delete ST.plRows[id];
          var s = ST.eo || {}; Object.keys(s).forEach(function (k) { if (k.indexOf('deal:' + id + ':') === 0) delete s[k]; });
        } else {
          ST.dealDel = ST.dealDel || {}; ST.dealDel[id] = nowStr();
        }
        save(); planView();
      });
    });
    document.querySelectorAll('[data-pltsave]').forEach(function (b) {
      b.addEventListener('click', function () {
        ST.plTotals = ST.plTotals || {};
        var tN = document.getElementById('plTotNai'), tR = document.getElementById('plTotRatio'), tC = document.getElementById('plTotCm');
        if (tN) { var nv = pnlNum(tN.value); if (tN.getAttribute('data-auto') === '0' && nv != null) ST.plTotals.nai = String(nv); else delete ST.plTotals.nai; }
        if (tR) { if (tR.getAttribute('data-auto') === '0' && String(tR.value || '').trim()) ST.plTotals.ratio = String(tR.value).trim(); else delete ST.plTotals.ratio; }
        if (tC) { var cv = pnlNum(tC.value); if (tC.getAttribute('data-auto') === '0' && cv != null) ST.plTotals.cm = String(cv); else delete ST.plTotals.cm; }
        save(); planView();
      });
    });
    /* 표 입력칸 실시간 계산 — nai·ratio·cm·합계 */
    function numInput(el) {
      var tr = el.closest('tr'); if (!tr) return;
      var id = tr.getAttribute('data-pldeal') || tr.getAttribute('data-pldeal2');
      if (!id) return;
      if (el.classList.contains('pl-cm')) {
        el.setAttribute('data-auto', String(el.value || '').trim() === '' ? '1' : '0');
      }
      /* 같은 딜의 다른 표(수익표 ↔ Opportunity) 입력칸을 맞춥니다 */
      var rows = document.querySelectorAll('[data-pldeal="' + id + '"], [data-pldeal2="' + id + '"]');
      Array.prototype.forEach.call(rows, function (other) {
        if (other === tr) return;
        ['pl-nai', 'pl-ratio', 'pl-cm'].forEach(function (cl) {
          var src = tr.querySelector('.' + cl), dst = other.querySelector('.' + cl);
          if (!src || !dst) return;
          dst.value = src.value;
          if (cl === 'pl-cm') dst.setAttribute('data-auto', src.getAttribute('data-auto') === '0' ? '0' : '1');
        });
      });
      plLiveRecalc();
    }
    document.querySelectorAll('#pnlsec .pl-nai, #pnlsec .pl-ratio, #pnlsec .pl-cm, [data-pldeal2] .pl-nai, [data-pldeal2] .pl-ratio, [data-pldeal2] .pl-cm').forEach(function (el) {
      el.addEventListener('input', function () { numInput(el); });
      el.addEventListener('change', function () {
        var tr = el.closest('tr'); var id = tr && (tr.getAttribute('data-pldeal') || tr.getAttribute('data-pldeal2'));
        if (!id) return;
        var b = plBaseOf(id) || {};
        if (el.classList.contains('pl-nai')) eoSet('deal:' + id + ':nai', el.value.trim(), b.nai || '');
        else if (el.classList.contains('pl-ratio')) eoSet('deal:' + id + ':ratio', el.value.trim(), b.ratio || '');
        else if (el.classList.contains('pl-cm')) { var auto = el.getAttribute('data-auto') !== '0'; eoSet('deal:' + id + ':cm', auto ? '' : el.value.trim(), b.cm || ''); }
        edRowSync('deal:' + id + ':');
        plLiveRecalc();
      });
    });
    ['plTotNai', 'plTotRatio', 'plTotCm'].forEach(function (tid) {
      var el = document.getElementById(tid); if (!el) return;
      el.addEventListener('input', function () {
        el.setAttribute('data-auto', String(el.value || '').trim() === '' ? '1' : '0');
        var tN = document.getElementById('plTotNai'), tC = document.getElementById('plTotCm');
        var rN = document.getElementById('plrev-nai'), rC = document.getElementById('plrev-cm');
        if (rN && tN && tN.getAttribute('data-auto') === '0') rN.textContent = tN.value;
        if (rC && tC && tC.getAttribute('data-auto') === '0') rC.textContent = tC.value;
      });
      el.addEventListener('change', function () {
        ST.plTotals = ST.plTotals || {};
        var k = tid === 'plTotNai' ? 'nai' : (tid === 'plTotCm' ? 'cm' : 'ratio');
        if (el.getAttribute('data-auto') === '0' && String(el.value || '').trim()) ST.plTotals[k] = String(el.value).trim(); else delete ST.plTotals[k];
        save(); plLiveRecalc();
      });
    });
  }

  /* ── 2027 딜리스트 — 배포용/내부용 토글 · 배포용 표 · NAI KOREA 워터마크 · PDF로 저장 (2026-12-24) ── */
  function plModeBarHTML() {
    var m = plMode(), team = isTeam();
    return '<div class="pld-mode" role="group" aria-label="2027 딜리스트 구분">' +
      '<span class="pld-mode-l">딜리스트</span>' +
      (team ? '' : '<button class="btn sm pld-mbtn' + (m === 'int' ? ' on' : '') + '" type="button" data-plmode="int" aria-pressed="' + (m === 'int') + '">내부용</button>') +
      '<button class="btn sm pld-mbtn' + (m === 'dist' ? ' on' : '') + '" type="button" data-plmode="dist" aria-pressed="' + (m === 'dist') + '">배포용</button>' +
      (team ? '<span class="cnt">팀 열람 모드 — 배포용으로 표시됩니다</span>' :
        '<span class="cnt">' + (m === 'dist' ? '배포용 — 수수료·비율·수익인식·합계·비용손익·내부 메모·자본구조·신규 후보 스펙을 숨기고 배포용 비고만 보여줍니다' : '내부용 — 수익·손익 전체와 딜별 「자본구조」·「배포용 비고」를 함께 편집합니다') + '</span>') +
      '</div>';
  }
  function plDistRowHTML(r) {
    var pn = eoGet('deal:' + r.id + ':pn', plPnDef(r.id));
    var ps = r.poss || '—';
    var pcls = ps === '상' ? 'poss-상' : (ps === '중' ? 'poss-중' : (ps === '하' ? 'poss-하' : ''));
    return '<tr data-pldist="' + esc(r.id) + '">' +
      '<td class="pl-grp">' + esc(r.grp) + '</td>' +
      '<td class="nm"><b>' + esc(r.deal) + '</b></td>' +
      '<td class="pl-poss ' + pcls + '">' + esc(ps) + '</td>' +
      '<td class="pl-pn">' + esc(pn).replace(/\n/g, '<br>') + '</td>' +
      '<td class="pl-src">' + esc(plDistSrc(r)) + '</td>' +
      '<td class="pl-dt">' + esc(r.d) + '</td></tr>';
  }
  /* 배포용 근거·출처 — 내부 수수료·정정 문구가 섞인 조각은 덜어내고 표시합니다(예: '덱 5쪽 · 수수료 정정 2026-12-24' → '덱 5쪽'). */
  function plDistSrc(r) {
    var parts = String(r.src || '').split('·').map(function (s) { return s.trim(); }).filter(function (s) { return s && !/수수료|정정|요율|수익인식/.test(s); });
    return parts.join(' · ');
  }
  function plDistBlockHTML() {
    var rows = dealsAll();
    var cnt = {};
    PL_GRPS.forEach(function (g) { cnt[g] = 0; });
    rows.forEach(function (r) { cnt[r.grp] = (cnt[r.grp] || 0) + 1; });
    var summary = PL_GRPS.filter(function (g) { return cnt[g]; }).map(function (g) { return g + ' ' + lang(cnt[g]) + '건'; }).join(' · ');
    return '<div class="dsec pldist-sec" id="pldist">' +
      '<div class="pldist-hd">' +
        '<div class="pldist-brand" aria-hidden="true">NAI <b>KOREA</b></div>' +
        '<h3>2027 딜리스트 <span class="pldist-tag">배포용</span></h3>' +
        '<div class="pldist-meta">총 ' + lang(rows.length) + '건 — ' + summary + ' · NAI Korea Capital Markets</div>' +
      '</div>' +
      '<div class="tools pnl-tools no-print">' +
        plModeBarHTML() +
        '<button class="btn sm pldist-pdf" type="button" data-plpdf="1">PDF로 저장</button>' +
        '<span class="cnt">A4 가로 · 이 딜리스트만 인쇄합니다 — 인쇄 창에서 대상을 「PDF로 저장」으로 고르십시오</span></div>' +
      '<div class="tablewrap pldist-wrap"><table class="fin pnl pldt pldist"><thead><tr>' +
        '<th>구분</th><th>프로젝트(딜)</th><th class="pl-poss">가능성</th><th>비고</th><th>근거·출처</th><th>기준일</th></tr></thead><tbody>' +
        rows.map(plDistRowHTML).join('') +
        (rows.length ? '' : '<tr><td colspan="6" class="empty">표시할 프로젝트가 없습니다.</td></tr>') +
      '</tbody></table></div>' +
      '<p class="kv-note pldist-foot no-print">배포용 — 수수료·수익 구조, 자본구조, 내부 메모, 신규 후보의 미공개 스펙은 싣지 않습니다. 비고는 외부 공유용 문구입니다(내부용에서 「배포용 비고」로 고칩니다). 문서 전체에 NAI KOREA 워터마크가 표시됩니다.</p>' +
      '</div>';
  }
  function planDistView() {
    document.body.classList.add('pldist-on');
    view.innerHTML = plDistBlockHTML();
    plModeBind();
  }
  function plModeBind() {
    document.querySelectorAll('[data-plmode]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (isTeam()) return;
        ST.plMode = b.getAttribute('data-plmode') === 'dist' ? 'dist' : 'int'; save();
        var y = (typeof window.scrollY === 'number') ? window.scrollY : 0;
        planView(); window.scrollTo(0, y);
      });
    });
    document.querySelectorAll('[data-plpdf]').forEach(function (b) {
      b.addEventListener('click', function () { try { window.print(); } catch (e) {} });
    });
  }

  function planView() {
    if (plMode() === 'dist') { planDistView(); return; }
    document.body.classList.remove('pldist-on');
    var tab = ST.planTab || 'eng';
    var ALLP = planItems();
    var live = ALLP.filter(function (p) { return !planDel(p.id); });
    var del = ALLP.filter(function (p) { return planDel(p.id); });
    var h = '<div class="phead"><div><h1>2027 사업계획 진행</h1>' +
      '<p class="lead">덱 8쪽 실행과제를 기준으로 13개 항목(핵심 액션 플랜 6 · 보조 항목 7 — 호텔 예상매물 사전검토를 섹터 항목으로 분리)으로 정리했습니다. 위 「2027 수익·손익」은 프로젝트별로 기본수수료(NAI 전체 수익) × 가져오는 비율 = 수익인식(CM팀 수익)으로 자동 계산됩니다. 항목·목록·표의 글자를 눌러 그 자리에서 고치고(이 브라우저에 저장), 「기본값 복원」으로 덱 기준 초기값으로 되돌립니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc((XM.asOf || '2026-12-15')) + '<br>덱 8·10·11쪽 · 진행 기록</div></div>';
    h += '<div class="sumline"><div><b>' + lang(live.length) + '</b>항목</div>' +
      '<div><b>' + lang(live.filter(function (p) { return planSt(p.id, p.status) === '진행 중'; }).length) + '</b>진행 중</div>' +
      '<div><b>' + lang(live.filter(function (p) { return planSt(p.id, p.status) === '보류'; }).length) + '</b>보류</div>' +
      '<div class="ex"><b>' + lang(live.filter(function (p) { return planSt(p.id, p.status) === '완료'; }).length) + '</b>완료</div></div>';
    h += '<p class="kv-note">상태 — <b>진행 중</b>: 올해 하기로 하고 착수·진행 · <b>보류</b>: 지금은 손대지 않음(나중에 재개) · <b>완료</b>: 끝남.</p>';

    /* 2027 수익·손익 — NAI·CM팀 2행(기입 가능). 위 인라인 sumline에는 얹지 않습니다. */
    h += pnlBlockHTML();

    /* 진행 중인 딜 — 공식 프로젝트 스테이터스(On-going Deal). 위쪽에 요약으로 접어 두고 펼쳐서 고칩니다. */
    h += pjSectionHTML();

    var mainItems = live.filter(function (p) { return p.main; });
    var subItems = live.filter(function (p) { return !p.main; });
    h += '<div class="dsec"><h3>핵심 액션 플랜 ' + lang(mainItems.length) + '건 <span class="sub2">순서대로</span></h3>' +
      '<div class="lst">' + mainItems.map(planItemHTML).join('') + '</div></div>';
    h += '<div class="dsec"><h3>보조 항목 ' + lang(subItems.length) + '건</h3><div class="lst">' + subItems.map(planItemHTML).join('') + '</div>';
    var sumRev = 0, sumBud = 0, revN = 0;
    subItems.forEach(function (p) {
      var r = planRevNum(p.id);
      if (r) { sumRev += r; revN++; }
      var b = Number(String(planAmt(p.id, 'budget') || '').replace(/,/g, ''));
      if (isFinite(b) && b) sumBud += b;
    });
    h += '<div class="sumline pl-sum" id="planRevSum"><div><b>' + lang(revN) + '건</b>보조 항목 수익 인식 입력</div>' +
      '<div><b>' + nf.format(Math.round(sumRev * 100) / 100) + '억</b>보조 항목 입력 합계(참고)</div>' +
      '<div class="ex"><b>' + nf.format(Math.round(sumBud)) + '억</b>예산 합계</div></div>' +
      '<p class="kv-note">이 줄은 보조 항목(핵심 액션 플랜 제외)에 직접 입력한 수익 인식 금액만 합산한 참고값입니다 — 덱 5쪽 수익인식 합계(사이트 반영 12.4억 · 12-18 덱 원문 11.55억)는 맨 위 「2027 수익·손익」 표의 수익인식 합계를 봅니다. 각 항목을 펼쳐 금액을 넣고 「금액 저장」을 누르면 바로 반영됩니다.</p></div>';

    /* 덱과의 비교 — 접힌 블록(파이프라인 15건 · 발굴 중 8건 · 추가 5건 · 덱 대조) */
    h += deckBlockHTML();

    h += ownerBlockHTML();
    h += meetingBlockHTML();

    if (del.length) {
      h += '<details class="block"><summary>삭제한 항목 ' + lang(del.length) + '건 — 이력</summary><div class="acts">' +
        del.map(function (p) {
          return '<div class="actrow"><div class="ad">' + esc((ST.planDel[p.id] || {}).at || '') + '</div><div class="ab">' +
            esc(p.task) + ' <span class="sub2">직전 상태 ' + esc((ST.planDel[p.id] || {}).prev || '') + '</span> ' +
            '<button class="btn sm" type="button" data-pundel="' + esc(p.id) + '">되돌리기</button></div></div>';
        }).join('') + '</div></details>';
    }
    h += '<p class="footnote">상태·금액·삭제는 이 브라우저에 저장되고 날짜별 이력이 남습니다. 옛 목록은 준오님이 지운 것만 빠지고, 지운 이력은 위에 남습니다.</p>';
    view.innerHTML = h;
    pjBind();

    document.querySelectorAll('[data-pselown]').forEach(function (s) {
      s.addEventListener('change', function () {
        ST.planOwner = ST.planOwner || {}; ST.planOwner[s.getAttribute('data-pselown')] = s.value; save(); planView();
      });
    });
    document.querySelectorAll('[data-punpre]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-punpre');
        ST.precheck = ST.precheck || {}; delete ST.precheck[id]; save(); planView();
      });
    });
    var lpAdd = $('#plpAdd');
    if (lpAdd) lpAdd.addEventListener('click', function () {
      var box = document.querySelector('.actform[data-scope="plan|lp"]');
      var inp = box ? box.querySelector('.plp-t') : null;
      var t = inp ? String(inp.value || '').trim() : '';
      if (!t) return;
      ST.lpPlan = (ST.lpPlan || []).concat([t]); save(); planView();
    });
    document.querySelectorAll('[data-plpdel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = Number(b.getAttribute('data-plpdel'));
        ST.lpPlan = (ST.lpPlan || []).filter(function (_, k) { return k !== i; }); save(); planView();
      });
    });
    var cg = $('#closeGoalSave');
    if (cg) cg.addEventListener('click', function () {
      var v = ($('#closeGoal') || {}).value || '';
      var n = Number(String(v).replace(/[^0-9.]/g, ''));
      ST.closeGoal = isFinite(n) && n > 0 ? n : 0; save(); planView();
    });
    var advAdd = $('#advAdd');
    if (advAdd) advAdd.addEventListener('click', function () {
      function av(id) { var e = $('#' + id); return e ? String(e.value || '').trim() : ''; }
      if (!av('advOrg')) return;
      ST.advLog = (ST.advLog || []).concat([{ org: av('advOrg'), who: av('advWho'), st: av('advSt') || '만남', when: av('advWhen'), note: av('advNote'), at: nowStr() }]);
      save(); planView();
    });
    document.querySelectorAll('[data-advdel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = Number(b.getAttribute('data-advdel'));
        ST.advLog = (ST.advLog || []).filter(function (_, k) { return k !== i; }); save(); planView();
      });
    });
    var mtAdd = $('#mtAdd');
    if (mtAdd) mtAdd.addEventListener('click', function () {
      function mv(id) { var e = $('#' + id); return e ? String(e.value || '').trim() : ''; }
      if (!mv('mtOrg') && !mv('mtSum')) return;
      ST.mtLog = (ST.mtLog || []).concat([{ d: mv('mtDate') || todayStr(), kind: mv('mtKind') || '기타', org: mv('mtOrg'), who: mv('mtWho'), type: mv('mtType'), topic: mv('mtTopic'), sum: mv('mtSum'), at: nowStr() }]);
      save(); planView();
    });
    document.querySelectorAll('[data-mtdel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = Number(b.getAttribute('data-mtdel'));
        ST.mtLog = (ST.mtLog || []).filter(function (_, k) { return k !== i; }); save(); planView();
      });
    });
    var oa = $('#plOwnerAdd');
    if (oa) oa.addEventListener('click', function () {
      var inp = $('#plOwnerNew'); var t = inp ? String(inp.value || '').trim() : '';
      if (!t) return;
      var list = planOwners(); if (list.indexOf(t) < 0) list.push(t); save(); planView();
    });
    var ma = $('#plMemAdd');
    if (ma) ma.addEventListener('click', function () {
      var nm = String(($('#plMemName') || {}).value || '').trim();
      var em = String(($('#plMemEmail') || {}).value || '').trim().toLowerCase();
      if (!nm || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) return;
      var list = membersGet();
      if (!list.some(function (x) { return String(x.email || '').toLowerCase() === em; })) {
        list.push({ name: nm, title: '', email: em, role: 'member' }); membersSave(list);
      }
      planView();
    });
    document.querySelectorAll('[data-plowndel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.getAttribute('data-plowndel');
        ST.planOwners = planOwners().filter(function (x) { return x !== t; }); save(); planView();
      });
    });
    document.querySelectorAll('[data-pjump]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        var el = document.getElementById(b.getAttribute('data-pjump'));
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' });
      });
    });
    document.querySelectorAll('[data-ptab]').forEach(function (b) {
      b.addEventListener('click', function () { ST.planTab = b.getAttribute('data-ptab'); save(); planView(); });
    });
    document.querySelectorAll('[data-pstat]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = String(b.getAttribute('data-pstat')).split('|');
        var prev = planSt(v[0], '');
        ST.planSt = ST.planSt || {}; ST.planSt[v[0]] = v[1]; save();
        planHist({ at: nowStr(), d: todayStr(), what: v[0], from: prev, to: v[1], kind: '상태' });
        planView();
      });
    });
    document.querySelectorAll('[data-pamt]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-pamt');
        var box = document.getElementById('w-plan-' + id);
        function v(sel) { var e = box ? box.querySelector(sel) : null; return e ? String(e.value || '').trim() : ''; }
        var prev = ST.planAmt && ST.planAmt[id] ? JSON.stringify(ST.planAmt[id]) : '';
        ST.planAmt = ST.planAmt || {};
        ST.planAmt[id] = { budget: v('.pa-b'), rev: v('.pa-r'), src: v('.pa-s'), d: v('.pa-d') || todayStr(), at: nowStr() };
        save();
        planHist({ at: nowStr(), d: todayStr(), what: id, from: prev, to: JSON.stringify(ST.planAmt[id]), kind: '금액' });
        planView();
      });
    });
    /* 2027 수익·손익 — 프로젝트별 표 · 비용·손익 2행(ST.plAmt[k]) · 추가·삭제·저장 · 내보내기 · 기본값 복원 */
    plBind();
    plModeBind();
    document.querySelectorAll('[data-plamt]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-plamt');
        var row = document.getElementById('plamt-' + k);
        function v(sel) { var e = row ? row.querySelector(sel) : null; return e ? String(e.value || '').trim() : ''; }
        ST.plAmt = ST.plAmt || {};
        ST.plAmt[k] = { cost: v('.pl-cost'), pnl: v('.pl-pnl'), src: v('.pl-src'), d: v('.pl-d') || todayStr(), at: nowStr() };
        save(); planView();
      });
    });
    /* 협업 저장 — ST.planPartner[id] (빈 문자열도 저장: 사용자가 지운 값으로 봅니다) */
    document.querySelectorAll('[data-ppartner]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-ppartner');
        var box = document.getElementById('w-plan-' + id);
        var e = box ? box.querySelector('.pl-pt') : null;
        ST.planPartner = ST.planPartner || {};
        ST.planPartner[id] = e ? String(e.value || '').trim() : '';
        save(); planView();
      });
    });
    var ag = $('#amcGoalSave');
    if (ag) ag.addEventListener('click', function () {
      var v = ($('#amcGoal') || {}).value || '';
      if (!Number(v)) return;
      ST.amcGoal = Number(v); save(); planView();
    });
    document.querySelectorAll('[data-projst]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = String(b.getAttribute('data-projst')).split('|');
        var from = (ST.projSt || {})[v[0]] || '';
        ST.projSt = ST.projSt || {}; ST.projSt[v[0]] = v[1]; save();
        ST.projHist = ST.projHist || [];
        ST.projHist.push({ at: nowStr(), d: todayStr(), deal: v[0], kind: '상태', from: from, to: v[1] });
        save(); planView();
      });
    });
    document.querySelectorAll('[data-projamt]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-projamt');
        var box = document.getElementById('w-proj-' + k);
        function v(sel) { var e = box ? box.querySelector(sel) : null; return e ? String(e.value || '').trim() : ''; }
        var prev = JSON.stringify((ST.projAmt || {})[k] || {});
        ST.projAmt = ST.projAmt || {};
        ST.projAmt[k] = { price: v('.pj-p'), fee: v('.pj-f'), share: v('.pj-s'), at: nowStr(), d: todayStr() };
        ST.projHist = ST.projHist || [];
        ST.projHist.push({ at: nowStr(), d: todayStr(), deal: k, kind: '금액', from: prev, to: JSON.stringify(ST.projAmt[k]) });
        save(); planView();
      });
    });
    document.querySelectorAll('[data-progbase]').forEach(function (b) {
      b.addEventListener('click', function () { ST.progBase = b.getAttribute('data-progbase'); save(); planView(); });
    });
    document.querySelectorAll('[data-gomarket]').forEach(function (b) {
      b.addEventListener('click', function () { location.hash = '#/market'; });
    });
    document.querySelectorAll('[data-pnote]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-pnote');
        var box = null;
        document.querySelectorAll('.actform').forEach(function (x) { if (x.getAttribute('data-scope') === 'plan|' + id) box = x; });
        function v(sel) { var e = box ? box.querySelector(sel) : null; return e ? String(e.value || '').trim() : ''; }
        if (!v('.pn-t')) return;
        ST.planNotes = ST.planNotes || {};
        ST.planNotes[id] = (ST.planNotes[id] || []).concat([{ d: v('.pn-d') || todayStr(), t: v('.pn-t'), at: nowStr() }]);
        save(); planView();
      });
    });
    document.querySelectorAll('[data-pdel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-pdel');
        if (!window.confirm('이 항목을 계획에서 지울까요? 이력은 남고 되돌릴 수 있습니다.')) return;
        ST.planDel = ST.planDel || {};
        var p = pitem(id) || {};
        ST.planDel[id] = { at: nowStr(), d: todayStr(), prev: planSt(id, p.status) };
        save(); planView();
      });
    });
    document.querySelectorAll('[data-pundel]').forEach(function (b) {
      b.addEventListener('click', function () {
        ST.planDel = ST.planDel || {};
        var id = b.getAttribute('data-pundel');
        planHist({ at: nowStr(), d: todayStr(), what: id, kind: '되돌림', from: '삭제', to: '복원' });
        delete ST.planDel[id]; save(); planView();
      });
    });
    /* 옛 18건 표는 화면에서 뺐습니다(2026-12-15). 그때 남은 숨김 상태(ST.cmDel)는
       새 프로젝트 스테이터스와 무관하므로 건드리지 않고 보관만 합니다 — 새 목록을 가리지 않습니다. */
  }
  function statusBadge(s) {
    var m = { '진행중': 'b-run', '보류': 'b-hold', '삭제': 'b-del', '나 제외': 'b-ex' };
    return '<span class="badge ' + (m[s] || 'b-ex') + '">' + esc(s || '미착수') + '</span>';
  }

  /* ── 회의 ── */
  function mtgStore() {
    ST.mtg = ST.mtg || {};
    if (!ST.topics || typeof ST.topics !== 'object' || Array.isArray(ST.topics)) ST.topics = {};
    return ST.mtg;
  }
  /* 그 날짜의 직접 안건 배열 — 옛 값(문자열·객체·null 섞임)도 배열로 정리해 돌려줍니다(2026-12-28 회의 탭 오류 수정). */
  function topicArr(day) {
    mtgStore();
    var a = ST.topics[day];
    if (!Array.isArray(a)) a = (a == null) ? [] : (typeof a === 'object' ? [a] : [String(a)]);
    ST.topics[day] = a;
    return a;
  }
  function topicsOf(day) {
    return topicArr(day).map(function (t) {
      if (t == null) return null;
      if (typeof t === 'string') return { label: t, kind: 'topic', id: t };
      if (typeof t !== 'object') return { label: String(t), kind: 'topic', id: String(t) };
      var lb = String(t.label != null && t.label !== '' ? t.label : (t.id != null ? t.id : ''));
      if (!lb) return null;
      return { label: lb, kind: t.kind || 'topic', id: String(t.id != null ? t.id : lb) };
    }).filter(Boolean);
  }
  /* ══ 이름 정규화 검색 — 띄어쓰기·약칭(엘↔L) 차이를 흡수합니다.
     추정으로 붙이지 않고 후보만 보여 주고, 고른 것만 연결합니다. ══ */
  function normTxt(s) {
    return String(s || '').toLowerCase().replace(/\s+/g, '')
      .replace(/엘/g, 'l').replace(/티/g, 't').replace(/씨/g, 'c').replace(/피/g, 'p')
      .replace(/알/g, 'r').replace(/엠/g, 'm').replace(/엔/g, 'n').replace(/디/g, 'd').replace(/비/g, 'b');
  }
  var ENTIDX = null;
  /* ⚠ 이름 주의: 위쪽 entLink 용 entIndex 와 이름이 겹치면 함수 선언이 덮여 홈이 죽습니다(2026-12-15). */
  function entityIndex() {
    if (ENTIDX) return ENTIDX;
    var out = [];
    PROPS.forEach(function (p) { out.push({ kind: 'asset', id: p.id, label: p.name, sub: [p.sec, p.owner].filter(Boolean).join(' · ') }); });
    Object.keys(XO).forEach(function (k) { if (ownCard(k)) out.push({ kind: 'owner', id: k, label: k, sub: ownerTypeLabel(XO[k].kind) }); });
    SI.forEach(function (c) { out.push({ kind: 'co', id: c.id, label: c.name, sub: c.cat || '' }); });
    out.forEach(function (e) { e.q = normTxt(e.label); });
    ENTIDX = out;
    return out;
  }
  function entSearch(q) {
    var k = normTxt(q);
    if (!k) return [];
    var own = [], rest = [];
    entityIndex().forEach(function (e) {
      if (e.q.indexOf(k) < 0) return;
      (e.kind === 'owner' ? own : rest).push(e);
    });
    return own.concat(rest).slice(0, 10);
  }
  /* 우리 자문사 판별 — 규칙은 이 한 곳에만 둡니다(별칭 추가는 여기서). */
  var OUR_ADV_RE = /nai|나이코리아|엔에이아이/i;
  function advOwnerOf(p) {
    if (p && p.advOwner) return p.advOwner;
    var names = ((p && p.advs) || []).map(function (a) { return ADVMAP[a] || a; });
    if (!names.length) return 'none';
    return names.some(function (n) { return OUR_ADV_RE.test(String(n)); }) ? 'ours' : 'other';
  }
  /* 회의 탭 — 물건·운용사에서 올라온 '판단·액션이 필요한' 안건만 모읍니다.
     참고(아티클·시장 동향)는 안건과 섞지 않고 아래 참고 블록에 짧게 둡니다.
     회의 결과는 다시 그 물건·운용사 기록에 날짜로 쌓입니다. */
  function agendaItems(day) {
    var out = [], seen = {};
    var AUTO_SRC = { '수임 추진': 1, '자문사 진행': 1, '경쟁 자문사': 1, '만기·자본구조': 1, '운용사 마케팅': 1 };
    function add(src, kind, id, label, why, ev) {
      var k = kind + ':' + id + '|' + src;
      if (seen[k]) return;
      seen[k] = 1;
      out.push({ src: src, kind: kind, id: id, label: label, why: why, ev: ev || '', key: kind + ':' + id, auto: !!AUTO_SRC[src] });
    }
    PROPS.filter(function (x) { return pinned('asset', x.id); }).forEach(function (p) {
      var pa = pinned('asset', p.id) || {};
      add('수임 추진', 'asset', p.id, p.name, '수임 추진' + (pa.at ? ' · ' + pa.at : ''), ownKeys(p.owner).join('·') + ' · 만기 ' + fmtMat(p.mat));
    });
    /* 자문사 진행 — 우리(NAI)가 자문사인 건만. 경쟁 자문사 건은 '경쟁 자문사'로 따로 모아 기본 숨김. */
    PROPS.filter(function (p) { return (p.advs && p.advs.length) && p.stage !== 'done' && advOwnerOf(p) === 'ours'; }).forEach(function (p) {
      add('자문사 진행', 'asset', p.id, p.name, (advNames(p) || '') + ' · ' + (STAGE_LABEL[p.stage] || '진행'), '만기 ' + fmtMat(p.mat));
    });
    PROPS.filter(function (p) { return (p.advs && p.advs.length) && p.stage !== 'done' && advOwnerOf(p) === 'other'; }).forEach(function (p) {
      add('경쟁 자문사', 'asset', p.id, p.name, (advNames(p) || '') + ' · ' + (STAGE_LABEL[p.stage] || '진행'), '만기 ' + fmtMat(p.mat));
    });
    PROPS.filter(function (p) {
      var t = String(p.mat || ''), c = capOf(p);
      return /경과|2026|2027\.1Q|2027\.2Q/.test(t) || (c && /^[CX]/.test(String(c.grade || '')));
    }).forEach(function (p) {
      var c = capOf(p);
      add('만기·자본구조', 'asset', p.id, p.name,
        /경과|2026|2027\.1Q|2027\.2Q/.test(String(p.mat || '')) ? '만기 ' + fmtMat(p.mat) : '',
        c ? '자본구조 ' + capGrade(c.grade) : '자본구조 미확보');
    });
    allActs().forEach(function (x) {
      if (!x.r.next && !x.r.nd) return;
      var kind = x.k.split(':')[0], id = x.k.slice(x.k.indexOf(':') + 1);
      if (kind === 'topic') return;
      add('연락·미팅 약속', kind, id, actLabel(x.k), (x.r.nd ? x.r.nd + ' · ' : '') + (x.r.next || ''), (x.r.type || '') + ' ' + (x.r.d || ''));
    });
    amcRows().filter(function (o) { return o.pin > 0 || o.next; }).slice(0, 40).forEach(function (o) {
      add('운용사 마케팅', 'owner', o.n, o.n, o.pin ? '수임 추진 물건 ' + o.pin + '건' : '다음 액션 ' + (o.next ? o.next.nd : ''),
        '컨택 ' + o.ctn + '명 · 이메일 ' + o.mailn + '명');
    });
    topicsOf(day).forEach(function (t) { add('직접 추가', t.kind || 'topic', t.id || t.label, t.label, t.kind === 'topic' ? '회의에서 직접 올린 안건' : '회의에서 연결한 대상', ''); });
    var ord = Array.isArray(ST.agOrd) ? ST.agOrd : [];
    out.sort(function (a, b) {
      var ia = ord.indexOf(a.key), ib = ord.indexOf(b.key);
      if (ia < 0 && ib < 0) return 0;
      if (ia < 0) return 1;
      if (ib < 0) return -1;
      return ia - ib;
    });
    return out;
  }
  function moveAgenda(key, dir) {
    var items = agendaItems(todayStr()).map(function (x) { return x.key; });
    ST.agOrd = (Array.isArray(ST.agOrd) ? ST.agOrd : []).filter(function (k) { return items.indexOf(k) >= 0; });
    items.forEach(function (k) { if (ST.agOrd.indexOf(k) < 0) ST.agOrd.push(k); });
    var i = ST.agOrd.indexOf(key), j = i + dir;
    if (i < 0 || j < 0 || j >= ST.agOrd.length) return;
    var tmp = ST.agOrd[i]; ST.agOrd[i] = ST.agOrd[j]; ST.agOrd[j] = tmp;
    save(); meetingView();
  }
  function topicCandHTML(q) {
    if (!String(q || '').trim()) return '';
    var list = entSearch(q);
    if (!list.length) return '<div class="tcand-in"><span class="mut">일치하는 물건·고객이 없습니다. 그대로 두면 <b>직접 안건</b>으로 추가됩니다.</span></div>';
    return list.map(function (e) {
      return '<button type="button" class="tcand-item" data-topicpick="' + esc(e.kind) + '|' + esc(e.id) + '|' + esc(e.label) + '">' +
        '<b>' + esc(e.label) + '</b><span class="sub">' + esc(e.sub || '') + ' · ' +
        (e.kind === 'asset' ? '물건' : (e.kind === 'owner' ? '운용사' : '고객')) + '</span></button>';
    }).join('');
  }
  function meetingView(dayArg) {
    var day = dayArg || todayStr();
    var ag = agendaItems(day);
    var acts = allActs();
    var t0 = todayStr();
    var ups = acts.filter(function (x) { return x.r.next || x.r.nd; }).sort(function (a, b) {
      return String(a.r.nd || '9999').localeCompare(String(b.r.nd || '9999'));
    });
    var bySrc = {};
    ag.forEach(function (x) { bySrc[x.src] = (bySrc[x.src] || 0) + 1; });

    var h = '<div class="phead"><div><h1>회의</h1>' +
      '<p class="lead">물건·고객 화면에서 세팅한 것 중 <b>판단·액션이 필요한 것</b>만 안건으로 모입니다. 안건을 누르면 그 물건·운용사 기록으로 들어가고, 회의 결과는 그 항목에 날짜로 다시 쌓입니다.</p></div>' +
      '<span class="sp"></span><div class="asof">' + esc(day) + '<br>안건 ' + lang(ag.length) + '건 · 기록 ' + lang(acts.length) + '건</div></div>';

    /* 회의 보드에는 실제 회의·미팅·연락 약속만 올립니다. 수임 추진·자문사·만기·마케팅 같은 자동 목록은 기본 숨김(토글로 보기). */
    var autoN = ag.filter(function (x) { return x.auto; }).length;
    var mtgN = ag.length - autoN;
    var shown = (ST.mtgAuto ? ag : ag.filter(function (x) { return !x.auto; }));

    h += '<div class="sumline">' +
      '<div><b>' + lang(mtgN) + '</b>회의·안건</div>' +
      '<div><b>' + lang(acts.length) + '</b>기록</div>' +
      '<div><b>' + lang(ups.length) + '</b>다음 액션</div>' +
      '<div><b>' + lang(bySrc['직접 추가'] || 0) + '</b>직접 추가</div>' +
      '<div class="ex"><b>' + lang(autoN) + '</b>자동 목록(기본 숨김)</div></div>';

    h += '<div class="tools"><input type="date" id="mtgDate" value="' + esc(day) + '">' +
      '<div class="topicbox"><input type="search" id="topicIn" autocomplete="off" placeholder="회의 안건 — 물건·고객 이름으로 검색 (예: 엘타워, 신한리츠)">' +
      '<div id="topicCand" class="tcand"></div></div>' +
      (isTeam() ? '<span class="cnt">팀 열람 모드 · 안건 추가는 준오님만</span>' : '<button class="btn sm" id="topicAdd" type="button">그대로 안건 추가</button>') +
      '<button class="btn sm ghost" id="mtgAuto" type="button">' + (ST.mtgAuto ? '자동 목록 숨기기' : '자동 목록 보기') + ' · ' + lang(autoN) + '</button>' +
      '<span class="sp"></span><span class="cnt">안건 ' + lang(mtgN) + '건</span></div>';

    h += '<div class="dsec"><h3>① 오늘 회의·안건 ' + lang(shown.length) + '건 <span class="sub2">날짜가 있는 회의·연락 약속과 직접 올린 안건</span></h3>';
    if (!shown.length) h += '<p class="kv-note">오늘 올린 안건이 없습니다. 위에 물건·고객 이름을 쳐서 고르면 그 대상에 연결된 안건이 됩니다.</p>';
    h += '<div class="aglist">' + shown.map(function (x, i) {
      return '<div class="ag2">' +
        '<div class="agtop"><span class="agnum">' + (i + 1) + '</span>' +
        '<span class="badge b-ex">' + esc(x.src) + '</span> ' +
        (x.kind === 'topic'
          ? '<span class="agname mut">' + esc(x.label) + ' <span class="badge b-etc">직접 안건</span></span>'
          : '<button type="button" class="lnk agname" data-kind="' + esc(x.kind) + '" data-id="' + esc(x.id) + '">' + esc(x.label) + '</button><span class="sub2">' + (x.kind === 'asset' ? '물건' : (x.kind === 'owner' ? '운용사' : '고객')) + '</span>') +
        (x.ev ? '<span class="sub">' + esc(x.ev) + '</span>' : '') +
        (x.why ? '<span class="sub2">' + esc(x.why) + '</span>' : '') +
        (isTeam() ? '' : '<span class="agmove"><button class="btn sm" type="button" data-agmv="' + esc(x.key) + '|-1">↑</button><button class="btn sm" type="button" data-agmv="' + esc(x.key) + '|1">↓</button></span>') +
        '</div>' +
        (x.kind !== 'topic' ? (isTeam() ? '' : actFormHTML(x.kind, x.id)) : '') +
        (x.kind !== 'topic' ? actListHTML(x.kind, x.id, { limit: 3 }) : '') +
        '</div>';
    }).join('') + '</div></div>';

    h += '<div class="dsec"><h3>② 다음 액션 ' + lang(ups.length) + '건 <span class="sub2">날짜 순 · 담당·기한</span></h3>';
    if (!ups.length) h += '<p class="kv-note">기록에 다음 액션 날짜를 붙이면 여기에 날짜 순으로 쌓입니다.</p>';
    else h += '<div class="acts">' + ups.slice(0, 60).map(function (x) {
      var overdue = x.r.nd && x.r.nd < t0;
      return '<div class="actrow"><div class="ad">' + esc(x.r.nd || '날짜 미정') + (overdue ? ' <span class="badge b-priv">지남</span>' : '') + '</div>' +
        '<div class="ab"><button type="button" class="lnk" data-kind="' + esc(x.k.split(':')[0]) + '" data-id="' + esc(x.k.slice(x.k.indexOf(':') + 1)) + '">' + esc(actLabel(x.k)) + '</button> ' +
        '<span class="badge ' + actTypeClass(x.r.type) + '">' + esc(x.r.type || '메모') + '</span> ' + esc(x.r.next || '') +
        '<span class="src">' + esc(x.r.d || '') + ' 기록' + (x.r.who ? ' · ' + esc(x.r.who) : '') + '</span></div></div>';
    }).join('') + '</div>';
    h += '</div>';

    /* 참고 — 아티클·시장 동향은 안건이 아닙니다. 짧게만. */
    h += '<div class="dsec ref"><h3>③ 참고 · 시장 동향 <span class="sub2">안건 아님 — 필요할 때 안건으로 올립니다</span></h3>';
    if (ART.length) {
      h += '<div class="arts">' + ART.slice(0, 6).map(function (t, i) {
        return '<div class="art"><div class="dt">' + esc(t.date || '') + '</div><div><div class="tt"><button type="button" class="lnk" data-art="' + i + '">' + esc(t.title) + '</button></div>' +
          '<div class="sm">' + esc(shortName(t.summary || '', 90)) + '</div>' +
          (isTeam() ? '' : '<button class="btn sm" type="button" data-agtopic="' + esc(shortName(t.title || '', 60)) + '">안건으로 올리기</button>') + '</div></div>';
      }).join('') + '</div>';
    } else {
      h += '<p class="kv-note">아티클이 연결되지 않았습니다.</p>';
    }
    h += '</div>';

    var byDay = {};
    acts.forEach(function (x) { var d = x.r.d || '날짜 미기재'; (byDay[d] = byDay[d] || []).push(x); });
    var days = Object.keys(byDay).sort().reverse();
    h += '<div class="dsec"><h3>④ 전체 기록 — 날짜별 ' + lang(acts.length) + '건 · ' + lang(days.length) + '일</h3>';
    if (!days.length) h += '<p class="kv-note">아직 남긴 기록이 없습니다. 안건에서 논의·다음 액션을 남기면 여기에 모입니다.</p>';
    else h += '<div class="days">' + days.slice(0, 120).map(function (d) {
      var rs = byDay[d];
      return '<div class="day"><div class="dhead2"><b>' + esc(d) + '</b><span>' + lang(rs.length) + '건</span></div>' +
        rs.map(function (x) {
          return '<div class="note-row"><div class="dt"><button type="button" class="lnk" data-kind="' + esc(x.k.split(':')[0]) + '" data-id="' + esc(x.k.slice(x.k.indexOf(':') + 1)) + '">' + esc(actLabel(x.k)) + '</button></div>' +
            '<div><span class="badge ' + actTypeClass(x.r.type) + '">' + esc(x.r.type || '메모') + '</span> ' +
            (x.r.who ? '<b>' + esc(x.r.who) + '</b> ' : '') + esc(x.r.note || '') +
            (x.r.next ? ' <b>→ ' + esc(x.r.next) + '</b>' + (x.r.nd ? ' <span class="sub">(' + esc(x.r.nd) + ')</span>' : '') : '') + '</div></div>';
        }).join('') + '</div>';
    }).join('') + '</div></div>';

    h += '<p class="footnote">안건은 저장본이 아니라 물건·운용사 화면의 수임 추진·자문사·만기·자본구조·기록에서 매번 다시 모읍니다. 기록은 이 브라우저에만 저장됩니다.</p>';
    view.innerHTML = h;
    var md = $('#mtgDate');
    if (md) md.addEventListener('change', function () { if (md.value) meetingView(md.value); });
    var ti = $('#topicIn'), tc = $('#topicCand');
    if (ti && tc) {
      ti.addEventListener('input', function () { tc.innerHTML = topicCandHTML(ti.value); });
      tc.addEventListener('click', function (e) {
        var b = e.target.closest('[data-topicpick]');
        if (!b) return;
        var v = String(b.getAttribute('data-topicpick')).split('|');
        topicArr(day).push({ label: v[2], kind: v[0], id: v[1] });
        save(); meetingView(day);
      });
    }
    var ma = $('#mtgAuto');
    if (ma) ma.addEventListener('click', function () { ST.mtgAuto = !ST.mtgAuto; save(); meetingView(day); });
    if (!isTeam()) {
      var ta = $('#topicAdd');
      if (ta) ta.addEventListener('click', function () {
        var v = ($('#topicIn') || {}).value || '';
        if (!v.trim()) return;
        if (!topicArr(day).some(function (t) { return ((t && (t.label || t)) || '') === v.trim(); })) {
          topicArr(day).push({ label: v.trim(), kind: 'topic', id: v.trim() }); save();
        }
        meetingView(day);
      });
      document.querySelectorAll('[data-agmv]').forEach(function (b) {
        b.addEventListener('click', function () {
          var v = String(b.getAttribute('data-agmv')).split('|');
          moveAgenda(v[0], Number(v[1]));
        });
      });
      document.querySelectorAll('[data-agtopic]').forEach(function (b) {
        b.addEventListener('click', function () {
          topicArr(day).push('참고 → ' + b.getAttribute('data-agtopic')); save(); meetingView(day);
        });
      });
    }
  }

  /* ── 기록 ── */

  /* ══ 펼침(아코디언) — 상세는 오른쪽 패널이 아니라 그 행 아래에서 세로로 펼칩니다 ══
     목록에서 항목을 누르면 그 자리에 상세가 붙고, ESC·'닫기'로 접으면 원래 자리로 돌아옵니다. */
  ST.open = ST.open || {};
  function isOpen(kind, id) { return !!ST.open[kind + ':' + id]; }
  function openDetail(kind, id) {
    ST.open = ST.open || {};
    ST.open[kind + ':' + id] = 1; save();
    var y = window.scrollY;
    route();
    window.scrollTo(0, y);
    var el = document.getElementById('w-' + kind + '-' + id);
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    setTimeout(mountOpenAna, 30);
  }
  function closeDetail(kind, id) {
    delete ST.open[kind + ':' + id]; save();
    var y = window.scrollY;
    route();
    window.scrollTo(0, y);
  }
  function toggleDetail(kind, id) { if (isOpen(kind, id)) closeDetail(kind, id); else openDetail(kind, id); }

  /* ══ 날짜 기록 — 마케팅·회의 기록은 자유 메모가 아니라 날짜가 붙은 기록입니다 ══
     남기는 즉시 그 운용사·물건에 붙고, 회의 탭에도 같은 기록이 뜹니다. */
  var ACT_TYPES = ['미팅', '메일', '전화', '방문', 'RFP 작성', 'RFP 발송', '제안서 접수', '수임 추진', '메모'];
  var RFP_STAGE = { 'RFP 작성': 'rfp', 'RFP 발송': 'rfp', '제안서 접수': 'ex' };
  var STAGE_KEYS = [['tf', '티저·마케팅'], ['rfp', 'RFP·입찰'], ['ex', '우협'], ['spa', '매매계약'], ['done', '종결']];
  function actTypeClass(t) {
    return { '미팅': 'b-run', '전화': 'b-hold', '메일': 'b-team', '방문': 'b-own', '수임 추진': 'b-ex', '탭핑': 'b-ex', '메모': 'b-del' }[t] || 'b-ex';
  }
  /* 기록·안건 키(kind:id) → 화면에 쓸 이름. 2026-12-28: 이 함수(labelOf)가 빠져 있어 기록이 하나라도 있으면
     회의 탭이 ReferenceError 로 멈췄습니다(탭만 회의로 바뀌고 본문은 이전 화면 그대로). 여기서 정의합니다. */
  function labelOf(k) {
    var s = String(k == null ? '' : k), i = s.indexOf(':');
    var kind = i >= 0 ? s.slice(0, i) : '', id = i >= 0 ? s.slice(i + 1) : s;
    if (kind === 'asset') {
      var p = PROPS.filter(function (x) { return x.id === id; })[0];
      return p ? p.name : (id || '물건');
    }
    if (kind === 'owner') return ownLabel(id);
    if (kind === 'co' || kind === 'si') {
      var c = SI.filter(function (x) { return x.id === id; })[0];
      return c ? c.name : id;
    }
    if (kind === 'adv') {
      var a = ADV.filter(function (x) { return x.id === id; })[0] || ADVS.filter(function (x) { return x.id === id; })[0];
      return a ? (a.name || id) : id;
    }
    return id || s || '(알 수 없음)';
  }
  function actLabel(k) {
    var s = String(k || ''), i = s.indexOf(':'), kind = i >= 0 ? s.slice(0, i) : s, id = i >= 0 ? s.slice(i + 1) : '';
    return labelOf(kind + ':' + id);
  }
  function actListHTML(kind, id, opt) {
    opt = opt || {};
    var arr = readAct(kind, id).slice().sort(function (a, b) {
      return String(b.d || '').localeCompare(String(a.d || '')) || String(b.at || '').localeCompare(String(a.at || ''));
    });
    if (!arr.length) return '<p class="kv-note mut">기록 없음 — 아래에 날짜를 붙여 남기면 그 날짜로 쌓입니다.</p>';
    return '<div class="acts">' + arr.slice(0, opt.limit || 200).map(function (r) {
      return '<div class="actrow' + (r.done ? ' done' : '') + '"><div class="ad">' + esc(r.d || '날짜 미기재') + '</div><div class="ab">' +
        '<span class="badge ' + actTypeClass(r.type) + '">' + esc(r.type || '메모') + '</span> ' +
        (r.who ? '<b>' + esc(r.who) + '</b> ' : '') + (r.org ? '<span class="sub2">' + esc(r.org) + '</span> ' : '') +
        (r.mail ? '<span class="sub2">' + esc(r.mail) + '</span> ' : '') + esc(r.note || '') +
        (r.done ? ' <span class="badge b-run">클리어</span>' : '') +
        (r.next && !r.done ? '<span class="nx">다음 액션 ' + (r.nd ? esc(r.nd) + ' · ' : '') + esc(r.next) + '</span>' : '') +
        (opt.showWhere ? '<span class="src">' + esc(actLabel(r.k || '')) + '</span>' : '') +
        (!r.done && !opt.readonly ? ' <button class="btn sm" type="button" data-adone="' + esc(kind) + '|' + esc(id) + '|' + esc(r.id || r.at) + '">클리어</button>' : '') +
        '</div></div>';
    }).join('') + '</div>';
  }
  function actFormHTML(kind, id) {
    if (isTeam()) return '<p class="kv-note">팀 열람 모드 — 기록 작성은 준오님만 합니다.</p>';
    var sc = kind + '|' + id;
    return '<div class="actform" data-scope="' + esc(sc) + '">' +
      '<label class="fld"><span>날짜</span><input type="date" class="af-d" value="' + todayStr() + '"></label>' +
      '<label class="fld"><span>구분</span><select class="af-t">' + ACT_TYPES.map(function (t) {
        return '<option value="' + t + '">' + t + '</option>';
      }).join('') + '</select></label>' +
      '<label class="fld"><span>상대 담당자</span><input class="af-w" placeholder="예: 홍길동 이사"></label>' +
      '<label class="fld"><span>소속·직책</span><input class="af-org" placeholder="예: 이지스자산운용 투자3팀"></label>' +
      '<label class="fld"><span>연락처(이메일)</span><input class="af-mail" placeholder="명함첩 후보"></label>' +
      '<label class="fld"><span>관련 물건</span><input class="af-rel" placeholder="물건 이름 (선택 · 넣으면 그 물건 기록에도 쌓임)"></label>' +
      '<label class="fld wide"><span>논의·결과</span><input class="af-n" placeholder="무엇을 했고 어떻게 됐는지"></label>' +
      '<label class="fld wide"><span>다음 액션</span><input class="af-nx" placeholder="예: 티저 송부 · 미팅 제안"></label>' +
      '<label class="fld"><span>다음 액션 날짜</span><input type="date" class="af-nd"></label>' +
      '<button class="btn" type="button" data-act="' + esc(sc) + '">기록 남기기</button>' +
      '</div><p class="kv-note">남기면 이 화면과 회의 탭에 같은 기록이 날짜로 붙습니다. 이 브라우저에만 저장됩니다.</p>';
  }
  function saveAct(kind, id) {
    var sc = kind + '|' + id;
    var box = null;
    document.querySelectorAll('.actform').forEach(function (b) { if (b.getAttribute('data-scope') === sc) box = b; });
    function val(sel) { var e = box ? box.querySelector(sel) : null; return e ? String(e.value || '').trim() : ''; }
    var d = val('.af-d') || todayStr();
    var t = val('.af-t') || '메모';
    var who = val('.af-w'), org = val('.af-org'), mail = val('.af-mail');
    var note = val('.af-n'), nx = val('.af-nx'), nd = val('.af-nd');
    if (!note) { var e2 = box ? box.querySelector('.af-n') : null; if (e2) e2.focus(); return; }
    var arr = readAct(kind, id);
    arr.push({ id: 'a' + Date.now(), d: d, type: t, who: who, org: org, mail: mail, note: note, next: nx, nd: nd, done: false, at: nowStr() });
    writeAct(kind, id, arr);
    var rel = val('.af-rel');
    if (rel && kind !== 'asset') {
      var hit = PROPS.filter(function (p) { return normTxt(p.name) === normTxt(rel); })[0];
      if (hit) {
        var ra = readAct('asset', hit.id);
        ra.push({ id: 'r' + Date.now(), d: d, type: t, who: who, org: org, mail: mail,
          note: '[관련] ' + hit.name + ' — ' + note, next: nx, nd: nd, done: false, at: nowStr() });
        writeAct('asset', hit.id, ra);
      }
    }
    /* RFP 작성·발송·제안서 접수는 그 물건의 자문사 진행 단계도 함께 옮깁니다. */
    if (kind === 'asset' && RFP_STAGE[t]) { ST.stage = ST.stage || {}; ST.stage[id] = RFP_STAGE[t]; save(); }
    route();
  }

  /* ══ 메일 작성 창 — 보내기 전에 반드시 편집·확인. 자동 발송하지 않습니다. ══ */
  function openMail(owner, who) {
    /* 2026-12-28 지시 — 메일 쓰기·메일 발송기는 팀원(일반 모드·미리보기)도 엽니다.
       (주소는 목록에 쓰지 않고 이 메일 쓰기 창에서만 채웁니다 — 관리자·팀원 공통.) */
    var ct = (XCT[owner] || []).filter(function (x) { return x.n === who; })[0] || { n: who, t: '' };
    var cmail = ct.mail || '';                    /* 서버에서 받은 주소는 메모리에만 둡니다 */
    if (!cmail && ctLookupable()) {
      openModal('✉ ' + who + ' 님께 메일 쓰기', '<p class="kv-note">서버에서 주소를 확인하는 중…</p>', { wide: true });
      ctServerMail(owner, who).then(function (m) { mailComposer(owner, who, ct, m); });
      return;
    }
    mailComposer(owner, who, ct, cmail);
  }
  /* 메일 쓰기 창 — 주소는 이 창 안에서만 보이고, 실제 발송은 메일 앱에서 직접 합니다. 전화번호는 표시하지 않습니다. */
  function mailComposer(owner, who, ct, to) {
    /* 2026-12-24 — 캐마 투자자 메일 발송기(cm-mail.js)가 있으면 새 작성창(템플릿 4종·테마·서명 토글·로그)으로 엽니다. */
    if (window.JKCM_MAIL && window.JKCM_MAIL.openRecipient) {
      closeModal();
      window.JKCM_MAIL.openRecipient({ owner: owner || '', who: who || '', n: ct.n || who || '', t: ct.t || '', dept: ct.dept || '', email: to || ct.mail || '' });
      return;
    }
    var body = (ct.n ? ct.n + ' ' + (ct.t || '') + '님,\n\n' : '') +
      owner + '에서 보유·운용 중인 자산과 관련해 연락드립니다.\n' +
      '만기·매각 일정과 관련해 저희가 도울 수 있는 부분이 있어 인사드립니다.\n\n' +
      '짧게 통화하거나 만나 뵙을 수 있으면 좋겠습니다.\n\n' +
      '감사합니다.\n권준오 드림';
    var subj = '[' + owner + '] 보유 자산 관련 인사';
    var why = !ctInternal()
      ? '외부 화면에는 주소를 내리지 않습니다. 사내 계정으로 들어오면 담당자를 눌렀을 때 주소가 채워집니다.'
      : (to ? '주소는 화면 목록에 쓰지 않고, 이 창에서만 확인합니다.'
            : '이 사람의 주소를 서버에서 찾지 못했습니다. 필요하면 아래에 직접 적으십시오(주소는 저장하지 않습니다).');
    var h = '<div class="mailbox">' +
      '<label class="fld"><span>받는 사람</span><input id="mm-to" value="' + esc(to || '') + '"' + (to ? '' : ' placeholder="주소 확인 필요"') + '></label>' +
      '<label class="fld"><span>참조</span><input id="mm-cc" placeholder="없으면 비워 두십시오"></label>' +
      '<label class="fld wide"><span>제목</span><input id="mm-sub" value="' + esc(subj) + '"></label>' +
      '<label class="fld wide"><span>본문</span><textarea id="mm-body" rows="12">' + esc(body) + '</textarea></label>' +
      '<div class="mnote">보내기 전 내용을 확인하십시오. 아래 버튼을 누르면 <b>메일 앱의 작성 창</b>이 열리고, 실제 발송은 그 창에서 직접 합니다 — 이 화면이 자동으로 보내지 않습니다.</div>' +
      '<div class="mbtns"><button class="btn" type="button" id="mm-open">메일 앱으로 열기</button>' +
      '<button class="btn sm" type="button" id="mm-copy">주소 복사</button>' +
      '<button class="btn sm" type="button" data-close>닫기</button></div>' +
      '<p class="kv-note">출처 ' + esc(ct.src || '') + ' · ' + esc(ct.asof || '') + ' · ' + esc(why) + '</p></div>';
    var el = openModal('✉ ' + who + ' 님께 메일 쓰기', h, { wide: true });
    var go = el.querySelector('#mm-open');
    if (go) go.addEventListener('click', function () {
      var to = (el.querySelector('#mm-to') || {}).value || '';
      var cc = (el.querySelector('#mm-cc') || {}).value || '';
      var su = (el.querySelector('#mm-sub') || {}).value || '';
      var bo = (el.querySelector('#mm-body') || {}).value || '';
      var url = 'mailto:' + encodeURIComponent(to).replace(/%40/g, '@') +
        '?subject=' + encodeURIComponent(su) + '&body=' + encodeURIComponent(bo) +
        (cc ? '&cc=' + encodeURIComponent(cc) : '');
      location.href = url;
    });
    var cp = el.querySelector('#mm-copy');
    if (cp) cp.addEventListener('click', function () {
      var to = (el.querySelector('#mm-to') || {}).value || '';
      if (navigator.clipboard) navigator.clipboard.writeText(to);
      cp.textContent = '복사됨';
    });
  }

  /* ── 캐마 투자자 메일 발송기(cm-mail.js)에 넘기는 담당자 조회 창구 ──
     이메일은 사내 세션에서 서버로 받아 메모리(XCT)에만 둔 값을 그대로 넘기고,
     cm-mail 은 그 값을 localStorage 에 저장하지 않습니다(직접 입력한 주소만 저장). */
  window.JKCM_MAIL_HOOKS = {
    contacts: function () {
      var out = [];
      Object.keys(XCT).forEach(function (own) {
        var kind = (XO[own] || {}).kind || '';
        (XCT[own] || []).forEach(function (c) {
          if (isPrevCt(c, own) || !ctShow(c)) return;
          out.push({ own: own, n: c.n, t: c.t || '', dept: c.dept || '', team: c.team || teamOf(c),
            hasMail: !!(c.mail || c.hasMail), mail: c.mail || '', kind: kind });
        });
      });
      var EXO = (window.JKCM_OWNER_CTS || {}).owners || {};
      Object.keys(EXO).forEach(function (own) {
        if (XCT[own]) return;
        var kind = (XO[own] || {}).kind || '';
        (EXO[own].cts || []).forEach(function (c) {
          if (isPrevCt(c, own)) return;
          out.push({ own: own, n: c.n, t: c.t || '', dept: c.dept || '', team: c.team || teamOf(c),
            hasMail: !!(c.mail || c.hasMail), mail: c.mail || '', kind: kind });
        });
      });
      return out;
    },
    mailOf: function (own, n) {
      var c = (XCT[own] || []).filter(function (x) { return x.n === n; })[0];
      if (c && c.mail) return c.mail;
      var g = ((window.JKCM_OWNER_CTS || {}).owners || {})[own];
      var e = g && (g.cts || []).filter(function (x) { return x.n === n; })[0];
      return (e && e.mail) || '';
    },
    lookupMail: function (own, n) { return ctServerMail(own, n); },
    isTeam: function () { return isTeam(); },
    isAdmin: function () { return isAdminMode(); }
  };

  /* 접촉 단계 — 쌓인 기록에서 자동으로 올라갑니다(미접촉 → 연락 → 미팅 → RFP → 종결). */
  function contactStage(kind, id) {
    var acts = readAct(kind, id), s = 0;
    acts.forEach(function (r) {
      if (/메일|전화|방문|수임 추진|탭핑/.test(r.type || '') && s < 1) s = 1;
      if (r.type === '미팅' && s < 2) s = 2;
      if (/RFP/.test(r.type || '') || r.type === '제안서 접수') { if (s < 3) s = 3; }
    });
    var st = (ST.stage || {})[id];
    if (kind === 'asset' && st === 'done') s = 4;
    return ['미접촉', '연락', '미팅', 'RFP·입찰', '종결'][s];
  }
  /* ══ 물건 상세 ══ */
  /* ── 매각 정보 — 준오님이 구두·메일로 말한 내용을 그 물건에 그대로 붙입니다.
     기존 props 구조(value·basis·status·mat·prep·src)를 확장해 쓰고, 저장할 때 직전 값을 함께 보존합니다. */
  var SALE_FIELDS = [
    ['way', '매각 방식', 'select', ['미정', '경쟁입찰', '수의계약', 'RFP', '공매', '기타']],
    ['want', '희망가(억)', 'text', ''],
    ['appr', '감정가(억)', 'text', ''],
    ['sched', '일정', 'text', ''],
    ['due', '기한', 'date', ''],
    ['stage', '진행 상황', 'text', ''],
    ['memo', '비고', 'text', '']
  ];
  function saleOf(id) { ST.sale = ST.sale || {}; return ST.sale[id] || null; }
  function saleHTML(p) {
    var s = saleOf(p.id) || {}, k = s.cur || {};
    var h = '<div class="salegrid">' + SALE_FIELDS.map(function (f) {
      var key = f[0], label = f[1], type = f[2], opt = f[3], val = k[key] || '';
      if (type === 'select') {
        return '<label class="fld"><span>' + label + '</span><select id="sl-' + key + '">' + opt.map(function (o) {
          return '<option value="' + esc(o) + '"' + (val === o ? ' selected' : '') + '>' + esc(o) + '</option>';
        }).join('') + '</select></label>';
      }
      return '<label class="fld"><span>' + label + '</span><input type="' + (type === 'date' ? 'date' : 'text') + '" id="sl-' + key + '" value="' + esc(val) + '"></label>';
    }).join('') +
      '<label class="fld"><span>날짜</span><input type="date" id="sl-d" value="' + esc(k.d || todayStr()) + '"></label>' +
      '<label class="fld"><span>출처</span><select id="sl-src">' + ['구두', '메일', '자료', '기타'].map(function (o) {
        return '<option value="' + o + '"' + ((k.src || '구두') === o ? ' selected' : '') + '>' + o + '</option>';
      }).join('') + '</select></label>' +
      '</div><button class="btn" type="button" data-sale="' + esc(p.id) + '">매각 정보 저장</button>';
    if (s.cur && (s.cur.want || s.cur.appr || s.cur.due || s.cur.stage || s.cur.memo)) {
      h += '<p class="kv-note">저장본 — 희망가 ' + esc(s.cur.want || '미기재') + ' · 감정가 ' + esc(s.cur.appr || '미기재') +
        ' · 기한 ' + esc(s.cur.due || '미기재') + ' · ' + esc(s.cur.src || '') + ' ' + esc(s.cur.d || '') + '</p>';
    }
    if (s.prev && (s.prev.want || s.prev.stage || s.prev.due)) {
      h += '<p class="kv-note srcq">직전 값(보존) — 희망가 ' + esc(s.prev.want || '미기재') + ' · 기한 ' + esc(s.prev.due || '미기재') + ' · ' + esc(s.prev.stage || '') + ' · ' + esc(s.prev.d || '') + '</p>';
    }
    h += '<p class="kv-note">적힌 것만 저장합니다(추정 없음). 저장하면 목록·지도·타겟 물건 화면에 바로 반영되고, 이 브라우저에 남습니다.</p>';
    return h;
  }
  function saveSale(id) {
    function v(k) { var e = $('#sl-' + k); return e ? String(e.value || '').trim() : ''; }
    var cur = { way: v('way'), want: v('want'), appr: v('appr'), sched: v('sched'), due: v('due'),
      stage: v('stage'), memo: v('memo'), d: v('d') || todayStr(), src: v('src') || '구두', at: nowStr() };
    var s = saleOf(id) || { history: [] };
    s.prev = s.cur || null;
    s.cur = cur;
    s.history = (s.history || []); s.history.push({ at: cur.at, d: cur.d, cur: cur, prev: s.prev });
    ST.sale[id] = s;
    if (cur.stage) { ST.stage = ST.stage || {}; }
    save();
    route();
  }

  /* ══ 물건 분석 탭 — 시장분석 → 임차인 분석 → 권리 분석 → 개략설계 → 밸류에이션 ══
     탭 본문은 assets/dev/cm-analysis.js 가 그립니다. 계산은 원본 모듈(개략설계·사업수지·
     밸류에이션)을 그대로 쓰고, 이 화면은 물건 시트 값과 근거 등급만 옮겨 줍니다. */
  function anaTab(p) {
    var t = (ST.ana || {})[p.id] || 'market';
    if (ADMIN_ONLY_TABS[t] && !isAdminMode()) return 'market';
    return t;
  }
  /* 탭 표시 여부 — ADMIN_ONLY_TABS 가 비었으므로 게이트 통과한 팀원·관리자 모두 5개 탭을 봅니다. */
  function anaHTML(p) {
    var A = window.JKCM_ANALYSIS;
    if (!A) return '<div class="dsec"><h3>물건 분석</h3><p class="kv-note">분석 모듈을 불러오지 못했습니다 — 새로 고침해 주십시오.</p></div>';
    var adm = isAdminMode();
    var tabs = A.TABS.filter(function (t) { return adm || !ADMIN_ONLY_TABS[t[0]]; });
    var cur = anaTab(p);
    if (!tabs.some(function (t) { return t[0] === cur; })) cur = 'market';
    return '<div class="ana" id="ana-' + esc(p.id) + '">' +
      '<div class="anabar">' + tabs.map(function (t) {
        return '<button type="button" data-anatab="' + esc(p.id) + '|' + t[0] + '"' + (cur === t[0] ? ' class="on"' : '') + '>' + esc(t[1]) + '</button>';
      }).join('') + '</div>' +
      '<div class="anabody" id="anabody-' + esc(p.id) + '"' + (cur === 'val' ? ' data-needval="1"' : '') + '>' +
      A.tabHTML(p, assetX(p.id), cur) + '</div></div>';
  }
  /* 탭 본문을 붙인 직후 — 버튼·값 입력과 밸류에이션 화면을 모듈에 연결합니다. */
  function mountAna(id, tab) {
    var A = window.JKCM_ANALYSIS; if (!A) return;
    if (ADMIN_ONLY_TABS[tab] && !isAdminMode()) return;
    var p = PROPS.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    try { if (A.bind) A.bind(p, assetX(id)); } catch (e) { /* noop */ }
  }
  function mountOpenAna() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-needval="1"]'), function (el) {
      var id = String(el.id || '').replace(/^anabody-/, '');
      el.removeAttribute('data-needval');
      mountAna(id, 'val');
    });
  }

  /* ══ 📚 딜 자료실 (2026-12-23) — 종로플레이스(off-008) · 김포 고촌 KMTC물류센터(log-049) ══
     데이터는 assets/jongno-place-data.js(window.JONGNO_PLACE_DATA) · assets/kmtc-gimpo-data.js(window.KMTC_GIMPO_DATA)의
     room 스키마(tabs → blocks)를 그대로 그립니다. 두 모듈 모두 게이트(jkcm:gate:v1) 통과 후 app.html 에서만 로드됩니다.
     블록 종류: callout · cards · kv · table(src 컬렉션 가능) · notes · images · sub. 값은 모두 텍스트로 이스케이프합니다. */
  var DROOM_MODS = [];
  if (window.JONGNO_PLACE_DATA && window.JONGNO_PLACE_DATA.room) DROOM_MODS.push(window.JONGNO_PLACE_DATA);
  if (window.KMTC_GIMPO_DATA && window.KMTC_GIMPO_DATA.room) DROOM_MODS.push(window.KMTC_GIMPO_DATA);
  function dealRoomMod(id) {
    for (var i = 0; i < DROOM_MODS.length; i++) if (DROOM_MODS[i].room.assetId === id) return DROOM_MODS[i];
    return null;
  }
  function drNumFmt(v, d) {
    if (v === '' || v == null) return '';
    var n = Number(v);
    if (!isFinite(n)) return String(v);
    try { return n.toLocaleString('ko-KR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
    catch (e) { return String(v); }
  }
  function drCellHTML(v, col) {
    if (v == null || v === '') return '';
    if (col && col.n) return esc(drNumFmt(v, col.d));
    return esc(String(v));
  }
  function drBlockHTML(mod, b) {
    if (!b) return '';
    var h = '';
    if (b.t === 'callout') return '<p class="droom-call">' + esc(b.text) + '</p>';
    if (b.t === 'sub') return '<h4 class="droom-sub">' + esc(b.h) + '</h4>';
    if (b.t === 'cards') {
      return '<div class="droom-cards">' + (b.items || []).map(function (it) {
        return '<div class="droom-card"><span>' + esc(it.l) + '</span><b>' + esc(it.v) + '</b>' + (it.s ? '<em>' + esc(it.s) + '</em>' : '') + '</div>';
      }).join('') + '</div>';
    }
    if (b.t === 'kv') {
      h = '<div class="dsec2 droom-blk">' + (b.h ? '<h4>' + esc(b.h) + '</h4>' : '') + '<dl class="kv wide">' +
        (b.rows || []).map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl>';
      if (b.note) h += '<p class="kv-note">' + esc(b.note) + '</p>';
      return h + '</div>';
    }
    if (b.t === 'notes') {
      return '<div class="dsec2 droom-blk">' + (b.h ? '<h4>' + esc(b.h) + '</h4>' : '') + '<ul class="droom-ul">' +
        (b.items || []).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></div>';
    }
    if (b.t === 'images') {
      return '<div class="dsec2 droom-blk">' + (b.h ? '<h4>' + esc(b.h) + '</h4>' : '') + '<div class="droom-imgs">' +
        (b.items || []).map(function (it) {
          return '<figure class="droom-fig"><a href="' + esc(it.src) + '" target="_blank" rel="noopener"><img src="' + esc(it.src) + '" alt="' + esc(it.cap || '') + '" loading="lazy"></a>' +
            (it.cap ? '<figcaption>' + esc(it.cap) + '</figcaption>' : '') + '</figure>';
        }).join('') + '</div></div>';
    }
    if (b.t === 'table') {
      var cols = b.cols || [];
      var rows = b.rows;
      if (!rows && b.src && Array.isArray(mod[b.src])) rows = mod[b.src];
      rows = rows || [];
      var tbl = '<div class="droom-tw"><table class="droom-t"><thead><tr>' + cols.map(function (c) {
        return '<th' + (c.n ? ' class="num"' : '') + '>' + esc(c.l) + '</th>';
      }).join('') + '</tr></thead><tbody>' +
        rows.map(function (r) {
          return '<tr>' + cols.map(function (c, i) {
            var v = Array.isArray(r) ? r[i] : r[c.k];
            return '<td' + (c.n ? ' class="num"' : '') + '>' + drCellHTML(v, c) + '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody>' +
        (b.foot ? '<tfoot><tr>' + cols.map(function (c, i) {
          return '<td' + (c.n ? ' class="num"' : '') + '>' + drCellHTML(b.foot[i], c) + '</td>';
        }).join('') + '</tr></tfoot>' : '') +
        '</table></div>' + (b.note ? '<p class="kv-note">' + esc(b.note) + '</p>' : '');
      if (b.fold) return '<details class="droom-fold"><summary>' + esc(b.h || '표 펼쳐 보기') + '</summary><div class="droom-foldin">' + tbl + '</div></details>';
      return '<div class="dsec2 droom-blk">' + (b.h ? '<h4>' + esc(b.h) + '</h4>' : '') + tbl + '</div>';
    }
    return '';
  }
  function drTabHTML(mod, tabId) {
    var tabs = (mod.room && mod.room.tabs) || [], tab = null;
    for (var i = 0; i < tabs.length; i++) if (tabs[i].id === tabId) tab = tabs[i];
    if (!tab) tab = tabs[0];
    if (!tab) return '';
    return (tab.blocks || []).map(function (b) { return drBlockHTML(mod, b); }).join('');
  }
  function dealRoomHTML(p) {
    var mod = dealRoomMod(p.id);
    if (!mod) return '';
    var r = mod.room, tabs = r.tabs || [], cur = ((ST.droom || {})[p.id]) || (tabs[0] && tabs[0].id);
    if (!tabs.length) return '';
    var ok = false;
    for (var i = 0; i < tabs.length; i++) if (tabs[i].id === cur) ok = true;
    if (!ok) cur = tabs[0].id;
    return '<div class="dsec droom" id="droom-' + esc(p.id) + '">' +
      '<div class="droom-hd"><h3>📚 ' + esc(r.title) + ' <span class="sub2">' + esc(r.tag || '') + ' · ' + esc(r.asOf || '') + '</span></h3>' +
      '<p class="kv-note">접속 게이트 통과 후에만 열리는 자료실입니다. 원문 엑셀·PDF에서 확인한 값 그대로이며 기준일·출처를 표에 병기했습니다. 넓은 표는 표 안에서 좌우로 스크롤됩니다. 확인되지 않은 값은 “미확인”으로 둡니다.</p></div>' +
      '<div class="droom-bar">' + tabs.map(function (t) {
        return '<button type="button" data-droomtab="' + esc(p.id) + '|' + esc(t.id) + '"' + (t.id === cur ? ' class="on"' : '') + '>' + esc(t.label) + '</button>';
      }).join('') + '</div>' +
      '<div class="droom-body" id="droombody-' + esc(p.id) + '">' + drTabHTML(mod, cur) + '</div></div>';
  }

  /* ── 2026-12-25 지시 — 물류 입주업체(등록 창고업체) 이름 → SI 고객 상세 연결 ──────────────
     · 법인격 표기((주)·㈜·주식회사·유한회사·(유))·공백·기호를 뺀 이름이 SI 고객 이름과 같으면 연결합니다.
     · 같은 법인의 지점·센터·보세창고 이름은 아래 SI_TENANT_ALIAS 로만 연결합니다(추정 매칭 없음).
     · 다른 계열사 오매칭 금지 — 예: 비지에프로지스는 BGF리테일(si123)과 다른 법인이므로 연결하지 않습니다. */
  function siNameKey(s) {
    return String(s || '').replace(/\s+/g, '').replace(/\(주\)|\(유\)|㈜|주식회사|유한회사/g, '').replace(/[·ㆍ,\-]/g, '').toLowerCase();
  }
  var SI_BY_KEY = (function () {
    var m = {}, cnt = {};
    SI.forEach(function (x) {
      var k = siNameKey(x.name);
      if (!k) return;
      cnt[k] = (cnt[k] || 0) + 1;
      if (!m[k]) m[k] = x.id;
    });
    /* 같은 키가 2건 이상이면(예: 'CJ 대한통운'·'CJ대한통운') 임의 선택을 피하고 비웁니다 — 아래 alias 로만 연결 */
    Object.keys(cnt).forEach(function (k) { if (cnt[k] > 1) m[k] = ''; });
    return m;
  })();
  var SI_TENANT_ALIAS = [
    [/^쿠팡/, 'si121'],                                      /* 쿠팡(주) — 쿠팡로지스틱스서비스·쿠팡풀필먼트서비스 포함 */
    [/^씨제이대한통운|^cj대한통운/, 'si57'],                    /* CJ대한통운 */
    [/^씨제이프레시웨이|^cj프레시웨이/, 'si124'],                 /* CJ 프레시웨이 */
    [/^용마로지스/, 'si60'],
    [/^우아한청년들/, 'si189'],
    [/^동원로엑스/, 'si44'],
    [/^지에스네트웍스|^gs네트웍스/, 'si1822'],                    /* ㈜지에스네트웍스 */
    [/^에이치엘홀딩스|^hl홀딩스/, 'si38'],                        /* HL홀딩스 */
    [/^한익스프레스풀필먼트솔루션/, 'si2533'],                    /* 한익스프레스 풀필먼트솔루션 */
    [/^한익스프레스/, 'si65'],                                /* 한익스프레스 */
    [/^롯데글로벌로지스/, 'si92'],
    [/^삼성전자로지텍/, 'si74'],
    [/^케이씨티시/, 'si61'],
    [/^지마켓/, 'si1991'],                                    /* (주)지마켓 */
    [/^엘엑스판토스|^lx판토스/, 'si71'],                         /* LX판토스 */
    [/^평택컬리|^컬리/, 'si122'],                              /* (주)컬리 */
    [/^농협물류/, 'si84'],
    [/^로젠/, 'si91'],
    [/^한솔로지스유/, 'si104'],
    [/^현대그린푸드/, 'si139'],
    [/^케이엠티씨로지스틱스/, 'si1758'],                           /* 기케이엠티씨로지스틱스(구 고려해운항공) */
    [/^태은물류/, 'si70'],
    [/^비투엘물류/, 'si176']
  ];
  var SI_IDX = {};
  SI.forEach(function (x) { SI_IDX[x.id] = x; });
  function siIdForTenant(name) {
    var k = siNameKey(name);
    if (!k) return '';
    for (var i = 0; i < SI_TENANT_ALIAS.length; i++) {
      if (SI_TENANT_ALIAS[i][0].test(k)) return SI_TENANT_ALIAS[i][1];
    }
    return SI_BY_KEY[k] || '';
  }
  /* 🏭 입주업체 현황 — 물류창고 등록현황 주소 매칭 (2026-12-25, 출처 표기 제거·사용면적 비중 추가) */
  function nlicTenantsHTML(p) {
    var T = window.JKCM_NLIC || {};
    var rec = T.items && T.items[p.id];
    if (!rec || !rec.t || !rec.t.length) return '';
    function mf(v) { var n = Number(v) || 0; return n > 0 ? n.toLocaleString('ko-KR', { maximumFractionDigits: 1 }) : ''; }
    function km(v) { return Math.round(Number(v) || 0).toLocaleString('ko-KR'); }
    function gfaOf(text, plain) {
      var re = plain ? /([0-9][0-9,.]*(?:\s*만\s*[0-9,.]*)?)\s*(㎡|m²|평)/ : /연면적\s*(?:약\s*)?([0-9][0-9,.]*(?:\s*만\s*[0-9,.]*)?)\s*(㎡|m²|평)/;
      var m = String(text || '').match(re);
      if (!m) return 0;
      var ns = m[1].replace(/\s+/g, ''), v = 0;
      if (ns.indexOf('만') >= 0) { var pp = ns.split('만'); v = (parseFloat((pp[0] || '0').replace(/,/g, '')) || 0) * 10000 + (parseFloat((pp[1] || '0').replace(/,/g, '')) || 0); }
      else v = parseFloat(ns.replace(/,/g, '')) || 0;
      return m[2] === '평' ? v * 3.305785 : v;
    }
    var self = false;
    rec.t.forEach(function (t) { if (t.rel === '소유·자가운영') self = true; });
    var h = '<div class="dsec"><h3>🏭 입주업체 현황 <span class="sub2">기준일 ' + esc(T.meta.as_of) + '</span></h3>';

    /* 사용면적 비중 — 연면적 대비 등록면적 합계 · 업체별 누적 막대 (2026-12-25) */
    var regM2 = 0, byCo = {};
    rec.t.forEach(function (t) {
      var m2 = (Number(t.gen) || 0) + (Number(t.cold) || 0) + (Number(t.other) || 0) + (Number(t.store) || 0);
      regM2 += m2;
      if (m2 > 0) { var co = String(t.name || '업체 미상'); byCo[co] = (byCo[co] || 0) + m2; }
    });
    var gfaM2 = (Number(p.area) || 0) > 0 ? (Number(p.area) || 0) * 3.305785 : gfaOf(p.size, true);
    if (regM2 > 0) {
      var PAL = ['#0ea5e9', '#6366f1', '#10b981', '#f59e0b', '#ef4444', '#94a3b8'];
      var pairs = Object.keys(byCo).map(function (k) { return [k, byCo[k]]; }).sort(function (x, y) { return y[1] - x[1]; });
      var segs = pairs.slice(0, 5);
      if (pairs.length > 5) {
        var restM2 = 0; pairs.slice(5).forEach(function (pr) { restM2 += pr[1]; });
        if (restM2 > 0) segs.push(['기타 ' + (pairs.length - 5) + '곳', restM2]);
      }
      if (gfaM2 > 0) {
        var pct = regM2 / gfaM2 * 100, fill = Math.max(0, Math.min(100, pct));
        h += '<div style="margin:4px 0 8px">' +
          '<div style="font-size:11.5px;color:#c2cad4;margin-bottom:3px"><b style="color:#edf0f4">연면적 대비 약 ' + pct.toFixed(1) + '%</b> — 등록 합계 ' + km(regM2) + '㎡ (' + km(regM2 / 3.305785) + '평) / 연면적 ' + km(gfaM2) + '㎡ (' + km(gfaM2 / 3.305785) + '평)</div>' +
          '<div style="display:flex;height:11px;border-radius:6px;background:#2a313b;overflow:hidden"><div style="display:flex;height:100%;width:' + fill.toFixed(1) + '%">' +
          segs.map(function (sg, i) { return '<div title="' + esc(sg[0] + ' ' + km(sg[1]) + '㎡') + '" style="width:' + (sg[1] / regM2 * 100).toFixed(1) + '%;background:' + PAL[Math.min(i, PAL.length - 1)] + '"></div>'; }).join('') +
          '</div></div>' +
          '<div style="font-size:10.5px;color:#949eab;margin-top:4px;line-height:1.6">' +
          segs.map(function (sg, i) { return '<span style="display:inline-block;margin-right:9px"><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:' + PAL[Math.min(i, PAL.length - 1)] + ';margin-right:3px"></i>' + esc(sg[0]) + ' ' + km(sg[1]) + '㎡ (' + (sg[1] / regM2 * 100).toFixed(1) + '%)</span>'; }).join('') +
          '</div>' +
          '<div style="font-size:10.5px;color:#838d9a;margin-top:3px">' + (pct > 100 ? '복수 인허가 중복 등록 가능 · 실제 임대율과 다를 수 있음' : '등록 면적 기준 · 실제 임대율과 다를 수 있음') + '</div></div>';
      } else {
        h += '<div style="margin:4px 0 8px;font-size:11.5px;color:#a9b2be"><b style="color:#edf0f4">등록 합계 ' + km(regM2) + '㎡ (' + km(regM2 / 3.305785) + '평)</b> · 연면적 미확인</div>';
      }
    }

    h += '<p class="kv-note">주소 ' + esc(rec.basis) + ' · 등록 ' + rec.t.length + '건 · ' +
      (self ? '소유·자가운영 / ' : '') + '입주·임차(등록 기준, 실제 계약과 차이 가능) — 업체명을 누르면 SI 고객 상세(기업 정보·재무·컨택 포인트)로 연결됩니다.</p>';
    h += '<ul style="list-style:none;margin:0;padding:0">';
    rec.t.forEach(function (t) {
      var area = [];
      if (+t.gen > 0) area.push('상온 ' + mf(t.gen) + '㎡');
      if (+t.cold > 0) area.push('저온 ' + mf(t.cold) + '㎡');
      if (+t.other > 0) area.push((/관세/.test(t.law) ? '보세 ' : '타법률 ') + mf(t.other) + '㎡');
      if (+t.store > 0) area.push('보관장소 ' + mf(t.store) + '㎡');
      /* 2026-12-25 지시 — 매칭되는 SI 고객이 있으면 회사명을 클릭 링크로, 컨택이 있으면 옆에 배지로 */
      var sid = siIdForTenant(t.name), srec = sid ? SI_IDX[sid] : null;
      var nameH;
      if (srec) {
        var ctn = (srec.ct && srec.ct.n) ? String(srec.ct.n).split(',')[0].trim() : '';
        nameH = '<a class="nlic-link" href="#/co/' + encodeURIComponent(srec.id) + '" title="' + esc(srec.name + ' — 기업 정보·컨택 포인트 보기') + '">' + esc(t.name) + '</a>' +
          (srec.ct ? ' <span class="nlic-ct" title="' + esc('컨택 ' + (srec.ct.n || '') + (srec.ct.t ? ' · ' + srec.ct.t : '')) + '">컨택 ' + esc(ctn || '있음') + '</span>' : '');
      } else {
        nameH = '<b>' + esc(t.name) + '</b>';
      }
      h += '<li style="padding:5px 0;border-bottom:1px dashed #262c36;font-size:12.5px;line-height:1.45">' +
        nameH + (t.rel === '소유·자가운영' ? ' <em style="font-style:normal;font-size:10.5px;color:#6ee7b5;border:1px solid #2c5a43;border-radius:3px;padding:0 3px">소유·자가운영</em>' : '') +
        '<div style="color:#a9b2be;font-size:11.5px">' + esc((area.join(' · ') || '면적 미기재') + (t.law ? ' · ' + t.law : '') + (t.reg ? ' · 등록 ' + t.reg : '')) + '</div></li>';
    });
    h += '</ul></div>';
    return h;
  }

  function assetDetailHTML(p) {
    var a = assetX(p.id), c = capOf(p);
    var h = '<div class="dsum">' +
      '<div><b>' + esc(fmtMat(p.mat)) + '</b>만기</div>' +
      '<div><b>' + (p.area ? num(p.area) : '미기재') + '</b>면적(평)</div>' +
      '<div><b>' + (p.value ? num(p.value) : '미확보') + '</b>금액(억)</div>' +
      '<div><b>' + esc(propStatusText(p) || '미기재') + '</b>상태' + (propStatusText(p) !== String(p.status || '') ? ' <span class="badge b-hold">수정됨</span>' : '') + '</div>' +
      '<div><b>' + esc(pmetaGrade(p)) + '</b>자본구조 등급</div></div>';

    /* 매입가 기준 수익성 · 밸류애드 가능성 카드 (잣대 v1 · cm-score.js) */
    if (window.JKCM_SCORE) { try { h += window.JKCM_SCORE.assetCardHTML(p); } catch (e) { /* noop */ } }
    /* 2026-12-23 — 역산 매각가 · 매도인 IRR 카드 (하단에 매도인 매입원본 고정 표시) */
    if (window.JKCM_EXIT) { try { h += window.JKCM_EXIT.assetCardHTML(p); } catch (e) { /* noop */ } }

    h += anaHTML(p);

    /* 📚 딜 자료실 — off-008(종로플레이스) · log-049(김포 고촌 KMTC물류센터) */
    if (dealRoomMod(p.id)) h += dealRoomHTML(p);

    /* 예상매물 사전검토 후보 — 2026-12-23 지시: 분석 탭(개략설계→밸류에이션)의 결과를 보고 고르는 자리로, 탭 블록 바로 뒤에 둔다.
       밸류에이션을 보는 관리자 전용 입력 장치라 관리자 외에는 숨깁니다(2026-12-23). */
    /* 예상매물 사전검토 후보 — 2026-12-24 지시: 오피스·물류는 섹터가 같으면 자동 후보. 칩은 호텔 전환·데이터센터 전환만. */
    var pcAuto = precheckAutoOf(p);
    var pcStored = precheckStored(p.id);
    if (isAdminMode()) {
      var pcLabs = [];
      if (pcAuto) pcLabs.push(esc(pcAuto) + '(자동)');
      if (pcStored) pcLabs.push(esc(precheckName(pcStored)));
      var pcBlock = '<div id="precheck-' + esc(p.id) + '" style="margin-top:8px">' +
        '<h3 style="margin:0 0 6px;font-size:13px;font-weight:700;color:var(--ink)">예상매물 사전검토 후보 <span class="sub2" style="font-weight:400">오피스·물류는 섹터가 같으면 자동으로 올라갑니다 — 호텔 전환·데이터센터 전환이 가능할 때만 누르십시오</span></h3><div class="chips">' +
        PRECHECK_CHIPS.map(function (c) {
          return '<button type="button" class="chip' + (pcStored === c[0] ? ' on' : '') + '" data-precheck="' + esc(p.id) + '|' + esc(c[0]) + '">' + esc(c[1]) + '</button>';
        }).join('') +
        (pcStored ? '<button type="button" class="chip x" data-precheck="' + esc(p.id) + '|">해제</button>' : '') +
        '</div>' + (pcLabs.length
          ? '<p class="kv-note">현재 사전검토 후보 — <b>' + pcLabs.join(' · ') + '</b> — 2027 사업계획 탭의 해당 섹터 사전검토 항목에 표시됩니다.</p>'
          : '<p class="kv-note">오피스·물류는 섹터가 같으면 자동으로 그 섹터 사전검토 후보에 올라갑니다. 호텔 전환·데이터센터 전환이 가능한 물건만 위 칩을 누르십시오.</p>') + '</div>';
      h += '<div class="dsec pcsec">' + pcBlock + '</div>';
    }

    h += '<div class="dcols"><div class="dcol">';
    h += '<div class="dsec"><h3>① 기본</h3><dl class="kv">' +
      '<dt>용도</dt><dd>' + secTag(p.sec) + (p.form ? ' <span class="badge b-hold">' + esc(p.form) + '</span>' : '') + '</dd>' +
      '<dt>권역</dt><dd>' + esc(zoneValOf(p, p.sec) || p.zone || '-') + '</dd>' +
      '<dt>위치</dt><dd>' + esc(p.where || p.region || '-') + '</dd>' +
      '<dt>운용사(매도인 측)</dt><dd>' + ownLink(p.owner) + '</dd>' +
      '<dt>만기</dt><dd>' + esc(fmtMat(p.mat)) + (p.matType ? ' · ' + esc(p.matType) : '') + '</dd>' +
      '<dt>면적·규모</dt><dd>' + esc(p.size || (p.area ? num(p.area) + '평' : '미기재')) + '</dd>' +
      '<dt>금액</dt><dd>' + (p.value ? nf.format(p.value) + '억 (' + esc(p.basis || '보도 금액') + ')' : '미공개') + '</dd>' +
      (p.buy ? (function () {
        var B = window.JKCM_BUY || null;
        var lab = B ? B.buyLabel(p, p.buy) : (nf.format(p.buy) + '억 · ' + (p.buyAt || '미상') + ' 매입');
        return '<dt>매입가·시점</dt><dd><b>' + esc(lab) + '</b>' +
          (B && B.stakeWarn(p) ? ' <span class="buywarn">' + esc(B.stakeWarn(p)) + '</span>' : '') +
          (B && B.scopeWarn(p) ? ' <span class="buywarn">' + esc(B.scopeWarn(p)) + '</span>' : '') +
          (p.buyConf ? ' <span class="sub2">' + esc(p.buyConf) + '</span>' : '') + '</dd>';
      })() : '') +
      '<dt>자문사</dt><dd>' + ((p.advs && p.advs.length) ? esc(advNames(p)) + (p.advUnconfirmed ? ' <span class="badge b-hold">확인 중</span>' : '') + (p.stage ? ' <span class="badge b-hold">' + esc(STAGE_LABEL[p.stage] || p.stage) + '</span>' : '') : (p.advNote ? '<span class="mut">자문사 미확인</span>' : '<span class="mut">자문사 미선정</span>') + (p.stage ? ' <span class="badge b-hold">' + esc(STAGE_LABEL[p.stage] || p.stage) + '</span>' : '')) + (p.advNote ? ' <span class="sub2">' + esc(p.advNote) + '</span>' : '') + '</dd>' +
      (uyupExtraOf(p) ? '<dt>우협 대상</dt><dd><b>' + esc(uyupExtraOf(p)) + '</b> 우협</dd>' : '') +
      '<dt>출처</dt><dd class="srcq">' + (Array.isArray(p.src)
        ? p.src.map(function (s) { return s.url ? '<a class="lnk" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.label || s.url) + '</a>' : esc(s.label || s); }).join(' · ')
        : esc(p.src || '-')) + '</dd>' +
      '</dl></div>';

    /* 🏭 입주업체 현황 — 물류 물건 상세에만 표시 (2026-12-25) */
    if (p.sec === '물류' && window.JKCM_NLIC) { try { h += nlicTenantsHTML(p); } catch (eNlic) { /* noop */ } }

    /* 판단 층 — cm2027 과 같은 값. 2026-12-24 지시로 '수임 추진·보류·미정' 3개만 둡니다. */
    h += '<div class="dsec"><h3>② 판단 <span class="sub2">' + (isTeam() ? '회의에서 정하는 값 · 관리자만 변경' : '회의에서 정하는 값 · 서버에 자동 저장') + '</span></h3>' +
      '<div class="chips">' + JUDGE_OPTS.map(function (s) {
        var on = judgeNorm((ST.judge || {})[p.id]) === s[0];
        if (isTeam()) return '<span class="chip ro' + (on ? ' on' : '') + '" title="관리자만 변경">' + esc(s[1]) + '</span>';
        return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-judge="' + esc(p.id) + '|' + s[0] + '">' + esc(s[1]) + '</button>';
      }).join('') + '</div>' +
      '<p class="kv-note">상태를 정하고 아래 기록에 근거를 남기면 회의 탭·운용사 카드에 함께 뜹니다. 시트에 남긴 값(CM·상태·CM·메모)이 있으면 여기에 표시합니다' +
      ((a.cm && a.cm['상태']) ? ' — 현재 <b>' + esc(judgeLabel(a.cm['상태'])) + '</b>' : ' — 아직 시트에 저장된 판단 없음') + '.</p></div>';

    h += '<div class="dsec"><h3>③ 자본구조</h3>' + capHTML(p) + '</div>';
    h += '<div class="dsec"><h3>④ 판단 근거</h3>' + analysisHTML(p, a) + '</div>';
    h += '</div><div class="dcol">';

    h += '<div class="dsec"><h3>⑤ 자문사 진행</h3>' + stageHTML(p) + '</div>';
    h += '<div class="dsec"><h3>⑥ 매각 정보 <span class="sub2">말한 내용을 그대로 입력</span></h3>' + saleHTML(p) + '</div>';
    h += '<div class="dsec"><h3>⑦ 활동 기록 ' + lang(readAct('asset', p.id).length) + '건 <span class="sub2">접촉 단계 ' + esc(contactStage('asset', p.id)) + '</span></h3>' + actListHTML('asset', p.id) + actFormHTML('asset', p.id) + '</div>';
    h += '</div></div>';

    h += '<div class="dacts"><button class="btn sm" type="button" data-kind="asset" data-id="' + esc(p.id) + '" data-mapto="' + esc(p.id) + '">지도에서 보기</button>' +
      (p.lat && p.lng ? '<button class="btn sm" type="button" data-3dopen="' + esc(p.id) + '" title="이 물건 한 건만 3D 지도에 찍고 스펙 기반 추정 매스·실내외 3D를 봅니다">🧊 3D로 보기</button>' : '') +
      '<button class="btn sm locchk-trigger" type="button" data-locchk="' + esc(p.id) + '" aria-expanded="false" title="주소·좌표를 외부 지도(카카오맵·네이버지도)에서 교차 확인">📍 위치 확인</button>' +
      (ownKeys(p.owner).length ? '<button class="btn sm" type="button" data-kind="owner" data-id="' + esc(ownKeys(p.owner)[0]) + '">운용사 카드 열기</button>' : '') +
      '<button class="btn sm" type="button" data-doc="' + esc(p.id) + '">📄 자료 만들기 (티저·IM)</button>' +
      '<a class="btn sm" href="#/tm/' + esc(p.id) + '" data-tmgo="1">📝 티저·TM 작성</a>' +
      '<button class="btn sm" type="button" data-close2="asset|' + esc(p.id) + '">닫기</button></div>';
    return h;
  }
  function stageOf(p) {
    var o = (ST.stage || {})[p.id];
    return o || p.stage || '';
  }
  function stageHTML(p) {
    var cur = stageOf(p);
    var h = '<div class="chips">' + STAGE_KEYS.map(function (s) {
      return '<button type="button" class="chip' + (cur === s[0] ? ' on' : '') + '" data-stage="' + esc(p.id) + '|' + s[0] + '">' + esc(s[1]) + '</button>';
    }).join('') + '</div>';
    h += '<p class="kv-note">자문사: ' + ((p.advs && p.advs.length) ? esc(advNames(p)) + (p.advUnconfirmed ? ' <b>(확인 중)</b>' : '') : (p.advNote ? '<b>미확인</b>' : '<b>자문사 미선정</b>')) +
      (p.advNote ? ' — ' + esc(p.advNote) : '') +
      ' · 단계는 물건별 값입니다(운용사 대표값 아님). RFP 작성·발송·제안서 접수 기록을 남기면 단계가 함께 움직입니다.</p>';
    var x = assetX(p.id);
    if (x.cm && x.cm['근거']) h += '<p class="kv-note srcq">' + esc(x.cm['근거']) + '</p>';
    return h;
  }

  function pmetaGrade(p) {
    var c = capOf(p);
    return c ? capGrade(c.grade) : '미확보';
  }
  function capHTML(p) {
    var c = capOf(p);
    if (!c) return '<p class="kv-note">자본구조 미확보 — 통합 물건 DB에 차입·금리·LTV 기록이 없습니다(추정으로 채우지 않음).</p>';
    var rows = [];
    if (c.ltv) rows.push(['LTV', c.ltv]);
    if (c.rate) rows.push(['금리', c.rate]);
    if (c.mat) rows.push(['만기', c.mat]);
    if (c.loan) rows.push(['대출', c.loan]);
    if (c.equity) rows.push(['에쿼티', c.equity]);
    if (c.lender) rows.push(['대주', c.lender]);
    var B = window.JKCM_BUY || null;
    var meta = B && B.capMeta ? B.capMeta(p, c) : null;
    var metaH = meta ? ('<p class="kv-note capmeta"><b>' + esc(meta.badge) + '</b>' + (meta.line ? ' — ' + esc(meta.line) : '') + '</p>') : '';
    var buyH = B && ((p.buy != null && p.buy !== '') || /매입|인수|취득/.test(String(p.basis || ''))) ? ('<p class="kv-note">매입가 ' + esc(B.buyLabel(p, p.buy != null ? p.buy : p.value)) + (B.stakeWarn(p) ? ' · ' + esc(B.stakeWarn(p)) : '') + '</p>') : '';
    return buyH + metaH + '<div class="capchips">' + rows.map(function (r) {
      return '<div class="capchip"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>';
    }).join('') + '</div>' +
      '<p class="kv-val">' + esc(c.txt || '') + '</p>' +
      '<p class="kv-note">' + ((c.ltv || c.rate) ? '기록입니다 — 밸류에이션·역산·순위 계산에는 <b>LTV 60% · 금리 5.7% 일괄 가정</b>을 씁니다(전 물건 · 자본구조 기록 금리·LTV 승계 안 함, 2026-12-24). ' : '') + '등급 <span class="badge ' + capClass(c.grade) + '">' + esc(capGrade(c.grade)) + '</span>' + (c.src ? ' · 출처 ' + esc(c.src) : '') + '</p>';
  }
  function analysisHTML(p, a) {
    var h = '';
    if (a.cm) {
      h += '<div class="cms"><div class="cmchips">' +
        ['대상', '기준', '시점', '주력'].filter(function (k) { return a.cm[k]; }).map(function (k) {
          return '<div class="capchip"><span>' + esc(k) + '</span><b>' + esc(a.cm[k]) + '</b></div>';
        }).join('') + '</div>' +
        (a.cm['근거'] ? '<p class="kv-val">' + esc(a.cm['근거']) + '</p>' : '') +
        '<p class="kv-note">출처 통합 물건 DB assets `facts` — CM 조사 라벨' + (a.cm['갱신'] ? ' · 갱신 ' + esc(a.cm['갱신']) : '') + '</p></div>';
    }
    var skip = ['CM·대상', 'CM·기준', 'CM·시점', 'CM·근거', 'CM·갱신', 'CM·주력', '자본구조', '자본구조 신뢰도', '자본구조 출처'];
    var rest = (a.facts || []).filter(function (f) { return skip.indexOf(f.l) < 0; });
    if (rest.length) {
      h += '<dl class="kv wide">' + rest.map(function (f) {
        return '<dt>' + esc(f.l.replace(/^CM·/, '')) + '</dt><dd>' + esc(f.v) + '</dd>';
      }).join('') + '</dl>';
    }
    if (!a.cm && !rest.length) {
      h += '<p class="kv-note">이 물건은 통합 물건 DB에 조사 기록이 아직 없습니다. 확인된 것만 다음 조사에서 채웁니다.</p>';
    }
    if (p.note) h += '<div class="dsec2"><h4>확인된 사실</h4><p class="kv-note">' + esc(p.note) + '</p></div>';
    if (p.prep) h += '<div class="dsec2"><h4>다음에 확인할 것</h4><p class="kv-note">' + esc(p.prep) + '</p></div>';
    if (a.sheetOwner) h += '<p class="kv-note srcq">시트 운용사 표기: ' + esc(a.sheetOwner) + (a.maturity ? ' · 시트 만기 ' + esc(a.maturity) : '') + (a.price ? ' · ' + esc(a.price) : '') + '</p>';
    return h;
  }

  /* ── 상세 열기 — 오른쪽 패널 대신 그 행 아래에서 펼칩니다 ──────────────
     · 물건·운용사·기업 모두 같은 방식(행 아래 세로 펼침).
     · 다른 탭 항목(운용사 등)을 누르면 그 탭으로 가서 그 항목을 펼칩니다. */
  function openDrawer(kind, id) {
    if (modalEl) closeModal();
    if (kind === 'owner') {
      ST.open = ST.open || {};
      ST.open['owner:' + id] = 1; save();
      if ((location.hash || '').indexOf('#/customers') === 0) { route(); }
      else { location.hash = '#/customers/amc'; return; }
      setTimeout(function () {
        var el = document.getElementById('w-owner-' + id);
        if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
      }, 60);
      return;
    }
    openDetail(kind, id);
  }
  function closeDrawer() {
    ST.open = {}; save();
    var y = window.scrollY;
    route();
    window.scrollTo(0, y);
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
      '<p class="lead">자문사 딜 ' + nf.format(META.advisorDeals || 0) + '건(' + esc(META.advisorAsOf || '') + ' 기준)입니다. 자문사를 누르면 맡은 딜을 단계별로 확인할 수 있습니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(META.advisorAsOf || '') + '<br>자문사 딜 ' + nf.format(META.advisorDeals || 0) + '건</div></div>';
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
          '<td>' + esc(STAGE_LABEL[p.stage] || '-') + '</td><td class="tx">' + esc(advNames(p) || (p.advNote ? '미확인' : '-')) + '</td>' +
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
  /* ────────────────────────── 🌐 지도 위치 검색(카카오 주소·장소) · 지도 클릭 위치 팝업 · 로드뷰 (2026-12-20) ──────────────────────────
     · 검색창(#mapq): 내부 DB 전체 검색(pass→propHay)과 함께 카카오 주소(지번·도로명)·장소/건물·사업지 키워드 검색을 병행
       → "지도에서 찾은 위치" 후보 → 누르면 지도 이동 + 파란 핀 + 주소 팝업
     · 지도 클릭·로드뷰는 assets/map.js(JKMap) 가 그립니다. 로드뷰는 지도 내 [📷 로드뷰] · 팝업 [📷 로드뷰] ·
       물건 상세 카드 [📷 로드뷰] 모두 JKMap.openRoadview 하나로 엽니다. */
  var JGEO = { results: [], q: '', seq: 0, timer: 0, geocoder: null, places: null };
  function jgeoNorm(s) { return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, ''); }
  function hasKakaoGeo() {
    try { return !!(window.kakao && kakao.maps && kakao.maps.services && typeof kakao.maps.services.Geocoder === 'function'); } catch (e) { return false; }
  }
  function jgeoFields(r) {
    var a = (r && r.address) || null;
    var ra = (r && (r.road_address || r.roadAddress)) || null;
    return {
      jibun: (a && a.address_name) || (r && r.address_name) || '',
      road: (ra && ra.address_name) || '',
      building: (ra && ra.building_name) || (r && r.place_name) || ''
    };
  }
  function jgeoMerge(places, addrs) {
    var seen = {}, out = [];
    function add(x) {
      var k = jgeoNorm(x.title) + '|' + x.lat.toFixed(4) + ',' + x.lng.toFixed(4);
      if (seen[k]) return;
      if (x.kind === 'addr' && x.building && seen['b|' + jgeoNorm(x.building)]) return;
      seen[k] = 1;
      if (x.kind === 'place' && x.building) seen['b|' + jgeoNorm(x.building)] = 1;
      out.push(x);
    }
    addrs.forEach(add);
    places.forEach(add);
    return out;
  }
  function jgeoSearchAll(q, cb) {
    q = String(q == null ? '' : q).trim();
    if (!q || !hasKakaoGeo()) { cb([]); return; }
    if (!JGEO.geocoder) { try { JGEO.geocoder = new kakao.maps.services.Geocoder(); } catch (e0) { /* noop */ } }
    if (!JGEO.places) { try { JGEO.places = new kakao.maps.services.Places(); } catch (e1) { /* noop */ } }
    var outAddr = [], outPlace = [], done = 0, fired = false;
    function finish() { if (fired) return; fired = true; cb(jgeoMerge(outPlace, outAddr).slice(0, 8)); }
    function tick() { done++; if (done >= 2) finish(); }
    try {
      if (JGEO.geocoder) {
        JGEO.geocoder.addressSearch(q, function (res, st) {
          if (st === kakao.maps.services.Status.OK && res && res.length) {
            outAddr = res.slice(0, 5).map(function (r) {
              var f = jgeoFields(r);
              return { kind: 'addr', title: r.address_name || f.jibun, sub: [f.road, f.building].filter(Boolean).join(' · '), lat: Number(r.y), lng: Number(r.x), addr: f.jibun || r.address_name || '', road: f.road, building: f.building };
            }).filter(function (x) { return isFinite(x.lat) && isFinite(x.lng); });
          }
          tick();
        });
      } else tick();
      if (JGEO.places) {
        JGEO.places.keywordSearch(q, function (res, st) {
          if (st === kakao.maps.services.Status.OK && res && res.length) {
            outPlace = res.slice(0, 8).map(function (r) {
              var cat = String(r.category_name || '').split(' > ').pop();
              return { kind: 'place', title: r.place_name || r.address_name, sub: [cat, r.road_address_name || r.address_name].filter(Boolean).join(' · '), lat: Number(r.y), lng: Number(r.x), addr: r.address_name || '', road: r.road_address_name || '', building: r.place_name || '' };
            }).filter(function (x) { return isFinite(x.lat) && isFinite(x.lng); });
          }
          tick();
        });
      } else tick();
      setTimeout(function () { if (!fired) finish(); }, 8000);
    } catch (e) { finish(); }
  }
  function renderJGeoResults() {
    var box = $('#jgeoResults');
    if (!box) return;
    var q = JGEO.q, list = JGEO.results || [];
    if (!q || !list.length) { box.innerHTML = ''; box.classList.add('hide'); return; }
    box.innerHTML = '<div class="jgeo-h"><b>🌐 지도에서 찾은 위치</b><span>' + nf.format(list.length) + '곳<button type="button" class="jgeo-x" data-jgeox aria-label="닫기">×</button></span></div>' +
      list.map(function (x, i) {
        return '<button type="button" class="jgeo-item" data-jgeo="' + i + '" role="option">' +
          '<span class="jgeo-kind ' + x.kind + '">' + (x.kind === 'addr' ? '지번·도로명' : '건물·장소') + '</span>' +
          '<span class="jgeo-txt"><b>' + esc(x.title) + '</b><em>' + esc(x.sub || '') + '</em></span>' +
          '<span class="jgeo-arrow" aria-hidden="true">→</span></button>';
      }).join('') +
      '<div class="jgeo-foot">카카오맵 주소·장소 검색 · 선택하면 지도로 이동합니다</div>';
    box.classList.remove('hide');
  }
  function clearJGeoResults() {
    JGEO.seq++;
    JGEO.results = []; JGEO.q = '';
    var box = $('#jgeoResults');
    if (box) { box.innerHTML = ''; box.classList.add('hide'); }
  }
  function runJGeoSearch(q, onDone) {
    q = String(q == null ? '' : q).trim();
    if (q.length < 2 || !hasKakaoGeo()) { clearJGeoResults(); if (onDone) onDone([]); return; }
    var my = ++JGEO.seq;
    JGEO.q = q;
    jgeoSearchAll(q, function (list) {
      if (my !== JGEO.seq) return;
      JGEO.results = list;
      renderJGeoResults();
      if (onDone) onDone(list);
    });
  }
  function applyJGeoPoint(p) {
    if (!p || !isFinite(p.lat) || !isFinite(p.lng)) return;
    try { closeMapSide(); } catch (e0) { /* noop */ }
    if (window.JKMap) {
      try { window.JKMap.focusPoint(p.lat, p.lng, 4); } catch (e1) { /* noop */ }
      try { window.JKMap.showPoint(p.lat, p.lng, { title: p.title, addr: p.addr, road: p.road, building: p.building }); } catch (e2) { /* noop */ }
    }
    clearJGeoResults();
  }
  /* 물건 검색용 색인 — 이름·위치뿐 아니라 운용사·상태·단계·용도·메모·출처 등 모든 문자열 필드를 포함 (2026-12-20) */
  function propHay(p) {
    if (!p) return '';
    return [p.id, p.ref, p.name, p.where, p.region, p.owner, p.ownerRaw, p.sec, p.status, p.stage, p.deal, p.zone,
      p.mat, p.matType, p.basis, p.src, p.source, p.note, p.prep, p.q, p.size, p.det, p.buy, p.buyAt, p.lease, p.cap,
      p.price, p.proj, p.why, p.advNote, p.cg].filter(function (v) { return v != null && typeof v !== 'object'; }).join(' ');
  }
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-jgeo],[data-jgeox],[data-jpin-rv],[data-jpin-close],[data-maproadview],[data-gnroadview]') : null;
    if (!t) return;
    if (t.hasAttribute('data-jgeo')) { e.preventDefault(); var p = (JGEO.results || [])[+t.getAttribute('data-jgeo')]; if (p) applyJGeoPoint(p); return; }
    if (t.hasAttribute('data-jgeox')) { e.preventDefault(); clearJGeoResults(); return; }
    if (t.hasAttribute('data-jpin-rv')) { e.preventDefault(); if (window.JKMap && window.JKMap.openRoadviewAtPoint) window.JKMap.openRoadviewAtPoint(); return; }
    if (t.hasAttribute('data-jpin-close')) { e.preventDefault(); if (window.JKMap) window.JKMap.clearPoint(); return; }
    if (t.hasAttribute('data-maproadview')) {
      e.preventDefault();
      var id = t.getAttribute('data-maproadview');
      var pr = PROPS.filter(function (x) { return x.id === id; })[0];
      if (pr && pr.lat && pr.lng && window.JKMap) window.JKMap.openRoadview({ lat: Number(pr.lat), lng: Number(pr.lng), name: pr.name || '' });
      return;
    }
    if (t.hasAttribute('data-gnroadview')) {
      e.preventDefault();
      var no = t.getAttribute('data-gnroadview');
      var gb = GNB.filter(function (x) { return String(x.no) === String(no); })[0];
      if (gb && gb.lat && gb.lng && window.JKMap) window.JKMap.openRoadview({ lat: Number(gb.lat), lng: Number(gb.lng), name: gb.name || '' });
      return;
    }
  });
  /* 🏛️ 종전부동산 카드·탭 상세의 지도 연동 버튼 (2026-12-23) — 탭·2D 카드 어디서든 같은 위임 핸들러가 받습니다. */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-gov-map],[data-gov-submap],[data-gov-tab]') : null;
    if (!t) return;
    if (t.hasAttribute('data-gov-map')) { e.preventDefault(); govGoMap(t.getAttribute('data-gov-map'), -1); return; }
    if (t.hasAttribute('data-gov-submap')) {
      e.preventDefault();
      var p = String(t.getAttribute('data-gov-submap')).split('|');
      govGoMap(p[0], parseInt(p[1], 10));
      return;
    }
    if (t.hasAttribute('data-gov-tab')) { e.preventDefault(); window.JKCM_GOV_TAB(t.getAttribute('data-gov-tab')); return; }
  });

  var MAPST = { sec: 'ALL', q: '', sel: '', own: '', fitNext: false };
  /* 좁은 화면(모바일)에서는 오른쪽 판넬 대신 화면 아래에서 올라오는 시트로 씁니다. */
  function mapIsNarrow() { try { return window.matchMedia('(max-width:1100px)').matches; } catch (e) { return window.innerWidth <= 1100; } }

  /* 상태 배지 — 긴 설명문은 첫 절까지만 줄여 배지에 넣습니다(전체 문장은 물건 상세에 있습니다). */
  function mapStatus(p) {
    if (p.stage && STAGE_LABEL[p.stage]) return { txt: STAGE_LABEL[p.stage], cls: p.stage === 'done' ? 'b-del' : 'b-ex' };
    /* '매각완료(2026-11-25 · 매수자 · 금액)' 꼴은 괄호 안 날짜까지만 배지에 넣습니다. */
    var raw = String(p.status || '');
    var mm = raw.match(/^([^(·—]{1,12})\((\d{4}[.\-]\d{1,2}[.\-]\d{1,2})/);
    var t = mm ? (mm[1].trim() + '(' + mm[2].trim() + ')') : raw.split(/[,·—]/)[0].trim();
    if (!t) return null;
    if (t.length > 16) t = t.slice(0, 15) + '…';
    var cls = /종결|매각완료|중단|철회|없음/.test(t) ? 'b-del' : /검토|모니터링|예상|전망|가능성/.test(t) ? 'b-hold' : /매각|입찰|마케팅|추진|클로징|선정/.test(t) ? 'b-ex' : 'b-hold';
    return { txt: t, cls: cls };
  }

  /* ── 📍 위치 확인 (2026-12-25 지시, 2026-12-28 개편) ─────────────────────────────
     · 「위치 확인」은 외부 지도(카카오맵·네이버지도)에서 좌표·주소를 교차 확인하는 작은 팝오버입니다.
       팝오버 맨 위에 「🗺 캐마 지도에서 보기」를 두어 한 번에 캐마 지도 #/map/<id> 의 물건 핀으로 갑니다(팝오버는 닫힘).
       그 아래 외부 지도 링크(좌표가 있으면 좌표로 — 카카오맵 link/map·네이버지도 c=, 없으면 주소·물건명 검색)와 주소·좌표 복사를 둡니다.
       자산 DB 좌표(coords.js)는 고치지 않으며, 추정 좌표를 넣지 않습니다. */
  var LOCCHK = { el: null, id: '', btn: null };
  function locHasCoord(p) { return !!(p && p.lat && p.lng && isFinite(Number(p.lat)) && isFinite(Number(p.lng))); }
  function locAddrOf(p) { return String((p && (p.where || p.region)) || '').trim(); }
  function locLinks(p) {
    var has = locHasCoord(p);
    var name = String((p && p.name) || '').trim();
    var addr = locAddrOf(p);
    var q = addr || name;
    if (has) {
      var lat = Number(p.lat), lng = Number(p.lng);
      return {
        has: true,
        kakao: 'https://map.kakao.com/link/map/' + encodeURIComponent(name || addr || '위치') + ',' + lat + ',' + lng,
        naver: 'https://map.naver.com/p/?c=' + lng.toFixed(6) + ',' + lat.toFixed(6) + ',16',
        kakaoSearch: 'https://map.kakao.com/link/search/' + encodeURIComponent(q || name),
        naverSearch: 'https://map.naver.com/p/search/' + encodeURIComponent(q || name)
      };
    }
    return {
      has: false, kakao: '', naver: '',
      kakaoSearch: 'https://map.kakao.com/link/search/' + encodeURIComponent(q || name),
      naverSearch: 'https://map.naver.com/p/search/' + encodeURIComponent(q || name)
    };
  }
  function locCoordTxt(p) { return locHasCoord(p) ? (Number(p.lat).toFixed(6) + ', ' + Number(p.lng).toFixed(6)) : ''; }
  function locChkHTML(p) {
    var has = locHasCoord(p);
    var L = locLinks(p);
    var addr = locAddrOf(p) || '주소 미기재';
    var h = '<div class="locchk-hd"><b>📍 위치 확인</b><span class="locchk-tag' + (has ? ' ok' : '') + '">' + (has ? '좌표 있음' : '좌표 미확보') + '</span><button type="button" class="locchk-x" data-locchk-close aria-label="위치 확인 닫기">×</button></div>';
    h += '<div class="locchk-nm">' + esc(p.name || '') + '</div>';
    h += '<div class="locchk-row"><span>주소</span><b>' + esc(addr) + '</b>' +
      '<button type="button" class="locchk-cp" data-locchk-copy="' + esc(addr) + '">복사</button></div>';
    if (has) {
      h += '<div class="locchk-row"><span>좌표</span><b>' + locCoordTxt(p) + '</b>' +
        '<button type="button" class="locchk-cp" data-locchk-copy="' + locCoordTxt(p) + '">복사</button></div>';
      if (p.cg || p.cp) h += '<div class="locchk-row"><span>좌표 등급</span><b>' + esc([p.cg || '', p.cp || ''].filter(Boolean).join(' · ')) + '</b></div>';
    } else {
      h += '<p class="locchk-warn">자산 DB에 등록된 좌표가 없어 캐마 지도에는 핀이 찍히지 않습니다. 아래 외부 지도에서 주소·물건명으로 확인하세요(추정 좌표를 넣지 않았습니다).</p>';
    }
    /* 2026-12-28 — 캐마 내부 지도(#/map/<id>)로 바로 가는 주 버튼. 외부 지도 교차 확인은 그 아래에 그대로 둡니다. */
    var onMap = (location.hash || '') === '#/map/' + p.id;
    h += '<button type="button" class="locchk-go" data-locchk-map="' + esc(p.id) + '" title="캐마 지도에서 이 물건의 핀으로 이동">🗺 캐마 지도에서 보기' + (onMap ? ' (지금 지도)' : '') + '</button>';
    h += '<div class="locchk-links">' +
      (has
        ? '<a class="locchk-a" href="' + esc(L.kakao) + '" target="_blank" rel="noopener noreferrer">카카오맵에서 보기 ↗</a>' +
          '<a class="locchk-a" href="' + esc(L.naver) + '" target="_blank" rel="noopener noreferrer">네이버지도에서 보기 ↗</a>' +
          '<span class="locchk-sub"><a href="' + esc(L.naverSearch) + '" target="_blank" rel="noopener noreferrer">네이버지도 주소·물건명 검색 ↗</a></span>'
        : '<a class="locchk-a" href="' + esc(L.kakaoSearch) + '" target="_blank" rel="noopener noreferrer">카카오맵에서 찾기 ↗</a>' +
          '<a class="locchk-a" href="' + esc(L.naverSearch) + '" target="_blank" rel="noopener noreferrer">네이버지도에서 찾기 ↗</a>') +
      '</div>' +
      '<p class="locchk-note">캐마 지도 핀은 자산 DB 등록 좌표 기준입니다. 외부 지도에서 교차 확인하세요.</p>';
    return h;
  }
  function closeLocChk() {
    if (LOCCHK.el && LOCCHK.el.parentNode) LOCCHK.el.parentNode.removeChild(LOCCHK.el);
    if (LOCCHK.btn) { try { LOCCHK.btn.classList.remove('on'); LOCCHK.btn.setAttribute('aria-expanded', 'false'); } catch (e0) { /* noop */ } }
    LOCCHK.el = null; LOCCHK.id = ''; LOCCHK.btn = null;
  }
  function copyFallback(txt) {
    try {
      var ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
    } catch (e) { /* noop */ }
  }
  function copyTxt(txt, btn) {
    var done = function () {
      if (!btn || !btn.parentNode) return;
      var o = btn.textContent; btn.textContent = '복사됨'; btn.classList.add('on');
      setTimeout(function () { if (btn.parentNode) { btn.textContent = o; btn.classList.remove('on'); } }, 1200);
    };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(done, function () { copyFallback(txt); done(); }); return; }
    } catch (e) { /* noop */ }
    copyFallback(txt); done();
  }
  function openLocChk(btn, id) {
    var p = PROPS.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    if (LOCCHK.el && LOCCHK.id === id && LOCCHK.btn === btn) { closeLocChk(); return; }
    closeLocChk();
    var el = document.createElement('div');
    el.className = 'locchk'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '위치 확인 — ' + (p.name || ''));
    el.innerHTML = locChkHTML(p);
    document.body.appendChild(el);
    var r = btn.getBoundingClientRect();
    var vw = window.innerWidth || document.documentElement.clientWidth;
    var vh = window.innerHeight || document.documentElement.clientHeight || 800;
    var w = Math.min(336, vw - 16);
    el.style.width = w + 'px';
    el.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + 'px';
    el.style.top = Math.max(8, Math.min(r.bottom + 6, vh - 40)) + 'px';
    /* 버튼 아래로 넘치면 버튼 위로 올립니다. */
    var eh = el.offsetHeight || 240;
    if (r.bottom + 6 + eh > vh - 8) el.style.top = Math.max(8, r.top - eh - 6) + 'px';
    LOCCHK.el = el; LOCCHK.id = id; LOCCHK.btn = btn;
    try { btn.classList.add('on'); btn.setAttribute('aria-expanded', 'true'); } catch (e1) { /* noop */ }
  }
  function noCoordBannerHTML(p) {
    var L = locLinks(p);
    var addr = locAddrOf(p);
    return '<div class="kmap-nocoord" id="kmapNoCoord" role="status">' +
      '<div class="knc-t"><b>📍 좌표 미확보 — 「' + esc(p.name) + '」</b><span class="mc-cg">좌표 미확보</span></div>' +
      '<span class="knc-d" id="kncStatus">자산 DB에 등록된 좌표가 없어 이 물건의 핀을 지도에 찍지 못했습니다. 주소로 임시 위치를 찾는 중…</span>' +
      (addr ? '<span class="knc-addr">주소: ' + esc(addr) + '</span>' : '') +
      '<span class="knc-act"><a class="btn sm" target="_blank" rel="noopener noreferrer" href="' + esc(L.kakaoSearch) + '">카카오맵에서 찾기 ↗</a>' +
      '<a class="btn sm" target="_blank" rel="noopener noreferrer" href="' + esc(L.naverSearch) + '">네이버지도에서 찾기 ↗</a>' +
      '<button class="btn sm" type="button" data-locchk="' + esc(p.id) + '" aria-expanded="false">📍 위치 확인</button></span></div>';
  }

  /* 지도 옆 카드 — 지도는 위치 판단용이라 목록의 전체 상세(assetDetailHTML)를 붙이지 않습니다.
     여섯 줄: 이름·위치 / 권역·용도·면적 / 운용사·만기 / 금액·평당가 / 탭핑·업데이트 / 버튼 두 개.
     값이 없는 줄은 통째로 빼고 '미확보'를 늘어놓지 않습니다. */
  function mapSideHTML(p) {
    var a = assetX(p.id) || {};
    var pin = pinned('asset', p.id);
    var st = mapStatus(p);
    var h = '<div class="msheet-h" id="msideGrip" title="아래로 내리면 접힙니다"><i></i></div><div class="mcard">';

    /* 1줄 — 물건명 · 상태 배지 · 닫기 */
    h += '<div class="mc-top"><b class="mc-nm">' + esc(p.name) + '</b>' +
      (st ? '<span class="badge ' + st.cls + '">' + esc(st.txt) + '</span>' : '') +
      '<button class="mc-x" type="button" id="msideClose" aria-label="닫기">닫기</button></div>';

    /* 위치 — 지도에서 어디인지가 먼저 보여야 합니다. 좌표 등급은 옆에 작게 */
    var where = p.where || p.region || '';
    var cg = p.cg ? '<span class="mc-cg">좌표 ' + esc(p.cg) + '</span>' : '';
    if (where || cg) h += '<p class="mc-where">' + (where ? '<span>' + esc(where) + '</span>' : '') + cg + '</p>';

    var row = function (k, v) { return v ? '<div class="mc-row"><span>' + k + '</span><b>' + v + '</b></div>' : ''; };

    /* 2줄 — 권역 · 용도 · 면적(평) */
    var zone = zoneValOf(p, p.sec);
    var reg = '';
    try { reg = (window.JKCM_EXIT && window.JKCM_EXIT.regionOf) ? window.JKCM_EXIT.regionOf(p) : ''; } catch (e0) { reg = ''; }
    h += row('권역·용도', [reg ? esc(reg) : (zone ? esc(zone) : ''), p.sec ? esc(p.sec) : '', p.area ? num(p.area) + '평' : ''].filter(Boolean).join(' · '));
    if (!(p.lat && p.lng)) h += '<p class="kv-note">좌표 미확인 — 지도에는 핀을 표시하지 않았습니다. 「📍 위치 확인」으로 외부 지도에서 주소로 확인할 수 있습니다.</p>';

    /* 3줄 — 운용사 · 만기 */
    h += row('운용사·만기', [p.owner ? esc(ownLabel(p.owner)) : '', p.mat ? esc(fmtMat(p.mat)) : ''].filter(Boolean).join(' · '));

    /* 4줄 — 금액(매입가·거론가) · 평당가 */
    var money = a.price ? esc(a.price) : (p.value ? (p.basis && p.basis !== '미공개' ? esc(p.basis) + ' ' : '') + nf.format(p.value) + '억' : '');
    if (money && p.value && p.area && !/평당/.test(a.price || '')) {
      money += ' · 평당 ' + nf.format(Math.round(p.value * 10000 / p.area)) + '만원';
    }
    h += row('금액', money);

    /* 5줄 — 탭핑 여부 · 최근 업데이트일 */
    var upd = '';
    readAct('asset', p.id).forEach(function (r) { var d = String(r.at || r.d || '').slice(0, 10); if (d > upd) upd = d; });
    if (!upd && a.cm && a.cm['갱신']) upd = String(a.cm['갱신']).slice(0, 10);
    var meta = '<span class="mc-pin' + (pin ? ' on' : '') + '">' + (pin ? '수임 추진' + (pin.at ? ' · ' + esc(String(pin.at).slice(5, 10)) : '') : judgeLabel((ST.judge || {})[p.id])) + '</span>' +
      (upd ? '<span class="mc-upd">업데이트 ' + esc(upd) + '</span>' : '');
    h += '<div class="mc-row mc-meta"><span>진행</span><b>' + meta + '</b></div>';

    /* 6줄 — 버튼 두 개 (2026-12-25 — 외부 「카카오맵」 링크를 「📍 위치 확인」 팝오버로 바꿈: 카카오맵·네이버지도·주소·좌표) */
    h += '<div class="mc-act"><a class="btn sm" href="#/asset/' + esc(p.id) + '">상세 열기</a>' +
      (p.lat && p.lng ? '<button class="btn sm map-rv-btn" type="button" data-maproadview="' + esc(p.id) + '" title="이 위치의 카카오 로드뷰를 엽니다">📷 로드뷰</button>' : '') +
      '<button class="btn sm locchk-trigger" type="button" data-locchk="' + esc(p.id) + '" aria-expanded="false" title="주소·좌표·외부 지도(카카오맵·네이버지도) 교차 확인">📍 위치 확인</button></div>';
    return h + '</div>';
  }

  /* 판넬 열기/닫기 — 넓은 화면은 오른쪽 고정 판넬, 좁은 화면은 아래에서 올라오는 시트 */
  function setMapSide(html) {
    var side = $('#mapside');
    if (!side) return;
    var grid = side.parentNode;
    side.innerHTML = html || '';
    if (grid && grid.classList) grid.classList.toggle('noside', !html);
    side.classList.toggle('on', !!html);
  }
  function closeMapSide() {
    MAPST.sel = '';
    setMapSide('');
    document.querySelectorAll('[data-mapsel]').forEach(function (b) { b.classList.remove('on'); });
  }
  /* 시트 손잡이 — 아래로 끌어내리거나 톡 누르면 접힙니다(좁은 화면 전용 모양, 넓은 화면에선 숨김). */
  function bindSheetGrip(side, onClose) {
    var grip = side.querySelector('#msideGrip');
    if (!grip) return;
    var y0 = 0, dy = 0, dragging = false;
    function start(e) {
      dragging = true; dy = 0; y0 = e.clientY;
      side.style.transition = 'none';
      if (grip.setPointerCapture) { try { grip.setPointerCapture(e.pointerId); } catch (x) {} }
    }
    function move(e) {
      if (!dragging) return;
      dy = Math.max(0, e.clientY - y0);
      side.style.transform = 'translateY(' + dy + 'px)';
    }
    function end() {
      if (!dragging) return;
      dragging = false;
      side.style.transition = ''; side.style.transform = '';
      if (dy > 48 || dy < 6) (onClose || closeMapSide)();
    }
    grip.addEventListener('pointerdown', start);
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', end);
    grip.addEventListener('pointercancel', end);
  }

  /* 지도에서 물건 하나를 고릅니다 — 지도·목록 하이라이트 + 오른쪽(또는 아래) 카드.
     opts.open === false 이면 카드를 띄우지 않고 지도만 그 물건으로 옮깁니다(좁은 화면 첫 진입). */
  function selectMap(id, opts) {
    MAPST.sel = id;
    var p = PROPS.filter(function (x) { return x.id === id; })[0];
    var side = $('#mapside');
    if (side && p) {
      if (opts && opts.open === false) {
        side.innerHTML = mapSideHTML(p);
        var cb0 = $('#msideClose');
        if (cb0) cb0.addEventListener('click', closeMapSide);
        bindSheetGrip(side);
        if (side.parentNode && side.parentNode.classList) side.parentNode.classList.remove('noside');
      } else {
        setMapSide(mapSideHTML(p));
        var cb = $('#msideClose');
        if (cb) cb.addEventListener('click', closeMapSide);
        bindSheetGrip(side);
        side.scrollTop = 0;
      }
    }
    document.querySelectorAll('[data-mapsel]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-mapsel') === id);
    });
    if (window.JKMap) window.JKMap.focus(id);
  }

  function mapView(selId, ownArg) {
    var st = MAPST;
    var govPend = GOVPEND; GOVPEND = null;
    /* 종전부동산 탭에서 [📍 지도에서 보기]로 들어오면 그 기관·하위 부동산에 바로 포커스합니다. */
    if (govPend) st.sel = '';
    var explicit = !!selId;
    /* 2026-12-24 버그 수정 — '#/map/<물건 id>' 처럼 물건 id로 명시 진입하면 남아 있던 섹터·운용사·검색어
       필터를 풀어, 그 물건이 항상 목록·핀·선택 카드에 나오게 합니다(필터 때문에 핀이 안 보이던 문제). */
    if (explicit && PROPS.some(function (p) { return p.id === selId; })) {
      st.sec = 'ALL'; st.own = ''; st.q = '';
    }
    if (selId) st.sel = selId;
    if (ownArg !== undefined) st.own = ownArg || '';
    var base = PROPS.filter(function (p) {
      if (st.sec !== 'ALL' && p.sec !== st.sec) return false;
      if (st.own && p.owner !== st.own) return false;
      return pass(st.q, [propHay(p)]);
    });
    var list = base.filter(function (p) { return p.lat && p.lng; });
    var missing = base.filter(function (p) { return !(p.lat && p.lng); });
    var sel = PROPS.filter(function (p) { return p.id === st.sel; })[0] || list[0] || null;
    /* 명시 진입(#/map/<id>)한 물건에 좌표가 없으면 아래에서 전체 보기로 맞추고 주소 폴백을 안내합니다 (2026-12-25). */
    var noCoordSel = explicit && sel && !locHasCoord(sel) ? sel : null;
    var ownList = {};
    PROPS.forEach(function (p) { if (p.lat && p.lng) ownList[p.owner] = (ownList[p.owner] || 0) + 1; });
    var ownKeys = Object.keys(ownList).sort(function (a, b) { return ownList[b] - ownList[a] || col.compare(a, b); });
    var grade = {};
    list.forEach(function (p) { grade[p.cg] = (grade[p.cg] || 0) + 1; });

    var h = '<div class="mapshell"><div class="phead"><div><h1>지도</h1>' +
      '<p class="lead">물건을 지도에서 바로 봅니다. 왼쪽 목록이나 마커를 클릭하면 그 자리에 등록된 물건 상세가 열리고, 지도를 우클릭하면 그 지점의 주소·지번과 카카오맵·로드뷰를 확인할 수 있습니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(COMETA.asOf || META.asof || '-') + '<br>좌표 ' + nf.format(coordN()) + '건 · 미확보 ' + nf.format(noCoordN()) + '건</div></div>';
    h += '<div class="tools"><div class="chips">' +
      [{ v: 'ALL', label: '전체' }].concat(SECS.map(function (x) { return { v: x, label: x }; })).map(function (c) {
        return '<button type="button" class="chip' + (st.sec === c.v ? ' on' : '') + '" data-mapsec="' + esc(c.v) + '">' + esc(c.label) + '</button>';
      }).join('') + '</div>' +
      '<select id="mapOwn"><option value="">운용사 전체</option>' + ownKeys.map(function (k) {
        return '<option value="' + esc(k) + '"' + (st.own === k ? ' selected' : '') + '>' + esc(ownLabel(k)) + ' (' + ownList[k] + ')</option>';
      }).join('') + '</select>' +
      '<input type="search" id="mapq" placeholder="물건명 · 주소 · 지번 · 건물명 · 운용사 검색" value="' + esc(st.q) + '">' +
      '<span class="cnt">지도 ' + nf.format(list.length) + '건' + (missing.length ? ' · 좌표 미확보 ' + nf.format(missing.length) + '건' : '') + '</span></div>' +
      /* 🌐 모든 지번·건물명·사업지 검색 (카카오 주소·장소 검색 병행) — 후보를 누르면 지도 이동 + 핀 (2026-12-20) */
      '<div id="jgeoResults" class="jgeo-results hide" role="listbox" aria-label="지도에서 찾은 위치(카카오 주소·장소 검색)"></div>';
    if (st.own) h += '<div class="tools"><span class="cnt">운용사 <b>' + esc(ownLabel(st.own)) + '</b> 물건만 보고 있습니다.</span><button class="btn sm" type="button" id="mapOwnClear">전체 운용사</button></div>';

    h += '<div class="mapgrid' + (st.sel ? '' : ' noside') + '"><div class="maplist">' + list.slice(0, 300).map(function (p) {
      return '<button type="button" class="maprow' + (sel && p.id === sel.id ? ' on' : '') + '" data-mapsel="' + esc(p.id) + '">' +
        secTag(p.sec) + '<span class="nm">' + esc(p.name) + '</span><span class="mt">' + esc(p.where || p.region || '-') + ' · ' + esc(p.owner) + '</span>' +
        '<span class="cg">' + esc(p.cg) + '</span></button>';
    }).join('') + (missing.length ? missing.map(function (p) {
      return '<button type="button" class="maprow no" data-mapsel="' + esc(p.id) + '">' +
        secTag(p.sec) + '<span class="nm">' + esc(p.name) + '</span><span class="mt">' + esc(p.where || p.region || '-') + ' · ' + esc(p.owner) + '</span>' +
        '<span class="cg no">좌표 미확보</span></button>';
    }).join('') : '') + '</div><div class="mapbox">' +
      (noCoordSel ? noCoordBannerHTML(noCoordSel) : '') +
      '<div class="kmap" id="kmap"><div class="kmap-load">지도를 불러오는 중입니다…</div></div>' +
      '<div class="kmapbar"><div class="lg">' + SECS.map(function (s) {
        return '<span><i style="background:' + ((window.JKMap && JKMap.colors[s]) || '#0f4c81') + '"></i>' + esc(s) + ' ' + nf.format(list.filter(function (p) { return p.sec === s; }).length) + '</span>';
      }).join('') + '<span class="gmv-lg"' + (GOVL.on ? '' : ' style="display:none"') + '><i></i>🏛️ 종전부동산 ' + nf.format(GM.filter(govHasCoord).length) + ' · 🏢 최근 인수·개발 ' + nf.format(GMRITEMS.filter(govHasCoord).length) + '</span>' +
      '</div><span class="kmap-cap"></span><span class="kbtns"><button class="btn sm kz" type="button" id="mapZoomOut" aria-label="지도 축소" title="지도 축소">−</button><button class="btn sm kz" type="button" id="mapZoomIn" aria-label="지도 확대" title="지도 확대">+</button><button class="btn sm" type="button" id="mapType">' +
      ((window.JKMap && JKMap.type && JKMap.type() === 'HYBRID') ? '일반지도' : '위성지도') + '</button><button class="btn sm map-rv-btn" type="button" id="mapRoadview" aria-pressed="false" title="우클릭한 위치 · 선택한 물건 · 지도 중심의 카카오 로드뷰를 열고 로드뷰 도로(파란 선)를 표시합니다">📷 로드뷰</button>' +
      '<button class="btn sm govlayer-btn' + (GOVL.on ? ' on' : '') + '" type="button" id="mapGov" aria-pressed="' + (GOVL.on ? 'true' : 'false') + '" title="지방이전 종전부동산 ' + GM.length + '건·하위 보유 부동산과 공제회·공공기관 최근 인수·개발 48건을 지도에 표시">🏛️ 종전부동산 / 공공기관</button>' +
      '<button class="btn sm" type="button" id="map3d" title="3D 지도(입체 건물·섹터 색 핀)로 봅니다">🧊 3D</button><button class="btn sm" type="button" id="mapFit">전체 보기</button></span></div>' +
      '<p class="kv-note">지도 좌클릭은 등록된 물건만 상세로 열고(없는 자리는 아무것도 열지 않음), 우클릭은 그 지점의 주소·지번·로드뷰 메뉴를 엽니다. 마커는 자산 DB에 등록된 좌표에 찍습니다. 좌표 등급은 ' + Object.keys(grade).sort(function (a, b) { return grade[b] - grade[a]; }).map(function (k) { return esc(k) + ' ' + grade[k]; }).join(' · ') +
      '입니다. 같은 자리에 여러 건이 있으면 숫자로 묶어 보여 줍니다. 좌표 미확보 ' + nf.format(missing.length) + '건은 목록 아래쪽에 회색으로 두었습니다.</p>' +
      '</div><div class="mapside" id="mapside"></div></div></div>';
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
    fitMapScreen(); setTimeout(fitMapScreen, 80);
    var host = $('#kmap');
    var fitNow = !!st.fitNext; st.fitNext = false;
    if (host && window.JKMap) {
      window.JKMap.render(host, {
        items: list, selectedId: explicit && sel && sel.lat ? sel.id : '', fit: fitNow,
        onSelect: function (id) { selectMap(id); },
        gov: { on: GOVL.on, items: GOV_ALL, focus: govPend || null }
      });
    } else if (host) {
      host.innerHTML = '<div class="kmap-fail"><b>지도 모듈을 불러오지 못했습니다.</b><span>목록·물건 상세는 그대로 쓸 수 있습니다.</span></div>';
    }
    document.querySelectorAll('[data-mapsec]').forEach(function (b) {
      b.addEventListener('click', function () { st.sec = b.getAttribute('data-mapsec'); st.fitNext = true; mapView(); });
    });
    document.querySelectorAll('[data-mapsel]').forEach(function (b) {
      b.addEventListener('click', function () { selectMap(b.getAttribute('data-mapsel')); });
    });
    if (st.sel) selectMap(st.sel, { open: !mapIsNarrow() || explicit });
    /* 좌표 미확보 물건으로 명시 진입하면, 이전에 보던 물건 자리(st.view)에 그대로 두면 다른 위치를 보여 주게 됩니다.
       → 전체 마커 보기로 맞추고, 주소→카카오 주소·장소 검색 폴백으로 임시 핀을 찾아봅니다(등록 좌표 아님 표시). */
    if (noCoordSel && window.JKMap) {
      try { window.JKMap.fit(); } catch (eF) { /* noop */ }
      if (window.JKMap.locateAddress) {
        try {
          window.JKMap.locateAddress(noCoordSel.where || noCoordSel.region || '', {
            name: noCoordSel.name,
            done: function (ok, msg) {
              var s = $('#kncStatus');
              if (!s) return;
              s.textContent = ok
                ? '주소로 찾은 임시 위치를 파란 핀으로 표시했습니다 — 자산 DB 등록 좌표가 아닙니다. 외부 지도에서 교차 확인하세요.'
                : (msg || '주소로 위치를 찾지 못했습니다 — 아래 외부 지도에서 확인하세요.');
            }
          });
        } catch (eL) { /* noop */ }
      }
    }
    var os = $('#mapOwn');
    if (os) os.addEventListener('change', function () { st.own = os.value; st.fitNext = true; mapView(); });
    var oc = $('#mapOwnClear');
    if (oc) oc.addEventListener('click', function () { st.own = ''; st.fitNext = true; mapView(); });
    var fb = $('#mapFit');
    if (fb) fb.addEventListener('click', function () { if (window.JKMap) window.JKMap.fit(); });
    var gmb = $('#mapGov');
    if (gmb) gmb.addEventListener('click', function () {
      govSaveOn(!GOVL.on);
      gmb.classList.toggle('on', GOVL.on);
      gmb.setAttribute('aria-pressed', String(GOVL.on));
      var glg = document.querySelector('.gmv-lg');
      if (glg) glg.style.display = GOVL.on ? '' : 'none';
      if (window.JKMap && window.JKMap.setGov) window.JKMap.setGov(GOVL.on);
    });
    var b3 = $('#map3d');
    if (b3) b3.addEventListener('click', function () {
      if (!window.JKCM_3D) { window.alert('3D 지도 모듈을 불러오지 못했습니다 — 새로 고침해 주세요.'); return; }
      /* 3D 화면 위 플로팅 카드에 2D 카드와 같은 금액 문구(cm-data assets 의 price)를 넘깁니다. */
      var items3d = list.map(function (p) {
        var a = assetX(p.id) || {}; var o = {};
        for (var k in p) o[k] = p[k];
        if (a.price) o.priceTxt = a.price;
        return o;
      });
      window.JKCM_3D.open(items3d, function (id) { location.hash = '#/asset/' + id; }, { selectedId: st.sel || '' });
    });
    var mzo = $('#mapZoomOut');
    if (mzo) mzo.addEventListener('click', function () { if (window.JKMap && JKMap.zoomOut) JKMap.zoomOut(); });
    var mzi = $('#mapZoomIn');
    if (mzi) mzi.addEventListener('click', function () { if (window.JKMap && JKMap.zoomIn) JKMap.zoomIn(); });
    var tb = $('#mapType');
    if (tb) tb.addEventListener('click', function () {
      if (!window.JKMap) return;
      var next = window.JKMap.type() === 'HYBRID' ? 'ROADMAP' : 'HYBRID';
      window.JKMap.setType(next);
      tb.textContent = next === 'HYBRID' ? '일반지도' : '위성지도';
    });
    var mqEl = $('#mapq');
    if (mqEl) {
      /* 다시 그리기는 searchBind 가 맡습니다(한글 조합 중 재그림 금지 · 입력칸 노드 유지 — 2026-12-28). */
      searchBind('#mapq', st, 'q', mapView);
      mqEl.addEventListener('input', function () {
        /* 🌐 입력 중에도 카카오 주소·장소(모든 지번·건물명·사업지) 검색 후보를 함께 보여 줍니다 */
        clearTimeout(JGEO.timer);
        if (String(mqEl.value || '').trim().length >= 2) JGEO.timer = setTimeout(function () { runJGeoSearch(mqEl.value); }, 300);
        else clearJGeoResults();
      });
      mqEl.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
        e.preventDefault();
        clearTimeout(JGEO.timer);
        st.q = mqEl.value.trim(); st.limit = 200; st.fitNext = true; mapView();
        if (st.q.length >= 2) runJGeoSearch(st.q);
      });
      if (JGEO.results && JGEO.results.length && JGEO.q === st.q) renderJGeoResults();
    }
    var mrv = $('#mapRoadview');
    if (mrv) mrv.addEventListener('click', function () { if (window.JKMap) window.JKMap.toggleRoadview(); });
    if (window.JKMap && window.JKMap.isRoadviewOpen && window.JKMap.isRoadviewOpen()) { try { mrv && mrv.classList.add('on'); } catch (e0) {} }
  }
  /* ── Project GD — 강남 18블록(44필지) 지도 ──────────────────────────────
     · 위치·필지 경계: 통합 자산 DB 좌표 + 브이월드 연속지적도(강남구).
     · 외부 공개용이므로 매도인 실명·가격·권리관계 상세·트랙은 넣지 않습니다.
     · 삼성동 143-5(18번)는 2026-12-23 지시로 포함 — 현황은 중립 표기만 둡니다. */
  var GNST = { cluster: 'ALL', sel: '', mode: (function () { try { return localStorage.getItem('jkcm:gn18mode') === '2d' ? '2d' : '3d'; } catch (e) { return '3d'; } })() };

  function gn18SideHTML(b) {
    var h = '<div class="msheet-h" id="gnSideGrip" title="아래로 내리면 접힙니다"><i></i></div><div class="mcard">';
    h += '<div class="mc-top"><b class="mc-nm">' + esc(b.no + '. ' + b.name) + '</b>' +
      '<button class="mc-x" type="button" id="gnSideClose" aria-label="닫기">닫기</button></div>';
    h += '<p class="mc-where"><span>' + esc(b.cluster) + '</span><span class="mc-cg">' + esc(b.parcels) + '필지</span></p>';
    var row = function (k, v) { return v ? '<div class="mc-row"><span>' + k + '</span><b>' + v + '</b></div>' : ''; };
    h += row('지번', esc(b.address));
    h += row('대지면적', esc(b.area) + (b.areaM2 ? ' (' + esc(b.areaM2) + ')' : ''));
    h += row('용도지역', esc(b.zone));
    /* 법정 상한 용적률 기준 개략 매스 (2026-12-23 지시) — 용적률 ÷ 건폐율 × 층고 4.0m, 완화·제한 미반영 */
    var zm = window.JKCM_ZONE_MASS ? window.JKCM_ZONE_MASS(b.zone) : null;
    if (zm) h += row('법정 상한', '기준 용적률 ' + zm.far + '% · 건폐율 ' + zm.bcr + '% → 약 ' + zm.floors + '층 · ' + zm.h + 'm' + (zm.district ? ' (지구단위계획 미반영)' : ' (개략 매스)'));
    h += row('현황', esc(b.status));
    /* 카카오 로드뷰는 2D 지도(카카오 SDK)에서만 엽니다 — 3D(MapLibre)에서는 버튼을 두지 않습니다. */
    if (GNST.mode !== '3d' && b.lat && b.lng) h += '<div class="mc-act"><button class="btn sm map-rv-btn" type="button" data-gnroadview="' + esc(b.no) + '" title="이 블록의 카카오 로드뷰를 엽니다">📷 로드뷰</button></div>';
    /* 2026-12-24 — 물건 분석(역산 매각가 표) Project GD 탭으로 바로 넘어가 그 블록을 펼칩니다. */
    h += '<div class="mc-act"><button class="btn sm" type="button" data-gdgov-jump="gd|' + esc(b.no) + '" title="이 블록의 개발(신축) 역산 매각가 검토를 물건 분석 표로 엽니다">📈 개발 검토 — 역산 매각가</button></div>';
    return h + '</div>';
  }

  function gn18ClearSide() {
    GNST.sel = '';
    var side = $('#gnside');
    if (side) {
      side.innerHTML = ''; side.classList.remove('on');
      var grid = side.parentNode; if (grid && grid.classList) grid.classList.add('noside');
    }
    document.querySelectorAll('[data-gnsel]').forEach(function (x) { x.classList.remove('on'); });
    if (GNST.mode === '3d' && window.JKCM_BLOCKS3D) { try { window.JKCM_BLOCKS3D.setSel(''); } catch (e) { /* noop */ } }
  }

  function gn18Select(id, fromRender) {
    var b = GNB.filter(function (x) { return x.no === id; })[0];
    if (!b) return;
    GNST.sel = id;
    var side = $('#gnside');
    if (side) {
      side.innerHTML = gn18SideHTML(b);
      var grid = side.parentNode; if (grid && grid.classList) grid.classList.remove('noside');
      side.classList.add('on');
      var cb = $('#gnSideClose');
      if (cb) cb.addEventListener('click', gn18ClearSide);
      bindSheetGrip(side, gn18ClearSide);
      side.scrollTop = 0;
    }
    document.querySelectorAll('[data-gnsel]').forEach(function (x) {
      x.classList.toggle('on', x.getAttribute('data-gnsel') === id);
    });
    if (GNST.mode === '3d' && window.JKCM_BLOCKS3D) {
      if (!fromRender) window.JKCM_BLOCKS3D.focus(id); else window.JKCM_BLOCKS3D.setSel(id);
    } else if (window.JKMap && !fromRender) window.JKMap.focus(id);
  }

  function gn18View(selNo) {
    if (!GNB.length) {
      view.innerHTML = '<div class="phead"><div><h1>Project GD</h1></div></div><div class="empty">블록 자료를 불러오지 못했습니다. 새로 고침해 주세요.</div>';
      return;
    }
    var gst = GNST;
    if (selNo) gst.sel = String(selNo);
    var clusters = [];
    GNB.forEach(function (b) { if (clusters.indexOf(b.cluster) < 0) clusters.push(b.cluster); });
    var list = GNB.filter(function (b) { return gst.cluster === 'ALL' || b.cluster === gst.cluster; });
    var sumPy = function (arr) { return Math.round(arr.reduce(function (s, b) { return s + Number(b.py || 0); }, 0) * 10) / 10; };
    var totalPy = sumPy(GNB), totalParcels = GNB.reduce(function (s, b) { return s + Number(b.parcels || 0); }, 0);
    var sel = GNB.filter(function (b) { return b.no === gst.sel; })[0] || null;

    var h = '<div class="mapshell"><div class="phead"><div><h1>Project GD</h1>' +
      '<p class="lead">강남 대치동·삼성동 ' + GNB.length + '개 블록(' + nf.format(totalParcels) + '필지)의 위치와 필지 경계를 3D 지도에서 봅니다. 왼쪽 목록이나 필지·번호를 누르면 그 블록으로 이동합니다. 2D 지적도는 [2D] 버튼으로 볼 수 있습니다.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(GNM.asOf || META.asof || '-') + '<br>' + GNB.length + '블록 · ' + nf.format(totalParcels) + '필지 · 대지 ' + nf.format(totalPy) + '평' +
      (gdAdvText() ? '<br><b class="gdadv">' + esc(gdAdvText()) + '</b>' : '') + '</div></div>';
    h += '<div class="tools"><div class="chips">' +
      [{ v: 'ALL', label: '전체' }].concat(clusters.map(function (c) { return { v: c, label: c }; })).map(function (c) {
        var n = c.v === 'ALL' ? GNB.length : GNB.filter(function (b) { return b.cluster === c.v; }).length;
        return '<button type="button" class="chip' + (gst.cluster === c.v ? ' on' : '') + '" data-gncluster="' + esc(c.v) + '">' + esc(c.label) + '<span class="n">' + n + '</span></button>';
      }).join('') + '</div>' +
      '<span class="cnt">지도 ' + nf.format(list.length) + '개 블록 · 대지 ' + nf.format(sumPy(list)) + '평</span></div>';
    var is3d = gst.mode !== '2d';
    h += '<div class="mapgrid' + (sel ? '' : ' noside') + '"><div class="maplist">' + list.map(function (b) {
      return '<button type="button" class="maprow' + (sel && sel.no === b.no ? ' on' : '') + '" data-gnsel="' + esc(b.no) + '">' +
        '<span class="nm">' + esc(b.no) + '. ' + esc(b.name) + '</span>' +
        '<span class="mt">' + esc(b.address) + '</span>' +
        '<span class="mt">' + esc(b.area) + ' · ' + esc(b.zone) + ' · ' + esc(b.cluster) + '</span>' +
        '<span class="cg">' + esc(b.parcels) + '필지</span></button>';
    }).join('') + '</div><div class="mapbox">' +
      '<div class="kmap' + (is3d ? ' kmap-3d' : '') + '" id="kmap"><div class="kmap-load">지도를 불러오는 중입니다…</div></div>' +
      '<div class="kmapbar"><div class="lg"><span><i style="background:' + ((window.JKMap && JKMap.colors['토지']) || '#0e7490') + '"></i>Project GD</span><span>필지 경계 ' + nf.format(totalParcels) + '필지</span></div><span class="kmap-cap"></span>' +
      '<span class="kmap-cap"></span><span class="kbtns"><button class="btn sm kz" type="button" id="gnZoomOut" aria-label="지도 축소" title="지도 축소">−</button><button class="btn sm kz" type="button" id="gnZoomIn" aria-label="지도 확대" title="지도 확대">+</button>' +
      '<span class="gnmode" role="group" aria-label="지도 모드"><button type="button" class="btn sm' + (!is3d ? ' on' : '') + '" data-gnmode="2d" title="카카오 2D 지적도로 봅니다">2D</button><button type="button" class="btn sm' + (is3d ? ' on' : '') + '" data-gnmode="3d" title="입체 3D 지도로 봅니다">3D</button></span>' +
      (is3d ? '' : '<button class="btn sm" type="button" id="gnType">' + ((window.JKMap && JKMap.type && JKMap.type() === 'HYBRID') ? '일반지도' : '위성지도') + '</button><button class="btn sm map-rv-btn" type="button" id="gnRoadview" aria-pressed="false" title="우클릭한 위치 · 선택한 블록 · 지도 중심의 카카오 로드뷰를 열고 로드뷰 도로(파란 선)를 표시합니다">📷 로드뷰</button>') +
      '<button class="btn sm" type="button" id="gnFit">전체 보기</button></span></div>' +
      (is3d
        ? '<p class="kv-note">3D 지도입니다. 선으로 그린 지적도 필지 경계(브이월드 연속지적도 강남구, 2026-11 기준)를 그대로 돌출했습니다. 돌출 높이는 용도지역 법정 상한 용적률 기준 개략 매스(용적률 ÷ 건폐율 × 층고 4.0m — 지구단위계획·일조권·사선제한·공개공지 완화 미반영)로, 실제 건물 높이나 확정 계획이 아닙니다. 배경은 OpenFreeMap 벡터 타일입니다. 드래그=이동, 오른쪽 드래그=회전·기울기, 휠=확대. 필지 또는 번호를 누르면 3D 지도 위에 요약 카드가 뜨고 오른쪽/아래 상세 패널이 열립니다. 지도를 우클릭하면 그 지점의 주소·지번과 카카오맵·로드뷰를 확인할 수 있습니다.</p>'
        : '<p class="kv-note">마커는 통합 자산 DB에 등록된 블록 좌표이고, 선으로 그린 필지 경계는 브이월드 연속지적도(강남구, 2026-11 기준)입니다. 경계 또는 마커를 누르면 해당 블록이 선택되고, 지도를 우클릭하면 그 지점의 주소·지번과 카카오맵·로드뷰를 확인할 수 있습니다.</p>') +
      '</div><div class="mapside" id="gnside"></div></div></div>';
    h += '<div class="block"><h2>블록 목록</h2><p class="hint">' + GNB.length + '개 블록 · ' + nf.format(totalParcels) + '필지 · 대지 ' + nf.format(totalPy) + '평. 지번·면적·용도지역·현황은 블록별 정리자료 기준이며, 가격·소유자 정보는 싣지 않았습니다.' +
      (gdAdvText() ? ' · ' + esc(gdAdvText()) : '') + '</p>' +
      '<div class="tablewrap"><table class="gn18"><thead><tr><th>No</th><th>블록</th><th>지번</th><th class="num">대지면적</th><th>용도지역</th><th>현황</th></tr></thead><tbody>' +
      GNB.map(function (b) {
        return '<tr class="row" data-gnrow="' + esc(b.no) + '"><td>' + esc(b.no) + '</td><td class="nm">' + esc(b.name) + '</td><td class="tx">' + esc(b.address) + '</td>' +
          '<td class="num">' + esc(b.area) + '</td><td>' + esc(b.zone) + '</td><td class="tx">' + esc(b.status) + '</td></tr>';
      }).join('') + '</tbody></table></div></div>';
    view.innerHTML = h;
    fitMapScreen(); setTimeout(fitMapScreen, 80);

    if (window.JKCM_BLOCKS3D) { try { window.JKCM_BLOCKS3D.destroy(); } catch (eD) { /* noop */ } }
    var host = $('#kmap');
    var opts2d = {
      items: list.map(function (b) { return { id: b.no, name: b.no + ' ' + b.name, sec: '토지', lat: b.lat, lng: b.lng, markLabel: b.no }; }),
      polygons: list.map(function (b) { return { id: b.no, rings: b.rings || [] }; }),
      selectedId: sel ? sel.no : '',
      fit: true,
      cluster: false,
      capLabel: '개 블록',
      selLevel: 5,
      ctxLabel: '블록',
      onSelect: function (id) { gn18Select(id); }
    };
    if (host && is3d && window.JKCM_BLOCKS3D) {
      window.JKCM_BLOCKS3D.render(host, {
        items: list,
        selectedId: sel ? sel.no : '',
        onSelect: function (id) { gn18Select(id); },
        onClear: function () { gn18ClearSide(); },
        onDetail: function (id) {
          /* 3D 지도 위 요약 카드의 [전체 상세 보기] — 상세 패널(데스크톱: 오른쪽 / 모바일: 하단 시트)으로 시선을 옮깁니다. */
          var side = $('#gnside');
          if (!side) return;
          try { side.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (eD1) { /* noop */ }
          try { if (side.focus) side.focus({ preventScroll: true }); } catch (eD2) { /* noop */ }
        },
        onFail: function () {
          /* 3D 엔진·WebGL 을 쓸 수 없으면 2D(카카오 지적도)로 내려서 다시 그립니다. */
          GNST.mode = '2d';
          try { localStorage.setItem('jkcm:gn18mode', '2d'); } catch (eM) { /* noop */ }
          assetsGdGovDetailRerender('gn18');
        }
      });
    } else if (host && window.JKMap) {
      window.JKMap.render(host, opts2d);
    } else if (host) {
      host.innerHTML = '<div class="kmap-fail"><b>지도 모듈을 불러오지 못했습니다.</b><span>목록·표는 그대로 볼 수 있습니다.</span></div>';
    }
    document.querySelectorAll('[data-gnmode]').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = b.getAttribute('data-gnmode');
        if (m === GNST.mode) return;
        GNST.mode = m;
        try { localStorage.setItem('jkcm:gn18mode', m); } catch (eM) { /* noop */ }
        assetsGdGovDetailRerender('gn18');
      });
    });
    document.querySelectorAll('[data-gncluster]').forEach(function (b) {
      b.addEventListener('click', function () { GNST.cluster = b.getAttribute('data-gncluster'); GNST.sel = ''; assetsGdGovDetailRerender('gn18'); });
    });
    document.querySelectorAll('[data-gnsel]').forEach(function (b) {
      b.addEventListener('click', function () { gn18Select(b.getAttribute('data-gnsel')); });
    });
    document.querySelectorAll('[data-gnrow]').forEach(function (r) {
      r.addEventListener('click', function () {
        gn18Select(r.getAttribute('data-gnrow'));
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
      });
    });
    if (sel) gn18Select(sel.no, true);
    var tb = $('#gnType');
    if (tb) tb.addEventListener('click', function () {
      if (!window.JKMap) return;
      var next = window.JKMap.type() === 'HYBRID' ? 'ROADMAP' : 'HYBRID';
      window.JKMap.setType(next);
      tb.textContent = next === 'HYBRID' ? '일반지도' : '위성지도';
    });
    var fb = $('#gnFit');
    if (fb) fb.addEventListener('click', function () {
      if (is3d && window.JKCM_BLOCKS3D) { try { window.JKCM_BLOCKS3D.fit(); } catch (eF) { /* noop */ } }
      else if (window.JKMap) window.JKMap.fit();
      gn18ClearSide();
      var grid = document.querySelector('.mapgrid'); if (grid) grid.classList.add('noside');
    });
    var gzo = $('#gnZoomOut');
    if (gzo) gzo.addEventListener('click', function () {
      if (is3d && window.JKCM_BLOCKS3D) { window.JKCM_BLOCKS3D.zoomOut(); return; }
      if (window.JKMap && JKMap.zoomOut) JKMap.zoomOut();
    });
    var gzi = $('#gnZoomIn');
    if (gzi) gzi.addEventListener('click', function () {
      if (is3d && window.JKCM_BLOCKS3D) { window.JKCM_BLOCKS3D.zoomIn(); return; }
      if (window.JKMap && JKMap.zoomIn) JKMap.zoomIn();
    });
    var grv = $('#gnRoadview');
    if (grv) grv.addEventListener('click', function () { if (window.JKMap) window.JKMap.toggleRoadview(); });
    if (window.JKMap && window.JKMap.isRoadviewOpen && window.JKMap.isRoadviewOpen()) { try { grv && grv.classList.add('on'); } catch (e0) {} }
  }

  /* ── 🏢 최근 인수·개발 (2023~2026) — 공제회·공공기관 48건 (2026-12-23) ── */
  function govRecentFiltered() {
    var rf = ST.govRF || {};
    var q = String(rf.q || '').toLowerCase();
    return GMRITEMS.filter(function (r) {
      if (rf.badge && r.badge_label !== rf.badge) return false;
      if (q) {
        var hay = (String(r.institution || '') + ' ' + String(r.name || '') + ' ' + String(r.address || '') + ' ' + String(r.deal_type || '') + ' ' + String(r.status || '')).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }
  function govRecentTabCard(r) {
    var open = (ST.govROpen || '') === r.id;
    var h = '<article class="gmv-rcard' + (open ? ' on' : '') + '" data-gr-id="' + esc(r.id) + '" data-rbadge="' + esc(r.badge) + '">' +
      '<button type="button" class="gmv-rcard-btn" data-gropen="' + esc(r.id) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
      '<div class="gmv-rtop"><span class="gmv-rbadge r-' + esc(r.badge) + '">' + esc(r.badge_label || '') + '</span>' +
      '<span class="gmv-cat">' + esc(r.deal_type || '') + '</span>' +
      (govHasCoord(r) ? '' : '<span class="gmv-nocoord">좌표 미확인</span>') + '</div>' +
      '<b class="gmv-rnm">' + esc(r.name || '') + '</b>' +
      '<div class="gmv-rins">' + esc(r.institution || '') + '</div>' +
      '<dl class="gmv-rmeta">' +
        '<dt>주소</dt><dd>' + esc(r.address || '미확인') + '</dd>' +
        '<dt>면적</dt><dd>' + esc(r.area || '미확인') + '</dd>' +
        '<dt>금액</dt><dd>' + esc(r.amount || '미확인') + '</dd>' +
        '<dt>상태</dt><dd>' + esc(r.status || '미확인') + '</dd>' +
        '<dt>일정</dt><dd>' + esc(r.timeline || '미확인') + '</dd>' +
      '</dl></button>';
    if (open) {
      h += '<div class="gmv-rdetail">' +
        (r.note ? '<p class="gmv-rnote">' + esc(r.note) + '</p>' : '') +
        (r.coord_note ? '<p class="gmv-rcoord">좌표: ' + esc(r.coord_note) + '</p>' : '') +
        (r.sources && r.sources.length ? '<div class="gmv-rsrc">' + r.sources.map(function (x) {
          return x.url ? '<a class="lnk" href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.name || x.url) + '</a>' + (x.date ? ' (' + esc(x.date) + ')' : '') : esc(x.name || '');
        }).join(' · ') + '</div>' : '') +
        '<div class="gmv-act">' + (govHasCoord(r)
          ? '<button class="btn sm" type="button" data-gov-map="' + esc(r.id) + '">📍 지도에서 보기</button>'
          : '<span class="gmv-nocoord">좌표 미확인 — 지도에 표시하지 않습니다</span>') + '</div>' +
        '</div>';
    }
    h += '</article>';
    return h;
  }
  function govRecentSectionHTML() {
    if (!GMRITEMS.length) return '';
    ST.govRF = ST.govRF || { badge: '', q: '' };
    var rf = ST.govRF;
    var list = govRecentFiltered();
    var borders = [], bcount = {};
    GMRITEMS.forEach(function (r) { if (!bcount[r.badge_label]) { bcount[r.badge_label] = 0; borders.push(r.badge_label); } bcount[r.badge_label]++; });
    var insts = (GMR.meta && GMR.meta.institutions) || [];
    var h = '<section class="gmv-sec gmv-recent" id="gmRecent" aria-label="최근 인수·개발 자산">' +
      '<div class="gmv-sec-h"><h2>🏢 최근 인수·개발 (2023~2026) — 공제회·공공기관 <span>' + GMRITEMS.length + '건 · 신규 ' + insts.length + '개 기관</span></h2>' +
      '<p class="kv-note">종전부동산 ' + GM.length + '건과 <b>별도 목록</b>입니다. 과학기술인공제회(SEMA)·한국교직원공제회·대한지방행정공제회(POBA)·군인공제회·경찰공제회·한국전력공사·한국자산관리공사(캠코)의 2023~2026년 인수·개발·신축·리모델링·매각 추진 자산을 공개 기사·공시·입찰공고로 정리했습니다. 좌표가 확인되지 않은 ' +
      GMRITEMS.filter(function (r) { return !govHasCoord(r); }).length + '건은 지도 핀 없이 <b>좌표 미확인</b>으로 표시하고, 취소·중단 건은 별도 배지로 구분합니다.</p></div>';
    h += '<div class="tools"><div class="chips wrap">' +
      '<button type="button" class="chip' + (!rf.badge ? ' on' : '') + '" data-grf="badge|">전체 ' + GMRITEMS.length + '</button>' +
      borders.map(function (b) {
        return '<button type="button" class="chip' + (rf.badge === b ? ' on' : '') + '" data-grf="badge|' + esc(b) + '">' + esc(b) + ' ' + bcount[b] + '</button>';
      }).join('') +
      ((rf.badge || rf.q) ? '<button type="button" class="chip" data-grf="reset|1">✕ 필터 초기화</button>' : '') +
      '</div><input type="search" id="grq" placeholder="기관·자산명·주소·거래유형 검색 후 Enter" value="' + esc(rf.q || '') + '"></div>';
    h += '<p class="kv-note">' + list.length + '건 표시</p>';
    if (!list.length) {
      h += '<div class="empty">조건에 맞는 최근 인수·개발 자산이 없습니다.</div>';
    } else {
      insts.forEach(function (inst) {
        var its = list.filter(function (r) { return r.institution === inst.institution; });
        if (!its.length) return;
        h += '<h3 class="gmv-rinst-h">' + esc(inst.institution) + ' <span>' + its.length + '건 · 좌표 ' + its.filter(govHasCoord).length + '건</span></h3>' +
          '<div class="gmv-rgrid">' + its.map(govRecentTabCard).join('') + '</div>';
      });
    }
    var fm = GMR.fund_mandates || [], nr = GMR.no_recent_confirmed || [];
    if (fm.length || nr.length) {
      h += '<details class="gmv-append"><summary>📎 부록 — 블라인드펀드 출자 ' + fm.length + '건 · 최근 인수·개발 공개자료 미확인 ' + nr.length + '개 기관</summary>';
      if (fm.length) {
        h += '<div class="gmv-append-sec"><b>블라인드펀드 출자 (자산이 특정되지 않은 출자)</b><ul>' + fm.map(function (f) {
          return '<li><b>' + esc(f.institution) + '</b> — ' + esc(f.name) + ' <span>' + esc(f.amount || '') + ' · ' + esc(f.status || '') + (f.timeline ? ' · ' + esc(f.timeline) : '') + '</span>' +
            (f.note ? '<div>' + esc(f.note) + '</div>' : '') +
            (f.source_url ? ' <a class="lnk" href="' + esc(f.source_url) + '" target="_blank" rel="noopener">출처' + (f.source_date ? ' (' + esc(f.source_date) + ')' : '') + '</a>' : '') + '</li>';
        }).join('') + '</ul></div>';
      }
      if (nr.length) {
        h += '<div class="gmv-append-sec"><b>최근(2023~2026) 인수·개발 공개자료 미확인 기관</b><ul>' + nr.map(function (n) {
          return '<li><b>' + esc(n.institution) + '</b> — ' + esc(n.note || '') + '</li>';
        }).join('') + '</ul></div>';
      }
      h += '</details>';
    }
    h += '</section>';
    return h;
  }

  /* ── 종전부동산 276건 (1차 100 + 2차 지방이전 확정 174 + 세종→부산 2) ── */
  function govView() {
    if (!GM.length) { view.innerHTML = '<div class="phead"><div><h1>종전부동산</h1></div></div><div class="empty">종전부동산 목록을 불러오지 못했습니다. 새로 고침해 주세요.</div>'; return; }
    ST.govF = ST.govF || {};
    var f = ST.govF;
    ST.govRF = ST.govRF || { badge: '', q: '' };
    var rf = ST.govRF;
    var cats = [], regs = [], stages = [], grades = [];
    GM.forEach(function (r) {
      if (r.category && cats.indexOf(r.category) < 0) cats.push(r.category);
      if (r.region && regs.indexOf(r.region) < 0) regs.push(r.region);
      if (r.stage && stages.indexOf(r.stage) < 0) stages.push(r.stage);
      if (r.grade && grades.indexOf(r.grade) < 0) grades.push(r.grade);
    });
    var list = GM.filter(function (r) {
      if (f.region && r.region !== f.region) return false;
      if (f.category && r.category !== f.category) return false;
      if (f.grade && r.grade !== f.grade) return false;
      if (f.q && (String(r.org) + ' ' + String(r.building) + ' ' + String(r.address) + ' ' + String(r.jibun)).indexOf(f.q) < 0) return false;
      return true;
    });
    var h = '<div class="phead"><div><h1>종전부동산 ' + lang(GM.length) + '건</h1>' +
      '<p class="lead">지방이전·청사 신축으로 비워질 가능성이 있는 공공 청사·부지 목록입니다. 1차 100건(2026-12-23)에 2026-12-23 「제2차 공공기관 지방이전 계획」 확정 174개 기관과 부산 배치 세종→부산 2개 기관을 더해 모두 ' + lang(GM.length) + '건입니다. 물건 DB와 섞지 않고 이 탭에서만 봅니다. 16개 기관 53건은 하위 보유·개발 부동산을 함께 보여 주고(공제회·공공기관 최근 인수·개발 8건 병합 포함), 나머지 기관은 ‘공개자료 미확인’으로 둡니다. 「2차 공공기관 지방이전 확정(174개 기관)」 행의 지역은 이전(배치) 지역이고, 청사·주소·좌표는 공개자료로 확인된 기관(기존 행과 같은 19개 기관)만 기재했습니다. 아래에 공제회·공공기관 최근(2023~2026) 인수·개발 자산 48건을 별도 섹션으로 함께 두었습니다. 공개 자료 기준 · 미확인은 ‘미확인’.</p></div>' +
      '<span class="sp"></span><div class="asof">기준 ' + esc(GMM.asof || GMO.asof || '2026-12-20') + '<br>' + lang(GM.length) + '건 · 좌표 ' + nf.format(GM.filter(govHasCoord).length) + '건 · 하위 부동산 ' + nf.format(GM.reduce(function (n, r) { return n + ((r.sub_assets || []).length); }, 0)) + '건 · 최근 인수·개발 ' + nf.format(GMRITEMS.length) + '건</div></div>';
    h += '<div class="tools"><div class="chips">' +
      [{ v: '', label: '전체' }].concat(regs.map(function (x) { return { v: x, label: x }; })).map(function (c) {
        return '<button type="button" class="chip' + ((f.region || '') === c.v ? ' on' : '') + '" data-gmf="region|' + esc(c.v) + '">' + esc(c.label) + '</button>';
      }).join('') + '</div><input type="search" id="gmq" placeholder="기관·청사·주소 검색" value="' + esc(f.q || '') + '"></div>';
    h += '<div class="tools"><div class="chips wrap">' +
      [{ v: '', label: '구분 전체' }].concat(cats.map(function (x) { return { v: x, label: x }; })).map(function (c) {
        return '<button type="button" class="chip' + ((f.category || '') === c.v ? ' on' : '') + '" data-gmf="category|' + esc(c.v) + '">' + esc(c.label) + '</button>';
      }).join('') + '</div></div>';
    h += '<p class="kv-note">' + lang(list.length) + '건 표시 · 등급: ' + grades.map(function (g) { return esc(g); }).join(' · ') + '</p>';
    h += '<div class="tablewrap"><table class="fin"><thead><tr><th>기관</th><th>청사·부지</th><th>주소(지번)</th><th>지역</th><th>구분</th><th>단계</th><th>시기</th><th>등급</th><th class="pin"></th></tr></thead><tbody>';
    list.forEach(function (r) {
      var open = (ST.govOpen || '') === r.id;
      h += '<tr class="row govrow" data-gmopen="' + esc(r.id) + '"><td class="nm">' + esc(r.org) +
        (r.sub_assets && r.sub_assets.length ? '<span class="gmv-cnt" title="하위 보유·개발 부동산 ' + r.sub_assets.length + '건">하위 ' + r.sub_assets.length + '</span>' : '') +
        '</td><td>' + esc(r.building) + '</td>' +
        '<td class="tx">' + esc(r.address) + (r.jibun && r.jibun !== '미확인' ? '<span class="sub">' + esc(r.jibun) + '</span>' : '') + '</td>' +
        '<td>' + esc(r.region || '-') + '</td><td class="tx">' + esc(r.category || '-') + '</td><td>' + esc(r.stage || '-') + '</td>' +
        '<td>' + esc(r.timing || '미확인') + '</td><td>' + esc(r.grade || '미확인') + '</td>' +
        '<td class="pinc"><button class="btn sm" type="button" data-gmopen="' + esc(r.id) + '">' + (open ? '닫기' : '상세') + '</button></td></tr>';
      if (open) {
        h += '<tr class="pjpick"><td colspan="9"><div class="pjpickin"><dl class="kv">' +
          '<dt>기관</dt><dd>' + esc(r.org) + '</dd><dt>청사·부지</dt><dd>' + esc(r.building) + '</dd>' +
          '<dt>주소</dt><dd>' + esc(r.address) + (r.jibun ? ' (' + esc(r.jibun) + ')' : '') + '</dd>' +
          '<dt>면적</dt><dd>대지 ' + esc(r.site || '미확인') + ' · 연면적 ' + esc(r.floor || '미확인') + (r.areaNote ? ' — ' + esc(r.areaNote) : '') + '</dd>' +
          '<dt>이전·처분</dt><dd>' + esc(r.dest || '미확인') + '</dd><dt>단계</dt><dd>' + esc(r.stage || '미확인') + '</dd>' +
          '<dt>시기</dt><dd>' + esc(r.timing || '미확인') + '</dd><dt>소유</dt><dd>' + esc(r.tenure || '미확인') + '</dd>' +
          '<dt>등급</dt><dd>' + esc(r.grade || '미확인') + ' — ' + esc(r.gradeBasis || '') + '</dd>' +
          (r.note ? '<dt>비고</dt><dd>' + esc(r.note) + '</dd>' : '') +
          (r.sources && r.sources.length ? '<dt>출처</dt><dd class="srcq">' + r.sources.map(function (s) {
            return s.url ? '<a class="lnk" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.name || s.url) + '</a>' + (s.date ? ' (' + esc(s.date) + ')' : '') : esc(s.name || '');
          }).join(' · ') + '</dd>' : '') +
          '</dl>' +
          '<div class="gmv-detail"><div class="gmv-detail-act">' +
          (govHasCoord(r) ? '<button class="btn sm" type="button" data-gov-map="' + esc(r.id) + '">📍 지도에서 보기</button>'
            : '<span class="gmv-nocoord">좌표 미확인 — 지도에 표시하지 않습니다</span>') +
          '<button class="btn sm" type="button" data-gdgov-jump="gov|' + esc(r.id) + '" title="이 종전부동산의 실물·개발 기준 역산 매각가 검토를 물건 분석 표로 엽니다">📈 실물·개발 검토 — 역산 매각가</button>' +
          '</div>' +
          govSubListHTML(r, { tab: true }) +
          '</div></div></td></tr>';
      }
    });
    if (!list.length) h += '<tr><td colspan="9" class="empty">조건에 맞는 종전부동산이 없습니다.</td></tr>';
    h += '</tbody></table></div>';
    h += govRecentSectionHTML();
    h += '<p class="footnote">원본: gov_move_data.js 보강판 (2026-12-24) — 공개 자료(정부 보도자료·지자체·기관 누리집·언론)만 인용, 확인 못한 값은 ‘미확인’. 2026-12-24 보강: 2026-12-23 「제2차 공공기관 지방이전 계획」 확정 174개 기관(gm-101~gm-274)·부산 배치 세종→부산 2개 기관(gm-275~gm-276)을 국토교통부 보도자료 PDF 원문과 뉴시스·연합뉴스 표로 대조해 추가(기존 100건은 그대로). 하위 보유·개발 부동산은 공개 자료로 확인된 16개 기관 53건(좌표 48건, 최근 인수·개발 매칭 8건 병합 포함)이고, 나머지 기관은 공개자료 미확인입니다. 최근 인수·개발 48건은 public_recent_data.js(2026-12-23 조사) — 추정 없이 원문에 적힌 값만 기재했습니다.</p>';
    view.innerHTML = h;
    document.querySelectorAll('[data-gmf]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = String(b.getAttribute('data-gmf')).split('|');
        f[v[0]] = v[1]; save(); assetsGdGovDetailRerender('gov');
      });
    });
    var q = $('#gmq');
    if (q) q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { f.q = q.value.trim(); save(); assetsGdGovDetailRerender('gov'); } });
    document.querySelectorAll('[data-gmopen]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = b.getAttribute('data-gmopen');
        ST.govOpen = (ST.govOpen === id) ? '' : id; save(); assetsGdGovDetailRerender('gov');
      });
    });
    document.querySelectorAll('[data-grf]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = String(b.getAttribute('data-grf')).split('|');
        if (v[0] === 'reset') { rf.badge = ''; rf.q = ''; }
        else { rf[v[0]] = v[1] || ''; }
        ST.govROpen = ''; save(); assetsGdGovDetailRerender('gov');
      });
    });
    var rqEl = $('#grq');
    if (rqEl) rqEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') { rf.q = rqEl.value.trim(); ST.govROpen = ''; save(); assetsGdGovDetailRerender('gov'); } });
    document.querySelectorAll('[data-gropen]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = b.getAttribute('data-gropen');
        ST.govROpen = (ST.govROpen === id) ? '' : id; save(); assetsGdGovDetailRerender('gov');
        if (ST.govROpen) { var el = document.querySelector('[data-gr-id="' + id + '"]'); if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: 'nearest' }); } catch (e2) { /* noop */ } } }
      });
    });
  }

  /* ── 일반 모드 본인 확인 화면 (이메일 인증으로 들어온 팀원) ── */
  function memLoginView() {
    var g = gateState();
    var h = '<div class="phead"><div><h1>일반 모드 · 팀원 본인 확인</h1>' +
      '<p class="lead">이메일 인증(' + esc(g.who || '') + ')으로 들어왔습니다. 캐피탈마켓 팀원 명단에 등록된 이름과 회사 메일로 들어옵니다.</p></div></div>' +
      '<div class="dsec"><h3>본인 확인</h3><div class="salegrid">' +
      '<label class="fld"><span>이름</span><input type="text" id="memName" placeholder="예: 손일성"></label>' +
      '<label class="fld"><span>회사 메일</span><input type="email" id="memEmail" value="' + esc(g.who || '') + '" placeholder="name@naikorea.com"></label>' +
      '</div><button class="btn" type="button" id="memGo">일반 모드로 들어가기</button>' +
      '<p class="kv-note" id="memMsg">등록된 팀원 메일만 통과합니다. 명단에 없으면 관리자(권준오 상무)에게 등록을 요청하십시오.</p>' +
      '<p class="kv-note">관리자 모드(접속코드)로 들어오면 이 화면 없이 바로 열립니다.</p></div>';
    view.innerHTML = h;
    var go = function () {
      var name = String(($('#memName') || {}).value || '').trim();
      var email = String(($('#memEmail') || {}).value || '').trim().toLowerCase();
      var msg = $('#memMsg');
      if (!name) { if (msg) msg.textContent = '이름을 입력해 주세요.'; return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { if (msg) msg.textContent = '회사 메일 주소를 정확히 입력해 주세요.'; return; }
      var list = membersGet();
      var m = list.filter(function (x) { return String(x.email || '').toLowerCase() === email; })[0];
      if (!m) {
        var byName = list.filter(function (x) { return !x.email && x.name === name; })[0];
        if (byName) { byName.email = email; membersSave(list); m = byName; }
      }
      if (!m) { if (msg) msg.textContent = '등록되지 않은 계정입니다. 관리자에게 팀원 명단 등록을 요청해 주세요.'; return; }
      if (m.role !== 'admin' && m.name !== name) { if (msg) msg.textContent = '이 메일은 ' + m.name + ' 님 계정입니다. 이름을 확인해 주세요.'; return; }
      sessSave({ name: m.name, title: m.title || '', email: m.email, role: m.role === 'admin' ? 'admin' : 'member', at: nowStr() });
      location.hash = location.hash || '#/';
      route();
    };
    var b = $('#memGo'); if (b) b.addEventListener('click', go);
    var em = $('#memEmail'); if (em) em.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
  }

  /* ── 라우팅 ── */
  /* 헤더 실제 높이를 CSS 변수(--hdr-real)로 넘깁니다 — 모바일에서 헤더가 두 줄로 늘어나도 지도 화면 높이 계산이 맞도록. */
  function syncHdrH() {
    try {
      var hh = document.querySelector('.hdr');
      if (hh) document.documentElement.style.setProperty('--hdr-real', Math.round(hh.getBoundingClientRect().height) + 'px');
    } catch (e) { /* noop */ }
  }
  /* 좁은 화면의 지도 화면 — 필터 바·지도 버튼 줄 아래 남은 첫 화면 높이를 지도(#kmap)가 그대로 채우게 합니다.
     넓은 화면은 CSS(flex)가 높이를 잡으므로 인라인 높이를 지웁니다. (2026-12-23) */
  function fitMapScreen() {
    try {
      var km = document.querySelector('#view.mapwide #kmap');
      if (!km) return;
      if (window.innerWidth > 1100) { km.style.height = ''; return; }
      var box = km.parentNode;
      var bar = box ? box.querySelector('.kmapbar') : null;
      var note = box ? box.querySelector('.kv-note') : null;
      var top = km.getBoundingClientRect().top + (window.pageYOffset || 0);
      var extra = (bar ? bar.offsetHeight + 8 : 0) + (note ? note.offsetHeight + 4 : 0) + 16;
      var h = Math.round(window.innerHeight - top - extra);
      km.style.height = Math.max(340, h) + 'px';
    } catch (e) { /* noop */ }
  }
  /* 2026-12-24 — cm-exit.js 의 ✏️ 가정 수정(전역 가정) 등에서 화면 재그림을 요청할 때 씁니다(스크롤 위치 유지). */
  window.JKCM_APP_RERENDER = function () { var y = (typeof window.scrollY === 'number') ? window.scrollY : 0; route(); window.scrollTo(0, y); };
  /* 2026-12-28 — 화면을 그리다 예외가 나면 탭만 바뀌고 본문은 이전 화면 그대로 남는 일이 있었습니다(회의 탭).
     그래서 route 는 항상 try 로 감싸고, 실패하면 이전 화면을 남기지 않고 오류 내용을 그 자리에 보여 줍니다.
     (실제 원인이던 labelOf 누락은 아래 labelOf 정의로 따로 고쳤습니다 — 이 try 는 재발 방지용 안전망입니다.) */
  function route() {
    try { routeInner(); } catch (err) { showRouteError(err); }
  }
  function showRouteError(err) {
    try { console.error('route error', err); } catch (e0) { }
    try { (window.__JKERR = window.__JKERR || []).push('route: ' + ((err && err.message) || err)); } catch (e1) { }
    try {
      var msg = String((err && err.message) || err || '알 수 없는 오류');
      var stk = String((err && err.stack) || '').split('\n').slice(0, 5).join('\n');
      if (view) view.innerHTML = '<div class="phead"><div><h1>화면을 그리지 못했습니다</h1>' +
        '<p class="lead">이 화면에서 오류가 나 그리기를 멈췄습니다. 아래 내용을 그대로 담당자에게 보내 주세요. 다른 탭은 그대로 쓸 수 있습니다.</p></div></div>' +
        '<div class="dsec"><p class="kv-val"><b>' + esc(msg) + '</b></p>' +
        (stk ? '<pre style="white-space:pre-wrap;font-size:12px;color:#a9b2be;overflow:auto">' + esc(stk) + '</pre>' : '') +
        '<p class="kv-note">주소 ' + esc(String(location.hash || '#/')) + '</p>' +
        '<button class="btn sm" type="button" onclick="location.reload()">새로 고침</button></div>';
      document.title = '오류 · JK 캐피탈마켓';
      window.scrollTo(0, 0);
    } catch (e2) {
      try { if (view) view.textContent = '화면 오류: ' + String((err && err.message) || err); } catch (e3) { }
    }
  }
  function routeInner() {
    if (memLoginPending()) { memLoginView(); return; }
    closeLocChk();
    var h = (location.hash || '#/').replace(/^#\/?/, '').split('?')[0];
    var parts = h.split('/');
    var cur = { '': 'home', 'assets': 'assets', 'log': 'assets', 'hotel': 'assets', 'market': 'market', 'owners': 'customers', 'si': 'customers', 'customers': 'customers', 'dc': 'assets', 'plan': 'plan', 'meeting': 'meeting', 'share': 'share', 'tm': 'tm', 'co': 'customers', 'asset': 'assets', 'advisors': 'advisors', 'map': 'map', 'gn18': 'gn18', 'gov': 'gov' }[parts[0]] || 'home';
    var _isGdRoute = (parts[0] === 'gn18') || (parts[0] === 'assets' && parts[1] === 'gn18');
    try { document.body.classList.remove('pldist-on'); } catch (eP0) { }
    try { document.body.classList.remove('asdist-on'); } catch (eP1) { }
    if (!_isGdRoute && window.JKCM_BLOCKS3D) { try { window.JKCM_BLOCKS3D.destroy(); } catch (eG3) { /* noop */ } }
    $('#nav').innerHTML = navHTML(cur);
    /* 지도 화면(지도·Project GD)은 전체 폭·화면 높이를 그대로 채웁니다 (2026-12-23). 다른 화면은 기존 폭 그대로입니다. */
    if (view) view.className = 'wrap' + ((cur === 'map' || cur === 'assets' || cur === 'gn18' || cur === 'gov') ? ' mapwide' : '');
    syncHdrH();
    renderChrome();   /* 계정 표시 · 메일 버튼 숨김 · 일반 모드 미리보기 토글/배지 */
    if (tickerTimer) { clearInterval(tickerTimer); tickerTimer = null; }
    if (parts[0] === 'asset' && parts[1]) {
      /* 아티클에서 물건을 눌러 들어올 때 — 앞서 걸어 둔 필터 때문에 물건이 가려지지 않게 필터를 풀고 그 물건을 펼칩니다. */
      var stf = fState('props');
      stf.sec = 'ALL'; stf.zone = 'ALL'; stf.qtr = 'ALL'; stf.area = 'ALL'; stf.owner = 'ALL'; stf.year = 'ALL'; stf.tap = 'ALL'; stf.txt = '';
      if (!stf.limit || stf.limit < PROPS.length) stf.limit = PROPS.length;
      ST.open = ST.open || {}; ST.open['asset:' + parts[1]] = 1; save();
      /* 2026-12-24 — 배포용 상태에서 아티클의 물건 링크(#/asset/<id>)로 들어오면 그 물건 상세가 펼쳐지는 내부용으로 돌립니다(배포용 표에는 상세가 없음). 팀원도 같은 규칙. */
      if (asMode() === 'dist') { ST.asMode = 'int'; save(); }
      assetsView();
      var _el = document.getElementById('w-asset-' + parts[1]);
      if (_el && _el.scrollIntoView) _el.scrollIntoView({ block: 'center' });
      setTimeout(mountOpenAna, 30); return;
    }
    if (parts[0] === 'log') { assetsView('물류'); if (parts[1]) openDrawer('log', parts[1]); return; }
    if (parts[0] === 'hotel') { assetsView('호텔'); if (parts[1]) { ST.open = ST.open || {}; ST.open['asset:' + parts[1]] = 1; save(); assetsView('호텔'); setTimeout(mountOpenAna, 30); } return; }
    if (parts[0] === 'dc') { assetsView('데이터센터'); return; }
    if (parts[0] === 'assets' && (parts[1] === 'gn18' || parts[1] === 'gov')) { assetsSubView(parts[1], parts[2] || ''); return; }
    if (parts[0] === 'assets' && parts[1]) { document.title = '물건 · JK 캐피탈마켓'; assetsView(decodeURIComponent(parts[1])); return; }
    if (cur === 'assets') { document.title = '물건 · JK 캐피탈마켓'; assetsView(); }
    else if (parts[0] === 'owners') { customersView('amc'); }
    else if (parts[0] === 'si') { customersView('si'); }
    else if (parts[0] === 'co' && parts[1]) { document.title = '기업 상세 · JK 캐피탈마켓'; companyView(decodeURIComponent(parts[1])); }
    else if (cur === 'customers') { customersView(parts[1]); }
    else if (cur === 'advisors') { document.title = '자문사 · JK 캐피탈마켓'; advisorsView(parts[1]); }
    else if (cur === 'map') {
      document.title = '지도 · JK 캐피탈마켓';
      if (parts[1] === 'own' && parts[2]) mapView('', decodeURIComponent(parts[2]));
      else mapView(parts[1]);
    }
    else if (cur === 'gn18') { assetsSubView('gn18', parts[1] || 'map'); return; }   /* 옛 링크 호환 — 물건 탭 안 Project GD 지도·목록 */
    else if (cur === 'gov') { assetsSubView('gov', 'list'); return; }                  /* 옛 링크 호환 — 물건 탭 안 종전부동산 목록 */
    else if (cur === 'hotel') { document.title = '호텔 · JK 캐피탈마켓'; hotelView(); }
    else if (cur === 'market') { document.title = '시장분석 · JK 캐피탈마켓'; marketView(); }
    else if (cur === 'owners') { document.title = 'AMC·투자사 · JK 캐피탈마켓'; ownersView(); }
    else if (cur === 'si') { document.title = 'SI 고객 · JK 캐피탈마켓'; siView(); }
    else if (cur === 'co') { document.title = '기업 상세 · JK 캐피탈마켓'; companyView(parts[1]); }
    else if (cur === 'dc') { document.title = '물건 · JK 캐피탈마켓'; assetsView('데이터센터'); }
    else if (cur === 'meeting') { document.title = '회의 · JK 캐피탈마켓'; meetingView(); }
    else if (cur === 'share') { document.title = '정보 공유 · JK 캐피탈마켓'; if (window.JKCM_SHARE && window.JKCM_SHARE.view) window.JKCM_SHARE.view(parts[1] || '', parts[2] || ''); }
    else if (cur === 'tm') { document.title = '티저·TM · JK 캐피탈마켓'; if (window.JKCM_TEASER && window.JKCM_TEASER.view) window.JKCM_TEASER.view(parts[1] || ''); }
    else if (cur === 'plan') { document.title = '2027 사업계획 · JK 캐피탈마켓'; planView(); }
    else { document.title = 'JK 캐피탈마켓'; homeView(); }
    window.scrollTo(0, 0);
    setTimeout(mountOpenAna, 30);
  }

  /* ── 새로 고침 — 캐시를 무시하고 데이터를 다시 받아 다시 그립니다(보던 필터·열린 상세는 그대로). ── */
  function refreshData() {
    var b = $('#refreshBtn'), msg = $('#rsync');
    if (!b || b.disabled) return;
    b.disabled = true; b.textContent = '불러오는 중…';
    if (msg) msg.textContent = '업데이트된 물건·아티클을 다시 받아옵니다(지금 보던 화면·필터는 그대로)';
    var v = String(Date.now());
    var files = ['assets/data.js', 'assets/cm-data.js', 'assets/owner-contacts.js', 'assets/coords.js'];
    Promise.all(files.map(function (u) {
      return fetch(u + '?v=' + v, { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error(u + ' ' + r.status);
        return r.text();
      });
    })).then(function (txts) {
      var art0 = (D.articles || []).length, props0 = (D.props || []).length, ct0 = (XCT && Object.keys(XCT).length) || 0;
      txts.forEach(function (t) { try { (0, eval)(t); } catch (e) {} });
      var D2 = window.JKCM || {}, X2 = window.JKCM_DATA || {};
      var art1 = (D2.articles || []).length, props1 = (D2.props || []).length;
      var diff = Math.max(0, art1 - art0) + Math.max(0, props1 - props0);
      var stamp = kstNow();
      try { localStorage.setItem('jkcm:lastSync', stamp); } catch (e) {}
      if (msg) msg.textContent = '동기화 ' + stamp + (diff ? ' · 새 항목 ' + diff + '건' : ' · 새 항목 없음');
      /* 데이터를 새로 받았으니 그 데이터로 화면을 다시 그립니다(캐시 무시 재적재). */
      location.replace(location.pathname + '?v=' + v + (location.hash || ''));
    }).catch(function (e) {
      b.disabled = false; b.textContent = '새로 고침';
      if (msg) msg.textContent = '새로 고침 실패 — ' + String((e && e.message) || e);
    });
  }

  /* ── 새 배포 자동 반영 (2026-12-28) ───────────────────────────────────────────
     GitHub Pages 의 app.html 캐시(max-age 600초)와 오래 켜 둔 탭 때문에, 새 버전이 나와도 예전 화면(예전 탭 구성·기능)이
     그대로 남을 수 있습니다(예: 헤더 1줄 시절 「회의」 탭이 잘려 안 보이던 화면).
     화면이 다시 보일 때(탭 복귀·창 포커스) app.html 의 app.js?v= 값을 확인해 지금 버전(APP_VER)과 다르면
     같은 해시(#/…)를 유지한 채 캐시를 무시하고 새 문서를 불러옵니다.
     ⚠ app.html 의 app.js?v= 를 올릴 때 APP_VER 도 같이 올립니다. */
  var APP_VER = '20270102b';
  var verBusy = false, verAt = 0;
  function checkAppVer() {
    if (verBusy) return;
    var now = Date.now();
    if (now - verAt < 15000) return;
    verAt = now; verBusy = true;
    fetch('app.html?_=' + now, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (t) {
        verBusy = false;
        if (!t) return;
        var m = t.match(/assets\/app\.js\?v=([0-9A-Za-z_.-]+)/);
        if (!m || m[1] === APP_VER) return;
        /* 같은 불일치로 30초 안에 두 번 다시 불러오지 않습니다 — 낡은 문서를 계속 받을 때 무한 새로고침 방지. */
        try {
          var last = Number(sessionStorage.getItem('jkcm:verreload') || 0);
          if (Date.now() - last < 30000) return;
          sessionStorage.setItem('jkcm:verreload', String(Date.now()));
        } catch (e0) { }
        try {
          var qs = 'v=' + Date.now() + (location.search ? '&' + String(location.search).replace(/^\?/, '').replace(/(^|&)v=[^&]*/g, '').replace(/^&/, '') : '');
          if (/&$/.test(qs)) qs = qs.slice(0, -1);
          location.replace(location.pathname + '?' + qs + (location.hash || ''));
        } catch (e) { try { location.reload(); } catch (e2) { } }
      })
      .catch(function () { verBusy = false; });
  }
  document.addEventListener('DOMContentLoaded', function () {
    var rb = $('#refreshBtn');
    if (rb) rb.addEventListener('click', refreshData);
    var lb = $('#logoutBtn');
    if (lb) lb.addEventListener('click', logout);
    var pvb = $('#previewBtn');
    if (pvb) pvb.addEventListener('click', function () {
      if (!isRealAdmin()) return;
      var toOn = !isPreview();
      setPreview(toOn);
      closeModal(); closeDrawer();
      renderChrome();
      route();
    });
    var mbtn = $('#mailBtn');
    if (mbtn) {
      mbtn.addEventListener('click', function () { if (window.JKCM_MAIL) window.JKCM_MAIL.open(); });
    }
    var rs = $('#rsync');
    if (rs) { try { var ls = localStorage.getItem('jkcm:lastSync'); if (ls) rs.textContent = '마지막 동기화 ' + ls; } catch (e) {} }
    var fa = $('#footAsof');
    if (fa && META.asof) fa.textContent = META.asof.replace(/-/g, '.');
    ctBoot();                       /* 사내 세션이면 담당자 메일 주소를 서버에서 받아 둡니다(화면 표시 없음) */
    cmJudgePull();                  /* 수임 추진·보류 판단 서버 동기화 — 저장된 판단을 받아 이 브라우저 값과 합칩니다 (2026-12-28) */
    window.addEventListener('hashchange', route);
    window.addEventListener('resize', function () { syncHdrH(); fitMapScreen(); });
    syncHdrH();
    if (memLoginPending()) { memLoginView(); }
    document.body.addEventListener('click', function (e) {
      /* 물건 탭 내부용 「자본구조」·「배포용 비고」 제자리 편집 칸 클릭은 행 열기로 넘기지 않습니다(2026-12-24). */
      if (e.target.closest && e.target.closest('.asd-notes .ed[contenteditable]')) return;
      if (e.target.closest('[data-close]')) { closeModal(); return; }
      var cl2 = e.target.closest('[data-close2]');
      if (cl2) { e.preventDefault(); e.stopPropagation(); var pp = String(cl2.getAttribute('data-close2')).split('|'); closeDetail(pp[0], pp[1]); return; }
      var mg = e.target.closest('[data-mapgo]');
      if (mg) { e.preventDefault(); e.stopPropagation(); location.hash = '#/map/' + mg.getAttribute('data-mapgo'); return; }
      /* 🧊 3D로 보기 — 물건 상세에서 그 물건 한 건만 3D 지도로 (2027-01-01, NBL 최신 3D 통일) */
      var d3o = e.target.closest('[data-3dopen]');
      if (d3o) { e.preventDefault(); e.stopPropagation(); openAsset3D(d3o.getAttribute('data-3dopen')); return; }
      /* 📍 위치 확인 — 외부 지도·주소·좌표 교차 확인 팝오버 (2026-12-25) */
      var lcb = e.target.closest('[data-locchk]');
      if (lcb) { e.preventDefault(); e.stopPropagation(); openLocChk(lcb, lcb.getAttribute('data-locchk')); return; }
      /* 🗺 캐마 지도에서 보기 (2026-12-28) — 팝오버를 닫고 #/map/<id> 의 그 물건 핀으로 갑니다. 이미 그 지도면 핀을 다시 포커스합니다. */
      var lcm = e.target.closest('[data-locchk-map]');
      if (lcm) {
        e.preventDefault(); e.stopPropagation();
        var lmid = lcm.getAttribute('data-locchk-map');
        closeLocChk();
        if ((location.hash || '') === '#/map/' + lmid) { try { selectMap(lmid); } catch (eLm) { /* noop */ } }
        else location.hash = '#/map/' + lmid;
        return;
      }
      var lcc = e.target.closest('[data-locchk-close]');
      if (lcc) { e.preventDefault(); e.stopPropagation(); closeLocChk(); return; }
      var lcp = e.target.closest('[data-locchk-copy]');
      if (lcp) { e.preventDefault(); e.stopPropagation(); copyTxt(lcp.getAttribute('data-locchk-copy') || '', lcp); return; }
      if (LOCCHK.el && !e.target.closest('.locchk')) closeLocChk();
      var pk2 = e.target.closest('[data-precheck]');
      if (pk2) {
        e.preventDefault(); e.stopPropagation();
        if (!isAdminMode()) return;
        var pv = String(pk2.getAttribute('data-precheck')).split('|');
        ST.precheck = ST.precheck || {};
        if (pv[1]) ST.precheck[pv[0]] = pv[1]; else delete ST.precheck[pv[0]];
        save(); var ypc = window.scrollY; route(); window.scrollTo(0, ypc); return;
      }
      var jg = e.target.closest('[data-judge]');
      if (jg) {
        e.preventDefault(); e.stopPropagation();
        if (isTeam()) return;   /* 팀원(일반 모드)은 수임 추진·보류를 바꾸지 못합니다(2026-12-28). */
        var jj = String(jg.getAttribute('data-judge')).split('|');
        var jopt = judgeNorm(jj[1]);
        var jcur = judgeNorm((ST.judge || {})[jj[0]]);
        var jto = (jg.hasAttribute('data-jtoggle') && jcur === jopt) ? 'none' : jopt;
        var jid = jj[0];
        setJudge(jid, jto);   /* 수임 추진 = 탭핑 지정 · 상단 「수임 추진 물건」 목록·기록·건수까지 함께 맞춤 */
        syncJudge(jid);
        /* <input type="checkbox"> 직접 클릭 시 e.preventDefault() 때문에 핸들러 종료 직후 브라우저가 checked를 원복하므로,
           한 틱 뒤에 다시 맞춰 체크 표시가 유지되게 함. */
        setTimeout(function () { syncJudge(jid); }, 0);
        /* 상단 「수임 추진 물건」 목록·건수·필터 칩·역산 매각가 표 체크가 바로 따라 바뀌도록 다시 그립니다(스크롤 위치 유지). */
        var yj = window.scrollY;
        route();
        window.scrollTo(0, yj);
        return;
      }
      var pb = e.target.closest('[data-pin]');
      if (pb) {
        e.preventDefault(); e.stopPropagation();
        var pid = pb.getAttribute('data-pin');
        if (pinned('asset', pid)) {
          if (!window.confirm('이 물건의 수임 추진을 해제할까요? 판단은 미정으로 돌아가고 상단 목록·회의 안건에서 함께 빠지며, 해제 기록이 남습니다.')) return;
          setJudge(pid, 'none');
        } else {
          setJudge(pid, 'go');
        }
        var y = window.scrollY;
        route();
        window.scrollTo(0, y);
        return;
      }
      var ac = e.target.closest('[data-act]');
      if (ac) {
        e.preventDefault(); e.stopPropagation();
        var av = String(ac.getAttribute('data-act')).split('|');
        saveAct(av[0], av[1]); return;
      }
      var sl = e.target.closest('[data-sale]');
      if (sl) { e.preventDefault(); e.stopPropagation(); saveSale(sl.getAttribute('data-sale')); return; }
      var sg = e.target.closest('[data-stage]');
      if (sg) {
        e.preventDefault(); e.stopPropagation();
        var sv = String(sg.getAttribute('data-stage')).split('|');
        ST.stage = ST.stage || {}; ST.stage[sv[0]] = sv[1]; save();
        var yy1 = window.scrollY; route(); window.scrollTo(0, yy1); return;
      }
      var dn = e.target.closest('[data-adone]');
      if (dn) {
        e.preventDefault(); e.stopPropagation();
        var dv = String(dn.getAttribute('data-adone')).split('|');
        var dd = readAct(dv[0], dv[1]).map(function (r) {
          if (String(r.id || r.at) === dv[2]) { r.done = true; r.doneAt = nowStr(); }
          return r;
        });
        writeAct(dv[0], dv[1], dd);
        var yy2 = window.scrollY; route(); window.scrollTo(0, yy2); return;
      }
      var mlb = e.target.closest('#mailLaunchBtn');
      if (mlb) {
        e.preventDefault(); e.stopPropagation();
        if (window.JKCM_MAIL) window.JKCM_MAIL.open(); return;
      }
      var ml = e.target.closest('[data-mail]');
      if (ml) {
        e.preventDefault(); e.stopPropagation();
        var mv = String(ml.getAttribute('data-mail')).split('|');
        openMail(mv[0], mv[1]); return;
      }
      /* 담당자 행 — 누르면 그 사람에게 메일 쓰기(주소는 불러온 파일에서 채움) */
      var cr = e.target.closest('[data-ctrow]');
      if (cr) {
        e.preventDefault(); e.stopPropagation();
        var cv = String(cr.getAttribute('data-ctrow')).split('|');
        openMail(cv[0], cv[1]); return;
      }
      /* 팀 필터 — 회사 상세에 걸립니다 */
      var tf = e.target.closest('[data-ctf]');
      if (tf) {
        e.preventDefault(); e.stopPropagation();
        CTF.team = tf.getAttribute('data-ctf');
        var ty2 = window.scrollY; route(); window.scrollTo(0, ty2); return;
      }
      /* SI 명부 후보 선택 — 회사명이 같은 후보 중에서만 고릅니다(자동 확정 아님) */
      var pk = e.target.closest('[data-ctpick]');
      if (pk) {
        e.preventDefault(); e.stopPropagation();
        var pp = String(pk.getAttribute('data-ctpick')).split('|');
        var rec = SI.filter(function (x) { return x.id === pp[0]; })[0];
        var cand = rec ? siCand(rec).filter(function (x) { return x.n === pp[1]; })[0] : null;
        if (cand) { ST.sict[rec.id] = cand; save(); var py = window.scrollY; route(); window.scrollTo(0, py); }
        return;
      }
      var rc = e.target.closest('[data-rollclear]');
      if (rc) {
        /* 옛 '연락처 파일' 보관분이 브라우저에 남아 있으면 지웁니다(화면에는 더 이상 쓰지 않음). */
        e.preventDefault();
        if (!window.confirm('이 브라우저에 남아 있던 옛 연락처 파일 보관분을 지울까요? (원본은 그대로입니다)')) return;
        try { localStorage.removeItem('jkcm:contact-roll:v1'); } catch (e3) {}
        location.reload(); return;
      }
      var cf = e.target.closest('[data-cf]');
      if (cf) {
        var n = ($('#cf-n') || {}).value || '';
        if (!n.trim()) { var nn = $('#cf-n'); if (nn) nn.focus(); return; }
        var kk = cf.getAttribute('data-cf') + ':' + cf.getAttribute('data-cfk') + ':list';
        ST.contacts[kk] = (ST.contacts[kk] || []).concat([{ n: n.trim(), t: ($('#cf-t') || {}).value || '' }]);
        save();
        var cl = $('#cfList'); if (cl) cl.innerHTML = contactListHTML(cf.getAttribute('data-cf'), cf.getAttribute('data-cfk'));
        return;
      }
      /* 📚 딜 자료실 — 하위 탭 전환 · CM 프로젝트에서 바로 열기 */
      var drt = e.target.closest('[data-droomtab]');
      if (drt) {
        e.preventDefault(); e.stopPropagation();
        var dv = String(drt.getAttribute('data-droomtab')).split('|');
        var did = dv[0], dtab = dv[1], dmod = dealRoomMod(did);
        if (!dmod) return;
        ST.droom = ST.droom || {}; ST.droom[did] = dtab; save();
        var dbody = document.getElementById('droombody-' + did);
        if (dbody) dbody.innerHTML = drTabHTML(dmod, dtab);
        var dwrap = document.getElementById('droom-' + did);
        if (dwrap) Array.prototype.forEach.call(dwrap.querySelectorAll('[data-droomtab]'), function (b) {
          b.className = (b.getAttribute('data-droomtab') === did + '|' + dtab) ? 'on' : '';
        });
        return;
      }
      var dro = e.target.closest('[data-droomopen]');
      if (dro) {
        e.preventDefault(); e.stopPropagation();
        var oid = dro.getAttribute('data-droomopen');
        ST.open = ST.open || {}; ST.open['asset:' + oid] = 1; save();
        if ((location.hash || '') === '#/asset/' + oid) { route(); } else { location.hash = '#/asset/' + oid; }
        setTimeout(function () {
          var del = document.getElementById('droom-' + oid);
          if (del && del.scrollIntoView) del.scrollIntoView({ block: 'start' });
        }, 120);
        return;
      }
      var at = e.target.closest('[data-anatab]');
      if (at) {
        e.preventDefault(); e.stopPropagation();
        var av = String(at.getAttribute('data-anatab')).split('|');
        var aid = av[0], atab = av[1];
        if (ADMIN_ONLY_TABS[atab] && !isAdminMode()) return;
        var ap = PROPS.filter(function (x) { return x.id === aid; })[0];
        if (!ap) return;
        ST.ana = ST.ana || {}; ST.ana[aid] = atab; save();
        var body = document.getElementById('anabody-' + aid);
        if (body && window.JKCM_ANALYSIS) {
          body.innerHTML = window.JKCM_ANALYSIS.tabHTML(ap, assetX(aid), atab);
          var bar = document.getElementById('ana-' + aid);
          if (bar) Array.prototype.forEach.call(bar.querySelectorAll('[data-anatab]'), function (b) {
            b.className = (b.getAttribute('data-anatab') === aid + '|' + atab) ? 'on' : '';
          });
          mountAna(aid, atab);
        }
        return;
      }
      if (e.target.closest('a')) return;
      var r = e.target.closest('[data-kind]');
      if (r) {
        e.preventDefault();
        var kk2 = r.getAttribute('data-kind'), id2 = r.getAttribute('data-id');
        /* 아티클 본문·요약의 밑줄 링크(rd-ent) — 팝업을 닫고 해당 물건·고객사 화면으로 바로 이동합니다. */
        var entBtn = !!(r.classList && r.classList.contains('rd-ent'));
        if (entBtn) {
          if (modalEl) closeModal();
          if (kk2 === 'asset') {
            if (location.hash === '#/asset/' + id2) route(); else location.hash = '#/asset/' + id2;
            return;
          }
          if (kk2 === 'owner') {
            ST.open = ST.open || {}; ST.open['owner:' + id2] = 1; save();
            OWN_FOCUS = id2; SO.q = ''; SO.grp = 'ALL';
            if ((location.hash || '') === '#/customers/amc' || (location.hash || '') === '#/customers') { route(); window.scrollTo(0, 0); }
            else location.hash = '#/customers/amc';
            return;
          }
          if (kk2 === 'co' || kk2 === 'si') {
            if (location.hash === '#/co/' + id2) route(); else location.hash = '#/co/' + id2;
            return;
          }
          if (kk2 === 'adv') {
            if (location.hash === '#/advisors/' + id2) route(); else location.hash = '#/advisors/' + id2;
            return;
          }
        }
        if (r.hasAttribute('data-mapto')) { location.hash = '#/map/' + id2; return; }
        /* 상세를 그리는 뷰가 지금 화면에 있으면 그 자리에서 펼치고,
           없으면(사업계획·회의·홈 등) 상세가 실제로 있는 화면으로 이동합니다. */
        var top = (location.hash || '#/').replace(/^#\/?/, '').split('?')[0].split('/')[0] || '';
        var inlineOk = (kk2 === 'asset' && /^(assets|log|hotel|dc|asset)$/.test(top))
          || ((kk2 === 'owner' || kk2 === 'co' || kk2 === 'si') && /^(customers|owners|si|co)$/.test(top));
        if (inlineOk) { toggleDetail(kk2, id2); return; }
        if (kk2 === 'asset') {
          if (location.hash === '#/asset/' + id2) { route(); } else { location.hash = '#/asset/' + id2; }
          return;
        }
        if (kk2 === 'owner') {
          ST.open = ST.open || {}; ST.open['owner:' + id2] = 1; save();
          if (location.hash === '#/customers/amc') { route(); } else { location.hash = '#/customers/amc'; }
          return;
        }
        if (kk2 === 'co' || kk2 === 'si') {
          if (location.hash === '#/co/' + id2) { route(); } else { location.hash = '#/co/' + id2; }
          return;
        }
        toggleDetail(kk2, id2); return;
      }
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
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { if (LOCCHK.el) { closeLocChk(); return; } if (modalEl) { closeModal(); return; } closeDrawer(); }
    });
    /* ── 2027 사업계획 — 제자리 편집 저장(이벤트 위임) (2026-12-24 지시) ──
       contenteditable(.ed)은 focusout, select(data-eosel)·날짜(data-edate)는 change 때 ST.eo에 저장합니다. */
    document.addEventListener('focusout', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.ed[contenteditable]') : null;
      if (!el) return;
      if (isTeam()) return;   /* 팀원(일반 모드)은 제자리 편집값을 저장하지 않습니다(2026-12-28). */
      var key = el.getAttribute('data-eo'), dflt = el.getAttribute('data-ed') || '';
      if (!key) return;
      var v = edTextOf(el);
      var cur = eoGet(key, dflt);
      if (v === cur) { var on0 = eoHas(key) && cur !== dflt; el.classList.toggle('ed-on', on0); return; }
      eoSet(key, v, dflt);
      var on = eoHas(key) && eoGet(key, dflt) !== dflt;
      el.classList.toggle('ed-on', on);
      document.querySelectorAll('.ed[contenteditable]').forEach(function (o) {
        if (o !== el && o.getAttribute('data-eo') === key) { o.textContent = eoGet(key, dflt); o.classList.toggle('ed-on', on); }
      });
      edRowSync(eoKeyPrefix(key));
      edMirrorSync(key, v);
    });
    document.addEventListener('paste', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.ed[contenteditable]') : null;
      if (!el) return;
      e.preventDefault();
      var t = '';
      try { t = (e.clipboardData || window.clipboardData).getData('text/plain') || ''; } catch (e2) {}
      if (el.getAttribute('data-ed-multi') !== '1') t = t.replace(/\s*\n\s*/g, ' ');
      try { document.execCommand('insertText', false, t); } catch (e3) {}
    });
    document.addEventListener('keydown', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('.ed[contenteditable]') : null;
      if (!el) return;
      if (e.key === 'Escape') { e.stopPropagation(); el.blur(); return; }
      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && el.getAttribute('data-ed-multi') !== '1') { e.preventDefault(); el.blur(); }
    });
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || !t.getAttribute) return;
      var sk = t.getAttribute('data-eosel');
      if (sk) {
        var dv = t.getAttribute('data-ed') || '';
        eoSet(sk, t.value, dv);
        document.querySelectorAll('[data-eosel]').forEach(function (o) { if (o !== t && o.getAttribute('data-eosel') === sk) o.value = t.value; });
        if (/:poss$/.test(sk)) {
          document.querySelectorAll('[data-eosel]').forEach(function (o) {
            if (o.getAttribute('data-eosel') !== sk) return;
            var tdo = o.closest('td');
            if (tdo) { tdo.className = tdo.className.replace(/\bposs-(상|중|하|—)\b/g, '').replace(/\s+/g, ' ').trim() + ' poss-' + t.value; }
          });
        }
        edRowSync(eoKeyPrefix(sk));
        if (sk.indexOf('deal:') === 0 || sk.indexOf('dkp:') === 0) { try { plLiveRecalc(); } catch (e0) {} }
        if (/:grp$/.test(sk) && document.getElementById('pnlsec')) { try { planView(); } catch (e1) {} }
        return;
      }
      var dk = t.getAttribute('data-edate');
      if (dk) {
        eoSet(dk, t.value.toISOString ? t.value : t.value, t.getAttribute('data-ed') || '');
        edRowSync(eoKeyPrefix(dk));
        return;
      }
    });
    checkAppVer();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) checkAppVer(); });
    window.addEventListener('focus', checkAppVer);
    route();
  });
})();
