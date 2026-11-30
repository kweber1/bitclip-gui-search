# Claude 2026-11-29: top-down maps of the DoG-skip-shape spots (from wedge-candidates-v3.csv)
import json, csv, math, collections
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib.collections import PolyCollection, LineCollection
import numpy as np
M=json.load(open('maps-tris.json')); R=[x for x in csv.DictReader(open('wedge-candidates-v3.csv')) if not x['name'].startswith('Cs ') and x['map']!='0x91']
NAME={'0x93':"Door of Grunty room (Grunty's Lair)",'0x05':"Treasure Trove Cove - Blubber's ship",'0x2A':'Mad Monster Mansion - feather room','0x1C':'Mad Monster Mansion - church','0x1D':'Mad Monster Mansion - cellar','0x6A':"Grunty's Lair - TTC / Clanker's Cavern puzzle room",'0x72':"Grunty's Lair - Bubblegloop Swamp lobby",'0x8C':"Banjo's house"}
BEST={('0x93',2178,1809),('0x05',-53,-263),('0x2A',382,448)}
door=json.load(open('asset550-door-model.json')); yw=math.radians(287); cs,sn=math.cos(yw),math.sin(yw)
DV=[(2123+v[0]*4.1*cs+v[2]*4.1*sn,240+v[1]*4.1,1431-v[0]*4.1*sn+v[2]*4.1*cs) for v in door['vertices']]; DT=[[DV[t[0]],DV[t[1]],DV[t[2]]] for t in door['collision']['triangles']]
def ny(t):
    a,b,c=np.array(t,float); n=np.cross(b-a,c-a); m=np.linalg.norm(n); return n[1]/m if m else 0
def draw(ax,T,ylo,yhi,extra=None,lw=0.3):
    fl=[]; cols=[]; wl=[]
    for t in T:
        ys=[p[1] for p in t]
        if max(ys)<ylo or min(ys)>yhi: continue
        n=ny(t)
        if n>0.7: fl.append((sum(ys)/3,[(p[0],p[2]) for p in t]))
        elif abs(n)<0.4: 
            for i in range(3): wl.append([(t[i][0],t[i][2]),(t[(i+1)%3][0],t[(i+1)%3][2])])
    fl.sort(key=lambda f:f[0])
    if fl:
        ys=np.array([f[0] for f in fl]); pc=PolyCollection([f[1] for f in fl],array=ys,cmap='YlGnBu_r',edgecolors='none',alpha=0.9); ax.add_collection(pc)
    ax.add_collection(LineCollection(wl,colors='#333333',linewidths=lw,alpha=0.6))
    if extra: ax.add_collection(LineCollection([[(t[i][0],t[i][2]),(t[(i+1)%3][0],t[(i+1)%3][2])] for t in extra for i in range(3)],colors='#c0392b',linewidths=0.6))
    ax.set_aspect('equal'); ax.invert_yaxis()
for mp in M:
    S=[x for x in R if x['map']==mp]
    if not S: continue
    T=M[mp]; n=len(S); cols=min(n,3); rows=1+math.ceil(n/3)
    fig=plt.figure(figsize=(13,5.2*rows)); gs=fig.add_gridspec(rows,3)
    ax=fig.add_subplot(gs[0,:]); xs=[p[0] for t in T for p in t]; zs=[p[2] for t in T for p in t]
    draw(ax,T,-1e9,1e9); ax.set_xlim(min(xs)-100,max(xs)+100); ax.set_ylim(max(zs)+100,min(zs)-100)
    for i,s in enumerate(S,1):
        x,z=float(s['x']),float(s['z']); best=(mp,int(x),int(z)) in BEST
        ax.plot(x,z,'o',ms=16,mfc='none',mec='#e74c3c' if best else '#f39c12',mew=3); ax.annotate(str(i),(x,z),xytext=(14,-14),textcoords='offset points',fontsize=15,fontweight='bold',color='#e74c3c' if best else '#d68910')
    ax.set_title('%s  (map %s) - whole map from above, floors coloured by height (dark = low)'%(NAME[mp],mp),fontsize=13); ax.set_xlabel('X'); ax.set_ylabel('Z')
    for i,s in enumerate(S,1):
        a=fig.add_subplot(gs[1+(i-1)//3,(i-1)%3]); x,y,z=float(s['x']),float(s['y']),float(s['z']); best=(mp,int(x),int(z)) in BEST
        draw(a,T,y-120,y+260,extra=DT if mp=='0x93' else None,lw=0.6); a.set_xlim(x-330,x+330); a.set_ylim(z+330,z-330)
        a.plot(x,z,'*',ms=22,color='#e74c3c' if best else '#f39c12',mec='k')
        a.set_title('%d: X %s  Y %s  Z %s\nledge %s high%s'%(i,s['x'],s['y'],s['z'],s['ledge'],'   << full match' if best else ('' if s['partner']!='none' else '   (no second wall found)')),fontsize=11); a.set_xlabel('X'); a.set_ylabel('Z')
    fig.tight_layout(); fig.savefig('spots-%s.png'%mp,dpi=110); plt.close(fig); print(mp,n)
