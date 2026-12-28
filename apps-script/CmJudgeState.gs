/** JK 캐피탈마켓 수임 추진·보류(판단) 상태 서버 동기화 — cm_judge_state · cm_judge_save (2026-12-28)
 *  ---------------------------------------------------------------------------
 *  · 저장 위치: 같은 스프레드시트의 `meta` 시트(key-value) 한 줄 — 키 `cm_judge_state:jkcm`.
 *    - 새 시트·새 열을 만들지 않습니다(CmBoard 와 같은 자리, 2행 updated_at 은 건드리지 않음).
 *    - 값 칸 하나에 JSON:
 *        { v:1, updated_at:'YYYY-MM-DD HH:mm', by:'작성자',
 *          judge:{ '<assetId>': { v:'go'|'pass'|'none', at:'YYYY-MM-DD HH:mm', by:'' } } }
 *  · 권한: 관리자만 조회·저장 — ① 접속코드 토큰(whoami_ 역할 admin·internal) ② 이메일 OTP 세션(gate_sessions)
 *    중 gate_people 에서 jkcm 을 허용하고 role 이 admin·internal 인 사람. 그 밖은 readonly, 모르는 토큰은 unauthorized.
 *  · 병합: 물건별 시각(at, KST 'YYYY-MM-DD HH:mm')이 더 새로운 쪽이 이깁니다.
 *    'none' 도 at 과 함께 남겨, 해제한 것도 다른 기기로 전파됩니다.
 *  · GET  ?type=cm_judge_state&token=…   → { ok:true, type:'cm_judge_state', role, updated_at, by, count, judge:{…} }
 *  · POST action=cm_judge_save { token, judge:{ '<id>': { v, at } } }
 *        → { ok:true, type:'cm_judge_state', role, updated, updated_at, by, count, judge:{…} }  (서버가 병합한 전체)
 *
 *  ▶ 붙이는 곳: 이 파일을 Apps Script 프로젝트에 새 파일 `CmJudgeState.gs` 로 넣고, Code.gs 에 두 줄을 추가합니다.
 *    doGet (gateGet_ 다음, whoami_ 앞 — 이메일 OTP 게이트 세션 토큰은 whoami_ 가 모르기 때문):
 *      var cmjsG_ = (typeof cmJudgeStateGet_ === 'function') ? cmJudgeStateGet_(String(p.type || ''), p.token) : null; if (cmjsG_) return cmjsG_;
 *    doPost (gatePost_ 다음):
 *      var cmjsP_ = (typeof cmJudgeStatePost_ === 'function') ? cmJudgeStatePost_(act, b) : null; if (cmjsP_) return cmjsP_;
 *  ▶ 배포: [배포] → [배포 관리] → 기존 배포 [수정] → 버전 [새 버전] → [배포]  (기존 /exec 주소 그대로)
 */

var CMJS_KEY = 'cm_judge_state:jkcm';

function cmjsNow_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'); }

/* 토큰 → 동기화 주체 | null. admin(관리자)만 true */
function cmJudgeStateWho_(token) {
  var t = String(token || '');
  if (!t) return null;
  /* ① 이메일 OTP 게이트 세션 — gate.gs gate_sessions (토큰 원문은 저장하지 않고 해시 대조) */
  if (typeof gateSession_ === 'function') {
    var s = gateSession_(t);
    if (s) {
      var person = (typeof gatePerson_ === 'function') ? gatePerson_(String(s.email || '')) : null;
      if (!person) return null;
      if (typeof gateAllowed_ === 'function' && !gateAllowed_(person, 'jkcm')) return null;
      var role = String(person.role || s.role || 'member');
      try { if (typeof gateTouch_ === 'function') gateTouch_(s); } catch (eT) { }
      return { admin: (role === 'admin' || role === 'internal'), role: role, email: String(s.email || '').toLowerCase(), name: String(person.name || ''), via: 'gate' };
    }
  }
  /* ② 접속코드 해시 토큰 — Code.gs whoami_ (관리자·CM팀만) */
  if (typeof whoami_ === 'function') {
    var w = whoami_(t);
    if (w) {
      var r = String(w.role || '');
      return { admin: (r === 'admin' || r === 'internal'), role: r, email: '', name: String(w.name || ''), via: 'code' };
    }
  }
  return null;
}

function cmjsMeta_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('meta');
  if (!sh) {
    sh = ss.insertSheet('meta');
    sh.getRange(1, 1, 2, 2).setValues([['key', 'value'], ['updated_at', new Date().toISOString()]]);
  }
  return sh;
}

function cmjsMetaRow_(sh) {
  var last = sh.getLastRow();
  if (last < 1) return 0;
  var vals = sh.getRange(1, 1, last, 1).getValues();
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0] || '').trim() === CMJS_KEY) return i + 1;
  }
  return 0;
}

function cmJudgeStateRead_() {
  var st = { v: 1, updated_at: '', by: '', judge: {} };
  try {
    var sh = cmjsMeta_();
    var row = cmjsMetaRow_(sh);
    if (row) {
      var raw = String(sh.getRange(row, 2).getValue() || '');
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          st.updated_at = String(o.updated_at || '');
          st.by = String(o.by || '');
          st.judge = (o.judge && typeof o.judge === 'object' && !Array.isArray(o.judge)) ? o.judge : {};
        }
      }
    }
  } catch (e) { /* 읽기 실패 → 빈 상태로 시작 */ }
  return st;
}

function cmJudgeStateWrite_(st) {
  var sh = cmjsMeta_();
  var row = cmjsMetaRow_(sh);
  var val = JSON.stringify(st);
  if (row) sh.getRange(row, 2).setValue(val);
  else sh.getRange(Math.max(sh.getLastRow() + 1, 3), 1, 1, 2).setValues([[CMJS_KEY, val]]);
}

function cmjsNormV_(v) {
  var s = String(v == null ? '' : v).trim();
  if (s === 'go' || s === '수임 추진') return 'go';
  if (s === 'pass' || s === '패스' || s === '보류') return 'pass';
  return 'none';
}

function cmJudgeStateGet_(type, token) {
  if (String(type || '') !== 'cm_judge_state') return null;
  var who = cmJudgeStateWho_(token);
  if (!who) return out_({ ok: false, error: 'unauthorized' });
  if (!who.admin) return out_({ ok: false, error: 'readonly', role: who.role });
  var st = cmJudgeStateRead_();
  return out_({ ok: true, type: 'cm_judge_state', role: who.role, updated_at: st.updated_at, by: st.by,
    count: Object.keys(st.judge).length, judge: st.judge });
}

function cmJudgeStatePost_(act, b) {
  if (String(act || '') !== 'cm_judge_save') return null;
  var who = cmJudgeStateWho_(b && b.token);
  if (!who) return out_({ ok: false, error: 'unauthorized' });
  if (!who.admin) return out_({ ok: false, error: 'readonly', role: who.role });
  var inJ = (b && b.judge && typeof b.judge === 'object' && !Array.isArray(b.judge)) ? b.judge : null;
  if (!inJ) return out_({ ok: false, error: 'no_judge' });
  var ids = Object.keys(inJ);
  if (ids.length > 2000) return out_({ ok: false, error: 'too_many', count: ids.length });
  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (eL) { return out_({ ok: false, error: 'busy' }); }
  try {
    var st = cmJudgeStateRead_();
    var judge = st.judge || {};
    var n = 0;
    for (var i = 0; i < ids.length; i++) {
      var id = String(ids[i] || '').trim();
      if (!/^[A-Za-z0-9_.\-]{1,80}$/.test(id)) continue;
      var r = inJ[ids[i]] || {};
      var v = cmjsNormV_(r.v);
      var at = String(r.at || '').trim().slice(0, 16);
      if (!/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/.test(at)) at = '';
      var cur = judge[id];
      if (cur && String(cur.at || '') > at) continue;            /* 서버가 더 최신이면 유지 */
      if (cur && String(cur.at || '') === at && cmjsNormV_(cur.v) === v) continue;
      if (!at) at = cmjsNow_();
      judge[id] = { v: v, at: at, by: String(who.name || '').slice(0, 40) };
      n++;
    }
    if (n) {
      st.v = 1;
      st.judge = judge;
      st.updated_at = cmjsNow_();
      st.by = String(who.name || who.email || who.role || '');
      cmJudgeStateWrite_(st);
      try { if (typeof touch_ === 'function') touch_(SpreadsheetApp.getActiveSpreadsheet()); } catch (eT) { }
    }
    return out_({ ok: true, type: 'cm_judge_state', role: who.role, updated: n, updated_at: st.updated_at, by: st.by,
      count: Object.keys(judge).length, judge: judge });
  } catch (e) {
    return out_({ ok: false, error: 'save_failed', detail: String((e && e.message) || e) });
  } finally {
    try { lock.releaseLock(); } catch (eR) { }
  }
}
