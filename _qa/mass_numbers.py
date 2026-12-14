"""개략설계 모듈 숫자 대조 — 딜브릿지 원본과 CM 이식본에 같은 조건을 넣고 결과를 비교합니다."""
import json
import quickjs

STUB = r"""
var window = this.window = {};
var document = {
  readyState: 'loading',
  addEventListener: function () {}, removeEventListener: function () {},
  createElement: function () { return { style: {}, classList: { add: function () {}, remove: function () {}, contains: function () { return false; } }, setAttribute: function () {}, appendChild: function () {} }; },
  getElementById: function () { return null; },
  querySelector: function () { return null; },
  querySelectorAll: function () { return []; },
  body: { classList: { add: function () {}, remove: function () {}, contains: function () { return false; } }, appendChild: function () {} }
};
var navigator = { clipboard: null, userAgent: 'node' };
var localStorage = { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} };
var location = { hash: '', href: 'https://example.com/' };
function getComputedStyle() { return { fontFamily: 'system-ui' }; }
var setTimeout = function () { return 0; };
var clearTimeout = function () {};
var console = { log: function () {} };
window.localStorage = localStorage;
"""

INPUT = {
    "siteM2": 13338 * 3.305785, "siteW": 210, "siteD": 210, "basement": 0,
    "zone": "custom", "far": 600, "bcr": 60, "use": "office", "unit": "py",
    "eff": 65, "fh": 4, "tr": 0.62, "donation": 0, "hotelGrade": 4,
    "roof": "mech",
}

CALL = """
(function () {
  var inp = %s;
  var d = window.NAI_MASS.calc(inp);
  var keys = ['buildM2','aboveGfa','totalGfa','aboveFloors','effArea','parkSlots','bcr','far','fh','eff'];
  var out = {};
  keys.forEach(function (k) { out[k] = d[k]; });
  out.rooms = d.rooms || 0;
  out.levels = (d.levels || []).length;
  return JSON.stringify(out);
})()
""" % json.dumps(INPUT)


def run(path):
    ctx = quickjs.Context()
    ctx.eval(STUB)
    ctx.eval(open(path, encoding="utf-8").read())
    return json.loads(ctx.eval(CALL))


a = run("/workspace/repos/Jk-asset--map/mass_study.js")
b = run("/workspace/repos/jk-capital-market/assets/dev/mass_study.js")
print("딜브릿지 :", json.dumps(a, ensure_ascii=False, sort_keys=True))
print("CM       :", json.dumps(b, ensure_ascii=False, sort_keys=True))
print("같은가   :", a == b)
