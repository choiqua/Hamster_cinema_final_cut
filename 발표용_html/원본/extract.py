"""발표자료 PPT의 쪽별 글과 발표자 노트를 원고.md로, 노트의 [말할 내용]을 ../js/notes.js로 꺼낸다. 다시 만들 때: python extract.py"""
import json, pathlib, posixpath, re, zipfile
import xml.etree.ElementTree as ET

HERE = pathlib.Path(__file__).parent
PPT = HERE.parent.parent / '8일차_[07]_발표자료.pptx'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'
P = '{http://schemas.openxmlformats.org/presentationml/2006/main}'
R = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
z = zipfile.ZipFile(PPT)

def rels(part):
    d, n = posixpath.split(part)
    path = f'{d}/_rels/{n}.rels'
    if path not in z.namelist(): return {}
    return {r.get('Id'): (r.get('Type').rsplit('/', 1)[1], posixpath.normpath(posixpath.join(d, r.get('Target'))))
            for r in ET.fromstring(z.read(path)) if r.get('TargetMode') != 'External'}

def paras(el):
    out = []
    for p in el.iter(A + 'p'):
        t = ''.join(x.text or '' if x.tag == A + 't' else ' / ' if x.tag == A + 'br' else '' for x in p.iter())
        if t.strip(): out.append(t.strip())
    return out

pres = ET.fromstring(z.read('ppt/presentation.xml'))
width = int(pres.find(P + 'sldSz').get('cx'))
links = rels('ppt/presentation.xml')
notes = {}
md = ['# 원고: 발표자료 PPT에서 꺼낸 글', '', '`extract.py`가 만든 파일. 직접 고치지 않는다. 본편 29쪽 뒤가 부록 1~14.', '']
for i, s in enumerate(pres.find(P + 'sldIdLst'), 1):
    part = links[s.get(R + 'id')][1]
    r = rels(part)
    md += [f'## {i}쪽' if i <= 29 else f'## 부록 {i - 29}', '', '### 화면', '']
    outside = []
    for shape in ET.fromstring(z.read(part)).find(f'{P}cSld/{P}spTree'):
        off = next(shape.iter(A + 'off'), None)
        text = []
        if shape.tag == P + 'graphicFrame' and shape.find(f'.//{A}tbl') is not None:
            text = [' | '.join(' / '.join(paras(c)) for c in row.iter(A + 'tc')) for row in shape.iter(A + 'tr')]
        else: text = paras(shape)
        if not text: continue
        (outside if off is not None and int(off.get('x')) >= width else md).extend(f'- {t}' for t in text)
    if outside: md += ['', '### 슬라이드 바깥 메모', '', *outside]
    images = [t for k, t in r.values() if k in ('image', 'chart')]
    if images: md += ['', '그림 파일: ' + ', '.join(sorted(map(posixpath.basename, images)))]
    note = next((t for k, t in r.values() if k == 'notesSlide'), None)
    if note:
        body = [t for sp in ET.fromstring(z.read(note)).iter(P + 'sp')
                if (ph := sp.find(f'.//{P}ph')) is not None and ph.get('type') == 'body' for t in paras(sp)]
        md += ['', '### 발표자 노트', '', *(f'- {t}' for t in body)]
        said, _, _ = '\n'.join(body).partition('[추가 자료 필요]')
        notes[i] = [t.removeprefix('- ') for t in said.splitlines() if t != '[말할 내용]']
    md.append('')
(HERE / '원고.md').write_text('\n'.join(md), encoding='utf-8', newline='\n')
(HERE.parent / 'js' / 'notes.js').write_text(
    '// 원본/extract.py가 만든 파일. 직접 고치지 않는다. PPT 쪽별 노트의 [말할 내용]\nglobalThis.NOTES = '
    + json.dumps(notes, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8', newline='\n')
print(i, '쪽')
