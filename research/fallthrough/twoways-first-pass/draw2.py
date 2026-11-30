import json, math
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection, LineCollection
import numpy as np
M=json.load(open('tris.json')); R=json.load(open('twoways-spots.json'))
NAME={'0x0D':'Bubblegloop Swamp','0x1B':'Mad Monster Mansion (grounds)','0x1C':'Mad Monster Mansion - church','0x1D':'Mad Monster Mansion - cellar','0x31':'Rusty Bucket Bay','0x37':'Rusty Bucket Bay - container 1','0x3E':'Rusty Bucket Bay - container 2','0x43':'Click Clock Wood - Spring','0x44':'Click Clock Wood - Summer','0x45':'Click Clock Wood - Autumn','0x75':"Grunty's Lair - Mad Monster Mansion lobby",'0x76':"Grunty's Lair - 640 note door room",'0x7A':"Grunty's Lair - crypt",'0x93':"Grunty's Lair - Door of Grunty room"}
def prep(T):
    A=np.array(T,float); n=np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]); m=np.linalg.norm(n,axis=1); m[m==0]=1; return A,n[:,1]/m
def draw(ax,A,ny,ylo,yhi,lw=0.3):
    ys=A[:,:,1]; keep=(ys.max(axis=1)>=ylo)&(ys.min(axis=1)<=yhi)
    f=keep&(ny>0.7); wl=keep&(abs(ny)<0.4)
    if f.any():
        o=np.argsort(ys[f].mean(axis=1)); P=A[f][o][:,:,[0,2]]; pc=PolyCollection(P,array=ys[f].mean(axis=1)[o],cmap='YlGnBu_r',edgecolors='none',alpha=0.9); ax.add_collection(pc)
    if wl.any():
        W=A[wl]; segs=np.concatenate([W[:,[0,1]][:,:,[0,2]],W[:,[1,2]][:,:,[0,2]],W[:,[2,0]][:,:,[0,2]]]); ax.add_collection(LineCollection(segs,colors='#333333',linewidths=lw,alpha=0.55))
    ax.set_aspect('equal'); ax.invert_yaxis()
def col(s): return '#e74c3c' if (s['w1_ntsc']+s['w1_pal']>=6 or s['w2_ntsc']+s['w2_pal']>=2) else '#f39c12'
for mp in sorted(M):
    S=[s for s in R if s['map']==mp]; A,ny=prep(M[mp]); n=len(S); rows=1+math.ceil(n/4)
    fig=plt.figure(figsize=(14,6+3.9*(rows-1))); gs=fig.add_gridspec(rows,4,height_ratios=[1.6]+[1]*(rows-1))
    ax=fig.add_subplot(gs[0,:]); draw(ax,A,ny,-1e9,1e9); xs=A[:,:,0]; zs=A[:,:,2]
    # crop the overview to the spots' surroundings when the map is huge
    ax.set_xlim(xs.min()-100,xs.max()+100); ax.set_ylim(zs.max()+100,zs.min()-100)
    for i,s in enumerate(S,1):
        ax.plot(s['x'],s['z'],'o',ms=14,mfc='none',mec=col(s),mew=2.5); ax.annotate(str(i),(s['x'],s['z']),xytext=(10,-10),textcoords='offset points',fontsize=13,fontweight='bold',color=col(s))
    ax.set_title('%s (map %s) - from above; floors coloured by height (dark = low). Red = works often, orange = rarely'%(NAME.get(mp,mp),mp),fontsize=12); ax.set_xlabel('X'); ax.set_ylabel('Z')
    for i,s in enumerate(S,1):
        a=fig.add_subplot(gs[1+(i-1)//4,(i-1)%4]); draw(a,A,ny,s["y"]-150,s["y"]+300,lw=0.6); a.set_xlim(s['x']-300,s['x']+300); a.set_ylim(s['z']+300,s['z']-300)
        a.plot(s['x'],s['z'],'*',ms=20,color=col(s),mec='k')
        import re; aft=', '.join(re.sub(r' \d+$','',t.strip()) for t in s['after'].split(',')) if s['after'] else ''
        a.set_title('%d: X %d  Y %d  Z %d\ntrot jump %d/5 NTSC, %d/5 PAL | plain trot %d/7, %d/7\nbelow: %s'%(i,s['x'],s['y'],s['z'],s['w1_ntsc'],s['w1_pal'],s['w2_ntsc'],s['w2_pal'],(aft + (' (' + s['land'] + ')' if s['land'] else '') or '?')),fontsize=8.5); a.tick_params(labelsize=7)
    fig.tight_layout(); fig.savefig('twoways-%s.png'%mp,dpi=105); plt.close(fig); print(mp,n)
