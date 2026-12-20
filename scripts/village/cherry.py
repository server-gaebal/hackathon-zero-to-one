"""Flowering cherries. Called from themes.py with the atlas studio already active."""
import random


def cherry(decorated):
    rng = random.Random(625 if decorated else 327)
    jitter = rng.uniform
    colors = {'bark':'573338','ridge':'87504a','twig':'713e43',
              'ivory':'fff6f1','blush':'ffd6dc','rose':'f69aa9',
              'bud':'d85275','pollen':'f8b345','moss':'69954a'}
    world, branch, face_group, finish = tree_geometry(colors)

    # Each flower is a shallow cup. Five cleft petals share a darker throat.
    def blossom(p, r, tint):
        normal = Vector((jitter(-1,1),jitter(-1,.25),jitter(-.18,1))).normalized()
        u = normal.orthogonal().normalized()
        v = normal.cross(u)
        phase = jitter(0,tau)
        verts = [p]
        faces = []
        for j in range(5):
            a = phase + j*tau/5
            dx,dy = u*cos(a)+v*sin(a),v*cos(a)-u*sin(a)
            begin = len(verts)
            for x,y,z in [(.47,-.32,.13),(.86,-.32,.26),(1,-.137,.31),
                          (.86,0,.24),(1,.137,.31),(.86,.32,.26),(.47,.32,.13)]:
                verts.append(p+(dx*x+dy*y+normal*z)*r)
            faces.extend((0,begin+i,begin+i+1) for i in range(6))
        face_group('Petals',tint,verts,faces)
        for key,size,h in [('bud',.245,.087),('pollen',.112,.132)]:
            center = p+normal*h*r
            ring = [center+(u*cos(j*tau/7)+v*sin(j*tau/7))*r*size for j in range(7)]
            face_group('Flower centers',key,ring,[tuple(range(7))])

    def spray(a,b,reach,side):
        axis = (b-a).normalized()
        d = Vector((side*jitter(.13,.34),jitter(-.29,.29),jitter(.11,.49)))*reach
        mid = a+d*.61+axis*.11
        tip = a+d+axis*.22
        branch([a,mid,tip],[.023,.015,.004],'twig',6)
        for sign in [-1,1]:
            end = mid + Vector((sign*jitter(.08,.24),jitter(-.22,.22),jitter(.07,.28)))
            branch([mid,end],[.012,.003],'twig',5)
            for center in [mid.lerp(end,.55),end,tip]:
                size = jitter(.063,.103)
                for j in range(5):
                    pos = center+Vector((jitter(-.11,.11),jitter(-.1,.1),jitter(-.084,.104)))
                    tint = rng.choice(['ivory','ivory','blush','blush','rose'])
                    branch([center,pos],[.006,.003],'twig',4)
                    blossom(pos,size*jitter(.63,1.13),tint)

    def scaffold(nodes, radius):
        pts = list(map(Vector,nodes))
        branch(pts,[radius*((len(pts)-1-i)/(len(pts)-1))**.83+.009 for i in range(len(pts))])
        for j in range(2,len(pts)):
            a,b = pts[j-1:j+1]
            side = 1 if b.x>a.x else -1
            for k in range(3):
                p = a.lerp(b,(k+.32)/3)
                spray(p,b,1 if j<len(pts)-1 else .66,side if k!=1 else -side)

    trunk = [(0,0,0),(.036,0,.26),(-.041,.025,.61),(-.105,.01,.88),(.031,.014,1.29)]
    if decorated:
        trunk=[(-x,y,z+max(0,z-1)*.096) for x,y,z in trunk]
    branch(trunk,[.266,.189,.155,.143,.088],sides=15)
    for j in range(7):
        a=j*tau/7
        branch([(0,0,.42),(.188*cos(a),.188*sin(a),.139),(.396*cos(a),.396*sin(a),.044),
                (.539*cos(a+.13),.539*sin(a+.13),.008)],[.102,.081,.043,.009])
    for j in range(24):
        z=.15+j*.028
        n=next(i for i in range(1,len(trunk)) if trunk[i][2]>=z)
        p,q=Vector(trunk[n-1]),Vector(trunk[n])
        f=(z-p.z)/(q.z-p.z)
        x,y,_=p.lerp(q,f)
        r=[.266,.189,.155,.143][n-1]*(1-f)+[.266,.189,.155,.143][n]*f
        a=-2.86+((j*1.83)%2.68)
        branch([(x+(r+.002)*cos(a+t),y+(r+.002)*sin(a+t),z+.021*t) for t in [-.29,0,.29]],
               [.002,.008,.002],'ridge',5)
    # Projected negative space between the limbs is intentional.
    arms=[
        [(-.08,0,.79),(-.51,.05,1.21),(-1.04,.08,1.39),(-1.63,.07,1.48),(-2.06,.04,1.72)],
        [(-.51,.05,1.21),(-.74,.28,1.78),(-1.09,.27,2.04),(-1.53,.36,2.22)],
        [(-.082,.016,.954),(.09,.09,1.67),(-.19,.19,2.14),(-.44,.12,2.62),(-.8,.08,2.89)],
        [(-.19,.19,2.14),(.04,.2,2.61),(.49,.28,2.97)],
        [(.09,.09,1.67),(.63,.13,1.94),(.9,.09,2.43),(1.41,.16,2.58)],
        [(-.064,0,.91),(.41,-.05,1.24),(.94,-.08,1.43),(1.32,-.13,1.82),(1.98,-.24,1.99)],
        [(.94,-.08,1.43),(1.26,-.34,1.46),(1.74,-.47,1.34)],
        [(-.08,0,.8),(-.27,.58,1.22),(-.62,1,1.55),(-.87,1.28,1.73)],
        [(.04,0,1.26),(.41,.69,1.61),(.89,1.15,1.92)],
        [(-.51,.05,1.21),(-.75,-.52,1.51),(-1.06,-.87,1.71)],
        [(.09,.09,1.67),(.26,-.48,1.98),(.54,-.97,2.24)],
    ]
    for i,arm in enumerate(arms):
        if decorated:
            arm=[(-x,y,z+max(0,z-1)*.096) for x,y,z in arm]
        scaffold(arm,[.108,.068,.114,.051,.071,.103,.054,.072,.069,.047,.057][i])
    if decorated:
        for i,pt in enumerate([arms[5][3],arms[5][2],arms[0][2],arms[0][3]]):
            x,y,z=world(pt)
            h=.21+.116*(i%2)
            cord([(x,y,z),(x,y,z-h)],'gold',.01)
            shape('glow' if i%2 else 'pink',(x,y,z-h-.117),(.112,.112,.147))
            for dz in [.016,.244]:disc('wood',x,y,z-h-dz,.069,.021)
            disc('gold',x,y,z-h-.318,.019,.058)
    for i in range(29):
        a=jitter(0,tau)
        distance=jitter(.23,.81)
        p=Vector((distance*cos(a),distance*sin(a),.018))
        if i%2==0:
            branch([p,p+Vector((.058*cos(a),.058*sin(a),.102))],[.025,.001],'moss',5)
        blossom(p,jitter(.021,.053),'blush')
    finish()
