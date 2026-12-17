"""Prepara el logo a partir de la ilustración original. Uso: logo.py <imagen> <web/img> <icono.ico>"""
import sys,struct,io
from PIL import Image,ImageDraw,ImageFilter,ImageEnhance
im=Image.open(sys.argv[1]).convert('RGBA'); bg=Image.new('RGBA',im.size,(0,0,0,255)); bg.alpha_composite(im); k=im.width/1254
def corte(r,fade,cx=623,cy=645):
    r*=k;cx*=k;cy*=k; c=bg.crop((int(cx-r),int(cy-r),int(cx+r),int(cy+r))); m=Image.new('L',c.size,0); e=fade*k
    ImageDraw.Draw(m).ellipse((e,e,c.width-e,c.height-e),fill=255); c.putalpha(m.filter(ImageFilter.GaussianBlur(e/2.4))); return c
gr,pe,cara=corte(520,62),corte(448,16),corte(300,8,627,625)
gr.resize((512,512),Image.LANCZOS).save(sys.argv[2]+'/logo.webp',quality=88,method=6)
def tam(s):
    c=(cara if s<=32 else pe if s<=64 else gr).resize((s,s),Image.LANCZOS)
    if s<=48: a=c.getchannel('A'); c=ImageEnhance.Brightness(ImageEnhance.Contrast(c.convert('RGB')).enhance(1.15)).enhance(1.25).filter(ImageFilter.UnsharpMask(.6,90,0)).convert('RGBA'); c.putalpha(a)
    return c
S=[16,20,24,32,40,48,64,128,256]; L=[tam(s) for s in S]
tam(64).save(sys.argv[2]+'/logo-mini.png')
# El Explorador solo garantiza PNG en el tamaño de 256; los demás van como mapa de bits de 32 bits con su máscara
def dib(c):
    s=c.width; px=c.load(); x=b''.join(bytes((px[i,j][2],px[i,j][1],px[i,j][0],px[i,j][3])) for j in range(s-1,-1,-1) for i in range(s)); f=(s+31)//32*4
    m=b''.join(bytes(sum((px[i+k,j][3]<128)<<(7-k) for k in range(8) if i+k<s) for i in range(0,s,8)).ljust(f,b'\0') for j in range(s-1,-1,-1))
    return struct.pack('<IiiHHIIiiII',40,s,s*2,1,32,0,len(x)+len(m),0,0,0,0)+x+m
def png(c): b=io.BytesIO(); c.save(b,'PNG'); return b.getvalue()
D=[png(c) if c.width>=256 else dib(c) for c in L]; o=6+16*len(D); f=open(sys.argv[3],'wb'); f.write(struct.pack('<HHH',0,1,len(D)))
for c,d in zip(L,D): f.write(struct.pack('<BBBBHHII',c.width%256,c.width%256,0,0,1,32,len(d),o)); o+=len(d)
for d in D: f.write(d)
f.close()
W=Image.new('RGB',(900,280),(39,49,74)); x=8
for c in reversed(L): W.paste(c,(x,10),c); x+=c.width+12
W.save('/tmp/logo.png')
