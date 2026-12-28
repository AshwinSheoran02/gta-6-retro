import math,random,json,pickle
import numpy as np, networkx as nx
from shapely.geometry import *
from shapely.ops import unary_union,polygonize,split
from shapely import affinity
from shapely.prepared import prep
from shapely.strtree import STRtree
random.seed(21);rng=np.random.default_rng(4)
W,H=1120,500
def sm(p,n=12,closed=False):
    q=[];N=len(p)
    for i in range(N if closed else N-1):
        g=lambda k:p[k%N] if closed else p[max(0,min(N-1,k))]
        a,b,c,d=g(i-1),g(i),g(i+1),g(i+2)
        for j in range(n):
            t=j/n;q.append(tuple(.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t**3) for k in(0,1)))
    if not closed:q.append(p[-1])
    return q
ph=rng.uniform(0,6.28,(2,40))
def wob(x,y,amp):
    dx=dy=0
    for i,(f,a) in enumerate(((.008,1),(.019,.55),(.043,.3),(.09,.16))):
        dx+=a*math.sin(x*f+ph[0,i]+1.7*math.sin(y*f*.8+ph[1,i]));dy+=a*math.sin(y*f+ph[0,i+9]+1.7*math.sin(x*f*.8+ph[1,i+9]))
    return x+dx*amp,y+dy*amp
def rough(poly,amp):
    r=poly.exterior.segmentize(6);return Polygon([wob(x,y,amp) for x,y in r.coords]).buffer(0)

from shapely.ops import substring,nearest_points
E=Polygon()
C=LineString(sm([(95,262),(210,292),(340,272),(470,226),(600,214),(730,240),(860,262),(1010,226)],n=24)).segmentize(4);CL=C.length
def at(s,o=0):
    a=C.interpolate(s);b=C.interpolate(min(CL,s+1)) if s<CL-1 else C.interpolate(CL);a0=a if s<CL-1 else C.interpolate(CL-1);t=math.atan2(b.y-a0.y,b.x-a0.x);return (a.x-math.sin(t)*o,a.y+math.cos(t)*o),t
nof=lambda u:-(130+9*math.sin(u*9+1)+7*math.sin(u*23))+ (26 if u<.05 else 0)
sof=lambda u:97+12*math.sin(u*11+.4)+7*math.sin(u*27+2)+(38*math.exp(-((u-.03)/.09)**2))+(24*math.exp(-((u-.97)/.07)**2))+(22*math.exp(-((u-.335)/.07)**2))+(12*math.exp(-((u-.42)/.06)**2))
N=60;up=[at(CL*i/N,nof(i/N))[0] for i in range(N+1)];dn=[at(CL*i/N,sof(i/N))[0] for i in range(N,-1,-1)]
main=rough(Polygon(sm(up+[(1078,150),(1092,215),(1080,285)]+dn+[(38,372),(22,290),(34,205)],n=5,closed=True)).buffer(-14).buffer(14),4)
main=max(getattr(main,'geoms',[main]),key=lambda g:g.area)
basin=affinity.translate(affinity.rotate(box(-19,-70,19,70),2),672,322).buffer(-6).buffer(6)
creeks=unary_union([LineString(sm(p)).buffer(w) for p,w in(([(10,318),(70,330),(110,372),(118,450)],5.5),([(70,330),(100,318),(150,352),(196,440)],4.5))]+[rough(affinity.scale(Point(92,340).buffer(1),19,12),3)])
islets=[rough(affinity.scale(Point(x,y).buffer(1),a,b),3) for x,y,a,b in((300,458,20,11),(905,440,30,15))]
swampA=Polygon([(0,300),(60,306),(118,340),(190,372),(212,470),(0,470)]).intersection(main)
slips=unary_union([affinity.translate(affinity.rotate(box(-10,-26,10,26),a),x,y) for x,y,a in((950,352,8),(1012,338,-6))])
solid=main.difference(unary_union([basin,creeks,slips]));land=unary_union([solid]+islets)
R=[];off=66
P=lambda u,o:at(CL*u,o)[0]
north=[P(i/80,-66-5*math.sin(i*.33)) for i in range(3,78)];south=[P(i/80,64+11*math.sin(i*.29+1)) for i in range(77,2,-1)]
ring=LineString(sm(north[::4]+[(1040,196),(1046,250)]+south[::4]+[(72,300),(62,250)],closed=True));ring=LineString(list(ring.coords)+[ring.coords[0]])
inside=Polygon(ring.coords);wd={'causeway':14,'avenue':14,'street':9}
def net(pts,e0=0,e1=0):
    q=sm([P(u,o) for u,o in pts])
    if e0 or e1:
        g=LineString(q).intersection(inside.buffer(-1.5));g=max(getattr(g,'geoms',[g]),key=lambda z:z.length);q=list(g.coords)
    if e0:x=ring.interpolate(ring.project(Point(q[0])));q=[(x.x,x.y)]+q[1:]
    if e1:x=ring.interpolate(ring.project(Point(q[-1])));q=q[:-1]+[(x.x,x.y)]
    return LineString(q)
rc=Point(P(.50,-8));disc=rc.buffer(17,quad_segs=16);circ=LineString(disc.exterior.coords)
main_=net([(.095,-66),(.16,-30),(.235,10),(.32,22),(.40,2),(.455,-9),(.50,-8),(.56,3),(.62,1),(.70,14),(.78,-6),(.855,-22),(.915,-66)],1,1)
B_=net([(.355,-66),(.385,-22),(.40,2),(.405,34),(.43,66)],1,1)
C_=net([(.575,-66),(.562,-30),(.56,3),(.553,34),(.565,66)],1,1)
D_=net([(.665,-66),(.69,-22),(.70,14),(.695,42),(.71,66)],1,1)
trim=lambda l:[g for g in getattr(l.difference(disc),'geoms',[l.difference(disc)])]
R.append(['Loop','avenue',ring])
for n,l in(('Main','M'),):
    for g in trim(main_):R.append([n,'avenue',g])
R+=[['West cross','avenue',B_],['Centre cross','avenue',C_],['East cross','avenue',D_],['Roundabout','avenue',circ]]
ST=[]
for a in([(.385,-22),(.41,-38),(.44,-39),(.50,-39),(.562,-30)],0,0),([(.443,-66),(.44,-39),(.445,-8)],1,0),([(.505,-66),(.50,-39),(.50,-8)],1,0),([(.405,34),(.46,32),(.508,35),(.553,34)],0,0),([(.46,32),(.475,66)],0,1),([(.50,-8),(.508,35),(.518,66)],0,1),\
 ([(.16,-30),(.143,2),(.15,32),(.19,41),(.235,10)],0,0),([(.15,32),(.155,66)],0,1),([(.143,2),(.09,-4),(.04,4)],0,1),([(.235,10),(.245,38),(.30,51),(.35,44),(.365,14)],0,0),([(.245,38),(.235,66)],0,1),([(.35,44),(.365,66)],0,1),\
 ([(.205,-66),(.215,-32),(.235,10)],1,0),([(.26,-66),(.268,-26),(.315,-22),(.325,-66)],1,1),([(.268,-26),(.275,17)],0,0),\
 ([(.69,-22),(.735,-36),(.785,-30),(.78,-6)],0,0),([(.735,-36),(.745,-66)],0,1),([(.785,-30),(.815,-66)],0,1),([(.695,42),(.74,34),(.80,38),(.86,22),(.91,4),(.965,-6)],0,1),([(.78,-6),(.79,18),(.80,38),(.785,66)],0,1),([(.855,-22),(.86,22),(.865,66)],0,1),([(.91,4),(.925,66)],0,1),([(.615,-66),(.618,1)],1,0):
    for g in trim(net(*a)):ST.append(g)
# snap street ends on to the nearest road
allr=[r[2] for r in R]
def snap(l,o):
    c=list(l.coords);u=unary_union(o)
    for k in(0,-1):
        p=Point(c[k])
        if 0<u.distance(p)<9:x=nearest_points(u,p)[0];c=[(x.x,x.y)]+c if k==0 else c+[(x.x,x.y)]
    return LineString(c)
ST=[snap(l,allr+[m for m in ST if m is not l]) for l in ST]
def push(l,k=1.2):
    c=list(l.coords)
    if math.dist(c[0],c[-1])<.01:return l
    f=lambda a,b:(a[0]+(a[0]-b[0])/math.dist(a,b)*k,a[1]+(a[1]-b[1])/math.dist(a,b)*k)
    c=[p for i,p in enumerate(c) if i==0 or math.dist(p,c[i-1])>1e-6]
    return LineString([f(c[0],c[1])]+c+[f(c[-1],c[-2])])
R=[[n,k,push(l)] for n,k,l in R];ST=[push(l) for l in ST];arts=unary_union([x[2] for x in R])
zone_u=lambda p:C.project(p)/CL
def zone(p):
    u=zone_u(p);no=C.distance(p)>off and p.y<C.interpolate(C.project(p)).y
    if u>.855:return 'port'
    if .42<u<.6:return 'hotel' if no else 'core'
    if .36<u<.72:return 'hotel' if no else 'mid'
    if no and u>.72:return 'hotel'
    if no and u<.3:return 'villa'
    return 'res'
RP={k:unary_union([r[2].buffer(wd[k]/2) for r in R if r[1]==k]) for k in('causeway','avenue')};RP.update(freeway=E,street=E,local=unary_union([t.buffer(4.5) for t in ST]))
walk=unary_union([RP['avenue'].buffer(3),RP['local'].buffer(2.3),RP['causeway'].buffer(3)])
ncoast=[p for p in main.exterior.coords if .055<zone_u(Point(p))<.93 and p[1]<C.interpolate(C.project(Point(p))).y]
beach=unary_union([Point(p).buffer(37) for p in ncoast]).intersection(main).difference(walk.buffer(27));beach=max(getattr(beach,'geoms',[beach]),key=lambda g:g.area).buffer(-3).buffer(3)
marsh=unary_union([main.boundary.buffer(7).intersection(swampA)]+islets)
ok=prep(solid.buffer(-3).difference(unary_union([walk.buffer(.2),beach.buffer(.5),swampA,creeks.buffer(5),basin.buffer(4)])))
B=[];LOT=[];POOL=[];DRIVE=[];FENCE=[];GR=[];ACC=[];used=[disc]
parkP=[]
for pu,po in((.295,-47),(.59,-30),(.755,-50)):
    q=[c for c in polygonize(unary_union([r[2] for r in R]+ST)) if c.contains(Point(P(pu,po)))][0].difference(walk.buffer(.5));q=max(getattr(q,'geoms',[q]),key=lambda g:g.area);parkP.append(q);used.append(q)
cells={}
def add(p):
    a,b,c,d=p.bounds
    for i in range(int(a//30),int(c//30)+1):
        for j in range(int(b//30),int(d//30)+1):cells.setdefault((i,j),[]).append(p)
def free(p):
    a,b,c,d=p.bounds;q=p.buffer(-.25)
    return ok.contains(p) and not any(z.intersects(q) for i in range(int(a//30),int(c//30)+1) for j in range(int(b//30),int(d//30)+1) for z in cells.get((i,j),[]))
for q in used:add(q)
spec=dict(res=((15,20),(23,25)),villa=((19,25),(22,25)),mid=((17,27),(20,25)),core=((25,36),(24,26)),hotel=((24,38),(21,24)),port=((30,48),(22,26)))
def front(l,w,sd,tight=False):
    x=0
    while x<l.length:
        a=l.interpolate(x);z=zone(a) if not l.crosses(C) else zone(a)
        n0=l.interpolate(min(l.length,x+1));m0=l.interpolate(max(0,x-1));t=math.atan2(n0.y-m0.y,n0.x-m0.x)
        z=zone(Point(a.x-math.sin(t)*sd*18,a.y+math.cos(t)*sd*18))
        (w0,w1),(d0,d1)=spec[z];placed=False
        for LW,LD in((random.uniform(w0,w1),random.uniform(d0,d1)),(w0,d0),(w0*.85,d0*.82),(13,17))+(((18,17),(13,13),(10,11)) if z in('core','mid','port') else ()):
            c=l.interpolate(min(l.length,x+LW/2));n=l.interpolate(min(l.length,x+LW/2+3));m=l.interpolate(max(0,x+LW/2-3));t=math.atan2(n.y-m.y,n.x-m.x)
            an=math.degrees(t);T=lambda g:affinity.translate(affinity.rotate(affinity.scale(g,1,sd,origin=(0,0)),an,origin=(0,0)),c.x,c.y)
            base=w/2+3.6;lotp=T(box(-LW/2,base,LW/2,base+LD))
            if not free(lotp):continue
            add(lotp);placed=True;r=random.random()
            if z in('mid','port','hotel','core') and LW>19 and LD>19 and r<dict(mid=.15,port=.2,hotel=.1,core=.09)[z]:
                LOT.append(T(box(-LW/2+.6,base+1.5,LW/2-.6,base+LD-.6)));DRIVE.append(T(box(-3,w/2-.3,3,base+2)));ACC.append((LOT[-1],DRIVE[-1]));break
            if z in('res','villa'):
                hw=min(LW-6.2,random.uniform(8.5,11.5) if z=='res' else random.uniform(12,15));hd=random.uniform(8,10.5) if LD>20 else 7.5;y0=base+random.uniform(4,5.5);k=random.choice([-1,1])
                hx=k*(LW/2-1.2-hw/2);h=box(hx-hw/2,y0,hx+hw/2,y0+hd)
                if random.random()<.4:h=h.union(box(hx-hw/2,y0+hd-1,hx-hw/2+hw*.45,min(base+LD-1.5,y0+hd+3)))
                dx=-k*(LW/2-2.4);dr=box(dx-1.6,w/2-.3,dx+1.6,y0+hd*.75);path=box(hx-.6,base-2.8,hx+.6,y0+.5)
                H_=T(h);D_=unary_union([T(dr),T(path)]);B.append((H_,z,random.choice([4.5,5,6.5]) if z=='res' else 7,an));DRIVE.append(D_);ACC.append((H_,D_));FENCE.append(lotp)
                if random.random()<(.22 if z=='res' else .85) and LD-(y0-base)-hd>8:POOL.append(T(box(-3.4,base+LD-5.2,3.4,base+LD-1.6)))
            else:
                g=dict(mid=1,core=1.2,hotel=1.2,port=1.4)[z];h=box(-LW/2+g,base+g*.4,LW/2-g,base+LD-random.uniform(.6,2 if LD<18 else 4));kk=random.random()
                if kk<.3:h=h.difference(box(-LW*.12,base+LD*.5,LW,base+LD+1))
                H_=T(h);D_=T(box(-2.2,w/2-.3,2.2,base+g*.4+.4));hh=dict(mid=random.choice([8,10,13,18]),core=random.choice([24,32,40,52,60]) if LW>17 else random.choice([10,14,18]),hotel=random.choice([12,18,24,32]),port=random.choice([8,10,11]))[z]
                B.append((H_,z,hh,an));DRIVE.append(D_);ACC.append((H_,D_))
                if z=='hotel' and kk<.3 and LW>28:POOL.append(T(box(LW*.05,base+LD*.62,LW*.05+9,base+LD*.62+4.5)))
            break
        x+=LW+.15 if placed else 2.5
for r in [r for r in R if r[0]!='Roundabout']:
    for sd in(1,-1):front(r[2],14,sd)
for l in ST:
    for sd in(1,-1):front(l,9,sd)
roads=unary_union(list(RP.values()))
B=[b for b in B if not any(q is b[0] and not(d.intersects(roads) and d.distance(q)<.6) for q,d in ACC)];ACC=[(q,d) for q,d in ACC if d.intersects(roads) and d.distance(q)<.6]
bad=sum(1 for q,d in ACC if not(d.intersects(roads) and d.distance(q)<.6));allb=unary_union([b[0] for b in B]);block=sum(1 for i,(q,d) in enumerate(ACC) if d.buffer(-.2).difference(q.buffer(.3)).intersection(allb).area>1)
G=nx.Graph()
for g in unary_union([r[2] for r in R]+ST).geoms:
    c=[(round(x,0),round(y,0)) for x,y in g.coords]
    for a,b in zip(c,c[1:]):G.add_edge(a,b)
_n=unary_union([l.buffer(.5) for l in [r[2] for r in R]+ST]);print('road network pieces',len(getattr(_n,'geoms',[_n])))
_u=unary_union([r[2] for r in R]+ST);_g=nx.Graph()
for g in _u.geoms:
  if g.length>2.6:_g.add_edge(*[(round(p[0]),round(p[1])) for p in(g.coords[0],g.coords[-1])])
print('junctions',sum(d>2 for _,d in _g.degree()),'dead ends',[n for n,d in _g.degree() if d==1],'road km',round(sum(l.length for l in [r[2] for r in R]+ST)/1000,2))
print('buildings',len(B),'without road access',bad,'blocked drives',block,'buildings touching road',sum(b[0].intersects(roads) for b in B),'in water',sum(not solid.contains(b[0]) for b in B),'road pieces',[len(c) for c in nx.connected_components(G)],'loop',round(ring.length),'land',round(land.area/1e6,2),'lots',len(LOT))
pickle.dump(dict(land=land,isl=main,main=main,basin=basin,river=E,creeks=creeks,slips=slips,swamp=swampA,beach=beach,marsh=marsh,R=R,ST=ST,RP=RP,walk=walk,B=B,LOT=LOT,GR=GR,POOL=POOL,DRIVE=DRIVE,ISLE=rc.buffer(9.5),FENCE=FENCE,golf=E,parks=parkP,stad=E,stadlot=E,size=(W,H)),open('city.pkl','wb'))
rings=lambda g:[[[round(x,1),round(y,1)] for x,y in q.exterior.coords] for q in getattr(g,'geoms',[g]) if q.geom_type=='Polygon']
L=lambda l:[[round(x,1),round(y,1)] for x,y in l.coords]
json.dump(dict(size=[W,H],unit='metre',land=rings(land),swamp=rings(swampA),beach=rings(beach),roads=[dict(name=n,kind=k,width=wd[k],line=L(l)) for n,k,l in R if l.geom_type=='LineString']+[dict(kind='street',width=9,line=L(l)) for l in ST],buildings=[dict(shape=rings(q)[0],zone=z,height=h) for q,z,h,_ in B],driveways=rings(unary_union(DRIVE)),parking=rings(unary_union(LOT)),pools=rings(unary_union(POOL)),parks=rings(unary_union(parkP))),open('long-island-map.json','w'))
