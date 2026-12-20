"""Seasonal trees in atlas camera coordinates. All branches carry real leaf geometry."""
import random

woodland = {'bark':'54372d','ridge':'90593e','twig':'74412d','grass':'719934'}


def roots(branch, radius):
    for i in range(8):
        a = i*tau/8
        direction = Vector((cos(a),sin(a),0))
        branch([(0,0,.39),direction*.15+Vector((0,0,.16)),direction*.32+Vector((0,0,.058)),
                (.5*cos(a+.17),.5*sin(a+.17),.01)],[radius*.6,.093,.045,.004])


def broadleaf(time_of_year, decorated):
    maple = time_of_year=='autumn'
    rng = random.Random((865 if maple else 311)+decorated)
    rand = rng.uniform
    pigments = (['8b1626','b91e19','e33913','fc6410','ffae24'] if maple else
                ['154c32','247346','499735','77b839','b2db54'])
    shades = {time_of_year+str(i):v for i,v in enumerate(pigments)}
    keys = list(shades)
    world, branch, face_group, finish = tree_geometry({**woodland,**shades})
    up = Vector((0,0,1))

    def blade(origin, azimuth, slope, size, tint, roll):
        # Midrib crease, pointed tip and serrated edge on a zelkova blade.
        f = Vector((cos(azimuth)*cos(slope),sin(azimuth)*cos(slope),sin(slope)))
        side = Vector((-sin(azimuth),cos(azimuth),0))
        side = side*cos(roll)+f.cross(side)*sin(roll)
        n = f.cross(side)
        if maple:
            # Five lobes radiate from the petiole. Fold their margins down.
            points = [origin]
            faces = []
            for i in range(-2,3):
                a = i*.65
                length = size*(1-.105*i*i)
                d = (f*cos(a)+side*sin(a))*length
                w = (side*cos(a)-f*sin(a))*size
                offset = len(points)
                points.extend([origin+.51*d-.157*w,origin+.61*d-.105*w,
                               origin+d-n*size*.15,origin+.61*d+.105*w,origin+.51*d+.157*w,
                               origin+.49*d+n*size*.094])
                faces.extend((offset+5,j,k) for j,k in [(0,offset),(offset,offset+1),
                    (offset+1,offset+2),(offset+2,offset+3),(offset+3,offset+4),(offset+4,0)])
        else:
            points = [origin,origin+size*(.53*f+.096*n),origin+size*(f-.11*n)]
            faces = []
            for sign in [-1,1]:
                edge = [0]
                for t,w in [(.16,.18),(.34,.269),(.37,.22),(.54,.29),(.56,.23),(.73,.228),(.74,.177)]:
                    edge.append(len(points))
                    points.append(origin+size*(t*f+w*sign*side-.05*t*n))
                edge.append(2)
                for j,k in zip(edge,edge[1:]):
                    faces.append((1,j,k) if sign<0 else (1,k,j))
        face_group('Maple fans' if maple else 'Zelkova leaves',tint,points,faces)

    def spray(start, end, color):
        # Leaves are in opposite pairs on maples, alternating on zelkovas.
        growth = end-start
        a = math.atan2(growth.y,growth.x)
        mid = start.lerp(end,.54)+up*rand(.025,.074)
        branch([start,mid,end],[.016,.01,.002],'twig',6)
        for j in range(8):
            u = .19+.11*j
            p = start.lerp(mid,2*u) if u<.5 else mid.lerp(end,2*u-1)
            for sign in ([-1,1] if maple else [(-1)**j]):
                k = min(4,max(0,color+rng.choice([-1,0,0,0,1])))
                blade(p,a+sign*rand(.42,1.42),rand(-.8,.44),rand(.098,.186) if maple else rand(.17,.285),
                      keys[k],rand(-.84,.84))

    def fan(base, reach, azimuth, color):
        for j in range(7):
            a = azimuth+(j-3)*.64
            r = reach*rand(.61,1.14)
            spray(base,base+Vector((r*cos(a),r*sin(a),rand(-.146,.126) if maple else rand(-.183,.35))),color)

    roots(branch,.195)
    if maple:
        # Broken, offset shelves at different heights around a bent trunk.
        trunk = [(0,0,0),(-.072,0,.44),(.076,.02,.97),(.016,.05,1.39),
                 (-.314,.03,1.8),(-.187,.19,2.26),(.104,.17,2.51)]
        radii = [.247,.165,.144,.107,.086,.054,.021]
        arms = [(2,(-.64,-.16,1.27),(-1.19,-.32,1.19),(-1.91,-.34,1.26)),
                (2,(.61,-.27,1.21),(1.28,-.35,1.31),(1.88,-.41,1.18)),
                (3,(.53,.25,1.85),(1.01,.47,1.94),(1.59,.36,1.9)),
                (4,(-.82,.06,1.89),(-1.14,.12,2.05),(-1.56,.06,1.94)),
                (3,(-.096,.64,1.72),(-.47,1.03,1.72),(-.85,1.38,1.67)),
                (4,(-.144,-.42,2.08),(.38,-.66,2.12),(.61,-.93,2.09)),
                (5,(-.46,.47,2.55),(-.75,.45,2.61),(-.95,.27,2.57)),
                (5,(.18,.12,2.63),(.508,.15,2.72),(.96,.12,2.66))]
    else:
        # A tall trunk splits into several arched limbs, leaving the center open.
        trunk = [(0,0,0),(.036,0,.6),(-.041,.02,1.13),(.093,0,1.76),(.147,.09,2.28),
                 (-.048,.14,2.89),(.102,.07,3.36)]
        radii = [.287,.189,.17,.119,.09,.062,.02]
        arms = []
        for j in range(10):
            a=j*tau/10+.14
            d=Vector((cos(a),sin(a),0))
            if j in (7,8):continue
            rise=rand(2.31,2.57)+.65*(j%2)
            span=rand(1.59,1.86)-.38*(j%2)
            arms.append((2+j%2,d*.448+up*(1.76+.31*(j%2)),d*span*.58+up*(rise-.19),d*span+up*rise))
        for j in range(4):
            a=j*1.571+.73
            d=Vector((cos(a),sin(a),0))
            arms.append((4,d*.23+up*2.741,d*.48+up*3.151,d*.767+up*3.32))
    def flip(p):
        x,y,z=p
        return Vector((-x if decorated else x,y,z))
    trunk=list(map(flip,trunk))
    branch(trunk,radii,sides=14)
    for j in range(13):
        a=j*tau/13
        branch([p+Vector((cos(a+.12*k),sin(a+.12*k),0))*radii[k] for k,p in enumerate(trunk[:4])],
               [.014,.012,.008,.002],'ridge',5)
    fan(trunk[-1],.36,.17,3)
    for i,(fork,elbow,knee,tip) in enumerate(arms):
        elbow,knee,tip=map(flip,(elbow,knee,tip))
        radius=min(.107,radii[fork]*.74)
        branch([trunk[fork],elbow,knee,tip],[radius,radius*.77,.044,.017])
        d=tip-elbow
        az=math.atan2(d.y,d.x)
        side=Vector((-sin(az),cos(az),0))
        tone = (i//2+1 if maple else (3 if i>=8 else 1+i%2))
        for j in range(0 if maple else 1,5):
            p=elbow.lerp(knee,j/2) if j<2 else knee.lerp(tip,(j-2)/2)
            off=side*((-1)**j)*rand(.16,.414)
            bud=p+off+up*rand(.07,.29)
            branch([p,p.lerp(bud,.42)+up*.064,bud],[.034,.023,.008],'twig',6)
            fan(bud,rand(.315,.45) if maple else rand(.29,.394),az, min(3,tone) if j<3 else rng.choice([2,3]))
        if decorated and i in ([0,1,2,3] if maple else [0,4,6,7]):
            x,y,z=world(knee)
            drop=.243+.09*(i%3)
            cord([(x,y,z),(x,y,z-drop)],'gold',.009)
            if maple:
                shape('glow',(x,y,z-drop-.116),(.111,.111,.155))
                for h in [.005,.235]:disc('wood',x,y,z-drop-h,.084,.027)
                disc('red',x,y,z-drop-.329,.019,.086)
            else:
                shape('mint',(x,y,z-drop-.057),(.117,.117,.123),'cone',.031)
                disc('gold',x,y,z-drop-.16,.121,.023)
                dot('glow',x,y,z-drop-.198,.042)
                box('cream',x,y,z-drop-.339,.047,.013,.115,.19)
    for i in range(31):
        a=rand(0,tau)
        r=rand(.16,.765)
        blade(Vector((r*cos(a),r*sin(a),.032)),a,rand(.0,.14) if maple else rand(.47,1.21),
              rand(.073,.157),rng.choice(keys[1:]),rand(-.413,.413))
    finish()


def norway_spruce(decorated, stand=False):
    """Radial whorls with sagging lateral sprays, upturned tips and broken snow cover."""
    rng = random.Random(933 if decorated else 447)
    rand = rng.uniform
    world, branch, face_group, finish = tree_geometry({
        **woodland, 'firDeep':'093c3e','firDark':'10534c','fir':'137361','firTips':'429071',
        'powder':'f7fbff','frost':'d6eafa','coneWood':'98512d',
    })
    up=Vector((0,0,1))
    offset=.41 if stand else 0
    scale=.844 if stand else 1
    def at(p):
        return Vector(p)*scale+up*offset

    def snow_cap(a, d, length, width, depth):
        # Tapered snow pillows keep each spray's green edge and tip exposed.
        transverse = up.cross(d).normalized()
        pts=[]
        faces=[]
        for i in range(9):
            t=i/8
            radius=(sin(t*math.pi)**.56)*rand(.88,1.12)
            center=a+d*length*t+up*(depth*.29*sin(t*math.pi))
            for j in range(9):
                angle=tau*j/9
                p=center+radius*(transverse*width*cos(angle)+up*depth*sin(angle))
                pts.append(p)
                if i:
                    k=(i-1)*9+j
                    l=(i-1)*9+(j+1)%9
                    faces.append((k,l,l+9,k+9))
        face_group('Snow shelves',rng.choice(['powder','powder','frost']),pts,faces)

    def sprig(start, direction, length, thick, snowy):
        d=direction.normalized()
        lateral=up.cross(d).normalized()
        vertical=d.cross(lateral)
        branch([start,start+d*length*.71,start+d*length],[thick*.27,thick*.14,.001],'firDark',5)
        for i in range(26):
            t=i/27
            a=i*2.4
            outward=lateral*cos(a)+vertical*sin(a)
            side=vertical*cos(a)-lateral*sin(a)
            p=start+d*t*length
            size=thick*(1-.7*t)*rand(.76,1.28)
            tip=p+outward*size+d*size*1.67
            center=p+(tip-p)*.56
            points=[p,center-side*size*.29,tip,center+side*size*.29,center+outward*size*.19]
            color=rng.choice(['firDeep','firDark','fir']) if sin(a)<0 else rng.choice(['fir','fir','firTips'])
            face_group('Needle sprays',color,points,[(0,1,4),(1,2,4),(2,3,4),(3,0,4)])
        if snowy:
            snow_cap(start+up*thick*.566,d,length*.947,thick*.89,thick*.649)

    branch([at((0,0,z)) for z in [0,.43,1.71,2.85,3.8]],[.177,.134,.095,.051,.008],sides=12)
    if not stand:
        for j in range(8):
            a=tau*j/8
            d=Vector((cos(a),sin(a),0))
            snow_cap(d*.023+up*.042,d,rand(.34,.57),.157,.108)
    trim=Trim()
    for level in range(10):
        h=.717+level*.311 if decorated else .98+level*.28
        reach=(1.48-.128*level)*scale
        count=(12 if decorated else 10)-level//2
        for j in range(count):
            a=tau*j/count+level*2.37+rand(-.071,.071)
            d=Vector((cos(a),sin(a),0))
            side=up.cross(d)
            span=reach*(rand(.874,1.047) if decorated else rand(.75,1.18))
            base_h=h if decorated else h+rand(-.128,.128)
            def point(t):
                drop=span*(.24*t+.12*sin(t*math.pi))-.163*t*t
                if not decorated:drop+=span*.111*sin(t*math.pi)-.052*t
                return at((0,0,base_h))+d*span*t-up*drop
            branch([point(t) for t in [0,.39,.7,1]],[.034,.025,.014,.004],'twig',6)
            for k in range(1,7):
                t=k/7
                thick=scale*(.118-.0036*level)*(1-.29*t)
                for sign in [-1,1]:
                    slope=rand(-.74,-.33)+t*.671
                    if not decorated:slope-=.274
                    direction=d*.615+side*sign*rand(.47,.877)+up*slope
                    length=rand(.8,1.17)*(.231*scale+span*.167)*(1-.49*t)
                    sprig(point(t),direction,length,thick,rng.random()<(.61 if decorated else .42))
            sprig(point(.755),point(1)-point(.755),span*.28+.08,.095*scale,True)
            if level%2==0 and j%3==1 and level<8:
                tip=point(.958)
                if decorated:
                    center=tip-up*.136
                    branch([tip,center],[.008,.007],'twig',5)
                    trim.bead('gold',world(center+up*.066),(.032,.032,.045))
                    trim.bead('gold' if (j+level)%2 else 'red',world(center),.091*scale)
                else:
                    for q in range(5):
                        trim.bead('wood' if q%2 else 'oak',world(tip-up*(.045+.026*q)),(.049,.047,.051-q*.004))
        if decorated and level in [1,3,5,7]:
            chain=[]
            for n in range(121):
                a=n*tau/120
                height=(h-.193)*scale-.102*abs(sin(4*a))
                p=world((reach*1.02*cos(a),reach*1.02*sin(a),height+offset))
                chain.append(p)
                if n%5==0:trim.bead('glow',p,.037*scale)
            cord(chain,'gold',.009)
    if not decorated:
        for j in range(10):
            a=tau*j/10
            sprig(at((0,0,3.65)),Vector((.33*cos(a),.33*sin(a),1)),rand(.23,.4),.044,j%3==0)
    for i in range(10):
        sprig(at((0,0,3.31+.034*i)),Vector((.57*cos(i*2.4),.57*sin(i*2.4),1)),
              (.364-.017*i)*scale,.068*scale,i%2==0)
    if decorated:
        z=offset+3.953*scale
        for j in range(5):
            a=tau*j/5
            trim.bead('gold',world((.127*sin(a),0,(z+.127*cos(a)))),(.083,.064,.177),(0,a,0))
        trim.bead('glow',world((0,-.067,z)),.074)
    trim.finish()
    finish()
