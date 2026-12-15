#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CM 명부(마케팅리스트 261126) → assets/cm-data.js 보강.

원천
  · CM 공용폴더 「★CM팀 마케팅 리스트 통합본★_261126.xlsx」 (7시트)
      AMC, 해외 · 증권사,PB,WM · 개발사, 시공사 · LP, SI, 법인 · 자문사(매입매각) · 자문사(LM,TR)

하는 일
  · 회사(523곳)와 담당자(약 1,950명)를 운용사 인덱스(owners)·컨택(contacts)에 **이름·직급·부서만** 넣습니다.
  · 화면이 회사를 '짧은 카드'로 검색해 보여 주고, 담당자를 누르면 메일 쓰기가 열리도록 하는 재료입니다.

넣지 않는 값 (공개 저장소 규칙)
  · 전화번호·이메일 원문은 **넣지 않습니다.** 이메일은 `hasMail` 불리언만 남기고, 실제 주소는 서버(게이트)에서만
    받아 메모리에 둡니다. 스크립트가 결과 전체를 한 번 더 검사해 원문이 남으면 실패로 멈춥니다.
"""
import json, os, re, sys, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'assets', 'cm-data.js')
XLSX = os.environ.get('CM_ROSTER_XLSX') or (sys.argv[1] if len(sys.argv) > 1 else '')
ASOF = '2026-11-26'
SRC = 'CM 공용폴더 마케팅리스트 261126'

# 시트 → (표시 이름, 기본 구분)
GROUPS = {
    'AMC, 해외': 'AMC·해외',
    '증권사,PB,WM': '증권·PB·WM',
    '개발사, 시공사': '개발·시공',
    'LP, SI, 법인': 'LP·SI·법인',
    '자문사(매입매각)': '자문사·매입매각',
    '자문사(LM,TR)': '자문사·LM·TR',
}
KIND_AMC = ('자산운용', '투자운용')
KIND_TRUST = ('자산신탁', '신탁')

PHONE_RE = re.compile(r'(?<!\d)(01[016789]|02|0[3-6]\d|070)[-\s.]?\d{3,4}[-\s.]?\d{4}(?!\d)')
MAIL_RE = re.compile(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')


def norm(s):
    s = str(s or '').strip()
    s = s.replace('(주)', '').replace('㈜', '').replace('주식회사', '')
    return re.sub(r'[\s·\-,.\[\]()\'"“”/]', '', s)


def clean(s):
    return re.sub(r'\s+', ' ', str(s or '').replace('\u00a0', ' ')).strip()


def kind_of(name):
    if any(k in name for k in KIND_AMC):
        return 'amc'
    if '리츠' in name:
        return 'reit'
    if any(k in name for k in KIND_TRUST):
        return 'trust'
    return 'other'


def load_cm():
    s = open(DATA, encoding='utf-8').read()
    i = s.index('{')
    return json.loads(s[i:].rstrip().rstrip(';'))


def main():
    if not XLSX or not os.path.exists(XLSX):
        print('원천 엑셀이 없습니다 — CM_ROSTER_XLSX 환경변수나 인자로 경로를 주세요.')
        return 2
    try:
        import openpyxl
    except ImportError:
        print('openpyxl 이 없습니다.')
        return 2

    d = load_cm()
    owners = d.setdefault('owners', {})
    contacts = d.setdefault('contacts', {})

    # 회사 표기 통일 — 정규화 키 → 실제 표기(가장 많이 쓰인 표기)
    wb = openpyxl.load_workbook(XLSX, read_only=True, data_only=True)
    raw = []                      # (grp, company, name, title, dept, typ, hasMail)
    for ws in wb.worksheets:
        grp = GROUPS.get(ws.title)
        if not grp:
            continue
        rows = list(ws.iter_rows(values_only=True))
        hi = None
        for i, r in enumerate(rows[:8]):
            if any(str(x).strip() in ('법인명', '회사명') for x in r if x):
                hi = i
                break
        if hi is None:
            print('  헤더 없음 —', ws.title)
            continue
        head = [clean(x) for x in rows[hi]]
        idx = {h: k for k, h in enumerate(head)}
        ci = idx.get('법인명', idx.get('회사명'))
        ni, ti = idx.get('담당자'), idx.get('직함')
        di, ei, yi = idx.get('담당부서'), idx.get('이메일'), idx.get('Type')
        if ci is None or ni is None:
            print('  열 없음 —', ws.title)
            continue
        for r in rows[hi + 1:]:
            if not r:
                continue
            c = clean(r[ci]) if ci < len(r) else ''
            n = clean(r[ni]) if ni < len(r) else ''
            if not n or n in ('담당자',):
                continue
            t = clean(r[ti]) if ti is not None and ti < len(r) else ''
            dp = clean(r[di]) if di is not None and di < len(r) else ''
            ty = clean(r[yi]) if yi is not None and yi < len(r) else ''
            em = clean(r[ei]) if ei is not None and ei < len(r) else ''
            raw.append((grp, c or '미확인', n, t, dp, ty, '@' in em))

    # 회사 표기 결정
    cnt = collections.Counter(norm(c) for _, c, *_ in raw)
    display = {}
    for _, c, *_ in raw:
        k = norm(c)
        if k and k not in display:
            display[k] = c
    print('  원천 담당자', len(raw), '회사', len(display))

    # 이미 있는 운용사 표기와 맞추기 — 정규화 키가 같으면 기존 표기를 씁니다(두 벌 금지).
    for k in list(owners.keys()):
        nk = norm(k)
        if nk in display:
            if display[nk] != k:
                cnt[k] = cnt.get(k, 0) + cnt.pop(nk, 0)
            display[nk] = k

    added_owner = 0
    for nk, name in display.items():
        if nk in {norm(k) for k in owners}:
            continue
        owners[name] = {'label': name, 'kind': kind_of(name), 'note': SRC, 'grp': ''}
        added_owner += 1

    # 기존 운용사에 그룹 표시
    grp_by_norm = {}
    for grp, c, *_ in raw:
        grp_by_norm.setdefault(norm(c), grp)
    for k, v in owners.items():
        if isinstance(v, dict) and not v.get('grp'):
            v['grp'] = grp_by_norm.get(norm(k), '')

    # 컨택 병합 — 같은 회사·같은 이름은 한 명으로(부서·직함은 있는 값 유지, hasMail 은 OR)
    idxc = {}
    for k, arr in contacts.items():
        for c in arr:
            idxc[(norm(k), norm(c.get('n')))] = c
    added_ct = 0
    for grp, c, n, t, dp, ty, has in raw:
        key = (norm(c), norm(n))
        cur = idxc.get(key)
        if cur:
            if has and not cur.get('hasMail'):
                cur['hasMail'] = True
            if dp and not cur.get('dept'):
                cur['dept'] = dp
            if t and not cur.get('t'):
                cur['t'] = t
            if ty and not cur.get('typ'):
                cur['typ'] = ty
            continue
        name = display.get(norm(c), c)
        arr = contacts.setdefault(name, [])
        rec = {'n': n, 't': t, 'dept': dp, 'typ': ty, 'src': SRC, 'asof': ASOF, 'hasMail': bool(has)}
        arr.append(rec)
        idxc[key] = rec
        added_ct += 1

    m = d.setdefault('meta', {})
    m['counts'] = m.get('counts') or {}
    m['counts'].update({
        'owners': len([1 for v in owners.values() if isinstance(v, dict) and v.get('kind') in ('amc', 'trust', 'reit', 'pe', 'other')]),
        'ownersAll': len(owners),
        'contacts': sum(len(v) for v in contacts.values()),
        'ownersWithCt': sum(1 for v in contacts.values() if v),
        'rosterCompanies': len(display),
        'rosterContacts': len(raw),
    })
    m['roster'] = {'src': SRC, 'asof': ASOF, 'companies': len(display), 'contacts': len(raw)}

    out = '/* CM 데이터 보강 — 운용사 컨택(이메일·출처)·자본구조·조사분석·기업 자산 성격. scripts/build_cm_data.py 생성 */\n'
    out = '/* CM 데이터 — 운용사·회사 인덱스와 담당자(이름·직급·부서), 자본구조·조사분석. scripts/build_cm_data.py · build_cm_roster.py 생성 */\n'
    out += 'window.JKCM_DATA=' + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ';\n'

    # 원문(이메일·전화) 유입 검사 — 남아 있으면 쓰지 않고 멈춥니다.
    bad = MAIL_RE.findall(out)
    badp = PHONE_RE.findall(out)
    if bad or badp:
        print('⚠ 이메일·전화 원문이 결과에 남아 있습니다 — 쓰지 않고 멈춥니다. 예:', (bad + badp)[:3])
        return 1

    open(DATA, 'w', encoding='utf-8').write(out)
    print('  회사 추가', added_owner, '· 담당자 추가', added_ct)
    print('  owners', len(owners), '· contacts', sum(len(v) for v in contacts.values()))
    return 0


if __name__ == '__main__':
    sys.exit(main())
