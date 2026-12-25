import os
"""Une los datos de crafteo con los pesos estimados y genera las traducciones.
Uso: python3 preparar.py <datos> <repo POE2_HTC> <repo Exiled-Exchange-2>"""
import json,sys,collections,re,statistics
D,HTC,EE=sys.argv[1:4]
d=json.load(open(D+'/crafteo_base.json'))
for e in d['essences']: e['m']=e['m'] or {}
H=HTC+'/data/patches/1.0.0/'
hb={i['id']:i for i in json.load(open(H+'base_items.json'))['items']}
hm={m['id']:m for m in json.load(open(H+'mods.json'))['mods']}
n2c={}
for i in hb.values():
    for b in i['bases']: n2c.setdefault(b,i['id'])
NOGAME={'One Hand Axe','Two Hand Axe','Claw','Flail',"Prospero's Coin"}
ESK={'Shield':{'Evasion':'Buckler','Armour':'TowerShield','Armour/Evasion':'Targe','Armour/Energy Shield':'CrestShield'}}
pools=[];key={};bases=[];weights=[];stats=collections.Counter()
for b in d['bases']:
    if b['t'] in NOGAME or (b['t']!='Jewel' and b['t']!='Talisman' and b['n'] not in n2c): continue
    cat=n2c.get(b['n'])
    k=(b['p'],cat)
    if k not in key:
        src=d['pools'][b['p']]
        W={}
        if cat:
            for side,sn in (('prefixes','p'),('suffixes','s')):
                for mid in hb[cat]['pools']['normal'].get(side,[]):
                    for t in hm[mid]['tiers']: W[(sn,t['name'],t['ilvl'])]=t['weight']
        w=[];known=0;grp=collections.defaultdict(list)
        for m in src['mods']:
            x=d['mods'][m];v=W.get((x['t'],x['n'],x['l']))
            if v is not None and v>1: w.append(v);known+=1;grp[x['g']].append(v)
            else: w.append(None)
        for i,m in enumerate(src['mods']):
            if w[i] is None and known:
                g=grp.get(d['mods'][m]['g']); w[i]=-(int(statistics.median(g)) if g else 500)   # negativo = supuesto
        cov=known/len(src['mods'])
        stats[cat or b['t']]=round(cov,2)
        et=b['t']
        if et=='Staff' and b.get('st')=='Warstaff': et='Warstaff'
        if et=='Shield': et=ESK['Shield'].get(b.get('st') or '','')
        key[k]=len(pools)
        pools.append({'type':b['t'],'sub':b.get('st'),'mods':src['mods'],'des':src['des'],'es':et})
        weights.append({'q':2 if known and not hb[cat].get('weightsAssumed') and cov>.97 else 1 if known else 0,'cov':round(cov,3),'w':w if known else None})
    nb={x:b[x] for x in ('n','t','st','l','imp') if b.get(x)}; nb['p']=key[k]; bases.append(nb)
used=set(m for p in pools for m in p['mods']+p['des'])|set(v for e in d['essences'] for v in e['m'].values())
out={'pools':pools,'bases':sorted(bases,key=lambda b:(b['t'],b.get('st') or '',b['l'])),'mods':{k:v for k,v in d['mods'].items() if k in used},
 'essences':[{'n':e['n'],'ty':e['ty'],'l':e['l'],'m':e['m']} for e in d['essences']],
 'esp':d.get('esp',[])}
json.dump(out,open(D+'/crafteo.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump({'version':'1.0.0','fuente':'POE2_HTC (Dboire9), pesos de poe2db reunidos por Krakenbul y Prohibited Library','licencia':'AGPL-3.0','url':'https://github.com/Dboire9/POE2_HTC','nota':'Valores negativos: supuestos por falta de dato. Reemplaza este archivo para actualizar los pesos.','grupos':weights},open(D+'/pesos.json','w'),separators=(',',':'),ensure_ascii=False)
print(len(bases),'bases',len(pools),'grupos'); print(dict(stats)); print(collections.Counter(w['q'] for w in weights))
# traducciones
R=EE+'/renderer/public/data/'
names={};icons={}
for l in open(R+'es/items.ndjson'):
    if l.strip():
        x=json.loads(l)
        if x.get('name') and x['name']!=x['refName']: names[x['refName']]=x['name']
        if x.get('icon','').startswith('http'): icons[x['refName']]=x['icon']
def load(lang):
    o={}
    for l in open(R+lang+'/stats.ndjson'):
        if l.strip():
            x=json.loads(l)
            for i,y in enumerate(x.get('stats') or [x]):
                if 'ref' in y: o[y['ref']+('' if not i else '\0%d'%i)]=y
    return o
en,es=load('en'),load('es');T={}
for ref,x in en.items():
    y=es.get(ref)
    if not y: continue
    a,b=x['matchers'],y['matchers']
    if any('value' in m for m in a+b):
        bv={(m.get('value'),bool(m.get('negate'))):m for m in b}; pairs=[(m,bv[(m.get('value'),bool(m.get('negate')))]) for m in a if (m.get('value'),bool(m.get('negate'))) in bv]
        if len(set((m.get('value'),bool(m.get('negate'))) for m in a))!=len(a): pairs=[]
    else:
        an={bool(m.get('negate')):m for m in reversed(a)}; bn={bool(m.get('negate')):m for m in reversed(b)}
        pairs=[(an[k],bn[k]) for k in an if k in bn]
    for m,n in pairs:
        if m['string']!=n['string']: T.setdefault(m['string'].strip().replace('\n',' '),n['string'].strip().replace('\n',' '))
# combinaciones: «frase base» + condición conocida, tomadas de las propias traducciones del juego
COND={'while holding a Shield':'mientras sostienes un escudo','while moving':'mientras te mueves','while stationary':'mientras estás inmóvil','while Surrounded':'mientras estás rodeado','while Shapeshifted':'mientras estás transformado','while Leeching':'mientras absorbes','while Bleeding':'mientras sangras','while on Low Life':'mientras tienes poca vida','while on Full Life':'mientras tienes la vida completa','while Dual Wielding':'mientras llevas un arma en cada mano','if you have been Hit Recently':'si has recibido un golpe recientemente',"if you haven't been Hit Recently":'si no has recibido ningún golpe recientemente','if you have Killed Recently':'si has matado recientemente',"if you haven't been Stunned Recently":'si no te han aturdido recientemente',"if you've dealt a Critical Hit Recently":'si has infligido un golpe crítico recientemente'}
json.dump({'c':COND,'n':names,'s':T},open(D+'/es.json','w'),ensure_ascii=False,separators=(',',':'))
# identificadores de la web de comercio oficial, para abrir búsquedas ya rellenas
TR={}
for l in open(R+'en/stats.ndjson'):
    if not l.strip(): continue
    x=json.loads(l)
    for y in x.get('stats') or [x]:
        e=((y.get('trade') or {}).get('ids') or {}).get('explicit')
        if not e: continue
        for m in y['matchers']:
            if 'value' in m: continue
            TR.setdefault(m['string'].replace('\n',' ').lower(),('-' if m.get('negate') else '')+e[0].split('stat_')[1])
json.dump(TR,open(D+'/comercio.json','w'),ensure_ascii=False,separators=(',',':'))
# bases que la fuente de iconos aún no tiene: se guarda con «~» la imagen de un único de esa misma base
for n,(b,u) in json.load(open(os.path.dirname(os.path.abspath(__file__))+'/iconos_unicos.json')).items():
    u='https://web.poecdn.com/gen/image/'+u; icons.setdefault(n,u)
    if b not in icons: icons.setdefault('~'+b,u)
json.dump(icons,open(D+'/iconos.json','w'),separators=(',',':'))
print(len(names),'nombres',len(T),'frases',len(icons),'iconos')
# cobertura de frases
num=re.compile(r'[+-]?\(?-?\d+(?:\.\d+)?(?:[–-]-?\d+(?:\.\d+)?)?\)?')
def tr(s):
    for f in (lambda s:re.sub(r'\(-?[\d.]+--?[\d.]+\)|-?\d+(?:\.\d+)?','#',s),lambda s:re.sub(r'[+-]?(?:\(-?[\d.]+--?[\d.]+\)|\d+(?:\.\d+)?)','#',s)):
        t=f(s)
        if t in T: return True
    return s in T
L=[l for m in out['mods'].values() for l in m['x']]; mi=[l for l in L if not tr(l)]
print('mods traducibles',1-len(mi)/len(L),list(dict.fromkeys(mi))[:12])
A=[s for n in json.load(open(D+'/arbol.json'))['nodes'] for s in n['s']]; mi=[l for l in A if not tr(l)]; print('árbol traducible',1-len(mi)/len(A),list(dict.fromkeys(mi))[:6])
