"""Traduce las extensiones de sintaxis de LuaJIT 3 que usa Path of Building 2 a Lua 5.2 normal. Uso: traducir.py <carpeta>  (reescribe los .lua)"""
import sys,os,re
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lex_lua import lex
KW={'and','break','do','else','elseif','end','false','for','function','goto','if','in','local','nil','not','or','repeat','return','then','true','until','while'}
OPEN={'(':')','[':']','{':'}'}; CLOSE={')':'(',']':'[','}':'{'}
def txt(toks): return ''.join(w+x for _,x,w in toks)
def match_open(toks,j):
    d=0
    while j>=0:
        x=toks[j][1]
        if toks[j][0]=='op':
            if x in CLOSE: d+=1
            elif x in OPEN:
                d-=1
                if d==0: return j
        j-=1
    raise ValueError('sin abrir')
def match_close(toks,j):
    d=0
    while j<len(toks):
        x=toks[j][1]
        if toks[j][0]=='op':
            if x in OPEN: d+=1
            elif x in CLOSE:
                d-=1
                if d==0: return j
        j+=1
    raise ValueError('sin cerrar')
def prefix_start(toks,j):
    """toks[j] es el último token de una expresión de prefijo (a.b[c](d):e ...). Devuelve donde empieza."""
    while True:
        t,x,_=toks[j]
        if t=='op' and x in CLOSE:
            o=match_open(toks,j)
            p=toks[o-1] if o>0 else None
            if x==')' and not (p and (p[0] in('name','str') and p[1] not in KW or p[1] in(')',']','}'))): return o
            if o==0: return o
            j=o-1; continue
        if t=='name' and x not in KW or t=='str':
            if j>0 and toks[j-1][0]=='op' and toks[j-1][1] in('.',':') :
                j-=2; continue
            return j
        raise ValueError('prefijo raro: '+x)
def chain_end(toks,k):
    """k = primer token de la parte que sigue a ?. ; devuelve índice (excl.) del final de la cadena."""
    n=len(toks); i=k
    if toks[i][1]=='[': i=match_close(toks,i)+1
    elif toks[i][1]==':': i+=2; 
    elif toks[i][0]=='name': i+=1
    if toks[k][1]==':' and i<n and toks[i][1]=='(': i=match_close(toks,i)+1
    while i<n:
        t,x,w=toks[i]
        if t=='op' and x=='.' : i+=2; continue
        if t=='op' and x=='[': i=match_close(toks,i)+1; continue
        if t=='op' and x=='(' and '\n' not in w: i=match_close(toks,i)+1; continue
        if t=='op' and x==':' and i+1<n and toks[i+1][0]=='name': i+=2; 
        elif t=='str' and '\n' not in w and False: i+=1; continue
        else: break
        if i<n and toks[i][1] in('(','{') or (i<n and toks[i][0]=='str'):
            if toks[i][0]=='str': i+=1
            else: i=match_close(toks,i)+1
    return i
BIN={'and','or','+','-','*','/','%','^','..','==','~=','<','>','<=','>=',',','.',':','not','=','(','{','['}
def stmt_end(toks,i):
    d=0;n=len(toks);blk=0;pend=0
    while i<n:
        t,x,w=toks[i]
        if d==0 and blk==0:
            if t=='name' and x in('end','else','elseif','until') : return i
            if t=='op' and x==';': return i
            if i>0 and '\n' in w and toks[i-1][1] not in BIN and x not in BIN and not (t=='op' and x in (')',']','}')): return i
        if t=='op':
            if x in OPEN: d+=1
            elif x in CLOSE: d-=1; 
            if d<0: return i
        elif t=='name':
            if x=='function' or x=='repeat' or x=='if' and d==0 and blk>0: blk+=1
            elif x=='function': blk+=1
            elif x=='end' and blk>0: blk-=1
        i+=1
    return n
def mk(x,w=''): return ('op' if not x[0].isalpha() else 'name',x,w)
def fix_safe(toks):
    for k,(t,x,w) in enumerate(toks):
        if t=='op' and x=='?.':
            s=prefix_start(toks,k-1); e=chain_end(toks,k+1)
            P=toks[s:k]; suf=toks[k+1:e]
            first=suf[0]
            if first[1]=='[': joiner=[]
            elif first[1]==':': joiner=[]
            else: joiner=[('op','.','')]
            P0=[(a,b,c) for a,b,c in P]; w0=P0[0][2]
            P1=[(P0[0][0],P0[0][1],'')]+P0[1:]
            # (P and P<sufijo>)
            new=[('op','(',w0)]+P1+[('name','and',' ')]+[(a,b,(' ' if i==0 else c)) for i,(a,b,c) in enumerate(P1)]+joiner+[(a,b,c) for a,b,c in suf]+[('op',')','')]
            return toks[:s]+new+toks[e:],True
    return toks,False
def fix_lambda(toks):
    for k,(t,x,w) in enumerate(toks):
        if t=='op' and x=='|' and k+1<len(toks):
            # |a, b| -> expr
            j=k+1; ps=[]
            while j<len(toks) and toks[j][1]!='|': ps.append(toks[j][1]); j+=1
            if j+1<len(toks) and toks[j+1][1]=='->':
                e=j+2; d=0
                while e<len(toks):
                    tt,xx,ww=toks[e]
                    if tt=='op' and xx in OPEN: d+=1
                    elif tt=='op' and xx in CLOSE:
                        if d==0: break
                        d-=1
                    elif tt=='op' and xx in(',',';') and d==0: break
                    e+=1
                body=toks[j+2:e]
                new=[('name','function',w),('op','(','')]+[('op',p,'') if p==',' else ('name',p,' ' if p!=',' else '') for p in ps]+[('op',')',''),('name','return',' ')]+body+[('name','end',' ')]
                return toks[:k]+new+toks[e:],True
    return toks,False
def fix_compound(toks):
    for k,(t,x,w) in enumerate(toks):
        if t=='op' and x in('+=','-=','*=','/=','%=','..='):
            s=prefix_start(toks,k-1); e=stmt_end(toks,k+1)
            L=toks[s:k]; R=toks[k+1:e]; op=x[:-1]
            w0=L[0][2]; L1=[(L[0][0],L[0][1],'')]+L[1:]
            new=[(L[0][0],L[0][1],w0)]+L[1:]+[('op','=',' ')]+L1+[('op',op,' '),('op','(',' ')]+[(a,b,(c if i else '')) for i,(a,b,c) in enumerate(R)]+[('op',')','')]
            return toks[:s]+new+toks[e:],True
    return toks,False
def fix_continue(toks,cnt):
    # sentencias `continue` (no `goto continue` ni ::continue::)
    idx=[k for k,(t,x,w) in enumerate(toks) if t=='name' and x=='continue' and not(k>0 and (toks[k-1][1]=='goto' or toks[k-1][1]=='::'))]
    if not idx: return toks
    stack=[];loops={}  # índice del cierre -> etiqueta
    pend=[];res={}
    for k,(t,x,w) in enumerate(toks):
        if t!='name': 
            continue
        if x in('while','for'): stack.append(['pend',k])
        elif x=='do':
            if stack and stack[-1][0]=='pend': stack[-1][0]='loop'
            else: stack.append(['do',k])
        elif x in('function','if','repeat'): stack.append([x,k])
        elif x=='end': stack.pop() if stack else None; 
        elif x=='until': 
            if stack: stack.pop()
        if x=='continue' and k in idx:
            for e in reversed(stack):
                if e[0] in('loop','repeat'):
                    res[k]=e[1]; break
    # asignar etiquetas
    lab={};cl={}
    stack=[]
    for k,(t,x,w) in enumerate(toks):
        if t!='name': continue
        if x in('while','for'): stack.append(['pend',k])
        elif x=='do':
            if stack and stack[-1][0]=='pend': stack[-1][0]='loop'
            else: stack.append(['do',k])
        elif x in('function','if','repeat'): stack.append([x,k])
        elif x in('end','until'):
            if stack:
                e=stack.pop()
                if e[1] in res.values(): cl[k]=e[1]
    name={}
    for k in sorted(set(res.values())): cnt[0]+=1; name[k]=f'_cont{cnt[0]}'
    out=[]
    for k,tk in enumerate(toks):
        if k in res: out.append(('name','goto',tk[2])); out.append(('name',name[res[k]],' '))
        elif k in cl and tk[1] in('end','until'):
            out.append(('op','::',' ')); out.append(('name',name[cl[k]],'')); out.append(('op','::','')); out.append(('name',tk[1],' '))
            out[-1]=(out[-1][0],out[-1][1],tk[2] if tk[2] else ' ')
        else: out.append(tk)
    return out
def traducir(src):
    src = re.sub(r'(?m)^local _ENV = nil.*$', '-- (quitado: bloquea los globales en Lua 5.2)', src)
    toks,tail=lex(src)
    if not any(x in('?.','+=','-=','*=','/=','%=','..=','|') or x=='continue' or x=='const' or (t=='num' and '_' in x) for t,x,w in toks): return src
    for fn in (fix_lambda,fix_safe,fix_compound):
        while True:
            toks,ch=fn(toks)
            if not ch: break
    toks=fix_continue(toks,[0])
    toks=[(t,x.replace('_','') if t=='num' and '_' in x else x,w) for t,x,w in toks]
    toks=[(('name','local',w) if t=='name' and x=='const' else (t,x,w)) for t,x,w in toks]
    return txt(toks)+tail
if __name__=='__main__':
    n=0
    for d,_,fs in os.walk(sys.argv[1]):
        for f in fs:
            if f.endswith('.lua'):
                p=os.path.join(d,f); s=open(p,encoding='utf-8',errors='surrogateescape').read(); r=traducir(s)
                if r!=s: open(p,'w',encoding='utf-8',errors='surrogateescape').write(r); n+=1
    print('archivos traducidos:',n)
