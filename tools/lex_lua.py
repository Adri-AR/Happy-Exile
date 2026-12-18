import re,sys
# Tokenizador de Lua (con las extensiones de LuaJIT 3). Devuelve lista de (tipo, texto, espacio_previo)
OPS3=['~>>=','<<=','>>=','~>>','...','..=']
OPS2=['==','~=','<=','>=','..','::','!=','&&','||','<<','>>','+=','-=','*=','/=','%=','&=','|=','~=','?.','??','->']
WS=re.compile(r'[ \t\r\n]+'); LC=re.compile(r'--\[(=*)\[|--[^\n]*'); LS=re.compile(r'\[(=*)\[')
NUM=re.compile(r'0[xX][0-9a-fA-F_]*(?:\.[0-9a-fA-F_]*)?(?:[pP][+-]?\d+)?|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?')
NAME=re.compile(r'[A-Za-z_][A-Za-z_0-9]*')
def lex(s):
    i=0;n=len(s);out=[];ws=''
    while i<n:
        c=s[i]
        if c in ' \t\r\n':
            m=WS.match(s,i); ws+=m.group(0); i=m.end(); continue
        if c=='-' and s.startswith('--',i):
            m=LC.match(s,i)
            if m.group(1) is not None:
                e=s.find(']'+m.group(1)+']',m.end()); j=n if e<0 else e+len(m.group(1))+2
            else: j=m.end()
            ws+=s[i:j]; i=j; continue
        if c=='[':
            m=LS.match(s,i)
            if m:
                e=s.find(']'+m.group(1)+']',m.end()); j=n if e<0 else e+len(m.group(1))+2
                out.append(('str',s[i:j],ws));ws='';i=j;continue
        if c in '"\'':
            j=i+1
            while j<n and s[j]!=c:
                j+=2 if s[j]=='\\' else 1
            j+=1; out.append(('str',s[i:j],ws));ws='';i=j;continue
        if c.isdigit() or (c=='.' and i+1<n and s[i+1].isdigit()):
            m=NUM.match(s,i)
            if m and m.group(0): out.append(('num',m.group(0),ws));ws='';i=m.end();continue
        if c.isalpha() or c=='_':
            m=NAME.match(s,i); out.append(('name',m.group(0),ws));ws='';i=m.end();continue
        for L,L2 in ((4,OPS3),(3,OPS3),(2,OPS2)):
            t=s[i:i+L]
            if t in L2: out.append(('op',t,ws));ws='';i+=L;break
        else:
            out.append(('op',c,ws));ws='';i+=1
    return out,ws
if __name__=='__main__':
    import os,collections
    cnt=collections.Counter(); ex={}
    for d,_,fs in os.walk(sys.argv[1]):
        for f in fs:
            if not f.endswith('.lua') or '/Export' in d: continue
            p=os.path.join(d,f); s=open(p,encoding='utf-8',errors='replace').read()
            toks,_=lex(s)
            for k,(t,x,w) in enumerate(toks):
                if t=='op' and x in ('+=','-=','*=','/=','%=','&=','|=','..=','!=','&&','||','!','?.','??','&','|','<<','>>','~>>','?',':>','->'):
                    cnt[x]+=1; ex.setdefault(x,(p,' '.join(y for _,y,_ in toks[max(0,k-4):k+6])))
                if t=='name' and x in ('continue','const'): cnt[x]+=1; ex.setdefault(x,(p,' '.join(y for _,y,_ in toks[max(0,k-4):k+6])))
                if t=='num' and '_' in x: cnt['num_']+=1; ex.setdefault('num_',(p,x))
    for k,v in cnt.most_common(): print(k,v,ex[k])
