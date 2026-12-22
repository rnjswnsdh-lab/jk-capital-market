#!/usr/bin/env python3
"""
원본 저장소(Jk-asset--map) → CM(jk-capital-market) 시장분석 동기화.

원본 shell.js 의 MK-MODULE 구간(시장분석 렌더 코드), shell.css 의 MK-CSS 구간,
market_dash_2026q3.js(공개 데이터)를 그대로 가져와 CM의 assets/market/ 한 벌을 만든다.

    python3 scripts/sync_from_market.py --source /path/to/Jk-asset--map
    python3 scripts/sync_from_market.py                # GitHub main 에서 직접 받기

원칙
 - 옮기는 코드는 손대지 않는다(구간 그대로). 그래서 원본이 바뀌면 이 스크립트만 돌리면 CM도 같아진다.
 - 거래사례(comps)에 들어갈 수 있는 키는 화이트리스트로 검사한다. 2026-12-22 지시로 매도인·매수인·
   매수자 유형·매각 구조·Cap rate·대출금리·임차인·임대료·관리비·NOC·보증금·렌트프리·비고를 공개한다
   (사내 원본 시트·공개 보도에서 확인된 값만; 없는 값은 미공개로 둔다). 화이트리스트 밖의 키가
   생기면 실패로 멈춘다. 사내 식별 표기 검사는 그대로 유지한다.
 - 결과는 assets/market/{market-analytics.js,market-analytics.css,market_dash_2026q3.js,market_report_2026q3.js,VERSION.json}
"""
import argparse, hashlib, json, os, re, subprocess, sys, urllib.request
from datetime import datetime, timezone

REPO = 'rnjswnsdh-lab/Jk-asset--map'
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUTDIR = os.path.join(ROOT, 'assets', 'market')

MODULE_VERSION = '1.1.0'
SCHEMA = 'mk-dash@1'

JS_BEGIN, JS_END = 'MK-MODULE:BEGIN', 'MK-MODULE:END'
CSS_BEGIN, CSS_END = 'MK-CSS:BEGIN', 'MK-CSS:END'

# 시장분석 데이터에 들어갈 수 있는 컴프 필드 — 이 밖의 키가 하나라도 있으면 실패.
# 2026-12-22 개정: 매도인·매수인·Cap·임대료·NOC·렌트프리·대출금리를 확인된 값 그대로 공개(지시).
COMP_ALLOWED = {'sector', 'name', 'region', 'sub', 'addr', 'py', 'sqm', 'price', 'ppp',
                'date', 'status', 'src', 'grade', 'url', 'built', 'extra',
                'seller', 'buyer', 'buyerType', 'structure', 'cap', 'capStab', 'loanRate',
                'tenant', 'rent', 'opex', 'noc', 'deposit', 'rentFree', 'note'}
# 공개 파일에 남으면 안 되는 표기(공개 페이지 NAI 이름·사내 식별 금지)
FORBIDDEN_TERMS = ['NAI Korea', 'NAI 내부', 'NAI 3Q', 'NAIKOREA', 'naikorea']

# 원본 shell.css 에서 같이 가져오는 공통 클래스(시장분석 화면이 쓰는 것만). 원문 그대로.
SHELL_BITS = """/* 원본 shell.css 발췌 — 시장분석 화면이 쓰는 공통 클래스(원문 그대로) */
.sh-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; margin: 4px 0 6px; }
.sh-table-wrap { overflow-x: auto; background: #fff; border: 1px solid var(--line-2, #eef2f7); border-radius: 11px; }
.sh-table { width: 100%; border-collapse: collapse; font-size: 12px; }
.sh-table th, .sh-table td { padding: 8px 10px; border-bottom: 1px solid #f1f5f9; text-align: right; white-space: nowrap; }
.sh-table th:first-child, .sh-table td:first-child { text-align: left; }
.sh-table thead th { background: #f8fafc; font-size: 11px; color: var(--muted, #64748b); font-weight: 700; }
.sh-h3 { margin: 20px 0 8px; font-size: 14px; font-weight: 800; color: var(--navy, #0b2a4a); }
.sh-tools-line { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 6px 0 10px; }
.sh-btn {
  border: 1px solid var(--line, #dde5ee); background: #fff; color: #334155;
  font-size: 12px; font-weight: 700; border-radius: 8px; padding: 6px 11px; cursor: pointer;
}
.sh-btn:hover { background: #f3f6fa; }
.sh-btn.primary { background: var(--navy, #0b2a4a); border-color: var(--navy, #0b2a4a); color: #fff; }
.sh-btn.primary:hover { background: #123a63; }
.sh-sub2 { font-size: 11px; color: #94a3b8; }
.sh-headlines { margin: 8px 0 14px; padding-left: 18px; }
.sh-headlines li { font-size: 12px; line-height: 1.7; color: #334155; }
"""


# 원본 코드·주석에 남은 브랜드 표기를 중립 표기로 바꿉니다. 화면·파일 어디에도 남기지 않는 규칙.
BRAND_REPL = [
    ('딜브릿지 시장분석·사례 대시보드', '시장분석·사례 대시보드'),
    ('딜브릿지 shell.js', '원본 shell.js'),
    ('딜브릿지 shell.css', '원본 shell.css'),
    ('딜브릿지 pageHead', '원본 pageHead'),
    ('딜브릿지의', '원본의'),
    ('딜브릿지', '통합'),
    ('dealbridge', 'market'),
    ('OAAB_MKT_DASH', 'JKCM_MKT_DASH'),
    # 원본이 읽는 리포트 전역 이름도 이 저장소 이름으로 바꿉니다(assets/market/market_report_2026q3.js 가
    # JKCM_MARKET_REPORT_2026Q3 를 정의). 이 매핑이 빠지면 동기화 뒤 시장분석 리포트 구간이 빈 화면이 됩니다.
    ('OAAB_MARKET_REPORT_2026Q3', 'JKCM_MARKET_REPORT_2026Q3'),
]

# 생성 파일이 읽어도 되는 전역(window.X) — 이 저장소가 app.html 에서 실제로 싣는 이름만.
ALLOWED_GLOBALS = {'JKCM_MKT_DASH', 'JKCM_MARKET_REPORT_2026Q3', 'MarketAnalytics'}

# 3Q 마켓 리포트(시장분석 표·문장이 들어 있는 공개 데이터)에만 더 걸리는 치환.
# 원본 파일의 서비스명·사내 표기를 캐피탈마켓 화면 표기로 바꿉니다(일반 BRAND_REPL보다 먼저 적용).
REPORT_REPL = [
    ('딜브릿지 2026 3Q 통합 마켓 리포트 데이터', '캐피탈마켓 2026 3Q 통합 마켓 리포트 데이터'),
    ('딜브릿지 · DEALBRIDGE', 'JK 캐피탈마켓 · 2026 3Q'),
    ('딜브릿지 자산 DB', '캐피탈마켓 자산 DB'),
    ('딜브릿지 rtms-002', '캐피탈마켓 rtms-002'),
    ('딜브릿지 추정', '캐피탈마켓 추정'),
    ('NAI Korea Research', '사내 리서치'),
    ('NAI 내부 자료', '사내 내부 자료'),
    ('NAI 내부', '사내 내부'),
    ('NAI 3Q 집계', '사내 3Q 집계'),
    ('NAI 3Q · CM', '3Q · CM'),
    ('NAI 중대형', '사내 중대형'),
    ('NAI 단일 수치', '단일 수치'),
    ('NAI·CBRE·세빌스', '사내·CBRE·세빌스'),
]


def scrub(text):
    for a, b in BRAND_REPL:
        text = text.replace(a, b)
    return text


def die(msg):
    print('[sync] 실패: ' + msg, file=sys.stderr)
    sys.exit(1)


def run(*cmd, cwd=None):
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if p.returncode != 0:
        die(' '.join(cmd) + '\n' + (p.stderr or '').strip())
    return p.stdout


def load_source(local, ref):
    """(files dict, commit, mode) — 로컬 저장소가 있으면 git show, 없으면 GitHub raw/API."""
    names = ['shell.js', 'shell.css', 'market_dash_2026q3.js', 'market_report_2026q3.js']
    if local:
        root = os.path.abspath(local)
        if not os.path.isdir(os.path.join(root, '.git')):
            die(f'--source 경로가 git 저장소가 아닙니다: {root}')
        commit = run('git', 'rev-parse', 'origin/' + ref, cwd=root).strip()
        files = {}
        for n in names:
            files[n] = run('git', 'show', f'origin/{ref}:{n}', cwd=root)
        return files, commit, 'local:' + root
    api = f'https://api.github.com/repos/{REPO}/commits/{ref}'
    with urllib.request.urlopen(api, timeout=30) as r:
        commit = json.load(r)['sha']
    files = {}
    for n in names:
        url = f'https://raw.githubusercontent.com/{REPO}/{ref}/{n}'
        with urllib.request.urlopen(url, timeout=30) as r:
            files[n] = r.read().decode('utf-8')
    return files, commit, 'github:' + REPO + '@' + ref


def slice_block(text, begin_tag, end_tag, name):
    """begin_tag 줄(주석 블록) 다음부터 end_tag 줄 앞까지."""
    lines = text.split('\n')
    bi = next((i for i, l in enumerate(lines) if begin_tag in l), None)
    ei = next((i for i, l in enumerate(lines) if i > (bi or 0) and end_tag in l), None)
    if bi is None or ei is None:
        die(f'{name}: {begin_tag}/{end_tag} 표지를 찾지 못했습니다 (원본 원본 형식 확인)')
    # begin 표지가 여러 줄 주석이면 주석이 닫힌 다음 줄부터 시작
    start = bi + 1
    probe = lines[bi]
    while '*/' not in probe and start < ei:
        probe += '\n' + lines[start]
        start += 1
    if '*/' not in probe:
        die(f'{name}: {begin_tag} 주석이 닫히지 않았습니다')
    return '\n'.join(lines[start:ei]).strip('\n')


def verify_data(js_text):
    """공개 데이터 안전 검사 — 컴프 키 화이트리스트 + 금지 표기."""
    m = re.search(r'window\.\w*MKT_DASH\s*=\s*(\{.*\})\s*;', js_text, re.S)
    if not m:
        die('market_dash_2026q3.js 에서 시장 데이터 객체(MKT_DASH)를 찾지 못했습니다')
    data = json.loads(m.group(1))
    sectors = data.get('sectors') or {}
    bad = {}
    comps = 0
    for k, s in sectors.items():
        for c in (s.get('comps') or []):
            comps += 1
            extra = set(c.keys()) - COMP_ALLOWED
            if extra:
                bad.setdefault(k, set()).update(extra)
    if bad:
        die('공개 데이터에 제한 항목으로 보이는 키가 있습니다: ' + json.dumps({k: sorted(v) for k, v in bad.items()}, ensure_ascii=False))
    low = js_text.lower()
    for t in FORBIDDEN_TERMS:
        if t.lower() in low:
            die(f'공개 데이터에 사내 식별 표기가 남아 있습니다: {t}')
    series = sum(len(s.get('series') or []) for s in sectors.values())
    return {'sectors': len(sectors), 'series': series, 'comps': comps,
            'asOf': (data.get('meta') or {}).get('asOf', '')}


def scrub_report(text):
    for a, b in REPORT_REPL:
        text = text.replace(a, b)
    return scrub(text)


def verify_report(js_text):
    """리포트 공개 데이터 안전 검사 — 사내 식별 표기·원본 서비스명·원본 전역 이름이 남으면 실패."""
    low = js_text.lower()
    for t in FORBIDDEN_TERMS:
        if t.lower() in low:
            die(f'리포트 데이터에 사내 식별 표기가 남아 있습니다: {t}')
    for t in ['OAAB_', '딜브릿지', 'dealbridge', 'DEALBRIDGE']:
        if t.lower() in low:
            die(f'리포트 데이터에 원본 서비스 표기가 남아 있습니다: {t}')
    if 'window.JKCM_MARKET_REPORT_2026Q3' not in js_text:
        die('리포트 데이터가 이 저장소 전역(JKCM_MARKET_REPORT_2026Q3)을 정의하지 않습니다')
    return js_text.count('"title"') and 'ok'


def build_js(block, meta):
    head = f"""/*! 시장분석 공통 모듈 — 자동 생성 파일입니다. 직접 고치지 마세요.
 *  원본  {REPO} {meta['ref']} @ {meta['commit'][:7]}  (shell.js {JS_BEGIN} 구간)
 *  생성  scripts/sync_market.sh  ·  모듈 {MODULE_VERSION}  ·  스키마 {SCHEMA}
 *  같은 원본이면 몇 번을 돌려도 같은 바이트가 나옵니다(생성 시각은 VERSION.json 에만 기록).
 */
(function (global) {{
  'use strict';
  var MK_HEAD = false;

  function esc(s) {{
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }}
  /* 원본 pageHead 자리 — head:true 로 부를 때만 머리말을 그립니다. */
  function pageHead(title, sub) {{
    if (!MK_HEAD) return '';
    return '<div class="mk-pagehead"><h1>' + esc(title) + '</h1><p>' + esc(sub) + '</p></div>';
  }}

  /* ↓↓↓ 원본 shell.js {JS_BEGIN} 구간 원문(수정 금지) ↓↓↓ */
{block}
  /* ↑↑↑ 원문 끝 ↑↑↑ */

  /* ── 모듈 API (CM·다른 화면이 쓰는 창구) ── */
  function mkData() {{ return global.JKCM_MKT_DASH || {{ sectors: {{}} }}; }}
  function latestOf(arr) {{
    var v = null, at = '';
    for (var i = (arr || []).length - 1; i >= 0; i--) {{
      if (typeof arr[i] === 'number' && isFinite(arr[i])) {{ v = arr[i]; return {{ v: v, i: i }}; }}
    }}
    return {{ v: null, i: -1 }};
  }}
  function summaries() {{
    var secs = mkData().sectors || {{}};
    return MK_SECTOR_ORDER.map(function (k) {{
      var s = secs[k] || {{}};
      var items = (s.series || []).map(function (se) {{
        var arr = (se.values || []).length ? (se.values[0] || []) : [];
        var hit = latestOf(arr);
        return {{
          k: se.label, basis: (se.keys && se.keys[0]) || '', v: hit.v,
          unit: se.unitShort || se.unit || '',
          d: hit.i >= 0 ? ((se.labels || [])[hit.i] || '') : '',
          grade: se.grade || '', asOf: se.asOf || '', src: se.src || ''
        }};
      }});
      return {{
        key: s.key || k, label: s.label || k, icon: s.icon || '',
        comps: (s.comps || []).length, seriesCount: (s.series || []).length,
        items: items, note: s.note || '',
        src: (items.length && items[0].src) || '', asOf: (items.length && items[0].asOf) || ''
      }};
    }});
  }}
  function counts() {{
    var s = summaries();
    return {{
      sectors: s.length,
      series: s.reduce(function (a, x) {{ return a + x.seriesCount; }}, 0),
      comps: s.reduce(function (a, x) {{ return a + x.comps; }}, 0)
    }};
  }}
  /* 원본의 '마켓 리포트 열기' 버튼은 CM에 그 화면이 없어 뺍니다. */
  function stripReportButton(html) {{
    return String(html).replace(/<button[^>]*data-go="report"[\\s\\S]*?<\\/button>/, '');
  }}
  var api = {{
    version: '{MODULE_VERSION}', schema: '{SCHEMA}',
    source: {{ repo: '{REPO}', ref: '{meta['ref']}', commit: '{meta['commit']}' }},
    meta: function () {{ return mkData().meta || {{}}; }},
    sectors: function () {{ return MK_SECTOR_ORDER.slice(); }},
    summaries: summaries,
    counts: counts,
    html: function (opts) {{
      MK_HEAD = !!(opts && opts.head);
      try {{ return stripReportButton(viewMarket()); }} finally {{ MK_HEAD = false; }}
    }},
    render: function (el, opts) {{
      if (el) el.innerHTML = api.html(opts);
      return el;
    }}
  }};
  global.MarketAnalytics = api;
}})(window);
"""
    return head


def build_css(css_block):
    return f"""/*! 시장분석 공통 모듈 스타일 — 자동 생성 파일입니다. 직접 고치지 마세요.
 *  원본  {REPO} shell.css {CSS_BEGIN} 구간 + shell.css 공통 클래스 발췌
 *  생성  scripts/sync_market.sh
 */
{css_block}

{SHELL_BITS}
/* 모듈 머리말(head:true 전용 — CM은 자체 머리말을 씁니다) */
.mk-pagehead {{ margin: 0 0 12px; }}
.mk-pagehead h1 {{ margin: 0; font-size: 22px; letter-spacing: -.02em; color: #0b2a4a; }}
.mk-pagehead p {{ margin: 4px 0 0; font-size: 12.5px; color: #64748b; }}
"""


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        h.update(f.read())
    return h.hexdigest()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--source', default='', help='원본 저장소 경로(없으면 GitHub main)')
    ap.add_argument('--ref', default='main')
    ap.add_argument('--check', action='store_true', help='파일을 쓰지 않고 검사만')
    a = ap.parse_args()

    files, commit, mode = load_source(a.source, a.ref)
    js_block = slice_block(files['shell.js'], JS_BEGIN, JS_END, 'shell.js')
    css_block = slice_block(files['shell.css'], CSS_BEGIN, CSS_END, 'shell.css')

    # 옮긴 코드가 바깥 함수를 더 쓰지 않는지 확인(원본가 새 의존성을 넣으면 여기서 걸린다)
    defined = set(re.findall(r'function\s+([A-Za-z_$][\w$]*)', js_block)) | set(re.findall(r'var\s+([A-Za-z_$][\w$]*)', js_block))
    used = set(re.findall(r'\b([A-Za-z_$][\w$]*)\s*\(', js_block))
    builtin = {'if', 'for', 'while', 'switch', 'catch', 'return', 'function', 'typeof', 'Number', 'String',
               'Math', 'Object', 'Array', 'JSON', 'parseInt', 'parseFloat', 'isFinite', 'encodeURIComponent'}
    external = sorted(u for u in used - defined - builtin if u in {'esc', 'pageHead', 'emptyBox', 'cnt', 'kpiCard', 'toast', 'CFG', 'st'})
    allowed_external = {'esc', 'pageHead'}
    unknown = [e for e in external if e not in allowed_external]
    if unknown:
        die('옮긴 시장분석 코드가 모듈에 없는 바깥 함수를 씁니다: ' + ', '.join(unknown) +
            ' — 원본 shell.js 쪽 구조가 바뀌었습니다. 모듈 어댑터를 함께 고쳐야 합니다.')

    data_meta = verify_data(files['market_dash_2026q3.js'])
    report_text = scrub_report(files['market_report_2026q3.js'])
    verify_report(report_text)

    # 원본이 새 전역을 읽기 시작하면 여기서 멈춥니다(치환 목록을 같이 고쳐야 한다는 뜻).
    stray = sorted(set(re.findall(r'window\.([A-Za-z_$][\w$]*)', scrub(js_block))) - ALLOWED_GLOBALS)
    if stray:
        die('옮긴 시장분석 코드가 이 저장소에 없는 전역을 읽습니다: ' + ', '.join(stray) +
            ' — scripts/sync_market.py 의 BRAND_REPL·ALLOWED_GLOBALS 를 함께 고쳐야 합니다.')

    meta = {'ref': a.ref, 'commit': commit,
            'generatedAt': datetime.now(timezone.utc).astimezone().strftime('%Y-%m-%d %H:%M:%S %z')}

    if a.check:
        print('[sync] 검사 통과 —', json.dumps(data_meta, ensure_ascii=False), 'external:', external,
              '| report', len(report_text), 'bytes')
        return

    os.makedirs(OUTDIR, exist_ok=True)
    paths = {
        'market-analytics.js': scrub(build_js(js_block, meta)),
        'market-analytics.css': scrub(build_css(css_block)),
        'market_dash_2026q3.js': scrub(files['market_dash_2026q3.js']),
        'market_report_2026q3.js': report_text,
    }
    for name, text in paths.items():
        with open(os.path.join(OUTDIR, name), 'w', encoding='utf-8') as f:
            f.write(text)

    version = {
        'module': 'market-analytics',
        'moduleVersion': MODULE_VERSION,
        'schema': SCHEMA,
        'source': {'repo': REPO, 'ref': a.ref, 'commit': commit, 'mode': mode,
                   'files': ['shell.js#' + JS_BEGIN, 'shell.css#' + CSS_BEGIN,
                             'market_dash_2026q3.js', 'market_report_2026q3.js']},
        'generatedAt': meta['generatedAt'],
        'data': data_meta,
        'files': {n: {'sha256': sha(os.path.join(OUTDIR, n)),
                      'bytes': os.path.getsize(os.path.join(OUTDIR, n))} for n in paths},
        'checks': {
            'compKeys': 'pass (화이트리스트: ' + ','.join(sorted(COMP_ALLOWED)) + ')',
            'forbiddenTerms': 'pass (' + ','.join(FORBIDDEN_TERMS) + ')',
            'externalCalls': external,
        },
    }
    with open(os.path.join(OUTDIR, 'VERSION.json'), 'w', encoding='utf-8') as f:
        json.dump(version, f, ensure_ascii=False, indent=2)
        f.write('\n')

    print('[sync] 완료 — 원본', REPO, a.ref, '@', commit[:7], '→ assets/market/')
    print('       데이터', json.dumps(data_meta, ensure_ascii=False))
    for n in list(paths) + ['VERSION.json']:
        print(f'       {n:28s} {os.path.getsize(os.path.join(OUTDIR, n)):>9,} bytes')


if __name__ == '__main__':
    main()
