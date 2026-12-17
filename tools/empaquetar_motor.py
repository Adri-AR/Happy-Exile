"""Crea motor.zip con lo imprescindible de Path of Building 2. Uso: empaquetar_motor.py <repo pob2> <salida.zip> <binario>..."""
import sys,os,zipfile
pob,out,*bins=sys.argv[1:]
KEEP_TREE='1_0'
def want(r):
    p=r.split('/')
    if p[0]!='src': return r.startswith('runtime/lua/') or r=='manifest.xml'
    if p[1] in('Export','Assets','LaunchServer.lua','LaunchInstall.lua','UpdateApply.lua','UpdateCheck.lua'): return False
    if p[1]=='TreeData': return (p[2]==KEEP_TREE and r.endswith('tree.lua')) or p[2]=='legion' or r.endswith('.lua')
    return r.endswith(('.lua','.zip','.txt','.bin')) or '.part' in r
n=0
with zipfile.ZipFile(out,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for d,_,fs in os.walk(pob):
        if '/.git' in d: continue
        for f in sorted(fs):
            a=os.path.join(d,f);r=os.path.relpath(a,pob).replace(os.sep,'/')
            if want(r): z.write(a,r);n+=os.path.getsize(a)
    z.write(pob+'/LICENSE.md','LICENCIA-PathOfBuilding.md'); z.write(os.path.join(os.path.dirname(__file__),'../motor/puente.lua'),'puente.lua')
    for b in bins: z.write(b,os.path.basename(b) if not (b.endswith('.so') or 'utf8' in b) else 'src/'+os.path.basename(b))
print('sin comprimir',n>>20,'MB · zip',os.path.getsize(out)>>20,'MB')
