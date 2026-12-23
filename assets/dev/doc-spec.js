/* 자료(티저·IM 1장 요약·제안서) 자동 생성 — 값은 물건 DB·공시·시장값에서만 끌어옵니다.
   없는 값은 '미확보'로 두고, 모든 행에 출처·기준시점·등급(확정/산출/추정/미확보)을 붙입니다.
   문구를 손으로 채우지 않습니다. 사람이 넣는 것은 가정(매각가·임대료·공실·Cap·운영비율)뿐이고,
   그 값도 '추정' 등급과 함께 문서에 그대로 표시됩니다. */
window.JKCM_DOC = (function () {
  var GRADE = { conf: '확정', calc: '산출', est: '추정', none: '미확보' };

  function prop(id) {
    var a = (window.JKCM || {}).props || [];
    for (var i = 0; i < a.length; i++) if (String(a[i].id) === String(id)) return a[i];
    return null;
  }
  function assetOf(id) { return (((window.JKCM_DATA || {}).assets) || {})[id] || {}; }
  function factMap(x) {
    var m = {};
    (x.facts || []).forEach(function (f) { if (!(f.l in m)) m[f.l] = f.v; });
    return m;
  }
  function num(s) {
    var m = String(s == null ? '' : s).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  }
  /* '10,747㎡ (3,250.97평)' 처럼 단위가 섞인 값을 평으로 맞춥니다. */
  function toPy(s) {
    if (s == null || s === '') return null;
    var t = String(s);
    var hasM2 = t.indexOf('㎡') >= 0 || t.indexOf('m2') >= 0;
    if (!hasM2) return num(t);
    var py = t.match(/([\d,.]+)\s*평/);
    if (py) return num(py[1]);
    var m2 = num(t);
    return m2 == null ? null : m2 / 3.3058;
  }
  function n0(v) { return v == null ? null : Math.round(v).toLocaleString('ko-KR'); }
  function n1(v) { return v == null ? null : (Math.round(v * 10) / 10).toLocaleString('ko-KR'); }
  function eok(v) { return v == null ? null : (Math.round(v * 10) / 10).toLocaleString('ko-KR').replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '억'; }

  var R = function (k, v, src, g, note) {
    var empty = (v == null || v === '' || v === '미확보');
    return { k: k, v: empty ? '미확보' : v, src: src || '', g: empty ? GRADE.none : (g || GRADE.conf), note: note || '' };
  };

  function marketRows(p) {
    try { if (window.JKCM_ANALYSIS && window.JKCM_ANALYSIS.marketRows) return window.JKCM_ANALYSIS.marketRows(p) || []; } catch (e) { /* noop */ }
    var m = (window.JKCM || {}).market || [], sec = p ? p.sec : '';
    for (var i = 0; i < m.length; i++) if (m[i].sector === sec) {
      return (m[i].items || []).map(function (it) { return { k: it.k, v: it.v, d: it.d, src: m[i].src, asOf: m[i].asof, grade: GRADE.conf }; });
    }
    return [];
  }
  function pick(rows, re) {
    for (var i = 0; i < rows.length; i++) if (re.test(rows[i].k)) return rows[i];
    return null;
  }

  /* opt: {price:억, rent:원/평/월, vac:%, cap:%, opex:%} — 비어 있으면 시장값·공시값을 씁니다. */
  function build(id, opt) {
    opt = opt || {};
    var p = prop(id);
    if (!p) return null;
    var x = assetOf(id), F = factMap(x), cap = x.cap || {};
    var asof = ((window.JKCM || {}).meta || {}).asof || '';
    var isHotel = String(p.sec || '').indexOf('호텔') >= 0;

    var gfaPy = toPy(F['연면적']) || (num(p.area) || null);
    var gfaSrc = F['연면적'] ? '물건 시트 facts·연면적' : (num(p.area) ? '자산 DB·면적' : '');
    var gfaG = F['연면적'] ? GRADE.conf : (num(p.area) ? GRADE.conf : GRADE.none);
    var landPy = toPy(F['대지면적']);
    var flr = F['층'] || F['층수'] || F['지상층수'] || null;
    var done = F['매입/준공 시기'] || F['준공'] || F['준공년도'] || null;
    var tenant = (F['운영사/임차조건'] || (p.lease && String(p.lease).indexOf('미확보') < 0 ? p.lease : null));
    var rooms = F['객실수'] || null, star = F['성급'] || null;

    /* ── 1. 개요 ── */
    var s1 = [
      R('물건명', p.name, '자산 DB ' + p.id + ' · ' + asof, GRADE.conf),
      R('소재지', p.where, '자산 DB', GRADE.conf),
      R('용도 / 권역', (p.sec || '') + (p.region ? ' / ' + p.region : ''), '자산 DB', GRADE.conf),
      R('연면적', gfaPy ? n0(gfaPy) + '평' : null, gfaSrc, gfaG),
      R('대지면적', landPy ? n0(landPy) + '평' : null, F['대지면적'] ? '물건 시트 facts·대지면적' : '', GRADE.conf, landPy ? '' : '시트에 대지면적 없음'),
      R('지상 층수', flr, flr ? '물건 시트 facts' : '', GRADE.conf),
      R('준공·매입 시기', done, done ? '물건 시트 facts' : '', GRADE.conf),
      R(isHotel ? '객실수 / 성급' : '주요 임차인·임대조건', isHotel ? ((rooms || '') + (star ? ' / ' + star : '') || null) : tenant,
        (F['객실수'] ? '물건 시트 facts' : (tenant ? '자산 DB·임대 현황' : '')), GRADE.conf)
    ];

    /* ── 2. 매각·자본구조 ── */
    var buy = num(p.buy) || num(p.value);
    var buySrc = p.buy ? ('자산 DB·매입가(' + (p.buyAt || '') + ')' + (p.stakePct ? (' — 지분 ' + p.stakePct + '% 매각 ' + n0(num(p.stakeBuy)) + '억의 건물 전체 환산(추산)') : '')) : (p.value ? '자산 DB·금액(' + (p.basis || '') + ')' : '');
    var ppBuy = (buy && gfaPy) ? buy * 1e8 / gfaPy / 1e4 : null;   /* 만원/평 */
    var s2 = [
      R('진행 단계', p.status, '자산 DB·상태(' + asof + ')', GRADE.conf),
      R('매입가', eok(buy), buySrc, GRADE.conf),
      R('평당 매입가', ppBuy ? n0(ppBuy) + '만원/평' : null, ppBuy ? '매입가 ÷ 연면적(산출)' : '', GRADE.calc),
      R('자본구조(공시)', cap.txt, cap.src || '', GRADE.conf, ''),
      R('LTV', cap.ltv, cap.src || '', GRADE.conf),
      R('만기', p.mat, p.mat ? '자산 DB·만기(' + asof + ')' : '', GRADE.conf),
      R('자료 신뢰도', p.conf, '자산 DB', GRADE.conf),
      R('매각 적합도', (p.prep || null), p.prep ? '자산 DB·대응 지침' : '', GRADE.conf)
    ];

    /* ── 3. 시세 비교 ── */
    var mk = marketRows(p);
    var mRows = [];
    mk.forEach(function (r) {
      mRows.push(R((r.region ? r.region + ' ' : '') + r.k, r.v, (r.src || '') + (r.asOf ? ' · 기준 ' + r.asOf : ''), GRADE.conf, r.d || ''));
    });
    if (!mRows.length) mRows.push(R('권역 시세', null, '시장분석 데이터 없음', GRADE.none));

    /* ── 4. 수익 추정 (가정은 문서에 그대로 표시) ── */
    var rentRow = pick(mk, /임대료/), vacRow = pick(mk, /공실/), capRow = pick(mk, /Cap/i);
    var rentPy = opt.rent != null && opt.rent !== '' ? num(opt.rent) : (rentRow ? num(rentRow.v) : null);
    var vac = opt.vac != null && opt.vac !== '' ? num(opt.vac) : (vacRow ? (vacRow.raw != null ? vacRow.raw : num(vacRow.v)) : null);
    var capRate = opt.cap != null && opt.cap !== '' ? num(opt.cap) : (capRow ? (capRow.raw != null ? capRow.raw : num(capRow.v)) : null);
    var opex = opt.opex != null && opt.opex !== '' ? num(opt.opex) : 25;
    var price = opt.price != null && opt.price !== '' ? num(opt.price) : buy;

    var noi = null, yieldPct = null, capVal = null;
    if (gfaPy && rentPy != null && vac != null) {
      var gross = gfaPy * rentPy * 12;                    /* 원/년 */
      noi = gross * (1 - vac / 100) * (1 - opex / 100);
      if (price) yieldPct = noi / (price * 1e8) * 100;
      if (capRate) capVal = (noi / (capRate / 100)) / 1e8; /* 억 */
    }
    var s3 = [].concat(mRows, [
      R('적용 임대료', rentPy != null ? n0(rentPy) + '원/평·월' : null, (opt.rent ? '가정(직접 입력)' : (rentRow ? rentRow.src + ' · 기준 ' + rentRow.asOf : '')), opt.rent ? GRADE.est : GRADE.conf),
      R('적용 공실률', vac != null ? n1(vac) + '%' : null, (opt.vac ? '가정(직접 입력)' : (vacRow ? vacRow.src + ' · 기준 ' + vacRow.asOf : '')), opt.vac ? GRADE.est : GRADE.conf),
      R('적용 Cap rate', capRate != null ? n1(capRate) + '%' : null, (opt.cap ? '가정(직접 입력)' : (capRow ? capRow.src + ' · 기준 ' + capRow.asOf : '')), opt.cap ? GRADE.est : GRADE.conf),
      R('운영비율', opex != null ? n1(opex) + '%' : null, opt.opex ? '가정(직접 입력)' : '가정값 25%(임대–운영 고정 가정)', GRADE.est)
    ]);
    var s4 = [
      R('연간 NOI', noi != null ? n0(noi / 1e8) + '억원' : null, noi != null ? '연면적 × 임대료 × 12 × (1−공실) × (1−운영비율) — 산출' : '', GRADE.calc),
      R('매입가 기준 수익률', yieldPct != null ? n1(yieldPct) + '%' : null, yieldPct != null ? 'NOI ÷ 매입가 — 산출' : '', GRADE.calc),
      R('Cap 기준 추정가치', capVal != null ? eok(capVal) : null, capVal != null ? 'NOI ÷ 적용 Cap — 산출' : '', GRADE.calc),
      R('평당 추정가치', (capVal && gfaPy) ? n0(capVal * 1e8 / gfaPy / 1e4) + '만원/평' : null, (capVal && gfaPy) ? '추정가치 ÷ 연면적 — 산출' : '', GRADE.calc)
    ];

    var sections = [
      { h: '1. 물건 개요', rows: s1 },
      { h: '2. 매각·자본구조', rows: s2 },
      { h: '3. 권역 시세와 적용 가정', rows: s3 },
      { h: '4. 수익 추정', rows: s4 }
    ];
    var filled = 0, missing = [];
    sections.forEach(function (s) { s.rows.forEach(function (r) { if (r.v === '미확보') missing.push(s.h.replace(/^\d+\.\s*/, '') + ' · ' + r.k); else filled++; }); });

    var lead1 = [p.region, p.sec, gfaPy ? '연면적 ' + n0(gfaPy) + '평' : null].filter(Boolean).join(' · ');
    var lead2 = [p.mat ? p.mat + ' 만기' : null, buy ? '매입 ' + eok(buy) : null, p.status || null].filter(Boolean).join(' · ');

    return {
      id: p.id, kind: opt.kind || 'teaser', asof: asof,
      title: p.name + ' — ' + (opt.kind === 'proposal' ? '매각 제안 요약' : (opt.kind === 'im' ? '투자요약(IM 1장)' : '물건 요약(티저)')),
      code: p.id + (opt.kind === 'proposal' ? '-proposal' : (opt.kind === 'im' ? '-im' : '-teaser')),
      lead: [lead1, lead2].filter(Boolean),
      sections: sections, counts: { filled: filled, missing: missing.length }, missing: missing,
      opt: { price: price, rent: rentPy, vac: vac, cap: capRate, opex: opex, edited: !!(opt.price || opt.rent || opt.vac || opt.cap || opt.opex) },
      note: '이 문서는 통합 물건 DB·공시·시장분석 값에서 자동 생성했습니다. 미확보 항목은 추정으로 채우지 않았습니다. 산출·추정 등급은 가정에 따라 달라집니다.'
    };
  }
  return { build: build, GRADE: GRADE, prop: prop, assetOf: assetOf };
})();
