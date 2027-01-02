import subprocess,sys,threading,time,os
W=open('we.txt').read().split('\n'); W=[w for w in W if w]; N=len(W); C=1500; P=[W[i:i+C] for i in range(0,N,C)]; wy=open('wy.txt','w'); zam=threading.Lock(); t=time.time(); st=[0,0]
def jeden(L):
    while L:
        r=subprocess.run(['./dach'],input='\n'.join(L)+'\n',capture_output=True,text=True,timeout=3000); o=[x for x in r.stdout.split('\n') if x]
        if r.returncode==0 and len(o)>=len(L): break_=True
        else: break_=False
        with zam: wy.write('\n'.join(o)+('\n' if o else '')); st[0]+=len(o)
        if break_: return
        st[1]+=1; L=L[len(o)+1:]
def prac():
    while True:
        with zam:
            if not P: return
            L=P.pop()
        jeden(L)
T=[threading.Thread(target=prac) for _ in range(2)]; [x.start() for x in T]
while any(x.is_alive() for x in T): time.sleep(20); print(round(time.time()-t),st,N,flush=True)
wy.close(); print('koniec',st)
