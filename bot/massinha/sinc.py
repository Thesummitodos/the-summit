"""sinc.py pasta: duração de cada cena, legendas de tudo que é falado, trilha e efeitos. Gera sincronia.json, voz/voz.wav, trilha.wav"""
import json, os, sys, wave, unicodedata, numpy as np
D=os.path.abspath(sys.argv[1]); C=json.load(open(D+"/roteiro.json"))["cenas"]; W=json.load(open(D+"/voz/palavras.json")); SR=24000; t=0.; dur,ini,leg,ped={}, {}, [], []
def letras(x): return "".join(q for q in unicodedata.normalize("NFD",x.lower()) if q.isalnum())
def inicios(blocos,ws):
    """índice da primeira palavra falada de cada bloco, contando letras (não depende de como a voz separa as palavras)"""
    r=[]; k=0; feito=0; alvo=0
    for b in blocos:
        while k<len(ws)-1 and feito<alvo-1: feito+=len(letras(ws[k][0])); k+=1
        r.append(k); alvo+=len(letras(b))
    return r
for n,c in enumerate(C):
    x=np.fromfile(f"{D}/voz/{c['id']}.f32","<f4").copy(); i=np.where(abs(x)>.01)[0]; a=max(0,i[0]-300); x=x[a:min(len(x),i[-1]+1800)]; q=x[abs(x)>.02]; x*=.11/np.sqrt((q**2).mean()); w=[(p,s-a/SR,e-a/SR) for p,s,e in W[c["id"]]]
    em=t+(.35 if n==0 else .10); ult=n+1==len(C); poses=max(26 if not ult else 40,int(np.ceil(((em-t)+len(x)/SR+(.6 if ult else .16))*12))); dur[c["id"]]=poses; ini[c["id"]]=t; ped.append((em,x)); B=[b.strip() for b in c["tela"].split("|")]
    F=[q.strip() for q in c["fala"].split("|")]; assert len(F)==len(B),(c["id"],"fala e tela com número diferente de blocos"); I=inicios(F,w)+[len(w)]
    for j,b in enumerate(B): s=em+max(0,w[I[j]][1]); f=em+w[I[j+1]][1] if I[j+1]<len(w) else em+w[-1][2]+.2; leg.append([s,f,b,c["id"]])
    t+=poses/12
y=np.zeros(int(t*SR)+SR,"f4")
for a,x in ped: i=int(a*SR); y[i:i+len(x)]+=x
f=wave.open(D+"/voz/voz.wav","wb"); f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((np.clip(y,-1,1)*32767).astype("<i2").tobytes()); f.close()
json.dump(dict(dur=dur,ini=ini,leg=leg,tot=t),open(D+"/sincronia.json","w"),ensure_ascii=False,indent=1); print("total %.1f s, %d poses"%(t,sum(dur.values()))); [print("%5.2f-%5.2f %s"%(a,b,x)) for a,b,x,_ in leg]
# música e efeitos: instrumentos do primeiro filme (som.py), arranjo pelo clima do roteiro
s=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"motor","som_base.py")).read(); topo=s[:s.index('ap = T("c04"')]; fim=s[s.index("# abafa e dá"):]; G={"__file__":D+"/som.py","__name__":"som"}; exec(topo,G)
ult=C[-1]["id"]; G["trecho"](0,ini[ult]+2.6,["C","F","G","C","Am","F","G","C"],126,G["alegre"])
for j,m in enumerate((48,60,64,67,72,76,84)): G["poe"](G["mus"],G["piano"](m,1.6),ini[ult]+2.7+j*.03,.40)
for c in C:
    a=ini[c["id"]]; P=lambda x,p,v: G["poe"](G["efe"],x,a+p/12,v)
    if c is not C[0]: P(G["boop"](260,620,.16),1,.18)
    if c["cenario"].startswith("p_") and c["cenario"]!="p_final": [P(G["batida"](170,.2),p,.40) for p in ((3,15) if c["cenario"] in("p_antes_agora","p_votacao") else (3,))]
    if c["cenario"]=="p_sobe": [P(G["boop"](300+q*90,420+q*110,.12),6+q*2,.16) for q in range(5)]
    if c["cenario"]=="p_final": [P(G["batida"](150+14*j,.11),8+j*1.8,.35) for j in range(9)]
    if c.get("balao"): P(G["boop"](420,840,.18),7,.2)
sys.argv=["som",D+"/trilha.wav"]; exec(fim.split('print("duração"')[0],G)
