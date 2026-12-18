#!/usr/bin/env python3
"""
원본(Jk-asset--map) advisordata.js → CM(jk-capital-market) data.js 보강.

    python3 scripts/build_data.py --source ../Jk-asset--map

무엇을 하는가
 - advisordata.js 의 expectedDeals(75건)·deals(76건)를 **정적 스냅샷**으로 data.js 에 넣는다
   (`expected`, `deals` 키). 실행 시점의 원본 API 를 부르지 않는다.
 - 두 스냅샷과 기존 `assets`(22건)를 합쳐 `props`(물건 모집단)를 만든다. 중복은 asset_id →
   이름 순으로 제거한다. 물건 탭·물류/호텔/DC 탭·운용사 화면이 모두 `props` 한 벌을 쓴다.
 - 용도는 오피스·물류·호텔·데이터센터·골프 다섯 가지다. 개발부지·리테일·기업 M&A 는 물건이
   아니라서 넣지 않는다.

공개 저장소에 넣으면 안 되는 값 (스크립트가 걸러내고, 남으면 실패로 멈춘다)
 - 매도인·매수인 실명 연계, 개별 Cap rate, NOC, 렌트프리, 대출금리, 연락처(전화·이메일), 공급단가.
   → expected 의 `cap`(차입액·금리·LTV 주석)은 통째로 버리고, 자산 `cap` 은 금리 문구만 지운다.

운영사명 정리 규칙 (owner → owner)
 - 원문 표기에서 **대표 운용사 하나**만 남긴다.
   ① 첫 괄호 앞까지 자른다 — "유진자산운용(매도 측) · 펀드 AMC 케이클라비스(CM DB)" → 유진자산운용,
      "신한리츠운용(신한서부티엔디리츠)" → 신한리츠운용, "액티스(Actis) 개발" → 액티스
   ② 법인 표기 ㈜ 를 지운다 — "㈜유니골프앤리조트" → 유니골프앤리조트
   ③ 끝의 " 개발" 을 지운다.
   괄호 안은 펀드명·수탁사·지분율·매도측 표기라서 뺀다. 원문은 ownerRaw 에 그대로 남긴다.
"""
import argparse, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = os.path.join(ROOT, 'assets', 'data.js')

SEC = {'office': '오피스', 'logistics': '물류', 'hotel': '호텔', 'dc': '데이터센터', 'golf': '골프'}
ZONES = ['CBD', 'GBD', 'YBD', 'BBD']
QUARTERS = ['2027 1Q', '2027 2Q', '2027 3Q', '2027 4Q']
# 공개 저장소 금지 표기 — 스냅샷에 남아 있으면 실패
FORBIDDEN = [r'@[\w.-]+\.\w+', r'0\d{1,2}-\d{3,4}-\d{4}', r'대출\s*금리', r'Cap\s*[Rr]ate', r'\bNOC\b', r'렌트\s*프리', r'렌트프리']



# 화면·파일 어디에도 브랜드 표기를 남기지 않는다(중립 플랫폼 규칙). 빌드 결과에 한 번 더 건다.
BRAND_REPL = [('딜브릿지 자산 DB', '자산 DB'), ('딜브릿지', '통합'), ('dealbridge', 'market'),
              ('NAI Korea', '당사'), ('NAI', '당사')]


def scrub(text):
    for a, b in BRAND_REPL:
        text = text.replace(a, b)
    return text


def load_data():
    s = open(DATA, encoding='utf-8').read()
    m = re.match(r'window\.JKCM=(.*);?\s*$', s, re.S)
    return json.loads(m.group(1).rstrip().rstrip(';'))


def load_advisordata(path):
    sys.path.insert(0, HERE)
    from js2json import conv  # noqa
    s = open(path, encoding='utf-8').read()
    s = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
    body = s[s.index('{'):].rstrip()
    if body.endswith(';'):
        body = body[:-1]
    return json.loads(conv(body))


def norm_owner(s):
    if not s:
        return '미확인'
    s = re.split(r'\s*[\(\（]', str(s).strip())[0]
    s = s.replace('㈜', '').strip()
    s = re.sub(r'\s*개발$', '', s)
    s = s.replace('·', ' ').strip()
    return s or '미확인'


def parse_area(s):
    """원문 크기 표기에서 평 단위 숫자 하나를 뽑는다. '2만204평' 같은 만 표기와 ㎡ 환산을 처리."""
    if s is None:
        return None
    s = str(s)
    # 만 표기 ("2만204평", "4만3,081㎡") 를 먼저 처리한다 — 뒤에 붙은 조각만 읽으면 규모를 놓친다
    for unit, div in (('평', 1.0), ('㎡', 3.305785)):
        ms = re.findall(r'(\d+(?:\.\d+)?)\s*만\s*([\d,]*(?:\.\d+)?)?\s*' + unit, s)
        if ms:
            tot = 0.0
            for man, rest in ms:
                tot += float(man) * 10000 + (float(rest.replace(',', '')) if rest else 0)
            return int(round(tot / div))
    cands = [float(x.replace(',', '')) for x in re.findall(r'([\d,]+(?:\.\d+)?)\s*평', s)]
    if cands:
        return int(round(max(cands)))
    m2 = [float(x.replace(',', '')) for x in re.findall(r'([\d,]+(?:\.\d+)?)\s*(?:㎡|m2|제곱미터)', s)]
    if m2:
        return int(round(max(m2) / 3.305785))
    return None


def quarter_of(mat):
    s = str(mat or '')
    m = re.search(r'2027\s*[.\-]?\s*([1-4])\s*Q', s)
    if m:
        return '2027 %sQ' % m.group(1)
    m = re.search(r'\b27\s*[.\-]\s*([1-4])\s*Q', s)
    if m:
        return '2027 %sQ' % m.group(1)
    return '미정·기타'


def zone_of(sector, region):
    # 권역은 오피스 기준으로 매기지만, 호텔·물류·DC·골프도 원문이 CBD·GBD 등이면 그대로 쓴다
    if region in ZONES:
        return region
    return '기타'


def adv_ids(row):
    out = []
    for a in (row.get('advisors') or []):
        if isinstance(a, dict):
            a = a.get('id') or a.get('name')
        if a:
            out.append(a)
    return out


def strip_rate(txt):
    """자본구조 문구에서 금리만 지운다. 에쿼티·대출액·LTV·만기는 남긴다."""
    if not txt:
        return txt
    parts = [p for p in str(txt).split('·')]
    keep = []
    for p in parts:
        t = p.strip()
        if not t:
            continue
        if re.search(r'금리|올인코스트|CD\s*91|bp', t) and not re.search(r'LTV', t):
            continue
        keep.append(p)
    return '·'.join(keep).strip(' ·')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--source', default=os.path.join(os.path.dirname(ROOT), 'Jk-asset--map'))
    a = ap.parse_args()
    adv = load_advisordata(os.path.join(a.source, 'advisordata.js'))
    d = load_data()

    expected, deals, props = [], [], []
    by_id, by_name = {}, {}

    def add_prop(p):
        key = p['id']
        if key in by_id:
            return by_id[key]
        if p['name'] in by_name:
            return by_name[p['name']]
        props.append(p)
        by_id[key] = p
        by_name[p['name']] = p
        return p

    # ① expected — 만기·매각 예상 물건
    for r in adv['expectedDeals']:
        sec = SEC.get(r.get('sector'))
        if not sec:
            continue
        row = {
            'id': r.get('asset_id') or ('exp-' + r['id']),
            'ref': r['id'], 'source': 'expected',
            'name': r['name'], 'sec': sec,
            'region': r.get('region', ''), 'where': r.get('where', ''),
            'size': r.get('size', ''), 'area': parse_area(r.get('size')),
            'ownerRaw': r.get('owner', ''), 'owner': norm_owner(r.get('owner')),
            'value': r.get('value'), 'basis': r.get('basis', ''),
            'mat': r.get('mat', ''), 'matType': r.get('matType', ''),
            'q': quarter_of(r.get('mat')),
            'zone': zone_of(r.get('sector'), r.get('region')),
            'status': r.get('status', ''), 'conf': r.get('conf', ''),
            'gap': bool(r.get('gap')), 'prep': r.get('prep', ''), 'src': r.get('src', ''),
            'deal': r.get('deal') or '',
            'advs': adv_ids(r), 'stage': r.get('stage') or '',
            'advNote': r.get('advNote') or '', 'advUnconfirmed': bool(r.get('advUnconfirmed')),
        }
        expected.append(row)
        add_prop(dict(row))

    # ② deals — 자문사 딜. 매도인 실명은 옮기지 않고, 운용사일 때만 운영사로 쓴다.
    #    expected 행이 같은 딜(deal id)로 연결돼 있으면 새 물건을 만들지 않고 진행 정보만 붙인다.
    by_deal = {p['deal']: p for p in props if p.get('deal')}
    for r in adv['deals']:
        sec = SEC.get(r.get('sector'))
        if not sec:
            continue
        seller = r.get('seller') or ''
        is_amc = bool(re.search(r'(자산운용|투자운용|자산신탁|리츠운용|투자자산운용|신탁)$', norm_owner(seller)))
        row = {
            'id': r.get('asset_id') or ('deal-' + r['id']),
            'ref': r['id'], 'source': 'deals',
            'name': r['name'], 'sec': sec,
            'region': r.get('region', ''), 'where': r.get('where', ''),
            'size': r.get('size', ''), 'area': parse_area(r.get('size')),
            'ownerRaw': seller if is_amc else '', 'owner': norm_owner(seller) if is_amc else '미확인',
            'value': r.get('val'), 'basis': '거론가' if r.get('est') else '보도 금액',
            'mat': '', 'matType': '', 'q': '미정·기타',
            'zone': zone_of(r.get('sector'), r.get('region')),
            'status': {'tf': '티저·마케팅', 'rfp': 'RFP·입찰', 'ex': '우협', 'spa': '매매계약', 'done': '종결'}.get(r.get('stage'), r.get('stage', '')),
            'conf': '', 'gap': False, 'prep': r.get('point', ''), 'src': r.get('src', ''),
            'deal': r['id'], 'advs': adv_ids(r), 'stage': r.get('stage', ''),
            'price': r.get('price', ''), 'bid': (r.get('bid') or {}).get('when') or '',
            'advNote': r.get('advNote') or '', 'advUnconfirmed': bool(r.get('advUnconfirmed')),
        }
        deals.append(row)
        same = by_deal.get(r['id'])
        if same is None:
            # expected 행에 deal 연결이 없어도 asset_id·이름이 같으면 새 props 만들지 않고 진행 정보만 붙인다
            same = by_id.get(row['id']) or by_name.get(row['name'])
        if same is not None:
            if row['advs'] or not same.get('advs'):
                same['advs'] = row['advs']
            if row['stage']:
                same['stage'] = row['stage']
            same['advNote'] = row.get('advNote') or same.get('advNote') or ''
            same['advUnconfirmed'] = bool(row.get('advUnconfirmed') or same.get('advUnconfirmed'))
            same['price'] = same.get('price') or row['price']
            same['prep'] = same.get('prep') or row['prep']
            same['deal'] = same.get('deal') or row['deal']
            continue
        add_prop(dict(row))

    # ③ 기존 assets — 매도 접점·자본구조·DB 기록을 덧붙인다
    for x in d['assets']:
        sec = x.get('sec')
        if sec not in ('오피스', '물류', '호텔', '데이터센터', '골프'):
            continue
        p = by_id.get(x['id']) or by_name.get(x['name'])
        if p:
            p['mk'] = x.get('mk')
            p['contact'] = x.get('contact') == 'yes'
            p['why'] = x.get('why', '')
            p['note'] = x.get('note', '')
            p['det'] = x.get('det', '')
            p['buy'] = x.get('buy')
            p['buyAt'] = x.get('buyAt', '')
            p['price'] = p.get('price') or x.get('price', '')
            p['lease'] = x.get('lease', '')
            p['area'] = p.get('area') or x.get('area')
            if x.get('cap'):
                p['cap'] = {'txt': strip_rate(x['cap'].get('txt')), 'conf': x['cap'].get('conf', ''), 'src': x['cap'].get('src', '')}
            if x.get('proj'):
                p['proj'] = x['proj']
            if x.get('src'):
                p['src'] = (p.get('src') + ' · ' + x['src']) if p.get('src') and x['src'] not in p.get('src', '') else p.get('src') or x['src']
            continue
        row = {
            'id': x['id'], 'ref': x['id'], 'source': 'assets',
            'name': x['name'], 'sec': sec,
            'region': x.get('region', ''), 'where': x.get('note', ''),
            'size': x.get('scale', ''), 'area': x.get('area'),
            'ownerRaw': x.get('owner', ''), 'owner': norm_owner(x.get('owner')),
            'value': x.get('buy') or None, 'basis': '매입가' if x.get('buy') else '',
            'mat': x.get('mat', ''), 'matType': x.get('msch', ''),
            'q': quarter_of(x.get('mat')),
            'zone': zone_of(sec, x.get('region')),
            'status': x.get('status', ''), 'conf': '',
            'gap': False, 'prep': '', 'src': x.get('src', ''),
            'deal': (x.get('proj') or {}).get('deal', ''),
            'mk': x.get('mk'), 'contact': x.get('contact') == 'yes', 'why': x.get('why', ''),
            'note': x.get('note', ''), 'det': x.get('det', ''), 'buy': x.get('buy'),
            'buyAt': x.get('buyAt', ''), 'price': x.get('price', ''), 'lease': x.get('lease', ''),
            'proj': x.get('proj'),
        }
        if x.get('cap'):
            row['cap'] = {'txt': strip_rate(x['cap'].get('txt')), 'conf': x['cap'].get('conf', ''), 'src': x['cap'].get('src', '')}
        add_prop(row)

    # 기본값 정리 + 검사
    bad = []
    for p in props:
        p.setdefault('advs', [])
        p.setdefault('stage', '')
        p.setdefault('mk', None)
        p.setdefault('contact', False)
        for k, v in list(p.items()):
            if isinstance(v, str):
                for pat in FORBIDDEN:
                    if re.search(pat, v):
                        bad.append((p['name'], k, v[:120]))
    if bad:
        print('공개 금지 표기 발견 — 중단')
        for b in bad[:20]:
            print(' ', b)
        return 1

    # 기존 자산 행의 자본구조 문구에서도 금리를 지운다(공개 저장소 규칙).
    for x in d['assets']:
        if x.get('cap') and x['cap'].get('txt'):
            x['cap']['txt'] = strip_rate(x['cap']['txt'])

    d['expected'] = expected
    d['deals'] = deals
    d['advisors'] = adv['advisors']
    d['props'] = props

    # ④ 자문사별 매각 자문 진행현황 — advisordata.js 의 전체 딜(5개 물건 섹터 밖 개발부지·리테일 포함) 기준
    board = {}
    for a0 in (adv.get('advisors') or []):
        board[a0['id']] = {
            'id': a0['id'], 'name': a0.get('short') or a0.get('name'), 'full': a0.get('name'),
            'total': 0, 'live': 0, 'stages': {'tf': 0, 'rfp': 0, 'ex': 0, 'spa': 0, 'done': 0}, 'sectors': set(),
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
                b['sectors'].add(r['sector'])
    rows = [b for b in board.values() if b['total'] > 0]
    rows.sort(key=lambda b: (-b['live'], -b['total']))
    d['advisorBoard'] = [{
        'id': b['id'], 'name': b['name'], 'full': b['full'], 'total': b['total'], 'live': b['live'],
        'stages': b['stages'], 'sectors': sorted(b['sectors']),
    } for b in rows]
    d['meta']['advisorAsOf'] = adv.get('asOf') or ''
    d['meta']['advisorDeals'] = len(adv.get('deals') or [])
    d['meta']['advisorAssignments'] = sum(b['total'] for b in rows)
    d.setdefault('meta', {})['propsAsOf'] = adv.get('asOf') or adv['expectedMeta'].get('asOf')
    d['meta']['propsNote'] = adv['expectedMeta'].get('note', '')

    out = scrub('window.JKCM=' + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ';\n')
    open(DATA, 'w', encoding='utf-8').write(out)
    print('props %d (expected %d, deals %d, assets %d)' % (len(props), len(expected), len(deals), len(d['assets'])))
    for sec in ('오피스', '물류', '호텔', '데이터센터', '골프'):
        print(' ', sec, sum(1 for p in props if p['sec'] == sec))
    print('  owners', len({p['owner'] for p in props}))
    return 0


if __name__ == '__main__':
    sys.exit(main())
