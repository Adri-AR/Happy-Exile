"""Extrae ilustraciones e iconos de Path of Building 2. Uso: arte.py <repo pob2> <web/img> <datos>"""
import sys,re,json,struct,io
import zstandard,texture2ddecoder as T
from PIL import Image,ImageDraw
P,OUT,DAT=sys.argv[1:4]; import os
os.makedirs(OUT+'/clase',exist_ok=True); os.makedirs(OUT+'/hab',exist_ok=True)
res={'clase':{},'hab':[],'gema':{}}
def dds(f, base=None):
    d=zstandard.ZstdDecompressor().stream_reader(open((base or P+'/src/Data/Skills/')+f,'rb')).read()
    h,w=struct.unpack('<II',d[12:20]); mips=struct.unpack('<I',d[28:32])[0]; fmt,_,_,n,_=struct.unpack('<5I',d[128:148]); bpb={98:16,71:8}.get(fmt)
    def sz(w,h): return ((w+3)//4)*((h+3)//4)*bpb if bpb else w*h*4
    L=[];a,b=w,h
    for _ in range(mips): L.append(sz(a,b)); a,b=max(1,a//2),max(1,b//2)
    tot=sum(L)
    def get(i):
        q=d[148+i*tot:148+i*tot+L[0]]
        if fmt==98: q=T.decode_bc7(q,w,h); mode='BGRA'
        elif fmt==71: q=T.decode_bc1(q,w,h); mode='BGRA'
        else: mode='RGBA'
        return Image.frombytes('RGBA',(w,h),q,'raw',mode)
    return get,n
# --- árbol de pasivas: desde PoB2 0.27 las imágenes son texturas DDS con capas (datos/arbol_arte.json lo escribe exportar.lua)
TD=P+'/src/TreeData/1_0/'; AA=json.load(open(DAT+'/arbol_arte.json')); tex={}
def capa(file,i):
    if file not in tex: tex[file]=dds(file,TD)[0]
    return tex[file](i-1)
for n,(f,i) in AA['clases'].items():
    fn=re.sub(r'\W+','-',n.lower())
    capa(f,i).resize((560,560),Image.LANCZOS).save(f'{OUT}/clase/{fn}.webp',quality=72,alpha_quality=80,method=6); res['clase'][n]=fn
# iconos de nodos
SI=64; COLS=24; ks=sorted(AA['icons']); sh=Image.new('RGBA',(COLS*SI,((len(ks)+COLS-1)//COLS)*SI)); ico={}
for j,k in enumerate(ks):
    v=AA['icons'][k]; im=capa(v[0],v[1])
    if len(v)>3: im=im.crop((v[3],v[4],v[3]+v[5],v[4]+v[6]))
    x,y=(j%COLS)*SI,(j//COLS)*SI; sh.paste(im.resize((SI,SI),Image.LANCZOS),(x,y)); ico[k]=[0,x,y,SI,SI]
sh.save(OUT+'/skills.webp',quality=74,alpha_quality=80,method=6)
# marcos
fr={}; x=0; y=0; fh=0; W=1024; rows=[]
for k,v in AA['frames'].items():
    im=capa(v[0],v[5]).crop((v[1],v[2],v[1]+v[3],v[2]+v[4])); w,h=im.size
    if x+w>W: x=0; y+=fh; fh=0
    rows.append((im,x,y)); fr[k]=[1,x,y,w,h]; x+=w; fh=max(fh,h)
fs=Image.new('RGBA',(W,y+fh))
for im,x,y in rows: fs.paste(im,(x,y))
fs.save(OUT+'/frame.webp',quality=80,alpha_quality=90,method=6)
ar=json.load(open(DAT+'/arbol.json')); ar['sprites']={'file':{},'icons':{**ico,**fr}}
json.dump(ar,open(DAT+'/arbol.json','w'),separators=(',',':'),ensure_ascii=False)
print(len(ico),'iconos del árbol',len(fr),'marcos',len(res['clase']),'fondos de clase')
sa=open(P+'/src/Data/Skills/SkillAssets.lua').read()
secs=re.split(r'\n\t\t\["([^"]+\.zst)"\]=\{',sa)
icons={}
for f,b in zip(secs[1::2],secs[2::2]):
    get,n=dds(f)
    if 'backgrounds' in f:
        for m in re.finditer(r'\n\t\t\t(?:\["([^"]+)"\]|(\w+))=\{\s*\[1\]=(\d+),\s*\[2\]=(\d+),\s*\[3\]=(\d+),\s*\[4\]=(\d+),\s*\[5\]=(\d+)',b):
            k=m.group(1) or m.group(2); x,y,w,h,i=map(int,m.groups()[2:])
            im=get(i-1).crop((x,y,x+w,y+h)).resize((520,275),Image.LANCZOS); im.save(f'{OUT}/hab/{k}.webp',quality=72,alpha_quality=70,method=6); res['hab'].append(k)
    elif '64_64' in f or '108' in f:
        for m in re.finditer(r'\["([^"]+)"\]=(\d+)',b): icons[m.group(1)]=(get,int(m.group(2))-1)
json.dump({},open('/dev/null','w'))
# iconos usados por gemas (lista escrita por gemas.lua)
use=json.load(open(DAT+'/gemas_iconos.json')); paths=sorted({v for v in use.values() if v in icons}); S=48;C=32
sheet=Image.new('RGBA',(C*S,((len(paths)+C-1)//C)*S)); pos={}
for i,p in enumerate(paths):
    g,n=icons[p]; sheet.paste(g(n).resize((S,S),Image.LANCZOS),((i%C)*S,i//C*S)); pos[p]=i
sheet.save(OUT+'/gemas.webp',quality=74,method=6)
res['gema']={k:pos[v] for k,v in use.items() if v in pos}; res['cols']=C; res['filas']=(len(paths)+C-1)//C
json.dump(res,open(DAT+'/arte.json','w'),separators=(',',':'))
print(len(res['clase']),'clases',len(res['hab']),'ilustraciones',len(paths),'iconos',len(res['gema']),'/',len(use),'gemas')
