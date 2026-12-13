import re, json, sys

TOK = re.compile(r'''
    (?P<ws>\s+)
  | (?P<sq>'(?:\\.|[^'\\])*')
  | (?P<dq>"(?:\\.|[^"\\])*")
  | (?P<num>-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)
  | (?P<id>[A-Za-z_$][\w$]*)
  | (?P<p>[{}\[\],:])
''', re.X)

def conv(src):
    out=[]; pos=0
    toks=[]
    while pos < len(src):
        m = TOK.match(src, pos)
        if not m:
            raise ValueError('bad char at %d: %r' % (pos, src[pos:pos+30]))
        toks.append(m); pos = m.end()
    # build
    i=0
    res=[]
    def nxt_nonspace(k):
        while k < len(toks) and toks[k].lastgroup=='ws': k+=1
        return k
    while i < len(toks):
        m=toks[i]
        g=m.lastgroup
        if g=='ws':
            res.append(''); i+=1; continue
        if g=='sq':
            body=m.group()[1:-1]
            body=body.replace('\\\'', "'")
            res.append(json.dumps(body, ensure_ascii=False))
            i+=1; continue
        if g=='dq':
            res.append(m.group()); i+=1; continue
        if g=='num':
            res.append(m.group()); i+=1; continue
        if g=='id':
            word=m.group()
            if word in ('true','false','null'):
                res.append(word); i+=1; continue
            k=nxt_nonspace(i+1)
            if k < len(toks) and toks[k].lastgroup=='p' and toks[k].group()==':':
                res.append(json.dumps(word))
                i+=1; continue
            raise ValueError('bare identifier %r at %d' % (word, m.start()))
        if g=='p':
            res.append(m.group()); i+=1; continue
    text=''.join(res)
    # trailing commas
    text=re.sub(r',(\s*[}\]])', r'\1', text)
    return text

if __name__=='__main__':
    src=open(sys.argv[1],encoding='utf-8').read()
    txt=conv(src)
    d=json.loads(txt)
    json.dump(d, open(sys.argv[2],'w',encoding='utf-8'), ensure_ascii=False)
    print('ok', list(d.keys()) if isinstance(d,dict) else len(d))
