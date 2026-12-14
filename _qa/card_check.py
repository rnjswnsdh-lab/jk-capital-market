"""mapSideHTML 결과를 quickjs로 확인 — 데이터 127건 전부에 대해 HTML을 만들어 봅니다."""
import re, json, sys
import quickjs

ROOT = "/workspace/repos/jk-capital-market/"


def grab(src, name):
    """`function name(` 또는 `var name = function` 정의를 중괄호 균형으로 뽑습니다."""
    m = re.search(r"function\s+%s\(" % re.escape(name), src)
    if not m:
        m = re.search(r"var\s+%s\s*=\s*function" % re.escape(name), src)
    if not m:
        raise SystemExit("not found: " + name)
    i = src.index("{", m.start())
    depth = 0
    for j in range(i, len(src)):
        if src[j] == "{":
            depth += 1
        elif src[j] == "}":
            depth -= 1
            if depth == 0:
                return src[m.start():j + 1] + "\n"
    raise SystemExit("unbalanced: " + name)


app = open(ROOT + "assets/app.js", encoding="utf-8").read()
names = ["esc", "tag", "secTag", "zoneIsRegion", "zoneValOf", "ownLabel", "fmtMat",
         "assetX", "readAct", "actKey", "pinned", "mapStatus", "mapSideHTML"]
parts = [grab(app, n) for n in names]

bootstrap = r"""
var window = this.window = {};
var localStorage = { getItem: function () { return null; }, setItem: function () {} };
"""
libs = open(ROOT + "assets/data.js", encoding="utf-8").read() + "\n" + \
       open(ROOT + "assets/coords.js", encoding="utf-8").read() + "\n" + \
       open(ROOT + "assets/cm-data.js", encoding="utf-8").read()

head = r"""
var D = window.JKCM || {};
var PROPS = D.props || [];
var X = window.JKCM_DATA || {};
var XA = X.assets || {};
var STAGE_LABEL = { tf: '티저·마케팅', rfp: 'RFP·입찰', ex: '우협', spa: '매매계약', done: '종결' };
var CO = window.JKCM_COORDS || { rows: {} }, COR = CO.rows || {};
PROPS.forEach(function (p) { var c = COR[p.id]; if (!c) return; p.lat = c.lat; p.lng = c.lng; p.cg = c.g || '좌표 확인'; p.cp = c.p || ''; if (!p.where && c.a) p.where = c.a; });
var nf = { format: function (v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ','); } };
var num = function (v) { return (v === '' || v == null) ? '' : nf.format(Math.round(Number(v))); };
var col = { compare: function (a, b) { return String(a).localeCompare(String(b)); } };
var ST = { pin: {}, act: {} };
function save() {}
"""

ctx = quickjs.Context()
ctx.eval(bootstrap)
ctx.eval(libs)
ctx.eval(head + "\n" + "\n".join(parts))

out = ctx.eval("""
(function () {
  var res = [];
  PROPS.forEach(function (p) {
    var h = '';
    try { h = mapSideHTML(p); } catch (e) { h = 'ERR: ' + (e && e.message); }
    res.push({ id: p.id, name: p.name, html: h });
  });
  return JSON.stringify(res);
})()
""")
rows = json.loads(out)
bad = [r for r in rows if r["html"].startswith("ERR")]
print("total", len(rows), "errors", len(bad))
for r in bad[:5]:
    print(r)
# 통계: 줄 수, 미확보 노출, 평당가 계산 여부
import collections
lines = collections.Counter()
has_mibokpo = 0
no_money = 0
no_where = 0
for r in rows:
    h = r["html"]
    lines[h.count('class="mc-row"')] += 1
    if "미확보" in h:
        has_mibokpo += 1
    if 'class="mc-row"><span>금액</span>' not in h:
        no_money += 1
    if 'mc-where' not in h:
        no_where += 1
print("mc-row 개수 분포", dict(lines))
print("미확보 문자열 포함", has_mibokpo, "· 금액줄 없음", no_money, "· 위치 없음", no_where)
for r in rows[:3]:
    print("---", r["id"], r["name"])
    print(r["html"])
