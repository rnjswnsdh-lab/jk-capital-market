/* =========================================================================
   JK 캐피탈마켓 — 3D 스펙 정규화 (2027-01-01, 3D 지도·시뮬레이션 통일)
   -------------------------------------------------------------------------
   물건(props 행: 오피스·물류·호텔·데이터센터·리테일·주거·골프)의 규모·면적
   표기를 3D 지도(map3d.js)와 실내외 3D 시뮬레이션(cm-3d-sim.js)이 함께 쓰는
   하나의 스펙(spec)으로 정리합니다.

   · 값이 없는 항목은 null 로 둡니다. 임의의 숫자를 만들지 않습니다.
   · 연면적은 props.area(평) 또는 규모 문구의 '연면적' 값을 씁니다.
   · 층수는 규모 문구 표기('지하6~지상24층'·'B5~7F' 등)에서 읽습니다.
   · 층고·층수처럼 매스 높이에 반드시 필요한 값만 '가정'으로 명시하고
     assumed 에 적습니다(오피스 4.0m, 물류 10m(저온 12m) 등).
   · DEM(표고) 조회는 Open-Meteo Elevation(공개·CORS 허용)을 씁니다.
     실패하면 경사를 꾸미지 않고 평지(Δh=0)로 둡니다.

   2027-01-01 추가 — 토지 형상 · 지형 경사 · 허용 용적률 반영:
   · 필지: assets/parcels.js(JKCM_PARCELS · VWorld 연속지적도) 폴리곤을
     대지 경계로 쓰고, 허용 건폐율 한도까지 **안쪽 오프셋(이격)** 한 건축면적
     폴리곤(footPoly)을 만듭니다. far_data.js 의 pnu 가 있으면 그 필지만 씁니다.
   · 용도지역·허용 건폐율·허용 용적률: assets/dev/far_data.js(NAI_FAR · 토지이음·
     조례·지구단위 고시) → JKCM.logistics(물류 토지이음) → 용도지역 기준 추정 순.
     각 값에 등급(farGrade)을 남깁니다: '고시 확인' / '조례 …' / '용도지역 기준 추정' / '미확인'.
   · 허용 매스: 건축면적 = 대지 × 허용 건폐율, 층수 = ⌊허용 용적률 ÷ 허용 건폐율⌋
     (고시 높이·층수 상한이 있으면 그 이하), 지상 연면적 = 건축면적 × 층수
     ≤ 대지 × 허용 용적률. 대지·허용값이 없으면 현황(DB) 연면적·층수로 폴백합니다.
   ========================================================================= */
(function () {
  'use strict';
  var PY = 3.305785;
  var DEM_KEY = 'jkcm:dem:v1:';
  var M_PER_DEG_LAT = 110574, M_PER_DEG_LNG = 111320;

  function num(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = parseFloat(String(v).replace(/,/g, ''));
    return isFinite(n) ? n : null;
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round(v, d) { var p = Math.pow(10, d || 0); return Math.round(v * p) / p; }
  function fmtInt(v) { return (v === null || v === undefined || !isFinite(+v)) ? '—' : Math.round(+v).toLocaleString('ko-KR'); }
  function fmt1(v) { return (v === null || v === undefined || !isFinite(+v)) ? '—' : (Math.round(+v * 10) / 10).toLocaleString('ko-KR', { maximumFractionDigits: 1 }); }
  function fmt2(v) { return (v === null || v === undefined || !isFinite(+v)) ? '—' : (Math.round(+v * 100) / 100).toLocaleString('ko-KR', { maximumFractionDigits: 2 }); }

  /* '3만3,868평' · '12만 9,390㎡' 같은 만 단위 표기를 숫자로 편 자유 문자열 */
  function manExpand(s) {
    return String(s == null ? '' : s)
      .replace(/(\d+(?:\.\d+)?)\s*만\s*(\d[\d,]*(?:\.\d+)?)/g, function (_, a, b) {
        return String(Math.round((parseFloat(a) * 10000 + parseFloat(b.replace(/,/g, ''))) * 100) / 100);
      })
      .replace(/(\d+(?:\.\d+)?)\s*만/g, function (_, a) { return String(Math.round(parseFloat(a) * 10000 * 100) / 100); });
  }
  /* 문자열에서 ㎡(m2) 값 */
  function m2FromText(s) {
    var t = manExpand(s);
    var m = t.match(/([\d,]+(?:\.\d+)?)\s*(?:㎡|m2|m²|제곱미터)/i);
    return m ? parseFloat(m[1].replace(/,/g, '')) : null;
  }
  /* 문자열에서 평 값 */
  function pyFromText(s) {
    var t = manExpand(s);
    var m = t.match(/([\d,]+(?:\.\d+)?)\s*(?:평|py)(?![a-z])/i);
    return m ? parseFloat(m[1].replace(/,/g, '')) : null;
  }
  /* '…대지 …' 구간만 뽑기 — 연면적 문구와 섞이지 않게 */
  function segAfter(text, kw) {
    var t = String(text == null ? '' : text);
    var i = t.indexOf(kw);
    if (i < 0) return '';
    var rest = t.slice(i + kw.length);
    var cut = rest.indexOf('·');
    return cut >= 0 ? rest.slice(0, cut) : rest;
  }

  /* 층수 — '지상1~4층' '지하2층/지상4층' '지하1~지상4층' 'B2~4F' '최고 3층' '1층' 등 */
  function parseFloors(text) {
    var t = String(text == null ? '' : text);
    var above = null, below = null, m;
    var SEP = '\\s*[~∼\\-–]\\s*';
    /* 지하 N ~ 지상 M */
    var r1 = new RegExp('지하\\s*(\\d+)\\s*(?:층)?' + SEP + '(?:지상\\s*)?(\\d+)\\s*층');
    if ((m = t.match(r1))) { below = +m[1]; above = +m[2]; }
    /* 지상 N ~ M (또는 지상 N ~ 지상 M) */
    if (above === null) {
      var r2 = new RegExp('지상\\s*(\\d+)\\s*(?:층)?' + SEP + '(?:지상\\s*)?(\\d+)\\s*층');
      if ((m = t.match(r2))) above = Math.max(+m[1], +m[2]);
    }
    /* 지하 N ~ M */
    if (below === null) {
      var r3 = new RegExp('지하\\s*(\\d+)\\s*(?:층)?' + SEP + '(?:지하\\s*)?(\\d+)\\s*층');
      if ((m = t.match(r3))) below = Math.max(+m[1], +m[2]);
    }
    /* B2~4F · B1~6F */
    if ((m = t.match(/B\s*(\d+)\s*[~∼\-–]\s*(\d+)\s*F/i))) {
      if (below === null) below = +m[1];
      if (above === null) above = +m[2];
    }
    /* 단일 표기 — 여러 동이 나열되면 가장 높은 층 */
    if (above === null) {
      var mas = t.match(/지상\s*(\d+)\s*층/g) || [];
      for (var ai = 0; ai < mas.length; ai++) { var av = +mas[ai].match(/\d+/)[0]; if (above === null || av > above) above = av; }
    }
    if (below === null) {
      var mbs = t.match(/지하\s*(\d+)\s*층/g) || [];
      for (var bi = 0; bi < mbs.length; bi++) { var bv = +mbs[bi].match(/\d+/)[0]; if (below === null || bv > below) below = bv; }
    }
    if (above === null) {
      var mg = t.match(/(?:^|[\s·,/(])(\d{1,2})\s*층/);
      if (mg) above = +mg[1];
    }
    if (above !== null) above = clamp(above, 1, 40);
    if (below !== null) below = clamp(below, 0, 10);
    return { above: above, below: below };
  }

  /* 온도 — 상온/저온(냉동·냉장)/복합 */
  function tempOf(text) {
    var s = String(text == null ? '' : text);
    var cold = /저온|냉동|냉장/.test(s), warm = /상온/.test(s);
    if (/복합/.test(s)) return '복합';
    if (cold && warm) return '복합';
    if (cold) return '저온';
    if (warm) return '상온';
    return '';
  }
  /* 층고·천장고 — '층고 10m' '천장 9.6m' '유효고 10m' '높이 12m' */
  function heightOf(text) {
    var t = String(text == null ? '' : text);
    var m = t.match(/(?:층고|천장고?|유효고|높이)\s*(?:약\s*)?(\d+(?:\.\d+)?)\s*m/i);
    return m ? parseFloat(m[1]) : null;
  }
  function docksOf(text) {
    var t = String(text == null ? '' : text);
    var m = t.match(/(?:접안\s*)?도크\s*(\d+)\s*(?:개소|개|베이|면)?/);
    return m ? Math.round(+m[1]) : null;
  }
  function coldRatioOf(temp) {
    if (temp === '저온') return 1;
    if (temp === '복합') return 0.5;
    return 0;
  }

  /* ── 건물 용도별 기본값 — 스펙에 없는 값의 '가정' (매스 높이·형태에만 사용) ──
     · 층고: 오피스는 개략 매스와 같은 표준 층고 4.0m, 나머지도 용도별 통상치입니다.
     · 층수: 규모 문구에 층수가 없고 대지도 없을 때만 쓰는 기본 층수입니다(물류 창고=1층). */
  var SEC_FH = { '오피스': 4.0, '호텔': 3.6, '데이터센터': 6.0, '리테일': 4.5, '주거': 3.0, '골프': 4.0 };
  var SEC_FLOORS = { '오피스': 15, '물류': 1, '호텔': 10, '데이터센터': 4, '리테일': 4, '주거': 12, '골프': 1 };
  var SEC_LABEL = { '오피스': '오피스', '물류': '물류', '호텔': '호텔', '데이터센터': '데이터센터', '리테일': '리테일', '주거': '주거', '골프': '골프' };

  /* ── 용도지역 기준 추정값(조례·고시를 확인하지 못했을 때만 — 화면에 '추정'으로 표기) ──
     서울특별시 도시계획조례·국토계획법 시행령의 통상 상한입니다. 지자체 조례에 따라 다를 수 있습니다. */
  var ZONE_EST = [
    [/중심상업/, 60, 1000], [/일반상업/, 60, 800], [/근린상업/, 60, 600], [/유통상업/, 60, 1100],
    [/준주거/, 60, 400], [/제3종일반주거/, 50, 250], [/제2종일반주거/, 60, 200], [/제1종일반주거/, 60, 100],
    [/준공업/, 60, 400], [/일반공업/, 60, 350], [/전용공업/, 70, 300],
    [/계획관리/, 40, 100], [/생산관리/, 40, 100], [/보전관리/, 20, 80],
    [/자연녹지/, 20, 100], [/농림/, 20, 100], [/보전녹지/, 20, 50], [/생산녹지/, 20, 50]
  ];
  function zoneEst(zone) {
    var z = String(zone || '');
    for (var i = 0; i < ZONE_EST.length; i++) if (ZONE_EST[i][0].test(z)) return { bcr: ZONE_EST[i][1], far: ZONE_EST[i][2] };
    return null;
  }

  /* ── 2D 기하 — 로컬 좌표(x = 동쪽 m, z = 남쪽 m) ───────────────────────── */
  function lngLatToLocal(ring, lat0, lng0) {
    var kx = M_PER_DEG_LNG * Math.cos(lat0 * Math.PI / 180), ky = M_PER_DEG_LAT, o = [];
    for (var i = 0; i < ring.length; i++) o.push([(ring[i][0] - lng0) * kx, -(ring[i][1] - lat0) * ky]);
    return o;
  }
  function localToLngLat(pts, lat0, lng0) {
    var kx = M_PER_DEG_LNG * Math.cos(lat0 * Math.PI / 180), ky = M_PER_DEG_LAT, o = [];
    for (var i = 0; i < pts.length; i++) o.push([lng0 + pts[i][0] / kx, lat0 - pts[i][1] / ky]);
    return o;
  }
  function ringMean(ring) { var la = 0, ln = 0, n = ring.length || 1; for (var i = 0; i < ring.length; i++) { ln += ring[i][0]; la += ring[i][1]; } return [ln / n, la / n]; }
  function ringArea(pts) {
    var a = 0, n = pts.length;
    for (var i = 0; i < n; i++) { var j = (i + 1) % n; a += pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1]; }
    return a / 2;
  }
  function ringCentroid(pts) {
    var n = pts.length, a = 0, cx = 0, cz = 0;
    for (var i = 0; i < n; i++) {
      var j = (i + 1) % n, f = pts[i][0] * pts[j][1] - pts[j][0] * pts[i][1];
      a += f; cx += (pts[i][0] + pts[j][0]) * f; cz += (pts[i][1] + pts[j][1]) * f;
    }
    if (Math.abs(a) < 1e-9) { var m = ringMean(pts); return [m[0], m[1]]; }
    return [cx / (3 * a), cz / (3 * a)];
  }
  function pointInPoly(x, z, pts) {
    var inside = false, n = pts.length, j = n - 1;
    for (var i = 0; i < n; i++) {
      var xi = pts[i][0], zi = pts[i][1], xj = pts[j][0], zj = pts[j][1];
      if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / ((zj - zi) || 1e-12) + xi)) inside = !inside;
      j = i;
    }
    return inside;
  }
  function distToPoly(x, z, pts) {
    var best = 1e18, n = pts.length;
    for (var i = 0; i < n; i++) {
      var a = pts[i], b = pts[(i + 1) % n];
      var dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
      var tt = l2 > 0 ? clamp(((x - a[0]) * dx + (z - a[1]) * dz) / l2, 0, 1) : 0;
      var qx = a[0] + dx * tt, qz = a[1] + dz * tt;
      var d = Math.sqrt((x - qx) * (x - qx) + (z - qz) * (z - qz));
      if (d < best) best = d;
    }
    return best;
  }
  function scalePoly(pts, cx, cz, k) { var o = []; for (var i = 0; i < pts.length; i++) o.push([cx + (pts[i][0] - cx) * k, cz + (pts[i][1] - cz) * k]); return o; }
  function cleanRing(pts) {
    var o = pts.slice();
    if (o.length > 1 && Math.abs(o[0][0] - o[o.length - 1][0]) < 1e-9 && Math.abs(o[0][1] - o[o.length - 1][1]) < 1e-9) o.pop();
    if (ringArea(o) < 0) o.reverse();
    return o;
  }
  /* 폴리곤 안쪽 오프셋(이격) — 각 변을 안쪽으로 d 만큼 평행이동한 뒤 이웃 변끼리 교점을 새 꼭짓점으로.
     오목한 꼭짓점에서 자기교차·역전이 생기면 null(호출 쪽이 축소로 폴백). */
  function insetPoly(pts, d) {
    var n = pts.length; if (n < 3) return null;
    var sgn = ringArea(pts) > 0 ? 1 : -1;
    var lines = [], i;
    for (i = 0; i < n; i++) {
      var p0 = pts[i], p1 = pts[(i + 1) % n];
      var dx = p1[0] - p0[0], dz = p1[1] - p0[1];
      var len = Math.sqrt(dx * dx + dz * dz);
      if (len < 1e-7) return null;
      var nx = -dz / len * sgn, nz = dx / len * sgn;
      lines.push({ px: p0[0] + nx * d, pz: p0[1] + nz * d, dx: dx / len, dz: dz / len });
    }
    var out = [];
    for (i = 0; i < n; i++) {
      var L0 = lines[(i + n - 1) % n], L1 = lines[i];
      var det = L0.dx * L1.dz - L0.dz * L1.dx;
      if (Math.abs(det) < 1e-9) { out.push([L1.px, L1.pz]); continue; }
      var ex = L1.px - L0.px, ez = L1.pz - L0.pz;
      var t = (ex * L1.dz - ez * L1.dx) / det;
      out.push([L0.px + L0.dx * t, L0.pz + L0.dz * t]);
    }
    var a = ringArea(out) * sgn;
    if (!(a > 0)) return null;
    for (i = 0; i < out.length; i++) {
      if (!pointInPoly(out[i][0], out[i][1], pts) && distToPoly(out[i][0], out[i][1], pts) > 0.05) return null;
    }
    return out;
  }
  /* 목표 면적 이하가 되는 가장 큰 안쪽 오프셋 폴리곤. 실패하면 중심 축소(scale) 로 폴백. */
  function fitPolygonArea(pts, targetArea) {
    var P = cleanRing(pts);
    var A = Math.abs(ringArea(P));
    if (!(A > 0) || !(targetArea > 0)) return null;
    if (targetArea >= A * 0.999) return { ring: P, area: A, offset: 0, mode: 'full' };
    var lo = 0, hi = Math.sqrt(A) * 0.55, best = null, bestD = 0;
    for (var it = 0; it < 44; it++) {
      var mid = (lo + hi) / 2;
      var q = insetPoly(P, mid);
      if (!q) { hi = mid; continue; }
      var a = Math.abs(ringArea(q));
      if (a > targetArea) lo = mid;
      else { hi = mid; best = q; bestD = mid; }
    }
    if (best) {
      var ab = Math.abs(ringArea(best));
      if (ab > targetArea) { // 수치 오차로 넘치면 중심 축소로 맞춤
        var c = ringCentroid(best);
        best = scalePoly(best, c[0], c[1], Math.sqrt(targetArea / ab));
        ab = Math.abs(ringArea(best));
      }
      return { ring: best, area: ab, offset: round(bestD, 2), mode: 'inset' };
    }
    var c2 = ringCentroid(P), sc = scalePoly(P, c2[0], c2[1], Math.sqrt(targetArea / A));
    return { ring: sc, area: Math.abs(ringArea(sc)), offset: 0, mode: 'scale' };
  }

  /* ── 데이터 참조 — far_data.js(NAI_FAR) · parcels.js(JKCM_PARCELS) · logistics ── */
  function farOf(id) {
    try {
      var F = (typeof window !== 'undefined') && (window.NAI_FAR || window.JKCM_FAR);
      return (F && F.items && F.items[id]) || null;
    } catch (e) { return null; }
  }
  function logisticsOf(id) {
    try {
      var L = (typeof window !== 'undefined') && window.JKCM && window.JKCM.logistics; if (!L) return null;
      for (var i = 0; i < L.length; i++) if (L[i] && L[i].id === id) return L[i];
    } catch (e) { /* noop */ }
    return null;
  }
  /* 연속지적도 필지 — far_data 에 pnu 가 있으면 그 pnu 필지만 인정합니다(주소만 같고 다른 필지가 매칭된 행은 버림). */
  function parcelOf(id) {
    try {
      var P = (typeof window !== 'undefined') && window.JKCM_PARCELS; if (!P || !P.rows || !P.parcels) return null;
      var fa = farOf(id), pnu = fa && fa.pnu;
      if (pnu) { if (!P.parcels[pnu]) return null; }
      else { var r = P.rows[id]; pnu = r && r[0]; if (!pnu || !P.parcels[pnu]) return null; }
      var pr = P.parcels[pnu]; if (!pr || !pr[3] || !pr[3].length) return null;
      return { pnu: pnu, jibun: pr[0], addr: pr[1], areaM2: +pr[2] || 0, rings: pr[3], npar: pr[4] || 1 };
    } catch (e) { return null; }
  }
  /* 고시 문구의 높이·층수 상한 — '높이 107m 이하(24층 이하)' · '높이 30~90m' 등 */
  function heightCapOf(fa) {
    var r = { maxFl: null, maxM: null };
    if (!fa) return r;
    var txt = [fa.gosiNote || '', fa.officeBasis || '', fa.gosiNo || ''].join(' ');
    var rng = txt.match(/높이\s*([\d.]+)\s*[~∼]\s*([\d.]+)\s*m/);
    if (rng) r.maxM = parseFloat(rng[2]);
    else { var m = txt.match(/높이\s*([\d.]+)\s*m/); if (m) r.maxM = parseFloat(m[1]); }
    var f = txt.match(/(\d{1,3})\s*층\s*이하/);
    if (f) r.maxFl = parseInt(f[1], 10);
    return r;
  }

  /* ── JK 캐피탈마켓 물건(props) → 스펙 ─────────────────────────────────────
     opts: { lat, lng } (좌표는 props 에 붙어 있으면 그 값을 먼저 씁니다) */
  function fromAsset(raw, opts) {
    var x = raw || {};
    opts = opts || {};
    var sec = String(x.sec || '');
    var isLogi = sec === '물류';
    var isGolf = sec === '골프';
    var spec = {
      origin: 'asset', key: String(x.id || ''), type: 'props', sec: sec, id: x.id || '',
      name: x.name || x.id || '물건',
      address: x.where || x.region || '', status: x.status || '', scale: x.size || '',
      lat: num(x.lat != null && x.lat !== '' ? x.lat : opts.lat), lng: num(x.lng != null && x.lng !== '' ? x.lng : opts.lng),
      landM2: null, landPy: null, gfaM2: null, gfaPy: null, basementM2: null,
      footprintM2: null, floorsAbove: null, floorsBelow: 0, fh: null, clearH: null,
      bcr: null, far: null, zoneName: '',
      farGrade: '', farSrc: '', farGosi: '', farOrd: null, farBase: null,
      landSrc: '', landEst: false, dbGfaM2: null, dbGfaPy: null, dbFloorsAbove: null,
      maxFootM2: null, allowGfaM2: null, appliedBcrPct: null, appliedFarPct: null,
      applyMode: '', floorCapNote: '', shapeMode: 'rect-est', shapeNote: '필지 미확인·추정 형상',
      sitePoly: null, footPoly: null, polyOrigin: null, polyOffset: null, terrainSpan: null,
      temp: '', coldRatio: 0,
      docks: null, dockPitch: 3.8, apronD: 32,
      rampNeeded: false, rampLen: null, rampType: '', rampWidth: 9, rampLevels: 0,
      parkSlots: null,
      grades: {}, basis: [], assumed: [], gate: ''
    };
    /* 용도지역 — 물류 물건은 logistics[].zone(토지이음 필지 확인값)에 있습니다. */
    if (isLogi && typeof window !== 'undefined' && window.JKCM && window.JKCM.logistics) {
      var lgList = window.JKCM.logistics;
      for (var li = 0; li < lgList.length; li++) { if (lgList[li] && lgList[li].id === x.id) { spec.zoneName = String(lgList[li].zone || ''); break; } }
    }

    var sizeTxt = String(x.size || '');
    var noteTxt = [x.note || '', x.det || ''].join(' ');

    /* 연면적 — props.area(평)는 연면적(골프는 부지 평수라 제외). 없으면 규모 문구의 '연면적' 표기 */
    var gSrc = '';
    if (!isGolf && num(x.area) > 0) { spec.gfaM2 = num(x.area) * PY; gSrc = '면적(DB)'; }
    if (spec.gfaM2 === null) {
      var gSeg = segAfter(sizeTxt, '연면적');
      var used = '';
      if (gSeg) used = gSeg;
      else if (!isGolf && sizeTxt) used = sizeTxt;
      if (used) {
        var gm = m2FromText(used); if (gm === null) { var gp = pyFromText(used); if (gp !== null) gm = gp * PY; }
        if (gm !== null && gm > 0) { spec.gfaM2 = gm; gSrc = '규모(DB) 연면적 표기'; }
      }
    }
    if (spec.gfaM2 !== null) spec.gfaPy = spec.gfaM2 / PY;

    /* 대지면적 — 규모 문구의 '대지 · 토지 · 부지' 값. 골프는 props.area(평)가 부지 */
    var lKeys = ['대지', '토지', '부지'];
    for (var i = 0; i < lKeys.length && spec.landM2 === null; i++) {
      var t = String(segAfter(sizeTxt, lKeys[i]) || '');
      if (!t) continue;
      var lm = m2FromText(t); if (lm === null) { var lp = pyFromText(t); if (lp !== null) lm = lp * PY; }
      if (lm !== null && lm > 0) { spec.landM2 = lm; }
    }
    if (spec.landM2 === null && isGolf && num(x.area) > 0) { spec.landM2 = num(x.area) * PY; }
    if (spec.landM2 !== null) spec.landPy = spec.landM2 / PY;

    /* 층수 — 규모 문구 → (없으면) 메모 문구 */
    var fl = parseFloors(sizeTxt);
    if (fl.above === null && fl.below === null) fl = parseFloors(noteTxt);
    spec.floorsAbove = fl.above; spec.floorsBelow = fl.below || 0;

    /* 물류만 상온/저온·도크를 스펙에 담습니다 */
    if (isLogi) {
      var tp = tempOf([x.temp || '', x.use || '', x.name || '', x.size || ''].join(' '));
      if (!tp) tp = tempOf(noteTxt);
      spec.temp = tp; spec.coldRatio = coldRatioOf(tp);
      var dk = docksOf([sizeTxt, noteTxt].join(' '));
      if (dk !== null && dk > 0 && dk <= 300) spec.docks = dk;
      var hh = heightOf([sizeTxt, noteTxt].join(' '));
      if (hh !== null && hh >= 4 && hh <= 20) { spec.fh = hh; spec.clearH = round(Math.max(3, hh - 1.3), 1); }
    }

    /* ── 2027-01-01 — 용도지역 · 허용 건폐율/용적률 · 필지 ─────────────────────────
       far_data.js(토지이음·조례·지구단위 고시) → logistics(물류 토지이음) → 용도지역 기준 추정 순.
       각 값에 등급(farGrade)을 남겨 '고시 확인' / '용도지역 기준 추정' / '미확인'을 구분합니다. */
    var fa = farOf(x.id), lg = logisticsOf(x.id), pr = parcelOf(x.id);
    spec.farRaw = fa || null;
    spec.parcel = pr ? { pnu: pr.pnu, jibun: pr.jibun, addr: pr.addr, areaM2: pr.areaM2, npar: pr.npar } : null;
    var zoneName = (fa && fa.zone) || (lg && lg.zone) || spec.zoneName || '';
    spec.zoneName = zoneName;

    var bcrAllow = null, farAllow = null, farGrade = '미확인', farSrc = '', farGosi = '';
    if (fa) {
      if (num(fa.bcr) > 0) bcrAllow = num(fa.bcr);
      var fAv = num(fa.allowed); if (!(fAv > 0)) fAv = num(fa.officeFar); if (!(fAv > 0)) fAv = num(fa.ordFar);
      if (fAv > 0) farAllow = fAv;
      farGosi = String(fa.gosiNo || '');
      farGrade = String(fa.gosiStatus || '조례 기준');
      farSrc = [fa.officeBasis || '', fa.gosiNote || ''].filter(Boolean).join(' · ');
    } else if (lg) {
      var fm = String(lg.farApplied || '').match(/([\d,.]+)\s*%/);
      var ze = zoneEst(zoneName);
      if (fm) { farAllow = parseFloat(fm[1].replace(/,/g, '')); farGrade = '토지이음 적용값'; }
      else if (ze) { farAllow = ze.far; farGrade = '용도지역 기준 추정'; }
      if (ze && bcrAllow === null) { bcrAllow = ze.bcr; if (farGrade === '미확인') farGrade = '용도지역 기준 추정'; }
      farSrc = [lg.farLegal ? ('법정 ' + lg.farLegal) : '', lg.farApplied || '', lg.src || ''].filter(Boolean).join(' · ');
      farGosi = String(lg.src || '');
    } else if (zoneName) {
      var ze2 = zoneEst(zoneName);
      if (ze2) { bcrAllow = ze2.bcr; farAllow = ze2.far; farGrade = '용도지역 기준 추정'; farSrc = '용도지역 기준 추정 — 조례·고시 확인 필요'; }
    }
    spec.bcr = bcrAllow; spec.far = farAllow; spec.farGrade = farGrade; spec.farSrc = farSrc; spec.farGosi = farGosi;
    spec.farOrd = fa ? num(fa.ordFar) : null; spec.farBase = fa ? num(fa.allowedBase) : null;

    /* ── 대지면적 — 건축물대장 대지 · DB 규모 표기 · 토지이음 필지 · 연속지적도 필지 중 가장 큰 값.
       알려진 대지가 없으면 현황 연면적 ÷ 허용 용적률로 역산(추정)합니다. ── */
    var dbGfaM2 = spec.gfaM2, dbGfaPy = spec.gfaPy, dbFloors = spec.floorsAbove;
    var bldSite = (fa && fa.bld && num(fa.bld.siteM2) > 0) ? num(fa.bld.siteM2) : null;
    var textLand = spec.landM2, logiLand = null, parcelA = pr ? +pr.areaM2 : 0;
    if (lg) {
      var lgs = String(lg.site || '') + ' ' + String(lg.parcel || '');
      var lgm = m2FromText(lgs); if (lgm === null) { var lgpy = pyFromText(lgs); if (lgpy !== null) lgm = lgpy * PY; }
      if (lgm > 0) logiLand = lgm;
    }
    var land = null, landSrc = '';
    if (bldSite) { land = bldSite; landSrc = '건축물대장 대지면적'; }
    if (textLand && (!land || textLand > land)) { land = textLand; landSrc = 'DB 규모 표기 대지면적'; }
    if (logiLand && (!land || logiLand > land)) { land = logiLand; landSrc = '토지이음 필지면적'; }
    if (parcelA && (!land || parcelA > land)) { land = parcelA; landSrc = 'VWorld 연속지적도 필지면적'; }
    var landEst = false;
    if (!land && dbGfaM2 > 0 && farAllow > 0) {
      land = dbGfaM2 / (farAllow / 100); landSrc = '역산 추정 — 현황 연면적 ÷ 허용 용적률'; landEst = true;
    } else if (!bldSite && !textLand && !logiLand && parcelA > 0 && dbGfaM2 > 0 && farAllow > 0 && dbGfaM2 > parcelA * farAllow / 100 * 1.5) {
      land = dbGfaM2 / (farAllow / 100); landSrc = '역산 추정 — 현황 연면적 ÷ 허용 용적률(공개 필지 ' + fmtInt(parcelA) + '㎡는 대지 일부로 보임)'; landEst = true;
    }
    /* 허용 용적률 없이 현황 연면적이 대지의 15배(용적률 1,500%)를 넘으면 그 필지는 대지 일부로 봅니다. */
    if (land && dbGfaM2 > 0 && !farAllow && dbGfaM2 / land > 15) {
      landEst = true; landSrc = '미확인 — 공개 필지 ' + fmtInt(land) + '㎡는 현황 연면적 대비 대지 일부로 보임'; land = null;
    }
    if (land) { spec.landM2 = land; spec.landPy = land / PY; }
    spec.landSrc = landSrc; spec.landEst = landEst;
    spec.dbGfaM2 = dbGfaM2; spec.dbGfaPy = dbGfaPy; spec.dbFloorsAbove = dbFloors;

    /* 층고 — 표기값 → 없으면 용도별 가정 (허용 용적률 층수 산출에도 씀) */
    if (!spec.fh) {
      var fhDef = isLogi ? (spec.temp === '저온' ? 12 : 10) : (SEC_FH[sec] || 4.0);
      spec.fh = fhDef;
      spec.assumed.push('층고 미기재 — ' + (SEC_LABEL[sec] || '건물') + (isLogi ? (spec.temp === '저온' ? ' 저온 12m' : ' 상온 10m') : ' ' + fmt1(fhDef) + 'm') + ' 가정');
    }
    if (!spec.clearH) spec.clearH = round(spec.fh - 1.3, 1);
    if (isLogi && !spec.temp) { spec.temp = '상온'; spec.coldRatio = 0; spec.assumed.push('상·저온 구분 미기재 — 상온 가정'); }

    /* ── 허용 건폐율·용적률 → 건축면적(풋프린트) · 층수 · 지상 연면적 ─────────────────
       허용값이 있으면 '허용 최대 매스': 건축면적 = 대지 × 허용 건폐율, 층수 = ⌊허용 용적률 ÷ 허용 건폐율⌋
       (고시 높이·층수 상한이 있으면 그 이하), 지상 연면적 = 건축면적 × 층수 ≤ 대지 × 허용 용적률. */
    var fpM2 = 0, floorsOut = null, gfaOut = null, applyMode = 'db', capNote = '';
    var maxFoot = (land > 0 && bcrAllow > 0) ? land * bcrAllow / 100 : null;
    var allowGfa = (land > 0 && farAllow > 0) ? land * farAllow / 100 : null;
    if (maxFoot && allowGfa) {
      floorsOut = Math.max(1, Math.floor(allowGfa / maxFoot + 1e-9));
      var cap = heightCapOf(fa);
      if (cap.maxFl && cap.maxFl < floorsOut) { capNote = '고시 층수 상한 ' + cap.maxFl + '층'; floorsOut = Math.max(1, cap.maxFl); }
      if (cap.maxM) {
        var fm2 = Math.max(1, Math.floor(cap.maxM / spec.fh + 1e-9));
        if (fm2 < floorsOut) { capNote = '고시 높이 상한 ' + fmt1(cap.maxM) + 'm → ' + fm2 + '층'; floorsOut = fm2; }
      }
      fpM2 = maxFoot; gfaOut = fpM2 * floorsOut; applyMode = 'allowed';
    } else if (maxFoot) {
      /* 허용 용적률 미확인 — 현황(DB) 연면적·층수를 허용 건폐율 한도 안에서 */
      var dbFp = dbGfaM2 > 0 ? dbGfaM2 / Math.max(1, dbFloors || 1) : 0;
      if (dbFp > 0 && dbFp <= maxFoot) fpM2 = dbFp;
      else if (dbFp > maxFoot) { fpM2 = maxFoot; spec.assumed.push('건축면적이 허용 건폐율(' + fmt1(bcrAllow) + '%)을 넘어 대지×건폐율로 제한'); }
      else fpM2 = maxFoot;
      floorsOut = dbFloors || (dbGfaM2 > 0 ? clamp(Math.ceil(dbGfaM2 / Math.max(1, fpM2) - 1e-6), 1, 40) : 1);
      if (!dbFloors && dbGfaM2 > 0) spec.assumed.push('층수 미기재 — 연면적 ÷ 건축면적 ' + floorsOut + '층 역산');
      gfaOut = fpM2 * floorsOut; applyMode = 'db-bcr';
    } else if (dbGfaM2 > 0) {
      /* 대지·허용값 없음 — 기존 방식: 현황 연면적 ÷ 층수 */
      var fa2 = dbFloors;
      if (!fa2) {
        if (land > 0 && dbGfaM2 <= land * 0.5 * 40) { fa2 = clamp(Math.ceil(dbGfaM2 / Math.max(1, land * 0.5) - 1e-6), 1, 40); spec.assumed.push('층수 미기재 — 대지의 50% 건폐 가정으로 ' + fa2 + '층 역산'); }
        else { fa2 = SEC_FLOORS[sec] || 1; spec.assumed.push('층수 미기재 — ' + (SEC_LABEL[sec] || '건물') + ' 기본 ' + fa2 + '층 가정'); }
      }
      fpM2 = dbGfaM2 / fa2;
      if (land > 0 && fpM2 > land * 0.95) { fpM2 = land * 0.95; spec.assumed.push('건축면적이 대지의 95%를 넘어 대지 기준으로 제한'); }
      floorsOut = fa2; gfaOut = dbGfaM2; applyMode = 'db';
    }

    /* ── 토지 형상 — 연속지적도 필지 폴리곤을 대지 경계로 쓰고, 허용 건폐율 한도까지 안쪽 오프셋(이격) ── */
    if (pr && parcelA > 0 && land > 0) {
      var ratio = land / parcelA;
      if (ratio <= 2.0) {          /* 2배 넘게 차이 나면 공개 필지가 대지 일부 → 추정 직사각형 */
        var f0 = ringMean(pr.rings[0]);                    /* [lng, lat] */
        var loc = lngLatToLocal(pr.rings[0], f0[1], f0[0]);
        var cc = ringCentroid(loc);
        for (var qi = 0; qi < loc.length; qi++) { loc[qi][0] -= cc[0]; loc[qi][1] -= cc[1]; }
        var o0 = localToLngLat([[cc[0], cc[1]]], f0[1], f0[0])[0];
        var sitePoly = cleanRing(loc), scaled = false;
        if (ratio > 1.25) {          /* 다필지 대지 추정 — 필지 모양을 대지면적에 맞게 확대 */
          sitePoly = scalePoly(sitePoly, 0, 0, Math.sqrt(land / parcelA)); scaled = true;
          spec.shapeMode = 'parcel-scaled';
        } else spec.shapeMode = 'parcel';
        if (fpM2 > 0) {
          var fit = fitPolygonArea(sitePoly, fpM2);
          if (fit && fit.area > 0) {
            var footPoly = fit.ring, footArea = fit.area;
            if (footArea > fpM2) {   /* 수치 안전 — 허용 건폐 한도를 넘지 않게 */
              var cfd = ringCentroid(footPoly);
              footPoly = scalePoly(footPoly, cfd[0], cfd[1], Math.sqrt(fpM2 / footArea));
              footArea = Math.abs(ringArea(footPoly));
            }
            spec.sitePoly = sitePoly; spec.footPoly = footPoly; spec.polyOrigin = [o0[1], o0[0]];
            spec.polyOffset = fit.mode === 'inset' ? fit.offset : 0;
            spec.shapeNote = (scaled ? '연속지적도 필지 1개 모양을 대지면적에 맞춰 확대(다필지 대지 추정) · ' : '연속지적도 필지 경계 · ') +
              (fit.mode === 'inset' ? ('경계에서 약 ' + fmt1(fit.offset) + 'm 안쪽 오프셋') : (fit.mode === 'full' ? '필지 경계 그대로' : '필지 모양을 중심으로 축소'));
            if (footArea > 0) { fpM2 = footArea; if (floorsOut) gfaOut = fpM2 * floorsOut; }
          }
        }
        /* 지형 DEM 범위 — 필지 외접 사각형 대각선 × 1.2 */
        var bxs = sitePoly.map(function (p) { return p[0]; }), bzs = sitePoly.map(function (p) { return p[1]; });
        var wS = Math.max.apply(null, bxs) - Math.min.apply(null, bxs), dS = Math.max.apply(null, bzs) - Math.min.apply(null, bzs);
        spec.terrainSpan = clamp(Math.round(Math.sqrt(wS * wS + dS * dS) * 1.2), 60, 900);
      } else {
        spec.shapeNote = '공개 필지 ' + fmtInt(parcelA) + '㎡는 대지 일부로 보임(다필지 대지) — 추정 직사각형';
      }
    } else if (!pr) {
      spec.shapeNote = '필지 미확인·추정 형상';
    }

    spec.footprintM2 = fpM2 > 0 ? fpM2 : null;
    if (floorsOut) spec.floorsAbove = floorsOut;
    if (gfaOut) { spec.gfaM2 = gfaOut; spec.gfaPy = gfaOut / PY; }
    spec.applyMode = applyMode; spec.maxFootM2 = maxFoot; spec.allowGfaM2 = allowGfa;
    spec.floorCapNote = capNote;
    spec.appliedBcrPct = (land > 0 && fpM2 > 0) ? fpM2 / land * 100 : null;
    spec.appliedFarPct = (land > 0 && gfaOut > 0) ? gfaOut / land * 100 : null;

    /* 등급 · 근거 */
    spec.grades.area = dbGfaM2 ? '확인(DB 공개값)' : '미확인';
    spec.grades.land = land ? (landEst ? '추정(역산)' : '확인(' + landSrc + ')') : '미확인';
    spec.grades.bcr = bcrAllow ? (farGrade === '용도지역 기준 추정' ? '용도지역 기준 추정' : '확인(' + farGrade + ')') : '미확인';
    spec.grades.far = farAllow ? (farGrade === '용도지역 기준 추정' ? '용도지역 기준 추정' : '확인(' + farGrade + ')') : '미확인';
    spec.grades.floors = applyMode === 'allowed' ? '산출(허용 용적률 기준)' : (floorsOut ? (dbFloors ? '확인(DB 표기)' : '가정') : '미확인');
    spec.grades.temp = spec.temp ? '확인(DB 표기)' : '미확인';
    spec.grades.fh = spec.fh ? '확인(DB 표기)' : '가정';

    if (dbGfaM2) spec.basis.push('현황 연면적(DB) ' + fmtInt(dbGfaPy) + '평 (' + fmtInt(dbGfaM2) + '㎡)' + (dbFloors ? ' · 지상 ' + dbFloors + '층 표기' : '') + ' · ' + gSrc);
    if (land) spec.basis.push('대지 ' + fmtInt(land / PY) + '평 (' + fmtInt(land) + '㎡) · ' + landSrc);
    if (zoneName) spec.basis.push('용도지역 ' + zoneName);
    if (bcrAllow) spec.basis.push('허용 건폐율 ' + fmt1(bcrAllow) + '%' + (farGrade === '용도지역 기준 추정' ? ' (용도지역 기준 추정)' : ''));
    if (farAllow) spec.basis.push('허용 용적률 ' + fmt1(farAllow) + '% · ' + farGrade + (farGosi ? ' (' + farGosi + ')' : ''));
    if (spec.floorCapNote) spec.basis.push(spec.floorCapNote);
    if (spec.fh) spec.basis.push('층고 ' + fmt1(spec.fh) + 'm' + (spec.fh && heightOf([sizeTxt, noteTxt].join(' ')) ? ' · 표기값' : ' · 가정'));
    if (spec.temp) spec.basis.push(spec.temp + ' · 표기값');

    return spec;
  }

  /* ══════════════════════════════════════════════════════════════════════
     DEM · 지형 표고 — 키 없이 브라우저에서 부르는 공개 DEM (2027-01-01)
     ----------------------------------------------------------------------
     provider 구조 (window.JKCM_CONFIG.terrain 또는 window.JKCM_3D_TERRAIN 로 설정):
       { provider: 'auto' | 'terrarium' | 'open-meteo' | 'vworld',
         vworldKey: '', vworldDomain: '' }
     · terrarium   AWS Open Data Terrarium 고도 타일 (30m급 · 키 없음 · CORS 허용)
                   https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png
                   高 = (R*256 + G + B/256) − 32768 (m)
     · open-meteo  Open-Meteo Elevation (Copernicus GLO-90 · 90m · 키 없음 · CORS 허용)
                   https://api.open-meteo.com/v1/elevation?latitude=..&longitude=..
     · vworld      브이월드 DEM/WMTS 슬롯 — 키가 발급되면(설정의 terrain.vworldKey)
                   설정에 키·도메인만 넣으면 이 provider 가 먼저 호출됩니다(키 미설정 시 자동 건너뜀).
                   ※ 다른 도메인 전용 키는 넣지 않습니다.
     · 모두 실패하면 ok:false — 경사를 꾸미지 않고 평지(Δh=0)로 둡니다.
     ══════════════════════════════════════════════════════════════════════ */
  function terrConfig() {
    var c = (typeof window !== 'undefined' && (window.JKCM_3D_TERRAIN || (window.JKCM_CONFIG && window.JKCM_CONFIG.terrain))) || {};
    return { provider: String(c.provider || 'auto'), vworldKey: String(c.vworldKey || ''), vworldDomain: String(c.vworldDomain || '') };
  }
  function lon2tile(lon, z) { return (lon + 180) / 360 * Math.pow(2, z); }
  function lat2tile(lat, z) { var r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, z); }
  function gridOffsets(span, n) {
    var xs = [], zs = [], half = span / 2;
    for (var i = 0; i < n; i++) { xs.push(-half + span * i / (n - 1)); zs.push(-half + span * i / (n - 1)); }
    return { xs: xs, zs: zs };
  }
  /* 격자 표고(절대 해발 m, z행 우선 n×n) → 요약 통계. hs 는 기준면(평균) 상대 높이 */
  function summarize(elev, n, xs, zs, span) {
    var mn = Infinity, mx = -Infinity, sum = 0, i, k = elev.length;
    for (i = 0; i < k; i++) { var v = +elev[i]; if (!isFinite(v)) continue; if (v < mn) mn = v; if (v > mx) mx = v; sum += v; }
    if (!isFinite(mn)) return null;
    var mean = sum / k;
    /* 평균 경사도 — 격자 셀별 중심차분 기울기 크기의 평균 */
    var step = span / (n - 1), gsum = 0, gcount = 0, sx = 0, sz = 0;
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        var c0 = Math.max(0, c - 1), c1 = Math.min(n - 1, c + 1), r0 = Math.max(0, r - 1), r1 = Math.min(n - 1, r + 1);
        var dz = (c1 - c0) * step, dr = (r1 - r0) * step;
        var gx = (elev[r * n + c1] - elev[r * n + c0]) / (dz || 1);
        var gz = (elev[r1 * n + c] - elev[r0 * n + c]) / (dr || 1);
        gsum += Math.sqrt(gx * gx + gz * gz); gcount++;
        sx += gx; sz += gz;
      }
    }
    var hs = [], dh = mx - mn;
    for (i = 0; i < k; i++) hs.push(Math.round((elev[i] - mean) * 100) / 100);
    var mgx = gcount ? sx / gcount : 0, mgz = gcount ? sz / gcount : 0, mgl = Math.sqrt(mgx * mgx + mgz * mgz);
    return {
      n: n, elev: elev.map(function (v) { return Math.round(v * 10) / 10; }), hs: hs,
      minElev: Math.round(mn * 10) / 10, maxElev: Math.round(mx * 10) / 10, meanElev: Math.round(mean * 10) / 10,
      dh: Math.round(dh * 10) / 10, slopePct: Math.round((gcount ? gsum / gcount : 0) * 1000) / 10,
      dirX: mgl > 1e-9 ? Math.round(mgx / mgl * 1000) / 1000 : 0, dirZ: mgl > 1e-9 ? Math.round(mgz / mgl * 1000) / 1000 : 1
    };
  }

  /* ── provider: AWS Terrarium 고도 타일 (30m급) ── */
  function provTerrarium(lat, lng, span, n, cb) {
    var half = span / 2;
    var dLat = 1 / 110574, dLng = 1 / (111320 * Math.cos(lat * Math.PI / 180));
    var latN = lat + half * dLat, latS = lat - half * dLat, lngW = lng - half * dLng, lngE = lng + half * dLng;
    var cosLat = Math.cos(lat * Math.PI / 180);
    /* 셀당 6px 이상 되도록 확대 수준 선택 */
    var mppTarget = span / (n * 6);
    var z = Math.ceil(Math.log2(40075016.686 * cosLat / (256 * Math.max(1, mppTarget))));
    z = clamp(z, 10, 14);
    var tries = 0;
    function tilesFor(zz) {
      var x0 = Math.floor(lon2tile(lngW, zz)), x1 = Math.floor(lon2tile(lngE, zz));
      var y0 = Math.floor(lat2tile(latN, zz)), y1 = Math.floor(lat2tile(latS, zz));
      return { x0: x0, x1: x1, y0: y0, y1: y1, nx: x1 - x0 + 1, ny: y1 - y0 + 1 };
    }
    var t = tilesFor(z);
    while (t.nx * t.ny > 9 && z > 8 && tries < 4) { z--; t = tilesFor(z); tries++; }
    if (t.nx * t.ny > 9) { cb({ ok: false, error: '타일 범위 초과' }); return; }
    var jobs = [];
    for (var ty = t.y0; ty <= t.y1; ty++) for (var tx = t.x0; tx <= t.x1; tx++) jobs.push([tx, ty]);
    if (typeof fetch !== 'function' || typeof document === 'undefined') { cb({ ok: false, error: '브라우저 아님' }); return; }
    /* 2027-01-02 — 타일 응답이 없으면 9초에 끊고 다음 provider(open-meteo)로 넘어갑니다 */
    var tCtl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var tTo = setTimeout(function () { try { if (tCtl) tCtl.abort(); } catch (e) { } }, 9000);
    Promise.all(jobs.map(function (xy) {
      var u = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/' + z + '/' + xy[0] + '/' + xy[1] + '.png';
      return fetch(u, tCtl ? { mode: 'cors', signal: tCtl.signal } : { mode: 'cors' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); });
    })).then(function (blobs) {
      clearTimeout(tTo);
      return Promise.all(blobs.map(function (b) {
        if (typeof createImageBitmap === 'function') return createImageBitmap(b);
        return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = rej; im.src = URL.createObjectURL(b); });
      }));
    }).then(function (imgs) {
      var cv = document.createElement('canvas');
      cv.width = t.nx * 256; cv.height = t.ny * 256;
      var cx = cv.getContext('2d');
      for (var i = 0; i < jobs.length; i++) cx.drawImage(imgs[i], (jobs[i][0] - t.x0) * 256, (jobs[i][1] - t.y0) * 256, 256, 256);
      var data = cx.getImageData(0, 0, cv.width, cv.height).data;
      var g = gridOffsets(span, n), elev = [];
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          var la = lat - g.zs[r] * dLat, lo = lng + g.xs[c] * dLng;
          var px = Math.floor(lon2tile(lo, z) * 256 - t.x0 * 256);
          var py = Math.floor(lat2tile(la, z) * 256 - t.y0 * 256);
          px = clamp(px, 0, cv.width - 1); py = clamp(py, 0, cv.height - 1);
          var o = (py * cv.width + px) * 4;
          elev.push((data[o] * 256 + data[o + 1] + data[o + 2] / 256) - 32768);
        }
      }
      var s = summarize(elev, n, g.xs, g.zs, span);
      if (!s) { cb({ ok: false, error: '표고 해석 실패' }); return; }
      s.ok = true; s.provider = 'terrarium'; s.providerLabel = 'AWS Terrarium DEM'; s.resolutionM = Math.round(40075016.686 * cosLat / (256 * Math.pow(2, z)) * 10) / 10;
      s.zoom = z; s.xs = g.xs; s.zs = g.zs; s.span = span; s.at = Date.now();
      cb(s);
    }).catch(function (e) { cb({ ok: false, error: (e && e.message) ? e.message : 'terrarium 실패' }); });
  }

  /* ── provider: Open-Meteo Elevation (Copernicus GLO-90 · 90m) ── */
  function provOpenMeteo(lat, lng, span, n, cb) {
    if (typeof fetch !== 'function') { cb({ ok: false, error: 'fetch 없음' }); return; }
    var dLat = 1 / 110574, dLng = 1 / (111320 * Math.cos(lat * Math.PI / 180));
    var g = gridOffsets(span, n), lats = [], lngs = [];
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
      lats.push((lat - g.zs[r] * dLat).toFixed(6));
      lngs.push((lng + g.xs[c] * dLng).toFixed(6));
    }
    /* 2027-01-02 — Open-Meteo 는 한 요청에 좌표 100개까지만 받습니다(13×13=169 → HTTP 400). 100개씩 나눠 호출 */
    var CHUNK = 100, chunks = [];
    for (var ci = 0; ci < lats.length; ci += CHUNK) chunks.push([lats.slice(ci, ci + CHUNK), lngs.slice(ci, ci + CHUNK)]);
    var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var to = setTimeout(function () { try { if (ctl) ctl.abort(); } catch (e) { } }, 9000);
    Promise.all(chunks.map(function (ch) {
      var url = 'https://api.open-meteo.com/v1/elevation?latitude=' + ch[0].join(',') + '&longitude=' + ch[1].join(',');
      return fetch(url, ctl ? { signal: ctl.signal } : undefined).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).then(function (j) { return (j && j.elevation) || []; });
    })).then(function (parts) {
      clearTimeout(to);
      var el = [];
      for (var k = 0; k < parts.length; k++) el = el.concat(parts[k]);
      if (el.length < n * n) throw new Error('표고 개수 부족');
      for (var i = 0; i < n * n; i++) if (!isFinite(+el[i])) throw new Error('표고 값 오류');
      var s = summarize(el.slice(0, n * n).map(function (v) { return +v; }), n, g.xs, g.zs, span);
      if (!s) throw new Error('표고 해석 실패');
      s.ok = true; s.provider = 'open-meteo'; s.providerLabel = 'Open-Meteo Copernicus DEM'; s.resolutionM = 90;
      s.xs = g.xs; s.zs = g.zs; s.span = span; s.at = Date.now();
      cb(s);
    }).catch(function (err) {
      clearTimeout(to);
      cb({ ok: false, error: (err && err.message) ? err.message : 'open-meteo 실패' });
    });
  }

  /* ── provider 슬롯: 브이월드 (키 발급 후 연결) ──
     브이월드 키가 생기면 config 의 terrain.vworldKey 에 넣으면
     이 provider 가 먼저 시도됩니다. 지금은 키 미설정 → 건너뛰고 공개 DEM 으로 자동 폴백. */
  function provVworld(lat, lng, span, n, cb) {
    var cfg = terrConfig();
    if (!cfg.vworldKey) { cb({ ok: false, error: '브이월드 키 미설정', skip: true }); return; }
    cb({ ok: false, error: '브이월드 DEM 연동 슬롯 — 키 등록 후 사용' });
  }

  var TERR_PROVIDERS = { terrarium: provTerrarium, 'open-meteo': provOpenMeteo, vworld: provVworld };

  function demCacheGet(key) {
    try { var o = JSON.parse(localStorage.getItem(DEM_KEY + key) || 'null'); return (o && o.at && (Date.now() - o.at) < 30 * 86400 * 1000) ? o : null; }
    catch (e) { return null; }
  }
  function demCacheSet(key, data) {
    try { localStorage.setItem(DEM_KEY + key, JSON.stringify(data)); } catch (e) { /* 저장소 차단 시 캐시 없음 */ }
  }
  /* 부지 표고 격자 조회 — spanM: 표고를 샘플링할 정사각형 한 변(m), n: 격자 점 수(홀수 권장) */
  function fetchTerrainGrid(lat, lng, spanM, n, cb, pref) {
    var la = num(lat), ln = num(lng);
    if (la === null || ln === null || Math.abs(la) < 0.01 || Math.abs(ln) < 0.01) { cb({ ok: false, error: '좌표 없음' }); return; }
    n = n || 7;
    var span = clamp(Math.round(num(spanM) || 240), 60, 900);
    var cfg = terrConfig();
    /* pref: 물건 유형에 따른 우선 provider — 도심(오피스·호텔 등)은 표면 모델(건물 높이 포함)이 아닌
       지형 DEM 인 Open-Meteo(Copernicus GLO-90)를 먼저 씁니다. 없으면 기존 순서. */
    var chain = pref ? [pref, 'open-meteo', 'terrarium'] : (cfg.provider === 'auto' || !cfg.provider ? ['vworld', 'terrarium', 'open-meteo'] : [cfg.provider, 'terrarium', 'open-meteo']);
    var seenP = {};
    chain = chain.filter(function (p) { if (!TERR_PROVIDERS[p] || seenP[p]) return false; seenP[p] = 1; return true; });
    var key = 'g|' + la.toFixed(5) + ',' + ln.toFixed(5) + '|' + span + '|' + n + '|' + (pref || cfg.provider) + '|' + (cfg.vworldKey ? 'vw' : '');
    var hit = demCacheGet(key);
    if (hit && hit.ok) { hit.cached = true; setTimeout(function () { cb(hit); }, 0); return; }
    var idx = 0, errs = [];
    function next() {
      if (idx >= chain.length) { cb({ ok: false, error: errs.join(' / ') || 'DEM 조회 실패' }); return; }
      var p = chain[idx++];
      TERR_PROVIDERS[p](la, ln, span, n, function (res) {
        if (res && res.ok) { demCacheSet(key, res); cb(res); return; }
        if (res && res.error) errs.push(p + ': ' + res.error);
        next();
      });
    }
    next();
  }
  /* 대지 크기(㎡) 기준 표고 격자 한 변 — 대지 한 변의 약 1.4배(여유 포함), 60~900m */
  function demSpan(landM2, footprintM2, diagM) {
    if (diagM > 0) return clamp(Math.round(diagM * 1.2), 60, 900);
    var S = landM2 > 0 ? Math.sqrt(landM2) : (footprintM2 > 0 ? Math.sqrt(footprintM2) * 2.2 : 0);
    return clamp(Math.round(S * 1.4), 60, 900);
  }
  /* 수동 경사(경사 % · 방향)를 같은 격자 형식(hs)으로 합성 — DEM 없이 슬라이더로 보정할 때 */
  function syntheticGrid(span, n, slopePct, dirX, dirZ) {
    var g = gridOffsets(span, n), tan = (slopePct || 0) / 100, hs = [];
    var dX = +dirX || 0, dZ = +dirZ || 0, dl = Math.sqrt(dX * dX + dZ * dZ);
    if (dl > 1e-6) { dX /= dl; dZ /= dl; } else { dX = 0; dZ = 1; }
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) hs.push(Math.round(tan * (g.xs[c] * dX + g.zs[r] * dZ) * 100) / 100);
    return { n: n, xs: g.xs, zs: g.zs, hs: hs, span: span, slopePct: slopePct, dh: Math.round(tan * (Math.abs(dX) + Math.abs(dZ)) * span * 10) / 10, provider: 'manual' };
  }

  window.JKCM_3DSPEC = {
    PY: PY, num: num, clamp: clamp,
    fmtInt: fmtInt, fmt1: fmt1, fmt2: fmt2,
    m2FromText: m2FromText, pyFromText: pyFromText, parseFloors: parseFloors, tempOf: tempOf,
    fromAsset: fromAsset,
    farOf: farOf, parcelOf: parcelOf, logisticsOf: logisticsOf, zoneEst: zoneEst, heightCapOf: heightCapOf,
    lngLatToLocal: lngLatToLocal, localToLngLat: localToLngLat,
    ringArea: ringArea, ringCentroid: ringCentroid, ringMean: ringMean, pointInPoly: pointInPoly, distToPoly: distToPoly,
    scalePoly: scalePoly, cleanRing: cleanRing, insetPoly: insetPoly, fitPolygonArea: fitPolygonArea,
    terrainConfig: terrConfig, fetchTerrainGrid: fetchTerrainGrid, demSpan: demSpan, syntheticGrid: syntheticGrid,
    providers: { terrarium: provTerrarium, 'open-meteo': provOpenMeteo, vworld: provVworld }
  };
})();
