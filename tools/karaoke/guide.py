# Makes the robot "guide vocal" on karaoke.html: spoken by Kokoro (Apache 2.0), then retuned to a melody with WORLD.
# Needs pyworld, onnxruntime, soundfile and, in the working folder, m.onnx (onnx/model.onnx), tok.json (tokenizer.json) and heart.bin
# (voices/af_heart.bin) from huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX-timestamped.
# Run: python guide.py guide.wav [beats per minute]. It also writes marks.json, when each syllable starts, for the words on the page.
import json,numpy as np,onnxruntime as ort,pyworld as pw,soundfile as sf,sys
voc=json.load(open('tok.json'))['model']['vocab']
V=np.fromfile('heart.bin',np.float32).reshape(-1,1,256)
o=ort.SessionOptions();o.intra_op_num_threads=4
S=ort.InferenceSession('m.onnx',o)
# Daisy Bell (Harry Dacre, 1892), chorus, G major. Syllable: onset|vowel|coda, note, beats. A space starts a word.
G4,A4,B4,C5,D5,Fs4,E4,D4=67,69,71,72,74,66,64,62
L=[
 [(' d|ˈA|',D5,3),('z|i|',B4,3),(' d|ˈA|',G4,3),('z|i|',D4,3)],
 [(' ɡ|ˈɪ|v',E4,1),(' m|i|',Fs4,1),(' j|ʊ|ɹ',G4,1),(' |ˈæ|n',E4,2),('s|ə|ɹ',G4,1),(' d|ˈu|',D4,5.5),(None,0,.5)],
 [(' |ˌI|m',A4,3),(' h|ˈæ|f',D5,3),(' kɹ|ˈA|',B4,3),('z|i|',G4,3)],
 [(' |ˈɔ|l',E4,1),(' f|ɔ|ɹ',Fs4,1),(' ð|ə|',G4,1),(' l|ˈʌ|v',A4,2),(' |ʌ|v',B4,1),(' j|ˈu|',A4,4.5),(None,0,.5)],
 [(' |ɪ|t',B4,1),(' w|ˈO|nt',C5,1),(' b|i|',B4,1),(' |ə|',A4,1),(' st|ˈI|',D5,2),('l|ɪ|ʃ',B4,1),(' m|ˈæ|',A4,1),('ɹ|ɪ|ʤ',G4,3.5),(None,0,.5)],
 [(' |I|',A4,1),(' k|ˈæ|nt',B4,2),(' |ə|',G4,1),('f|ˈɔ|ɹd',E4,2),(' |ə|',G4,1),(' k|ˈæ|',E4,1),('ɹ|ɪ|ʤ',D4,3.5),(None,0,.5)],
 [(' b|ʌ|t',D4,1),(' j|u|l',G4,2),(' l|ˈʊ|k',B4,1),(' sw|ˈi|t',A4,2),(' |ə|',D4,1),('p|ˈɑ|n',G4,2),(' ð|ə|',B4,1),(' s|ˈi|t',A4,1)],
 [(' |ʌ|v',B4,1),(' |ə|',C5,1),(' b|ˈI|',D5,1),('s|ɪ|',B4,1),('k|ə|l',G4,1),(' b|ˈɪ|lt',A4,2),(' f|ɔ|ɹ',D4,1),(' t|ˈu|',G4,5)],
]
SR=24000;FP=5.0;BEAT=60/float(sys.argv[2] if len(sys.argv)>2 else 172);HOP=600
def say(ph):
    ids=[0]+[voc[c] for c in ph]+[0]
    w,d=S.run(None,{'input_ids':np.array([ids]),'style':V[len(ids)-2],'speed':np.array([.75],np.float32)})
    return w[0].astype(np.float64),d[0]
t0=.5
total=sum(b for l in L for *_,b in l)*BEAT+1.2;N=int(total*1000/FP)
f0=np.zeros(N);nf=pw.get_cheaptrick_fft_size(SR)//2+1
sp=np.full((N,nf),1e-12);ap=np.ones((N,nf));t=t0;marks=[]
def put(a,b,srcpos,note,line,force):
    fs,ss,aa=line
    for k,i in enumerate(range(a,b)):
        if i>=N:break
        s=srcpos[k];j=int(np.clip(s,0,len(fs)-2));r=np.clip(s-j,0,1)
        sp[i]=np.exp((1-r)*np.log(ss[j])+r*np.log(ss[j+1]));ap[i]=(1-r)*aa[j]+r*aa[j+1]
        voiced=fs[j]>0
        f0[i]=note if (force or voiced) else 0
        if force:
            if not voiced:ap[i]=np.minimum(ap[i],np.linspace(.03,.6,nf))
            sp[i]*=(lev/max(sp[i].mean(),1e-9))**.7 # sung vowels at an even loudness
fr=lambda s:int(round(s*1000/FP))
for l in L:
    ph='';span=[]
    for s in l:
        if s[0] is None:continue
        on,v,co=s[0].split('|');p=ph
        a=len(ph);ph+=on;b=len(ph);ph+=v;c=len(ph);ph+=co;d=len(ph)
        span.append((a+(on[:1]==' '),b,c,d))
    ph=ph.strip()+'.';span=[tuple(x-1 for x in q) for q in span]
    w,d=say(ph);e=np.maximum(0,np.concatenate([[0],np.cumsum(d)])-3)*HOP/SR*1000/FP # the model's timings run 3 steps late
    f,tt=pw.harvest(w,SR,f0_floor=90,f0_ceil=500,frame_period=FP);ss=pw.cheaptrick(w,f,tt,SR);aa=pw.d4c(w,f,tt,SR);line=(f,ss,aa);lev=np.median(ss.mean(1)[f>0])*1.6
    notes=[];q=t
    for s in l:
        if s[0] is not None:notes.append([q,q+s[2]*BEAT,s[1],s[0]])
        q+=s[2]*BEAT
    for k,(st,en,note,_) in enumerate(notes):
        a,b,c,dd=[e[x+1] for x in span[k]] # +1: start pad
        nextOn=0
        if k+1<len(notes) and abs(notes[k+1][0]-en)<1e-6:
            na,nb=e[span[k+1][0]+1],e[span[k+1][1]+1];nextOn=min(nb-na,24)
        on=min(b-a,24);V0=fr(st);E=int(fr(en)-nextOn);co=min(dd-c,24,(E-V0)*.45)
        hz=440*2**((note-69)/12)
        n=int(round(on));put(V0-n,V0,np.linspace(a,b,n,endpoint=False),hz,line,False)
        m=int(E-round(co)-V0);x=np.linspace(0,1,m);warp=np.interp(x,[0,.12,.8,1],[.02,.3,.6,1])
        put(V0,V0+m,b+(c-b)*warp,hz,line,True)
        n=E-V0-m;put(V0+m,E,np.linspace(c,dd,n,endpoint=False),hz,line,False)
        marks.append((V0*FP/1000,en,note,_))
    t=q
# singing pitch: glide between notes, vibrato that grows on held ones
v=f0>0;lg=np.where(v,np.log2(np.where(v,f0,1)),np.nan);idx=np.arange(N);lg=np.interp(idx,idx[v],lg[v])
k=np.hanning(17);k/=k.sum();lg=np.convolve(np.pad(lg,8,'edge'),k,'valid')
vib=np.zeros(N)
for a,b,_,_s in marks:
    i,j=fr(a),fr(b)
    if b-a>.6:
        x=np.arange(j-i)*FP/1000;vib[i:j]=np.clip((x-.35)/.4,0,1)*np.sin(2*np.pi*5.4*(x-.35))*.28/12*np.clip((b-a-x)/.12,0,1)
rng=np.random.default_rng(1);dr=np.convolve(rng.normal(size=N),np.hanning(60)/30,'same');lg+=vib+dr/dr.std()*.05/12
f0=np.where(v,2**lg,0)
y=pw.synthesize(f0,sp.copy(order='C'),ap.copy(order='C'),SR,FP)
y*=.8/np.abs(y).max();sf.write(sys.argv[1],y,SR,subtype='PCM_16')
json.dump([[round(a,3),round(b,3),n,s] for a,b,n,s in marks],open('marks.json','w'),ensure_ascii=False)
print(len(y)/SR)
