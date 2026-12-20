"""Seasonal set dressing. Run through atlas.py --themes to share the studio and geometry."""
from math import sin, cos, tau
import argparse

options = argparse.ArgumentParser()
options.add_argument('--themes',action='store_true')
options.add_argument('--originals',type=Path)
options.add_argument('--only',default='')
options.add_argument('--resolution',type=int,default=768)
args = options.parse_args(sys.argv[sys.argv.index('--')+2:])
if args.originals:
    args.originals.mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
s.cycles.samples=28
s.render.resolution_x=s.render.resolution_y=args.resolution

def recolor(name,h):
    node=mats[name].node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value=[(int(h[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]

for name in ['petal','trim','roof','accent','canopy','shade','lime']:
    mats[name]=mats['leaf'].copy()
for name,mat in mats.items():
    mat.name=name
    mat.use_fake_user=True
    nodes,links=mat.node_tree.nodes,mat.node_tree.links
    p=nodes.get('Principled BSDF')
    if name=='gold':
        p.inputs['Metallic'].default_value=.58
        p.inputs['Roughness'].default_value=.26
    if name in ['oak','wood','snow','roof','leaf','trim','canopy','petal','pine']:
        coord=nodes.new('ShaderNodeTexCoord')
        noise=nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value=22 if name in ['wood','oak'] else 65
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.23
        bump.inputs['Distance'].default_value=.018
        links.new(coord.outputs['Generated'],noise.inputs['Vector'])
        links.new(noise.outputs['Fac'],bump.inputs['Height'])
        links.new(bump.outputs['Normal'],p.inputs['Normal'])
        coord.location=(-990,0);noise.location=(-730,0);bump.location=(-420,0)

seasons={
 'spring':('ffc5d5','ff829f','547f72','d65477','f492ae','e16e92','91bc57'),
 'summer':('fff6ab','32c3c2','216f89','ea6138','59ac64','197754','b2d743'),
 'autumn':('ffc741','e98330','893829','d04022','da5126','ad321f','f69b1f'),
 'winter':('f8faff','d52f3a','22635f','c33141','0c6958','074641','5ba758'),
}
def palette(values):
    for key,h in zip(['petal','trim','roof','accent','canopy','shade','lime'],values):
        recolor(key,h)

def cord(points,k,r):
    curve=bpy.data.curves.new('Garland','CURVE')
    curve.dimensions='3D'
    curve.bevel_depth=r
    curve.bevel_resolution=3
    spline=curve.splines.new('POLY')
    spline.points.add(len(points)-1)
    for pt,p in zip(spline.points,points):pt.co=(*p,1)
    obj=bpy.data.objects.new('Garland',curve)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mats[k])

def flower(x,y,z,r,k='petal'):
    for j in range(5):
        a=tau*j/5
        shape(k,(x+r*cos(a),y,z+r*sin(a)),(r*.72,r*.45,r*.72))
    dot('gold',x,y-r*.36,z,r*.66)

def garland(x,y,z,w,n):
    def path(t):return (x+w*(2*t-1),y,z-.22*sin(t*math.pi))
    cord([path(i/24) for i in range(25)],'wood',.016)
    for i in range(1,n+1):
        a,b,c=path(i/(n+1))
        dot(['glow','trim','gold'][i%3],a,b,c-.046,.062)

cherry_script=Path(__file__).with_name('cherry.py')
exec(compile(cherry_script.read_text(),str(cherry_script),'exec'))

def season_tree(big):
    if season=='spring':
        return cherry(big)
    if season=='winter':
        if big: spruce()
        else: pine(0,0,1.5)
        for i in range(3):
            a=tau*i/3
            shape('snow',(.29*cos(a),.29*sin(a),.06),(.46,.39,.1))
        if big:
            cord([(.87*(1-.65*i/96)*cos(i*.21),.87*(1-.65*i/96)*sin(i*.21),.51+i*.023) for i in range(97)],'gold',.021)
            for j in range(5):
                a=tau*j/5
                shape('gold',(.13*sin(a),0,3.15+.13*cos(a)),(.083,.073,.2),rot=(0,a,0))
        return
    disc('wood',0,0,1,.19,1)
    for i in range(7):
        a=tau*i/7
        cord([(0,0,.62),(.36*cos(a),.36*sin(a),1.17),(.67*cos(a),.67*sin(a),1.58)],'wood',.083)
        k=['shade','canopy','canopy','lime'][i%4]
        dot(k,.61*cos(a),.61*sin(a),1.74+.16*sin(4*a),.61)
        dot('canopy',.41*cos(a+.38),.41*sin(a+.38),2.25,.65)
        shape('lime',(.32*cos(a),.32*sin(a),.12),(.3,.21,.16))
    dot('canopy',0,0,2.65,.58)
    for i in range(12):
        a=i*2.4
        r=1.17-i*.026
        if big:flower(r*cos(a),r*sin(a),1.58+.097*i,.112)
        else:dot('accent',r*cos(a),r*sin(a),1.68+.086*i,.094)
    if big:garland(0,-1.04,2.12,1.01,9)

def mascot():
    if season=='winter':
        landmark('snow')
        for x in [-.28,.28]:dot('snow',x-.027,-.802,2.43,.032)
        for j in range(5):dot('wood',(j-2)*.081,-.774,2.05+.016*(j-2)**2,.03)
        return
    bunny=season=='spring'
    fur={'spring':'snow','summer':'oak','autumn':'trim'}[season]
    for side in [-1,1]:
        for k,y,r in [(fur,.03,.252),('petal',-.128,.146)]:
            shape(k,(.52*side,y,2.16), (r,r*.65,r*(2.8 if bunny else 1.18)),rot=(0,side*.28,0))
        shape(fur,(.53*side,0,.76),(.213,.227,.39),rot=(0,-side*.6,0))
        shape(fur,(.3*side,-.24,.17),(.288,.365,.18))
    shape(fur,(0,0,.77),(.59,.52,.72))
    shape('cream',(0,-.38,.66),(.39,.184,.46))
    shape(fur,(0,0,1.64),(.83,.68,.72))
    disc('roof',0,0,1.13,.58,.112)
    for side in [-1,1]:
        dot('coal',.282*side,-.622,1.72,.084)
        dot('snow',.282*side-.02,-.70,1.75,.024)
        shape('pink',(.43*side,-.56,1.53),(.107,.029,.06))
        dot('cream',.107*side,-.636,1.48,.148)
    dot('wood',0,-.801,1.575,.074)
    flower(-.52,-.408,2.13,.135)

def pond():
    if season=='winter':
        rink()
        hoop('cream',(0,0,.244),1.51,.025)
        return
    disc('pine',0,0,.11,1.86,.098)
    disc('ice',0,0,.21,1.72,.039)
    for i in range(22):
        a=tau*i/22
        shape('oak' if i%3 else 'wood',(1.71*cos(a),1.71*sin(a),.236),(.27,.26,.142))
    for x,y in [(-.82,.34),(.93,-.32),(-.46,-.72)]:
        disc('leaf',x,y,.264,.29,.023)
        for i in range(6):
            a=tau*i/6
            dot('petal',x+.139*cos(a),y+.139*sin(a),.32,.109)
        dot('gold',x,y,.364,.086)
    for x in [-.37,.48]:
        hoop('snow',(x,.08,.253),.25,.012)

def decorate(name):
    if name in ['spruce','pine']:return season_tree(name=='spruce')
    if name=='snow':return mascot()
    if name=='rink':return pond()
    models={'cabin':cabin,'lamp':lambda:lamp(0,0),'bench':bench,'fence':fence,
            'sled':sled,'cocoa':cocoa,'lantern':lantern}
    if name in models:models[name]()
    else: landmark(name)
    for o in list(s.objects):
        if o.type!='MESH':continue
        color=o.active_material.name
        if color=='red':o.active_material=mats['accent']
        if color=='pine':o.active_material=mats['roof']
        if color=='snow' and season!='winter' and name in ['cabin','post','bench','common','fence','garden','xpost','lantern','sled']:
            if name=='common' and o.location.z<2.4:continue
            o.active_material=mats['roof' if name in ['cabin','common'] else 'petal']
    if name=='cabin':
        for side in [-1,1]:
            x=side*.8
            box('wood',x,-1.14,.57,.397,.14,.112)
            for j in [-1,0,1]:
                flower(x+j*.22,-1.24,.71,.075)
            for j in range(5):
                box('trim',side*1.314,-.71+j*.35,1,.023,.025,.87)
            for i in range(5):
                dot('glow',side*(.17+i*.29),-1.25,2.42-i*.15,.058)
            box('cream',side*1.24,-.96,1,.064,.061,.89)
        for i in range(3):dot('cream',.92+.132*i,.36,3.53+.25*i,.124+.032*i)
    elif name=='common':
        for i in range(12):
            a=i*tau/12
            dot('oak',.35*sin(a),-.66,1.97+.35*cos(a),.026)
        garland(0,-.61,1.46,.69,6)
        for j in [-1,1]:
            for z in [.73,1.12,1.78]:
                box('trim',j*.687,.04,z,.028,.39,.035)
    elif name=='bench':
        box('trim',.69,.01,1,.33,.126,.31,.2,.104)
        flower(.69,-.12,1,.115)
        for j in [-1,1]:
            box('gold',j,-.32,.15,.103,.106,.064)
    elif name=='lamp':
        for z in [.08,.192,.82]: disc('gold',0,0,z,.125 if z<.25 else .074,.047)
        for x in [-.134,.134]:
            for y in [-.134,.134]:disc('coal',x,y,1.12,.019,.205)
        flower(-.025,-.091,.76,.068)
    elif name=='fence':garland(0,-.198,1.19,1.18,8)
    elif name=='post':
        for x in [-1,-.34,.38,1.04]:
            front('wood',x,-1.106,.51,.084,.034)
        garland(0,-1.04,.98,1.29,9)
    elif name=='garden':
        garland(0,.096,2.18,1.48,10)
        for side in [-1,1]:
            for j in range(5):flower(side*(1.12+.096*sin(j)),.24,.44+.32*j,.096)
    elif name=='camp':
        for j in range(10):
            a=tau*j/10
            dot('shade',1.37*cos(a),1.37*sin(a),.11,.131)
        for i in [-1,1]:flower(i*1.24,-.74,.34,.127)
    elif name=='xpost':
        for i in [-1,1]:flower(i*.72,-.79,1.78,.128)
        garland(0,-.73,2.83,.88,6)
    elif name=='sled' and season!='winter':
        for x in [-.96,.96]:
            for y in [-.66,.66]:
                front('wood',x,y,.2,.37,.11)
                front('gold',x,y-.13,.2,.151,.036)
        for j in range(4):flower(1.17,-.48,.84+j*.2,.099)
    elif name=='lantern':flower(0,-.77,2.19,.148)
    elif name=='cocoa':flower(.85,-1.1,.42,.122)

details=Path(__file__).with_name('details.py')
exec(compile(details.read_text(),str(details),'exec'))

def output(name,model):
    if args.only and not any(part in name for part in args.only.split(',')):return
    # Keep the render setup and the editable mesh scene together.
    def detailed():
        model()
        if name in ('spring-pine','spring-spruce'):return
        add_details(name.split('-')[-1])
    render_piece(name,detailed,args.resolution)
    if args.originals:
        for o in s.objects:
            if o.type=='MESH':o.name=name+' · '+(o.data.name if len(o.data.materials)>1 else o.active_material.name)
        for m in mats.values():
            m.diffuse_color=m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value
        for area in bpy.context.screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.overlay.show_overlays=False
                area.spaces.active.shading.color_type='MATERIAL'
        bpy.data.orphans_purge(do_recursive=True)
        b.wm.save_as_mainfile(filepath=str((args.originals/(name+'.blend')).resolve()),compress=True,copy=True)

for season,values in seasons.items():
    palette(values)
    for name in ['cabin','spruce','pine','snow','rink','bench','lamp','fence','common','post','xpost','camp','garden','sled','cocoa','lantern']:
        output(season+'-'+name,lambda:decorate(name))

# Swappable holiday landmark and entrance arch. All packs share the same footprint.
events={
 'valentine':('ff91aa','ae214c','682733'),
 'white':('b9ecff','71b9dd','7479af'),
 'cherry':('ffe0ef','eb6993','81556a'),
 'children':('ffcd3e','e43b56','287fc1'),
 'summerfest':('ffd359','16a9c1','3655b1'),
 'harvest':('ffd261','cc6433','5a488d'),
 'halloween':('ff921f','8f4aed','292048'),
 'christmas':('fee6b4','bf1437','06604a'),
 'newyear':('ffdd77','c72d36','174585'),
 'birthday':('ffb1d1','895ac5','328e99'),
 'classic':('ffce7b','248781','20485e'),
}

def star(x,y,z,r,k):
    for j in range(5):
        a=tau*j/5
        shape(k,(x+r*.48*sin(a),y,z+r*.48*cos(a)),(.295*r,r*.28,r*.58),rot=(0,a,0))

def motif(x,y,z):
    if event=='valentine':
        heart(x,y,z,'trim')
        dot('pink',x-.19,y-.085,z+.13,.058)
    elif event=='white':
        front('snow',x,y,z,.31,.07)
        cord([(x+.009*j*cos(j*.46),y-.083,z+.009*j*sin(j*.46)) for j in range(32)],'trim',.031)
    elif event=='halloween':
        for j in range(7):
            dot('petal',x+.143*cos(j*tau/7),y+.081*sin(j*tau/7),z,.226)
        for side in [-1,1]:dot('coal',x+side*.13,y-.27,z+.036,.046)
        box('leaf',x,y,z+.24,.042,.042,.099,.3)
        cord([(x-.093+i*.031,y-.313,z-.06-.049*sin(i*math.pi/6)) for i in range(7)],'coal',.019)
    elif event in ('cherry','summerfest'):
        flower(x,y,z,.185)
    elif event=='harvest':
        front('glow',x,y,z,.31,.085)
        for j in range(3):dot('cream',x+.12*j,y-.111,z-.15,.096)
    elif event=='christmas':
        hoop('leaf',(x,y,z),.25,.091,True)
        for i in [-1,1]:dot('trim',x+i*.084,y-.107,z-.233,.086)
    elif event=='newyear':
        shape('trim',(x,y,z),(.254,.219,.33))
        for j in [-1,1]:disc('gold',x,y,z+j*.29,.144,.043)
        box('gold',x,y-.211,z,.074,.028,.102,.79)
    else:star(x,y,z,.32,'petal')

def arch():
    for side in [-1,1]:
        x=side*1.41
        disc('roof',x,0,1.24,.091,1.24)
        for j in range(7):
            disc('gold' if j%2 else 'trim',x,0,.34+j*.294,.11,.061)
        disc('roof',x,0,.136,.315,.136)
        disc('gold',x,0,.3,.241,.053)
        dot('glow',x,0,2.65,.16)
        for j in range(3):
            flower(x+side*(j-1)*.184,-.133,.47+.064*cos(j),.081)
    for k,h,r in [('roof',2.46,.104),('gold',2.59,.04)]:
        cord([(1.41*cos(i*math.pi/24),0,h+.45*sin(i*math.pi/24)) for i in range(25)],k,r)
    garland(0,-.05,2.49,1.4,11)
    for j in [-1,0,1]:
        top=2.92 if not j else 2.79
        box('gold',j*.88,-.16,top-.16,.018,.019,.17)
        motif(j*.88,-.21,top-.36)
    for x in [-1.21,-.44,.44,1.21]:
        dot('glow',x,0,2.06,.06)

def festival():
    disc('roof',0,0,.14,1.29,.14)
    disc('gold',0,0,.28,1.21,.044)
    disc('cream',0,0,.35,1.16,.055)
    if event=='valentine':
        box('trim',0,0,.665,.87,.658,.275,r=.11)
        for x in [-.54,0,.54]:
            for y in [-.3,.3]:
                box('wood',x,y,1,.224,.239,.114,r=.082)
                for j in [-1,0,1]:box('cream',x+j*.079,y,1.119,.017,.16,.014)
        for side in [-1,1]:
            shape('trim',(side*.335,.48,1.99),(.475,.221,.795),rot=(0,side*.69,0))
        heart(0,.207,2.05,'pink')
        garland(0,-.692,.911,.84,8)
    elif event=='white':
        disc('trim',0,0,.755,.764,.383)
        for i in range(12):
            a=i*tau/12
            disc('snow',.761*cos(a),.761*sin(a),.76,.066,.37)
        for x,y,z in [(-.62,.06,1.86),(.05,.27,2.38),(.58,-.14,1.76),(-.21,-.342,1.52)]:
            disc('cream',x,y,(z+1)/2,.043,(z-1)/2)
            motif(x,y,z)
        for side in [-1,1]:hoop('petal',(side*.182,-.816,.76),.156,.063,True)
    elif event in ('cherry','summerfest'):
        disc('roof',0,0,.68,.752,.29)
        for i in range(11):
            x=.81*cos(i*2.4);y=.62*sin(i*2.4);z=1.3+.094*i
            cord([(0,0,.789),(x,y,z)],'leaf',.038)
            flower(x,y,z,.215)
        if event=='summerfest':
            hoop('trim',(0,-.71,1),.44,.126,True)
            for x in [-.45,.45]:dot('snow',x,-.74,1,.123)
    elif event=='birthday':
        for i in range(2):
            r=.93-.284*i
            disc('trim',0,0,.68+i*.54,r,.28)
            disc('petal',0,0,.95+i*.54,r+.038,.07)
            for j in range(16):
                a=tau*j/16
                dot('snow',r*cos(a),r*sin(a),.98+i*.54,.104)
        for x in [-.32,0,.32]:
            disc('roof',x,0,1.817,.048,.274)
            shape('glow',(x,0,2.204),(.068,.068,.153))
    elif event=='halloween':
        for j in range(10):
            a=j*tau/10
            shape('petal',(.51*cos(a),.51*sin(a),1.073),(.476,.476,.71))
        for x in [-.37,.37]:
            shape('coal',(x,-.925,1.21),(.15,.06,.16),'cone')
        cord([(-.411+j*.104,-.933,.91-.153*sin(j*math.pi/8)) for j in range(9)],'coal',.054)
        disc('roof',0,0,1.72,.924,.071)
        shape('roof',(0,0,2.17),(.658,.658,.678),'cone',.056)
        disc('trim',0,0,1.91,.607,.086)
        star(0,-.607,1.91,.148,'gold')
    elif event=='harvest':
        front('glow',0,.46,1.66,1.04,.14)
        for x in [-.35,.35]:
            dot('snow',x,-.2,.78,.386)
            dot('snow',x,-.2,1.24,.298)
            for d in [-1,1]:
                shape('snow',(x+.126*d,-.2,1.64),(.098,.087,.26),rot=(0,d*.16,0))
                dot('coal',x+.115*d,-.478,1.235,.036)
    elif event=='christmas':
        spruce()
        star(0,0,3.26,.31,'gold')
        for j in [-1,0,1]:
            box('trim',j*.556,-.644,.624,.234,.235,.225)
            box('gold',j*.556,-.644,.624,.046,.242,.24)
    elif event=='newyear':
        for j in [-1,0,1]:
            x=j*.69;z=1.83-.56*abs(j)
            disc('roof',x,0,z/2,.064,z/2)
            shape('trim',(x,0,z),(.373,.35,.56))
            for side in [-1,1]:disc('gold',x,0,z+.462*side,.239,.077)
            for i in range(3):hoop('gold',(x,0,z+(i-1)*.145),.366,.018)
            star(x,-.365,z,.206,'petal')
    elif event=='children':
        for i in range(7):
            a=i*2.39
            x=.71*cos(a);y=.54*sin(a);z=1.5+i*.181
            cord([(0,0,.47),(x,y,z)],'wood',.016)
            shape(['trim','petal','roof','mint'][i%4],(x,y,z),(.374,.374,.473))
            dot('snow',x-.11,y-.316,z+.171,.063)
        box('roof',0,0,.68,.45,.426,.26)
        star(0,-.441,.68,.238,'gold')
    else:
        disc('ice',0,0,.44,1.015,.041)
        disc('cream',0,0,.85,.19,.411)
        disc('roof',0,0,1.24,.638,.109)
        star(0,0,1.734,.436,'gold')
        for j in range(9):
            a=tau*j/9
            cord([((.48+.36*t)*cos(a),(.48+.36*t)*sin(a),1.36+.58*t-1.44*t*t) for t in [i/12 for i in range(13)]],'ice',.038)
    for i in range(12):
        a=tau*i/12
        dot('gold',1.272*cos(a),1.272*sin(a),.15,.054)

for event,values in events.items():
    palette([*values,values[1],'0c6958','074641','5ba758'])
    output('event-'+event+'-festival',festival)
    output('event-'+event+'-arch',arch)
