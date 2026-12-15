#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""SI 1,088건 두 벌 → 한 벌로.

지금: 같은 기업이 두 파일에 있다.
  · assets/data.js  `si`  — 기업 레코드(이름·업종·보유부동산·비고 …)
  · assets/cm-data.js `si` — 그 레코드에서 다시 뽑은 '자산 성격'(re·basis·note·src) 인덱스
                             (scripts/build_cm_data.py 가 빌드 때 생성)

바꾼 뒤: 기업은 data.js `si` 한 벌에만 있고, 자산 성격은 그 레코드의 필드(reN·basisN·noteN·srcN)로
붙는다. cm-data.js 에서는 `si` 를 지운다(값은 그대로라 화면 표시는 바뀌지 않는다).

    python3 scripts/merge_si_index.py           # 적용
    python3 scripts/merge_si_index.py --check   # 검사만
"""
import json, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'assets/data.js')
CMD = os.path.join(ROOT, 'assets/cm-data.js')


def load(p, name):
    s = open(p, encoding='utf-8').read()
    i = s.index('window.' + name + '=')
    return s[:i + len('window.' + name + '=')], json.loads(s[i + len('window.' + name + '='):].rstrip().rstrip(';'))


def dump(head, obj, name):
    return head + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + ';\n'


def main():
    check = '--check' in sys.argv
    dh, D = load(DATA, 'JKCM')
    ch, X = load(CMD, 'JKCM_DATA')
    idx = X.get('si') or {}
    recs = {c['id']: c for c in D['si']}
    if not idx:
        print('cm-data.js 에 si 인덱스가 없습니다 — 이미 한 벌입니다.')
        return 0

    missing = [k for k in idx if k not in recs]
    if missing:
        print('data.js 에 없는 id', len(missing), missing[:5])
        return 1

    moved = 0
    asof = (X.get('meta') or {}).get('asOf') or ''
    src_fixed = '통합 물건 DB si 레코드(보유·임차 기술·비고) 기준 ' + asof
    for k, v in idx.items():
        c = recs[k]
        if v.get('re') or v.get('basis') or v.get('src'):
            c['reN'] = v.get('re') or []
            if v.get('basis'):
                c['basisN'] = v['basis']
            if v.get('note'):
                c['noteN'] = v['note']
            # src는 모든 레코드가 같은 문장(기준일만 다름) — 파일에 1,005번 쓰지 않고 화면에서 조립한다
            if v.get('src') and v['src'] != src_fixed:
                c['srcN'] = v['src']
            moved += 1

    # 검증 — 붙인 값으로 계산한 자산 성격이 원래 인덱스와 같은지
    def si_re_old(cid):
        x = idx.get(cid)
        if x and x.get('re'):
            return x['re'], x.get('basis') or '', x.get('src') or ''
        c = recs[cid]
        return c.get('re') or [], '', ''

    def si_re_new(cid):
        c = recs[cid]
        if c.get('reN'):
            return c['reN'], c.get('basisN') or '', c.get('srcN') or src_fixed
        return c.get('re') or [], '', ''

    diff = [k for k in idx if si_re_old(k) != si_re_new(k)]
    print('자산 성격 이식', moved, '건 · 표시값 불일치', len(diff), diff[:5])
    if diff:
        return 1

    del X['si']
    if check:
        print('검사만 — 파일은 그대로')
        return 0
    open(DATA, 'w', encoding='utf-8').write(dump(dh, D, 'JKCM'))
    open(CMD, 'w', encoding='utf-8').write(dump(ch, X, 'JKCM_DATA'))
    print('적용 완료 — data.js si 레코드에 reN/basisN/srcN 부착, cm-data.js si 삭제')
    return 0


if __name__ == '__main__':
    sys.exit(main())
