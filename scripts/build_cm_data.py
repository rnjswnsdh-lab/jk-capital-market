#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CM 데이터 보강 — 운용사 인덱스·컨택(이메일)·자본구조·조사분석 이식.

원천
  · 비공개 Google 시트 「NAI Korea 통합 물건 DB (2026.11)」
    id 15Uj21xebFdcnvlRK9dZYCFq7fsD70YCXmWepSzOtPX4
      - assets 탭 : facts 열의 `CM·…` 라벨(자본구조·대상·근거), 자본구조·매입가·만기
      - remember_contacts 탭 : 리멤버 명함첩(name, company, dept, title, email …)
      - investors 탭 : 통합 DB 투자자(name·company·email)
  · 이 저장소 assets/data.js (물건 props · 운용사 owners) · assets/owner-contacts.js

산출
  assets/cm-data.js — window.JKCM_DATA
    meta        기준일·출처·건수
    owners      운용사 인덱스(구분: amc / pe / reit / trust / asset / spc / multi / unknown)
    ownerOf     물건의 owner 원문 → 운용사 키 배열(복수 표기는 분해)
    contacts    운용사별 컨택(이름·직급·부서·이메일·출처·기준일)
    assets      물건별 자본구조·CM 조사분석(facts)
    siAlias     중복 기업 레코드 별칭
    (기업 자산 성격 re는 data.js 의 기업 레코드에 reN·basisN·noteN 으로 붙습니다 — 두 벌 금지)

원칙
  · 값을 만들어 넣지 않습니다. 명함첩에 없는 이메일은 만들지 않고 '미보유'로 둡니다.
  · 자본구조·분석은 시트에 적힌 값만 옮기고 등급(A/B/C/X)과 출처를 함께 싣습니다.
"""
import json, re, sys, os, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.environ.get('CM_WORK', '/workspace/work')
ASOF = '2026-12-15'


def load_json(p):
    s = open(p, encoding='utf-8').read()
    i = s.index('{')
    return json.loads(s[i:].rstrip().rstrip(';'))


def rows_from_envelope(p):
    d = json.loads(open(p, encoding='utf-8').read())
    return d['data']['values']


def nz(s):
    """회사명·이름 비교용 정규화 — 공백·(주)·㈜·기호 제거."""
    s = str(s or '')
    s = s.replace('(주)', '').replace('㈜', '').replace('주식회사', '')
    return re.sub(r'[\s·\-_,.\[\]()\'"“”]', '', s)


# ────────────────────────────── 원천 읽기 ──────────────────────────────
D = load_json(os.path.join(ROOT, 'assets/data.js'))
OC = load_json(os.path.join(ROOT, 'assets/owner-contacts.js'))
PROPS = D['props']

sheet = json.load(open(os.path.join(WORK, 'assets_rows.json'), encoding='utf-8'))
sheet_rows = list(sheet.values())
sheet_by_id = {r['id']: r for r in sheet_rows}

remember = json.load(open(os.path.join(WORK, 'remember.json'), encoding='utf-8'))
REM = [v for v in remember.values() if v.get('name')]

inv = []
INV_DIR = os.path.join(WORK, 'investors.json')
if os.path.exists(INV_DIR):
    inv = json.load(open(INV_DIR, encoding='utf-8'))

# ──────────────────────────── 운용사 인덱스 ────────────────────────────
ASSET_NAME = re.compile(r'(CC$|컨트리클럽|골프클럽|에스파크|호텔\s*\d+\s*호|리조트$)')


def classify(name, raw=''):
    """운용사 카드로 만들 수 있는 값인지 판정. 근거는 이름·원문 표기뿐입니다."""
    n = str(name or '').strip()
    if not n or n == '미확인':
        return 'unknown', '소유주 미기재 — 원문에 운용사가 없습니다'
    if '·' in n or '매도 측' in n:
        return 'multi', '복수 표기 — 실제 운용사로 분해해 연결했습니다'
    if '자산운용' in n or '투자운용' in n:
        return 'amc', ''
    if '자산신탁' in n or n.endswith('신탁'):
        return 'trust', ''
    if '리츠' in n:
        return 'reit', ''
    if '증권' in n and '신탁' in n:
        return 'trust', ''
    if '와이드크릭' in n or '안젤로고든' in n:
        return 'multi', '복수 표기(JV) — 실제 운용사로 분해가 필요합니다'
    if ASSET_NAME.search(n):
        return 'asset', '자산명·운영사 표기 — 운용사 카드로 만들지 않습니다'
    if n in ('액티스',):
        return 'pe', '해외 PE(Actis) — 운용사 아님, 투자자로 둡니다'
    return 'other', '회사명은 확인되나 운용사 구분 미확인'


MULTI_MAP = {
    '유진자산운용(매도 측) · 펀드 AMC 케이클라비스자산운용(CM DB)':
        ['유진자산운용', '케이클라비스자산운용'],
    'TPG안젤로고든 와이드크릭': [],
}

raw_owners = []
for p in PROPS:
    o = str(p.get('owner') or '미확인')
    if o not in raw_owners:
        raw_owners.append(o)
for x in D['owners']:
    if x['n'] not in raw_owners:
        raw_owners.append(x['n'])
for k in OC['owners']:
    if k not in raw_owners:
        raw_owners.append(k)

owners = {}
ownerOf = {}
for raw in raw_owners:
    kind, note = classify(raw)
    keys = []
    if kind == 'multi':
        keys = MULTI_MAP.get(raw, [])
        for k in keys:
            if k not in owners:
                owners[k] = {'label': k, 'kind': 'amc', 'note': '복수 표기에서 분해'}
    elif kind in ('amc', 'trust', 'reit', 'pe', 'other'):
        keys = [raw]
    ownerOf[raw] = {'keys': keys, 'kind': kind, 'note': note}
    if kind in ('amc', 'trust', 'reit', 'pe', 'other') and raw not in owners:
        owners[raw] = {'label': raw, 'kind': kind, 'note': note}
    if kind in ('asset', 'spc', 'unknown', 'multi') and raw not in owners:
        owners[raw] = {'label': raw, 'kind': kind, 'note': note}

# 기존 담당자 명부 (data.js owners[].cts + owner-contacts.js)
base_cts = {}
for o in D['owners']:
    key = o['n']
    if key in MULTI_MAP:
        key = MULTI_MAP[key][0]
    base_cts.setdefault(key, []).extend(o.get('cts') or [])
for k, v in OC['owners'].items():
    base_cts.setdefault(k, []).extend(v.get('cts') or [])

# 리멤버 명함첩 회사 인덱스
rem_by_company = {}
for r in REM:
    c = r.get('company', '').strip()
    if c:
        rem_by_company.setdefault(nz(c), []).append(r)
inv_by_company = {}
for r in inv:
    c = str(r.get('company') or '').strip()
    if c:
        inv_by_company.setdefault(nz(c), []).append(r)

contacts = {}
for key, meta in owners.items():
    if meta['kind'] not in ('amc', 'trust', 'reit', 'pe', 'other'):
        continue
    k = nz(key)
    out, seen = [], set()

    def push(n, t, dept, mail, typ, src, asof, book=''):
        nm = str(n or '').strip()
        if not nm:
            return
        sig = (nz(nm), str(mail or '').lower())
        if sig in seen:
            return
        seen.add(sig)
        out.append({'n': nm, 't': t or '', 'dept': dept or '', 'mail': mail or '',
                    'typ': typ or '', 'src': src, 'asof': asof, 'book': book})

    rems = rem_by_company.get(k, [])
    for c in base_cts.get(key, []):
        mail = ''
        for r in rems:
            if nz(r.get('name')) == nz(c.get('n')) and '@' in (r.get('email') or ''):
                mail = r['email'].strip()
                push(c.get('n'), c.get('t'), c.get('dept'), mail, c.get('typ'),
                     '리멤버 명함첩(통합 DB)', r.get('registered') or ASOF, r.get('book', ''))
                break
        else:
            push(c.get('n'), c.get('t'), c.get('dept'), '', c.get('typ'),
                 'CM 공용폴더 마케팅리스트 261126', '2026-11-26')
    for r in rems:
        if '@' not in (r.get('email') or ''):
            continue
        push(r.get('name'), r.get('title'), r.get('dept'), r['email'].strip(), '',
             '리멤버 명함첩(통합 DB)', r.get('registered') or ASOF, r.get('book', ''))
    for r in inv_by_company.get(k, []):
        mail = str(r.get('email') or '').strip()
        if '@' not in mail:
            continue
        push(r.get('contact'), r.get('title'), '', mail, '',
             '통합 DB investors', '2026-11-22')
    contacts[key] = out

# ─────────────────────── 물건 ↔ 시트 자산 연결 ───────────────────────
FACT_WANT = [
    'CM·대상', 'CM·기준', 'CM·시점', 'CM·근거', 'CM·갱신', 'CM·주력', 'CM·권역', 'CM·용도',
    'CM·지구', 'CM·법정용적률', 'CM·대지', 'CM·용적률', 'CM·상태', 'CM·메모',
    '자본구조', '자본구조 신뢰도', '자본구조 출처',
    '매입가', '매입가/추정가', '매입시기', '매입/준공 시기', '매입 Cap Rate',
    '펀드/임대 만기', '펀드/대출 만기', '만기 표시', '만기 연도', '펀드/리츠',
    '임대기간/WALE', '객실수', '성급', '실거래(5년)', '연면적', '대지면적', '용적률',
    '용도지역', '화주 확인 센터수', '운영사/임차조건', '최근 기사', '거래상태',
]
NAME_BY_ID = {}


def find_sheet_row(p):
    r = sheet_by_id.get(p['id'].lower())
    if r:
        return r
    pn = nz(p['name'])
    for s in sheet_rows:
        sn = nz(s['name'])
        if len(sn) >= 5 and (sn in pn or pn in sn):
            return s
    return None


def parse_cap(d):
    """자본구조 문장에서 LTV·금리·만기·대주를 뽑습니다(문장에 적힌 값만)."""
    txt = d.get('자본구조', '')
    out = {'txt': txt, 'grade': d.get('자본구조 신뢰도', ''), 'src': d.get('자본구조 출처', '')}
    def grab(pat):
        m = re.search(pat, txt)
        return m.group(1).strip() if m else ''
    out['ltv'] = grab(r'LTV\s*([0-9.]+\s*%?[^·]*)')
    out['rate'] = grab(r'금리\s*([0-9.]+\s*%?[^·]*)')
    out['mat'] = grab(r'만기\s*([^·]+)') or d.get('펀드/임대 만기', '') or d.get('펀드/대출 만기', '')
    out['lender'] = grab(r'대주\s*([^·]+)')
    out['loan'] = grab(r'대출\s*([^·]+)')
    out['equity'] = grab(r'에쿼티\s*([^·]+)')
    return out


assets_out, link_stat = {}, {'id': 0, 'name': 0, 'none': 0}
for p in PROPS:
    s = find_sheet_row(p)
    if not s:
        link_stat['none'] += 1
        continue
    link_stat['id' if s['id'] == p['id'].lower() else 'name'] += 1
    NAME_BY_ID[p['id']] = s['id']
    try:
        arr = json.loads(s['facts'])
    except Exception:
        arr = []
    d = {a.get('label'): a.get('value') for a in arr if a.get('label')}
    facts = [{'l': k, 'v': str(d[k])[:600]} for k in FACT_WANT if d.get(k)]
    rec = {'sheetId': s['id'], 'facts': facts,
           'sheetOwner': s['owner_amc'], 'maturity': s['maturity_schedule'],
           'price': s['price_info'], 'status': s['status']}
    if d.get('자본구조'):
        rec['cap'] = parse_cap(d)
    if any(k.startswith('CM·') for k in d):
        rec['cm'] = {k[3:]: str(d[k]) for k in d if k.startswith('CM·')}
    assets_out[p['id']] = rec

# ─────────────────────── 기업(si) 자산 성격 재정리 ───────────────────────
# `cat` 은 영업 대상 분류(물류 화주 TFT / SI)로만 두고, 자산 성격 `re` 는
# 기업 레코드에 적힌 근거(보유 부동산 case · note · 사업 내용)에서 다시 뽑습니다.
TYPE_RULES = [
    ('물류센터', r'물류센터|물류창고|허브터미널|메가허브|풀필먼트|배송센터|물류단지|창고|센터\b.*물류|저온'),
    ('사옥·오피스', r'사옥|본사|오피스|빌딩|타워'),
    ('공장·생산시설', r'공장|생산시설|플랜트|제조시설|조선소|제철소'),
    ('연구소·R&D', r'연구소|R&D|기술센터|연구원'),
    ('데이터센터', r'데이터센터|IDC|전산센터|DC\b'),
    ('매장·리테일', r'매장|점포|리테일|백화점|마트|아울렛|쇼핑몰|편의점'),
    ('호텔·숙박', r'호텔|리조트|콘도'),
    ('개발부지', r'개발부지|나대지|토지|유휴부지|부지'),
]
si = D['si']
by_name = {}
for c in si:
    by_name.setdefault(nz(c['name']), []).append(c)

# 같은 회사 중복 레코드 — 필드가 가장 많이 찬 건을 대표로 두고 나머지는 별칭으로
alias = {}
dup_report = []
# 물류 자회사·계열사는 별개 회사이므로 이름이 다르면 합치지 않습니다.
for key, group in by_name.items():
    if len(group) < 2:
        continue
    group = sorted(group, key=lambda c: (-(len(c.get('case') or '')), -(len(c.get('note') or '')), c['id']))
    main = group[0]
    merged_cases = []
    for g in group[1:]:
        alias[g['id']] = main['id']
        for f in ('case', 'note'):
            v = (g.get(f) or '').strip()
            if v and v not in merged_cases:
                merged_cases.append(v)
    if merged_cases:
        main = dict(main)
        main['case'] = '; '.join([x for x in [main.get('case')] if x] + merged_cases)[:900]
        si[si.index(group[0])] = main
    dup_report.append({'name': main['name'], 'main': main['id'],
                       'merged': [g['id'] for g in group[1:]]})

si_types = {}
for c in si:
    src_txt = ' '.join([str(c.get('case') or ''), str(c.get('note') or ''), str(c.get('role') or '')])
    types, basis = [], []
    for label, pat in TYPE_RULES:
        m = re.search(pat, src_txt)
        if m:
            types.append(label)
            basis.append(m.group(0))
    own = str(c.get('own') or '')
    if not types:
        si_types[c['id']] = {'re': [], 'basis': '', 'note': '물류 외 자산 미확인 — 자산 리스트 확인 전'}
    else:
        si_types[c['id']] = {
            're': types,
            'basis': ' · '.join(sorted(set(basis)))[:120],
            'note': ('자가' if own.startswith('자가') else ('임차' if own.startswith('임차') else '')),
            'src': '통합 물건 DB si 레코드(보유·임차 기술·비고) 기준 ' + ASOF,
        }

# ────────────────────────────── 산출 ──────────────────────────────
owner_contacts_n = sum(len(v) for v in contacts.values())
mail_n = sum(1 for v in contacts.values() for c in v if '@' in c['mail'])
owners_with_ct = sum(1 for v in contacts.values() if v)
owners_with_mail = sum(1 for v in contacts.values() if any('@' in c['mail'] for c in v))

out = {
    'meta': {
        'asOf': ASOF,
        'src': 'NAI Korea 통합 물건 DB(비공개 시트) · 리멤버 명함첩 · CM 공용폴더 마케팅리스트 261126',
        'link': link_stat,
        'counts': {
            'owners': len([1 for v in owners.values() if v['kind'] in ('amc', 'trust', 'reit', 'pe', 'other')]),
            'ownersAll': len(owners),
            'contacts': owner_contacts_n,
            'mail': mail_n,
            'ownersWithCt': owners_with_ct,
            'ownersWithMail': owners_with_mail,
            'assetsCap': sum(1 for v in assets_out.values() if v.get('cap')),
            'assetsCm': sum(1 for v in assets_out.values() if v.get('cm')),
            'assetsLinked': len(assets_out),
            'siTyped': sum(1 for v in si_types.values() if v['re']),
            'siUntyped': sum(1 for v in si_types.values() if not v['re']),
            'siMerged': len(dup_report),
        },
        'dupReport': dup_report[:40],
    },
    'owners': owners,
    'ownerOf': ownerOf,
    'contacts': contacts,
    'assets': assets_out,
    'siAlias': alias,
}

# 기업 자산 성격은 data.js 의 기업 레코드에 붙입니다 — cm-data.js 와 두 벌로 두지 않습니다.
#   (2026-12-15 정리: 같은 1,088건이 두 파일에 있어 한쪽만 고치면 어긋났음)
recs = {c['id']: c for c in D['si']}
for k, v in si_types.items():
    c = recs.get(k)
    if not c:
        continue
    if v.get('re') or v.get('basis') or v.get('src'):
        c['reN'] = v.get('re') or []
        if v.get('basis'):
            c['basisN'] = v['basis']
        if v.get('note'):
            c['noteN'] = v['note']
# src 문장은 모든 레코드가 같아(기준일만 다름) 화면에서 meta.asOf 로 조립합니다 — 파일에 반복해 쓰지 않습니다.
data_js = 'window.JKCM=' + json.dumps(D, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(ROOT, 'assets/data.js'), 'w', encoding='utf-8').write(data_js)
js = '/* CM 데이터 보강 — 운용사 컨택(이메일·출처)·자본구조·조사분석·기업 자산 성격. scripts/build_cm_data.py 생성 */\n'
js += 'window.JKCM_DATA=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(os.path.join(ROOT, 'assets/cm-data.js'), 'w', encoding='utf-8').write(js)
print(json.dumps(out['meta'], ensure_ascii=False, indent=1)[:3000])
