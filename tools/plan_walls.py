#!/usr/bin/env python3
"""Trace the walls, columns and staircases of Tokyo Big Sight for data/venue_interior.js.

  plan_walls.py PLANS CLEAR.json BOOTHS.json

PLANS        a folder with two files the venue publishes for organizers at https://www.bigsight.jp/organizer/download/
             (Facility_all_page.pdf and C_layout.pdf). Do not put them in the repository.
CLEAR.json   from "node tools/keep_clear.mjs CLEAR.json": furniture, glass fronts, stairs and lifts, which walls must not cross.
             Run both again after you move any of those.
BOOTHS.json  every booth of all days as [x, y, w, h]: open each hall in the Isometric view and collect isoMap.boothCenters().

How it works: the plans are line drawings. Lines that run close together are a wall; round or square shapes are columns; five or
more short parallel lines are a staircase. WEST and EAST place the drawing on the map's grid. The grid is a little off between the
East halls and the rest, so the connecting bridge blends from one to the other, and the South halls are stretched by 4 percent.
Needs numpy, shapely and pdftocairo (poppler).
"""
import json,math,re,subprocess,sys,tempfile
import numpy as np,shapely
from shapely.geometry import LineString,Point,Polygon,box
from shapely.ops import polygonize,unary_union

PLANS,CLEAR,BOOTHS=sys.argv[1:4]
OUT=__file__.rsplit('/',2)[0]+'/data/venue_interior.js' if __file__.count('/')>1 else 'data/venue_interior.js'
P=Polygon
# Page points -> grid, for page 4 (1F and 4F) and page 5 (2F and 5F) of the facility plans
Aw={'p4':np.array([[1.64203,.00457,-250.78252],[-.00457,1.65663,-309.5609]]),'p5':np.array([[1.64203,.00457,-244.72334],[-.00457,1.65663,-196.42891]])} # West, South, tower
Ae={'p4':np.array([[1.61338,-.00556,-233.5651],[.00556,1.63889,-301.60607]]),'p5':np.array([[1.61338,-.00556,-228.29768],[.00556,1.63889,-189.65046]])} # East
S600=0.6*25.4/72*1.0736 # the tower plans are 1:600

def parse(svg,text=False):
    res=[]  # (x0,y0,x1,y1,flag) flag:0 solid stroke,1 dashed,2 filled black
    body=open(svg).read();i=body.rfind('</defs>');body=body[i:] if i>0 else body
    for m in re.finditer(r'<path ([^>]*?)/>',body):
        a=m.group(1);d=re.search(r' ?d="([^"]*)"',a)
        if not d:continue
        if 'clip-rule' in a:continue
        t=re.search(r'transform="matrix\(([^)]*)\)"',a);M=[float(v) for v in t.group(1).split(',')] if t else [1,0,0,1,0,0]
        fill=re.search(r'fill="rgb\(([\d.]+)%',a);stroke='stroke="rgb' in a
        flag=2 if fill and float(fill.group(1))<50 else 1 if 'dasharray' in a else 0
        if fill and float(fill.group(1))>=50 and not stroke:continue
        if 'stroke="rgb(100%' in a:continue
        out=[];tok=d.group(1).split();p=None;s=None;k=0
        def T(x,y):return (M[0]*x+M[2]*y+M[4],M[1]*x+M[3]*y+M[5])
        while k<len(tok):
            c=tok[k]
            if c=='M':p=s=T(float(tok[k+1]),float(tok[k+2]));k+=3
            elif c=='L':q=T(float(tok[k+1]),float(tok[k+2]));out.append((*p,*q,flag));p=q;k+=3
            elif c=='C':
                v=[float(x) for x in tok[k+1:k+7]];a1,a2,q=T(*v[:2]),T(*v[2:4]),T(*v[4:]);prev=p
                for j in range(1,5):
                    u=j/4;w=tuple((1-u)**3*p[n]+3*(1-u)**2*u*a1[n]+3*(1-u)*u*u*a2[n]+u**3*q[n] for n in(0,1));out.append((*prev,*w,flag+10));prev=w
                p=q;k+=7
            elif c=='Z':
                if p!=s:out.append((*p,*s,flag))
                p=s;k+=1
            else:k+=1
        if text and out and flag==2:
            q=np.array(out);w=max(q[:,[0,2]].max()-q[:,[0,2]].min(),q[:,[1,3]].max()-q[:,[1,3]].min());curved=(q[:,4]>=10).any()
            if w<9 and (curved or len(q)>9):continue
        res+=out
    return np.array(res)
ss=lambda t:(lambda u:u*u*(3-2*u))(np.clip(t,0,1))
def ap(A,P):return P@A[:,:2].T+A[:,2]
def warp(name,P):
    """plan points (page p4 or p5) -> map grid"""
    P=np.asarray(P,float);w=ap(Aw[name],P);e=ap(Ae[name],P)
    s=w.copy();s[:,1]=43.4+(w[:,1]-40)*1.0393
    ks=ss((262-w[:,1])/24)*(w[:,0]>775);w=w+(s-w)*ks[:,None]
    ke=1-ss((e[:,0]-500)/75);return w+(e-w)*ke[:,None]
def segs(src):
    kind,*r=src
    if kind=='p4':N=LINES['p4'];off=r[0] if r else (0,0);f=lambda P:warp('p4',P+np.array(off))
    elif kind=='p5':N=LINES['p5'];f=lambda P:warp('p5',P)
    else: # tower plans at 1:600, turned by half a turn; r = centre in page points
        N=LINES[kind];c=np.array(r[0]);f=lambda P:np.array([767.3,476.2])-(P-c)*S600
    N=N[N[:,4]%10!=1];a=f(N[:,:2]);b=f(N[:,2:4]);return np.c_[a,b,N[:,4]]
def pick(S,bx,pad=1):
    return S[(np.maximum(S[:,0],S[:,2])>bx[0]-pad)&(np.minimum(S[:,0],S[:,2])<bx[2]+pad)&(np.maximum(S[:,1],S[:,3])>bx[1]-pad)&(np.minimum(S[:,1],S[:,3])<bx[3]+pad)]
def parts(g):return [p for p in (g.geoms if hasattr(g,'geoms') else [g]) if p.geom_type=='Polygon' and not p.is_empty]
def detect_stairs(S):
    """groups of 5+ parallel lines of one length at one short spacing -> (centre, direction, run, width); returns used line indexes"""
    L=np.hypot(S[:,2]-S[:,0],S[:,3]-S[:,1]);ok=np.where((L>1.0)&(L<7))[0];mid=np.c_[(S[:,0]+S[:,2])/2,(S[:,1]+S[:,3])/2];ang=np.arctan2(S[:,3]-S[:,1],S[:,2]-S[:,0])%np.pi
    from collections import defaultdict
    cell=defaultdict(list)
    for i in ok:cell[(int(mid[i,0]//2),int(mid[i,1]//2))].append(i)
    nxt=defaultdict(list)
    for i in ok:
        cx,cy=int(mid[i,0]//2),int(mid[i,1]//2);n=np.array([-math.sin(ang[i]),math.cos(ang[i])]);t=np.array([math.cos(ang[i]),math.sin(ang[i])])
        for dx in(-1,0,1):
            for dy in(-1,0,1):
                for j in cell.get((cx+dx,cy+dy),()):
                    if j<=i or abs(L[i]-L[j])>.25:continue
                    da=abs(ang[i]-ang[j]);da=min(da,np.pi-da)
                    if da>.05:continue
                    v=mid[j]-mid[i];d=abs(v@n);
                    if .15<d<.62 and abs(v@t)<.2:nxt[i].append(j);nxt[j].append(i)
    seen=set();out=[];used=set()
    for i in ok:
        if i in seen or i not in nxt:continue
        st=[i];c=[]
        while st:
            k=st.pop()
            if k in seen:continue
            seen.add(k);c.append(k);st+=nxt[k]
        if len(c)<5:continue
        n=np.array([-math.sin(ang[i]),math.cos(ang[i])]);q=mid[c]@n;run=q.max()-q.min();cc=mid[c].mean(0)
        if run<1.2:continue
        out.append((round(float(cc[0]),1),round(float(cc[1]),1),round(float(n[0]),2),round(float(n[1]),2),round(float(run),1),round(float(np.median(L[c])),1),len(c)));used|=set(c)
    return out,used
def floor(sources,region,skip=(),single=(),close=.3,thin=.075,minw=.17,simp=.13):
    """sources: [(src, polygon)]"""
    Ws=[];St=[];Co=[]
    for src,reg in sources:
        S=pick(segs(src),reg.bounds,2);L=np.hypot(S[:,2]-S[:,0],S[:,3]-S[:,1]);S=S[(L>.04)&(L<130)]
        shapely.prepare(reg);m=shapely.intersects(shapely.linestrings(np.stack([S[:,:2],S[:,2:4]],1)),reg);S=S[m]
        st,used=detect_stairs(S);St+=[s for s in st if reg.contains(Point(s[0],s[1])) and not any(k.contains(Point(s[0],s[1])) for k in skip)]
        keep=np.array([i not in used for i in range(len(S))]);N=S[keep]
        u=unary_union(list(shapely.linestrings(np.stack([N[:,:2],N[:,2:4]],1))))
        faces=[f for f in polygonize(u)]
        solid=[]
        for f in faces:
            r=2*f.area/f.length
            if f.area<2.6 and r<.62:
                per=f.length;circ=4*math.pi*f.area/per**2;mr=f.minimum_rotated_rectangle;xs=[Point(mr.exterior.coords[i]).distance(Point(mr.exterior.coords[i+1])) for i in(0,1)]
                if circ>.86 and max(xs)/max(.01,min(xs))<1.15 and .25<f.area:Co.append((round(f.centroid.x,1),round(f.centroid.y,1),round(math.sqrt(f.area/math.pi),2)));continue
                solid.append(f)
        w=u.buffer(.04,cap_style=2,join_style=2).buffer(.012)
        w=w.buffer(close,join_style=2,mitre_limit=2).buffer(-close,join_style=2,mitre_limit=2)
        w=w.buffer(-thin,join_style=2).buffer(thin+.02,join_style=2,mitre_limit=2)
        w=unary_union([w]+[s.buffer(.02) for s in solid])
        if single and src[0] in ('p4','p5'):
            zone=unary_union(list(single));one=N[(N[:,4]==0)&(np.hypot(N[:,2]-N[:,0],N[:,3]-N[:,1])>1.5)];g=shapely.linestrings(np.stack([one[:,:2],one[:,2:4]],1));near=w.buffer(.2);shapely.prepare(near);shapely.prepare(zone)
            g=[l for l in g[shapely.within(g,zone)] if not near.contains(l)];w=unary_union([w]+[l.buffer(.1,cap_style=2) for l in g])
        w=w.difference(unary_union([Point(c[0],c[1]).buffer(c[2]+.12) for c in Co])) if Co else w
        w=w.intersection(reg)
        if skip:w=w.difference(unary_union(list(skip)))
        Ws.append(w)
    w=unary_union(Ws).buffer(minw/2,join_style=2,mitre_limit=2).simplify(simp)
    out=[]
    for p in parts(w):
        if p.area<.5 or p.length<2.4:continue
        out.append(P(p.exterior,[h for h in p.interiors if P(h).area>.6]))
    return out,St,sorted(set(Co))
Z=lambda *p:P(p)
B=box
W4=(228.2,90.8);S4=(226.5,91.2) # from the 4F drawings to the 1F ones, in page points
# The open bays of the Galleria. Their edges are railings, not walls.
V2N=[Z((211.3,468),(249,468),(249,476.5),(211.3,476.5)),Z((211.3,484),(249,484),(249,490),(252.7,490),(252.7,497),(211.3,497)),
 Z((255,463.8),(300.5,463.8),(300.5,470.8),(296.5,470.8),(296.5,476.6),(258.8,476.6),(258.8,471),(255,471)),Z((258.6,484),(296.5,484),(296.5,490.8),(258.6,490.8)),
 Z((306,470),(343.8,470),(343.8,476.6),(306,476.6)),Z((306,484),(343.8,484),(343.8,490.3),(347.5,490.3),(347.5,497.2),(302.5,497.2),(302.5,490),(306,490)),
 Z((350,464),(395.2,464),(395.2,471),(391.3,471),(391.3,477),(353.8,477),(353.8,471),(350,471)),Z((353.5,484.5),(391,484.5),(391,491),(353.5,491)),
 Z((401,470.3),(438.5,470.3),(438.5,477),(401,477)),Z((401,484.5),(438.5,484.5),(438.5,490.3),(442,490.3),(442,497.5),(396.8,497.5),(396.8,490.3),(401,490.3)),
 Z((444.5,465),(486,465),(486,476.6),(470.5,477),(448.3,477),(448.3,471.3),(444.5,471.3)),Z((448.3,484.7),(469.8,484.7),(469.8,493.3),(461.5,493.3),(461.5,497.7),(448.3,497.7))]
def run():
    F={}
    # ---- 1F
    e=B(185,445.5,512,511);eh=[B(222,341,526,463),B(172,500,474,603)]
    e8=Z((148,386),(192,386),(191.5,408),(178,440),(170.2,468.4),(161.3,496),(161.3,619.8),(20,619.8),(20,600),(92,482),(97,470))
    w=B(661,247,873,411);cf=B(663,411.5,866,556);cw=Z((760,392),(836,412),(836,452),(790,452),(760,452));rs=Z((566,579),(609,580),(652,536),(652,519),(668,505),(632,504),(604,513),(560,572))
    s=B(782,-1,876,236)
    side=[B(229,350.5,519,441),B(183,509.5,467,591),B(673,411.7,771,457),B(671,263,768,300),B(771,263,858,300),B(677,300,714,398),B(820,300,858,398),B(797,45,860,196),B(230,470,460,476.3),B(230,484,456,490),B(471,469,480,477),B(454,486,467,498),
          B(735,377,756,393),B(782,356,790,371),B(713.5,488.5,724,496),B(761.5,469,773,487),B(851,206,876,236),B(860,54,868.9,78),B(860,132,868.9,159),B(626,536,643,551),B(178,440,188,476),B(8,600,40,632),B(186,463,217.5,474.3),B(720,517,735,535),B(724.6,507.6,868,558),B(676.2,507.6,714,552),B(860,456,868,508),B(837,405,867,455),B(797,412,867,447).difference(Z((764,412),(800,404),(834,438),(820,448),(764,448)))]
    F['1F']=floor([(('p4',),unary_union([e,*eh])),(('p4',),e8),(('p4',),w),(('p4',),unary_union([cf,cw])),(('p4',),rs),(('p4',),s)],None,skip=side,single=[B(186,452,236,474),B(186,488,212,507),B(294,455,322,470.5),B(390,455,420,470.5),B(282,490,306,507),B(377,490,401,508),B(485,455,512,476),B(662,249,672.8,411),B(672,248.5,861,255.6),B(866.5,254,871.5,411),B(664,457,767,508),B(766,457,799,508),B(837,464,861,494),B(782,36,794,236),B(863,36,875,204),B(782,197,860,236),B(561,506,652,581),B(724,311,731,379),B(803,311,811,379)])
    # ---- 2F
    e=B(186,445,512,511);br=Z((497,480),(516,490),(590,532),(598,539),(627,504),(632,498),(668,505),(652.5,520),(652.5,536),(637.5,551),(623,551),(594,580.5),(577.5,564.5),(583,561),(484,503.5))
    en=B(615,444.5,750.5,507.5);co=Z((681,449),(730,396),(752,378),(783,378),(783,390),(767.5,390),(767.5,404),(753.5,418),(753.5,404),(739,418),(739,433),(724.5,434),(724.5,449));vb=Z((664.5,417),(712,417),(682,449),(664.5,449))
    ev=unary_union([B(784,444.5,798,507.5),B(817,447,868,505)])
    wb=B(661,247,873,411).difference(unary_union([B(677,262,858,300),B(677,262,714.5,398.5),B(819,262,859.5,398.5),B(732,320,801,377),B(732,320,801,391)]))
    sb=unary_union([B(782,35,874.5,45.5),B(860,35,874.5,236),B(782,198,874.5,232),B(782,35,797,232)]);sp=Z((873,420),(884,420),(884,470),(876,492),(866,492),(866,420))
    vs=[v.buffer(.7,join_style=2) for v in V2N]+[B(728,377,751,397),B(674,489.8,724.2,503.9).difference(B(669,496,674,504)).difference(B(674,500,715,504)),B(718,404,730,417),B(759,468,776,485),B(848,212,874.6,236),B(858,45,868.6,68),B(858,126,868.6,148),B(630,533,648,550),B(630,549,638,551),Z((772.2,403),(834,403),(834,446.5),(772.2,446.5)),Z((514,488),(590,531),(577,560),(500,518)),B(256,476,298.5,484.4),B(304,476,346,484.6),B(352,476.4,393,485),B(399.4,476.4,441,485),B(446,476.4,472,485),B(210,476.6,250,484),B(666,518,680,560),B(812,467,819.5,485),B(797,199,800,206)]
    F['2F']=floor([(('p5',),e),(('p5',),br),(('p5',),unary_union([en,co,vb])),(('p5',),ev),(('p5',),wb),(('p5',),sb),(('p5',),sp)],None,skip=vs,single=[B(782,36,794,232),B(862,36,875,204),B(794,197,862,232),B(186,452,512,462.8),B(186,498.7,512,509),B(616,448,676,459),B(712,447,725,459)])
    # ---- 4F
    wr=Z((661,248),(824.5,253),(824.5,302),(817,311),(795,333.5),(795,337),(789.5,381.8),(745,382),(754.2,389.5),(739.5,406),(726,420),(714,413),(661,413));wx=[B(671,262,814,300.5),B(675,300,714.5,400),B(785,332,792,372),B(744.5,331.5,792,382.5),B(718,389,754,421),B(676,398,712,406)]
    rd=unary_union([B(812,346,822,358)]);sr=unary_union([B(782,30,876.5,219)]);sx=[B(797.5,46,862,198),B(785,226,830,250),B(797,199.5,800,206)]
    F['4F']=floor([(('p4',W4),wr),(('p4',W4),rd),(('p4',S4),sr)],None,skip=wx+sx)
    # ---- the tower
    F['6F']=floor([(('c19',(557*72/130,362*72/130)),B(767.3-39.5,476.2-39.5,767.3+39.5,476.2+39.5))],None,skip=[B(728,468,737.5,487.5),B(720,497,729.5,504.5)])
    F['7F']=floor([(('c19',(557*72/130,1069*72/130)),B(767.3-46,476.2-46,767.3+46,476.2+46))],None,skip=[Z((772.6,495.6),(755,495.6),(748.7,488),(748.7,464.1),(755,456.9),(772.6,456.9),(785.8,467.9),(785.8,484.9)).buffer(1.1,join_style=2),B(734.5,463,740.5,490)])
    F['8F']=floor([(('c20',(535*72/130,760*72/130)),P([(767.3-34.5,476.2-34.5),(767.3-14,476.2-34.5),(767.3,476.2-46),(767.3+14,476.2-34.5),(767.3+34.5,476.2-34.5),(767.3+34.5,476.2-14),(767.3+46,476.2),(767.3+34.5,476.2+14),(767.3+34.5,476.2+34.5),(767.3+14,476.2+34.5),(767.3,476.2+46),(767.3-14,476.2+34.5),(767.3-34.5,476.2+34.5),(767.3-34.5,476.2+14),(767.3-46,476.2),(767.3-34.5,476.2-14)]).buffer(3))],None)
    return F
A=json.load(open(CLEAR));G=1.0736
SHELL={'e7':[[[20,619.8],[20,600],[95,478.4],[160.8,478.4],[160.8,619.8]]],'e8':[[[95.8,477.2],[148,387],[191.8,387],[170.4,468.4],[161,477.2]]],'w12':[[[661.3,248.3],[767,248.3],[767,311.2],[723.3,311.2],[723.3,408.6],[661.3,408.6]],[[767,248.3],[771,248.3],[784,254.8],[861,254.8],[871.2,259.8],[871.2,407.2],[818.6,408.4],[809.8,399.2],[809.8,311.2],[767,311.2]]],'s12':[[[782.8,36.8],[876,36.8],[876,206.4],[858.2,206.4],[846.8,217.4],[846.8,231.2],[782.8,231.2]]],'e123':[[[222,338],[526,338],[526,452.7],[222,452.7]]],'closed':[[[172,508.6],[474.4,508.6],[474.4,606],[172,606]]]}
SH=[(k,Polygon(r)) for k,v in SHELL.items() for r in v]
EDGE=unary_union([unary_union([r for k2,r in SH if k2==k]).buffer(.01).boundary.buffer(.24) for k in SHELL])
def cutshell(p):
    g=p.difference(EDGE);return [q for q in (g.geoms if hasattr(g,'geoms') else [g]) if q.geom_type=='Polygon' and q.area>.12]
BOOTH=unary_union([box(x-w/2-.3,y-h/2-.3,x+w/2+.3,y+h/2+.3) for x,y,w,h in json.load(open(BOOTHS))])
def clear(f,St,Co):
    """what must not have a wall through it: lifts, flights, furniture, columns, glass fronts"""
    o=[box(x-1.95,y-1.85,x+1.95,y+2) for n,x,y,fs in A['lifts'] if f in fs]
    for a,p,b,q,w in A['flights']:
        lv=['B1','1F','2F','3F','4F','5F','6F','7F','8F'];lo,hi=sorted((lv.index(a),lv.index(b)))
        
        if f in(lv[lo],lv[hi]):
            l=math.dist(p,q);e=[(q[i]-p[i])/l*(3.7 if f==lv[hi] else 1.7) for i in(0,1)];o.append(LineString([(p[0]-e[0],p[1]-e[1]),(q[0]+e[0],q[1]+e[1])]).buffer(w*G/2+(.75 if f==lv[hi] else .3),cap_style=2))
    for l,r,kind in A['log']:
        if l!=f:continue
        if kind==3:o.append(Polygon(r).buffer(.15,join_style=2))
        elif math.dist(*r)>.05:o.append(LineString(r).buffer(.6 if kind==4 else .3,cap_style=3,join_style=2))
    for x,y,r in Co:o.append(Point(x,y).buffer(r*1.1+.42,quad_segs=2))
    for s in St:
        n=(s[2],s[3]);l=math.hypot(*n) or 1;o.append(LineString([(s[0]-n[0]/l*(s[4]/2+.2),s[1]-n[1]/l*(s[4]/2+.2)),(s[0]+n[0]/l*(s[4]/2+.2),s[1]+n[1]/l*(s[4]/2+.2))]).buffer(s[5]/2+.12,cap_style=2))
    if f=='1F':o+=[BOOTH,box(159,477.4,164,483.6),box(173,476,187.6,483.6)]
    return unary_union(o)
def ring(c):
    q=[(round(x*10),round(y*10)) for x,y in list(c)[:-1]];o=[]
    for p in q:
        if not o or p!=o[-1]:o.append(p)
    if len(o)>1 and o[0]==o[-1]:o.pop()
    r=[];l=(0,0)
    for p in o:r+=[p[0]-l[0],p[1]-l[1]];l=p
    return r
drop={'8F':[box(755,470,780,482),box(710,465,723.5,487),box(811,465,825,487),box(755,420,780,431),box(755,521,780,532)],'7F':[],'6F':[box(784,436,806,442)]}

with tempfile.TemporaryDirectory() as folder:
    LINES={}
    for name,file,page in(('p4','Facility_all_page',4),('p5','Facility_all_page',5),('c19','C_layout',19),('c20','C_layout',20)):
        subprocess.run(['pdftocairo','-svg','-f',str(page),'-l',str(page),f'{PLANS}/{file}.pdf',f'{folder}/{name}.svg'],check=True)
        LINES[name]=parse(f'{folder}/{name}.svg',name[0]=='c')
F=run()
out={};n=0
for f,v in F.items():
    W,St,Co=v;rows=[]
    keep=[]
    for s in sorted([s for s in St if s[6]>=5],key=lambda s:-s[4]*s[5]):
        r=LineString([(s[0]-s[2]*s[4]/2,s[1]-s[3]*s[4]/2),(s[0]+s[2]*s[4]/2,s[1]+s[3]*s[4]/2)]).buffer(s[5]/2,cap_style=2)
        if any(r.intersection(k).area>.15 for k,_ in keep):continue
        keep.append((r,s))
    St=[s for _,s in keep];flights=unary_union([LineString([p,q]).buffer(w*G/2+.4,cap_style=2) for a,p,b,q,w in A['flights'] if f in(a,b)]+[box(x-2,y-2,x+2,y+2) for n,x,y,fs in A['lifts'] if f in fs])
    St=[s for (r,s) in keep if not r.intersects(flights)]
    Co=[c for c in Co if not any(Point(c[0],c[1]).buffer(c[2]).intersects(r) for r,_ in keep) and not Point(c[0],c[1]).buffer(c[2]).intersects(flights)]
    if f=='1F':
        Co=[c for c in Co if not Point(c[0],c[1]).buffer(c[2]).intersects(EDGE) and not Point(c[0],c[1]).buffer(c[2]).intersects(BOOTH)]
        St=[s for r,s in keep if not r.intersects(flights) and not r.intersects(BOOTH)]
    cut=clear(f,St,Co);W=[unary_union(W).simplify(.16)];W=list(W[0].geoms) if hasattr(W[0],'geoms') else W
    W=[q for p in W for q in (lambda g:list(g.geoms) if hasattr(g,'geoms') else [g])(p.buffer(0).difference(cut)) if q.geom_type=='Polygon' and not q.is_empty]
    halls={}
    if f=='1F':
        pub=[]
        for p in W:
            for g in cutshell(p):
                k=next((k for k,r in SH if r.contains(g.representative_point())),None)
                if k=='closed':continue
                (halls.setdefault(k,[]) if k else pub).append(g)
        W=pub
    def row(p):
        return [ring(p.exterior.coords)]+[ring(h.coords) for h in p.interiors]
    for p in W:
        x0,y0,x1,y1=p.bounds
        if f in('6F','7F','8F'):
            if max(x1-x0,y1-y0)<3.7 and p.area/((x1-x0)*(y1-y0))>.3:continue
            if any(d.contains(p) for d in drop[f]):continue
        if p.area<.6 and max(x1-x0,y1-y0)<1.6 and f in('1F','2F','4F'):continue
        rows.append(row(p))
        n+=sum(len(r)//2 for r in rows[-1])
    st=[[round(a*10) if i<2 or i in(4,5) else round(a*100) for i,a in enumerate(s[:6])] for s in St if s[6]>=5]
    hall={k:[row(p) for p in v if p.area>=.6 or p.length>3.4] for k,v in halls.items()};n+=sum(len(r)//2 for v in hall.values() for q in v for r in q)
    out[f]={'halls':hall,'walls':rows,'stairs':st,'columns':[[round(x*10),round(y*10),round(r*100)] for x,y,r in Co]}
    print(f,len(rows),len(st),len(Co))
s='// Walls, staircases and columns of every floor, traced by tools/plan_walls.py from the plans that Tokyo Big Sight publishes\n// for organizers. Units: 0.1 grid unit. walls: [outline, hole, …], each as x, y and then steps; halls: the walls\n// inside each exhibition hall, drawn when it is opened; stairs: [x, y, direction\n// x and y (percent), length, width]; columns: [x, y, radius in hundredths].\nconst c109VenueInterior = {\n'
for f,v in out.items():s+=f"  '{f}': {{ "+(f"halls: {json.dumps(v['halls'],separators=(',',':'))},\n    " if v['halls'] else '')+f"walls: {json.dumps(v['walls'],separators=(',',':'))},\n    stairs: {json.dumps(v['stairs'],separators=(',',':'))},\n    columns: {json.dumps(v['columns'],separators=(',',':'))} }},\n"
s+='};\n';open(OUT,'w').write(s);print(n,'points',len(s)//1024,'KB')
