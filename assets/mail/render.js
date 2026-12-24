/* NAI Korea 메일 템플릿 렌더러 (브라우저용, render.py 와 동일 문법)
 *   {{KEY}}                  값 치환 (HTML 이스케이프)
 *   {{#LIST}}...{{/LIST}}    배열이면 항목마다 반복, dict/truthy 스칼라면 한 번
 *   {{^KEY}}...{{/KEY}}      값이 없거나 falsy 일 때만
 *   {{a.b}}                  중첩 키
 * 사용: NAIMailTemplates.render(templateHtml, data)
 */
(function (root) {
  'use strict';
  var TOKEN = /\{\{\s*([#^/]?)\s*([A-Za-z0-9_.]+)\s*\}\}/g;

  function parse(src) {
    var stack = [[]], pos = 0, m, node, children;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(src)) !== null) {
      if (m.index > pos) stack[stack.length - 1].push(src.slice(pos, m.index));
      var sigil = m[1], name = m[2];
      if (sigil === '#' || sigil === '^') {
        node = { type: sigil === '#' ? 'section' : 'inverted', name: name, children: [] };
        stack[stack.length - 1].push(node);
        stack.push(node.children);
      } else if (sigil === '/') {
        if (stack.length === 1) throw new Error('닫는 태그가 더 많습니다: {{/' + name + '}}');
        stack.pop();
      } else {
        stack[stack.length - 1].push({ type: 'var', name: name });
      }
      pos = m.index + m[0].length;
    }
    if (pos < src.length) stack[stack.length - 1].push(src.slice(pos));
    if (stack.length !== 1) throw new Error('닫히지 않은 섹션이 있습니다');
    return stack[0];
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function lookup(ctx, name) {
    if (name === '.') return ctx.length ? ctx[ctx.length - 1] : undefined;
    var parts = name.split('.');
    for (var i = ctx.length - 1; i >= 0; i--) {
      var d = ctx[i];
      if (d && typeof d === 'object' && parts[0] in d) {
        var v = d[parts[0]];
        for (var k = 1; k < parts.length; k++) {
          if (v && typeof v === 'object' && parts[k] in v) v = v[parts[k]];
          else return undefined;
        }
        return v;
      }
    }
    return undefined;
  }

  function truthy(v) {
    if (v === undefined || v === null || v === false || v === '') return false;
    if (Array.isArray(v)) return v.length > 0;
    if (typeof v === 'object') return Object.keys(v).length > 0;
    return true;
  }

  function walk(nodes, ctx, out) {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (typeof n === 'string') { out.push(n); continue; }
      if (n.type === 'var') { out.push(esc(lookup(ctx, n.name))); continue; }
      var v = lookup(ctx, n.name);
      if (n.type === 'section') {
        if (Array.isArray(v)) {
          for (var j = 0; j < v.length; j++) {
            ctx.push(v[j] && typeof v[j] === 'object' ? v[j] : { '.': v[j] });
            walk(n.children, ctx, out);
            ctx.pop();
          }
        } else if (v && typeof v === 'object') {
          ctx.push(v); walk(n.children, ctx, out); ctx.pop();
        } else if (truthy(v)) {
          walk(n.children, ctx, out);
        }
      } else if (n.type === 'inverted') {
        if (!truthy(v)) walk(n.children, ctx, out);
      }
    }
    return out;
  }

  function render(html, data) {
    return walk(parse(String(html)), [data || {}], []).join('');
  }

  root.NAIMailTemplates = { render: render };
  if (typeof module !== 'undefined' && module.exports) module.exports = { render: render };
})(typeof window !== 'undefined' ? window : globalThis);
