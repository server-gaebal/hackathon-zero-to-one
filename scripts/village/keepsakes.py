"""Blender 5.2 — use the same palette, modelling tools and tone mapping as the plaza."""
from pathlib import Path
shared = Path(__file__).with_name('render.py')
exec(compile(shared.read_text(), str(shared), 'exec'))

bg.inputs[0].default_value=(.61,.7,.92,1)
s.cycles.samples=8 if quality=='draft' else 36
light(-3,-4,6,640,'fff0dc',4.5,'AREA',(.72,-.43,0))
light(3,-2,3,145,'ffdec3',2.4)
light(1,2,4,395,'ffda98',2.2)
studio=set(s.objects)

def shoot(name,w,h,v,px,angle=12):
    camera(0,v,w,h,px//2 if quality=='draft' else px,angle)
    save(name)
    for o in set(s.objects)-studio:
        b.data.objects.remove(o,do_unlink=True)

def heart(x,y,z,k):
    def build(bm):
        rings=[]
        for j in range(1,24):
            a=pi*j/24
            ring=[]
            for i in range(80):
                t=tau*i/80
                u=sin(t)**3
                v=(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t)+2)/16
                blend=sin(a)**3
                ring.append(bm.verts.new(((blend*u+(1-blend)*sin(t))*sin(a),.51*cos(a),
                                           (blend*v+(1-blend)*cos(t)*.81)*sin(a))))
            rings.append(ring)
        for r,q in zip(rings,rings[1:]):
            for i in range(80): bm.faces.new([r[i-1],r[i],q[i],q[i-1]])
        for r in (rings[0],rings[-1]): bm.faces.new(r)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    shape('heart',build,red,(x,y,z),(-.1,-.11,-.18),(k,k,k))

def robin():
    for i in (-1,1):
        tube(i*.14,0,.15,.031,.19,wood)
        ball(i*.14,-.045,.065,.06,wood,.103,.034)
        ball(i*.08,.41,.41,.096,'55352f',.32,.075,(.29,0,0))
    ball(0,0,.49,.414,'945039',.412,.38)
    ball(0,-.114,.456,.376,cream,.366,.331)
    for i in (-1,1):
        ball(.36*i,.065,.52,.116,'633d36',.295,.189,(-.29,0,.17*i))
    ball(0,-.09,.87,.463,'8c5036',.431,.437)
    ball(0,-.201,.835,.433,'ed7339',.392,.371)
    for i in (-1,1):
        ball(.184*i,-.541,.91,.056,black,.034,.068)
        ball(.184*i-.014,-.571,.931,.015,white)
        ball(.257*i,-.512,.829,.063,'ffad79',.017,.032,(0,0,.45*i))
    tube(0,-.634,.844,.092,.19,gold,.012,(pi/2,0,0))
    ball(0,-.11,.633,.454,red,.448,.09)
    box(.291,-.454,.496,.159,.082,.34,red,.037,(.25,-.25,0))
    star(.31,-.532,.432,.069,cream)
    with group(0,-.075,1.204,roll=-.14):
        ball(0,0,.037,.395,green,.392,.114)
        tube(0,0,0,.371,.105,fir)
        ball(0,0,.16,.05,gold)
        envelope(0,-.379,.036,.246)

def soft_cylinder(z,radius,height,edge,color):
    # Revolve a rounded profile so the caps meet the sides without a hard step.
    def build(bm):
        last=None
        for end in (-1,1):
            for step in range(10):
                a=(step/9-(end<0))*pi/2
                r=radius-edge+edge*cos(a)
                h=end*(height/2-edge)+edge*sin(a)
                rim=[bm.verts.new((r*sin(j*tau/64),r*cos(j*tau/64),h)) for j in range(64)]
                if last is None: bm.faces.new(rim)
                else:
                    for j in range(64): bm.faces.new([last[j-1],last[j],rim[j],rim[j-1]])
                last=rim
        bm.faces.new(last)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    shape(('puff',radius,height,edge),build,color,(0,0,z),(0,0,0),(1,1,1))

def puff(flavor):
    burnt=flavor=='coal'
    col={'gold':'ffb429','soft':'fff2de','coal':'493035','cocoa':'ffdda1'}[flavor]
    soft_cylinder(.58,.62,1.1,.204,col)
    if flavor=='cocoa':
        soft_cylinder(1.007,.625,.272,.109,'713622')
        for i in range(15):
            a=tau*i/15
            ball(.545*sin(a),-.545*cos(a),.935,.132,'713622',.113,.116+.108*(i%3==1))
        for i in range(14):
            ball(rand(-.34,.34),rand(-.28,.28),1.15,.04,pick([red,cream,gold]),.021,.022)
    if flavor=='gold': star(.331,-.326,1.065,.22,'ffef84:0.4')
    ink='fff3d2' if burnt else black
    for i in (-1,1):
        if burnt:
            line([(.31*i,-.556,.7),(.17*i,-.614,.61),(.31*i,-.556,.56)],.031,ink)
        else:
            ball(.211*i,-.588,.625,.052,ink,.035,.069)
            ball(.211*i-.012,-.621,.649,.013,white)
        ball(.33*i,-.531,.492,.081,'ed8466',.018,.038,(0,0,.56*i))
    if burnt: ball(0,-.624,.435,.061,ink,.018,.077)
    else: line([(.094*cos(t*pi/16),-.626,.518-.075*sin(t*pi/16)) for t in range(17)],.02,ink)
    if burnt:
        for i in range(6):
            a=i*pi/3
            x=.235*sin(a); y=.235*cos(a)
            line([(0,0,1.141),(x,y,1.141)],.014,cream)
            ball(x,y,1.14,.025,cream)

if part in ('keepsakes','gifts'):
    for flavor in ('soft','cocoa','gold','coal'):
        with group(az=.19,roll=-.08): puff(flavor)
        shoot('treat-'+flavor,1.6,1.6,.59,200,17)
    heart(0,0,0,.87)
    shoot('match-heart',2,2,0,144,8)
    with group(roll=-.12,az=-.22):
        box(0,0,0,1.54,.16,1.064,cream,.077)
        for i in (-1,1):
            line([(i*.707,-.081,-.437),(i*.132,-.081,.042)],.019,'d58a50')
        line([(-.708,-.09,.438),(0,-.09,-.11),(.708,-.09,.438)],.037,oak)
        heart(0,-.13,-.05,.264)
    shoot('match-letter',1.85,1.6,0,160)
    with group(tilt=pi/2):
        tube(0,0,0,.77,.16,gold,bev=.042,n=64)
        tube(0,0,.087,.657,.042,'e98816',bev=.014,n=64)
        for j in range(18):
            a=j*tau/18
            ball(.564*sin(a),.564*cos(a),.114,.031,cream)
    star(0,-.15,0,.487,'ffe778:0.45')
    shoot('wish-coin',1.7,1.7,0,120,3)

if part in ('keepsakes','post'):
    with group(az=-.44): robin()
    shoot('robin',1.98,1.58,.735,200,8)
    with group(-1.324,-.462):
        postbox()
    with group(az=-.215):
        bow(0,-.57,1.82,.61,green)
        for i in [-1,1]:
            ball(.26*i,-.512,1.827,.097,green,.041,.05,(0,-.45*i,0))
            ball(.218*i,-.566,1.816,.047,red)
    ball(0,.052,.018,1.685,snow,.945,.136)
    present(-.873,.061,.094,.59,fir,gold,-.24)
    present(-.947,-.318,.075,.415,red,cream,.16)
    present(.842,-.08,.08,.561,red,gold,.23)
    with group(0,0,2.254,az=-.44,k=.59): robin()
    shoot('post-desk',4.16,3.48,1.45,250,9)
    for i in range(11):
        a=i/10
        tube(0,0,.37+.115*i,.434+.143*sin(a*pi),.125,'ff811f:1.05' if i in [0,10] else 'ffad39:1.6',bev=.034,n=64)
    for z in [.264,1.627]:
        tube(0,0,z,.441,.131,wine,bev=.032,n=64)
        tube(0,0,z,.45,.039,gold,n=64)
    for i in (-1,1):
        line([(i*(.287+.096*sin(j*pi/10)),-.331-.105*sin(j*pi/10),.29+.131*j) for j in range(11)],.014,gold)
    line([(.316*cos(i*pi/24),0,1.676+.276*sin(i*pi/24)) for i in range(25)],.027,gold)
    heart(0,-.582,.96,.239)
    ball(0,0,.146,.086,gold)
    shoot('wish-lantern',1.46,2.18,1.01,200,6)
