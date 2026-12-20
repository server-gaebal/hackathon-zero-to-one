"""Fine modelling pass for themes.py. Coordinates are local to each prop."""
from mathutils import Euler
import random
import bmesh

# Combine small, repeated details by material, keeping the large parts editable.
class Trim:
    def __init__(self):
        self.groups={}

    def bead(self,k,p,r,rot=(0,0,0)):
        if isinstance(r,(int,float)):r=(r,r,r)
        mesh=self.groups.setdefault(k,None)
        if mesh is None:
            mesh=self.groups[k]=bmesh.new()
        mat=Euler(rot).to_matrix()
        # Cache the sphere template, then append transformed vertices in one pass.
        verts=[mesh.verts.new(mat @ Vector((x*r[0],y*r[1],z*r[2]))+Vector(p)) for x,y,z in unit_vertices]
        for face in unit_faces:
            mesh.faces.new([verts[v] for v in face]).smooth=True

    def finish(self):
        for k,mesh in self.groups.items():
            data=bpy.data.meshes.new('Detail · '+k)
            mesh.to_mesh(data)
            mesh.free()
            data.materials.append(mats[k])
            obj=bpy.data.objects.new(data.name,data)
            s.collection.objects.link(obj)

unit=bmesh.new()
bmesh.ops.create_uvsphere(unit,u_segments=10,v_segments=7,radius=1)
unit.verts.index_update()
unit_vertices=[tuple(v.co) for v in unit.verts]
unit_faces=[[v.index for v in f.verts] for f in unit.faces]
unit.free()

def bloom(t,p,r,k='petal',tilt=.5):
    origin=Vector(p)
    axis=Euler((-tilt,0,0)).to_matrix()
    for j in range(5):
        a=tau*j/5
        d=axis @ Vector((cos(a)*r,0,sin(a)*r))
        t.bead(k,origin+d,(.88*r,.48*r,.83*r),(-tilt,.2,a))
    t.bead('gold',origin+axis @ Vector((0,-.52*r,0)),r*.64)

def grove(t,big):
    rng=random.Random(172 if big else 71)
    if season=='winter':
        # Curved bough tips, snow shelves and glints between the branches.
        for layer in range(3):
            radius=.82-.163*layer
            n=16-layer*3
            for j in range(n):
                a=tau*(j+.27*layer)/n
                z=.43+layer*.6+.057*sin(3*a)
                for i,(k,dr,dz) in enumerate([('pine',0,0),('leaf',-.035,.072),('snow',-.07,.15)]):
                    t.bead(k,((radius+dr)*cos(a),(radius+dr)*sin(a),z+dz),(.255,.175,.108),(.03,.42,a))
                if j%2==0:
                    t.bead('glow' if big else 'gold',((radius+.099)*cos(a),(radius+.099)*sin(a),z-.052),.048)
        return
    # Small leaf sprays follow the exposed surface of each crown, not the trunk.
    clusters=[]
    for j in range(7):
        a=tau*j/7
        clusters.extend([(.61*cos(a),.61*sin(a),1.74+.16*sin(4*a),.61),
                         (.41*cos(a+.38),.41*sin(a+.38),2.25,.65)])
    clusters.append((0,0,2.65,.58))
    shades={'spring':['petal','canopy','petal','shade'],'summer':['canopy','lime','canopy','shade'],
            'autumn':['petal','canopy','lime','accent']}[season]
    for j,(x,y,z,r) in enumerate(clusters):
        for m in range(33):
            h=1-(m+.5)*2/33
            a=m*2.39996+j*.61
            d=math.sqrt(1-h*h)
            v=Vector((cos(a)*d,sin(a)*d,h))
            p=Vector((x,y,z))+v*(r*.938)
            if any((p-Vector((cx,cy,cz))).length<cr*.92 for cx,cy,cz,cr in clusters):continue
            k=rng.choice(shades)
            size=rng.uniform(.11,.209)
            t.bead(k,p,(size,size*.86,size*.78),(.3,a,h))
            for side in [-1,1]:
                tip=p+v*size*.69+Vector((-.057*side*sin(a),.057*side*cos(a),.02))
                t.bead(rng.choice(shades),tip,(size*.84,size*.39,.054),(.19,-.55,a+side*.7))
            if (m+j)%4==0 and v.y<.25:
                if season=='spring':bloom(t,p+v*size,.059,'snow' if m%3 else 'petal')
                else:t.bead('accent' if season=='summer' else 'gold',p+v*size,.078)
    for i in range(11):
        a=tau*i/11
        t.bead('roof',(.29*cos(a),.29*sin(a),.167),(.25,.051,.073),(.12,.5,a))
        if i%2:bloom(t,(.51*cos(a),.51*sin(a),.26),.066)
    for i in range(7):
        a=i*tau/7
        cord([(.184*cos(a+.21*j),.184*sin(a+.21*j),.19+.18*j) for j in range(6)],'oak',.014)

def chalet(t):
    # Staggered shingle courses, ridge caps and a carved front verge.
    for sign in [-1,1]:
        for i in range(6):
            x=.135+i*.265
            z=2.92-.52*x
            for j in range(8):
                y=-1.071+j*.309+(.032 if i%2 else -.032)
                k='snow' if season=='winter' else ('pine' if (i+j)%4==0 else 'roof')
                box(k,sign*x,y,z,.166,.149,.05,sign*.48,.026)
            t.bead('gold',(sign*x,-1.263,z-.11),.042)
            t.bead('cream',(sign*x,-1.263,z-.215),(.155,.055,.098),(0,sign*.48,0))
        for j in range(5):
            box('wood',sign*.837,-.957,.194+j*.304,.43,.022,.017,r=.01)
        # Raised shutters, window leadwork and corner quoins.
        for edge in [-1,1]:
            x=sign*.8+edge*.333
            box('cream',x,-1.118,1.121,.031,.046,.384,r=.014)
            for z in [.987,1.35]:t.bead('gold',(x,-1.172,z),.027)
        for j in range(5):
            box('cream',sign*1.242,-.959,.244+j*.337,.09,.088,.043,r=.016)
        for j in [-1,1]:
            box('oak',sign*.8+j*.137,-1.12,1.083,.012,.018,.34,r=.007)
        for j in range(6):
            t.bead('leaf',(sign*.8+(j-2.5)*.139,-1.239,.581),(.056,.072,.126),(0,.64*sin(j),0))
        box('gold',sign*.396,-1.149,.918,.033,.044,.699)
    for j in range(10):
        t.bead('snow' if season=='winter' else 'roof',(0,-1.154+.254*j,2.96),(.152,.17,.095))
    for j in range(6):
        box('wood',.931,.36,2.603+j*.099,.218,.245,.012,r=.01)
    for x in [-.27,-.135,0,.135,.27]:
        box('pine',x,-1.134,.616,.062,.018,.297,r=.014)
    for z in [.398,.86]:
        box('oak',0,-1.163,z,.32,.017,.035,r=.014)
        for x in [-.27,.27]:t.bead('gold',(x,-1.19,z),.022)
    for i in range(16):
        a=tau*i/16
        t.bead('lime',(.189*cos(a),-1.21,1.24+.189*sin(a)),(.068,.046,.041),(0,-a+.67,0))
        if not i%3:t.bead('red',(.197*cos(a),-1.25,1.24+.197*sin(a)),.035)

def furnishings(t,name):
    if name=='common':
        for j in range(24):
            a=tau*j/24
            t.bead('gold',(.449*cos(a),-.623,1.97+.449*sin(a)),.026)
            t.bead('cream',(1.204*cos(a),1.204*sin(a),.365),(.128,.061,.038),(0,0,a+1.571))
        for j in range(16):
            a=tau*j/16
            t.bead('roof',(.87*cos(a),.18+.87*sin(a),2.558),(.205,.185,.1),(0,-.42,a))
            if j%2==0:
                cord([(.966*cos(a),.18+.966*sin(a),2.534),(.097*cos(a),.18+.097*sin(a),3.66)],'gold',.019)
        for i in range(3):
            z=2.72+.231*i
            r=.995-(z-2.49)*.77
            hoop('gold' if i==2 else 'roof',(0,.18,z),r,.032)
            for j in range(16):
                a=tau*(j+.5)/16
                t.bead('roof' if season!='winter' else 'snow',(r*cos(a),.18+r*sin(a),z+.037),(.073,.13-.023*i,.057),(0,.73,a))
        disc('gold',0,.18,3.86,.026,.216)
        box('accent',.192,.18,3.968,.184,.036,.098)
        t.bead('gold',(0,.18,4.104),.046)
        for x in [-.41,.41]:
            box('oak',x,-.451,.928,.049,.041,.407)
        for z in [.689,1.149]:box('gold',0,-.531,z,.208,.035,.023)
        box('wood',0,-.536,.926,.026,.025,.314)
    elif name=='post':
        for x in [-1,-.34,.38,1.04]:
            for j in range(10):
                a=tau*j/10
                t.bead('cream',(x+.243*cos(a),-1.054,.51+.243*sin(a)),(.061,.026,.021),(0,-a,0))
        box('gold',.02,-1.137,.48,1.039,.024,.035)
        for x in [-1.02,1.04]:t.bead('red',(x,-1.157,.477),.067)
        for i in range(6):
            t.bead('gold',(.163+i*.186,-.812,1.048),.035)
        for x in [-.95,-.43]:
            box('oak',x,-.978,1.56,.024,.032,.261)
            box('oak',x,-.978,1.56,.184,.032,.022)
    elif name=='xpost':
        for obj in s.objects:
            if obj.type=='MESH' and obj.location.z>2.85 and obj.scale.x>1:
                obj.location.x=0
                obj.scale=(1.12,.85,.243)
                obj.location.z=2.96
        for j in range(11):
            x=(j-5)*.176
            t.bead('snow' if season=='winter' else 'petal',(x,-.634,2.968-.16*x*x),(.137,.133,.105))
        for j in range(7):
            t.bead('gold',(-.63+.21*j,-.91,2.611),.03)
        for k in range(23):
            t.bead('gold',(-.99+.09*k,-.7,.45),.033)
        for side in [-1,1]:
            box('cream',side*.967,-.699,1.36,.034,.041,.888)
            for i in range(7):
                t.bead('oak',(side*.712,-.843,.855+.099*i),(.012,.016,.029))
        front('berry',0,-.852,1.147,.169,.037)
        heart(0,-.972,1.166,'gold')
    elif name=='garden':
        for side in [-1,1]:
            cord([(side*(1+.17*cos(i*.33)),.46+.176*sin(i*.33),.182+i*.042) for i in range(46)],'leaf',.023)
            for i in range(12):
                t.bead('lime',(side*(1.07+.163*cos(i)),.21,.218+.144*i),(.127,.061,.044),(0,side*.56,i*.5))
            for j in range(5):bloom(t,(side*(.52+j*.209),.151,2.427),.075)
        for j in range(12):
            t.bead('gold',(-1.35+.245*j,.176,2.129),.04)
    elif name=='lamp':
        for j in range(10):
            a=tau*j/10
            t.bead('gold',(.213*cos(a),.213*sin(a),1.248),(.052,.055,.031))
        for side in [-1,1]:
            cord([(side*(.044+.126*sin(i*.16)),0,.711+.015*i) for i in range(20)],'coal',.021)
            t.bead('gold',(side*.158,-.022,.837),.031)
        for a in [-.543,.543]:box('oak',0,-.151,1.117,.009,.01,.173,a,.005)
    elif name=='bench':
        for side in [-1,1]:
            for z in [.86,1.14,1.42]:t.bead('gold',(side,.191,z),.044)
            x=side*1.19
            cord([(x,-.31,.615),(x,-.31,.88),(x,-.215,1.016),(x,.278,1.016)],'roof',.056)
            t.bead('gold',(x,-.31,.875),.066)
            for i in range(8):
                t.bead('cream',(.431+i*.073,-.126,1.21-.014*i),.014)
        for i in range(4):
            cord([(-1.25+.1*j,.201,.788+.263*i+.013*sin(j*.8+i)) for j in range(26)],'wood',.008)
    elif name=='fence':
        for x in [-1.22,0,1.22]:
            for z in [.36,.86]:t.bead('gold',(x,-.173,z),.057)
            for i in range(8):
                t.bead('leaf',(x+.119*cos(i*.785),-.194,.61+.11*sin(i*.785)),(.074,.054,.038),(0,-i*.785,0))
        for sign in [-1,1]:
            box('oak',sign*.613,.024,.615,.054,.046,.479,sign*1.049)
    elif name=='rink':
        for j in range(36):
            a=tau*j/36
            if season=='winter':
                t.bead('ice',(1.69*cos(a),1.69*sin(a),.266),(.106,.09,.072))
            elif j%6<3:
                t.bead('leaf',(1.548*cos(a),1.548*sin(a),.275),(.207,.098,.067),(0,.124,a+.332))
                if j%6==0:bloom(t,(1.594*cos(a),1.594*sin(a),.376),.092)
        if season!='winter':
            for i in range(2):
                x=.31+i*.279
                y=-.478+.224*i
                t.bead('accent',(x,y,.258),(.181,.072,.037),(0,0,.341))
                for a in [-.514,.514]: t.bead('gold',(x-.156,y-.054,.259),(.107,.042,.021),(0,0,a))
                t.bead('coal',(x+.105,y+.029,.29),.018)
        for j in range(8):
            t.bead('snow',(-1.25+.105*j,.762+.035*sin(1.4*j),.257),(.046,.014,.009))
    elif name=='snow':
        winter=season=='winter'
        for i in range(38):
            a=i*tau/38
            r=.814 if winter else .583
            t.bead('cream' if i%3==0 else 'trim',(r*cos(a),r*sin(a),1.75 if winter else 1.139),(.058,.052,.122),(0,0,a))
        if winter:
            for j in range(18):
                a=tau*j/18
                t.bead('snow',(.775*cos(a),.775*sin(a),2.822),.059)
            bloom(t,(-.35,-.718,2.915),.113)
        else:
            for j in range(7):
                t.bead('roof',(.271+.021*j,-.493,1.113-.06*j),(.114,.087,.049))
            for side in [-1,1]:
                for j in [-1,0,1]:
                    t.bead('petal',(.297*side+j*.094,-.558,.167),(.038,.03,.053))
                for j in range(3):
                    t.bead('wood',(side*(.161+.055*j),-.68,1.889+.019*sin(j)),.024)
            t.bead('gold',(-.023,-.622,1.082),.084)
    elif name=='camp':
        for j in range(22):
            a=tau*j/22
            t.bead('glow' if j%3 else 'fire',(.786*cos(a),.786*sin(a),.408),(.119,.088,.063))
            t.bead('wood',(1.239*cos(a),1.239*sin(a),.182),(.123,.11,.11))
        for x in [-.58,.58]:
            for side in [-1,1]:t.bead('coal',(x+side*.089,-1.178,2.087),.028)
            t.bead('pink',(x,-1.183,1.985),(.047,.027,.028))
    elif name=='lantern':
        for j in range(24):
            a=tau*j/24
            for z in [.218,1.964]:
                t.bead('gold',(.878*cos(a),.878*sin(a),z),.046)
        for x in [-.528,.528]:
            for z in [.565,1.68]:disc('gold',x,-.551,z,.112,.05)
        for j in range(6):
            t.bead('gold',(-.399+.158*j,-.576,.63),.042)
    elif name=='cocoa':
        for j in range(26):
            a=tau*j/26
            t.bead('cream',(-.12+.85*cos(a),.85*sin(a),.522),.045)
            t.bead('cream',(-.12+.673*cos(a),.673*sin(a),1.526),.033+.017*cos(j))
        for i in range(11):
            t.bead('wood',(.24*sin(2.41*i),-1.045+.226*cos(2.41*i),.427),.035)
        for side in [-1,1]:
            for j in range(5):
                t.bead('gold',(-.12+side*(.413+.044*j),-.747+.03*j,.784+.117*j),.027)
    elif name=='sled':
        for i in range(25):
            t.bead('gold',(-1.29+.109*i,-.731,.661),.037)
        for x,y,z,w in [(-.63,.04,1.3,.55),(.45,-.08,1.18,.45)]:
            for j in [-1,1]:
                for i in range(4):
                    t.bead('cream',(x+j*w*.621,y-w-.01,z-.172+i*.089),.028)
            cord([(x,y-w-.05,z+w),(x-.198,y-w-.06,z+.118)],'gold',.014)
            box('cream',x-.212,y-w-.062,z+.058,.089,.024,.107,.332)
            t.bead('red',(x-.217,y-w-.09,z+.077),.04)

def add_details(name):
    t=Trim()
    if name in ('pine','spruce'):grove(t,name=='spruce')
    elif name=='cabin':chalet(t)
    elif name in ('arch','festival'):occasion(t,name)
    else:furnishings(t,name)
    t.finish()

def occasion(t,name):
    if name=='arch':
        for sign in [-1,1]:
            x=1.41*sign
            cord([(x+.131*cos(.23*i),.132*sin(.23*i),.31+i*.026) for i in range(86)],'gold',.022)
            for i in range(14):
                a=i*2.09
                t.bead('leaf',(x+.152*cos(a),.167*sin(a),.412+i*.139),(.115,.055,.052),(0,.514,a))
            for i in range(3):
                bloom(t,(x+sign*.073*sin(4*i),-.142,.734+i*.623),.083,'petal')
            for j in range(9):
                a=tau*j/9
                t.bead('gold',(x+.292*cos(a),.292*sin(a),.183),.037)
            disc('gold',x,0,2.525,.168,.044)
            disc('roof',x,0,2.778,.124,.044)
            dot('gold',x,0,2.888,.063)
        for i in range(31):
            a=math.pi*i/30
            t.bead('leaf' if i%3 else 'trim',(1.41*cos(a),-.072,2.51+.45*sin(a)),(.123,.068,.059),(0,.434*cos(3*a),0))
            if i%4==1:bloom(t,(1.41*cos(a),-.135,2.584+.45*sin(a)),.084)
        for i in range(11):
            x=(i-5)*.231
            z=2.485-.22*cos(x*1.11)
            cord([(x,-.042,z),(x,-.042,z-.183)],'gold',.008)
            t.bead('glow',(x,-.042,z-.213),(.04,.04,.072))
        return

    # Guilloche edge, tiny inset cabochons and floral borders on the plinth.
    for j in range(48):
        a=tau*j/48
        t.bead('petal' if j%2 else 'trim',(1.281*cos(a),1.281*sin(a),.155),(.08,.044,.057),(0,0,a+1.571))
    for z in [.049,.248]:
        hoop('gold',(0,0,z),1.288,.019)
    for j in range(8):
        a=tau*j/8
        x,y=.996*cos(a),.996*sin(a)
        for side in [-1,1]:
            t.bead('leaf',(x+.15*side*sin(a),y-.15*side*cos(a),.435),(.128,.065,.045),(0,.3,a+side*.98))
        bloom(t,(x,y,.501),.088,'petal' if j%2 else 'trim',1.05)
    if event=='valentine':
        for x in [-.54,0,.54]:
            for y in [-.3,.3]:
                for i in range(14):
                    a=tau*i/14
                    t.bead('cream',(x+.166*cos(a),y+.166*sin(a),1.124),.02)
        for i in range(38):
            a=tau*i/38
            x=.049*16*sin(a)**3
            z=2.018+.046*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))
            t.bead('gold',(x,.274,z),.034)
        for side in [-1,1]:
            hoop('gold',(side*.179,-.742,.748),.15,.034,True)
            box('gold',side*.113,-.759,.598,.046,.019,.122,-side*.51)
    elif event=='white':
        for j in range(21):
            a=tau*j/21
            t.bead('petal',(.781*cos(a),.781*sin(a),1.136),.075)
        for x,y,z in [(-.62,.06,1.86),(.05,.27,2.38),(.58,-.14,1.76),(-.21,-.342,1.52)]:
            for side in [-1,1]:
                t.bead('trim',(x+.11*side,y-.09,z-.344),(.132,.05,.07),(0,-side*.38,0))
            t.bead('gold',(x,y-.133,z-.354),.054)
    elif event=='harvest':
        for j in range(11):
            a=tau*j/11
            t.bead('cream',(.873*cos(a),.312,1.66+.879*sin(a)),.047)
        for side in [-1,1]:
            for q in [-1,1]:
                t.bead('pink',(.35*side+.126*q,-.289,1.64),(.048,.031,.196),(0,q*.16,0))
            t.bead('pink',(.35*side,-.5,1.166),.043)
            bloom(t,(side*.369,-.576,.702),.091)
    elif event=='halloween':
        for j in range(22):
            a=tau*j/22
            t.bead('trim',(.911*cos(a),.911*sin(a),1.745),.043)
        for j in range(7):
            a=j*2.4
            t.bead('gold',((.498-.056*j)*cos(a),(.498-.056*j)*sin(a),2.014+.105*j),.044)
        for side in [-1,1]:
            cord([(side*(.8+.421*sin(j*.21)),.21,.492+.049*j) for j in range(16)],'leaf',.026)
            t.bead('lime',(side*1.14,.21,.941),(.198,.061,.092),(0,.56*side,0))
    elif event=='birthday':
        for layer in range(2):
            for j in range(36):
                a=tau*j/36
                r=.932-layer*.284
                t.bead('snow',(r*cos(a),r*sin(a),.897+layer*.54),(.077,.066,.09+.067*cos(3*a)),(0,0,a))
                t.bead('gold',(r*cos(a),r*sin(a),.531+layer*.54),.036)
        for x in [-.32,0,.32]:
            cord([(x+.049*cos(.56*j),.049*sin(.56*j),1.58+.015*j) for j in range(33)],'petal',.012)
    elif event=='christmas':
        grove_snow(t)
    elif event=='newyear':
        for j in [-1,0,1]:
            x=.69*j
            z=1.83-.56*abs(j)
            for k in range(12):
                a=tau*k/12
                cord([(x+.378*cos(a)*sin(q*.229),.357*sin(a)*sin(q*.229),z+.56*cos(q*.229)) for q in range(2,13)],'gold',.011)
    elif event=='children':
        for i in range(7):
            a=i*2.39
            x=.71*cos(a); y=.54*sin(a); z=1.5+i*.181
            t.bead('gold',(x,y,z-.464),(.073,.07,.066))
            for j in range(5):
                t.bead('cream',(x+.096*cos(tau*j/5),y-.362,z+.107*sin(tau*j/5)),.039)
    elif event in ('summerfest','cherry'):
        for i in range(18):
            a=tau*i/18
            t.bead('leaf',(.746*cos(a),.746*sin(a),1.086+.083*sin(3*a)),(.339,.116,.073),(0,-.583,a))
            t.bead('gold',(.744*cos(a),.744*sin(a),.682),.07)
    else:
        for j in range(24):
            a=tau*j/24
            t.bead('snow',(.62*cos(a),.62*sin(a),1.291),.06)
            t.bead('snow',(.837*cos(a),.837*sin(a),.518),.041)

def grove_snow(t):
    for i in range(62):
        a=.31*i
        r=.886-.011*i
        t.bead('gold' if i%3 else 'glow',(r*cos(a),r*sin(a),.64+.035*i),.053)
    for k in range(3):
        for j in range(14):
            a=tau*j/14
            r=.728-.154*k
            t.bead('snow',(r*cos(a),r*sin(a),.596+.606*k),(.204,.156,.081),(0,.414,a))
