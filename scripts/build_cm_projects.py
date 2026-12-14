#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""CM 프로젝트 스테이터스(On-going Deal) 파서 — 엑셀 → assets/cm-projects.js

원본:  Capital Markets Project Status_On-going Deal_261204-2.xlsx  (Deal Status 시트)
출력:  assets/cm-projects.js  (window.CM_PROJECTS)

규칙
  · 값은 원본 그대로 옮깁니다. 비어 있는 칸은 '' 로 두고, 화면에서 '미기재'로 보입니다.
  · 금액 칸(Asking Price·Unit Price·수수료·수수료율·Share)은 싣지 않습니다.
    (사업계획 탭에서 금액·수익 인식을 빼라는 지시 — 진행은 상태·날짜·건수만)
  · 물건 DB(assets/data.js)에 같은 물건이 있으면 assetId 로 연결합니다.
    이름이 같거나, 매도인이 같고 매각면적(평)이 1평 이내로 일치할 때만 붙입니다(추정 연결 금지).
  · 원본 경로만 바꿔 다시 돌리면 갱신됩니다. 사용자가 화면에서 고친 값은 이 파일이 아니라
    브라우저 저장(localStorage)에 있고, 화면이 '수정 우선'으로 병합합니다.

사용:  python3 scripts/build_cm_projects.py [원본.xlsx] [출력.js]
"""
import json
import os
import re
import sys
import warnings
from datetime import datetime

warnings.filterwarnings('ignore')

try:
    import openpyxl
except ImportError:
    sys.exit('openpyxl 필요: pip install openpyxl')

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
    '/workspace/downloads', 'Capital Markets Project Status_On-going Deal_261204-2.xlsx')
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'assets', 'cm-projects.js')
DATA = os.path.join(ROOT, 'assets', 'data.js')

# 원본 헤더 → 우리 필드. 여기 없는 열(금액·수수료)은 읽지 않습니다.
COLMAP = {
    'No.': 'no',
    '프로젝트': 'name',
    '매도인': 'seller',
    '주소(도로명)': 'road',
    '주소(지번)': 'jibun',
    '주용도': 'use',
    '진행상황': 'status',
    '매각면적(㎡)': 'areaM2',
    '매각면적(평)': 'areaPyeong',
    'RFP 배포일': 'rfp',
    '입찰일': 'bid',
    'Closing Date': 'closing',
}
# Status 열은 이름이 겹치므로(금액 계산용 Status 열과 같은 이름) 손대지 않고,
# 상세 메모는 16번째 열(P)에서 직접 읽습니다 — 헤더가 'Status' 인 첫 열은 메모입니다.
NOTE_COL = 16  # 1-based

MONEY_HINT = re.compile(r'Price|수수료|Share|금액|단가')


def cell_text(v):
    if v is None:
        return ''
    if isinstance(v, datetime):
        return v.strftime('%Y-%m-%d')
    if isinstance(v, float):
        if abs(v - round(v)) < 1e-9:
            return str(int(round(v)))
        return ('%.2f' % v).rstrip('0').rstrip('.')
    if isinstance(v, int):
        return str(v)
    s = str(v).replace('\r\n', '\n').replace('\r', '\n').strip()
    return s


def find_header(ws):
    for r in range(1, min(ws.max_row, 12) + 1):
        vals = [cell_text(c) for c in next(ws.iter_rows(min_row=r, max_row=r, values_only=True))]
        if '프로젝트' in vals and '매도인' in vals:
            return r, vals
    raise SystemExit('헤더 행을 찾지 못했습니다(프로젝트·매도인 열 필요)')


def load_assets():
    if not os.path.exists(DATA):
        return []
    s = open(DATA, encoding='utf-8').read()
    m = re.search(r'window\.JKCM\s*=', s)
    if not m:
        return []
    body = s[m.end():].strip()
    body = body.rstrip(';')
    try:
        d = json.loads(body)
    except Exception:
        return []
    return d.get('assets') or []


def norm(s):
    return re.sub(r'[\s()（）·ㆍ.,\-\[\]]+', '', str(s or '')).lower()


def norm_owner(s):
    s = re.sub(r'\(.*?\)', '', str(s or ''))
    s = s.split('·')[0]
    return norm(s)


def match_asset(row, assets):
    """이름 일치 → (매도인 일치 + 면적 1평 이내) 순으로만 연결."""
    n = norm(row.get('name'))
    for a in assets:
        if norm(a.get('name')) == n:
            return a.get('id'), '이름 일치'
    try:
        pj = float(row.get('areaPyeong') or 0)
    except ValueError:
        pj = 0
    if pj:
        for a in assets:
            try:
                ar = float(a.get('area') or 0)
            except (TypeError, ValueError):
                ar = 0
            if not ar:
                continue
            if norm_owner(a.get('owner')) == norm_owner(row.get('seller')) and abs(ar - pj) <= 1:
                return a.get('id'), '매도인 일치 · 매각면적 %s평 일치' % cell_text(ar)
    return '', ''


def read_index(wb):
    if 'Index' not in wb.sheetnames:
        return {'statuses': [], 'uses': []}
    ws = wb['Index']
    st, use = [], []
    for r in ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=5, values_only=True):
        b = cell_text(r[1]) if len(r) > 1 else ''
        e = cell_text(r[4]) if len(r) > 4 else ''
        if b and b not in st:
            st.append(b)
        if e and e not in use:
            use.append(e)
    return {'statuses': st, 'uses': use}


def main():
    if not os.path.exists(SRC):
        sys.exit('원본 없음: ' + SRC)
    wb = openpyxl.load_workbook(SRC, data_only=True)
    ws = wb['Deal Status'] if 'Deal Status' in wb.sheetnames else wb.worksheets[0]
    hrow, hvals = find_header(ws)
    cols = {}
    for i, h in enumerate(hvals, start=1):
        key = COLMAP.get(h)
        if key and key not in cols:
            cols[key] = i

    # 기준일 — 2행의 Update Date 오른쪽 칸
    asof = ''
    for r in ws.iter_rows(min_row=1, max_row=hrow, max_col=8, values_only=True):
        for i, c in enumerate(r):
            if cell_text(c) == 'Update Date':
                nxt = [cell_text(x) for x in r[i + 1:i + 3] if cell_text(x)]
                if nxt:
                    asof = nxt[0]
    assets = load_assets()
    rows = []
    for r in ws.iter_rows(min_row=hrow + 1, max_row=ws.max_row, values_only=True):
        def g(key):
            i = cols.get(key)
            return cell_text(r[i - 1]) if i and i - 1 < len(r) else ''
        name = g('name')
        if not name:
            continue
        rec = {k: g(k) for k in COLMAP.values()}
        rec['note'] = cell_text(r[NOTE_COL - 1]) if len(r) >= NOTE_COL else ''
        rec['upd'] = asof
        aid, why = match_asset(rec, assets)
        rec['assetId'], rec['assetWhy'] = aid, why
        rec['key'] = 'pj-' + re.sub(r'[^0-9a-z가-힣]+', '-', str(rec.get('no') or len(rows) + 1)) + '-' + \
            re.sub(r'\s+', '', name)
        rows.append(rec)

    idx = read_index(wb)
    out = {
        'meta': {
            'asOf': asof,
            'title': 'Capital Markets Project Status — On-going Deal',
            'src': os.path.basename(SRC),
            'srcPath': SRC,
            'sheet': ws.title,
            'headerRow': hrow,
            'count': len(rows),
            'note': '원본 엑셀 값 그대로입니다. 금액·수수료 칸은 싣지 않았습니다.',
        },
        'index': idx,
        'projects': rows,
    }
    js = ('/* CM 프로젝트 스테이터스(On-going Deal) — %s 생성.\n'
          '   원본: %s (%s 시트, 헤더 %d행) · 금액·수수료 칸 제외. 스크립트: scripts/build_cm_projects.py */\n'
          'window.CM_PROJECTS=%s;\n') % (datetime.now().strftime('%Y-%m-%d %H:%M'), os.path.basename(SRC),
                                          ws.title, hrow, json.dumps(out, ensure_ascii=False, separators=(',', ':')))
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write(js)
    print('OK %s — %d건 → %s' % (os.path.basename(SRC), len(rows), os.path.relpath(OUT, ROOT)))
    for r in rows:
        print('  %-3s %-22s %-14s %-12s %-10s %8s평 %-11s %-11s %s' % (
            r['no'], r['name'], r['seller'], r['use'], r['status'], r['areaPyeong'],
            r['rfp'], r['bid'], (r['assetId'] + ' / ' + r['assetWhy']) if r['assetId'] else '-'))


if __name__ == '__main__':
    main()
