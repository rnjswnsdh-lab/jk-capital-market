/* =============================================================================
   JK 캐피탈마켓 — 3D 지도 (딜브릿지 3D 지도 반영, 2026-12-22)
   -----------------------------------------------------------------------------
   · 딜브릿지(pilot3d.js)의 3D 배경과 같은 구성입니다: MapLibre GL JS 4.7.1(로컬 사본
     vendor/maplibre-gl.js) + OpenFreeMap 벡터 타일(pilot3d/style.json, 인증키 없음)
     + 건물 fill-extrusion. 브이월드 3D 키는 딜브릿지 도메인 전용이라 쓰지 않습니다.
   · 지도 탭의 [🧊 3D] 버튼으로 전체 화면 3D 를 엽니다. 지금 2D 지도에 걸린 물건 목록을
     그대로 옮겨 섹터 색 핀으로 찍고, 핀을 누르면 그 물건 상세로 갑니다.
   · 강남 17블록 지도(2026-12-23): 화면 안의 지도 자체를 같은 MapLibre 3D 로 그립니다.
     지적도 필지 경계(gn18.js rings)를 fill-extrusion 으로 돌출하고 블록 번호·이름 라벨을
     올립니다. 2D(카카오 지적도)는 [2D] 버튼으로 전환할 수 있습니다.
   ========================================================================== */
(function () {
  'use strict';
  var S = { root: null, map: null, open: false, onPick: null, items: [] };
  var COLORS = { '오피스': '#12a06b', '물류': '#2f6fed', '호텔': '#e5484d', '데이터센터': '#8b5cf6', '골프': '#eab308' };
  var LIB_URL = 'vendor/maplibre-gl.js';
  var CSS_URL = 'vendor/maplibre-gl.css';
  var STYLE_URL = 'pilot3d/style.json';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function coordsOf(id) {
    var rows = (window.JKCM_COORDS && window.JKCM_COORDS.rows) || {};
    return rows[id] || null;
  }
  function loadLib(cb) {
    if (window.maplibregl) { cb(null); return; }
    if (!document.getElementById('p3css')) {
      var l = document.createElement('link'); l.id = 'p3css'; l.rel = 'stylesheet'; l.href = CSS_URL;
      document.head.appendChild(l);
    }
    var sc = document.createElement('script'); sc.src = LIB_URL;
    sc.onload = function () { cb(null); };
    sc.onerror = function () { cb(new Error('maplibre_load_failed')); };
    document.head.appendChild(sc);
  }
  function close() {
    if (S.root && S.root.parentNode) S.root.parentNode.removeChild(S.root);
    if (S.map) { try { S.map.remove(); } catch (e) { /* noop */ } }
    S.root = null; S.map = null; S.open = false;
    document.body.style.overflow = '';
  }
  function open(items, onPick) {
    if (S.open) close();
    S.items = items || []; S.onPick = onPick || null;
    var root = document.createElement('div');
    root.className = 'p3wrap';
    root.style.cssText = 'position:fixed;inset:0;z-index:9990;background:#0b1420;color:#fff;display:flex;flex-direction:column';
    var pts = [], seen = {};
    S.items.forEach(function (p) {
      var c = coordsOf(p.id) || (p.lat && p.lng ? { lat: p.lat, lng: p.lng } : null);
      if (!c || !isFinite(Number(c.lat)) || !isFinite(Number(c.lng))) return;
      if (seen[p.id]) return; seen[p.id] = 1;
      pts.push({ p: p, lat: Number(c.lat), lng: Number(c.lng) });
    });
    var bar = '<div style="display:flex;align-items:center;gap:10px;padding:8px 12px;background:#0e1c2c;border-bottom:1px solid #22344a;font-size:13px">' +
      '<b>🧊 3D 지도</b><span style="color:#9fb0c4">물건 ' + pts.length + '건 · 지금 2D 지도에 걸린 목록을 그대로 옮겼습니다 · 드래그=이동, 오른쪽 드래그=회전·기울기, 휠=확대</span>' +
      '<span style="flex:1"></span><button type="button" data-p3close style="border:1px solid #2b4159;background:#14263a;color:#fff;border-radius:8px;padding:5px 10px;cursor:pointer">2D 지도로 돌아가기</button></div>';
    root.innerHTML = bar + '<div id="p3map" style="flex:1;min-height:0"></div>' +
      '<div id="p3note" style="padding:6px 12px;background:#0e1c2c;border-top:1px solid #22344a;font-size:11.5px;color:#9fb0c4"></div>';
    document.body.appendChild(root);
    document.body.style.overflow = 'hidden';
    S.root = root; S.open = true;
    root.querySelector('[data-p3close]').addEventListener('click', close);

    loadLib(function (err) {
      if (!S.root) return;
      if (err) { root.querySelector('#p3note').textContent = '3D 엔진(maplibre)을 불러오지 못했습니다 — 네트워크를 확인해 주세요.'; return; }
      var center = [126.978, 37.5665], zoom = 11.5;
      if (pts.length) {
        var avglng = pts.reduce(function (s, x) { return s + x.lng; }, 0) / pts.length;
        var avglat = pts.reduce(function (s, x) { return s + x.lat; }, 0) / pts.length;
        center = [avglng, avglat];
        zoom = pts.length === 1 ? 15 : 12.2;
      }
      var geo = { type: 'FeatureCollection', features: pts.map(function (x) {
        return { type: 'Feature', geometry: { type: 'Point', coordinates: [x.lng, x.lat] }, properties: {
          id: x.p.id, name: x.p.name || x.p.id, sec: x.p.sec || '오피스', owner: x.p.owner || '', where: x.p.where || x.p.region || '' } };
      }) };
      var map = new maplibregl.Map({
        container: root.querySelector('#p3map'), style: STYLE_URL, center: center, zoom: zoom, pitch: 55, bearing: -18, attributionControl: true
      });
      S.map = map;
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
      map.on('load', function () {
        map.addSource('jk-assets', { type: 'geojson', data: geo });
        map.addLayer({ id: 'jk-assets-circle', type: 'circle', source: 'jk-assets', paint: {
          'circle-radius': 7,
          'circle-color': ['match', ['get', 'sec'], '오피스', COLORS['오피스'], '물류', COLORS['물류'], '호텔', COLORS['호텔'], '데이터센터', COLORS['데이터센터'], '골프', COLORS['골프'], '#0f4c81'],
          'circle-stroke-width': 2, 'circle-stroke-color': '#ffffff'
        } });
        map.addLayer({ id: 'jk-assets-label', type: 'symbol', source: 'jk-assets', layout: {
          'text-field': ['get', 'name'], 'text-size': 11, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-allow-overlap': false
        }, paint: { 'text-color': '#0f1b2a', 'text-halo-color': '#ffffff', 'text-halo-width': 1.4 } });
        map.on('click', 'jk-assets-circle', function (e) {
          var f = e.features && e.features[0]; if (!f) return;
          var pr = f.properties || {};
          var el = root.querySelector('#p3note');
          el.innerHTML = '<b>' + esc(pr.name) + '</b> · ' + esc(pr.sec) + ' · ' + esc(pr.owner) + ' · ' + esc(pr.where) +
            ' <button type="button" data-p3go style="margin-left:8px;border:1px solid #2b4159;background:#14263a;color:#fff;border-radius:6px;padding:2px 8px;cursor:pointer">상세 열기</button>';
          var go = el.querySelector('[data-p3go]');
          if (go) go.addEventListener('click', function () { var id = pr.id; close(); if (S.onPick) S.onPick(id); });
        });
        map.on('mouseenter', 'jk-assets-circle', function () { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', 'jk-assets-circle', function () { map.getCanvas().style.cursor = ''; });
        if (pts.length > 1) {
          var b = new maplibregl.LngLatBounds();
          pts.forEach(function (x) { b.extend([x.lng, x.lat]); });
          try { map.fitBounds(b, { padding: 70, maxZoom: 14.5, pitch: 55, bearing: -18 }); } catch (e) { /* noop */ }
        }
        root.querySelector('#p3note').textContent = '배경: OpenFreeMap 벡터 타일·건물 입체(딜브릿지 3D와 같은 구성) · 브이월드 3D 키는 딜브릿지 도메인 전용이라 이 화면에서는 쓰지 않습니다.';
      });
      map.on('error', function (e) { try { root.querySelector('#p3note').textContent = '3D 타일 오류 — ' + (e && e.error && e.error.message ? e.error.message : '네트워크 확인'); } catch (x) { /* noop */ } });
    });
  }
  window.JKCM_3D = { open: open, close: close, isOpen: function () { return S.open; } };

  /* ═══════════════════════════════════════════════════════════════════════
     강남 17블록 3D 지도 (2026-12-23)
     -----------------------------------------------------------------------
     · 화면 안 지도(.kmap 자리)에 MapLibre GL 로 바로 그립니다(전체 화면 아님).
     · 필지 경계(gn18.js rings, [lat,lng])를 그대로 GeoJSON Polygon 으로 옮겨
       fill-extrusion 으로 돌출합니다. 돌출 높이는 건물 실제 높이가 아니라
       블록 규모(대지면적)를 구분하기 위한 시각적 표시입니다.
     · 블록 번호 핀(클릭 가능)·번호 라벨·이름 라벨(확대 시). 필지/핀을 누르면
       opts.onSelect(블록 no) → 기존 블록 상세 패널(gn18Select).
     · 배경: pilot3d/style.json (OpenFreeMap 벡터 타일 + 건물 입체).
       브이월드 3D 키는 딜브릿지 도메인 전용이라 쓰지 않습니다.
     · 실패(엔진 로드·WebGL)하면 opts.onFail() → 호출한 쪽이 2D 로 되돌립니다.
     ═══════════════════════════════════════════════════════════════════════ */
  var B = { host: null, map: null, items: [], sel: '', onSelect: null, ro: null, note: null, timer: 0 };
  var B_PITCH = 55, B_BEARING = -18;
  var B_COLOR = '#0e7490', B_SEL = '#f59e0b';

  function bHeight(py) {
    var v = Number(py) || 0;
    return Math.max(26, Math.min(150, Math.round(20 + Math.sqrt(Math.max(0, v)) * 2.4)));
  }
  function bColorExpr() { return ['case', ['==', ['get', 'no'], B.sel || '__none__'], B_SEL, B_COLOR]; }
  /* 지도가 멀리서 보이면(줌 14 부근) 대치동 블록들이 붙어 보이므로 번호 핀·라벨을 줌에 따라 작게
     (줌 식은 최상위 보간식으로만 나둡니다 — case 안의 zoom 중첩은 스타일 검증에 걸립니다) */
  function bDotRadiusExpr() { return ['interpolate', ['linear'], ['zoom'], 12, 7, 15.5, 13]; }
  function bLabelSizeExpr() { return ['interpolate', ['linear'], ['zoom'], 12, 8.5, 15.5, 11]; }

  function buildBlockGeo(items) {
    var polys = [], pts = [];
    (items || []).forEach(function (b) {
      var h = bHeight(b.py);
      var props = { no: String(b.no), name: b.name || '', height: h, py: Number(b.py) || 0 };
      (b.rings || []).forEach(function (ring) {
        if (!ring || ring.length < 3) return;
        var coords = ring.map(function (pt) { return [Number(pt[1]), Number(pt[0])]; });
        var f0 = coords[0], l0 = coords[coords.length - 1];
        if (!f0 || f0[0] !== l0[0] || f0[1] !== l0[1]) coords.push([f0[0], f0[1]]);
        polys.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [coords] }, properties: props });
      });
      if (isFinite(Number(b.lat)) && isFinite(Number(b.lng))) {
        pts.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [Number(b.lng), Number(b.lat)] }, properties: { no: String(b.no), name: b.name || '' } });
      }
    });
    return {
      polys: { type: 'FeatureCollection', features: polys },
      pts: { type: 'FeatureCollection', features: pts }
    };
  }

  function blockBounds(no) {
    var hit = null;
    (B.items || []).forEach(function (b) { if (String(b.no) === String(no)) hit = b; });
    if (!hit) return null;
    var ext = [[Infinity, Infinity], [-Infinity, -Infinity]];
    function add(lng, lat) {
      if (!isFinite(lng) || !isFinite(lat)) return;
      if (lng < ext[0][0]) ext[0][0] = lng; if (lat < ext[0][1]) ext[0][1] = lat;
      if (lng > ext[1][0]) ext[1][0] = lng; if (lat > ext[1][1]) ext[1][1] = lat;
    }
    (hit.rings || []).forEach(function (ring) { (ring || []).forEach(function (pt) { add(Number(pt[1]), Number(pt[0])); }); });
    if (hit.lng && hit.lat) add(Number(hit.lng), Number(hit.lat));
    if (!isFinite(ext[0][0]) || !isFinite(ext[1][0])) return null;
    if (window.maplibregl && maplibregl.LngLatBounds) {
      var bb = new maplibregl.LngLatBounds();
      bb.extend([ext[0][0], ext[0][1]]); bb.extend([ext[1][0], ext[1][1]]);
      return bb;
    }
    return null;
  }
  function allBounds() {
    var ext = [[Infinity, Infinity], [-Infinity, -Infinity]];
    function add(lng, lat) {
      if (!isFinite(lng) || !isFinite(lat)) return;
      if (lng < ext[0][0]) ext[0][0] = lng; if (lat < ext[0][1]) ext[0][1] = lat;
      if (lng > ext[1][0]) ext[1][0] = lng; if (lat > ext[1][1]) ext[1][1] = lat;
    }
    (B.items || []).forEach(function (b) {
      (b.rings || []).forEach(function (ring) { (ring || []).forEach(function (pt) { add(Number(pt[1]), Number(pt[0])); }); });
      if (b.lng && b.lat) add(Number(b.lng), Number(b.lat));
    });
    if (!isFinite(ext[0][0]) || !isFinite(ext[1][0])) return null;
    if (window.maplibregl && maplibregl.LngLatBounds) {
      var bb = new maplibregl.LngLatBounds();
      bb.extend([ext[0][0], ext[0][1]]); bb.extend([ext[1][0], ext[1][1]]);
      return bb;
    }
    return null;
  }

  function blocksSel() {
    var m = B.map;
    if (!m || !m.isStyleLoaded || !m.getLayer('gn-blocks-3d')) return;
    try {
      m.setPaintProperty('gn-blocks-3d', 'fill-extrusion-color', bColorExpr());
      m.setPaintProperty('gn-blocks-dot', 'circle-color', ['case', ['==', ['get', 'no'], B.sel || '__none__'], '#111827', B_COLOR]);
    } catch (e) { /* noop */ }
  }

  function blockFail(msg, onFail) {
    clearTimeout(B.timer);
    if (B.note) { B.note.textContent = msg; }
    if (B.map) { try { B.map.remove(); } catch (e) { /* noop */ } B.map = null; }
    if (onFail) { try { onFail(msg); } catch (e0) { /* noop */ } }
  }

  function destroyBlocks() {
    clearTimeout(B.timer);
    if (B.ro) { try { B.ro.disconnect(); } catch (e) { /* noop */ } B.ro = null; }
    if (B.map) { try { B.map.remove(); } catch (e0) { /* noop */ } B.map = null; }
    B.host = null; B.note = null; B.items = []; B.sel = ''; B.onSelect = null;
  }

  function renderBlocks(host, opts) {
    destroyBlocks();
    opts = opts || {};
    B.host = host; B.items = opts.items || []; B.onSelect = opts.onSelect || null; B.sel = String(opts.selectedId || '');
    host.innerHTML = '';
    var note = document.createElement('div');
    note.className = 'kmap-load kmap3d-load';
    note.textContent = '3D 지도를 불러오는 중입니다…';
    host.appendChild(note);
    B.note = note;
    if (typeof ResizeObserver !== 'undefined') {
      B.ro = new ResizeObserver(function () { try { if (B.map) B.map.resize(); } catch (e) { /* noop */ } });
      try { B.ro.observe(host); } catch (e0) { B.ro = null; }
    }
    var my = {};
    B.timer = setTimeout(function () {
      if (B.host !== host || !B.map || !B.map.loaded || !B.map.loaded()) {
        if (B.host === host) blockFail('3D 배경 지도가 제때 오지 않았습니다 — 2D 지도로 전환합니다.', opts.onFail);
      }
    }, 14000);
    loadLib(function (err) {
      if (B.host !== host) return;
      if (err) { blockFail('3D 엔진(maplibre)을 불러오지 못했습니다 — 2D 지도로 전환합니다.', opts.onFail); return; }
      var geo = buildBlockGeo(B.items);
      var bb = allBounds();
      var center = [126.978, 37.5665];
      if (bb) center = [(bb.getWest() + bb.getEast()) / 2, (bb.getSouth() + bb.getNorth()) / 2];
      var map;
      try {
        map = new maplibregl.Map({
          container: host, style: STYLE_URL, center: center, zoom: 13.2,
          pitch: B_PITCH, bearing: B_BEARING, minZoom: 10, maxZoom: 19, maxPitch: 72,
          attributionControl: false, dragRotate: true, pitchWithRotate: true, touchPitch: true, antialias: true
        });
      } catch (e) {
        blockFail('이 브라우저에서는 3D 지도를 열 수 없습니다 (WebGL) — 2D 지도로 전환합니다.', opts.onFail);
        return;
      }
      B.map = map; my.map = map;
      try { map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right'); } catch (eC) { /* noop */ }
      try { map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-right'); } catch (eA) { /* noop */ }
      map.on('error', function (ev) {
        if (B.map !== map) return;
        var msg = String((ev && ev.error && (ev.error.message || ev.error)) || '');
        if (!map.loaded() && /style|webgl|WebGL|context/i.test(msg)) {
          blockFail('3D 배경 지도를 불러오지 못했습니다 — 2D 지도로 전환합니다.', opts.onFail);
        }
      });
      map.on('load', function () {
        if (B.map !== map) return;
        clearTimeout(B.timer);
        try {
          map.addSource('gn-block-poly', { type: 'geojson', data: geo.polys });
          map.addSource('gn-block-pt', { type: 'geojson', data: geo.pts });
          map.addLayer({ id: 'gn-blocks-flat', type: 'fill', source: 'gn-block-poly', paint: { 'fill-color': B_COLOR, 'fill-opacity': 0.14 } });
          map.addLayer({ id: 'gn-blocks-3d', type: 'fill-extrusion', source: 'gn-block-poly', paint: {
            'fill-extrusion-color': bColorExpr(),
            'fill-extrusion-height': ['get', 'height'],
            'fill-extrusion-base': 0,
            /* fill-extrusion-opacity 는 data-constant(줌 전용)만 지원 — 선택 강조는 색으로 합니다 */
            'fill-extrusion-opacity': 0.85,
            'fill-extrusion-vertical-gradient': true
          } });
          map.addLayer({ id: 'gn-blocks-line', type: 'line', source: 'gn-block-poly', paint: { 'line-color': '#ffffff', 'line-width': 1.2, 'line-opacity': 0.85 } });
          map.addLayer({ id: 'gn-blocks-dot', type: 'circle', source: 'gn-block-pt', paint: {
            'circle-color': ['case', ['==', ['get', 'no'], B.sel || '__none__'], '#111827', B_COLOR],
            'circle-radius': bDotRadiusExpr(),
            'circle-stroke-color': '#ffffff', 'circle-stroke-width': 2.5, 'circle-opacity': 0.95
          } });
          map.addLayer({ id: 'gn-blocks-label', type: 'symbol', source: 'gn-block-pt', layout: {
            'text-field': ['get', 'no'], 'text-font': ['Noto Sans Bold'],
            'text-size': bLabelSizeExpr(),
            'text-allow-overlap': true, 'text-ignore-placement': true
          }, paint: { 'text-color': '#ffffff' } });
          map.addLayer({ id: 'gn-blocks-name', type: 'symbol', source: 'gn-block-pt', minzoom: 14.5, layout: {
            'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11.5,
            'text-offset': [0, 1.8], 'text-anchor': 'top', 'text-max-width': 11, 'text-optional': true
          }, paint: { 'text-color': '#0f2740', 'text-halo-color': 'rgba(255,255,255,.95)', 'text-halo-width': 1.6 } });

          var onClick = function (ev) {
            var f = ev.features && ev.features[0];
            var no = f && f.properties && f.properties.no;
            if (no && B.onSelect) B.onSelect(String(no));
          };
          map.on('click', 'gn-blocks-3d', onClick);
          map.on('click', 'gn-blocks-dot', onClick);
          ['gn-blocks-3d', 'gn-blocks-dot'].forEach(function (id) {
            map.on('mouseenter', id, function () { map.getCanvas().style.cursor = 'pointer'; });
            map.on('mouseleave', id, function () { map.getCanvas().style.cursor = ''; });
          });

          if (bb) {
            try {
              map.fitBounds(bb, { padding: 56, maxZoom: 16.4, pitch: B_PITCH, bearing: B_BEARING, duration: 0 });
            } catch (eF) { /* noop */ }
          }
          blocksSel();
          if (B.note && B.note.parentNode) B.note.parentNode.removeChild(B.note);
          B.note = null;
        } catch (eL) {
          blockFail('3D 지도를 그리지 못했습니다 — 2D 지도로 전환합니다.', opts.onFail);
        }
      });
    });
  }

  function blocksFocus(no) {
    var m = B.map; if (!m) return;
    B.sel = String(no || '');
    blocksSel();
    var bb = blockBounds(no);
    if (bb) {
      try { m.fitBounds(bb, { padding: 130, maxZoom: 17.3, pitch: B_PITCH, bearing: B_BEARING, duration: 520 }); } catch (e) { /* noop */ }
    } else {
      var hit = null; (B.items || []).forEach(function (b) { if (String(b.no) === String(no)) hit = b; });
      if (hit && hit.lng && hit.lat) { try { m.easeTo({ center: [Number(hit.lng), Number(hit.lat)], zoom: 16.6, duration: 520 }); } catch (e0) { /* noop */ } }
    }
  }
  function blocksFit() {
    var m = B.map; if (!m) return;
    var bb = allBounds();
    if (bb) { try { m.fitBounds(bb, { padding: 56, maxZoom: 16.4, pitch: B_PITCH, bearing: B_BEARING, duration: 480 }); } catch (e) { /* noop */ } }
  }

  window.JKCM_BLOCKS3D = {
    render: renderBlocks,
    destroy: destroyBlocks,
    focus: blocksFocus,
    setSel: function (no) { B.sel = String(no || ''); blocksSel(); },
    fit: blocksFit,
    zoomIn: function () { try { if (B.map) B.map.zoomIn({ duration: 200 }); } catch (e) { /* noop */ } },
    zoomOut: function () { try { if (B.map) B.map.zoomOut({ duration: 200 }); } catch (e) { /* noop */ } },
    isMounted: function () { return !!(B.map && B.host); },
    /* 점검용 — 현재 3D 지도 인스턴스(읽기 전용으로만 씁니다) */
    getMap: function () { return B.map; }
  };
})();
