"""Extrae ilustraciones e iconos de Path of Building 2. Uso: arte.py <repo pob2> <web/img> <datos>"""
import sys,re,json,struct,io
import zstandard,texture2ddecoder as T
from PIL import Image,ImageDraw
P,OUT,DAT=sys.argv[1:4]; import os
os.makedirs(OUT+'/clase',exist_ok=True); os.makedirs(OUT+'/hab',exist_ok=True)
tree=open(P+'/src/TreeData/1_0/tree.lua').read()
# clases y ascendencias
coords={}
for f in re.finditer(r'\["(background-[a-z]+\.webp)"\]=\{(.*?)\n\t\t\}',tree,re.S):
    for m in re.finditer(r'\["(class\w+:Class\d)"\]=\{\s*h=(\d+),\s*w=(\d+),\s*x=(\d+),\s*y=(\d+)',f.group(2)): coords[m.group(1)]=(f.group(1),*map(int,m.groups()[1:]))
i=tree.index('\tclasses={\n\t\t[1]={\n\t\t\tascendancies'); blk=tree[i:tree.index('connectionArt',i) if 'connectionArt' in tree[i:] else None]
# el bloque de clases termina en la primera línea con una sola tabulación y cierre
blk=re.match(r'.*?\n\t\}',blk,re.S).group(0)
art={}
for m in re.finditer(r'image="(class\w+:Class\d)",\s*section="AscendancyBackground"(?:(?!image=).)*?\},\s*id="[^"]+",\s*internalId="[^"]+",\s*name="([^"]+)"',blk,re.S): art[m.group(2)]=m.group(1)
for m in re.finditer(r'\n\t\t\[\d+\]=\{(.*?)\n\t\t\}',blk,re.S):
    b=m.group(1); n=re.search(r'\n\t\t\tname="([^"]+)"',b); k=re.search(r'\n\t\t\tbackground=\{.*?image="([^"]+)"',b,re.S)
    if n and k: art[n.group(1)]=k.group(1)
res={'clase':{},'hab':[],'gema':{}};cache={}
for n,k in art.items():
    f,h,w,x,y=coords[k]
    if f not in cache: cache={f:Image.open(P+'/src/TreeData/1_0/'+f).convert('RGBA')}
    im=cache[f].crop((x,y,x+w,y+h)); bg=im
    fn=re.sub(r'\W+','-',n.lower()); bg.resize((560,560),Image.LANCZOS).save(f'{OUT}/clase/{fn}.webp',quality=72,alpha_quality=80,method=6); res['clase'][n]=fn
def dds(f):
    d=zstandard.ZstdDecompressor().stream_reader(open(P+'/src/Data/Skills/'+f,'rb')).read()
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
