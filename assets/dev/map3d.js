/* =============================================================================
   JK 캐피탈마켓 — 3D 지도 (2026-12-22 · NBL 최신 3D 통일 2027-01-01)
   -----------------------------------------------------------------------------
   · 3D 배경 구성: MapLibre GL JS 4.7.1(로컬 사본
     vendor/maplibre-gl.js) + OpenFreeMap 벡터 타일(pilot3d/style.json, 인증키 없음)
     + 건물 fill-extrusion. 브이월드 3D 키는 이 화면에서는 쓰지 않습니다.
   · 지도 탭의 [🧊 3D] 버튼으로 전체 화면 3D 를 엽니다. 지금 2D 지도에 걸린 물건 목록을
     그대로 옮겨 섹터 색 핀 + 물건명 라벨로 찍고, 핀을 누르면 3D 화면 위 플로팅 카드로
     물건 내용(이름·지역·섹터·면적/금액·상세 열기)이 뜹니다.
   · 2027-01-01 — NBL 최신 3D 와 통일: 물건 스펙(cm-3dspec.js: 연면적·대지·층수·층고·용도)에서
     추정한 풋프린트를 fill-extrusion 매스로 올리고(추정 매스 배지), 핀을 누르면 오른쪽
     3D 정보 패널(핵심 스펙 · 🧊 3D 매스 · 근거/가정)이 열립니다. 물건 상세의 「🧊 3D로 보기」는
     opts.focus(물건 id)로 그 물건 한 건만 찍고 카메라를 그 좌표로 옮기며, 패널의
     「📐 실내외 3D 시뮬레이션」 버튼이 JKCM3DSim(cm-3d-sim.js) 오버레이를 그 스펙으로 엽니다.
     면적이 없으면 매스를 만들지 않고 '면적 미확인 — 추정 매스 불가'만 표시합니다.
   · 강남 18블록 지도(2026-12-23): 화면 안의 지도 자체를 같은 MapLibre 3D 로 그립니다.
     지적도 필지 경계(gn18.js rings)를 용도지역 법정 상한 용적률 기준 개략 매스로 돌출하고
     블록 번호·이름 라벨을 올립니다. 2D(카카오 지적도)는 [2D] 버튼으로 전환할 수 있습니다.
   ========================================================================== */
(function () {
  'use strict';
  var S = { root: null, map: null, open: false, onPick: null, items: [], byId: {}, pts: [], card: null, core: null, picked: '', sim: null, panel: null };
  var COLORS = { '오피스': '#12a06b', '물류': '#2f6fed', '호텔': '#e5484d', '데이터센터': '#8b5cf6', '골프': '#eab308', '리테일': '#d97706', '주거': '#0f766e' };
  /* 🏛️ 종전부동산 / 공공기관 레이어 상태 — 2D 지도(mapView)와 같은 localStorage 키(기본 꺼짐). */
  function govSavedOn() { try { return localStorage.getItem('jkcm:govlayer:v1') === '1'; } catch (e) { return false; } }
  function govSaveOn(on) { try { localStorage.setItem('jkcm:govlayer:v1', on ? '1' : '0'); } catch (e) { /* noop */ } }
  var LIB_URL = 'vendor/maplibre-gl.js';
  var CSS_URL = 'vendor/maplibre-gl.css';
  var STYLE_URL = 'pilot3d/style.json?v=20270102a';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function fmtN(v) { try { return Number(v).toLocaleString('ko-KR'); } catch (e) { return String(v); } }
  function secColor(sec) { return COLORS[sec] || '#0f4c81'; }

  /* ── 우클릭 = 그 지점 주소·지번 + 카카오맵·로드뷰 (2026-12-31 지시) ───────────────────────
     · 2D 지도(JKMap)와 같은 규칙: 좌클릭은 등록된 물건·블록만 열고, 우클릭(contextmenu)하면
       등록 여부와 상관없이 그 지점의 주소·지번(카카오 역지오코딩)과 [📷 로드뷰]·[카카오맵 열기]를 띄웁니다.
     · 3D 지도(물건 3D 전체 화면 · Project GD 3D)는 MapLibre 캔버스라 카카오 오버레이를 쓸 수 없어
       같은 모양(.jpin-card)의 DOM 팝업을 지도 컨테이너(host) 안에 절대 위치로 띄웁니다. */
  var CTX3D = { host: null, el: null, seq: 0 };
  function ctx3dRowsHtml(f, lat, lng, loading) {
    var rows = [];
    if (f && f.jibun) rows.push('<div class="jpin-row"><span>지번</span><b>' + esc(f.jibun) + '</b></div>');
    if (f && f.road) rows.push('<div class="jpin-row"><span>도로명</span><b>' + esc(f.road) + '</b></div>');
    if (f && f.building) rows.push('<div class="jpin-row"><span>건물명</span><b>' + esc(f.building) + '</b></div>');
    if (!rows.length) rows.push('<div class="jpin-row"><span>주소</span><b>' + esc(loading ? '주소를 확인하는 중…' : '주소를 확인할 수 없습니다') + '</b></div>');
    rows.push('<div class="jpin-row"><span>좌표</span><b>' + Number(lat).toFixed(5) + ', ' + Number(lng).toFixed(5) + '</b></div>');
    return rows.join('');
  }
  function hide3dCtx() {
    if (CTX3D.el) CTX3D.el.style.display = 'none';
    CTX3D.seq++; CTX3D.host = null; CTX3D.el = null;
  }
  function ctx3dNoteHtml(note) {
    return note ? '<div class="jpin-row jpin-note"><span>안내</span><b>' + esc(note) + '</b></div>' : '';
  }
  function show3dCtx(host, point, lat, lng, title, note) {
    if (!host || !isFinite(lat) || !isFinite(lng)) return;
    if (CTX3D.el && CTX3D.host !== host) hide3dCtx();
    var el = CTX3D.el;
    if (!el || !el.parentNode) {
      el = document.createElement('div');
      el.className = 'jctx3d';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-label', '지도 위치 정보');
      host.appendChild(el);
    }
    var my = ++CTX3D.seq;
    CTX3D.host = host; CTX3D.el = el;
    var head = '<div class="jpin-head"><b>📍 ' + esc(title || '지도 위치') + '</b><button type="button" class="jpin-x" data-jctx3d-close aria-label="위치 정보 닫기">×</button></div>';
    var acts = '<div class="jpin-acts"><button type="button" class="jpin-btn rv" data-jctx3d-rv>📷 로드뷰</button>' +
      '<a class="jpin-btn" title="카카오맵에서 열기" href="https://map.kakao.com/link/map/' + encodeURIComponent(title || '위치') + ',' + Number(lat) + ',' + Number(lng) + '" target="_blank" rel="noopener noreferrer">카카오맵 열기 ↗</a></div>';
    el.innerHTML = '<div class="jpin-card">' + head +
      '<div class="jpin-rows">' + ctx3dRowsHtml(null, lat, lng, true) + ctx3dNoteHtml(note) + '</div>' + acts + '</div>';
    el.style.display = 'block';
    /* 클릭 지점 위로 띄우되 지도 컨테이너 밖으로 넘치지 않게 */
    var hw = host.clientWidth || 320, hh = host.clientHeight || 320;
    var px = (point && point.x != null) ? point.x : hw / 2, py = (point && point.y != null) ? point.y : hh / 2;
    var pw = el.offsetWidth || 248, ph = el.offsetHeight || 150;
    var left = Math.max(8, Math.min(px - pw / 2, hw - pw - 8));
    var top = py - ph - 14;
    if (top < 8) top = Math.min(py + 16, hh - ph - 8);
    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(Math.max(8, top)) + 'px';
    el.querySelector('[data-jctx3d-close]').addEventListener('click', function (ev) { if (ev) ev.stopPropagation(); hide3dCtx(); });
    el.querySelector('[data-jctx3d-rv]').addEventListener('click', function (ev) {
      if (ev) ev.stopPropagation();
      if (!window.JKMap || !window.JKMap.openRoadview) return;
      var p = { lat: lat, lng: lng, name: title || '' };
      var go = function () { try { window.JKMap.openRoadview(p); } catch (eR) { /* noop */ } };
      if (window.JKMap.ensureSdk) window.JKMap.ensureSdk(go); else go();
    });
    if (window.JKMap && window.JKMap.geocode) {
      window.JKMap.geocode(lat, lng, function (f) {
        if (my !== CTX3D.seq || CTX3D.el !== el) return;
        var box = el.querySelector('.jpin-rows');
        if (box) box.innerHTML = ctx3dRowsHtml(f, lat, lng, false) + ctx3dNoteHtml(note);
      });
    }
  }

  /* ── 용도지역 → 서울특별시 도시계획조례 법정 상한 기준 개략 매스 (2026-12-23 지시) ──
     · 추정 지상 층수 = 법정 상한 용적률 ÷ 법정 건폐율, 매스 높이 = 그 층수 × 표준 층고 4.0m
     · 지구단위계획·일조권·사선제한·공개공지 완화는 반영하지 않은 개념값입니다.
     · 혼합 표기(예: 일반상업·제2종일반주거)는 먼저 적힌(기본) 용도지역 기준으로 계산하고 원문을 함께 남깁니다. */
  var ZONE_MASS = [
    { re: /일반상업/, zone: '일반상업지역', far: 800, bcr: 60 },
    { re: /근린상업/, zone: '근린상업지역', far: 600, bcr: 60 },
    { re: /준주거/, zone: '준주거지역', far: 400, bcr: 60 },
    { re: /제3종일반주거|제3종주거/, zone: '제3종일반주거지역', far: 250, bcr: 50 },
    { re: /제2종일반주거|제2종주거/, zone: '제2종일반주거지역', far: 200, bcr: 60 },
    { re: /제1종일반주거|제1종주거/, zone: '제1종일반주거지역', far: 100, bcr: 60 }
  ];
  var MASS_FLOOR_M = 4.0;
  function zoneMass(zone) {
    var z = String(zone || '');
    for (var i = 0; i < ZONE_MASS.length; i++) {
      if (ZONE_MASS[i].re.test(z)) {
        var r = ZONE_MASS[i];
        return {
          zone: r.zone, far: r.far, bcr: r.bcr,
          floors: Math.round(r.far / r.bcr * 10) / 10,
          h: Math.round(r.far / r.bcr * MASS_FLOOR_M),
          mixed: /·|\+/.test(z.replace(/\(.*?\)/g, '')),
          district: /지구단위|특별계획/.test(z),
          src: z
        };
      }
    }
    return null;
  }
  window.JKCM_ZONE_MASS = zoneMass;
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
  /* ══ 2027-01-01 — NBL 최신 3D 통일: 물건 스펙 기반 추정 매스 · 3D 정보 패널 · 실내외 3D 시뮬레이션 ══
     · 스펙은 cm-3dspec.js(JKCM_3DSPEC.fromAsset)가 props(면적·규모·층수 표기)에서 만듭니다.
       스펙에 없는 값은 가정으로 남기고, 면적이 없으면 매스를 그리지 않습니다. */
  var PY = 3.305785;
  function fmtInt(v) { return (v == null || !isFinite(+v)) ? '—' : Math.round(+v).toLocaleString('ko-KR'); }
  function fmt1(v) { return (v == null || !isFinite(+v)) ? '—' : (Math.round(+v * 10) / 10).toLocaleString('ko-KR', { maximumFractionDigits: 1 }); }
  function specOf(p) {
    try { if (window.JKCM_3DSPEC && p) return window.JKCM_3DSPEC.fromAsset(p, { lat: p.lat, lng: p.lng }); } catch (e) { /* noop */ }
    return null;
  }
  /* ── 필지(연속지적도) 경계 기반 매스 (2027-01-01) ─────────────────────────
     · assets/parcels.js(JKCM_PARCELS) — VWorld 연속지적도(LP_PA_CBND_BUBUN) 폴리곤 캐시(오프라인 렌더).
     · 건축면적 F 가 필지 면적 A 보다 작으면 필지 모양을 중심으로 sqrt(F/A) 만큼 줄여 풋프린트로
       앉히고(모양은 실제 필지), F ≥ A 면 필지 경계로 제한합니다(건폐율 100% 상한 · 과대 표시).
     · 지하층은 지상 매스보다 살짝 넓은 반투명 바닥(fill) + 테두리, 지하 램프는 지하 바닥의
       가장 긴 변에서 필지 안쪽으로 뻗은 띠로 표시합니다 (MapLibre fill-extrusion 은 음수 base 미지원). */
  function parcelOf(id) {
    try { if (window.JKCM_3DSPEC && JKCM_3DSPEC.parcelOf) { var hp = JKCM_3DSPEC.parcelOf(id); if (hp) return hp; } } catch (eH) { /* noop */ }
    try {
      var P = window.JKCM_PARCELS; if (!P || !P.rows || !P.parcels) return null;
      var pnu = (P.rows[id] || [])[0]; if (!pnu) return null;
      var r = P.parcels[pnu]; if (!r || !r[3] || !r[3].length) return null;
      return { pnu: pnu, jibun: r[0], addr: r[1], areaM2: r[2], rings: r[3], npar: r[4] || 1 };
    } catch (e) { return null; }
  }
  function ringCentroid(ring) { var x = 0, y = 0, n = ring.length || 1; for (var i = 0; i < ring.length; i++) { x += ring[i][0]; y += ring[i][1]; } return [x / n, y / n]; }
  function scaleRing(ring, c, k) { var o = []; for (var i = 0; i < ring.length; i++) o.push([c[0] + (ring[i][0] - c[0]) * k, c[1] + (ring[i][1] - c[1]) * k]); return o; }
  function pointInRing(lng, lat, ring) {
    var inside = false, n = ring.length, j = n - 1;
    for (var i = 0; i < n; i++) {
      var xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
      if (((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / ((yj - yi) || 1e-12) + xi)) inside = !inside;
      j = i;
    }
    return inside;
  }
  /* 지하 램프 — 지하 바닥 링의 가장 긴 변에서 바깥쪽(필지 안쪽)으로 뻗은 폭 6m 띠 */
  function rampStrip(baseRing, parcelRing, c) {
    var n = baseRing.length - 1; if (n < 3) return null;
    var kx = 111320 * Math.cos(c[1] * Math.PI / 180), ky = 110574;
    var best = -1, bi = 0;
    for (var i = 0; i < n; i++) {
      var dx = (baseRing[i + 1][0] - baseRing[i][0]) * kx, dy = (baseRing[i + 1][1] - baseRing[i][1]) * ky;
      var L = Math.sqrt(dx * dx + dy * dy);
      if (L > best) { best = L; bi = i; }
    }
    if (best <= 0) return null;
    var a = baseRing[bi], b = baseRing[bi + 1];
    var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    var ex = (b[0] - a[0]), ey = (b[1] - a[1]);
    var el = Math.sqrt(ex * ex + ey * ey) || 1e-12;
    var ux = ex / el, uy = ey / el;
    var nx = -uy, ny = ux;
    var s = (((mx - c[0]) * nx * kx * kx + (my - c[1]) * ny * ky * ky) >= 0) ? 1 : -1;
    nx *= s; ny *= s;
    var lenM = 18, tip = null;
    for (var t = 0; t < 6; t++) {
      var tx = mx + nx * (lenM / kx), ty = my + ny * (lenM / ky);
      if (pointInRing(tx, ty, parcelRing)) { tip = [tx, ty]; break; }
      lenM = lenM * 0.6;
    }
    /* 필지가 좁아 안쪽으로 못 넣으면 지하 램프는 대지 경계 밖 도로에서 들어오는 12m 띠로 그립니다. */
    if (!tip) { lenM = 12; tip = [mx + nx * (lenM / kx), my + ny * (lenM / ky)]; }
    var hw = 3;
    var p1 = [mx - ux * (hw / kx), my - uy * (hw / ky)];
    var p2 = [mx + ux * (hw / kx), my + uy * (hw / ky)];
    var p3 = [tip[0] + ux * (hw / kx), tip[1] + uy * (hw / ky)];
    var p4 = [tip[0] - ux * (hw / kx), tip[1] - uy * (hw / ky)];
    return [p1, p2, p3, p4, p1];
  }
  /* 필지 로컬 폴리곤(x동·z남, m) → lng/lat 링 */
  function localPolyToLngLat(pts, origin) {
    var lat0 = +origin[0], lng0 = +origin[1], kx = 111320 * Math.cos(lat0 * Math.PI / 180), ky = 110574, o = [];
    for (var i = 0; i < pts.length; i++) o.push([lng0 + pts[i][0] / kx, lat0 - pts[i][1] / ky]);
    return o;
  }
  function closeLngRing(r) {
    var o = r.slice();
    if (o.length && (o[0][0] !== o[o.length - 1][0] || o[0][1] !== o[o.length - 1][1])) o.push([o[0][0], o[0][1]]);
    return o;
  }
  /* 단건 물건의 대지·건축면적 폴리곤(lng/lat) — cm-3dspec.fromAsset 이 만든 실제 필지 폴리곤(안쪽 오프셋 반영)을 씁니다.
     필지 폴리곤이 없으면 null → 호출 쪽이 정방형 추정(rectFootRing)으로 폴백합니다. */
  function massPlan(spec, parcel, lat, lng) {
    if (!spec || !spec.footPoly || !spec.sitePoly || !spec.polyOrigin) return null;
    var siteLL = localPolyToLngLat(spec.sitePoly, spec.polyOrigin);
    var footLL = localPolyToLngLat(spec.footPoly, spec.polyOrigin);
    var siteRing = closeLngRing(siteLL), footRing = closeLngRing(footLL);
    var c = ringCentroid(siteRing);
    var footArea = +spec.footprintM2 || 0, siteArea = 0;
    try { siteArea = Math.abs(JKCM_3DSPEC.ringArea(spec.sitePoly)); } catch (e) { siteArea = 0; }
    var baseRings = [], ramp = null;
    if ((spec.floorsBelow || 0) > 0) {
      var target = Math.min(siteArea || footArea * 1.12, footArea * 1.12);
      var bLocal = spec.sitePoly;
      try {
        if (window.JKCM_3DSPEC && JKCM_3DSPEC.fitPolygonArea) {
          var bf = JKCM_3DSPEC.fitPolygonArea(spec.sitePoly, target);
          if (bf && bf.ring && bf.ring.length >= 3) bLocal = bf.ring;
        }
      } catch (eB) { /* noop */ }
      var bRing = closeLngRing(localPolyToLngLat(bLocal, spec.polyOrigin));
      baseRings = [bRing];
      ramp = rampStrip(bRing, siteRing, c);
    }
    return { footRings: [footRing], siteRings: [siteRing], baseRings: baseRings, ramp: ramp, footArea: footArea, siteArea: siteArea, shapeMode: spec.shapeMode, shapeNote: spec.shapeNote, offset: spec.polyOffset };
  }
  function massGeoFrom(rings, hM, color, name, base) {
    var feats = [];
    for (var i = 0; i < rings.length; i++) feats.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [rings[i]] }, properties: { h: hM, base: base || 0, color: color || '#2f6fed', name: name || '' } });
    return { type: 'FeatureCollection', features: feats };
  }
  /* 단건 물건 → 추정 풋프린트 정방형 링 — 필지 폴리곤이 없을 때만 씁니다. */
  function rectFootRing(spec, lat, lng) {
    var fp = spec && spec.footprintM2 > 0 ? +spec.footprintM2 : 0;
    if (!(fp > 0)) return null;
    var half = Math.sqrt(fp) / 2;
    var dLat = half / 110574, dLng = half / (111320 * Math.cos(lat * Math.PI / 180));
    return [[lng - dLng, lat - dLat], [lng + dLng, lat - dLat], [lng + dLng, lat + dLat], [lng - dLng, lat + dLat], [lng - dLng, lat - dLat]];
  }
  /* 풋프린트가 화면의 약 40%를 차지하도록 확대 수준 계산 */
  function fitZoom(lat, sideM) {
    if (!(sideM > 0)) return 16.3;
    var targetPx = 220;
    var z = Math.log(78271.52 * Math.cos(lat * Math.PI / 180) * targetPx / sideM) / Math.LN2;
    if (!isFinite(z)) return 16.3;
    return Math.max(15.2, Math.min(19.2, z));
  }
  function round1(v) { return Math.round(v * 10) / 10; }

  /* ── 대지 지형(DEM) — 등고선 GeoJSON · 기준 GL · 고저차 (2027-01-01) ───────────── */
  var TR = { itemId: '', data: null, apply: null, ctx: null };
  function terrMinHs(d) { var m = 0; for (var i = 0; i < d.hs.length; i++) if (d.hs[i] < m) m = d.hs[i]; return m; }
  function terrMaxHs(d) { var m = 0; for (var i = 0; i < d.hs.length; i++) if (d.hs[i] > m) m = d.hs[i]; return m; }
  /* 기준 GL = 대지(필지) 평균 표고 — DEM 격자(중심=물건 좌표)의 상대 높이 hs 평균을 필지 폴리곤 안에서 계산 */
  function siteGlShift(d, ctx) {
    try {
      if (!d || !d.ok || !(d.n >= 2) || !ctx || !ctx.spec) return 0;
      var lat = ctx.lat, lng = ctx.lng, kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110574, pts = null;
      if (ctx.spec.sitePoly && ctx.spec.polyOrigin) {
        var lat0 = +ctx.spec.polyOrigin[0], lng0 = +ctx.spec.polyOrigin[1];
        var dx = (lng0 - lng) * kx, dz = -(lat0 - lat) * ky;
        pts = ctx.spec.sitePoly.map(function (p) { return [p[0] + dx, p[1] + dz]; });
      } else if (ctx.spec.landM2 > 0) {
        var half = Math.sqrt(+ctx.spec.landM2) / 2;
        pts = [[-half, -half], [half, -half], [half, half], [-half, half]];
      } else return 0;
      var n = d.n, sum = 0, cnt = 0;
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
        if (JKCM_3DSPEC.pointInPoly(d.xs[c], d.zs[r], pts)) { sum += d.hs[r * n + c]; cnt++; }
      }
      if (!cnt) return 0;
      return round1(sum / cnt);
    } catch (e) { return 0; }
  }
  /* 격자 표고(marching squares) → 등고선 LineString — 간격은 고저차에 따라 1/2/5m. skipPoly(건축면적, 격자 좌표) 안은 그리지 않음 */
  function contoursGeo(d, lat, lng, skipPoly) {
    var feats = [];
    if (!d || !d.ok || !(d.n >= 2) || !(d.dh > 0.3)) return { type: 'FeatureCollection', features: feats };
    var n = d.n, xs = d.xs, zs = d.zs, hs = d.hs, i;
    var mn = Infinity, mx = -Infinity;
    for (i = 0; i < hs.length; i++) { if (hs[i] < mn) mn = hs[i]; if (hs[i] > mx) mx = hs[i]; }
    var step = (d.dh < 4) ? 1 : (d.dh < 12 ? 2 : 5);
    var kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 110574;
    function ll(x, z) { return [Math.round((lng + x / kx) * 1e6) / 1e6, Math.round((lat - z / ky) * 1e6) / 1e6]; }
    function skipped(p1, p2) {
      if (!skipPoly) return false;
      var mxp = (p1[0] + p2[0]) / 2, mzp = (p1[1] + p2[1]) / 2;
      try { return JKCM_3DSPEC.pointInPoly(mxp, mzp, skipPoly); } catch (e) { return false; }
    }
    var lv0 = Math.ceil(mn / step - 1e-9) * step;
    for (var lv = lv0; lv < mx; lv += step) {
      for (var r = 0; r < n - 1; r++) for (var c = 0; c < n - 1; c++) {
        var a = hs[r * n + c], b = hs[r * n + c + 1], dd = hs[(r + 1) * n + c + 1], e = hs[(r + 1) * n + c];
        if (lv < Math.min(a, b, dd, e) || lv > Math.max(a, b, dd, e)) continue;
        var x0 = xs[c], x1 = xs[c + 1], z0 = zs[r], z1 = zs[r + 1], pts = [];
        var edge = function (xa, za, va, xb, zb, vb) {
          if ((va < lv) !== (vb < lv)) { var t = (lv - va) / (vb - va); pts.push([xa + (xb - xa) * t, za + (zb - za) * t]); }
        };
        edge(x0, z0, a, x1, z0, b); edge(x1, z0, b, x1, z1, dd); edge(x1, z1, dd, x0, z1, e); edge(x0, z1, e, x0, z0, a);
        if (pts.length === 2) { if (!skipped(pts[0], pts[1])) feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [ll(pts[0][0], pts[0][1]), ll(pts[1][0], pts[1][1])] }, properties: { lv: lv } }); }
        else if (pts.length === 4) {
          if (!skipped(pts[0], pts[1])) feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [ll(pts[0][0], pts[0][1]), ll(pts[1][0], pts[1][1])] }, properties: { lv: lv } });
          if (!skipped(pts[2], pts[3])) feats.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: [ll(pts[2][0], pts[2][1]), ll(pts[3][0], pts[3][1])] }, properties: { lv: lv } });
        }
      }
    }
    return { type: 'FeatureCollection', features: feats };
  }
  function terrainText(d) {
    if (!d || !d.ok) return { elev: '표고 미확인 — 평지 가정', gl: '기준 GL 미확인', slope: '고저차·경사 미확인' };
    var src = (d.providerLabel || d.provider || '공개 DEM') + (d.resolutionM ? ' ' + fmt1(d.resolutionM) + 'm' : '') + ' · 대지 ' + Math.round(d.span) + 'm 범위 · 추정(실측 측량 아님)';
    var elev = '해발 ' + fmt1(d.minElev) + '~' + fmt1(d.maxElev) + 'm · ' + src;
    var shift = siteGlShift(d, TR.ctx);
    var glElev = round1(d.meanElev + shift);
    var glOff = Math.max(0, round1(glElev - d.minElev));
    var gl = '대지 평균 표고 해발 ' + fmt1(glElev) + 'm (GL) · 지면 최저부 기준 +' + fmt1(glOff) + 'm → 기초 옹벽·스커트로 노출';
    var mn = terrMinHs(d) - shift, mx = terrMaxHs(d) - shift;
    var slope = d.dh >= 0.15
      ? ('고저차 ' + fmt1(d.dh) + 'm · 평균 경사 ' + fmt1(d.slopePct) + '% · 성토 최대 ' + fmt1(Math.max(0, -mn)) + 'm · 절토 최대 ' + fmt1(Math.max(0, mx)) + 'm')
      : ('평지 — 고저차 ' + fmt1(d.dh) + 'm');
    return { elev: elev, gl: gl, slope: slope };
  }
  function paintTerrainRows(d) {
    if (!S.panel) return;
    var tx = terrainText(d);
    var e1 = S.panel.querySelector('[data-p3elev] b'); if (e1) e1.textContent = tx.elev;
    var e2 = S.panel.querySelector('[data-p3gl] b'); if (e2) e2.textContent = tx.gl;
    var e3 = S.panel.querySelector('[data-p3slope] b'); if (e3) e3.textContent = tx.slope;
  }
  /* 대지 표고 — DEM(도심은 Copernicus GLO-90 지형 DEM)으로 대지 범위 표고를 패널·3D 지도에 붙입니다. */
  function loadElev(item) {
    if (!S.panel) return;
    var sp = item && item.spec; if (!sp) return;
    var myId = item.p.id;
    if (TR.data && TR.itemId === myId) { paintTerrainRows(TR.data); if (TR.apply) TR.apply(TR.data); return; }
    paintTerrainRows(null);
    if (!window.JKCM_3DSPEC || !JKCM_3DSPEC.fetchTerrainGrid || !isFinite(item.lat) || !isFinite(item.lng)) return;
    var span = sp.terrainSpan || JKCM_3DSPEC.demSpan(sp.landM2 || 0, sp.footprintM2 || 0);
    var pref = (sp.sec && sp.sec !== '물류') ? 'open-meteo' : '';
    /* 필지 폴리곤이 있으면 폴리곤 중심(polyOrigin)을 DEM 격자 중심으로 — 시뮬레이션과 같은 격자·같은 GL */
    var gLat = (sp.polyOrigin && isFinite(+sp.polyOrigin[0]) && Math.abs(+sp.polyOrigin[0]) > 0.01) ? +sp.polyOrigin[0] : item.lat;
    var gLng = (sp.polyOrigin && isFinite(+sp.polyOrigin[1]) && Math.abs(+sp.polyOrigin[1]) > 0.01) ? +sp.polyOrigin[1] : item.lng;
    TR.itemId = myId; TR.data = null; TR.ctx = { spec: sp, lat: gLat, lng: gLng };
    JKCM_3DSPEC.fetchTerrainGrid(gLat, gLng, span, 7, function (d) {
      if (TR.itemId !== myId) return;
      TR.data = (d && d.ok) ? d : { ok: false };
      paintTerrainRows(TR.data);
      if (TR.apply) TR.apply(TR.data);
    }, pref);
  }

  /* 3D 정보 패널 — 대지·허용 건폐율/용적률 → 적용 풋프린트·연면적·층수 · 토지 형상 · 지형(GL·경사) · 🧊 3D 매스 · 근거/가정 */
  function panelHTML(p, spec) {
    var rows = [];
    function add(k, v) { if (v != null && String(v).trim() !== '') rows.push([k, String(v).trim()]); }
    var asm = (spec.assumed || []).join(' ');
    var parcel = spec.parcel || parcelOf(p.id);
    var land = +spec.landM2 || 0;
    var F = +spec.footprintM2 || 0;
    var GFA = +spec.gfaM2 || 0;
    var estGrade = spec.farGrade === '용도지역 기준 추정';
    add('주소', spec.address || p.where || p.region || '');
    if (p.owner) add('운용사', p.owner);
    if (spec.zoneName) add('용도지역', spec.zoneName + (spec.farGrade && spec.farGrade !== '미확인' ? ' · ' + spec.farGrade : ' · 미확인'));
    if (land > 0) add('대지면적', fmtInt(land / PY) + '평 (' + fmtInt(land) + '㎡)' + (spec.landSrc ? ' · ' + spec.landSrc : ''));
    else add('대지면적', '미확인');
    add('허용 건폐율', spec.bcr ? (fmt1(spec.bcr) + '% · ' + (estGrade ? '용도지역 기준 추정' : '조례·고시 기준')) : '미확인');
    add('허용 용적률', spec.far ? (fmt1(spec.far) + '% · ' + (spec.farGrade || '미확인') + (spec.farGosi ? ' (' + spec.farGosi + ')' : '')) : '미확인');
    var flN = spec.floorsAbove || 1;
    if (F > 0 && land > 0) {
      add('적용 건축면적(풋프린트)', fmtInt(F / PY) + '평 (' + fmtInt(F) + '㎡) · 대지의 ' + fmt1(F / land * 100) + '%' + (spec.bcr ? ' ≤ 허용 건폐율 ' + fmt1(spec.bcr) + '%' : ' (허용 건폐율 미확인)'));
      add('적용 지상연면적', fmtInt(GFA / PY) + '평 (' + fmtInt(GFA) + '㎡) · 지상 ' + flN + '층' + (spec.far ? ' · 용적률 ' + fmt1(GFA / land * 100) + '% ≤ 허용 ' + fmt1(spec.far) + '%' : ' (허용 용적률 미확인 — 현황 연면적 기준)'));
      add('층수 · 높이', '지상 ' + flN + '층' + (spec.floorsBelow ? ' / 지하 ' + spec.floorsBelow + '층' : '') + ' · 높이 약 ' + fmt1(flN * (spec.fh || 10) + 0.5) + 'm (층고 ' + fmt1(spec.fh || 10) + 'm' + (asm.indexOf('층고') >= 0 ? ' 가정' : '') + ')' + (spec.floorCapNote ? ' · ' + spec.floorCapNote : ''));
    } else {
      add('적용 매스', '미확인 — 대지·면적이 없어 추정 매스를 그리지 않습니다');
    }
    add('토지 형상', (spec.shapeNote || '필지 미확인·추정 형상') + (spec.polyOffset ? ' · 이격 ' + fmt1(spec.polyOffset) + 'm' : '') + (parcel ? ' · ' + parcel.jibun + ' (' + fmtInt(parcel.areaM2) + '㎡)' : ''));
    if (spec.dbGfaM2) add('현황(DB)', fmtInt(spec.dbGfaPy) + '평 (' + fmtInt(spec.dbGfaM2) + '㎡)' + (spec.dbFloorsAbove ? ' · 지상 ' + spec.dbFloorsAbove + '층' : '') + (spec.far && land > 0 && spec.dbGfaM2 > land * spec.far / 100 * 1.03 ? ' — 허용 용적률 초과(기존 건물)' : ''));
    if (spec.sec === '물류') {
      add('도크', spec.docks ? spec.docks + '개' : '미확인');
      add('상온 / 저온', spec.temp ? spec.temp : '미확인');
    }
    add('규모', spec.scale || '');
    add('상태', spec.status || '');

    var badge = '';
    if (F > 0 && (spec.shapeMode === 'parcel' || spec.shapeMode === 'parcel-scaled')) badge = '<span class="p3badge mes" title="VWorld 연속지적도 필지 경계 안쪽으로 오프셋한 건축면적 · 허용 건폐율·용적률 기준 추정 매스">필지 경계</span>';
    else if (F > 0) badge = '<span class="p3badge est" title="필지 폴리곤 미확인 — 추정 정방형 풋프린트(허용 건폐율·용적률 기준)">필지 미확인·추정 형상</span>';
    else badge = '<span class="p3badge unk" title="면적이 없어 매스를 만들지 않습니다">면적 미확인</span>';

    var massLine = '';
    if (F > 0) {
      var hM = flN * (spec.fh || 10) + 0.5;
      massLine = (spec.shapeMode === 'parcel' || spec.shapeMode === 'parcel-scaled' ? '필지 경계 안쪽에 앉힌 ' : '추정 정방형 ') + '건축면적 약 ' + fmtInt(F / PY) + '평 (' + fmtInt(F) + '㎡) · 높이 약 ' + fmt1(hM) + 'm' +
        (spec.floorsBelow ? ' (지하 ' + spec.floorsBelow + '층 약 ' + fmt1(spec.floorsBelow * 3.6) + 'm 별도 — 반투명 보라)' : '');
      if (spec.applyMode === 'allowed') massLine += ' · 허용 용적률 ' + fmt1(spec.far) + '% 기준(적용 ' + fmt1(GFA / land * 100) + '%)';
      else massLine += ' · 허용 용적률 미확인 — 현황(DB) 연면적·층수 기준';
    } else {
      massLine = '면적 미확인 — 추정 매스를 그리지 않습니다(임의 수치를 만들지 않음).';
    }

    var h = '<div class="p3p-head"><div class="p3p-tt"><b>' + esc(spec.name || p.name || '') + '</b>' +
      '<span class="p3p-sub">' + badge + ' <em>' + esc(p.sub || spec.status || p.sec || '') + '</em></span></div>' +
      '<button type="button" class="p3p-x" data-p3px aria-label="패널 닫기">×</button></div>';
    h += '<div class="p3p-body">';
    h += '<div class="p3p-rows">';
    rows.forEach(function (r) { h += '<div class="p3p-row"><span>' + esc(r[0]) + '</span><b>' + esc(r[1]) + '</b></div>'; });
    h += '<div class="p3p-row" data-p3elev><span>대지 표고(DEM)</span><b>표고 조회 중…</b></div>';
    h += '<div class="p3p-row" data-p3gl><span>기준 GL</span><b>—</b></div>';
    h += '<div class="p3p-row" data-p3slope><span>고저차 / 경사</span><b>—</b></div>';
    h += '</div>';
    h += '<div class="p3p-mass"><div class="k">🧊 3D 매스 <span class="tag">' + (F > 0 ? ((spec.shapeMode === 'parcel' || spec.shapeMode === 'parcel-scaled') ? '필지' : '추정') : '불가') + '</span></div><div class="v">' + esc(massLine) + '</div>';
    if (spec.basis && spec.basis.length) h += '<div class="p3p-basis">근거: ' + esc(spec.basis.join(' · ')) + '</div>';
    if (spec.assumed && spec.assumed.length) h += '<div class="p3p-basis warn">가정: ' + esc(spec.assumed.join(' · ')) + '</div>';
    if (spec.farSrc) h += '<div class="p3p-basis">허용값 출처: ' + esc(spec.farSrc) + '</div>';
    if (parcel && (spec.shapeMode === 'parcel' || spec.shapeMode === 'parcel-scaled')) h += '<div class="p3p-basis">필지: VWorld 연속지적도 ' + esc(parcel.pnu) + ' → 흰 점선이 대지 경계, 입체가 안쪽 오프셋 건축면적입니다.</div>';
    h += '</div>';
    h += '<button type="button" class="p3p-sim" data-p3sim>📐 실내외 3D 시뮬레이션</button>';
    h += '<div class="p3p-foot">실제 도면(CAD) 형상이 아닌 허용 건폐율·용적률 기준 추정 매스입니다. 도면은 시뮬레이션 화면에서 DXF·이미지로 올릴 수 있습니다.</div>';
    h += '</div>';
    return h;
  }
  function closeSim() {
    if (S.sim) {
      try { S.sim.inst.destroy(); } catch (e) { /* noop */ }
      if (S.sim.ov && S.sim.ov.parentNode) S.sim.ov.parentNode.removeChild(S.sim.ov);
      S.sim = null;
    }
  }
  function openSim(p, spec) {
    if (S.sim) closeSim();
    if (!window.JKCM3DSim) { setNote('3D 시뮬레이션 모듈을 불러오지 못했습니다 — 새로 고침해 주세요.'); return; }
    var ov = document.createElement('div');
    ov.className = 'p3sim';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-label', '실내외 3D 시뮬레이션');
    ov.innerHTML = '<div class="p3sim-bar"><b>📐 ' + esc(spec.name || p.name || '') + '</b>' +
      '<span class="p3sim-sub">실내외 3D 시뮬레이션 · 물건 스펙 기반 추정 모델</span><span class="sp"></span>' +
      '<button type="button" class="p3sim-x" data-p3simx>닫기 ✕</button></div>' +
      '<div class="p3sim-host" id="p3simHost"></div>';
    document.body.appendChild(ov);
    var specForSim = spec;
    if (!(spec.footprintM2 > 0)) specForSim = { origin: 'asset', key: spec.key, name: spec.name, address: spec.address, lat: spec.lat, lng: spec.lng, sec: spec.sec, gate: '면적 미확인 — 이 물건은 3D 매스를 만들 수 없습니다' };
    var inst = null;
    try { inst = window.JKCM3DSim.mount('#p3simHost', { spec: specForSim }); }
    catch (e) { setNote('3D 시뮬레이션을 열지 못했습니다: ' + (e && e.message ? e.message : e)); if (ov.parentNode) ov.parentNode.removeChild(ov); return; }
    S.sim = { ov: ov, inst: inst };
    ov.querySelector('[data-p3simx]').addEventListener('click', closeSim);
  }
  function setNote(html) {
    try { if (S.root) S.root.querySelector('#p3note').innerHTML = html; } catch (e) { /* noop */ }
  }
  function onKey(ev) {
    if (!ev || ev.key !== 'Escape') return;
    if (S.sim) closeSim();
    else close();
  }

  function close() {
    hide3dCtx();
    closeSim();
    document.removeEventListener('keydown', onKey);
    if (S.root && S.root.parentNode) S.root.parentNode.removeChild(S.root);
    if (S.map) { try { S.map.remove(); } catch (e) { /* noop */ } }
    try { if (window.JKMap && window.JKMap.closeRoadview) window.JKMap.closeRoadview(); } catch (eR) { /* noop */ }
    S.root = null; S.map = null; S.open = false; S.card = null; S.byId = {}; S.pts = []; S.core = null; S.picked = ''; S.panel = null; S.single = null; TR.itemId = ''; TR.data = null; TR.apply = null; TR.ctx = null;
    document.body.style.overflow = '';
  }

  /* 처음 보여 줄 구역 — 물건이 전국에 흩어져 있어 전체 핏을 잡으면 대한민국 전체(줌 ~6)가 되어
     핀도 라벨도 보이지 않습니다. 가장 밀집한 0.1° 격자 주변의 물건들로 먼저 핏하고,
     [전체 보기] 버튼으로 전체를 다시 핏합니다. */
  function coreOf(pts) {
    if (pts.length <= 14) return { fit: pts, label: '' };
    var CELL = 0.1, cells = {}, best = null;
    pts.forEach(function (x) {
      var k = Math.floor(x.lat / CELL) + ',' + Math.floor(x.lng / CELL);
      (cells[k] = cells[k] || []).push(x);
      if (!best || cells[k].length > best.length) best = cells[k];
    });
    if (!best || best.length < 6) return { fit: pts, label: '' };
    var clat = best.reduce(function (s, x) { return s + x.lat; }, 0) / best.length;
    var clng = best.reduce(function (s, x) { return s + x.lng; }, 0) / best.length;
    var core = pts.filter(function (x) { return Math.abs(x.lat - clat) <= 0.10 && Math.abs(x.lng - clng) <= 0.13; });
    if (core.length < best.length) core = best;
    if (core.length >= pts.length) return { fit: pts, label: '' };
    return { fit: core, label: '밀집 구역 ' + core.length + '건 먼저 표시(전체 ' + pts.length + '건)' };
  }

  function cardHTML(p) {
    var sec = p.sec || '오피스';
    var where = p.where || p.region || '';
    var rows = [];
    if (where) rows.push('<div class="p3c-row"><span>위치</span><b>' + esc(where) + '</b></div>');
    if (p.owner) rows.push('<div class="p3c-row"><span>운용사</span><b>' + esc(p.owner) + '</b></div>');
    var amt = p.priceTxt || (p.value ? ((p.basis && p.basis !== '미공개' ? p.basis + ' ' : '') + fmtN(p.value) + '억') : '');
    var spec = [];
    if (p.area) spec.push(fmtN(p.area) + '평');
    if (amt) spec.push(amt);
    if (spec.length) rows.push('<div class="p3c-row"><span>면적·금액</span><b>' + esc(spec.join(' · ')) + '</b></div>');
    if (p.mat) rows.push('<div class="p3c-row"><span>만기</span><b>' + esc(p.mat) + '</b></div>');
    return '<button type="button" class="p3c-x" data-p3x aria-label="닫기">✕</button>' +
      '<div class="p3c-top"><span class="p3c-sec" style="background:' + secColor(sec) + '">' + esc(sec) + '</span>' +
      (p.status ? '<span class="p3c-st">' + esc(p.status) + '</span>' : '') + '</div>' +
      '<b class="p3c-nm">' + esc(p.name || p.id) + '</b>' +
      rows.join('') +
      '<button type="button" class="p3c-go" data-p3go>상세 열기 →</button>';
  }

  function hideCard() {
    S.picked = '';
    if (S.card) { S.card.classList.remove('on'); S.card.classList.remove('gmv-open'); S.card.innerHTML = ''; }
  }

  function showCard(id) {
    var card = S.card, p = S.byId[id];
    if (!card || !p) return;
    S.picked = id;
    card.innerHTML = cardHTML(p);
    card.classList.remove('gmv-open');
    card.classList.add('on');
    var x = card.querySelector('[data-p3x]');
    if (x) x.addEventListener('click', function (e) { e.stopPropagation(); hideCard(); });
    var go = card.querySelector('[data-p3go]');
    if (go) go.addEventListener('click', function () { var pid = id; close(); if (S.onPick) S.onPick(pid); });
  }

  function open(items, onPick, opts) {
    if (S.open) close();
    opts = opts || {};
    var focusId = opts.selectedId ? String(opts.selectedId) : '';
    var focusKey = opts.focus ? String(opts.focus) : '';
    S.items = items || []; S.onPick = onPick || null;
    var root = document.createElement('div');
    root.className = 'p3wrap';
    root.style.cssText = 'position:fixed;inset:0;z-index:9990;background:#0b1420;color:#fff;display:flex;flex-direction:column';
    var pts = [], seen = {}, byId = {};
    S.items.forEach(function (p) {
      var c = coordsOf(p.id) || (p.lat && p.lng ? { lat: p.lat, lng: p.lng } : null);
      if (!c || !isFinite(Number(c.lat)) || !isFinite(Number(c.lng))) return;
      if (seen[p.id]) return; seen[p.id] = 1;
      byId[p.id] = p;
      pts.push({ p: p, lat: Number(c.lat), lng: Number(c.lng), color: secColor(p.sec), spec: specOf(p) });
    });
    /* 단건 보기 — 상세의 「🧊 3D로 보기」(opts.focus)는 그 물건 하나만 남기고 카메라를 그 좌표로 옮깁니다. */
    var focused = null;
    if (focusKey) {
      focused = pts.filter(function (x) { return String(x.p.id) === focusKey; })[0] || null;
      if (!focused && pts.length === 1) focused = pts[0];
      if (focused) pts = [focused];
    }
    var single = !!(focusKey && focused);
    S.pts = pts; S.byId = byId;
    var core = coreOf(pts);
    S.core = core;
    var coreNote = core.label ? '<span style="color:#cfe1f5">' + esc(core.label) + '</span> · ' : '';
    var bar = '<div style="display:flex;align-items:center;gap:10px;padding:8px 12px;background:#0e1c2c;border-bottom:1px solid #22344a;font-size:13px;flex-wrap:wrap">' +
      (single
        ? '<b>' + esc(focused.p.name || focused.p.id) + '</b><span class="p3bar-info" style="color:#9fb0c4">이 물건 3D 보기 · 드래그=이동, 오른쪽 드래그=회전, 휠=확대</span>'
        : '<b>🧊 3D 지도</b><span class="p3bar-info" style="color:#9fb0c4">물건 ' + pts.length + '건 · ' + coreNote + '핀을 클릭하면 3D 정보 패널, 우클릭하면 그 지점 주소·지번·로드뷰 · 드래그=이동, 오른쪽 드래그=회전·기울기, 휠=확대</span>') +
      '<span style="flex:1"></span>' +
      (single ? '' : '<button type="button" data-p3gov aria-pressed="false" style="border:1px solid #2b4159;background:#14263a;color:#fff;border-radius:8px;padding:5px 10px;cursor:pointer">🏛️ 종전부동산 / 공공기관</button>') +
      (!single && core.label ? '<button type="button" data-p3all style="border:1px solid #2b4159;background:#14263a;color:#fff;border-radius:8px;padding:5px 10px;cursor:pointer">전체 보기</button>' : '') +
      '<button type="button" data-p3close style="border:1px solid #2b4159;background:#14263a;color:#fff;border-radius:8px;padding:5px 10px;cursor:pointer">' + (single ? '닫기' : '2D 지도로 돌아가기') + '</button></div>';
    root.innerHTML = bar +
      '<div id="p3stage" style="position:relative;flex:1;min-height:0;display:flex">' +
        '<div id="p3map" style="position:relative;flex:1 1 auto;min-width:0;min-height:0"></div>' +
        '<div id="p3card" class="p3card" role="dialog" aria-label="물건 요약"></div>' +
        '<aside id="p3panel" class="p3panel hide" aria-label="물건 3D 정보"></aside>' +
      '</div>' +
      '<div id="p3note" style="padding:6px 12px;background:#0e1c2c;border-top:1px solid #22344a;font-size:11.5px;color:#9fb0c4"></div>';
    document.body.appendChild(root);
    document.body.style.overflow = 'hidden';
    S.root = root; S.open = true; S.card = root.querySelector('#p3card'); S.panel = root.querySelector('#p3panel');
    root.querySelector('[data-p3close]').addEventListener('click', close);
    document.addEventListener('keydown', onKey);

    /* ── 3D 정보 패널 (2027-01-01, NBL 최신 3D 와 같은 양식) ── */
    function hidePanel() { if (S.panel) { S.panel.classList.add('hide'); S.panel.innerHTML = ''; } }
    function showPanel(item) {
      var el = S.panel; if (!el) return;
      var p = item && item.p ? item.p : null;
      var spec = item ? item.spec : null;
      if (!p || !spec) { hidePanel(); return; }
      el.innerHTML = panelHTML(p, spec);
      el.classList.remove('hide');
      var bx = el.querySelector('[data-p3px]'); if (bx) bx.addEventListener('click', function (e) { if (e) e.stopPropagation(); hidePanel(); });
      var bs = el.querySelector('[data-p3sim]'); if (bs) bs.addEventListener('click', function (e) { if (e) e.stopPropagation(); openSim(p, spec); });
      loadElev(item);
      try { if (S.map) setTimeout(function () { try { S.map.resize(); } catch (e2) { } }, 30); } catch (e) { }
    }

    /* ── 🏛️ 종전부동산 / 공공기관 레이어 상태 (2026-12-23) ── */
    var govOn = single ? false : govSavedOn();
    var govSel = '', govSub = -1, govApi = null;
    var govBtn = root.querySelector('[data-p3gov]');
    function paintGovBtn() {
      if (!govBtn) return;
      govBtn.classList.toggle('p3gov-on', !!govOn);
      govBtn.setAttribute('aria-pressed', String(!!govOn));
      govBtn.style.background = govOn ? '#b45309' : '#14263a';
      govBtn.style.borderColor = govOn ? '#b45309' : '#2b4159';
      govBtn.title = govOn ? '종전부동산·공공기관 레이어 끄기' : '종전부동산·공공기관 레이어 켜기 — 지방이전 종전부동산 ' + ((window.JKCM_GOVMOVE || []).length) + '건·하위 보유 부동산과 공제회·공공기관 최근 인수·개발 48건을 표시';
    }
    paintGovBtn();
    if (govBtn) govBtn.addEventListener('click', function () {
      govOn = !govOn; govSaveOn(govOn); paintGovBtn();
      if (govApi) govApi();
    });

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
      /* 단건 보기 — 실제 필지 폴리곤 안쪽 오프셋 건축면적(허용 건폐율·용적률 기준)을 매스로 올리고 그 크기에 맞춰 확대 */
      var singleSpec = single && focused && focused.spec ? focused.spec : null;
      var singleParcel = single ? parcelOf(focused.p.id) : null;
      var singlePlan = (singleSpec && singleParcel) ? massPlan(singleSpec, singleParcel, focused.lat, focused.lng) : null;
      var singleRings = singlePlan ? singlePlan.footRings : (singleSpec ? [rectFootRing(singleSpec, focused.lat, focused.lng)] : null);
      if (singleRings && singleRings[0] == null) singleRings = null;
      var hSingle = singleSpec ? Math.max(3, (singleSpec.floorsAbove || 1) * (singleSpec.fh || 10) + 0.5) : 0;
      var massGeo = (singleSpec && singleRings) ? massGeoFrom(singleRings, hSingle, focused.color, singleSpec.name, 0) : null;
      var baseGeo = null, rampGeo = null, parcelGeo = null;
      if (singlePlan && singlePlan.baseRings && singlePlan.baseRings.length) {
        var bLab = '지하 ' + singleSpec.floorsBelow + '층 · 약 ' + fmt1(singleSpec.floorsBelow * 3.6) + 'm';
        baseGeo = { type: 'FeatureCollection', features: singlePlan.baseRings.map(function (r) { return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [r] }, properties: { lab: bLab } }; }) };
      }
      if (singlePlan && singlePlan.ramp) rampGeo = { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [singlePlan.ramp] }, properties: {} }] };
      if (singlePlan && singlePlan.siteRings) parcelGeo = { type: 'FeatureCollection', features: singlePlan.siteRings.map(function (r) { return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [r] }, properties: {} }; }) };
      if (single && singleSpec && massGeo) {
        var fitSide = singlePlan ? Math.sqrt(singlePlan.siteArea) * 1.9 : Math.sqrt(singleSpec.footprintM2) * 2.2;
        zoom = fitZoom(focused.lat, Math.max(Math.sqrt(singleSpec.footprintM2) * 2.2, fitSide));
      }
      /* 지형(DEM) 반영 — 매스는 기준 GL(대지 평균 표고) 위에 서고, 그 아래 기초 옹벽/스커트를 지면 최저부까지 내립니다 */
      var applySingleTerrain = function (d) {
        if (!S.single || !S.map) return;
        var st = S.single;
        var shift = siteGlShift(d, TR.ctx);
        var glOff = (d && d.ok && d.dh >= 0.15) ? Math.max(0, round1(d.meanElev + shift - d.minElev)) : 0;
        st.glOff = glOff;
        st.glElev = (d && d.ok) ? round1(d.meanElev + shift) : null;
        try {
          var mf = [], sf = [];
          for (var i = 0; i < st.rings.length; i++) {
            mf.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [st.rings[i]] }, properties: { h: glOff + st.h, base: glOff, color: st.color, name: st.name } });
            if (glOff >= 0.2) sf.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [st.rings[i]] }, properties: { h: glOff + 0.02 } });
          }
          if (map.getSource('jk-mass')) map.getSource('jk-mass').setData({ type: 'FeatureCollection', features: mf });
          if (map.getSource('jk-skirt')) map.getSource('jk-skirt').setData({ type: 'FeatureCollection', features: sf });
          if (map.getSource('jk-contour')) {
            var skipPoly = null;
            try {
              if (TR.ctx && TR.ctx.spec && TR.ctx.spec.footPoly && TR.ctx.spec.polyOrigin) {
                var lat0s = +TR.ctx.spec.polyOrigin[0], lng0s = +TR.ctx.spec.polyOrigin[1];
                var kxs = 111320 * Math.cos(TR.ctx.lat * Math.PI / 180), kys = 110574;
                var dxs = (lng0s - TR.ctx.lng) * kxs, dzs = -(lat0s - TR.ctx.lat) * kys;
                skipPoly = TR.ctx.spec.footPoly.map(function (p) { return [p[0] + dxs, p[1] + dzs]; });
              }
            } catch (eSP) { skipPoly = null; }
            map.getSource('jk-contour').setData(contoursGeo(d, (TR.ctx && TR.ctx.lat) || st.lat, (TR.ctx && TR.ctx.lng) || st.lng, skipPoly));
          }
          if (map.getSource('jk-gllab')) {
            var glFeats = [];
            var glLL = [(TR.ctx && TR.ctx.lng) || st.lng, (TR.ctx && TR.ctx.lat) || st.lat];
            if (d && d.ok) glFeats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: glLL }, properties: { lab: '기준 GL 해발 ' + fmt1(st.glElev) + 'm' + (d.dh >= 0.15 ? ' · 고저차 ' + fmt1(d.dh) + 'm · 경사 ' + fmt1(d.slopePct) + '%' : ' · 평지') } });
            map.getSource('jk-gllab').setData({ type: 'FeatureCollection', features: glFeats });
          }
        } catch (eT) { /* noop */ }
      };
      S.single = (single && singleSpec && singleRings) ? { rings: singleRings, h: hSingle, color: focused.color, name: singleSpec.name || '', lat: focused.lat, lng: focused.lng, plan: singlePlan } : null;
      TR.apply = single ? applySingleTerrain : null;
      var geo = { type: 'FeatureCollection', features: pts.map(function (x) {
        var p = x.p;
        return { type: 'Feature', geometry: { type: 'Point', coordinates: [x.lng, x.lat] }, properties: {
          id: p.id, name: p.name || p.id, sec: p.sec || '오피스', owner: p.owner || '',
          where: p.where || p.region || '', area: Number(p.area) || 0, value: Number(p.value) || 0,
          hasSpec: (x.spec && x.spec.footprintM2 > 0) ? 1 : 0,
          sk: -(Number(p.area) || 0) } };
      }) };
      var map = new maplibregl.Map({
        container: root.querySelector('#p3map'), style: STYLE_URL, center: center, zoom: zoom, pitch: single ? 60 : 55, bearing: -18, attributionControl: true
      });
      S.map = map;
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');
      var pad = window.innerWidth < 600 ? 30 : 70;
      function fitTo(list, maxZoom) {
        if (!list || !list.length) return;
        if (list.length === 1) { try { map.jumpTo({ center: [list[0].lng, list[0].lat], zoom: Math.min(maxZoom || 15, 15), pitch: 55, bearing: -18 }); } catch (e0) { /* noop */ } return; }
        var b = new maplibregl.LngLatBounds();
        list.forEach(function (x) { b.extend([x.lng, x.lat]); });
        try { map.fitBounds(b, { padding: pad, maxZoom: maxZoom || 14.6, pitch: 55, bearing: -18 }); } catch (e) { /* noop */ }
      }
      var allBtn = root.querySelector('[data-p3all]');
      if (allBtn) allBtn.addEventListener('click', function () { hideCard(); fitTo(pts, 14.6); });
      map.on('load', function () {
        map.addSource('jk-assets', { type: 'geojson', data: geo });
        /* 단건 — 연속지적도 대지 경계(흰 선) · 지하층(반투명 보라) · 지하 램프(주황 띠) */
        if (parcelGeo) {
          try {
            map.addSource('jk-parcel', { type: 'geojson', data: parcelGeo });
            map.addLayer({ id: 'jk-parcel-line', type: 'line', source: 'jk-parcel', paint: { 'line-color': '#ffffff', 'line-width': 1.4, 'line-opacity': 0.9, 'line-dasharray': [2, 1.4] } });
          } catch (ePcl) { /* noop */ }
        }
        if (baseGeo) {
          try {
            map.addSource('jk-base', { type: 'geojson', data: baseGeo });
            map.addLayer({ id: 'jk-base-fill', type: 'fill', source: 'jk-base', paint: { 'fill-color': '#7c3aed', 'fill-opacity': 0.55 } });
            map.addLayer({ id: 'jk-base-line', type: 'line', source: 'jk-base', paint: { 'line-color': '#c4b5fd', 'line-width': 1.5, 'line-opacity': 0.95 } });
            map.addLayer({ id: 'jk-base-lab', type: 'symbol', source: 'jk-base', layout: { 'text-field': ['get', 'lab'], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-allow-overlap': true, 'text-ignore-placement': true }, paint: { 'text-color': '#ede9fe', 'text-halo-color': '#2e1065', 'text-halo-width': 1.6 } });
          } catch (eBs) { /* noop */ }
        }
        if (rampGeo) {
          try {
            map.addSource('jk-ramp', { type: 'geojson', data: rampGeo });
            map.addLayer({ id: 'jk-ramp-fill', type: 'fill', source: 'jk-ramp', paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.9 } });
            map.addLayer({ id: 'jk-ramp-line', type: 'line', source: 'jk-ramp', paint: { 'line-color': '#78350f', 'line-width': 1.2 } });
          } catch (eRp) { /* noop */ }
        }
        if (massGeo) {
          try {
            map.addSource('jk-mass', { type: 'geojson', data: massGeo });
            /* 기초 옹벽/스커트 — 지면 최저부(0)에서 기준 GL 까지 콘크리트 기초로 채웁니다 */
            map.addSource('jk-skirt', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
            map.addLayer({ id: 'jk-skirt-ext', type: 'fill-extrusion', source: 'jk-skirt', paint: {
              'fill-extrusion-height': ['coalesce', ['get', 'h'], 0.5],
              'fill-extrusion-base': 0,
              'fill-extrusion-color': '#9aa0a6',
              'fill-extrusion-opacity': 0.97,
              'fill-extrusion-vertical-gradient': true
            } });
            map.addLayer({ id: 'jk-mass-outline', type: 'line', source: 'jk-mass', paint: { 'line-color': '#ffffff', 'line-width': 1.6, 'line-opacity': 0.85 } });
            map.addLayer({ id: 'jk-mass-ext', type: 'fill-extrusion', source: 'jk-mass', paint: {
              'fill-extrusion-height': ['coalesce', ['get', 'h'], 10],
              'fill-extrusion-base': ['coalesce', ['get', 'base'], 0],
              'fill-extrusion-color': ['coalesce', ['get', 'color'], '#2f6fed'],
              'fill-extrusion-opacity': 0.82,
              'fill-extrusion-vertical-gradient': true
            } });
            /* DEM 등고선 · 기준 GL 라벨 (지형 조회가 돌아오면 채워집니다) */
            map.addSource('jk-contour', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
            map.addLayer({ id: 'jk-contour-line', type: 'line', source: 'jk-contour', paint: { 'line-color': '#8a5a2b', 'line-width': 1.1, 'line-opacity': 0.85 } });
            map.addSource('jk-gllab', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
            map.addLayer({ id: 'jk-gllab-sym', type: 'symbol', source: 'jk-gllab', layout: { 'text-field': ['get', 'lab'], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 1.4], 'text-allow-overlap': true, 'text-ignore-placement': true }, paint: { 'text-color': '#1f2a37', 'text-halo-color': '#ffffff', 'text-halo-width': 1.8 } });
          } catch (eEx) { /* fill-extrusion 미지원 엔진이면 핀만 표시 */ }
        }
        map.addLayer({ id: 'jk-assets-hit', type: 'circle', source: 'jk-assets', paint: {
          /* 손가락으로 누르기 쉽게 보이지 않는 넓은 클릭 영역 */
          'circle-radius': 18, 'circle-color': '#000000', 'circle-opacity': 0.01, 'circle-stroke-width': 0
        } });
        map.addLayer({ id: 'jk-assets-circle', type: 'circle', source: 'jk-assets', paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 6, 14, 9],
          'circle-color': ['match', ['get', 'sec'], '오피스', COLORS['오피스'], '물류', COLORS['물류'], '호텔', COLORS['호텔'], '데이터센터', COLORS['데이터센터'], '골프', COLORS['골프'], '리테일', COLORS['리테일'], '주거', COLORS['주거'], '#0f4c81'],
          'circle-stroke-width': 2, 'circle-stroke-color': '#ffffff'
        } });
        map.addLayer({ id: 'jk-assets-label', type: 'symbol', source: 'jk-assets', layout: {
          /* OpenFreeMap 글리프에 있는 폰트만 씁니다 — 기본값(Open Sans)은 404 라서 라벨이 통째로 사라집니다 */
          'text-field': ['get', 'name'], 'text-font': ['Noto Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 10.5, 10, 14, 12.5],
          'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.9,
          'text-max-width': 8, 'text-padding': 2, 'text-allow-overlap': false,
          'symbol-sort-key': ['get', 'sk']
        }, paint: { 'text-color': '#0f1b2a', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 } });

        /* ── 🏛️ 종전부동산 / 공공기관 레이어 (2026-12-23) ──────────────────────────
           · 상단 [🏛️ 종전부동산 / 공공기관] 토글이 켜지면 좌표 있는 종전부동산과 최근 인수·개발 38건을 핀·라벨로 얹습니다(2026-12-23 보강②, 2026-12-24 보강③ 276건).
             라벨은 OpenFreeMap 글리프에 있는 'Noto Sans Bold' 만 씁니다.
           · 핀을 누르면 지도 위 플로팅 카드(#p3card)에 상세내역 + 하위 보유·개발 부동산 목록.
           · 하위 부동산을 누르면 그 좌표로 날아가 하위 카드를 띄웁니다. [← 기관 상세로]로 복귀. */
        var govFeats = [];
        (window.JKCM_GOVMOVE || []).forEach(function (r) {
          if (!(typeof r.lat === 'number' && typeof r.lng === 'number' && isFinite(r.lat) && isFinite(r.lng))) return;
          govFeats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
            properties: { id: r.id, org: r.org || '', nm: String(r.org || '').slice(0, 16), grade: r.grade || '', grp: r.grade || '' } });
        });
        /* 🏢 공제회·공공기관 최근(2023~2026) 인수·개발 48건 (2026-12-23) — 좌표 있는 건만 핀·라벨 */
        ((window.JKCM_GOVMOVE_RECENT && window.JKCM_GOVMOVE_RECENT.items) || []).forEach(function (r) {
          if (!(typeof r.lat === 'number' && typeof r.lng === 'number' && isFinite(r.lat) && isFinite(r.lng))) return;
          govFeats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
            properties: { id: r.id, org: r.institution || '', nm: String(r.institution || '').slice(0, 14), grade: '', grp: r.badge || 'unknown', kind: 'recent' } });
        });
        map.addSource('jk-gov', { type: 'geojson', data: { type: 'FeatureCollection', features: govFeats } });
        map.addSource('jk-gov-sub', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        var govLay = ['jk-gov-hit', 'jk-gov-circle', 'jk-gov-label'];
        var govSubLay = ['jk-gov-sub-hit', 'jk-gov-sub-circle', 'jk-gov-sub-label'];
        map.addLayer({ id: 'jk-gov-hit', type: 'circle', source: 'jk-gov', layout: { visibility: 'none' }, paint: {
          'circle-radius': 18, 'circle-color': '#000000', 'circle-opacity': 0.01, 'circle-stroke-width': 0 } });
        map.addLayer({ id: 'jk-gov-circle', type: 'circle', source: 'jk-gov', layout: { visibility: 'none' }, paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 8, 5, 12, 6.5, 15, 9],
          'circle-color': ['match', ['get', 'grp'],
            '확정', '#c2410c', '높음', '#d97706', '검토 중', '#7c3aed',
            'acq', '#16a34a', 'dev', '#2563eb', 'pre', '#0d9488', 'sell', '#d97706',
            'cancel', '#dc2626', 'sold', '#64748b', 'liq', '#7c3aed', 'move', '#0284c7', 'done', '#059669',
            '#64748b'],
          'circle-stroke-width': 2, 'circle-stroke-color': '#ffffff' } });
        map.addLayer({ id: 'jk-gov-label', type: 'symbol', source: 'jk-gov', layout: {
          visibility: 'none', 'text-field': ['get', 'nm'], 'text-font': ['Noto Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 10, 9.5, 14, 12.5],
          'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.9,
          'text-max-width': 8, 'text-padding': 2, 'text-allow-overlap': false
        }, paint: { 'text-color': '#7c2d12', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 } });
        map.addLayer({ id: 'jk-gov-sub-hit', type: 'circle', source: 'jk-gov-sub', layout: { visibility: 'none' }, paint: {
          'circle-radius': 18, 'circle-color': '#000000', 'circle-opacity': 0.01, 'circle-stroke-width': 0 } });
        map.addLayer({ id: 'jk-gov-sub-circle', type: 'circle', source: 'jk-gov-sub', layout: { visibility: 'none' }, paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 5, 15, 8], 'circle-color': '#0e7490',
          'circle-stroke-width': 2, 'circle-stroke-color': '#ffffff' } });
        map.addLayer({ id: 'jk-gov-sub-label', type: 'symbol', source: 'jk-gov-sub', layout: {
          visibility: 'none', 'text-field': ['get', 'nm'], 'text-font': ['Noto Sans Bold'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 11, 9.5, 15, 12],
          'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.9,
          'text-max-width': 9, 'text-padding': 2, 'text-optional': true
        }, paint: { 'text-color': '#0b4f62', 'text-halo-color': '#ffffff', 'text-halo-width': 1.6 } });

        var setVis = function (ids, on) { ids.forEach(function (id) { try { map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); } catch (e) { /* noop */ } }); };
        var clearGovSub = function () {
          try { map.getSource('jk-gov-sub').setData({ type: 'FeatureCollection', features: [] }); } catch (e) { /* noop */ }
          setVis(govSubLay, false);
        };
        var hideGov3d = function () {
          govSel = ''; govSub = -1;
          S.picked = '';
          if (S.card) { S.card.classList.remove('on'); S.card.classList.remove('gmv-open'); S.card.innerHTML = ''; }
          hidePanel();
          clearGovSub();
        };
        var govApply = function () {
          setVis(govLay, !!govOn);
          if (!govOn) hideGov3d();
        };
        govApi = govApply;
        govApply();

        var setGovSubPins = function (r) {
          var fs = [];
          ((r && r.sub_assets) || []).forEach(function (s, idx) {
            if (!(typeof s.lat === 'number' && typeof s.lng === 'number' && isFinite(s.lat) && isFinite(s.lng))) return;
            fs.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
              properties: { idx: idx, nm: String(s.name || '').slice(0, 18) } });
          });
          try { map.getSource('jk-gov-sub').setData({ type: 'FeatureCollection', features: fs }); } catch (e) { /* noop */ }
          setVis(govSubLay, govOn && fs.length > 0);
        };

        var showGovCard = function (id) {
          var G = window.JKCM_GOV; var r = G && G.byId ? G.byId(id) : null;
          if (!r || !S.card) return;
          govSel = id; govSub = -1; S.picked = '';
          S.card.innerHTML = G.cardHTML(r, [r]);
          S.card.classList.add('on'); S.card.classList.add('gmv-open');
          var x = S.card.querySelector('[data-gov-close]');
          if (x) x.addEventListener('click', function (ev) { if (ev) ev.stopPropagation(); hideGov3d(); });
          S.card.querySelectorAll('[data-gov-sub]').forEach(function (b) {
            b.addEventListener('click', function (ev) { if (ev) ev.stopPropagation(); showGovSub(id, parseInt(b.getAttribute('data-gov-sub'), 10)); });
          });
          var tb = S.card.querySelector('[data-gov-tab]');
          if (tb) tb.addEventListener('click', function (ev) {
            if (ev) ev.stopPropagation();
            var tid = tb.getAttribute('data-gov-tab');
            close();
            if (window.JKCM_GOV_TAB) window.JKCM_GOV_TAB(tid);
          });
          setGovSubPins(r);
          if (typeof r.lat === 'number' && isFinite(r.lat) && typeof r.lng === 'number' && isFinite(r.lng)) {
            try { map.easeTo({ center: [r.lng, r.lat], zoom: Math.max(map.getZoom(), 13.4), pitch: 55, bearing: -18, duration: 500 }); } catch (e) { /* noop */ }
          }
        };
        var showGovSub = function (id, idx) {
          var G = window.JKCM_GOV; var r = G && G.byId ? G.byId(id) : null; if (!r || !S.card) return;
          var s = (r.sub_assets || [])[idx]; if (!s) return;
          if (!(typeof s.lat === 'number' && isFinite(s.lat) && typeof s.lng === 'number' && isFinite(s.lng))) return;
          govSel = id; govSub = idx; S.picked = '';
          S.card.innerHTML = G.subCardHTML(r, s, idx);
          S.card.classList.add('on'); S.card.classList.add('gmv-open');
          var x = S.card.querySelector('[data-gov-close]');
          if (x) x.addEventListener('click', function (ev) { if (ev) ev.stopPropagation(); hideGov3d(); });
          var bk = S.card.querySelector('[data-gov-back]');
          if (bk) bk.addEventListener('click', function (ev) { if (ev) ev.stopPropagation(); showGovCard(id); });
          try { map.flyTo({ center: [s.lng, s.lat], zoom: 15, pitch: 55, bearing: -18, speed: 0.9, essential: true }); }
          catch (e) { try { map.jumpTo({ center: [s.lng, s.lat], zoom: 15 }); } catch (e0) { /* noop */ } }
        };

        /* 한 핸들러에서 가장 가까운 핀을 고릅니다 — 핀이 겹친 자리에서 엉뚱한 물건이 열리지 않도록. */
        var pickAt = function (pt) {
          var fs = map.queryRenderedFeatures(pt, { layers: ['jk-assets-hit', 'jk-assets-circle', 'jk-assets-label'] });
          if (!fs || !fs.length) return '';
          var best = '', bd = Infinity;
          fs.forEach(function (f) {
            var id = f.properties && f.properties.id; if (!id) return;
            var g = f.geometry && f.geometry.type === 'Point' ? map.project(f.geometry.coordinates) : pt;
            var d = (g.x - pt.x) * (g.x - pt.x) + (g.y - pt.y) * (g.y - pt.y);
            if (d < bd) { bd = d; best = id; }
          });
          return best;
        };
        var pickGov = function (pt, layers) {
          var fs = map.queryRenderedFeatures(pt, { layers: layers });
          if (!fs || !fs.length) return null;
          var best = null, bd = Infinity;
          fs.forEach(function (f) {
            var props = f.properties || {};
            var key = layers === govLay ? props.id : props.idx;
            if (key == null) return;
            var g = f.geometry && f.geometry.type === 'Point' ? map.project(f.geometry.coordinates) : pt;
            var d = (g.x - pt.x) * (g.x - pt.x) + (g.y - pt.y) * (g.y - pt.y);
            if (d < bd) { bd = d; best = key; }
          });
          return best;
        };
        map.on('click', function (e) {
          hide3dCtx();
          if (govOn) {
            var gid = pickGov(e.point, govLay);
            if (gid) { showGovCard(String(gid)); return; }
            var sid = pickGov(e.point, ['jk-gov-sub-hit', 'jk-gov-sub-circle', 'jk-gov-sub-label']);
            if (sid != null && govSel) { showGovSub(govSel, Number(sid)); return; }
          }
          var id = pickAt(e.point);
          if (id) {
            hideGov3d(); showCard(id);
            var hit = null; pts.forEach(function (x) { if (String(x.p.id) === String(id)) hit = x; });
            if (hit) showPanel(hit);
          } else hideGov3d();
        });
        /* 우클릭 = 그 지점 주소·지번 + 카카오맵·로드뷰 (2026-12-31) */
        map.on('contextmenu', function (e) {
          if (!e || !e.lngLat) return;
          var stg = root.querySelector('#p3stage');
          var id = '';
          try { id = pickAt(e.point); } catch (eP) { id = ''; }
          var nm = (id && byId[id]) ? (byId[id].name || '') : '';
          show3dCtx(stg, e.point, e.lngLat.lat, e.lngLat.lng, nm, nm ? '등록 물건 — 마커를 좌클릭하면 물건 상세가 열립니다' : '');
        });
        map.on('dragstart', hide3dCtx);
        map.on('zoomstart', hide3dCtx);
        ['jk-assets-hit', 'jk-assets-circle', 'jk-assets-label'].forEach(function (id) {
          map.on('mouseenter', id, function () { map.getCanvas().style.cursor = 'pointer'; });
          map.on('mouseleave', id, function () { map.getCanvas().style.cursor = ''; });
        });
        govLay.concat(govSubLay).forEach(function (id) {
          map.on('mouseenter', id, function () { map.getCanvas().style.cursor = 'pointer'; });
          map.on('mouseleave', id, function () { map.getCanvas().style.cursor = ''; });
        });
        /* 첫 화면: 단건이면 그 물건으로 고정(기울기 60° · 풋프린트에 맞춘 확대 + 3D 정보 패널),
           아니면 밀집 구역(있으면)부터 보여 주고, 물건이 적으면 전체를 핏합니다. */
        if (single) {
          try { map.jumpTo({ center: [focused.lng, focused.lat], zoom: zoom, pitch: 60, bearing: -18 }); } catch (eFoc) { /* noop */ }
          showPanel(focused);
          if (TR.data && TR.itemId === focused.p.id && TR.apply) TR.apply(TR.data);
        } else {
          fitTo(core.fit && core.fit.length ? core.fit : pts, 13.6);
          /* 2026-12-25 — 2D 지도에서 선택한 물건(selectedId)이 있으면 3D에서도 그 물건으로 포커스(핀 자리로 이동 + 요약 카드) + 3D 정보 패널. */
          var fpt = focusId ? pts.filter(function (x) { return x.p.id === focusId; })[0] : null;
          if (fpt) {
            try { map.jumpTo({ center: [fpt.lng, fpt.lat], zoom: 14.6, pitch: 55, bearing: -18 }); } catch (eFoc2) { /* noop */ }
            showCard(focusId);
            showPanel(fpt);
          }
        }
        var noteTxt;
        if (single && massGeo) noteTxt = (singlePlan ? '흰 실선 입체 = 연속지적도 필지 경계 안쪽 오프셋(허용 건폐율) 건축면적 · 허용 용적률 기준 매스 · 흰 점선 = 대지 경계 · 갈색 선 = DEM 등고선 · 회색 = 기준 GL 아래 기초 옹벽/스커트' + (baseGeo ? ' · 보라 반투명 = 지하층 · 주황 띠 = 지하 램프(가정)' : '') : '흰 테두리 입체 = 필지 미확인·추정 정방형 매스(허용 건폐율·용적률 기준 · 실제 도면 형상 아님)') + ' · 오른쪽 패널의 「📐 실내외 3D 시뮬레이션」을 엽니다. · 배경: OpenFreeMap 벡터 타일·건물 입체';
        else if (single) noteTxt = '이 물건 한 건만 표시 — 면적이 없어 추정 매스는 그리지 않았습니다. 오른쪽 패널에서 상세를 봅니다. · 배경: OpenFreeMap 벡터 타일·건물 입체';
        else noteTxt = '핀을 누르면 3D 정보 패널이 열립니다 · 배경: OpenFreeMap 벡터 타일·건물 입체 · 브이월드 3D 키는 이 화면에서 쓰지 않습니다.';
        root.querySelector('#p3note').textContent = noteTxt;
      });
      map.on('error', function (e) { try { root.querySelector('#p3note').textContent = '3D 타일 오류 — ' + (e && e.error && e.error.message ? e.error.message : '네트워크 확인'); } catch (x) { /* noop */ } });
    });
  }
  window.JKCM_3D = { open: open, close: close, isOpen: function () { return S.open; }, getMap: function () { return S.map; } };

  /* ═══════════════════════════════════════════════════════════════════════
     Project GD (강남 18블록) 3D 지도 (2026-12-23)
     -----------------------------------------------------------------------
     · 화면 안 지도(.kmap 자리)에 MapLibre GL 로 바로 그립니다(전체 화면 아님).
     · 필지 경계(gn18.js rings, [lat,lng])를 그대로 GeoJSON Polygon 으로 옮겨
       fill-extrusion 으로 돌출합니다. 돌출 높이는 용도지역 법정 상한 용적률 기준
       개략 매스(용적률 ÷ 건폐율 × 층고 4.0m)이고, 실제 건물 높이나 확정 계획이 아닙니다.
     · 블록 번호 핀(클릭 가능)·번호 라벨·이름 라벨(초기 화면부터 표시). 필지/핀을 누르면
       3D 지도 위 플로팅 요약 카드 + opts.onSelect(블록 no) → 기존 블록 상세 패널(gn18Select).
     · 배경: pilot3d/style.json (OpenFreeMap 벡터 타일 + 건물 입체).
       브이월드 3D 키는 이 화면에서 쓰지 않습니다.
     · 실패(엔진 로드·WebGL)하면 opts.onFail() → 호출한 쪽이 2D 로 되돌립니다.
     ═══════════════════════════════════════════════════════════════════════ */
  var B = { host: null, map: null, items: [], sel: '', onSelect: null, onClear: null, onDetail: null, ro: null, note: null, timer: 0, card: null };
  var B_PITCH = 55, B_BEARING = -18;
  var B_COLOR = '#0e7490', B_SEL = '#f59e0b';

  /* 매스 높이 = 용도지역 법정 상한 용적률 기준 개략 매스 (대지면적 기반 단순 높이 대신, 2026-12-23 지시) */
  function bMass(b) { return zoneMass(b && b.zone); }
  function bHeight(b) {
    var m = bMass(b);
    return m ? m.h : 20;
  }
  function bColorExpr() { return ['case', ['==', ['get', 'no'], B.sel || '__none__'], B_SEL, B_COLOR]; }
  /* 지도가 멀리서 보이면(줌 14 부근) 대치동 블록들이 붙어 보이므로 번호 핀·라벨을 줌에 따라 작게
     (줌 식은 최상위 보간식으로만 나둡니다 — case 안의 zoom 중첩은 스타일 검증에 걸립니다) */
  function bDotRadiusExpr() { return ['interpolate', ['linear'], ['zoom'], 12, 8, 15.5, 14]; }
  function bLabelSizeExpr() { return ['interpolate', ['linear'], ['zoom'], 12, 8.5, 15.5, 11]; }
  function bNameSizeExpr() { return ['interpolate', ['linear'], ['zoom'], 12, 9.5, 15.5, 12]; }

  function buildBlockGeo(items) {
    var polys = [], pts = [];
    (items || []).forEach(function (b) {
      var h = bHeight(b);
      var m = bMass(b);
      var props = { no: String(b.no), name: b.name || '', height: h, py: Number(b.py) || 0,
        zone: b.zone || '', far: m ? m.far : 0, bcr: m ? m.bcr : 0, floors: m ? m.floors : 0,
        mass: m ? m.h : 0, sk: -(Number(b.py) || 0) };
      (b.rings || []).forEach(function (ring) {
        if (!ring || ring.length < 3) return;
        var coords = ring.map(function (pt) { return [Number(pt[1]), Number(pt[0])]; });
        var f0 = coords[0], l0 = coords[coords.length - 1];
        if (!f0 || f0[0] !== l0[0] || f0[1] !== l0[1]) coords.push([f0[0], f0[1]]);
        polys.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [coords] }, properties: props });
      });
      if (isFinite(Number(b.lat)) && isFinite(Number(b.lng))) {
        pts.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [Number(b.lng), Number(b.lat)] }, properties: props });
      }
    });
    return {
      polys: { type: 'FeatureCollection', features: polys },
      pts: { type: 'FeatureCollection', features: pts }
    };
  }

  /* 3D 지도 위 플로팅 요약 카드 — 번호·블록명·대지면적·용도지역·법정 상한 매스·현황 */
  function bCardHTML(b) {
    if (!b) return '';
    var m = bMass(b);
    var h = '<button type="button" class="gm3d-x" data-gm3d-x aria-label="닫기">✕</button>' +
      '<div class="gm3d-top"><span class="gm3d-no">' + esc(b.no) + '</span><b class="gm3d-nm">' + esc(b.name || '') + '</b></div>' +
      '<div class="gm3d-sub">' + esc(b.cluster || '') + (b.parcels ? ' · ' + esc(b.parcels) + '필지' : '') + '</div>' +
      '<div class="gm3d-row"><span>지번</span><b>' + esc(b.address || '-') + '</b></div>' +
      '<div class="gm3d-row"><span>대지면적</span><b>' + esc(b.area || '-') + (b.areaM2 ? ' (' + esc(b.areaM2) + ')' : '') + '</b></div>' +
      '<div class="gm3d-row"><span>용도지역</span><b>' + esc(b.zone || '-') + '</b></div>';
    if (m) h += '<div class="gm3d-row"><span>법정 상한</span><b>기준 용적률 ' + m.far + '% · 건폐율 ' + m.bcr + '% → 약 ' + m.floors + '층 · ' + m.h + 'm</b></div>';
    h += '<div class="gm3d-row"><span>현황</span><b>' + esc(b.status || '-') + '</b></div>' +
      '<div class="gm3d-foot">개략 매스 = 법정 상한 용적률 ÷ 건폐율 × 층고 4.0m · 지구단위계획·일조권·사선제한·공개공지 완화 미반영</div>' +
      '<div class="gm3d-act"><button type="button" class="gm3d-btn" data-gm3d-detail>전체 상세 보기 →</button>' +
      '<button type="button" class="gm3d-btn line" data-gm3d-close>닫기</button></div>';
    return h;
  }
  function bCardUpdate() {
    var card = B.card; if (!card) return;
    var hit = null;
    if (B.sel) (B.items || []).forEach(function (b) { if (String(b.no) === String(B.sel)) hit = b; });
    if (!hit) { card.classList.remove('on'); card.innerHTML = ''; return; }
    card.innerHTML = bCardHTML(hit);
    card.classList.add('on');
    var closeCard = function (ev) {
      ev.stopPropagation();
      if (B.onClear) B.onClear(); else { B.sel = ''; blocksSel(); }
    };
    [card.querySelector('[data-gm3d-x]'), card.querySelector('[data-gm3d-close]')].forEach(function (el) {
      if (el) el.addEventListener('click', closeCard);
    });
    var more = card.querySelector('[data-gm3d-detail]');
    if (more) more.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (B.onDetail) B.onDetail(String(hit.no));
      else { var side = document.querySelector('#gnside'); if (side && side.scrollIntoView) { try { side.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { /* noop */ } } }
    });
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
    bCardUpdate();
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
    hide3dCtx();
    if (B.ro) { try { B.ro.disconnect(); } catch (e) { /* noop */ } B.ro = null; }
    if (B.map) { try { B.map.remove(); } catch (e0) { /* noop */ } B.map = null; }
    B.host = null; B.note = null; B.items = []; B.sel = ''; B.onSelect = null; B.onClear = null; B.onDetail = null; B.card = null;
  }

  function renderBlocks(host, opts) {
    destroyBlocks();
    opts = opts || {};
    B.host = host; B.items = opts.items || []; B.onSelect = opts.onSelect || null; B.onClear = opts.onClear || null; B.onDetail = opts.onDetail || null; B.sel = String(opts.selectedId || '');
    host.innerHTML = '';
    var note = document.createElement('div');
    note.className = 'kmap-load kmap3d-load';
    note.textContent = '3D 지도를 불러오는 중입니다…';
    host.appendChild(note);
    B.note = note;
    var card = document.createElement('div');
    card.className = 'gm3d-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', '선택한 블록 요약');
    host.appendChild(card);
    B.card = card;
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
          /* 블록 이름 라벨 — 예전에는 minzoom 14.5 라서 초기 화면(줌 ~13)에서 이름이 통째로 숨었습니다.
             이제 처음부터 보이고, 붙는 자리는 text-variable-anchor 가 상·하·좌·우로 비켜 배치합니다.
             대지면적이 큰 블록(sk 음수)을 먼저 배치합니다. */
          map.addLayer({ id: 'gn-blocks-name', type: 'symbol', source: 'gn-block-pt', layout: {
            'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': bNameSizeExpr(),
            'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 1.0,
            'text-max-width': 9, 'text-padding': 2, 'text-optional': true, 'symbol-sort-key': ['get', 'sk']
          }, paint: { 'text-color': '#0f2740', 'text-halo-color': 'rgba(255,255,255,.95)', 'text-halo-width': 1.6 } });

          /* 클릭/터치 판정 — 예전처럼 레이어별 핸들러를 겹쳐 두면 3D 돌출면과 번호 핀이 같이 맞아
             엉뚱한 블록이 열렸습니다. 한 핸들러에서 ① 눌린 자리에 번호·이름 라벨이 있으면 그 라벨의
             기준점(핀)까지 가장 가까운 블록을, ② 없으면 3D 돌출면·바닥을 맞힌 블록을 고릅니다. */
          var pickNo = function (ev) {
            var m = B.map; if (!m || !ev || !ev.point) return '';
            var pt = ev.point;
            var lab = m.queryRenderedFeatures(pt, { layers: ['gn-blocks-dot', 'gn-blocks-label', 'gn-blocks-name'] });
            if (lab && lab.length) {
              var best = '', bd = Infinity;
              lab.forEach(function (f) {
                var no = f && f.properties && f.properties.no; if (!no) return;
                var g = f.geometry && f.geometry.type === 'Point' ? m.project(f.geometry.coordinates) : pt;
                var d = (g.x - pt.x) * (g.x - pt.x) + (g.y - pt.y) * (g.y - pt.y);
                if (d < bd) { bd = d; best = String(no); }
              });
              if (best) return best;
            }
            var poly = m.queryRenderedFeatures(pt, { layers: ['gn-blocks-3d', 'gn-blocks-flat'] });
            if (poly && poly.length) {
              for (var i = 0; i < poly.length; i++) {
                var no2 = poly[i] && poly[i].properties && poly[i].properties.no;
                if (no2) return String(no2);
              }
            }
            return '';
          };
          var onClick = function (ev) {
            hide3dCtx();
            var no = pickNo(ev);
            if (no && B.onSelect) B.onSelect(no);
          };
          map.on('click', onClick);
          /* 우클릭 = 그 지점 주소·지번 + 카카오맵·로드뷰 (2026-12-31) — Project GD 3D */
          map.on('contextmenu', function (ev) {
            if (!ev || !ev.lngLat) return;
            var no = '';
            try { no = pickNo(ev); } catch (eP) { no = ''; }
            var nm = '', note = '';
            if (no) {
              (B.items || []).forEach(function (b) { if (String(b.no) === String(no)) nm = b.no + ' ' + (b.name || ''); });
              if (nm) note = 'Project GD 블록 — 좌클릭하면 블록 상세가 열립니다';
            }
            show3dCtx(host, ev.point, ev.lngLat.lat, ev.lngLat.lng, nm, note);
          });
          map.on('dragstart', hide3dCtx);
          map.on('zoomstart', hide3dCtx);
          ['gn-blocks-3d', 'gn-blocks-dot', 'gn-blocks-name'].forEach(function (id) {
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
