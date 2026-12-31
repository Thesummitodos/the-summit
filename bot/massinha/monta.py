"""monta.py pasta saida.mp4: quadros + legendas + trilha"""
import json, os, subprocess, sys
D=os.path.abspath(sys.argv[1]); A=os.path.dirname(os.path.abspath(__file__))+"/motor"; OUT=os.path.abspath(sys.argv[2]); S=json.load(open(D+"/sincronia.json")); L=[]; h=lambda p:f"0:{int(p//60):02d}:{p%60:05.2f}"
for c,n in S["dur"].items():
    # stop motion: 8 poses por segundo (cada pose fica 3 quadros de 24 fps); a cena mantém a duração exata
    t=0
    while t<2*n:
        q=min(3,2*n-t); a=f"{D}/quadros/{c}/{t//2:04d}.png"; os.path.exists(a) or sys.exit("falta "+a); L+=[f"file '{a}'",f"duration {q/24:.7f}"]; t+=q
L+=[f"file '{a}'","duration 1.1666667",f"file '{a}'"]; open(D+"/lista.txt","w").write("\n".join(L))
ev="\n".join(f"Dialogue: 0,{h(a)},{h(b)},L,,0,0,0,,{{\\an5\\pos(540,1650)\\fscx88\\fscy88\\t(0,90,\\fscx100\\fscy100)}}{x}" for a,b,x,c in S["leg"])
open(D+"/legenda.ass","w").write("[Script Info]\nPlayResX: 1080\nPlayResY: 1920\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, BorderStyle, Outline, Shadow, Alignment\nStyle: L,Alfa Slab One,80,&H0024E6FF,&H00122038,&H80000000,0,1,5,3,5\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"+ev)
subprocess.run([os.environ.get("FFMPEG","ffmpeg"),"-v","error","-y","-f","concat","-safe","0","-i","lista.txt","-i","trilha.wav","-vf",f"fps=24,scale=1080:1920:flags=lanczos,ass=legenda.ass:fontsdir={os.path.relpath(A,D)},format=yuv420p","-c:v","libx264","-preset","slow","-profile:v","main","-level","4.0","-crf","18","-maxrate","6M","-bufsize","10M","-c:a","aac","-b:a","192k","-af","loudnorm=I=-15:TP=-1.5","-ar","48000","-t",str(S["tot"]+14/12),"-movflags","+faststart",OUT],cwd=D,check=True); print("pronto",S["tot"]+14/12)
