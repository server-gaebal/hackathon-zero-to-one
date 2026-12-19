"""Offline art for the plaza. Blender 5.2, Cycles. Units are shared with the web camera."""
import bpy as b, bmesh, sys, random, os
from mathutils import Matrix, Vector
from math import sin, cos, pi, radians, atan2, hypot
from contextlib import contextmanager

args = sys.argv[sys.argv.index("--")+1:]
part, quality = args[:2]
out = os.path.abspath(args[2])
os.makedirs(out, exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
s = b.context.scene
s.render.engine = 'CYCLES'
prefs=b.context.preferences.addons['cycles'].preferences
if 'gpu' in args and 'METAL' in [d.type for d in prefs.get_devices_for_type('METAL')]:
    prefs.compute_device_type='METAL'
    for d in prefs.devices: d.use=d.type=='METAL'
    s.cycles.device='GPU'
s.cycles.samples = 6 if quality=='draft' else 28
s.cycles.max_bounces=4
s.cycles.diffuse_bounces=2
s.cycles.use_denoising=True
s.cycles.sample_clamp_indirect=6
s.render.film_transparent=True
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=b.data.worlds.new('Evening')
s.world.use_nodes=True
bg=s.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.224,.292,.78,1)
bg.inputs[1].default_value=.66
rng=random.Random(1225)
rand=rng.uniform
pick=rng.choice
tau=2*pi
frame=Matrix.Identity(4)
meshes={}
mats={}
def rgb(h):
    return tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))
def mat(h):
    if h not in mats:
        m=b.data.materials.new(h)
        m.use_nodes=True
        p=m.node_tree.nodes.get('Principled BSDF')
        col,_,strength=h.partition(':')
        p.inputs['Base Color'].default_value=(*rgb(col),1)
        p.inputs['Roughness'].default_value=.29 if h in [gold,red,black] else .64
        if h==gold: p.inputs['Metallic'].default_value=.58
        if strength:
            p.inputs['Emission Color'].default_value=(*rgb(col),1)
            p.inputs['Emission Strength'].default_value=float(strength)
        mats[h]=m
    return mats[h]
snow='eefaff'
cream='fff0c9'
white='fffcf0'
red='e02533'
wine='8d1e30'
gold='ffb63a'
black='311d28'
fir='125458'
green='18806a'
wood='89452e'
oak='c87742'
dark='472839'
glow='ffac42:5'
bulb='ffbe57:14'
metal='274054'

def trans(pos,rot=(0,0,0),size=(1,1,1)):
    a,c,d=rot
    return Matrix.Translation(pos) @ Matrix.Rotation(d,4,'Z') @ Matrix.Rotation(c,4,'Y') @ Matrix.Rotation(a,4,'X') @ Matrix.Diagonal((*size,1))
@contextmanager
def group(x=0,y=0,z=0,az=0,k=1,tilt=0,roll=0):
    global frame
    old=frame
    frame=old @ trans((x,y,z),(tilt,roll,az),(k,k,k))
    yield
    frame=old
def obj(data,pos,rot=(0,0,0),size=(1,1,1)):
    o=b.data.objects.new(data.name,data)
    s.collection.objects.link(o)
    o.matrix_world=frame @ trans(pos,rot,size)
    return o
def shape(key,fill,h,pos,rot,size,smooth=True):
    if (key,h) not in meshes:
        mesh=b.data.meshes.new(h)
        bm=bmesh.new()
        fill(bm)
        bm.to_mesh(mesh)
        bm.free()
        for p in mesh.polygons: p.use_smooth=smooth
        mesh.materials.append(mat(h))
        meshes[key,h]=mesh
    return obj(meshes[key,h],pos,rot,size)
def ball(x,y,z,r,h,ry=None,rz=None,rot=(0,0,0)):
    n=16 if r<.16 else 32
    return shape(('b',n),lambda bm:bmesh.ops.create_uvsphere(bm,u_segments=n,v_segments=n//2,radius=1),h,(x,y,z),rot,(r,ry or r,rz or r))
def box(x,y,z,w,d,t,h,bevel=.04,rot=(0,0,0)):
    def build(bm):
        bmesh.ops.create_cube(bm,size=1)
        bmesh.ops.scale(bm,vec=Vector((w,d,t)),verts=bm.verts[:])
        if bevel: bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(w*.48,d*.48,t*.48,bevel),segments=4,affect='EDGES')
    return shape(('c',w,d,t,bevel),build,h,(x,y,z),rot,(1,1,1),False)
def tube(x,y,z,r,t,h,r2=None,rot=(0,0,0),bev=.018,n=32):
    top=r if r2==None else r2
    def build(bm):
        bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=top,depth=t)
        if bev: bmesh.ops.bevel(bm,geom=[e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z)<.0001],offset=min(bev,t*.4,r*.35),segments=3,affect='EDGES')
    return shape(('t',r,t,top,bev,n),build,h,(x,y,z),rot,(1,1,1),False)
def line(coords,r,h):
    c=b.data.curves.new('twine','CURVE')
    c.dimensions='3D'
    c.bevel_depth=r
    c.bevel_resolution=3
    c.use_fill_caps=True
    path=c.splines.new('POLY')
    path.points.add(len(coords)-1)
    for p,co in zip(path.points,coords): p.co=(*co,1)
    c.materials.append(mat(h))
    return obj(c,(0,0,0))
def light(x,y,z,power,color='ffb352',sze=.45,kind='POINT',rot=(0,0,0)):
    d=b.data.lights.new('shine',kind)
    d.energy=power
    d.color=rgb(color)
    if kind=='SUN': d.angle=sze
    elif kind=='AREA': d.shape='DISK'; d.size=sze
    else: d.shadow_soft_size=sze
    return obj(d,(x,y,z),rot)
def star(x,y,z,r,h):
    def build(bm):
        ring=[(sin(i*pi/5)*(1 if i%2==0 else .53),cos(i*pi/5)*(1 if i%2==0 else .53)) for i in range(10)]
        sides=[[bm.verts.new((u,v,w)) for u,w in ring] for v in [-.15,.15]]
        for i in range(10):
            a,d=sides
            bm.faces.new([a[i-1],a[i],d[i],d[i-1]])
        for side in sides: bm.faces.new(side)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
        bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.11,segments=4,affect='EDGES')
    shape('star',build,h,(x,y,z),(-.22,0,0),(r,r,r),False)
def bow(x,y,z,k,h=red):
    with group(x,y,z,k=k):
        for i in (-1,1):
            ball(.162*i,0,.046,.17,h,.072,.113,(0,-.29*i,0))
            box(.093*i,0,-.128,.118,.05,.29,h,.02,(0,-.34*i,0))
        ball(0,-.064,0,.09,h)
def envelope(x,y,z,k):
    with group(x,y,z,k=k):
        box(0,0,0,.7,.055,.46,gold,.056)
        line([(-.326,-.032,.19),(0,-.032,-.046),(.326,-.032,.19)],.021,wood)
        ball(0,-.046,-.04,.061,red,.03,.061)
def present(x,y,z,k,h,rib=gold,az=0):
    with group(x,y,z,az,k):
        box(0,0,.39,1,1,.78,h,.06)
        box(0,0,.73,1.05,1.05,.18,h)
        box(0,0,.438,1.06,.18,.809,rib)
        box(0,0,.438,.18,1.065,.82,rib)
        bow(0,0,.92,1.17,rib)
def camera(cx,cv,w,h,ppu,angle_deg=27):
    data=b.data.cameras.new('Village lens')
    data.type='ORTHO'
    data.ortho_scale=max(w,h)
    angle=radians(angle_deg)
    s.camera=obj(data,(cx,-35*cos(angle)+cv*sin(angle),35*sin(angle)+cv*cos(angle)),(pi/2-angle,0,0))
    s.render.resolution_x=round(w*ppu)
    s.render.resolution_y=round(h*ppu)
def save(name):
    s.render.filepath=os.path.join(out,name+'.png')
    b.ops.render.render(write_still=True)


def villager(deer=False,step=0,wave=False,blink=False):
    fur='c17948' if deer else 'fff4dd'
    coat='ba3543' if deer else '118071'
    scarf='148776' if deer else red
    for i in (-1,1):
        ball(.196*i,i*step*.15,.155+max(0,i*step*.1),.146,'763c2a',.19,.15)
        ball(.196*i,i*step*.08,.25,.123,fur,.13,.154)
    ball(0,.356,.4,.16,cream)
    tube(0,0,.565,.439,.59,coat,.295,bev=.115)
    ball(0,0,.78,.35,coat,.35,.19)
    for j in range(16):
        a=j*tau/16
        ball(.419*cos(a),.419*sin(a),.387,.025,cream,.025,.036)
    for z in [.5,.64]:
        ball(0,-.4+(z-.5)*.25,z,.037,gold)
    for i in (-1,1):
        with group(i*.34,0,.725,roll=(-2.32 if wave and i==1 else -.45*i),tilt=-i*step*.6):
            ball(0,0,-.096,.137,coat,.15,.221)
            ball(0,0,-.26,.119,fur,.14,.138)
    if not deer:
        line([(-.265,-.236,.82),(-.145,-.361,.655),(.08,-.397,.527),(.372,-.262,.404)],.041,oak)
        with group(.373,-.264,.433,az=.48):
            box(0,0,0,.33,.164,.296,wood,.061)
            box(0,-.076,.057,.339,.061,.155,oak)
            ball(0,-.121,0,.034,gold)
    ball(0,0,.81,.45,scarf,.433,.144)
    with group(-.232,-.38,.657,roll=.32):
        box(0,0,0,.177,.103,.416,scarf)
        for z in (-.094,-.154): box(0,-.006,z,.181,.106,.028,cream)
    with group(0,-.014,1.36,tilt=-.27,roll=-.055):
        ball(0,0,0,.685,fur,.562,.584)
        for i in (-1,1):
            if deer:
                ball(.657*i,0,.306,.235,fur,.11,.132,(0,-.53*i,0))
                ball(.68*i,-.065,.32,.161,'f2b476',.06,.085,(0,-.53*i,0))
                line([(.31*i,0,.34),(.388*i,0,.62),(.34*i,0,.795)],.059,wood)
                line([(.37*i,0,.555),(.54*i,0,.717)],.055,wood)
                for u,v in [(.34,.795),(.54,.717)]: ball(u*i,0,v,.057,wood)
                for j in range(2): ball((.13+j*.13)*i,-.445,.348-.045*j,.042,cream)
            else:
                with group(.311*i,.02,.68,roll=i*.216):
                    ball(0,0,0,.177,fur,.134,.46)
                    ball(0,-.088,.036,.113,'ffac9a',.066,.341)
            ball(i*.393,-.45,-.117,.104,'f69085',.035,.062,(0,0,.53*i))
            if blink: line([(i*.285,-.518,0),(i*.195,-.545,0)],.017,black)
            else:
                ball(i*.236,-.53,.006,.056,black,.04,.085)
                ball(i*.236-.011,-.564,.039,.015,white)
        if deer: ball(0,-.508,-.115,.237,cream,.12,.152)
        ny=-.629 if deer else -.568
        ball(0,ny,-.065,.089 if deer else .046,red if deer else '663632',.053,.063 if deer else .033)
        for i in (-1,1):
            line([(0,ny,-.088),(0,ny,-.126),(.032*i,ny,-.15),(.062*i,ny,-.145),(.084*i,ny,-.123)],.011,black)
        if not deer:
            with group(.046,-.106,.43,roll=.125):
                tube(0,0,0,.536,.104,wine,bev=.04)
                ball(.031,0,.08,.626,red,.537,.179)
                ball(0,0,.248,.077,wine,.077,.054)
                ball(.018,-.518,.053,.128,gold,.039,.128)
                star(.018,-.56,.053,.09,cream)
        else: bow(-.449,-.292,.412,.594)
def actors():
    light(-3,-4,6,720,'ffe1be',5,'AREA',(.65,-.36,0))
    light(1,2,3.5,560,'ffbd68',2)
    light(3,-2,2,122,'ffcd97',2)
    camera(0,1.16,2.4,2.8,110 if quality=='draft' else 190)
    base=set(s.objects)
    for deer in [False,True]:
        name='deer' if deer else 'bunny'
        poses=[('front',.07,0),('blink',.07,0),('wave',.07,0)]
        for pose,az,step in poses[:3]:
            with group(az=az):
                villager(deer,step,pose=='wave',pose=='blink')
            save(name+'-'+pose)
            for o in set(s.objects)-base: b.data.objects.remove(o,do_unlink=True)
            if quality=='draft': break

if part=='sprites': actors()

def bough(x,y,z,r,height,color,phase):
    def build(bm):
        prev=None
        for u,v in [(.008,.07),(.6,.044),(.91,.02),(.988,.06),(1,.132),(.975,.21),(.65,.54),(.22,.94),(.08,.995),(.001,1)]:
            row=[]
            for i in range(96):
                a=tau*i/96
                w=sin(a*9+phase)+.56*sin(6*a-phase)
                radius=u*(1+.037*w)
                row.append(bm.verts.new((radius*cos(a),radius*sin(a),v+w*.052*u*u)))
            if prev:
                for i in range(96): bm.faces.new((prev[i-1],prev[i],row[i],row[i-1]))
            prev=row
    shape(('bough',phase),build,color,(x,y,z),(0,0,phase),(r,r,height))
def pine(x,y,k,main=False):
    with group(x,y,k=k):
        tube(0,0,.5,.235,1,wood)
        ball(0,0,.08,1.16,snow,1.13,.19)
        for j in range(4 if main else 3):
            r=(1.735-.327*j) if main else 1.08-j*.192
            z=.51+j*(.94 if main else .734)
            depth=(2.1-j*.17) if main else 1.49-j*.07
            bough(0,0,z,r,depth,['0b4947','116050','137456','17865c'][j] if main else fir,j)
            bough(0,0,z+depth*(.237 if main else .144),r*(.872 if main else .97),depth*.89,snow,j)
            if not main: continue
            def point(a):
                v=.42+.159*cos(a*4+j)
                radius=r*(1.04-v*.36)
                return (sin(a)*radius,-cos(a)*radius,z+v)
            line([point(i*tau/128) for i in range(129)],.017,gold)
            count=40-j*6
            for i in range(count):
                a=tau*i/count
                u,v,w=point(a)
                ball(u,v,w,.061,bulb)
                if i%4==0: light(u*1.06,v*1.06,w+.02,3,'ff9122',.12)
            for i in range(15-j*2):
                a=tau*(i+.28+j*.21)/(15-j*2)
                u,v=sin(a)*r,-cos(a)*r
                w=z+.116+.114*cos(3*a)
                tone=[red,gold,'d2152d','ffcc35','42bdd6'][i%5]
                ball(u,v,w,.162-j*.011,tone)
                tube(u,v,w+.135,.041,.069,gold)
                if i%4==1: bow(u*.84,v*.84,z+.674,.86)
        if main:
            star(0,0,5.135,.518,'ffbd28:3')
            light(0,-.315,5.03,52,'ffb12b')
            light(0,-1.52,2.5,58,'ff9d30',1)
            light(-1,-.92,.65,34)
            light(1,-1,.62,41)
            for u,v,k,h,rib in [(-1.57,-.66,.58,red,cream),(-1.16,-1.24,.55,gold,red),(-.582,-1.63,.69,'bd1835',gold),(.03,-1.8,.42,cream,red),(.626,-1.51,.63,green,cream),(1.37,-1,.72,red,gold),(1.52,-1.61,.39,gold,red)]:
                present(u,v,.05,k,h,rib,rand(-.45,.45))
def wreath(x,y,z,k):
    with group(x,y,z,k=k):
        for i in range(21):
            a=i*tau/21
            u,v=sin(a)*.347,cos(a)*.347
            ball(u,0,v,.121,pick([fir,green]))
            if i%2: ball(u,-.108,v,.047,pick([gold,red]))
        bow(0,-.145,.322,.89)
def stringlights(a,d,dip,num):
    def at(t):
        x,y,z=Vector(a).lerp(Vector(d),t)
        return (x,y,z-dip*4*t*(1-t))
    line([at(i/40) for i in range(41)],.017,dark)
    for i in range(num):
        x,y,z=at((i+.5)/num)
        tube(x,y,z-.052,.039,.117,metal)
        ball(x,y,z-.14,.069,bulb,.069,.09)
        if i%3==0: light(x,y-.077,z-.18,4)
def lamp(x,y,k=1):
    with group(x,y,k=k):
        tube(0,0,1.1,.09,2.2,metal,.069)
        tube(0,0,.284,.201,.616,metal,.134)
        for z,r in [(.16,.203),(.57,.157),(1.71,.115),(1.95,.149),(2.079,.273)]:
            tube(0,0,z,r,.081,gold)
        tube(0,0,2.42,.209,.619,bulb,.29,n=6)
        for i in range(6):
            a=tau*i/6
            line([(.201*sin(a),.201*cos(a),2.1),(.297*sin(a),.297*cos(a),2.73)],.032,metal)
        tube(0,0,2.85,.406,.308,metal,.057,n=6)
        tube(0,0,2.908,.381,.293,snow,.058,bev=.082,n=6)
        ball(0,0,3.075,.077,gold)
        bow(0,-.123,1.915,.983)
        light(0,-.356,2.354,112)
        light(0,0,1.36,79,'ffbd5e',.7)


def window(x,y,z,az=0):
    with group(x,y,z,az):
        box(0,0,0,1.01,.16,1.23,dark)
        box(0,-.089,0,.84,.088,1.04,glow)
        box(0,-.158,0,.063,.066,1.093,oak)
        box(0,-.158,.017,.88,.066,.071,oak)
        box(0,-.071,-.61,1.18,.36,.147,wood)
        ball(0,-.186,-.532,.606,snow,.156,.094)
        light(0,-.366,0,41)
def cabin(x,y,az,k=1):
    with group(x,y,az=az,k=k):
        box(0,0,1.324,4.24,3.55,2.68,wood)
        for i in range(11):
            box(0,-1.78,i*.234+.19,4.31,.156,.228,oak)
            box(-2.138,0,i*.234+.19,.145,3.65,.226,oak)
        for i in (-1,1):
            box(i*2.074,-1.811,1.3,.241,.27,2.6,wood)
            window(i*1.367,-1.905,1.346)
        window(-2.193,-.51,1.375,-pi/2)
        box(0,-1.91,1.122,1.316,.243,2.241,wood,.115)
        box(0,-2.042,1.111,1.091,.123,2.059,'12514b',.06)
        for i in range(5): box((i-2)*.192,-2.11,.674,.173,.043,.771,green)
        ball(.396,-2.212,1.045,.076,gold)
        wreath(0,-2.16,1.56,.837)
        for i in range(2):
            box(0,-2.375+i*.249,.082+i*.137,1.82-i*.133,.72,.161,wood)
        for i in range(9):
            box(0,-1.835,2.59+i*.18,4.35-i*.49,.174,.188,'b75634')
        for i in (-1,1):
            with group(i*1.25,0,3.333,roll=i*.609):
                box(0,0,0,3.25,4.88,.253,wine,.094)
                box(0,-2.419,0,3.29,.157,.265,wood)
                box(0,0,.211,3.226,4.893,.343,snow,.162)
                for j in range(10):
                    ball((j-4.5)*.31,-2.377,.165,.216,snow,.158,rand(.135,.243))
                for j in range(12):
                    u=(j-5.5)*.257
                    ball(u,-2.507,-.135,.053,bulb)
                    if j%3==0: light(u,-2.56,-.218,4)
        box(0,0,4.39,.521,4.92,.294,snow,.16)
        box(1.278,.677,3.938,.555,.684,1.817,wood)
        box(1.278,.677,4.817,.712,.775,.19,oak)
        box(1.278,.677,4.942,.712,.788,.137,snow,.08)
        tube(0,-2.008,3.121,.507,.209,wood,rot=(pi/2,0,0))
        tube(0,-2.12,3.121,.397,.033,glow,rot=(pi/2,0,0))
        envelope(0,-2.16,3.121,.83)
        light(0,-2.631,3.132,45)
        stringlights((-1.986,-2.169,2.388),(1.986,-2.169,2.388),.235,15)
        light(0,-2.87,1.827,78)
def market():
    with group(-6.076,5.41,az=.267):
        box(0,0,.588,3.38,1.71,1.18,wood)
        for i in range(13):
            box((i-6)*.254,-.864,.54,.231,.15,.973,oak)
        box(0,0,1.129,3.538,1.988,.18,wood)
        for i in (-1,1): box(i*1.54,0,1.43,.198,.23,2.86,wood)
        for i in range(11):
            h=cream if i%2 else red
            x=(i-5)*.349
            box(x,0,2.936,.36,2.71,.174,h,.032,(.333,0,0))
            box(x,-1.226,2.378,.353,.132,.351,h,.066)
            ball(x,-1.227,2.226,.177,h,.069,.123)
        box(0,.26,3.133,3.91,2.138,.185,snow,.084,(.333,0,0))
        stringlights((-1.63,-1.295,2.36),(1.63,-1.295,2.36),.391,13)
        wreath(0,-1.038,.617,.895)
        for i in range(3):
            x=i*.361-.44
            tube(x,-.561,1.361,.109,.279,red if i!=1 else cream,.133)
            ball(x,-.561,1.51,.128,white,.128,.078)
            star(x,-.687,1.366,.064,gold)
        for i in (-1,1):
            present(i*1.14,-.317,1.21,.485,green if i==1 else red,cream)
        light(0,-.656,2,102)
        light(0,-1.717,.94,56)
def postbox():
    with group(1.324,.462,az=-.215):
        tube(0,0,.134,.523,.268,metal,.51,bev=.071)
        tube(0,0,.282,.467,.156,red,.378,bev=.051)
        tube(0,0,.553,.287,.561,wine,.275)
        tube(0,0,1.213,.519,1.243,red,bev=.086,n=64)
        for z,r,h in [(.644,.548,.11),(1.763,.548,.09),(1.853,.604,.153)]:
            tube(0,0,z,r,h,red,bev=.036,n=64)
            tube(0,0,z-.06,r+.004,.045,gold,n=64)
        ball(0,0,1.945,.58,red,.58,.275)
        ball(.031,.014,2.048,.589,snow,.571,.234)
        for i in range(8):
            a=i*.305-1.12
            ball(.527*sin(a),-.515*cos(a),1.988,.121,snow,.128,rand(.079,.152))
        box(0,-.488,1.484,.779,.163,.263,wine,.063)
        box(0,-.573,1.481,.699,.082,.161,black)
        box(0,-.567,1.634,.824,.24,.081,red)
        envelope(0,-.518,1.034,.899)
        for i in (-1,1):
            ball(i*.41,-.343,1.264,.039,gold)
        ball(.504,-.211,1.293,.085,gold)
        line([(.512,-.214,1.294),(.669,-.197,2.163)],.034,gold)
        box(.831,-.211,2.031,.39,.071,.27,red)
def snowman(x,y):
    with group(x,y,az=-.39):
        ball(0,0,.513,.578,snow,.531,.548)
        for i in [-1,1]:
            line([(.36*i,0,.64),(.836*i,0,1.04)],.043,wood)
            line([(.707*i,0,.936),(.745*i,0,1.137)],.031,wood)
        ball(0,0,.891,.493,red,.45,.136)
        box(.216,-.412,.713,.18,.149,.522,red,.059,(0,-.36,0))
        for i in range(2): ball(0,-.55,.509+i*.19,.057,black)
        with group(z=1.268,tilt=-.243):
            ball(0,0,0,.451,snow)
            for i in (-1,1):
                ball(.159*i,-.425,.049,.044,black)
                ball(.246*i,-.369,-.044,.066,'f8907c',.035,.045)
            tube(0,-.526,-.019,.077,.288,'ff6916',.012,rot=(pi/2,0,0))
            with group(.041,0,.443,roll=.18):
                tube(0,0,.089,.249,.292,metal)
                tube(0,0,.02,.262,.102,red)
                tube(0,0,-.052,.364,.073,metal)
                ball(0,0,.24,.255,snow,.232,.063)


def fence(x,y,az,n):
    with group(x,y,az=az):
        for j in range(n):
            box(j*.389,0,.431,.237,.191,.822,wood)
            ball(j*.389,0,.846,.159,snow,.15,.072)
        for z in [.278,.64]: box((n-1)*.194,.033,z,n*.389,.145,.128,oak)
        box((n-1)*.194,.017,.718,n*.389,.175,.062,snow)
def bush(x,y,k):
    with group(x,y,k=k):
        for u,v,z in [(-.39,0,.31),(.34,0,.42),(0,-.16,.325)]:
            ball(u,v,z,.461,fir,.534,.477)
            ball(u,v,z+.245,.472,snow,.539,.338)
            for i in range(3): ball(u+i*.067,v-.481,z+.039+i%2*.079,.078,red)
def ground():
    box(0,0,-.28,40,38,.55,snow)
    for i in range(165):
        x,y=rand(-12,12),rand(-9,11)
        if abs(x)<4.1 and -4.48<y<4.52: continue
        r=rand(.155,.788)
        ball(x,y,-.029,r,snow,r*.78,r*.27)
    for j in range(-14,10):
        y=.432*j
        for i in range(-17,18):
            x=.625*(i+.5*(j%2))
            d=min(abs(x-.32*sin(y*.938))-.98,abs(y-1.42-.31*cos(x))-.96,hypot(x*.83,y*.83)-2.428,hypot((x-3.18),y-2.87)-1.155)
            if d>rand(-.52,.31): continue
            shade=pick(['bf9784','c39c87','ddb69c','d3af9e','dab49c'])
            rock=box(x,y,rand(-.118,-.095),.646,.45,.298,shade,.143,(0,0,rand(-.063,.063)))
            rock.scale.x*=rand(.936,1.012)
    for i in range(103):
        x,y=rand(-8,8),rand(-6,3.7)
        if hypot(x,y)<2.73: continue
        ball(x,y,.003,rand(.035,.106),snow,rand(.05,.117),.051)
    for i in range(10):
        ball(-3.1-.155*i+.111*(-1)**i,-.116-i*.332,.002,.081,'a6b3d4',.114,.017,(0,0,-.411))
def edging():
    for x,y,k in [(-7.85,-3.9,1.21),(-6.74,-6.09,1.14),(7.88,-4.49,1.47),(6.61,-6.82,1.16),(-10,-3.7,1.66),(10.2,-3,1.414)]:
        pine(x,y,k)
    fence(-7,-5.49,.203,10)
    fence(3.75,-4.74,-.201,11)
    for i in (-1,1):
        for j in range(4): bush(i*(3.58+j),-6.06-j*.309,rand(1.01,1.28))
        lamp(i*5.491,-4.99,1.086)
    candy(-3.28,-5.374,1.14,.135)
    candy(3.751,-5.256,1.229,2.85)
    present(-4.571,-4.12,0,.752,red,gold,.4)
    present(-3.826,-4.33,0,.56,green,cream,-.21)
def candy(x,y,k,az):
    with group(x,y,az=az,k=k):
        coords=[(0,0,.081*i) for i in range(15)]
        coords.extend((.216-.216*cos(a*pi/9),0,1.134+.216*sin(a*pi/9)) for a in range(1,10))
        line(coords,.067,white)
        for i in range(0,len(coords)-1,3): line(coords[i:i+2],.069,red)
        ball(*coords[-1],.068,red)
        bow(0,-.078,.814,.685)
def village():
    ground()
    for i in range(18):
        pine(-13+i*1.6,rand(10,12),rand(.95,2.1))
    for x,y,k in [(-9.12,4.9,1.73),(-4.53,7.04,1.42),(.55,8.77,1.65),(7.39,5.2,1.64),(8.96,2.91,1.42),(-8.62,1.58,1.43),(11.48,5.65,1.5)]:
        pine(x,y,k)
    cabin(-6.96,10.7,.35,.856)
    cabin(4.044,6.451,-.29)
    market()
    pine(-1.522,4.985,1,True)
    lamp(-3.82,2.971)
    lamp(5.606,2.838)
    fence(4.442,2.634,-.078,13)
    fence(-9.07,2.593,.084,11)
    for x,y in [(-7.81,1.934),(-6.74,2.216),(-4.837,3.109),(6.355,2.09),(7.421,1.836),(5.04,2.063),(-8.29,-1.52),(8.722,-1.46)]:
        bush(x,y,1)
    candy(-2.974,3.12,1.178,.032)
    candy(3.75,1.888,1.132,2.821)
    candy(6.085,1.421,1.05,.425)
    snowman(4.426,.613)
    present(5.149,.063,.014,.619,red,cream,.43)
    present(5.685,.31,.023,.47,green,gold,-.16)
    stringlights((-9.584,2.916,5.22),(-3.821,2.976,2.709),1.14,14)
    stringlights((5.607,2.84,2.721),(10.38,2.65,5.208),1.043,14)
    light(-.725,-4,6.32,253,'ffdcbc',5,'AREA',(.364,0,0))
    light(-4,0,8,1.12,'9cafff',.31,'SUN',(.284,-.642,0))

if part in ['world','all','props']:
    village()
    base=set(s.objects)
    postbox()
    post=set(s.objects)-base
    edging()
    front=set(s.objects)-base-post
    if part!='props':
        # The map needs the foreground. The walking layer must also exclude its
        # indirect shadows and the old mailbox footprint, even at ground level.
        for o in post: o.hide_render=True
        camera(0,2,24,12,48)
        save('map-square')
        for o in front: o.hide_render=True
        camera(0,2,24,12,66 if quality=='draft' else 150)
        save('square')
        for o in post|front: o.hide_render=False
    if part!='world':
        for o in base: o.visible_camera=False
        for o in post: o.visible_camera=True
        camera(1.324,1.32,2,2.8,100 if quality=='draft' else 200)
        save('mail')
        for o in post: o.visible_camera=False
        for o in front: o.visible_camera=o.type!='LIGHT'
        camera(0,0,24,10,66 if quality=='draft' else 132)
        save('near')


# Two winter outfits. Angles are relative to the square's camera.
def visitor(boy,step,pose,hug=0):
    skin='ffbd93'
    hair='482719'
    wool='ffe3b6'
    berry='a71319'
    bag='485422'
    boot='593223'
    # Soft blush on both cheeks
    face=mat('ffbc94')
    nodes=face.node_tree.nodes
    if not nodes.get('Texture Coordinate'):
        wire=face.node_tree.links.new
        uv=nodes.new('ShaderNodeTexCoord').outputs['Generated']
        col=rgb('ffbc94')+(1,)
        for i in [-1,1]:
            dist=nodes.new('ShaderNodeVectorMath')
            dist.operation='DISTANCE'
            wire(uv,dist.inputs[0])
            dist.inputs[1].default_value=(.5+.281*i,.068,.365)
            fade=nodes.new('ShaderNodeMapRange')
            wire(dist.outputs[1],fade.inputs[0])
            fade.inputs[2].default_value=.174
            mix=nodes.new('ShaderNodeMixRGB')
            wire(fade.outputs[0],mix.inputs[0])
            mix.inputs[1].default_value=rgb('ff794e')+(1,)
            if i==-1: mix.inputs[2].default_value=col
            else: wire(col,mix.inputs[2])
            col=mix.outputs[0]
        wire(col,nodes.get('Principled BSDF').inputs[0])
    for i in (-1,1):
        with group(.139*i,0,.483,tilt=i*step*.444):
            ball(0,0,-.16,.112,boot if boy else skin,.115,.218)
            tube(0,0,-.253,.121,.105,boot if boy else wool,bev=.024)
            tube(0,0,-.333,.122,.13,boot,bev=.032)
            ball(0,-.036,-.393,.136,wool if boy else boot,.179,.099)
            ball(0,-.033,-.446,.133,wool if boy else boot,.175,.051)
    if not boy:
        tube(0,0,.448,.375,.167,'8b2820',.318,bev=.027)
        tube(0,0,.416,.374,.015,oak,.368)
        for j in range(24):
            a=j*tau/24
            line([(.369*sin(a),.369*cos(a),.387),(.336*sin(a),.336*cos(a),.513)],.006,'60231b')
    tube(0,0,.739,.385,.511,wool,.265,bev=.067,n=64)
    tube(0,0,.526,.388,.092,wool,.388,bev=.043,n=64)
    line([(0,-.39,.5),(0,-.301,.914)],.005,'cb986b')
    for j in range(3):
        v=-.366+.027*j
        box(0,v,.609+j*.11,.128,.036,.029,wood,.013)
        for i in (-1,1): ball(i*.058,v,.609+j*.11,.021,boot)
    for i in (-1,1):
        if hug:
            # Reach towards the opposite shoulder, bending around the other coat.
            side=1 if boy else -1
            length=.37+.511*hug
            z=.838-(1-hug)*.312-(.113 if boy else 0)*hug
            reach=.315+.119*hug
            start=(.264*i,0,.854)
            elbow=(reach*i,-length*.58,(.854+z)*.5-.076)
            end=((reach-.125*hug)*i,-length,z)
            line([start,elbow,end],.11,wool)
            ball(*elbow,.113,wool)
            ball(*start,.117,wool)
            ball(*end,.112,wool)
            ball(end[0]-.052*i,end[1]-.095,end[2]+.019,.094,skin)
            continue
        with group(.276*i,0,.86,roll=(-2.26 if pose=='wave' and i==1 else -.397*i),tilt=-i*step*.73):
            ball(0,0,-.121,.108,wool,.119,.238)
            tube(0,0,-.261,.117,.103,wool,bev=.038)
            ball(0,0,-.334,.086,skin,.092,.098)
    for i in [-1,1]:
        line([(.21,.211*i,.951),(.038,.34*i,.758),(-.203,.322*i,.583),(-.363,.165*i,.626)],.032,bag)
    with group(-.251,-.305,.623,az=-.448):
        ball(0,0,0,.155,bag,.11,.151)
        ball(0,-.079,.052,.143,bag,.046,.083)
        ball(-.024,-.126,.023,.025,gold)
        line([(-.024,-.131,0),(-.041,-.15,-.076)],.007,oak)
        ball(-.041,-.141,-.112,.064,wool)
    for z in (.94,1.018): ball(0,0,z,.39,berry,.405,.103,(0,.055,0))
    with group(.208,-.317,.834,roll=-.273):
        box(0,0,0,.193,.117,.347,berry,.044)
        for j in range(5):
            ball((j-2)*.036,0,-.208,.017,berry,.028,.069)
            line([((j-2)*.032,-.058,-.142),((j-2)*.032,-.058,.142)],.005,'b41a19')
    side=1 if boy else -1
    with group(0,.275*hug,1.49-.035*hug,az=side*(.44+.571*hug) if hug else 0,tilt=-.237 if hug else (-.382 if pose[:4] not in ("side","back") else -.107),roll=-.022+side*.17*hug):
        ball(0,.061,.066,.617,hair,.53,.537)
        ball(0,-.057,0,.579,'ffbc94',.486,.495)
        for i in (-1,1):
            if not boy:
                ball(i*.517,.139,-.313,.231,hair,.253,.23)
            ball(.555*i,-.095,-.087,.108,skin,.082,.114)
            ball(.535*i,-.159,.089,.069,hair,.132,.23,(0,.14*i,0))
            if pose=='blink':
                line([(.052*i,-.544,-.075),(.083*i,-.544,-.088),(.115*i,-.544,-.075)],.008,hair)
            elif pose=='wave':
                line([(.051*i,-.544,-.08),(.066*i,-.544,-.061),(.093*i,-.544,-.056),(.114*i,-.544,-.08)],.009,hair)
            else: ball(.083*i,-.539,-.071,.021,black,.014,.035)
        ball(0,-.54,-.105,.027,'fa9870',.018,.018)
        line([(.061*sin(j*.193),-.524,-.168+.052*(1-cos(j*.193))) for j in range(-5,6)],.009,'a52919')
        for i in (-1,1):
            ball(.308*i,-.384,.164,.351,hair,.148,.15,(0,.581*i,.496*i))
            if boy: ball(.168*i,-.461,.167,.232,hair,.106,.123,(0,.755*i,.195*i))
        # Rib knit hat
        with group(0,.026,.17,roll=.032):
            def cap(bm):
                prev=None
                for j in range(23):
                    a=j*pi/44
                    row=[bm.verts.new((.685*cos(a)*sin(t*tau/96),.651*cos(a)*cos(t*tau/96),.066+.621*sin(a))) for t in range(96)]
                    if prev:
                        for t in range(96): bm.faces.new([prev[t-1],row[t-1],row[t],prev[t]])
                    prev=row
                bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
            shape("hat",cap,berry,(0,0,0),(0,0,0),(1,1,1))
            for j in range(78):
                a=j*tau/78
                line([(.679*sin(a)*cos(t*.086),.644*cos(a)*cos(t*.086),.065+.614*sin(t*.086)) for t in range(17)],.011,'b51c1a')
            def rib(bm):
                prev=None
                for j in range(33):
                    a=j*tau/32
                    z=.131+.131*sin(a)
                    radius=.652+.088*cos(a)-.022*sin(a)
                    row=[]
                    for t in range(384):
                        ang=t*tau/384
                        r=radius+.002*cos(96*ang)
                        row.append(bm.verts.new((r*sin(ang),r*cos(ang),z)))
                    if prev:
                        for t in range(384): bm.faces.new([prev[t-1],row[t-1],row[t],prev[t]])
                    prev=row
                bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
            shape('rib',rib,wool,(0,0,0),(0,0,0),(1,1,1))
            ball(0,0,.716,.185,wool)
            with group(.342,-.561,.242,az=.496):
                for i in [-1,1]:
                    ball(.091*i,0,.055,.124,bag,.033,.066,(0,-.512*i,0))
                for u,v in [(-.052,-.026),(.045,-.052),(.028,.033)]: ball(u,-.036,v,.052,red)
if part=='people':
    light(-3,-4,6,670,'ffe1bc',5,'AREA',(.65,-.36,0))
    light(1,2,3.5,480,'ffcb85',2)
    light(3,-2,2,162,'ffdab3',2)
    light(0,-3,1.48,48,'ffe3cd',2)
    camera(0,1.225,2.4,2.95,140 if quality=='draft' else 200)
    base=set(s.objects)
    for boy in [False,True]:
        name='jun' if boy else 'sol'
        poses=[('front',0,0),('blink',0,0),('wave',0,0)]
        poses += [(f'{face}{n}',az,n-1) for face,az in [('side',1.245),('back',2.96),('walk',.31)] for n in [0,1,2]]
        for pose,az,step in poses:
            with group(az=az):
                visitor(boy,step,pose)
            save(name+'-'+pose)
            for o in set(s.objects)-base: b.data.objects.remove(o,do_unlink=True)
            if quality=='draft' and pose=='front': break

# The station is shot from a lower camera. Each sliding leaf has its own transparent layer.
def station_sun():
    bg.inputs[0].default_value=(.17,.22,.57,1)
    light(-3,0,8,1.48,'9ab6ff',.3,'SUN',(.66,-.54,0))
    light(0,-6,6,714,'ffe2b4',8,'AREA',(.62,0,0))

def tracks():
    station_sun()
    box(0,8,-.316,36,17,.62,snow)
    for j in range(22):
        pine(j*1.32-14,rand(11,15),rand(1.41,2.35))
    for j in range(12):
        pine(j*2.36-13,rand(7.41,9.69),rand(1.14,1.59))
    for x in (-9.38,-4.3,2.79,8.316):
        cabin(x,7.15,rand(-.24,.24),.895)
    for x in (-11.72,-7.25,-1.512,5.917,11.074): pine(x,4.735,1.47)
    pine(.384,4.41,.783,True)
    fence(-13.5,2.36,0,70)
    for x in range(-12,13,4):
        lamp(x+1.46,2.286)
        bush(x+.294,2.223,.895)
    box(0,0,-.9,34,4.1,.26,metal)
    for y in [-.77,.77]:
        box(0,y,-.658,34,.139,.197,dark)
        box(0,y,-.541,34,.175,.066,'9b8590')
    for j in range(58): box(j*.49-14,0,-.717,.16,2.42,.133,wood)
    box(0,-9,-.391,35,15,.742,wood)
    for j in range(28):
        box(0,-1.837-j*.525,-.054,31,.515,.111,pick(['9d5942','af6d52','cc8657','ad6046']),.019)
    box(0,-1.689,.028,31,.125,.032,'fdb658')
    for j in range(51):
        x=(j-25)*.56
        box(x,-2.131,.03,.425,.17,.055,'ffcc5f')
    for j in range(88):
        x,y=rand(-14,14),rand(-13.44,-2.16)
        if abs(x)<4.1 and y>-8.34: continue
        ball(x,y,.006,rand(.261,1.067),snow,rand(.288,1.1),.078)
    scenery=set(s.objects)
    for i in [-1,1]:
        lamp(i*6.438,-5.69,1.44)
        for j in range(5): bush((6.97+j)*i,-6.2,1.11)
        for j in range(2):
            present(i*(5.93-j*.738),-6.336,.034,.722-j*.219,green if j==0 else red,cream,j*.15)
        pine(i*8.143,-6.215,1.78)
        box(8.684*i,-2.927,2.871,.401,.441,5.89,fir)
        box(8.684*i,-2.927,.506,.581,.58,1.08,green)
        for z in [.21,1,4.69,5.539]: box(8.684*i,-2.927,z,.651,.611,.111,gold)
    for j in range(4):
        x=j*5.68-11.36
        stringlights((x,-2.92,7.752),(x+5.68,-2.92,7.752),.88,14)
    for i in [-1,1]:
        light(i*4.22,-5.69,3.146,255,'ffb04a',1.75)
    light(0,-4.756,4.251,341,'ffcb8a',2.63)
    if part=='station-edge':
        for o in scenery: o.visible_camera=False

railred='b41724'
railgreen='124f4a'
def wheel(x,r):
    for j,radius,h in [(0,r,metal),(.07,r*.826,wine),(.118,r*.616,railred),(.177,.159,gold)]:
        tube(x,-.97-j,r-.527,radius,.127,h,rot=(pi/2,0,0),n=48)
    for j in range(8):
        a=tau*j/8
        line([(x,-1.169,r-.527),(x+r*.731*sin(a),-1.169,r-.527+r*.731*cos(a))],.038,wood)
def coach():
    # Central vestibule with a clear sight line for boarding.
    for i in [-1,1]:
        for j in range(3): wheel(i*(3.273+j*.96),.482)
    box(0,0,.204,11.982,2.351,.378,metal,.109)
    box(0,0,.411,12.096,2.538,.121,gold)
    box(0,.982,1.922,11.993,.418,3.034,oak)
    box(0,.657,1.9,2.59,.236,2.622,'ffaf54:1.4')
    for j in range(6):
        box(0,-.982+j*.32,.489,2.28,.309,.043,oak)
    for i in (-1,1):
        box(i*3.547,0,1.933,4.878,2.46,3.007,railred,.076)
        box(i*3.547,-1.239,2.171,4.856,.055,1.592,cream)
        for z in [.582,1.337,3.102]:
            box(i*3.547,-1.27,z,4.87,.108,.07,gold)
        for j in range(3):
            x=i*(1.987+j*1.534)
            box(x,-1.282,2.175,1.226,.133,1.31,railgreen,.135)
            box(x,-1.357,2.175,1.063,.075,1.115,'ffb757:3',.104)
            box(x,-1.418,2.428,1.118,.045,.064,oak)
            for sign in (-1,1):
                box(x+sign*.471,-1.423,2.204,.176,.071,1.114,red,.047,(0,.116*sign,0))
            light(x,-1.693,2.167,22)
            star(x,-1.276,.977,.216,gold)
        box(i*1.112,-1.248,1.906,.113,.222,3.018,gold)
        box(i*5.884,-1.277,1.896,.073,.109,3.058,gold)
        stringlights((i*1.167,-1.455,3.451),(i*5.931,-1.455,3.45),.286,15)
    box(0,0,3.389,12.331,2.981,.356,railgreen,.133)
    box(0,0,3.641,12.341,2.927,.251,snow,.103)
    for j in range(37):
        ball(j*.33-5.941,-1.384,3.583,.224,snow,.14,rand(.118,.22))
    box(0,-1.502,3.292,2.21,.156,.554,railgreen,.071)
    for i in (-1,1): star(i*.878,-1.616,3.273,.12,gold)
    light(0,.259,2.54,121,'ffac4e')
    box(0,-1.382,.312,2.341,.441,.151,metal)
    box(0,-1.601,.356,2.289,.061,.081,gold)
def raildoor():
    box(.531,-1.533,1.875,1.06,.113,2.976,railred,.039)
    box(.531,-1.608,2.147,.843,.071,1.328,gold,.07)
    box(.531,-1.656,2.148,.738,.089,1.204,'ffac55:2.8',.063)
    for x in (.04,1.032): box(x,-1.617,1.872,.054,.061,2.94,gold)
    for z in (.569,1.335,2.971): box(.532,-1.611,z,1.067,.042,.055,gold)
    wreath(.532,-1.768,2.112,.733)
    star(.537,-1.655,.959,.202,gold)
    box(.139,-1.671,1.305,.045,.057,.397,cream)
def engine():
    box(0,0,.364,6.232,2.322,.36,railred,.101)
    for x in [-2.68,-1.642]: wheel(x,.499)
    for x in [-.34,1.128,2.588]: wheel(x,.726)
    box(.411,-1.241,.149,4.55,.142,.109,gold)
    tube(-.817,0,1.583,.947,3.917,railgreen,rot=(0,pi/2,0),bev=.076,n=64)
    for x in [-2.8,-2.441,-1.135,.662]:
        tube(x,0,1.583,.976,.12,gold,rot=(0,pi/2,0),n=64)
    tube(-2.957,0,1.583,.872,.253,metal,rot=(0,pi/2,0))
    tube(-3.159,0,1.673,.376,.332,bulb,rot=(0,pi/2,0))
    light(-3.413,-.25,1.66,289)
    tube(-2.18,0,2.783,.299,1.285,metal,.427)
    tube(-2.18,0,3.367,.512,.183,railred)
    tube(-2.18,0,3.452,.532,.067,gold)
    tube(-.45,0,2.54,.374,.533,gold,bev=.129)
    box(1.993,0,1.99,2.116,2.383,2.918,railred,.14)
    box(1.973,-1.234,2.363,1.559,.146,1.361,gold,.13)
    box(1.973,-1.326,2.363,1.373,.101,1.197,glow,.114)
    box(1.973,-1.398,2.363,.096,.068,1.217,wood)
    box(1.981,0,3.426,2.628,2.869,.248,railgreen)
    box(1.981,0,3.588,2.682,2.932,.193,snow,.09)
    wreath(-.167,-1.021,1.606,1.57)
    star(1.999,-1.288,1.175,.374,gold)
    stringlights((.847,-1.411,3.433),(3.1,-1.411,3.433),.178,9)
    light(1.775,-1.839,2.514,63)
def entrance():
    # One oak station door, mirrored by the compositor.
    box(2.65,0,3.66,5.3,.256,7.32,wood)
    for j in range(10):
        box(.264+j*.53,-.132,3.61,.51,.094,7.213,pick(['753721','843f2a','72331f']))
    for x in (.202,4.87):
        box(x,-.256,3.68,.325,.173,7.32,oak)
        box(x,-.352,3.68,.061,.054,7.32,gold)
    for z in [1.922,5.83]:
        box(2.414,-.254,z,4.66,.192,.294,oak)
        box(2.414,-.361,z,4.66,.082,.052,gold)
    box(2.243,-.277,4,2.938,.184,2.898,railgreen,.082)
    box(2.243,-.39,4,2.696,.116,2.692,glow)
    box(2.243,-.472,4,2.8,.1,.12,oak)
    box(2.243,-.472,4,.12,.1,2.78,oak)
    wreath(2.243,-.622,3.988,2.34)
    for x in [.34,.85,1.36,1.87,2.38,2.89,3.4,3.91]:
        ball(x,-.339,5.896,.387,fir,.245,.352)
        ball(x,-.439,6.081,.369,snow,.251,.231)
        ball(x,-.633,5.87,.071,bulb)
    bow(.732,-.58,5.733,1.646)
    for z in [2.12,2.961]:
        tube(.525,-.433,z,.142,.388,gold,rot=(pi/2,0,0))
    tube(.525,-.602,2.536,.066,.93,gold)
    light(1,-1.241,3.395,123)
    light(2.261,-2.206,5.633,122)
def railway():
    base=set(s.objects)
    for name,model,cx,cv,w,h,angle,ppu in [
        ('express',coach,0,1.75,13,6,17,148),
        ('engine',engine,0,1.75,7,6,17,135),
        ('leaf',raildoor,.525,1.33,1.26,3.28,17,228),
        ('oak',entrance,2.65,3.66,5.3,7.32,0,172),
        ('platform',tracks,0,1.4,26,12,17,125),
        ('station-edge',tracks,0,1.4,26,12,17,105)]:
        if part!='rail' and part!=name: continue
        if name not in ['platform','station-edge']: station_sun()
        if name=='oak': light(0,-4,4,465,'ffcd96',5,'AREA',(pi/2,0,0))
        model()
        camera(cx,cv,w,h,ppu if quality!='draft' else 70,angle)
        save(name)
        s.camera=None
        for o in set(s.objects)-base: b.data.objects.remove(o,do_unlink=True)
if part in ['rail','platform','station-edge','oak','leaf','express','engine']: railway()

if part=='embrace':
    light(-3,-4,6,655,'ffe1bc',5,'AREA',(.65,-.36,0))
    light(1,2,3.5,480,'ffcb85',2)
    light(3,-2,2,162,'ffdab3',2)
    light(0,-3,1.48,48,'ffe3cd',2)
    camera(0,1.234,4,3,120 if quality=='draft' else 190,17)
    base=set(s.objects)
    for j in ([0,6,12] if quality=='draft' else range(13)):
        t=j/12
        amount=.001+.999*t*t*(3-2*t)
        for side in [-1,1]:
            with group(side*(.915-.582*amount),-side*.039*amount,az=-side*(1.239+.239*amount)):
                visitor(side==1,0,'blink' if j>=7 else 'smile',amount)
        save('hug'+str(j))
        for o in set(s.objects)-base: b.data.objects.remove(o,do_unlink=True)

def campfire(visitors=True):
    bg.inputs[0].default_value=(.086,.144,.514,1)
    light(-4,2,8,.96,'849fff',.36,'SUN',(-.35,-.62,0))
    box(0,0,-.32,44,42,.632,snow)
    for j in range(25):
        pine(-16+j*1.336,rand(10,16),rand(1.47,2.52))
    for i in (-1,1):
        cabin(5.26*i,8.62,-.323*i,.94)
        for x,y,k in [(8.7,5,1.53),(3.34,9.74,1.96),(7.65,1.76,1.4),(10.3,1.4,1.77),(11.51,-3.13,2.1),(7.87,-6.73,1.51),(6.45,-8.46,1.41),(4.89,-10.25,1.42),(2.17,-11.1,1.18)]:
            pine(i*x,y,k)
        fence(i*5.12-2.28,4.9,0,13)
        for j in range(4): bush(i*(3.44+j),4.6,rand(.76,1.12))
        lamp(4.377*i,2.29,1.16)
        lamp(i*5.22,-5.676,1.12)
        for j in range(3): bush(i*(4.7+j),-5.741,1.22)
        candy(i*4.081,-5.722,1.24,.19 if i<0 else 2.73)
        x=i*4.49
        tube(x,3.55,2.863,.086,5.763,wood)
        ball(x,3.55,5.73,.165,gold)
        stringlights((x,3.55,5.63),(10.2*i,1.62,4.451),1.18,17)
        for a,y,k in [(3.726,-4.17,.67),(4.413,-4.16,.541),(4.1,-4.71,.433)]:
            present(i*a,y,.01,k,pick([green,red,wine]),gold,rand(-.39,.39))
    stringlights((-4.49,3.55,5.615),(4.49,3.55,5.615),1.481,28)
    pine(0,6.74,1.061,True)
    for j in range(254):
        x,y=rand(-13,13),rand(-14,9)
        if hypot(x,y)<3.87: continue
        ball(x,y,-.02,rand(.15,.511),snow,rand(.216,.616),rand(.046,.171))
    for i in (-1,1):
        if visitors:
            with group(i*2.162,.266,az=-i*.702,k=1.149):
                visitor(i==1,0,'smile')
            line([(i*1.783,-.171,.623),(i*.721,-.252,1.333)],.025,wood)
            tube(i*.805,-.23,1.282,.139,.282,cream,rot=(0,-i*.973,0),bev=.048)
        with group(i*3.436,2.786,az=-i*.41,k=.923):
            villager(i<0,wave=True)
        for n in range(11):
            ball(i*(1.52+.081*n+(-1)**n*.127),-1.034-.408*n,.001,.089,'a0accb',.149,.013,(0,0,i*.188))
        with group(i*3.692,-1.415,az=-i*.573):
            tube(0,0,.334,.537,.683,wood,.478,bev=.053)
            tube(0,0,.664,.448,.069,oak)
            tube(0,0,.869,.172,.348,red if i==-1 else green,.197)
            ball(0,0,1.057,.182,white,.182,.072)
            star(0,-.182,.879,.096,gold)
            for a in range(3): ball(.284,-.063+a*.073,.736+a*.039,.103,'dc9045',.146,.037)
    snowman(-5.561,1.71)
    for i in range(3):
        with group(5.58,1.682,i*.367,az=-.616,k=.912):
            for j in range(3-i):
                x=(j-1+i*.5)*.433
                tube(x,0,.229,.213,1.41,wood,rot=(pi/2,0,0))
                tube(x,-.711,.229,.17,.063,oak,rot=(pi/2,0,0))
    tube(0,0,.029,1.41,.06,'492736')
    for j in range(17):
        a=tau*j/17
        ball(sin(a)*1.272,cos(a)*1.272,.118,rand(.24,.314),pick(['625472','997875','786579']),.223,rand(.168,.27),(0,0,-a))
    for j in range(36):
        a=tau*j/36
        ball(sin(a)*rand(.47,.991),cos(a)*rand(.47,.991),.134,.118,pick(['e22407:2','ff5809:5',wood]))
    for j in range(8):
        with group(az=j*tau/8):
            tube(0,-.541,.549,.163,1.268,'603021',rot=(-.861,0,0))
            tube(0,-1.031,.132,.133,.039,'ed8551',rot=(-.861,0,0))
    light(0,-.21,1.251,579,'ff8322',.63)
    light(0,-1.64,2.216,179,'ffb761',1.05)
    light(0,1.56,1.854,141,'ff8c39',.757)
    light(0,-6,5,201,'ffcf94',5,'AREA',(.698,0,0))
if part in ("camp","camp-empty"):
    if quality!="draft": s.cycles.samples=17
    campfire(visitors=part=="camp")
    camera(0,2,24,16,54 if quality=='draft' else 119)
    save(part)
