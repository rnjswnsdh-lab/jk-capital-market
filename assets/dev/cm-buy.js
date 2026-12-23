/* =============================================================================
   JK 캐피탈마켓 — 매입가 시점·기준 표기 · 자본구조 기준 시점 (cm-buy.js · 2026-12-24)
   -----------------------------------------------------------------------------
   2026-12-24 지시(원문):
     "이게 언제 매입가인지가 있어야 될 것 같고. 그리고 그 밑에 써놨을 때 자본구조가
      달라진 부분에 대해서는." / "이게 언제 리파이낸싱 돼가지고 언제 이렇게 변했다라는
      얘기가 써 있어야지. 그래야지 이해를 하지."
   · 매입가가 표시되는 모든 자리에 **매입 시점**(2020.4Q 매입 4,800억 식)을 붙입니다.
     데이터에 시점이 없으면 "매입시점 미확인"으로 둡니다(지어내지 않음).
   · 지분 일부만 거래한 매입가(예: 카카오 판교아지트 off-037 — 행정공제회 지분 49.9%
     매각 4,800억)는 stakePct·stakeBuy 필드로 구분하고, 매입가(buy·value)는 건물 전체
     환산값으로 둡니다. 화면에는 "4,800억은 지분 49.9% 매각가 — 건물 전체 거래가 아님"
     경고와 추산 등급을 함께 표시합니다.
   · 자본구조(cap)가 매입 시점과 다른 시점 기준이면(리파이낸싱·차환·유상 발행 등)
     기준 시점 라벨과 한 줄 변경 설명을 표시합니다. cap.asOf·cap.change 가 있으면
     그것을 쓰고, 없으면 cap.src 의 날짜(보일러플레이트 제외)와 buyAt 연도를 비교합니다.
     매입가×통상 LTV 가정으로 산출한 C 추정 자본구조는 변동 이력이 아님을 따로 표시합니다.
   ========================================================================== */
(function () {
  'use strict';

  function comma(n) {
    if (n == null || !isFinite(Number(n))) return '—';
    var s = String(Math.round(Number(n)));
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s;
  }
  function pad2(n) { n = Number(n); return (n < 10 ? '0' : '') + n; }

  /* 확인된 매입시점 — props.buyAt 이 없는 물건은 조사·공시로 확인된 값만 */
  var KNOWN_AT = {
    'off-063': '2024.3Q',
    'off-rst-025': '2024.06',
    'deal-shilla-cheonan': '2019.07',
    'hotel-op-007': '2023'
  };

  function assetsMap() { return (window.JKCM_DATA && window.JKCM_DATA.assets) || {}; }
  function factsOf(id) {
    var a = assetsMap()[id] || {}, o = {};
    (a.facts || []).forEach(function (f) { o[String(f.l || '')] = String(f.v || ''); });
    return o;
  }

  /* 매입 시점 문자열 — 데이터에 없으면 '' */
  function whenOf(p) {
    if (!p) return '';
    var raw = String(p.buyAt || '').trim();
    if (raw) return raw;
    if (KNOWN_AT[p.id]) return KNOWN_AT[p.id];
    var hasBuy = (p.buy != null && p.buy !== '') || /매입|인수|취득/.test(String(p.basis || ''));
    if (!hasBuy) return '';
    var fs = factsOf(p.id);
    var fw = fs['매입시기'] || fs['매입 시기'] || '';
    if (fw && !/미공개|미확인/.test(fw)) {
      var fm = fw.match(/(20\d\d)(?:\s*[.\-]\s*(\d{1,2}))?/);
      if (fm) {
        if (fm[2]) return fm[1] + '.' + Math.min(4, Math.ceil(Number(fm[2]) / 3)) + 'Q';
        return fm[1];
      }
    }
    var txt = String(p.det || '') + ' ' + String(p.note || '');
    var m = txt.match(/(20\d\d)(?:\s*[.\-]\s*(\d)\s*Q|\s*년)?\s*(?:매입|인수)/);
    if (m) return m[1] + (m[2] ? '.' + m[2] + 'Q' : '');
    return '';
  }
  function whenLabel(p) {
    var w = whenOf(p);
    return w ? (w + ' 매입') : '매입시점 미확인';
  }

  /* 지분 일부 거래 매입가 — 건물 전체 환산(buy)과 구분 */
  function stakeOf(p) {
    if (!p) return null;
    var pct = Number(p.stakePct), pr = Number(p.stakeBuy);
    if (!(pct > 0 && pct < 100) || !(pr > 0)) return null;
    var whole = (p.buy != null && isFinite(Number(p.buy)) && Number(p.buy) > 0) ? Number(p.buy) : Number(p.value);
    return { pct: pct, price: pr, whole: whole };
  }
  function isStake(p) { return !!stakeOf(p); }

  /* 한 줄 경고 — 지분 일부 거래가를 건물 전체 매입가로 읽지 않도록 */
  function stakeWarn(p) {
    var s = stakeOf(p);
    if (!s) return '';
    var w = '⚠ ' + comma(s.price) + '억은 지분 ' + s.pct + '% 매각가 — 건물 전체 거래가 아님 · 전체 환산 약 ' + comma(s.whole) + '억(추산';
    if (p.buyConf) w += ' · ' + String(p.buyConf);
    w += ')';
    return w;
  }
  /* 패키지·합계 금액을 단일 자산 매입가로 읽지 않도록 */
  function scopeWarn(p) {
    return (p && p.buyScope) ? ('⚠ ' + String(p.buyScope)) : '';
  }

  /* "2020.4Q 매입 4,800억" · 지분 거래면 "2020.4Q 매입 · 건물 전체 환산 9,620억(지분 49.9% 매각 4,800억 기준, 추산)" */
  function buyLabel(p, v) {
    if (!p) return '';
    var s = stakeOf(p);
    var w = whenOf(p);
    var amtVal = (v != null && isFinite(Number(v))) ? Number(v) : ((p.buy != null && p.buy !== '') ? Number(p.buy) : Number(p.value));
    if (s) {
      return (w || '매입시점 미확인') + ' 매입 · 건물 전체 환산 ' + comma(amtVal) + '억(지분 ' + s.pct + '% 매각 ' + comma(s.price) + '억 기준, 추산)';
    }
    if (w) return w + ' 매입 ' + comma(amtVal) + '억';
    return '매입가 ' + comma(amtVal) + '억 · 매입시점 미확인';
  }

  /* ─────────────── 자본구조 기준 시점 ─────────────── */
  function capMeta(p, cap) {
    if (!cap) return null;
    var txt = String(cap.txt || '');
    if (!txt) return null;
    var src = String(cap.src || ''), conf = String(cap.conf || cap.grade || '');
    var when = whenOf(p), buyY = when ? Number(when.slice(0, 4)) : null;

    /* 매입가 × 통상 LTV 가정으로 산출한 추정(C) — 매입 시점 구조 기준, 변동 이력 아님 */
    var isEst = /매입가\s*[×x]\s*통상\s*LTV|IM·공시 없음\s*→\s*매입가/.test(src + ' ' + conf) ||
                (/추정/.test(conf) && /매입가\s*[×x]/.test(src));
    if (isEst) {
      var sm = src.match(/\b(20\d\d-\d{2}-\d{2})\b/);
      var std = sm ? sm[1] : '';
      return {
        kind: 'est', mismatch: false, asOf: std,
        badge: '매입가 가정 추정' + (std ? ' — ' + std + ' 정리' : ''),
        line: 'IM·공시 없음 → 매입가' + (when ? '(' + when + ')' : '') + ' × 통상 LTV 가정으로 산출한 추정 자본구조 — 리파이낸싱 등 실제 변동 기록이 아닙니다.'
      };
    }

    var hasFin = /에쿼티|대출|차입|조달|LTV|지분|우선주|담보/.test(txt);
    if (!hasFin) return null;

    var asOf = String(cap.asOf || '').trim();
    var change = String(cap.change || '').trim();
    var fromSrc = false;
    if (!asOf && change) {
      var cm = change.match(/\b(20\d\d-\d{2}(?:-\d{2})?)\b/);
      if (cm) asOf = cm[1];
    }
    if (!asOf) {
      /* cap.txt 안의 "2026.05 리파이낸싱" 같은 이벤트 날짜 */
      var ev = txt.match(/(20\d\d)[.\-](\d{1,2})\s*(?:Q|월)?\s*[^·]{0,16}(리파이낸싱|차환|발행|증자|출자)/);
      if (ev) asOf = ev[1] + '-' + pad2(ev[2]);
    }
    if (!asOf && buyY != null) {
      /* cap.src 의 첫 날짜 — "2027 만기 물건 리스트 반영(2026-12-13)"·"CM 예상매물대장…정리(2026-11-26)" 보일러플레이트 제외 */
      var clean = src.replace(/2027 만기 물건 리스트 반영\([^)]*\)/g, '').replace(/CM 예상매물대장[^·]*/g, '');
      var ds = clean.match(/\b(20\d\d-\d{2}(?:-\d{2})?)\b/);
      if (ds) { asOf = ds[1]; fromSrc = true; }
    }
    if (!asOf) return null;
    if (buyY == null && !change) return null;   /* 매입시점도 없고 변동 기록도 없으면 라벨을 달지 않음 */

    var capY = Number(asOf.slice(0, 4));
    var mismatch = buyY != null && isFinite(capY) && capY > buyY;   /* 매입 이후 시점의 자본구조만 '다른 시점'으로 표시(매입 전 보도는 제외) */
    if (fromSrc && !mismatch && !change) return null;
    var evWord = /리파이낸싱/.test(change + ' ' + txt) ? '리파이낸싱'
      : (/차환/.test(change + ' ' + txt) ? '차환' : (/발행/.test(change + ' ' + txt) ? '발행' : ''));
    var badge;
    if (evWord === '리파이낸싱') badge = '리파이낸싱 기준 (' + asOf + ')' + (/완료/.test(change + ' ' + txt) ? ' · 완료' : '');
    else if (evWord) badge = evWord + ' 기준 (' + asOf + ')';
    else badge = '자본구조 기준 ' + asOf + (fromSrc ? ' (출처)' : '');

    var line = change;
    if (mismatch) {
      line = '매입가(' + when + ')와 다른 시점의 기존 자본구조' +
        (change ? ' — ' + change : (fromSrc ? ' · 자본구조 출처 기준 ' + asOf : ''));
    }
    return { kind: evWord === '리파이낸싱' ? 'refi' : (evWord ? 'issue' : 'asof'), mismatch: mismatch, asOf: asOf, badge: badge, line: line };
  }

  window.JKCM_BUY = {
    VER: 'v1',
    whenOf: whenOf,
    whenLabel: whenLabel,
    stakeOf: stakeOf,
    isStake: isStake,
    stakeWarn: stakeWarn,
    scopeWarn: scopeWarn,
    buyLabel: buyLabel,
    capMeta: capMeta
  };
})();
