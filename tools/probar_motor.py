"""Prueba rápida del motor con el servidor ya en marcha (127.0.0.1:47615). Sale con error si algo básico falla."""
import json,sys,urllib.request
def q(p,b=None):
    r=urllib.request.Request('http://127.0.0.1:47615/api/'+p,json.dumps(b or {}).encode(),{'X-Happy':'1'}); d=json.load(urllib.request.urlopen(r,timeout=300))
    if not d.get('ok'): raise SystemExit('FALLO en '+p+': '+str(d)[:300])
    return d.get('r')
def debe(c,m):
    print(('ok    ' if c else 'FALLO ')+m)
    if not c: debe.mal+=1
debe.mal=0
G=q('m/a/gems')['list']; gid=lambda n:[g['id'] for g in G if g['name']==n][0]
debe(len(G)>200,'hay gemas (%d)'%len(G))
debe(len(q('m/a/uniques')['list'])>300,'hay únicos')
q('m/a/new',{'classId':4,'level':90})
q('m/a/equip',{'raw':"Rarity: RARE\nX\nPronged Spear\nAdds 50 to 100 Physical Damage",'slot':'Weapon 1'})
q('m/a/skill',{'action':'addGroup','gem':gid('Lightning Spear'),'main':True})
s=q('m/a/state'); d=s['m']['DPS']
debe(d>20 and s['m']['Life']>50,'calcula daño (%s) y vida (%s)'%(round(d),round(s['m']['Life'])))
cfg=lambda: [x for x in q('m/a/config')['list'] if x['var']=='multiplierRage']
debe(not cfg(),'sin furia no sale la casilla')
q('m/a/skill',{'action':'addGem','group':len(s['skills']),'gem':gid('Inner Rage')})
debe(bool(cfg()),'Inner Rage activa la casilla de furia')
q('m/a/setConfig',{'var':'multiplierRage','value':20}); d2=q('m/a/state')['m']['DPS']
debe(d2>d*1.1,'la furia sube el daño (%s -> %s)'%(round(d),round(d2)))
for n in ['Cast on Critical','Spark']:
    q('m/a/skill',{'action':'addGroup','gem':gid(n),'main':True})
debe(q('m/a/state')['m']['DPS']>0,'habilidad meta y hechizo calculan')
sys.exit(1 if debe.mal else 0)
