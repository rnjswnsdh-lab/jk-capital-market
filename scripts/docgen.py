#!/usr/bin/env python3
"""물건 DB → 티저·IM·제안서 자동 생성 파이프라인.

값과 등급, 미확보 표시 규칙은 assets/dev/doc-spec.js 한 곳에서 만들어집니다(브라우저의
'자료 만들기' 버튼과 같은 코드). 이 스크립트는 그 결과를 DOCX·PDF·PPTX 로 찍어냅니다.

사용:
  python3 scripts/docgen.py --id off-023 --kind teaser --outdocs docs
  python3 scripts/docgen.py --all --kind im            # 전 물건 일괄(물건이 늘면 자동 포함)
  옵션: --price(억) --rent(원/평·월) --vac(%) --cap(%) --opex(%)
"""
import argparse, json, os, sys, datetime

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA_FILES = [
    'assets/data.js', 'assets/cm-data.js', 'assets/market/market_dash_2026q3.js',
    'assets/dev/cm-analysis.js', 'assets/dev/doc-spec.js',
]
NAVY = (0x2F, 0x4B, 0x46)
GREY = (0x6B, 0x72, 0x80)
LINE = (0xDD, 0xE1, 0xE6)

STUB = """
var window={};var document={readyState:'complete',
 createElement:function(){return {style:{},classList:{add:function(){},remove:function(){}},
   addEventListener:function(){},appendChild:function(){},setAttribute:function(){},
   querySelector:function(){return null},querySelectorAll:function(){return []},
   getContext:function(){return null}};},
 getElementById:function(){return null},querySelector:function(){return null},
 querySelectorAll:function(){return []},addEventListener:function(){},
 body:{appendChild:function(){}}};
var localStorage={getItem:function(){return null},setItem:function(){}};
function setTimeout(){return 0} function clearTimeout(){}
"""


def load_ctx():
    import quickjs
    ctx = quickjs.Context()
    ctx.eval(STUB)
    for f in DATA_FILES:
        ctx.eval(open(os.path.join(ROOT, f), encoding='utf-8').read())
    return ctx


def build(ctx, pid, **opt):
    o = {k: v for k, v in opt.items() if v is not None and v != ''}
    raw = ctx.eval("JSON.stringify(window.JKCM_DOC.build(%s, %s))" % (json.dumps(pid), json.dumps(o, ensure_ascii=False)))
    return json.loads(raw)


def all_ids(ctx):
    return json.loads(ctx.eval("JSON.stringify(window.JKCM.props.map(function(p){return p.id}))"))


# ─────────────────────────── DOCX ───────────────────────────
def write_docx(spec, path):
    from docx import Document
    from docx.shared import Pt, Cm, RGBColor
    from docx.enum.text import WD_ALIGN_PARAGRAPH

    doc = Document()
    st = doc.styles['Normal']
    st.font.name = '맑은 고딕'
    st.font.size = Pt(9.5)
    sec = doc.sections[0]
    sec.top_margin = Cm(1.8); sec.bottom_margin = Cm(1.8)
    sec.left_margin = Cm(2.0); sec.right_margin = Cm(2.0)

    h = doc.add_paragraph()
    r = h.add_run(spec['title'])
    r.bold = True; r.font.size = Pt(17); r.font.color.rgb = RGBColor(*NAVY)
    for line in spec['lead'][:2]:
        p = doc.add_paragraph()
        rr = p.add_run(line)
        rr.font.size = Pt(10.5); rr.bold = True

    for s in spec['sections']:
        p = doc.add_paragraph()
        rr = p.add_run(s['h'])
        rr.bold = True; rr.font.size = Pt(11.5); rr.font.color.rgb = RGBColor(*NAVY)
        t = doc.add_table(rows=1, cols=4)
        t.style = 'Table Grid'
        hdr = t.rows[0].cells
        for i, name in enumerate(['항목', '값', '근거·출처(기준일)', '등급']):
            hdr[i].text = ''
            run = hdr[i].paragraphs[0].add_run(name)
            run.bold = True; run.font.size = Pt(8.5)
        for row in s['rows']:
            c = t.add_row().cells
            c[0].text = row['k']
            c[1].text = row['v']
            c[2].text = row['src']
            c[3].text = row['g']
            for cell in c:
                for pp in cell.paragraphs:
                    for run in pp.runs:
                        run.font.size = Pt(8.5)
            if row['v'] == '미확보':
                for run in c[1].paragraphs[0].runs:
                    run.font.color.rgb = RGBColor(0xB0, 0x3A, 0x2E)

    p = doc.add_paragraph()
    rr = p.add_run(spec['note'] + ' 기준일 ' + spec['asof'] + ' · 생성 ' +
                   datetime.date.today().isoformat())
    rr.font.size = Pt(7.5); rr.font.color.rgb = RGBColor(*GREY)
    doc.save(path)
    return path


# ─────────────────────────── PDF ───────────────────────────
def write_pdf(spec, path):
    from reportlab.lib.pagesizes import A4
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.cidfonts import UnicodeCIDFont
    from reportlab.lib.units import mm
    from reportlab.lib import colors
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

    pdfmetrics.registerFont(UnicodeCIDFont('HYSMyeongJo-Medium'))
    F = 'HYSMyeongJo-Medium'
    b = ParagraphStyle('b', fontName=F, fontSize=17, leading=22, textColor=colors.Color(.18, .29, .27))
    lead = ParagraphStyle('l', fontName=F, fontSize=10, leading=14)
    hh = ParagraphStyle('h', fontName=F, fontSize=12, leading=16, spaceBefore=10, spaceAfter=4,
                        textColor=colors.Color(.18, .29, .27))
    td = ParagraphStyle('t', fontName=F, fontSize=8, leading=11)
    note = ParagraphStyle('n', fontName=F, fontSize=7, leading=10, textColor=colors.Color(.42, .45, .5))

    doc = SimpleDocTemplate(path, pagesize=A4, topMargin=16 * mm, bottomMargin=16 * mm,
                            leftMargin=18 * mm, rightMargin=18 * mm)
    els = [Paragraph(spec['title'], b), Spacer(1, 3)]
    for line in spec['lead'][:2]:
        els.append(Paragraph(line, lead))
    for s in spec['sections']:
        els.append(Paragraph(s['h'], hh))
        data = [[Paragraph('<b>항목</b>', td), Paragraph('<b>값</b>', td),
                 Paragraph('<b>근거·출처(기준일)</b>', td), Paragraph('<b>등급</b>', td)]]
        style = [('GRID', (0, 0), (-1, -1), .4, colors.Color(.87, .89, .91)),
                 ('BACKGROUND', (0, 0), (-1, 0), colors.Color(.94, .95, .96)),
                 ('VALIGN', (0, 0), (-1, -1), 'TOP')]
        for i, row in enumerate(s['rows'], start=1):
            val = row['v']
            if val == '미확보':
                val = '<font color="#B03A2E">미확보</font>'
            data.append([Paragraph(row['k'], td), Paragraph(val, td),
                         Paragraph(row['src'], td), Paragraph(row['g'], td)])
        t = Table(data, colWidths=[32 * mm, 62 * mm, 62 * mm, 14 * mm], repeatRows=1)
        t.setStyle(TableStyle(style))
        els.append(t)
    els.append(Spacer(1, 6))
    els.append(Paragraph(spec['note'] + ' 기준일 ' + spec['asof'] + ' · 생성 ' +
                         datetime.date.today().isoformat(), note))
    doc.build(els)
    return path


# ─────────────────────────── PPTX (제안서) ───────────────────────────
def write_pptx(spec, path):
    from pptx import Presentation
    from pptx.util import Inches, Pt
    from pptx.dml.color import RGBColor
    from pptx.enum.text import PP_ALIGN

    prs = Presentation()
    prs.slide_width = Inches(13.333); prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    def tb(slide, x, y, w, h, text, size, bold=False, color=NAVY):
        box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
        tf = box.text_frame; tf.word_wrap = True
        p = tf.paragraphs[0]
        r = p.add_run(); r.text = text
        r.font.size = Pt(size); r.font.bold = bold
        r.font.color.rgb = RGBColor(*color); r.font.name = '맑은 고딕'
        return box

    # 1장: 표지
    s = prs.slides.add_slide(blank)
    bar = s.shapes.add_shape(1, Inches(0), Inches(0), prs.slide_width, Inches(0.22))
    bar.fill.solid(); bar.fill.fore_color.rgb = RGBColor(*NAVY); bar.line.fill.background()
    tb(s, 0.8, 2.0, 11.7, 1.2, spec['title'], 34, True)
    y = 3.3
    for line in spec['lead'][:2]:
        tb(s, 0.8, y, 11.7, 0.5, line, 16, False, GREY); y += 0.6
    tb(s, 0.8, 6.6, 11.7, 0.4, spec['note'] + ' 기준일 ' + spec['asof'], 10, False, GREY)

    # 2장: 지표 요약 (섹션별 2단)
    s2 = prs.slides.add_slide(blank)
    tb(s2, 0.8, 0.55, 11.7, 0.6, '요약 지표', 24, True)
    x = 0.8; col = 0
    for sec in spec['sections'][:2]:
        rows = sec['rows'][:7]
        y = 1.5
        tb(s2, x, y - 0.45, 5.8, 0.35, sec['h'], 13, True, NAVY)
        for r in rows:
            tb(s2, x, y, 2.2, 0.32, r['k'], 10, True, GREY)
            tb(s2, x + 2.2, y, 3.6, 0.32, r['v'][:60], 10)
            y += 0.36
        x += 6.1; col += 1
        if col >= 2: break

    # 3장: 시세·수익
    s3 = prs.slides.add_slide(blank)
    tb(s3, 0.8, 0.55, 11.7, 0.6, '시세와 수익 추정', 24, True)
    y = 1.4
    for sec in spec['sections'][2:]:
        tb(s3, 0.8, y, 5.0, 0.35, sec['h'], 13, True, NAVY)
        y += 0.45
        for r in sec['rows'][:8]:
            tb(s3, 0.8, y, 2.4, 0.3, r['k'], 9.5, True, GREY)
            tb(s3, 3.2, y, 4.4, 0.3, r['v'][:48], 9.5)
            y += 0.32
        y += 0.15
    prs.save(path)
    return path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--id')
    ap.add_argument('--all', action='store_true')
    ap.add_argument('--kind', default='teaser', choices=['teaser', 'im', 'proposal'])
    ap.add_argument('--outdocs', default=os.path.join(ROOT, 'docs'))
    ap.add_argument('--formats', default='docx,pdf,pptx')
    ap.add_argument('--price'); ap.add_argument('--rent'); ap.add_argument('--vac')
    ap.add_argument('--cap'); ap.add_argument('--opex')
    a = ap.parse_args()
    ctx = load_ctx()
    ids = all_ids(ctx) if a.all else [a.id]
    if not ids or ids == [None]:
        sys.exit('--id 또는 --all 필요')
    os.makedirs(a.outdocs, exist_ok=True)
    fmts = [f.strip() for f in a.formats.split(',') if f.strip()]
    made = []
    for pid in ids:
        spec = build(ctx, pid, kind=a.kind, price=a.price, rent=a.rent,
                     vac=a.vac, cap=a.cap, opex=a.opex)
        if not spec:
            print('skip', pid); continue
        base = os.path.join(a.outdocs, spec['code'])
        if 'docx' in fmts: made.append(write_docx(spec, base + '.docx'))
        if 'pdf' in fmts: made.append(write_pdf(spec, base + '.pdf'))
        if 'pptx' in fmts: made.append(write_pptx(spec, base + '.pptx'))
        print('%s  채움 %d / 미확보 %d  → %s' % (pid, spec['counts']['filled'],
                                                 spec['counts']['missing'], base))
    print('\n'.join(made))


if __name__ == '__main__':
    main()
