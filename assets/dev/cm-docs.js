/* 자료 만들기 — 물건 DB에서 티저·IM 요약을 자동으로 뽑습니다.
   값·등급·미확보 규칙은 doc-spec.js 한 곳에서 만들고, 여기서는 화면·파일 출력만 합니다.
   파일: Word(.docx) 는 이 브라우저에서 바로, PDF 는 인쇄 창에서 'PDF로 저장',
   제안서(.pptx) 는 같은 파이프라인(scripts/docgen.py)으로 만듭니다. */
(function () {
  if (!window.JKCM_DOC) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  var GCLS = { '확정': 'g-conf', '산출': 'g-calc', '추정': 'g-est', '미확보': 'g-none' };

  function panelHTML(spec, opt) {
    var o = opt || {};
    var h = '<div class="cmdoc">';
    h += '<h3>' + esc(spec.title) + '</h3>';
    (spec.lead || []).forEach(function (l) { h += '<p class="cmdoc-lead">' + esc(l) + '</p>'; });
    h += '<div class="cmdoc-ctl">' +
      '<label>매각가 가정(억) <input type="number" step="1" min="0" data-docopt="price" value="' + (o.price != null ? o.price : '') + '"></label>' +
      '<label>임대료(원/평·월) <input type="number" step="100" min="0" data-docopt="rent" value="' + (o.rent != null ? o.rent : '') + '"></label>' +
      '<label>공실률(%) <input type="number" step="0.1" min="0" data-docopt="vac" value="' + (o.vac != null ? o.vac : '') + '"></label>' +
      '<label>Cap(%) <input type="number" step="0.1" min="0" data-docopt="cap" value="' + (o.cap != null ? o.cap : '') + '"></label>' +
      '<label>운영비율(%) <input type="number" step="1" min="0" data-docopt="opex" value="' + (o.opex != null ? o.opex : '') + '"></label>' +
      '</div>';
    h += '<p class="cmdoc-count">값이 채워진 항목 <b>' + spec.counts.filled + '</b> · <b>미확보 ' + spec.counts.missing + '</b> — 미확보는 추정으로 채우지 않았습니다. 가정을 고치면 그 값으로 다시 계산합니다.</p>';
    spec.sections.forEach(function (s) {
      h += '<h4>' + esc(s.h) + '</h4><table class="cmdoc-t"><thead><tr><th>항목</th><th>값</th><th>근거·출처(기준일)</th><th>등급</th></tr></thead><tbody>';
      s.rows.forEach(function (r) {
        h += '<tr><td>' + esc(r.k) + '</td><td class="' + (r.v === '미확보' ? 'miss' : '') + '">' + esc(r.v) + '</td><td class="src">' + esc(r.src) + '</td>' +
          '<td><span class="g ' + (GCLS[r.g] || 'g-none') + '">' + esc(r.g) + '</span></td></tr>';
      });
      h += '</tbody></table>';
    });
    h += '<div class="cmdoc-acts">' +
      '<button type="button" class="btn sm" data-docact="docx">⬇ Word(.docx) 저장</button>' +
      '<button type="button" class="btn sm" data-docact="pdf">⬇ PDF (인쇄 → PDF로 저장)</button>' +
      '<button type="button" class="btn sm" data-docact="close">닫기</button>' +
      '</div>';
    h += '<p class="ananote">제안서(.pptx)는 같은 파이프라인으로 만듭니다 — <code>python3 scripts/docgen.py --id ' + esc(spec.id) + ' --kind proposal</code>. 기준일 ' + esc(spec.asof) + '.</p>';
    h += '</div>';
    return h;
  }

  function open(spec, onChange) {
    close();
    var wrap = document.createElement('div');
    wrap.id = 'cmDocOverlay'; wrap.className = 'cmdoc-overlay';
    wrap.innerHTML = '<div class="cmdoc-win">' + panelHTML(spec, spec.opt) + '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) close();
      var b = e.target.closest && e.target.closest('[data-docact]');
      if (!b) return;
      var k = b.getAttribute('data-docact');
      if (k === 'close') close();
      else if (k === 'docx') downloadDocx(window.__cmDocSpec);
      else if (k === 'pdf') printDoc(window.__cmDocSpec);
    });
    wrap.addEventListener('change', function (e) {
      var f = e.target.getAttribute && e.target.getAttribute('data-docopt');
      if (!f) return;
      if (onChange) onChange(f, e.target.value);
    });
    window.__cmDocSpec = spec;
  }
  function close() { var o = document.getElementById('cmDocOverlay'); if (o) o.remove(); }

  /* ── 최소 OOXML(.docx) — 외부 라이브러리 없이 zip(무압축)으로 묶습니다 ── */
  function crc32(str) {
    var tbl = crc32.t || (crc32.t = (function () {
      var t = [], c, n, k;
      for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
      return t;
    })());
    var c = 0xFFFFFFFF, bytes = new TextEncoder().encode(str);
    for (var i = 0; i < bytes.length; i++) c = tbl[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {   /* files: [{name, data}] — store 방식 */
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    function u16(n) { return [n & 255, (n >>> 8) & 255]; }
    function u32(n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }
    files.forEach(function (f) {
      var d = enc.encode(f.data), nm = enc.encode(f.name), crc = crc32(f.data);
      var head = [].concat([0x50, 0x4B, 3, 4], u16(20), u16(0), u16(0), u16(0), u16(0),
        u32(crc), u32(d.length), u32(d.length), u16(nm.length), u16(0));
      parts.push(new Uint8Array(head), nm, d);
      central.push({ nm: nm, crc: crc, len: d.length, off: off });
      off += head.length + nm.length + d.length;
    });
    var cd = [], cdStart = off, cdLen = 0;
    central.forEach(function (c) {
      var e = [].concat([0x50, 0x4B, 1, 2], u16(20), u16(20), u16(0), u16(0), u16(0), u16(0),
        u32(c.crc), u32(c.len), u32(c.len), u16(c.nm.length), u16(0), u16(0), u16(0), u16(0),
        u32(0), u32(c.off));
      cd.push(new Uint8Array(e), c.nm); cdLen += e.length + c.nm.length;
    });
    var end = new Uint8Array([].concat([0x50, 0x4B, 5, 6], u16(0), u16(0), u16(central.length), u16(central.length),
      u32(cdLen), u32(cdStart), u16(0)));
    return new Blob(parts.concat(cd, [end]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  function xesc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function p(text, opts) {
    opts = opts || {};
    var rpr = '<w:rPr>' + (opts.b ? '<w:b/>' : '') +
      (opts.size ? '<w:sz w:val="' + opts.size + '"/><w:szCs w:val="' + opts.size + '"/>' : '') +
      (opts.color ? '<w:color w:val="' + opts.color + '"/>' : '') + '<w:rFonts w:ascii="맑은 고딕" w:hAnsi="맑은 고딕" w:eastAsia="맑은 고딕"/></w:rPr>';
    return '<w:p>' + (opts.space ? '<w:pPr><w:spacing w:before="' + opts.space + '"/></w:pPr>' : '') +
      '<w:r>' + rpr + '<w:t xml:space="preserve">' + xesc(text) + '</w:t></w:r></w:p>';
  }
  function tbl(rows) {
    var w = [2200, 4300, 4300, 900];
    function cell(t, bold, color, wd) {
      return '<w:tc><w:tcPr><w:tcW w:w="' + wd + '" w:type="dxa"/></w:tcPr>' +
        '<w:p><w:r><w:rPr>' + (bold ? '<w:b/>' : '') + '<w:sz w:val="17"/><w:szCs w:val="17"/>' +
        (color ? '<w:color w:val="' + color + '"/>' : '') +
        '<w:rFonts w:ascii="맑은 고딕" w:hAnsi="맑은 고딕" w:eastAsia="맑은 고딕"/></w:rPr>' +
        '<w:t xml:space="preserve">' + xesc(t) + '</w:t></w:r></w:p></w:tc>';
    }
    var h = '<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="11700" w:type="dxa"/>' +
      '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (s) {
        return '<w:' + s + ' w:val="single" w:sz="4" w:color="DDE1E6"/>';
      }).join('') + '</w:tblBorders></w:tblPr>';
    h += '<w:tr>' + rows.head.map(function (t, i) { return cell(t, true, '2F4B46', w[i]); }).join('') + '</w:tr>';
    rows.body.forEach(function (r) {
      h += '<w:tr>' + [cell(r.k, false, null, w[0]),
        cell(r.v, false, r.v === '미확보' ? 'B03A2E' : null, w[1]),
        cell(r.src, false, '6B7280', w[2]),
        cell(r.g, false, null, w[3])].join('') + '</w:tr>';
    });
    return h + '</w:tbl>' + p('');
  }
  function docxBlob(spec) {
    var body = p(spec.title, { b: true, size: 34, color: '2F4B46' });
    (spec.lead || []).slice(0, 2).forEach(function (l) { body += p(l, { b: true, size: 21 }); });
    spec.sections.forEach(function (s) {
      body += p(s.h, { b: true, size: 23, color: '2F4B46', space: 240 });
      body += tbl({ head: ['항목', '값', '근거·출처(기준일)', '등급'], body: s.rows });
    });
    body += p(spec.note + ' 기준일 ' + spec.asof, { size: 15, color: '6B7280', space: 240 });

    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>';
    var files = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>' },
      { name: 'word/document.xml', data: doc }
    ];
    return zip(files);
  }
  function downloadDocx(spec) {
    if (!spec) return;
    var url = URL.createObjectURL(docxBlob(spec));
    var a = document.createElement('a');
    a.href = url; a.download = spec.code + '.docx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    if (window.naiToast) window.naiToast('Word 파일을 내려받았습니다 — ' + spec.code + '.docx');
  }

  /* 인쇄용 창 — 브라우저 'PDF로 저장'으로 PDF가 됩니다. */
  function printDoc(spec) {
    if (!spec) return;
    var rows = function (s) {
      return '<h2>' + xesc(s.h) + '</h2><table><thead><tr><th>항목</th><th>값</th><th>근거·출처(기준일)</th><th>등급</th></tr></thead><tbody>' +
        s.rows.map(function (r) {
          return '<tr><td>' + xesc(r.k) + '</td><td' + (r.v === '미확보' ? ' class="miss"' : '') + '>' + xesc(r.v) + '</td><td class="src">' + xesc(r.src) + '</td><td>' + xesc(r.g) + '</td></tr>';
        }).join('') + '</tbody></table>';
    };
    var html = '<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>' + xesc(spec.code) + '</title>' +
      '<style>@page{size:A4;margin:16mm}body{font-family:"맑은 고딕",sans-serif;color:#1b1f27;font-size:9.5pt}' +
      'h1{font-size:17pt;color:#2f4b46;margin:0 0 4pt}p.lead{font-size:10.5pt;font-weight:700;margin:2pt 0}' +
      'h2{font-size:11.5pt;color:#2f4b46;margin:12pt 0 4pt}table{width:100%;border-collapse:collapse}' +
      'th,td{border:.4pt solid #dde1e6;padding:3pt 4pt;font-size:8.5pt;vertical-align:top;text-align:left}' +
      'th{background:#f1f3f4}td.src{color:#6b7280}.miss{color:#b03a2e;font-weight:700}' +
      'p.note{font-size:7.5pt;color:#6b7280;margin-top:10pt}</style></head><body>' +
      '<h1>' + xesc(spec.title) + '</h1>' +
      (spec.lead || []).slice(0, 2).map(function (l) { return '<p class="lead">' + xesc(l) + '</p>'; }).join('') +
      spec.sections.map(rows).join('') + '<p class="note">' + xesc(spec.note + ' 기준일 ' + spec.asof) + '</p></body></html>';
    var w = window.open('', '_blank');
    if (!w) { if (window.naiToast) window.naiToast('팝업이 막혀 인쇄 창을 열지 못했습니다.', true); return; }
    w.document.write(html); w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) { /* noop */ } }, 300);
  }

  window.JKCM_DOC_UI = { open: open, close: close, docx: docxBlob, print: printDoc };
})();
