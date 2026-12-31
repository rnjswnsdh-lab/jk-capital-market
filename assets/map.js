/* 지도 — 카카오맵 JS SDK. 물건 좌표(assets/coords.js)를 마커로 찍고, 목록과 서로 넘겨 줍니다.
   키는 도메인 제한 공개 키(웹 플랫폼 등록 도메인에서만 동작)입니다. 키가 없거나 도메인이 막히면
   지도 자리에 이유를 적고 목록·상세는 그대로 씁니다. */
window.JKMap = (function () {
  'use strict';

  var KEY = '38ad693430e19f1395ff6005d6250dce';
  var COLORS = { '오피스': '#12a06b', '물류': '#2f6fed', '호텔': '#e5484d', '데이터센터': '#8b5cf6', '골프': '#b45309', '리테일': '#d97706', '주거': '#0f766e', '토지': '#0e7490' };
  var POLY_COLOR = '#0e7490';
  var CENTER = { lat: 37.5665, lng: 126.9780 };

  var st = {
    ready: false, loading: null, err: '', el: null,
    map: null, clusterer: null, marks: [], idx: {}, overlay: null,
    items: [], sel: '', onSelect: null, fit: false,
    polys: [], polyOverlays: [], noCluster: false, capLabel: '개 지점', selLevel: 4,
    view: { lat: CENTER.lat, lng: CENTER.lng, level: 8 },
    /* 2026-12-20 — 지도 클릭 위치 핀·정보팝업 · 로드뷰 도로 오버레이 */
    geocoder: null, point: null, pointPopup: null, pointData: null, rvOn: false,
    /* 2026-12-23 — 🏛️ 종전부동산 / 공공기관 레이어 (플로팅 상세 카드·하위 보유·개발 부동산 이동) */
    govOn: false, govItems: [], govFocus: null, govPins: [], govCard: null, govSubPins: [], govSubCard: null, govCur: '', govJustClick: 0,
    /* 2026-12-31 — 좌클릭=등록 자산만 · 우클릭=주소·로드뷰 (겹쳐 들어오는 클릭 이벤트를 가릴 시각) */
    markJustClick: 0, polyJustClick: 0, ctxJust: 0, ctxLabel: '물건'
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

  /* ────────────────────────── 🌐 지도 우클릭 위치 안내 · 로드뷰 (2026-12-20 → 2026-12-31 클릭 분리) ──────────────────────────
     · 2026-12-31 지시로 지도 클릭을 나눴습니다: 좌클릭은 지도에 등록된 자산(마커·블록)만 상세를 열고,
       빈 자리는 아무것도 열지 않습니다. 우클릭(contextmenu)하면 등록 여부와 상관없이 그 지점의 지번·도로명·건물명
       (카카오 역지오코딩) + 파란 핀 + 정보 팝업([📷 로드뷰] · [카카오맵 열기])을 띄웁니다.
       등록 자산 위에서 우클릭하면 같은 팝업 제목에 그 자산 이름이 나옵니다.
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
    if (p.note) rows.push('<div class="jpin-row jpin-note"><span>안내</span><b>' + esc(p.note) + '</b></div>');
    return '<div class="jpin-card" role="dialog" aria-label="지도 위치 정보">' +
      '<div class="jpin-head"><b>📍 ' + esc(p.title || p.building || p.addr || '지도 위치') + '</b><button type="button" class="jpin-x" data-jpin-close aria-label="위치 정보 닫기">×</button></div>' +
      '<div class="jpin-rows">' + rows.join('') + '</div>' +
      '<div class="jpin-acts">' +
      '<button type="button" class="jpin-btn rv" data-jpin-rv' + (p.loading ? ' disabled' : '') + '>📷 로드뷰</button>' +
      '<a class="jpin-btn" title="카카오맵에서 열기" href="https://map.kakao.com/link/map/' + encodeURIComponent(p.title || p.addr || '위치') + ',' + p.lat + ',' + p.lng + '" target="_blank" rel="noopener noreferrer">카카오맵 열기 ↗</a>' +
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
    st.pointData = { lat: p.lat, lng: p.lng, title: p.title || '', addr: p.addr || '', road: p.road || '', building: p.building || '', note: p.note || '' };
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
    var p = { lat: Number(lat), lng: Number(lng), title: opts.title || opts.building || opts.addr || '', addr: opts.addr || '', road: opts.road || '', building: opts.building || '', note: opts.note || '', loading: !opts.addr && !opts.road };
    if (!isFinite(p.lat) || !isFinite(p.lng)) return;
    if (p.loading && st.geocoder) {
      paintPoint(p);
      try {
        st.geocoder.coord2Address(p.lng, p.lat, function (result, status) {
          if (!st.pointData || Math.abs(st.pointData.lat - p.lat) > 1e-7 || Math.abs(st.pointData.lng - p.lng) > 1e-7) return;
          var f = (status === kakao.maps.services.Status.OK && result && result[0]) ? geoFields(result[0]) : { jibun: '', road: '', building: '' };
          /* 제목이 주어진 경우(우클릭한 등록 자산 이름·검색한 장소 이름)는 주소로 덮지 않고 그대로 둡니다. */
          paintPoint({ lat: p.lat, lng: p.lng, title: p.title || f.building || f.jibun || '', addr: f.jibun, road: f.road, building: f.building, note: p.note, loading: false });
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
    /* 3D 지도(전체 화면 z 9990)·분석 모달(9999) 위로 올라오게 합니다 (2026-12-31) */
    try { el.style.zIndex = '10060'; } catch (eZ) { /* noop */ }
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
          st.polyJustClick = Date.now();
          if (st.onSelect) st.onSelect(g.id);
        });
        st.polyOverlays.push(poly);
      });
    });
  }

  /* ── 🏛️ 종전부동산 / 공공기관 레이어 (2026-12-23) ────────────────────────────────
     · 지도 화면의 [🏛️ 종전부동산 / 공공기관] 토글 칩(mapView)이 켭니다. 기본 꺼짐.
     · 켜면 좌표 있는 종전부동산 건(2026-12-24 보강③ 276건 중 좌표 118건)을 핀으로 얹고(같은 자리는 묶음), 핀을 누르면 지도 위
       플로팅 카드에 상세내역 + 하위 보유·개발 부동산 목록이 뜹니다(window.JKCM_GOV).
     · 하위 부동산 행을 누르면 그 좌표로 지도 이동 + 하위 카드, [← 기관 상세로]로 돌아옵니다.
     · 핀·카드·하위 핀은 일반 물건 마커와 따로 st.gov* 에만 들고 있습니다. */
  function govHasCoord(o) { return !!(o && typeof o.lat === 'number' && typeof o.lng === 'number' && isFinite(o.lat) && isFinite(o.lng)); }
  function govById(id) { var a = st.govItems || []; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function govClearPins() { (st.govPins || []).forEach(function (o) { try { o.setMap(null); } catch (e) { /* noop */ } }); st.govPins = []; }
  function govClearSubPins() { (st.govSubPins || []).forEach(function (o) { try { o.setMap(null); } catch (e) { /* noop */ } }); st.govSubPins = []; }
  function govCloseCard() {
    if (st.govCard) { try { st.govCard.setMap(null); } catch (e) { /* noop */ } st.govCard = null; }
    if (st.govSubCard) { try { st.govSubCard.setMap(null); } catch (e0) { /* noop */ } st.govSubCard = null; }
    govClearSubPins();
    st.govCur = '';
  }
  function govClearAll() { govCloseCard(); govClearPins(); }

  function govDrawPins() {
    govClearPins();
    if (!st.map || !st.govOn || !window.JKCM_GOV) return;
    var gmap = {}, groups = [];
    (st.govItems || []).forEach(function (r) {
      if (!govHasCoord(r)) return;
      var k = Number(r.lat).toFixed(5) + ',' + Number(r.lng).toFixed(5);
      if (!gmap[k]) { gmap[k] = []; groups.push(gmap[k]); }
      gmap[k].push(r);
    });
    groups.forEach(function (g) {
      var r = g[0];
      var el = document.createElement('div');
      var pinCls = window.JKCM_GOV.pinCls ? window.JKCM_GOV.pinCls(r) : ('g-' + (window.JKCM_GOV.gradeCls ? window.JKCM_GOV.gradeCls(r.grade) : 'unknown'));
      el.className = 'gmv-pin ' + pinCls + (g.length > 1 ? ' is-multi' : '');
      el.setAttribute('data-gov-pin', r.id);
      el.title = r.org + (g.length > 1 ? ' 외 ' + (g.length - 1) + '건' : '') + ' · ' + (r.kind === 'recent' ? (r.badge_label || '최근 인수·개발') : (r.grade || ''));
      el.innerHTML = '<span class="gmv-pin-ic">' + (r.kind === 'recent' ? '🏢' : '🏛') + '</span>' + (g.length > 1 ? '<span class="gmv-pin-n">' + g.length + '</span>' : '');
      el.addEventListener('click', function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        st.govJustClick = Date.now();
        govShowItem(g[0], g);
      });
      var ov = new kakao.maps.CustomOverlay({
        position: new kakao.maps.LatLng(Number(r.lat), Number(r.lng)), content: el,
        zIndex: 24, clickable: true, xAnchor: 0.5, yAnchor: 0.5
      });
      ov.setMap(st.map);
      st.govPins.push(ov);
    });
  }

  /* 카드가 지도 영역 위로 넘치면(특히 좁은 화면) 지도를 조금 내려 카드가 지도 안에 들어오게 합니다. */
  function govFitCard(wrap) {
    if (!st.map || !st.el || !wrap) return;
    setTimeout(function () {
      try {
        var card = wrap.querySelector ? (wrap.querySelector('.gmv-card') || wrap) : wrap;
        var cr = card.getBoundingClientRect();
        var mr = st.el.getBoundingClientRect();
        var need = (mr.top + 8) - cr.top;
        if (need <= 4) return;
        if (typeof st.map.panBy === 'function') { st.map.panBy(0, -need); return; }
        var b = st.map.getBounds(), c = st.map.getCenter();
        var dLat = (b.getNorthEast().getLat() - b.getSouthWest().getLat()) * need / Math.max(1, st.el.clientHeight);
        st.map.setCenter(new kakao.maps.LatLng(c.getLat() + dLat, c.getLng()));
      } catch (e) { /* noop */ }
    }, 60);
  }

  function govShowItem(r, group) {
    if (!st.map || !r || !window.JKCM_GOV) return;
    if (st.govCard) { try { st.govCard.setMap(null); } catch (e) { /* noop */ } st.govCard = null; }
    if (st.govSubCard) { try { st.govSubCard.setMap(null); } catch (e0) { /* noop */ } st.govSubCard = null; }
    govClearSubPins();
    st.govCur = r.id;
    var pos = new kakao.maps.LatLng(Number(r.lat), Number(r.lng));
    var wrap = document.createElement('div');
    wrap.className = 'gmv-wrap';
    wrap.innerHTML = window.JKCM_GOV.cardHTML(r, group || [r]);
    var ov = new kakao.maps.CustomOverlay({ position: pos, content: wrap, zIndex: 60, clickable: true, yAnchor: 1.08, xAnchor: 0.5 });
    ov.setMap(st.map);
    st.govCard = ov;
    var x = wrap.querySelector('[data-gov-close]');
    if (x) x.addEventListener('click', function (ev) { if (ev) ev.stopPropagation(); st.govJustClick = Date.now(); govCloseCard(); });
    wrap.querySelectorAll('[data-gov-tabitem]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        if (ev) ev.stopPropagation();
        st.govJustClick = Date.now();
        var t = govById(b.getAttribute('data-gov-tabitem'));
        if (t) govShowItem(t, group || [t]);
      });
    });
    wrap.querySelectorAll('[data-gov-sub]').forEach(function (b) {
      b.addEventListener('click', function (ev) {
        if (ev) ev.stopPropagation();
        st.govJustClick = Date.now();
        govShowSub(r.id, parseInt(b.getAttribute('data-gov-sub'), 10));
      });
    });
    /* 하위 보유·개발 부동산 핀 — 좌표 있는 항목만 */
    (r.sub_assets || []).forEach(function (s, idx) {
      if (!govHasCoord(s)) return;
      var sel = document.createElement('div');
      sel.className = 'gmv-subpin st-' + (window.JKCM_GOV.subCls ? window.JKCM_GOV.subCls(s.status) : 'own');
      sel.setAttribute('data-gov-subpin', r.id + '|' + idx);
      sel.title = (s.name || '') + ' · ' + (s.status || '');
      sel.innerHTML = '<span>●</span>';
      sel.addEventListener('click', function (ev) { if (ev) ev.stopPropagation(); st.govJustClick = Date.now(); govShowSub(r.id, idx); });
      var o2 = new kakao.maps.CustomOverlay({
        position: new kakao.maps.LatLng(Number(s.lat), Number(s.lng)), content: sel,
        zIndex: 30, clickable: true, xAnchor: 0.5, yAnchor: 0.5
      });
      o2.setMap(st.map);
      st.govSubPins.push(o2);
    });
    govFitCard(wrap);
  }

  function govShowSub(rId, idx) {
    var r = govById(rId); if (!r || !st.map || !window.JKCM_GOV) return;
    var s = (r.sub_assets || [])[idx]; if (!s || !govHasCoord(s)) return;
    /* 기관 카드는 내리고, 그 좌표로 지도 이동 후 하위 카드 */
    if (st.govCard) { try { st.govCard.setMap(null); } catch (e) { /* noop */ } st.govCard = null; }
    if (st.govSubCard) { try { st.govSubCard.setMap(null); } catch (e0) { /* noop */ } st.govSubCard = null; }
    st.govCur = r.id;
    var pos = new kakao.maps.LatLng(Number(s.lat), Number(s.lng));
    try { st.map.setLevel(4); st.map.panTo(pos); } catch (e1) { try { st.map.setCenter(pos); } catch (e2) { /* noop */ } }
    clearTimeout(govShowSub._t);
    govShowSub._t = setTimeout(function () {
      if (!st.map || st.govCur !== r.id) return;
      var wrap = document.createElement('div');
      wrap.className = 'gmv-wrap';
      wrap.innerHTML = window.JKCM_GOV.subCardHTML(r, s, idx);
      var ov = new kakao.maps.CustomOverlay({ position: pos, content: wrap, zIndex: 65, clickable: true, yAnchor: 1.08, xAnchor: 0.5 });
      ov.setMap(st.map);
      st.govSubCard = ov;
      var x = wrap.querySelector('[data-gov-close]');
      if (x) x.addEventListener('click', function (ev) { if (ev) ev.stopPropagation(); st.govJustClick = Date.now(); govCloseCard(); });
      var bk = wrap.querySelector('[data-gov-back]');
      if (bk) bk.addEventListener('click', function (ev) {
        if (ev) ev.stopPropagation();
        st.govJustClick = Date.now();
        if (st.govSubCard) { try { st.govSubCard.setMap(null); } catch (e3) { /* noop */ } st.govSubCard = null; }
        var p = new kakao.maps.LatLng(Number(r.lat), Number(r.lng));
        try { st.map.setLevel(5); st.map.panTo(p); } catch (e4) { try { st.map.setCenter(p); } catch (e5) { /* noop */ } }
        setTimeout(function () { if (st.map) govShowItem(r, [r]); }, 320);
      });
      govFitCard(wrap);
    }, 420);
  }

  function govApplyFocus() {
    var f = st.govFocus; st.govFocus = null;
    if (!f || !st.map || !window.JKCM_GOV) return;
    var r = govById(f.id); if (!r) return;
    if (f.sub != null && f.sub >= 0) {
      var s = (r.sub_assets || [])[f.sub];
      if (s && govHasCoord(s)) {
        try { st.map.setLevel(4); st.map.setCenter(new kakao.maps.LatLng(Number(s.lat), Number(s.lng))); } catch (e) { /* noop */ }
        setTimeout(function () { if (st.map) { govShowItem(r, [r]); govShowSub(r.id, f.sub); } }, 260);
        return;
      }
    }
    if (govHasCoord(r)) {
      try { st.map.setLevel(5); st.map.setCenter(new kakao.maps.LatLng(Number(r.lat), Number(r.lng))); } catch (e2) { /* noop */ }
      setTimeout(function () { if (st.map) govShowItem(r, [r]); }, 200);
    }
  }

  function draw() {
    if (!st.map) return;
    st.marks.forEach(function (m) { try { m.setMap(null); } catch (e) {} });
    st.marks = []; st.idx = {};
    closeOverlay();
    clearPoint();
    drawPolys();
    govClearAll();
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
        st.markJustClick = Date.now();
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
    if (st.govOn) govDrawPins();
  }

  /* ── 좌클릭 = 등록 자산만 · 우클릭 = 그 자리 주소·로드뷰 (2026-12-31 지시) ───────────────────────
     · 좌클릭: 지도에 찍힌 등록 자산(마커·블록)만 상세를 엽니다. 등록 자산이 없는 자리는 아무것도 열지 않습니다.
       (마커 직접 클릭은 각 마커의 click 리스너가 이미 처리하고, 여기서는 마커 옆을 살짝 벗어난 클릭만 찾아 줍니다.)
     · 우클릭(contextmenu): 등록 여부와 상관없이 그 지점의 주소·지번 팝업(파란 핀) + [📷 로드뷰] · [카카오맵 열기].
       등록 자산 위에서 우클릭하면 팝업 제목에 그 자산 이름이 나옵니다. */
  var HIT_PX = 20;
  function containerPointOf(latLng) {
    try { return st.map.getProjection().containerPointFromCoords(latLng); } catch (e) { return null; }
  }
  function findAssetAtPoint(pt) {
    if (!st.map || !pt || !st.items || !st.items.length) return null;
    var best = null, bd = HIT_PX * HIT_PX;
    st.items.forEach(function (it) {
      var m = st.idx[it.id];
      if (!m) return;
      try { if (!m.getMap()) return; } catch (e) { return; }   /* 클러스터에 묶여 화면에 따로 없는 마커는 제외 */
      var c = containerPointOf(new kakao.maps.LatLng(Number(it.lat), Number(it.lng)));
      if (!c) return;
      var dx = c.x - pt.x, dy = c.y - pt.y, d = dx * dx + dy * dy;
      if (d <= bd) { bd = d; best = it; }
    });
    return best;
  }
  function openPointMenu(lat, lng, pt) {
    if (!st.map || !isFinite(lat) || !isFinite(lng)) return;
    var now = Date.now();
    /* DOM contextmenu 와 카카오 rightclick 이 겹쳐 들어올 때 한 번만 엽니다. */
    if (now - (st.ctxJust || 0) < 350) return;
    st.ctxJust = now;
    if (st.govCard || st.govSubCard) govCloseCard();
    var hit = pt ? findAssetAtPoint(pt) : null;
    if (hit) showPoint(lat, lng, { title: hit.name, note: '등록 ' + (st.ctxLabel || '물건') + ' — 지도를 좌클릭하면 ' + (st.ctxLabel || '물건') + ' 상세가 열립니다' });
    else showPoint(lat, lng, {});
  }
  function onMapClick(e) {
    /* 종전부동산 핀·카드를 누른 직후의 클릭이면 파란 위치 핀으로 덮지 않고, 카드가 열려 있으면 먼저 닫습니다. */
    if (st.govOn && Date.now() - (st.govJustClick || 0) < 350) return;
    if (st.govCard || st.govSubCard) { govCloseCard(); return; }
    /* 마커·필지 클릭 리스너가 먼저 처리한 클릭이면 중복 처리하지 않습니다. */
    if (Date.now() - (st.markJustClick || 0) < 300 || Date.now() - (st.polyJustClick || 0) < 300) return;
    if (!e || !e.latLng) return;
    var hit = null;
    /* 클러스터가 켜진 축소 단계(레벨 6 이상)에서는 클러스터 클릭(확대)을 방해하지 않도록 찾지 않습니다. */
    var lv = 99; try { lv = st.map.getLevel(); } catch (eL) { /* noop */ }
    if (st.noCluster || lv < 6) hit = findAssetAtPoint(containerPointOf(e.latLng));
    if (hit) {
      if (st.onSelect) { st.onSelect(hit.id); return; }
      st.sel = hit.id;
      var mm = st.idx[hit.id];
      showOverlay(mm, hit, (mm.__items || []).length, (mm.__items || []).length > 1);
      return;
    }
    /* 등록 자산이 없는 자리 — 아무것도 열지 않습니다(열려 있던 우클릭 주소 팝업만 닫습니다). */
    if (st.point || st.pointPopup) clearPoint();
  }
  function bindContextMenu(el) {
    if (!el || el.__jkCtxBound) return;
    el.__jkCtxBound = 1;
    el.addEventListener('contextmenu', function (ev) {
      /* 주소 팝업·카드·버튼·링크 위에서는 브라우저 기본 메뉴를 그대로 둡니다. */
      var t = ev.target;
      if (t && t.closest && t.closest('.jpin-card,.gmv-wrap,a,button,input')) return;
      ev.preventDefault();
      if (!st.map || st.el !== el) return;
      var rect = el.getBoundingClientRect();
      var pt = new kakao.maps.Point(ev.clientX - rect.left, ev.clientY - rect.top);
      var ll = null;
      try { ll = st.map.getProjection().coordsFromContainerPoint(pt); } catch (e0) { ll = null; }
      if (ll) openPointMenu(Number(ll.getLat()), Number(ll.getLng()), pt);
    });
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
    /* 지도 좌클릭 = 등록 자산만 · 우클릭 = 주소·지번 팝업 (2026-12-31 지시) */
    kakao.maps.event.addListener(st.map, 'click', onMapClick);
    kakao.maps.event.addListener(st.map, 'rightclick', function (e) {
      if (!e || !e.latLng) return;
      openPointMenu(e.latLng.getLat(), e.latLng.getLng(), containerPointOf(e.latLng));
    });
    bindContextMenu(el);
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

  /* ── 주소 기반 폴백 (2026-12-25) ────────────────────────────────────────────
     자산 DB에 좌표가 없는 물건(#/map/<id>)으로 명시 진입했을 때, 주소·물건명으로
     카카오 주소검색(Geocoder.addressSearch) → 없으면 장소검색(Places.keywordSearch)을 시도해
     임시 파란 핀 + 정보 팝업을 띄웁니다. 등록 좌표가 아니므로 팝업·화면에 그렇게 표시합니다.
     좌표 데이터(coords.js)는 바꾸지 않습니다. */
  var PENDING_LOC = null;
  function locateByAddress(addr, opts) {
    opts = opts || {};
    var finish = function (ok, msg) { try { if (opts.done) opts.done(ok, msg || ''); } catch (e) { /* noop */ } };
    if (!st.map || !(window.kakao && kakao.maps && kakao.maps.services)) { finish(false, '지도를 불러오지 못해 주소 검색을 하지 못했습니다 — 외부 지도에서 확인하세요.'); return false; }
    var raw = String(addr || '').trim();
    var clean = raw.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    /* 시·군·구까지만 적힌 주소(예: '충남 천안시')는 주소검색을 건너뛰고 물건명 키워드로 찾습니다 — 시청 좌표에 꽂히지 않게. */
    var coarse = function (q) { return !!q && !/\d/.test(q) && !/(동|읍|면|리|로|길)(\s|$)/.test(q); };
    var cands = [];
    if (clean && !coarse(clean)) cands.push({ t: 'addr', q: clean });
    if (raw && raw !== clean && !coarse(raw)) cands.push({ t: 'addr', q: raw });
    if (opts.name) cands.push({ t: 'place', q: String(opts.name).trim() });
    if (!cands.length) { finish(false, '주소가 없어 위치를 찾지 못했습니다 — 외부 지도에서 확인하세요.'); return false; }
    var i = 0;
    function found(lat, lng, f) {
      if (!isFinite(lat) || !isFinite(lng)) { next(); return; }
      try { st.map.setLevel(4); st.map.setCenter(new kakao.maps.LatLng(lat, lng)); st.view = { lat: lat, lng: lng, level: 4 }; } catch (e) { /* noop */ }
      showPoint(lat, lng, { title: opts.name || f.building || f.jibun || '', addr: f.jibun || '', road: f.road || '', building: f.building || '',
        note: '주소 검색으로 찾은 임시 위치 — 자산 DB 등록 좌표가 아닙니다' });
      finish(true, '');
    }
    function next() {
      if (i >= cands.length) { finish(false, '주소·물건명으로 위치를 찾지 못했습니다 — 외부 지도에서 확인하세요.'); return; }
      var c = cands[i++];
      try {
        if (c.t === 'addr') {
          var gc = st.geocoder || new kakao.maps.services.Geocoder();
          st.geocoder = gc;
          gc.addressSearch(c.q, function (res, status) {
            if (status === kakao.maps.services.Status.OK && res && res.length) {
              var r = res[0]; found(Number(r.y), Number(r.x), geoFields(r));
            } else next();
          });
        } else {
          var ps = new kakao.maps.services.Places();
          ps.keywordSearch(c.q, function (res, status) {
            if (status === kakao.maps.services.Status.OK && res && res.length) {
              var r = res[0];
              found(Number(r.y), Number(r.x), { jibun: r.address_name || '', road: r.road_address_name || '', building: r.place_name || '' });
            } else next();
          });
        }
      } catch (e) { next(); }
    }
    next();
    return true;
  }
  function runPendingLocate(failed) {
    var pl = PENDING_LOC; PENDING_LOC = null;
    if (!pl) return;
    if (failed || !st.map) { try { if (pl.opts && pl.opts.done) pl.opts.done(false, '지도를 불러오지 못해 주소 검색을 하지 못했습니다 — 외부 지도에서 확인하세요.'); } catch (e) { /* noop */ } return; }
    locateByAddress(pl.addr, pl.opts);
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
      st.govOn = !!(opts.gov && opts.gov.on);
      st.govItems = (opts.gov && opts.gov.items) || [];
      st.govFocus = (opts.gov && opts.gov.focus) || null;
      st.ctxLabel = opts.ctxLabel || '물건';
      if (opts.fit) st.fit = true;
      if (!KEY) { failBox(el, '지도 키가 설정되지 않았습니다.'); return; }
      loadSDK().then(function () {
        try { make(el); draw(); govApplyFocus(); }
        catch (e) { failBox(el, String((e && e.message) || e)); }
        runPendingLocate();
      }).catch(function (e) {
        failDetail().then(function (d) { failBox(el, d || String((e && e.message) || e)); runPendingLocate(true); });
      });
    },
    /* 주소 기반 폴백 — 좌표 없는 물건의 주소·물건명으로 임시 위치 핀 (SDK 로드 전이면 render 뒤로 미룹니다) */
    locateAddress: function (addr, opts) {
      if (!st.map) { PENDING_LOC = { addr: addr, opts: opts || {} }; return true; }
      return locateByAddress(addr, opts || {});
    },
    /* 🏛️ 종전부동산 / 공공기관 레이어 켜기·끗기 (2026-12-23) — mapView 의 토글 칩이 부릅니다. */
    setGov: function (on) {
      st.govOn = !!on;
      if (!st.govOn) { govClearAll(); return; }
      if (st.map) { govCloseCard(); govDrawPins(); }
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
    /* 3D 지도(map3d.js)의 우클릭 주소 팝업이 쓰는 역지오코딩·SDK 준비 (2026-12-31) */
    ensureSdk: function (cb) {
      loadSDK().then(function () { try { if (cb) cb(null); } catch (e) { /* noop */ } }, function (e) { try { if (cb) cb(e || new Error('SDK_LOAD_FAIL')); } catch (e2) { /* noop */ } });
    },
    geocode: function (lat, lng, cb) {
      var done = function (f) { try { if (cb) cb(f); } catch (e) { /* noop */ } };
      var none = { jibun: '', road: '', building: '' };
      loadSDK().then(function () {
        try {
          if (!st.geocoder) st.geocoder = new kakao.maps.services.Geocoder();
          st.geocoder.coord2Address(Number(lng), Number(lat), function (result, status) {
            var f = (status === kakao.maps.services.Status.OK && result && result[0]) ? geoFields(result[0]) : none;
            done(f);
          });
        } catch (e) { done(none); }
      }, function () { done(none); });
    },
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
