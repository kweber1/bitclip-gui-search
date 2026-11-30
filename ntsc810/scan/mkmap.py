import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, collections, struct
tris=[list(map(int,l.split())) for l in open('tris.txt')]
cl=collections.OrderedDict()
for l in open('clips-near.txt'):
    a=l.split(); k=(a[1],a[2]); d=cl.setdefault(k,[float(a[3]),float(a[4]),[]]); d[2].append(int(a[5])*0.004)
pts=sorted(cl.values()); print(len(pts))
fig,(ax,bx)=plt.subplots(1,2,figsize=(15,7.5),dpi=150)
for t in tris:
    v=t[3:]; ys=[v[1],v[4],v[7]]
    if max(ys)>40 or min(ys)<-40: continue
    xs=[v[0],v[3],v[6],v[0]]; zs=[v[2],v[5],v[8],v[2]]
    for a_ in (ax,bx): a_.plot(xs,zs,color='#9aa0a6',lw=0.7,zorder=1)
ax.plot([-242,119],[776,776],color='#b3261e',lw=4,zorder=3); ax.text(-60,781,'810 note door',color='#b3261e',fontsize=11,ha='center')
sx,sz=-49.089127,674.326111
ax.scatter([sx],[sz],s=70,color='#1a73e8',zorder=5); ax.annotate('start (use-2)',(sx,sz),(sx-58,sz+14),fontsize=10,color='#1a73e8',arrowprops=dict(arrowstyle='-',color='#1a73e8'))
ax.plot([pts[0][0],pts[-1][0]],[pts[0][1],pts[-1][1]],color='#188038',lw=5,zorder=6,solid_capstyle='round')
ax.annotate('all %d clip spots\n(0.6 units of this seam)'%len(pts),(pts[len(pts)//2][0],pts[len(pts)//2][1]),(-10,628),fontsize=10,color='#188038',arrowprops=dict(arrowstyle='->',color='#188038'))
ax.scatter([-387],[406],s=1); ax.set_xlim(-140,140); ax.set_ylim(600,800); ax.set_aspect('equal'); ax.set_xlabel('x'); ax.set_ylabel('z'); ax.set_title('810 room, in front of the door (floor seams in grey)')
w=[max(p[2])-min(p[2]) for p in pts]
sc=bx.scatter([p[0] for p in pts],[p[1] for p in pts],c=w,cmap='viridis',s=26,zorder=5); cb=plt.colorbar(sc,ax=bx,shrink=0.8); cb.set_label('how much the start-floor height can vary (units)')
kx,kz=-44.9949608,658.092285
bx.scatter([kx],[kz],s=160,facecolors='none',edgecolors='#b3261e',lw=2,zorder=6); bx.annotate('your spot',(kx,kz),(kx+0.06,kz-0.07),fontsize=10,color='#b3261e',arrowprops=dict(arrowstyle='-',color='#b3261e'))
bx.set_xlim(pts[0][0]-0.08,pts[-1][0]+0.08); bx.set_ylim(pts[0][1]-0.08,pts[-1][1]+0.08); bx.set_aspect('equal'); bx.set_xlabel('x'); bx.set_ylabel('z'); bx.set_title('Zoom: the %d clip spots (each dot is one exact position)'%len(pts))
fig.suptitle('NTSC 810: spots where the egg-lag punch cancel clips (A held the whole jump, pause on update 20)',fontsize=13)
plt.tight_layout(); plt.savefig('../../Claude outputs/810-ntsc-clip-spots-map.png')
open('../../Claude outputs/810-ntsc-clip-spots-177.csv','w').write('x,z,x_bits,z_bits,start_floor_height_min,start_floor_height_max\n'+''.join('%.9g,%.9g,%s,%s,%.3f,%.3f\n'%(v[0],v[1],k[0],k[1],min(v[2]),max(v[2])) for k,v in sorted(cl.items(),key=lambda kv:kv[1][0])))
print(pts[0][:2],pts[-1][:2])
