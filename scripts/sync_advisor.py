#!/usr/bin/env python3
"""자문사 진행현황 동기화 — deals → props 미러 + advisorBoard 재집계·검증.

왜 만들었나 (2026-12-24)
 - 일일 갱신(📰 세 사이트 아티클·자문사 현황 일일 갱신)이 `deals` 와 `advisorBoard` 만 고치고
   `props`(자문사 탭 상세 목록 `advisorsView()` 가 읽는 배열)를 갱신하지 않아, 화성 JW물류센터
   (`log-028`)가 `deals` 에는 `advs:["kpmg","uyuni"]` 로 들어갔는데 `props` 에는 `advs:[]` 로
   남아 우유니·삼정KPMG 상세 목록에서 빠졌다. 같은 원인으로 3건(이레빌딩·액티스 DC 패키지·
   뉴블랑 센트럴 명동)이 더 어긋나 있었다.

하는 일 (기본은 쓰기, `--check` 는 검사만)
 1) props 미러 — `deals` 와 같은 딜(id → deal → name 순으로 대조)에서 자문사 정보
    (`advs`·`stage`·`advNote`·`advUnconfirmed`)가 어긋난 행만 deals 최신 값으로 맞춘다
    (그 행의 `status`·`bid` 도 함께). 자문사가 선정돼 deals 의 advNote 가 비면 props 에 남은
    옛 '미확인·선정 예정' advNote 는 지운다. 어긋나지 않은 다른 행의 bid·status 는 건드리지 않는다.
 2) advisorBoard 재집계 — `--adv-source ../Jk-asset--map/advisordata.js` 를 주면 딜브릿지 원본
    (오피스·물류·호텔·DC·골프 5개 섹터 밖 개발부지·리테일·기업 M&A 포함, 102건) 기준으로
    advisorBoard 와 meta.advisorDeals·advisorAssignments·advisorAsOf 를 다시 계산한다.
    build_data.py ④ 와 같은 규칙이다. 표시명(name·full)은 CM `advisors` 목록(중립 표기 —
    NAI Korea → 당사)을 우선한다. 기존 board 배열 순서는 그대로 두고 새 자문사만 뒤에 붙인다
    (화면은 렌더 때 live 내림차순·total 내림차순으로 정렬한다).
 3) 전수 검증 — board 합계 == meta.advisorAssignments, board id 가 advisors 에 존재,
    props 가 deals 와 어긋나는 자문사·단계 0건. 하나라도 어긋나면 종료코드 1.

사용
    python3 scripts/sync_advisor.py --adv-source ../Jk-asset--map/advisordata.js
    python3 scripts/sync_advisor.py --check --adv-source ../Jk-asset--map/advisordata.js
"""
import argparse
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = os.path.join(ROOT, 'assets', 'data.js')
STAGES = ['tf', 'rfp', 'ex', 'spa', 'done']
# 화면 표기 기준(오피스 등 5개 섹터). advisordata.js 의 sector 코드 그대로 쓴다.


def load_data(path=DATA):
    s = open(path, encoding='utf-8').read()
    m = re.match(r'window\.JKCM=(.*)$', s, re.S)
    return json.loads(m.group(1))


def dump_data(d, path=DATA):
    out = 'window.JKCM=' + json.dumps(d, ensure_ascii=False, separators=(',', ':'))
    open(path, 'w', encoding='utf-8').write(out)


def load_advisordata(path):
    sys.path.insert(0, HERE)
    from js2json import conv  # noqa
    s = open(path, encoding='utf-8').read()
    s = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
    body = s[s.index('{'):].rstrip()
    if body.endswith(';'):
        body = body[:-1]
    return json.loads(conv(body))


def adv_ids(row):
    out = []
    for a in (row.get('advisors') or []):
        if isinstance(a, dict):
            a = a.get('id') or a.get('name')
        if a:
            out.append(a)
    return out


# ── 1) props 미러 ──────────────────────────────────────────────────────────
def sync_props(d):
    props, deals = d.get('props') or [], d.get('deals') or []
    by_id = {p['id']: p for p in props if p.get('id')}
    by_deal = {p.get('deal'): p for p in props if p.get('deal')}
    by_name = {p['name']: p for p in props if p.get('name')}
    changes = []
    for r in deals:
        p = by_id.get(r.get('id')) or by_deal.get(r.get('ref')) or by_name.get(r.get('name'))
        if p is None:
            continue
        r_advs = r.get('advs') or []
        cand = []
        # advs — deals 에 자문사가 있으면 우선, 없으면 기존 유지(빈 배열이면 그대로)
        if r_advs or not (p.get('advs') or []):
            if (p.get('advs') or []) != list(r_advs):
                cand.append(('advs', p.get('advs'), list(r_advs)))
        # stage
        if r.get('stage') and p.get('stage') != r.get('stage'):
            cand.append(('stage', p.get('stage'), r.get('stage')))
        # advNote — deals 값이 있으면 덮고, 자문사가 선정됐는데 deals advNote 가 비면
        #           옛 '미확인·선정 예정' 문구를 지운다.
        if r.get('advNote'):
            if (p.get('advNote') or '') != r.get('advNote'):
                cand.append(('advNote', (p.get('advNote') or '')[:40], r.get('advNote')[:40]))
        elif r_advs and (p.get('advNote') or ''):
            cand.append(('advNote', (p.get('advNote') or '')[:40], ''))
        # advUnconfirmed
        if bool(r.get('advUnconfirmed')) and not p.get('advUnconfirmed'):
            cand.append(('advUnconfirmed', p.get('advUnconfirmed'), True))
        if not cand:
            continue
        # 자문사 정보가 어긋난 행만 deals 최신 값으로 맞춘다(다른 행의 bid·status 는 건드리지 않음)
        before = list(cand)
        for k in ('advs', 'stage', 'advNote', 'advUnconfirmed'):
            for c in cand:
                if c[0] == k:
                    p[k] = c[2]
        if r.get('status') and ('stage' in [c[0] for c in cand]):
            before.append(('status', p.get('status'), r.get('status')))
            p['status'] = r.get('status')
        if r.get('bid') and (p.get('bid') or '') != r.get('bid'):
            before.append(('bid', (p.get('bid') or '')[:40], r.get('bid')[:40]))
            p['bid'] = r.get('bid')
        if not p.get('deal') and r.get('deal'):
            p['deal'] = r.get('deal')
        changes.append((p['id'], p['name'], before))
    return changes


# ── 2) advisorBoard 재집계 ─────────────────────────────────────────────────
def recompute_board(d, adv):
    board = {}
    # 표시명은 CM 의 advisors 목록(중립 표기 — 예: NAI Korea → 당사)을 우선한다.
    cm_adv = {a['id']: a for a in (d.get('advisors') or [])}
    for a0 in (adv.get('advisors') or []):
        c = cm_adv.get(a0['id']) or a0
        board[a0['id']] = {
            'id': a0['id'], 'name': c.get('short') or c.get('name') or a0.get('short') or a0.get('name'),
            'full': c.get('name') or a0.get('name'),
            'total': 0, 'live': 0, 'stages': {s: 0 for s in STAGES}, 'sectors': set(),
        }
    for cid, c in cm_adv.items():
        if cid not in board:
            board[cid] = {
                'id': cid, 'name': c.get('short') or c.get('name'), 'full': c.get('name'),
                'total': 0, 'live': 0, 'stages': {s: 0 for s in STAGES}, 'sectors': set(),
            }
    for r in adv.get('deals') or []:
        for aid in adv_ids(r):
            b = board.get(aid)
            if b is None:
                continue
            b['total'] += 1
            st = r.get('stage') or ''
            if st in b['stages']:
                b['stages'][st] += 1
            if st != 'done':
                b['live'] += 1
            if r.get('sector'):
                b['sectors'].add(r.get('sector'))
    new_rows = {}
    for b in board.values():
        if b['total'] <= 0:
            continue
        new_rows[b['id']] = {
            'id': b['id'], 'name': b['name'], 'full': b['full'], 'total': b['total'], 'live': b['live'],
            'stages': b['stages'], 'sectors': sorted(b['sectors']),
        }
    # 기존 배열 순서 유지, 새 자문사만 뒤에 붙임
    old = d.get('advisorBoard') or []
    rows, seen = [], set()
    for o in old:
        n = new_rows.get(o['id'])
        if n is not None:
            rows.append(n)
            seen.add(o['id'])
    for aid, n in sorted(new_rows.items(), key=lambda kv: (-kv[1]['live'], -kv[1]['total'], kv[0])):
        if aid not in seen:
            rows.append(n)
    d['advisorBoard'] = rows
    d.setdefault('meta', {})
    d['meta']['advisorAsOf'] = adv.get('asOf') or ''
    d['meta']['advisorDeals'] = len(adv.get('deals') or [])
    d['meta']['advisorAssignments'] = sum(b['total'] for b in rows)
    return rows


def summarize_board(d):
    return {b['id']: (b['total'], b['live'], b['stages'], b['sectors']) for b in d.get('advisorBoard') or []}


# ── 3) 검증 ────────────────────────────────────────────────────────────────
def validate(d, adv=None):
    errs, warns = [], []
    meta = d.get('meta') or {}
    board = d.get('advisorBoard') or []
    ads = {a['id'] for a in (d.get('advisors') or [])}
    total = sum(b['total'] for b in board)
    if total != meta.get('advisorAssignments'):
        errs.append('board 합계 %d != meta.advisorAssignments %s' % (total, meta.get('advisorAssignments')))
    for b in board:
        if b['id'] not in ads:
            errs.append('board id %s 가 advisors 목록에 없음' % b['id'])
        if sum(b['stages'].values()) != b['total']:
            errs.append('%s stages 합 %d != total %d' % (b['id'], sum(b['stages'].values()), b['total']))
        if b['live'] != b['total'] - b['stages'].get('done', 0):
            errs.append('%s live %d != total-done' % (b['id'], b['live']))
    if adv is not None:
        if meta.get('advisorDeals') != len(adv.get('deals') or []):
            errs.append('meta.advisorDeals %s != 원본 딜 %d' % (meta.get('advisorDeals'), len(adv.get('deals') or [])))
        # board 값이 원본 재집계와 같은지
        ref = {}
        for r in adv.get('deals') or []:
            for aid in adv_ids(r):
                e = ref.setdefault(aid, {'total': 0, 'live': 0, 'stages': {s: 0 for s in STAGES}, 'sectors': set()})
                e['total'] += 1
                st = r.get('stage') or ''
                if st in e['stages']:
                    e['stages'][st] += 1
                if st != 'done':
                    e['live'] += 1
                if r.get('sector'):
                    e['sectors'].add(r.get('sector'))
        for b in board:
            e = ref.get(b['id'])
            if e is None:
                errs.append('board %s 가 원본에 없음' % b['id']); continue
            if (b['total'], b['live'], b['stages'], b['sectors']) != (e['total'], e['live'], e['stages'], sorted(e['sectors'])):
                errs.append('board %s 값이 원본과 다름: %s vs %s' % (b['id'], (b['total'], b['live'], b['stages'], b['sectors']), (e['total'], e['live'], e['stages'], sorted(e['sectors']))))
        for aid in ref:
            if aid not in {b['id'] for b in board}:
                errs.append('원본 자문사 %s 가 board 에 없음' % aid)
    # props ↔ deals 미러 검증
    props, deals = d.get('props') or [], d.get('deals') or []
    by_id = {p['id']: p for p in props if p.get('id')}
    by_deal = {p.get('deal'): p for p in props if p.get('deal')}
    by_name = {p['name']: p for p in props if p.get('name')}
    for r in deals:
        p = by_id.get(r.get('id')) or by_deal.get(r.get('ref')) or by_name.get(r.get('name'))
        if p is None:
            warns.append('deals %s(%s) 에 대응하는 props 없음' % (r.get('id'), r.get('name')))
            continue
        ra = r.get('advs') or []
        if ra and (p.get('advs') or []) != ra:
            errs.append('props %s advs %s != deals %s' % (p['id'], p.get('advs'), ra))
        if r.get('stage') and p.get('stage') != r.get('stage'):
            errs.append('props %s stage %s != deals %s' % (p['id'], p.get('stage'), r.get('stage')))
    # props advs id 가 advisors 에 있는지
    for p in props:
        for a in (p.get('advs') or []):
            if a not in ads:
                errs.append('props %s 자문사 id %s 가 advisors 목록에 없음' % (p['id'], a))
    return errs, warns


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--adv-source', default='', help='딜브릿지 advisordata.js 경로(있으면 advisorBoard 재집계)')
    ap.add_argument('--check', action='store_true', help='쓰지 않고 검사만')
    args = ap.parse_args()

    d = load_data()
    adv = load_advisordata(os.path.expanduser(args.adv_source)) if args.adv_source else None
    before_board = summarize_board(d)

    if not args.check:
        changes = sync_props(d)
        for pid, name, cs in changes:
            print('[props]', pid, name)
            for k, a, b in cs:
                print('   ', k, ':', a, '→', b)
        if not changes:
            print('[props] 변경 없음')
        if adv is not None:
            recompute_board(d, adv)

    errs, warns = validate(d, adv)
    after_board = summarize_board(d)
    if before_board != after_board:
        print('[board] 바뀐 자문사:')
        for k in sorted(set(before_board) | set(after_board)):
            if before_board.get(k) != after_board.get(k):
                print('   ', k, before_board.get(k), '→', after_board.get(k))
    else:
        print('[board] 변동 없음 (합계 %d · meta.advisorAssignments %s · advisorDeals %s)' % (
            sum(b['total'] for b in d['advisorBoard']), d['meta'].get('advisorAssignments'), d['meta'].get('advisorDeals')))
    for b in d['advisorBoard']:
        print('  %-10s total %2d live %2d stages %s sectors %s' % (b['id'], b['total'], b['live'], b['stages'], ','.join(b['sectors'])))
    for w in warns:
        print('[warn]', w)
    for e in errs:
        print('[ERROR]', e)

    if args.check:
        return 1 if errs else 0
    if errs:
        print('검증 실패 — 저장하지 않음')
        return 1
    dump_data(d)
    print('saved', DATA)
    return 0


if __name__ == '__main__':
    sys.exit(main())
