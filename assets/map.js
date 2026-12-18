/* 지도 — 카카오맵 JS SDK. 물건 좌표(assets/coords.js)를 마커로 찍고, 목록과 서로 넘겨 줍니다.
   키는 도메인 제한 공개 키(웹 플랫폼 등록 도메인에서만 동작)입니다. 키가 없거나 도메인이 막히면
   지도 자리에 이유를 적고 목록·상세는 그대로 씁니다. */
window.JKMap = (function () {
  'use strict';

  var KEY = '38ad693430e19f1395ff6005d6250dce';
  var COLORS = { '오피스': '#12a06b', '물류': '#2f6fed', '호텔': '#e5484d', '데이터센터': '#8b5cf6', '골프': '#b45309', '토지': '#0e7490' };
  var POLY_COLOR = '#0e7490';
  var CENTER = { lat: 37.5665, lng: 126.9780 };

  var st = {
    ready: false, loading: null, err: '', el: null,
    map: null, clusterer: null, marks: [], idx: {}, overlay: null,
    items: [], sel: '', onSelect: null, fit: false,
    polys: [], polyOverlays: [], noCluster: false, capLabel: '개 지점', selLevel: 4,
    view: { lat: CENTER.lat, lng: CENTER.lng, level: 8 }
  };
  var imgCache = {};

  function color(sec) { return COLORS[sec] || '#0f4c81'; }

  function loadSDK() {
    if (window.kakao && window.kakao.maps && window.kakao.maps.Map) return Promise.resolve();
    if (st.loading) return st.loading;
    st.loading = new Promise(function (resolve, reject) {
      var url = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + encodeURIComponent(KEY) + '&libraries=services,clusterer&autoload=false';
      var onReady = function () {
        try { window.kakao.maps.load(function () { resolve(); }); }
        catch (e) { reject(e); }
      };
      var ex = document.getElementById('kakaoSdk');
      if (ex) { ex.addEventListener('load', onReady); return; }
      var s = document.createElement('script');
      s.id = 'kakaoSdk';
      s.async = true;
      s.src = url;
      s.onload = onReady;
      s.onerror = function () { reject(new Error('SDK_LOAD_FAIL')); };
      document.head.appendChild(s);
      setTimeout(function () {
        if (!(window.kakao && window.kakao.maps)) reject(new Error('SDK_TIMEOUT'));
      }, 9000);
    });
    return st.loading;
  }

  /* 도메인 미등록이면 카카오가 401 JSON을 돌려줍니다. 이유를 그대로 읽어 화면에 적습니다. */
  function failDetail() {
    var url = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + encodeURIComponent(KEY) + '&libraries=services,clusterer&autoload=false';
    return fetch(url, { cache: 'no-store' })
      .then(function (r) { return r.text().then(function (t) { return { s: r.status, t: t }; }); })
      .then(function (o) {
        var msg = '';
        try { msg = JSON.parse(o.t).message || ''; } catch (e) { msg = String(o.t || '').slice(0, 140); }
        return 'HTTP ' + o.s + (msg ? ' — ' + msg : '');
      })
      .catch(function () { return ''; });
  }

  function markerImage(sec, count, sel, label) {
    var lab = String(label == null ? '' : label).replace(/[^0-9A-Za-z가-힣]/g, '');
    var key = sec + '|' + count + '|' + (sel ? 1 : 0) + '|' + lab;
    if (imgCache[key]) return imgCache[key];
    var size = count > 1 ? 34 : (lab ? 30 : 27);
    var r = size / 2 - 3;
    var fill = sel ? '#111827' : color(sec);
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">' +
      '<circle cx="' + (size / 2) + '" cy="' + (size / 2) + '" r="' + r + '" fill="' + fill + '" stroke="#ffffff" stroke-width="2.5"/>' +
      (count > 1
        ? '<text x="' + (size / 2) + '" y="' + (size / 2 + 3.5) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-size="11" font-weight="700" fill="#ffffff">' + count + '</text>'
        : (lab
          ? '<text x="' + (size / 2) + '" y="' + (size / 2 + 3.5) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-size="10.5" font-weight="800" fill="#ffffff">' + esc(lab) + '</text>'
          : '<circle cx="' + (size / 2) + '" cy="' + (size / 2) + '" r="' + (r * 0.36) + '" fill="#ffffff" opacity=".95"/>')) +
      '</svg>';
    var img = new kakao.maps.MarkerImage(
      'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
      new kakao.maps.Size(size, size),
      { offset: new kakao.maps.Point(size / 2, size / 2) }
    );
    imgCache[key] = img;
    return img;
  }

  function groupsOf(items) {
    var g = {}, order = [];
    items.forEach(function (p) {
      var lat = Number(p.lat), lng = Number(p.lng);
      if (!isFinite(lat) || !isFinite(lng) || !lat || !lng) return;
      var k = lat.toFixed(6) + ',' + lng.toFixed(6);
      if (!g[k]) { g[k] = []; order.push(k); }
      g[k].push(p);
    });
    return { map: g, keys: order };
  }

  function closeOverlay() {
    if (st.overlay) { try { st.overlay.setMap(null); } catch (e) {} st.overlay = null; }
  }

  function showOverlay(marker, p, count, more) {
    closeOverlay();
    var name = p.name + (count > 1 ? ' 외 ' + (count - 1) + '건' : '');
    var html = '<div class="km-iw"><b>' + esc(name) + '</b>' +
      '<span>' + esc(p.where || p.region || '-') + '</span>' +
      '<span>' + esc(p.owner || '운용사 미확인') + (p.value ? ' · ' + num(p.value) + '억' : '') + '</span>' +
      '<a href="#/asset/' + esc(p.id) + '">물건 상세 →</a>' + (more ? '<i>같은 자리 ' + count + '건</i>' : '') + '</div>';
    st.overlay = new kakao.maps.CustomOverlay({
      position: marker.getPosition(),
      content: html,
      yAnchor: 1.5,
      zIndex: 20,
      clickable: true
    });
    st.overlay.setMap(st.map);
  }

  /* 필지 경계(폴리곤) — opts.polygons = [{ id, rings: [[ [lat,lng], ... ], ...] }]. 선택된 블록은 진하게. */
  function drawPolys() {
    (st.polyOverlays || []).forEach(function (p) { try { p.setMap(null); } catch (e) {} });
    st.polyOverlays = [];
    (st.polys || []).forEach(function (g) {
      (g.rings || []).forEach(function (ring) {
        if (!ring || ring.length < 3) return;
        var path = ring.map(function (pt) { return new kakao.maps.LatLng(Number(pt[0]), Number(pt[1])); });
        var on = g.id === st.sel;
        var poly = new kakao.maps.Polygon({
          map: st.map,
          path: path,
          strokeWeight: on ? 2.5 : 1.3,
          strokeColor: POLY_COLOR,
          strokeOpacity: on ? 1 : 0.85,
          strokeStyle: 'solid',
          fillColor: POLY_COLOR,
          fillOpacity: on ? 0.45 : 0.16,
          zIndex: on ? 3 : 1
        });
        kakao.maps.event.addListener(poly, 'click', function () {
          if (st.onSelect) st.onSelect(g.id);
        });
        st.polyOverlays.push(poly);
      });
    });
  }

  function draw() {
    if (!st.map) return;
    st.marks.forEach(function (m) { try { m.setMap(null); } catch (e) {} });
    st.marks = []; st.idx = {};
    closeOverlay();
    drawPolys();
    var g = groupsOf(st.items);
    var marks = [];
    g.keys.forEach(function (k) {
      var arr = g.map[k], a = arr[0];
      var sel = arr.some(function (x) { return x.id === st.sel; });
      var m = new kakao.maps.Marker({
        position: new kakao.maps.LatLng(Number(a.lat), Number(a.lng)),
        image: markerImage(a.sec, arr.length, sel, a.markLabel),
        title: a.name + (arr.length > 1 ? ' 외 ' + (arr.length - 1) + '건' : ''),
        zIndex: sel ? 10 : 2
      });
      m.__items = arr;
      kakao.maps.event.addListener(m, 'click', function () {
        var t = arr.filter(function (x) { return x.id === st.sel; })[0] || a;
        if (st.onSelect) st.onSelect(t.id);
        else { st.sel = t.id; showOverlay(m, t, arr.length, arr.length > 1); }
      });
      arr.forEach(function (x) { st.idx[x.id] = m; });
      marks.push(m);
    });
    st.marks = marks;
    if (st.clusterer) {
      try {
        st.clusterer.clear();
        if (!st.noCluster) { st.clusterer.addMarkers(marks); st.clusterer.setMap(marks.length > 12 ? st.map : null); }
        else st.clusterer.setMap(null);
      } catch (e) { st.clusterer = null; }
    }
    if (!st.clusterer || st.noCluster) marks.forEach(function (m) { m.setMap(st.map); });

    /* 선택된 물건이 있으면 그 자리로, 없으면 전체가 보이게 */
    var selItem = null;
    st.items.forEach(function (x) { if (x.id === st.sel) selItem = x; });
    if (selItem && isFinite(Number(selItem.lat))) {
      var pos = new kakao.maps.LatLng(Number(selItem.lat), Number(selItem.lng));
      st.map.setCenter(pos);
      st.map.setLevel(st.selLevel || 4);
      st.view = { lat: Number(selItem.lat), lng: Number(selItem.lng), level: st.selLevel || 4 };
      var mm = st.idx[selItem.id];
      /* 지도 화면은 오른쪽(또는 아래) 짧은 카드가 같은 내용을 보여 줍니다. 말풍선은 카드가 없을 때만. */
      if (mm && !st.onSelect) showOverlay(mm, selItem, (mm.__items || []).length, (mm.__items || []).length > 1);
    } else if (st.fit && (g.keys.length || (st.polys || []).length)) {
      var b = new kakao.maps.LatLngBounds();
      g.keys.forEach(function (k) { b.extend(new kakao.maps.LatLng(Number(g.map[k][0].lat), Number(g.map[k][0].lng))); });
      (st.polys || []).forEach(function (pl) {
        (pl.rings || []).forEach(function (ring) {
          ring.forEach(function (pt) { b.extend(new kakao.maps.LatLng(Number(pt[0]), Number(pt[1]))); });
        });
      });
      st.map.setBounds(b);
      st.fit = false;
      setTimeout(function () { try { st.view = { lat: st.map.getCenter().getLat(), lng: st.map.getCenter().getLng(), level: st.map.getLevel() }; } catch (e) {} }, 0);
    }
    if (st.el) {
      var box = st.el.parentNode ? st.el.parentNode.querySelector('.kmap-cap') : null;
      if (box) box.textContent = (window.kakao && window.kakao.maps ? Math.min(st.marks.length, 9999) : 0) + (st.capLabel || '개 지점');
    }
  }

  function make(el) {
    if (st.map && st.el === el && el.firstChild) return;
    if (st.map) { try { st.map = null; } catch (e) {} }
    el.innerHTML = '';
    st.el = el;
    st.map = new kakao.maps.Map(el, {
      center: new kakao.maps.LatLng(st.view.lat, st.view.lng),
      level: st.view.level
    });
    /* 확대·축소 — 휠·핀치가 안 먹는 모바일 웹뷰에서도 쓸 수 있게 (+) / (-) 컨트롤을 붙입니다. */
    try { if (st.map.setZoomable) st.map.setZoomable(true); } catch (e) {}
    try {
      if (kakao.maps.ZoomControl && kakao.maps.ControlPosition && st.map.addControl) {
        st.map.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.TOPRIGHT);
      }
    } catch (e) {}
    st.clusterer = new kakao.maps.MarkerClusterer({
      map: null, markers: [], averageCenter: true, minLevel: 6, gridSize: 60, disableClickZoom: false
    });
    st.ready = true;
    st.err = '';
    /* 지도 종류 — 일반/위성(스카이뷰). 마지막 선택을 기억합니다. */
    st.type = (function () { try { return localStorage.getItem('jkcm:maptype') === 'HYBRID' ? 'HYBRID' : 'ROADMAP'; } catch (e) { return 'ROADMAP'; } })();
    try { if (st.type === 'HYBRID') st.map.setMapTypeId(kakao.maps.MapTypeId.HYBRID); } catch (e) { st.type = 'ROADMAP'; }
    /* 창 크기·모바일 주소창 변화로 컨테이너가 바뀌면 다시 배치합니다. */
    if (typeof ResizeObserver !== 'undefined' && !el.__ro) {
      var last = el.clientWidth + 'x' + el.clientHeight;
      try {
        el.__ro = new ResizeObserver(function () {
          var now = el.clientWidth + 'x' + el.clientHeight;
          if (now === last) return;
          last = now;
          try { st.map.relayout(); } catch (e) {}
        });
        el.__ro.observe(el);
      } catch (e) { el.__ro = null; }
    }
  }

  /* 줌 단계 — 카카오맵 레벨은 클수록 축소입니다(최소 1 ~ 최대 14). 선택(focus)으로 다시 그릴 때만 selLevel로 돌아가고,
     사용자의 줌 조작은 그대로 둡니다. */
  var MIN_LEVEL = 1, MAX_LEVEL = 14;
  function zoomBy(d) {
    if (!st.map) return null;
    var lv;
    try { lv = st.map.getLevel(); } catch (e) { return null; }
    var next = Math.max(MIN_LEVEL, Math.min(MAX_LEVEL, Number(lv) + d));
    if (next === lv) return lv;
    try { st.map.setLevel(next, { animate: true }); } catch (e) { try { st.map.setLevel(next); } catch (e2) {} }
    try {
      var c = st.map.getCenter();
      st.view = { lat: c.getLat(), lng: c.getLng(), level: next };
    } catch (e) { st.view = { lat: st.view.lat, lng: st.view.lng, level: next }; }
    return next;
  }

  function failBox(el, why) {
    el.innerHTML = '<div class="kmap-fail"><b>지도를 불러오지 못했습니다.</b>' +
      '<span>' + esc(why || '카카오맵 SDK를 열 수 없습니다.') + '</span>' +
      '<span>오른쪽 위 <b>카카오맵에서 보기</b>로 해당 위치를 확인할 수 있고, 목록·물건 상세는 그대로 씁니다.</span></div>';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v) { try { return new Intl.NumberFormat('ko-KR').format(Math.round(Number(v))); } catch (e) { return v; } }

  return {
    key: KEY,
    colors: COLORS,
    render: function (el, opts) {
      opts = opts || {};
      st.items = (opts.items || []).filter(function (p) { return p.lat && p.lng; });
      st.sel = opts.selectedId || '';
      st.onSelect = opts.onSelect || null;
      st.polys = opts.polygons || [];
      st.noCluster = opts.cluster === false;
      st.capLabel = opts.capLabel || '개 지점';
      st.selLevel = opts.selLevel || 4;
      if (opts.fit) st.fit = true;
      if (!KEY) { failBox(el, '지도 키가 설정되지 않았습니다.'); return; }
      loadSDK().then(function () {
        try { make(el); draw(); }
        catch (e) { failBox(el, String((e && e.message) || e)); }
      }).catch(function (e) {
        failDetail().then(function (d) { failBox(el, d || String((e && e.message) || e)); });
      });
    },
    /* 전체 보기 — 이 화면에 걸린 마커가 모두 들어오게 맞춥니다. */
    fit: function () { st.fit = true; st.sel = ''; if (st.map) draw(); },
    /* 확대(레벨 -1, 최소 1) · 축소(레벨 +1, 최대 14) · 현재 레벨 */
    zoomIn: function () { return zoomBy(-1); },
    zoomOut: function () { return zoomBy(1); },
    level: function () { try { return st.map ? st.map.getLevel() : null; } catch (e) { return null; } },
    /* 일반 ↔ 위성 */
    type: function () { return st.type || 'ROADMAP'; },
    setType: function (t) {
      st.type = t === 'HYBRID' ? 'HYBRID' : 'ROADMAP';
      try { localStorage.setItem('jkcm:maptype', st.type); } catch (e) {}
      if (!st.map) return;
      try { st.map.setMapTypeId(st.type === 'HYBRID' ? kakao.maps.MapTypeId.HYBRID : kakao.maps.MapTypeId.ROADMAP); } catch (e) {}
    },
    focus: function (id) {
      st.sel = id;
      if (st.map) draw();
    },
    relocate: function () { if (st.map) { try { st.map.relayout(); } catch (e) {} } },
    ready: function () { return !!st.ready; }
  };
})();
