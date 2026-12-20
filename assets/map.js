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
    view: { lat: CENTER.lat, lng: CENTER.lng, level: 8 },
    /* 2026-12-20 — 지도 클릭 위치 핀·정보팝업 · 로드뷰 도로 오버레이 */
    geocoder: null, point: null, pointPopup: null, pointData: null, rvOn: false
  };
  var RV = { open: false, rv: null, client: null, token: 0, timer: 0 };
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

  /* ────────────────────────── 🌐 지도 클릭 위치 안내 · 로드뷰 (2026-12-20) ──────────────────────────
     · 지도 클릭 → 클릭 좌표의 지번·도로명·건물명(카카오 역지오코딩) + 파란 핀 + 정보 팝업([📷 로드뷰])
     · 로드뷰: 지도 내 [📷 로드뷰] 버튼(로드뷰 도로 ROADVIEW 오버레이 + 카카오 로드뷰 패널) · 팝업 [📷 로드뷰] ·
       물건 상세 카드 [📷 로드뷰] 모두 이 모듈(window.JKMap.openRoadview) 하나로 엽니다. */
  function pointImage() {
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="40" viewBox="0 0 30 40">' +
      '<path d="M15 1C7.3 1 1 7.3 1 15c0 10.2 14 24 14 24s14-13.8 14-24C29 7.3 22.7 1 15 1z" fill="#2563eb" stroke="#ffffff" stroke-width="2"/>' +
      '<circle cx="15" cy="15" r="5.2" fill="#ffffff"/></svg>';
    return new kakao.maps.MarkerImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg), new kakao.maps.Size(30, 40), { offset: new kakao.maps.Point(15, 40) });
  }
  function pointPopupHtml(p) {
    var rows = [];
    if (p.addr) rows.push('<div class="jpin-row"><span>지번</span><b>' + esc(p.addr) + '</b></div>');
    if (p.road) rows.push('<div class="jpin-row"><span>도로명</span><b>' + esc(p.road) + '</b></div>');
    if (p.building) rows.push('<div class="jpin-row"><span>건물명</span><b>' + esc(p.building) + '</b></div>');
    if (!rows.length) rows.push('<div class="jpin-row"><span>주소</span><b>' + esc(p.loading ? '주소를 확인하는 중…' : '주소를 확인할 수 없습니다') + '</b></div>');
    rows.push('<div class="jpin-row"><span>좌표</span><b>' + Number(p.lat).toFixed(5) + ', ' + Number(p.lng).toFixed(5) + '</b></div>');
    return '<div class="jpin-card" role="dialog" aria-label="지도 위치 정보">' +
      '<div class="jpin-head"><b>📍 ' + esc(p.title || p.building || p.addr || '지도 위치') + '</b><button type="button" class="jpin-x" data-jpin-close aria-label="위치 정보 닫기">×</button></div>' +
      '<div class="jpin-rows">' + rows.join('') + '</div>' +
      '<div class="jpin-acts">' +
      '<button type="button" class="jpin-btn rv" data-jpin-rv' + (p.loading ? ' disabled' : '') + '>📷 로드뷰</button>' +
      '<a class="jpin-btn" href="https://map.kakao.com/link/map/' + encodeURIComponent(p.title || p.addr || '위치') + ',' + p.lat + ',' + p.lng + '" target="_blank" rel="noopener noreferrer">카카오맵 ↗</a>' +
      '</div></div>';
  }
  function clearPoint() {
    try { if (st.point) st.point.setMap(null); } catch (e) { /* noop */ }
    try { if (st.pointPopup) st.pointPopup.setMap(null); } catch (e0) { /* noop */ }
    st.point = null; st.pointPopup = null; st.pointData = null;
  }
  function paintPoint(p) {
    if (!st.map) return;
    clearPoint();
    var pos = new kakao.maps.LatLng(p.lat, p.lng);
    try {
      st.point = new kakao.maps.Marker({ position: pos, image: pointImage(), title: p.title || p.addr || '지도 위치', zIndex: 30 });
      st.point.setMap(st.map);
    } catch (e) { /* noop */ }
    try {
      st.pointPopup = new kakao.maps.CustomOverlay({ position: pos, content: pointPopupHtml(p), xAnchor: 0.5, yAnchor: 1.55, zIndex: 31, clickable: true });
      st.pointPopup.setMap(st.map);
    } catch (e0) { /* noop */ }
    st.pointData = { lat: p.lat, lng: p.lng, title: p.title || '', addr: p.addr || '', road: p.road || '', building: p.building || '' };
    if (RV.open) { try { openRoadview({ lat: p.lat, lng: p.lng, name: p.title || p.addr || '' }); } catch (e1) { /* noop */ } }
  }
  /* 카카오 응답은 snake_case(road_address·building_name) — camelCase(roadAddress)도 함께 읽습니다 */
  function geoFields(r) {
    var a = (r && r.address) || null;
    var ra = (r && (r.road_address || r.roadAddress)) || null;
    return { jibun: (a && a.address_name) || (r && r.address_name) || '', road: (ra && ra.address_name) || '', building: (ra && ra.building_name) || (r && r.place_name) || '' };
  }
  function showPoint(lat, lng, opts) {
    opts = opts || {};
    var p = { lat: Number(lat), lng: Number(lng), title: opts.title || opts.building || opts.addr || '', addr: opts.addr || '', road: opts.road || '', building: opts.building || '', loading: !opts.addr && !opts.road };
    if (!isFinite(p.lat) || !isFinite(p.lng)) return;
    if (p.loading && st.geocoder) {
      paintPoint(p);
      try {
        st.geocoder.coord2Address(p.lng, p.lat, function (result, status) {
          if (!st.pointData || Math.abs(st.pointData.lat - p.lat) > 1e-7 || Math.abs(st.pointData.lng - p.lng) > 1e-7) return;
          var f = (status === kakao.maps.services.Status.OK && result && result[0]) ? geoFields(result[0]) : { jibun: '', road: '', building: '' };
          paintPoint({ lat: p.lat, lng: p.lng, title: f.building || f.jibun || '', addr: f.jibun, road: f.road, building: f.building, loading: false });
        });
      } catch (e) { /* noop */ }
    } else {
      p.loading = false;
      paintPoint(p);
    }
  }
  function applyRoadviewOverlay(on) {
    if (!st.map) { st.rvOn = false; return false; }
    try {
      var id = (window.kakao && kakao.maps.MapTypeId) ? kakao.maps.MapTypeId.ROADVIEW : null;
      if (!id) return false;
      if (on) { if (!st.rvOn) { st.map.addOverlayMapTypeId(id); } st.rvOn = true; }
      else { if (st.rvOn) { try { st.map.removeOverlayMapTypeId(id); } catch (e0) { /* noop */ } } st.rvOn = false; }
      var bs = document.querySelectorAll('.map-rv-btn');
      for (var i = 0; i < bs.length; i++) { bs[i].classList.toggle('on', !!st.rvOn); bs[i].setAttribute('aria-pressed', String(!!st.rvOn)); }
      return true;
    } catch (e) { return false; }
  }
  function rvEnsureModal() {
    var el = document.getElementById('jrvModal');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'jrvModal';
    el.className = 'jrv-overlay hide';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', '카카오 로드뷰');
    el.innerHTML = '<div class="jrv-shell">' +
      '<div class="jrv-head"><div class="jrv-title"><span>📷</span><b>로드뷰</b><span class="jrv-sub" id="jrvSub"></span></div>' +
      '<button type="button" class="jrv-x" id="jrvClose" aria-label="로드뷰 닫기" title="닫기">×</button></div>' +
      '<div class="jrv-body"><div id="jrvView" class="jrv-view"></div><div id="jrvMsg" class="jrv-msg hide" role="alert"></div></div>' +
      '<div class="jrv-foot"><span>카카오 로드뷰 · 파노라마는 촬영 시점의 모습입니다.</span><span id="jrvCoord" class="jrv-coord"></span></div>' +
      '</div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) { if (e.target === el) closeRoadview(); });
    document.getElementById('jrvClose').addEventListener('click', closeRoadview);
    window.addEventListener('keydown', function (e) {
      if (!RV.open || e.key !== 'Escape') return;
      try { e.stopPropagation(); e.preventDefault(); } catch (e2) { /* noop */ }
      closeRoadview();
    }, true);
    return el;
  }
  function rvMsgShow(text) { var m = document.getElementById('jrvMsg'); if (!m) return; m.textContent = text; m.classList.remove('hide'); }
  function rvMsgHide() { var m = document.getElementById('jrvMsg'); if (m) { m.classList.add('hide'); m.textContent = ''; } }
  function rvRelayout() {
    if (!RV.rv) return;
    var run = function () { try { RV.rv.relayout(); } catch (e) { /* noop */ } };
    run(); if (window.requestAnimationFrame) window.requestAnimationFrame(run);
    setTimeout(run, 150); setTimeout(run, 450);
  }
  function rvApplyPano(panoId, pos) {
    try {
      RV.rv.setPanoId(panoId, pos);
      try { RV.rv.setViewpoint({ pan: 0, tilt: 0, zoom: 0 }); } catch (e0) { /* noop */ }
      rvMsgHide(); rvRelayout();
    } catch (e) { rvMsgShow('로드뷰를 표시하지 못했습니다.'); }
  }
  function openRoadview(opts) {
    opts = opts || {};
    var lat = Number(opts.lat), lng = Number(opts.lng);
    if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) < 0.01 || Math.abs(lng) < 0.01) { return false; }
    try {
      if (!(window.kakao && kakao.maps && typeof kakao.maps.Roadview === 'function' && typeof kakao.maps.RoadviewClient === 'function')) return false;
    } catch (e0) { return false; }
    var el = rvEnsureModal();
    var view = document.getElementById('jrvView');
    document.getElementById('jrvSub').textContent = opts.name ? String(opts.name) : '';
    document.getElementById('jrvCoord').textContent = lat.toFixed(5) + ', ' + lng.toFixed(5);
    el.classList.remove('hide');
    document.body.classList.add('jrv-open');
    RV.open = true; rvMsgHide();
    try {
      if (!RV.rv) RV.rv = new kakao.maps.Roadview(view);
      if (!RV.client) RV.client = new kakao.maps.RoadviewClient();
    } catch (e1) { RV.open = false; el.classList.add('hide'); document.body.classList.remove('jrv-open'); return false; }
    rvRelayout();
    var pos = new kakao.maps.LatLng(lat, lng);
    var my = ++RV.token;
    rvMsgShow('로드뷰를 찾는 중…');
    clearTimeout(RV.timer);
    RV.timer = setTimeout(function () { if (my === RV.token && RV.open) rvMsgShow('로드뷰 응답이 없습니다 — 잠시 후 다시 시도해 주세요.'); }, 9000);
    try {
      RV.client.getNearestPanoId(pos, 60, function (pid) {
        if (my !== RV.token || !RV.open) return;
        if (pid !== null && pid !== undefined) { clearTimeout(RV.timer); rvApplyPano(pid, pos); return; }
        RV.client.getNearestPanoId(pos, 300, function (pid2) {
          if (my !== RV.token || !RV.open) return;
          if (pid2 !== null && pid2 !== undefined) { clearTimeout(RV.timer); rvApplyPano(pid2, pos); return; }
          RV.client.getNearestPanoId(pos, 1000, function (pid3) {
            if (my !== RV.token || !RV.open) return;
            clearTimeout(RV.timer);
            if (pid3 !== null && pid3 !== undefined) { rvApplyPano(pid3, pos); return; }
            rvMsgShow('주변에 카카오 로드뷰 촬영 지점이 없습니다');
          });
        });
      });
    } catch (e2) { clearTimeout(RV.timer); rvMsgShow('로드뷰를 불러오지 못했습니다.'); }
    return true;
  }
  function closeRoadview() {
    if (!RV.open) return;
    RV.open = false; RV.token++;
    clearTimeout(RV.timer);
    var el = document.getElementById('jrvModal');
    if (el) el.classList.add('hide');
    document.body.classList.remove('jrv-open');
    applyRoadviewOverlay(false);
  }
  function toggleRoadview() {
    if (RV.open) { closeRoadview(); return; }
    if (!st.map) return;
    var p = null;
    if (st.pointData) p = { lat: st.pointData.lat, lng: st.pointData.lng, name: st.pointData.title || st.pointData.addr || '' };
    else {
      var selItem = null;
      st.items.forEach(function (x) { if (x.id === st.sel) selItem = x; });
      if (selItem) p = { lat: Number(selItem.lat), lng: Number(selItem.lng), name: selItem.name || '' };
    }
    if (!p) { try { var c = st.map.getCenter(); p = { lat: c.getLat(), lng: c.getLng(), name: '지도 중심' }; } catch (e) { p = null; } }
    if (!p) return;
    applyRoadviewOverlay(true);
    openRoadview(p);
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
    clearPoint();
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
    var wasRv = !!st.rvOn;
    st.rvOn = false;
    clearPoint();
    el.innerHTML = '';
    st.el = el;
    st.map = new kakao.maps.Map(el, {
      center: new kakao.maps.LatLng(st.view.lat, st.view.lng),
      level: st.view.level
    });
    try { st.geocoder = (window.kakao && kakao.maps.services && kakao.maps.services.Geocoder) ? new kakao.maps.services.Geocoder() : null; } catch (eG) { st.geocoder = null; }
    /* 지도 클릭 위치 — 지번·도로명·건물명 핀·정보 팝업 (2026-12-20) */
    kakao.maps.event.addListener(st.map, 'click', function (e) {
      if (e && e.latLng) showPoint(e.latLng.getLat(), e.latLng.getLng(), {});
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
    /* 지도가 다시 만들어져도 로드뷰 도로(파란 선) 오버레이를 이어 켭니다 (2026-12-20) */
    if (wasRv) setTimeout(function () { applyRoadviewOverlay(true); }, 80);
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
    /* 🌐 지도 클릭 위치 · 검색 위치로 이동 + 핀 + 주소 팝업 (2026-12-20) */
    focusPoint: function (lat, lng, level) {
      if (!st.map) return;
      st.sel = '';
      draw();
      try {
        st.map.setLevel(level || 4);
        st.map.setCenter(new kakao.maps.LatLng(Number(lat), Number(lng)));
        st.view = { lat: Number(lat), lng: Number(lng), level: level || 4 };
      } catch (e) { /* noop */ }
    },
    showPoint: function (lat, lng, opts) { showPoint(lat, lng, opts || {}); },
    clearPoint: clearPoint,
    openRoadview: openRoadview,
    openRoadviewAtPoint: function () { if (st.pointData) return openRoadview({ lat: st.pointData.lat, lng: st.pointData.lng, name: st.pointData.title || st.pointData.addr || '' }); return false; },
    closeRoadview: closeRoadview,
    toggleRoadview: toggleRoadview,
    isRoadviewOpen: function () { return !!RV.open; },
    center: function () { try { var c = st.map.getCenter(); return { lat: c.getLat(), lng: c.getLng(), level: st.map.getLevel() }; } catch (e) { return null; } },
    relocate: function () { if (st.map) { try { st.map.relayout(); } catch (e) {} } },
    ready: function () { return !!st.ready; }
  };
})();
