"""Blender 5.2: render six snow-globe miniatures and three interactive village props."""
import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector

out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.mkdir(exist_ok=True, parents=True)
b = bpy.ops
s = bpy.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = 18
s.cycles.use_denoising = True
s.cycles.max_bounces = 5
s.render.film_transparent = True
s.render.resolution_x, s.render.resolution_y = 600, 530
s.render.resolution_percentage = 100
s.view_settings.view_transform = 'AgX'
s.view_settings.look = 'AgX - Medium High Contrast'
s.world.use_nodes = True
s.world.node_tree.nodes['Background'].inputs[0].default_value = (.36,.43,.75,1)
s.world.node_tree.nodes['Background'].inputs[1].default_value = .72
colors = dict(ice='74c8ef',snow='f3faff',pine='066669',leaf='118177',red='d72736',berry='881f39',coal='192540',wood='8b4237',oak='da8345',gold='ffb332',glow='ffca61',fire='ff4c0c',pink='ff6285',mint='35bfbb',violet='7950af',cream='ffe4ab')
mats={}
for k,h in colors.items():
    mat=bpy.data.materials.new(k)
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    rgb=[(int(h[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    shader.inputs['Base Color'].default_value=rgb
    shader.inputs['Roughness'].default_value=.38
    if k in ('glow','fire','pink'):
        shader.inputs['Emission Color'].default_value=rgb
        shader.inputs['Emission Strength'].default_value=3 if k!='pink' else 1
    mats[k]=mat

def shape(k,pos,scale,kind='ball',r=0,rot=(0,0,0)):
    if kind=='ball': b.mesh.primitive_uv_sphere_add(segments=24,ring_count=14)
    elif kind=='box': b.mesh.primitive_cube_add()
    else: b.mesh.primitive_cone_add(vertices=40,radius1=1,radius2=1 if kind=='cyl' else .08,depth=2)
    o=bpy.context.object
    o.location=pos
    o.scale=scale
    o.data.materials.append(mats[k])
    if r:
        b.object.transform_apply(location=False,rotation=False,scale=True)
        mod=o.modifiers.new('Rounded edges','BEVEL')
        mod.width=r
        mod.segments=4
    if kind=='ball': b.object.shade_smooth()
    o.rotation_euler=rot
    return o

def dot(k,x,y,z,r): shape(k,(x,y,z),(r,r,r))
def box(k,x,y,z,w,d,h,a=0,r=.045): shape(k,(x,y,z),(w,d,h),'box',r,(0,a,0))
def disc(k,x,y,z,w,h): shape(k,(x,y,z),(w,w,h),'cyl',min(.075,h*.65))
def front(k,x,y,z,w,h): shape(k,(x,y,z),(w,w,h),'cyl',.022,(math.pi/2,0,0))
def pine(x,y,f):
    disc('wood',x,y,.21*f,.105*f,.21*f)
    for i in range(3):
        for dz,c in [(0,'pine'),(.13,'snow')]:
            w=(.58-.11*i-dz*.65)*f
            shape(c,(x,y,(.66+.4*i+dz)*f),(w,w,.52*f),'cone',.055*f)
def lamp(x,y,z=0):
    disc('coal',x,y,.46+z,.055,.46)
    disc('gold',x,y,z+.92,.17,.055)
    box('glow',x,y,z+1.12,.14,.14,.19)
    shape('red',(x,y,z+1.36),(.25,.25,.14),'cone',.03)
    dot('gold',x,y,z+1.53,.062)
def light(kind,p,power,color,size):
    b.object.light_add(type=kind, location=p)
    l=bpy.context.object
    l.data.energy=power
    l.data.color=color
    if kind=='AREA':
        l.rotation_euler=(-Vector(p)).to_track_quat('-Z','Y').to_euler()
        l.data.shape='DISK'
        l.data.size=size
    else: l.data.shadow_soft_size=size
def studio():
    b.object.select_all(action='SELECT')
    b.object.delete(use_global=False)
    b.object.camera_add(location=(3,-15,8.7))
    cam=bpy.context.object
    cam.rotation_euler=(Vector((0,0,1.31))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO'
    cam.data.ortho_scale=6.45
    s.camera=cam
    light('AREA',(-4,-6,9),1050,(1,.82,.66),5)
    light('AREA',(1,4,6),1250,(.52,.76,1),4)

def base():
    studio()
    disc('pine',0,0,-.28,2.38,.13)
    disc('ice',0,0,-.16,2.46,.14)
    disc('snow',0,0,-.05,2.51,.11)
    for i in range(19):
        a=i*2*math.pi/19
        shape('snow',(2.27*math.cos(a),2.27*math.sin(a),.035),(.29,.27,.115+.03*(i%3)))
    for i in range(9):
        a=i*.36+.15
        dot('glow',2.435*math.cos(a),-2.435*math.sin(a),-.18,.047)
    pine(-1.78,.54,1.08)
    pine(1.68,1,.87)
    pine(1.99,.34,.57)
    pine(-1.95,-.47,.52)
    for x,y in [(-1.52,-1.35),(1.72,-.99),(.99,-1.79)]:
        for j in range(3):dot('snow',x+.17*j,y,.13,.14+.05*(j%2))

def build(place):
    base()
    landmark(place)
    s.render.filepath=str(out/('atlas-'+place+'.png'))
    b.render.render(write_still=True)

def landmark(place):
    if place=='common':
        disc('ice',0,0,.2,1.33,.17)
        disc('cream',0,0,.39,1.14,.09)
        box('berry',0,.18,1.46,.68,.58,1.09)
        for x in [-.57,.57]: box('gold',x,-.42,1.29,.055,.055,.85)
        for z in [.54,1.43,2.45]: box('cream',0,.18,z,.77,.68,.065)
        box('glow',0,-.43,.97,.24,.08,.36)
        front('gold',0,-.51,1.97,.49,.09)
        front('snow',0,-.62,1.97,.408,.03)
        box('coal',-.09,-.67,2.065,.035,.03,.175,-.8)
        box('coal',.11,-.67,2.02,.035,.03,.15,1.18)
        dot('red',0,-.72,1.97,.065)
        for z,k in [(2.93,'pine'),(3.08,'snow')]:
            shape(k,(0,.18,z),(.99,.99,.59),'cone',.045)
        dot('gold',0,.18,3.7,.14)
        lamp(-1.29,-.67);lamp(1.4,-.55)
    if place=='post':
        for y in [-.84,.14]:box('wood',0,y,.12,1.99,.066,.055)
        for i in range(-5,6):box('oak',i*.36,-.32,.096,.083,.71,.05)
        box('berry',0,-.32,.64,1.42,.59,.15)
        for x in [-1,-.34,.38,1.04]:
            front('coal',x,-.94,.51,.34,.09);front('gold',x,-1.05,.51,.19,.04)
        box('red',-.69,-.3,1.33,.61,.58,.68)
        for x in [-.95,-.43]:box('glow',x,-.91,1.56,.19,.04,.27)
        box('pine',-.68,-.3,2.05,.82,.79,.12)
        box('snow',-.68,-.3,2.18,.79,.76,.085)
        shape('leaf',(.62,-.3,1.13),(.51,.51,.8),'cyl',.06,(0,math.pi/2,0))
        for x in [.02,1.34]:box('gold',x,-.32,1.16,.069,.56,.46)
        disc('coal',.98,-.3,1.79,.2,.31);disc('red',.98,-.3,2.1,.31,.11)
        for i in range(3):dot('snow',.98-.19*i,-.3,2.46+.29*i,.14+i*.05)
        dot('glow',1.5,-.33,1.15,.19)
    if place=='xpost':
        box('red',0,0,1.05,1.12,.68,.95,r=.23)
        shape('red',(0,0,1.9),(1.12,1.12,.68),'cyl',.08,(math.pi/2,0,0))
        shape('snow',(-.13,.03,2.86),(1.05,.82,.26))
        box('coal',0,-.72,2.12,.73,.055,.12)
        box('gold',0,-.78,2.28,.79,.09,.045)
        box('cream',0,-.76,1.16,.77,.07,.48)
        for i in [-1,1]:box('oak',i*.35,-.84,1.36,.43,.02,.026,-i*.59)
        dot('red',0,-.88,1.18,.135)
        lamp(-1.54,-.8);lamp(1.45,-.6)
    if place=='garden':
        disc('mint',0,-.12,.09,1.52,.04)
        for i in [-1,1]:
            disc('berry',i*.99,.46,1.04,.12,1.02)
            for j in range(3):
                x=i*(.5+j*.43)
                box('glow',x,.35,1.8-.09*j,.13,.12,.2)
        for z,k in [(2.15,'red'),(2.36,'berry'),(2.48,'snow')]:
            box(k,0,.46,z,1.54,.24,.08)
        for x,y,z in [(-1.25,-1,.48),(.94,-1.13,.52),(-.23,.06,2.99),(.53,.31,3.36),(.06,-.76,1.13)]:
            box('pink',x,y,z,.215,.2,.29,r=.12)
            disc('gold',x,y,z-.28,.19,.039)
            dot('glow',x,y-.19,z,.11)
            light('POINT',(x,y-.25,z),12,(1,.075,.1),.35)
    if place=='camp':
        for i in range(12):
            a=i*math.pi/6
            shape('wood' if i%2 else 'oak',(1.1*math.cos(a),1.1*math.sin(a),.21),(.29,.29,.21))
        for i in range(7):
            a=i*math.pi/3.5
            shape('oak',(.69*math.cos(a),.69*math.sin(a),.39),(.16,.16,.6),'cyl',.05,(0,.86,a))
            shape('fire',(.41*math.cos(a),.41*math.sin(a),.91),(.35,.32,.81+i%3*.12),'cone',.14,(0,.23,a))
        shape('glow',(0,-.22,1.15),(.55,.55,1.13),'cone',.18,(0,.13,0))
        light('POINT',(0,-.7,1.46),105,(1,.22,.04),.62)
        for i in [-1,1]:
            box('wood',i*1.18,-.95,1.15,.038,.035,1.13,-i*.6)
            box('cream',i*.58,-.95,2.05,.23,.22,.26,-i*.6,r=.115)
        for i in range(7):dot('glow',math.sin(i*4)*.65,.13,2+i*.16,.044+i%2*.033)
    if place=='snow':
        dot('snow',0,0,1,.99);dot('snow',0,0,2.27,.78)
        disc('red',0,0,1.75,.82,.14);box('red',.36,-.86,1.54,.145,.08,.4,-.3)
        for z in [.83,1.24]:dot('coal',0,-.964,z,.086)
        for i in [-1,1]:
            dot('coal',.3*i,-.71,2.39,.09)
            box('wood',1.09*i,0,1.42,.056,.056,.59,.89*i)
            dot('red',1.51*i,0,1.76,.205)
        shape('oak',(0,-.97,2.23),(.14,.14,.34),'cone',.02,(math.pi/2,0,0))
        dot('pine',0,.04,2.83,.63);disc('mint',0,0,2.82,.78,.129);dot('snow',0,.04,3.49,.19)

def heart(x,y,z,k):
    for side in [-1,1]:
        shape(k,(x+side*.15,y,z),(.215,.105,.37),rot=(0,side*.67,0))

def hoop(k, pos, size, tube, vertical=False):
    b.mesh.primitive_torus_add(major_radius=size, minor_radius=tube,
        location=pos, rotation=(math.pi/2 if vertical else 0,0,0))
    bpy.context.object.data.materials.append(mats[k])
    b.object.shade_smooth()

def lantern():
    hoop('gold',(0,0,2.73),.34,.07,True)
    disc('berry',0,0,.17,.89,.15)
    disc('gold',0,0,.36,.79,.07)
    box('glow',0,0,1.15,.54,.54,.73,r=.14)
    for x in [-.55,.55]:
        for y in [-.55,.55]:
            disc('red',x,y,1.16,.069,.8)
    heart(0,-.6,1.21,'red')
    disc('gold',0,0,1.9,.91,.075)
    shape('berry',(0,0,2.22),(.98,.98,.3),'cone',.04)
    shape('snow',(-.07,.03,2.34),(.78,.78,.22))
    dot('gold',0,0,2.63,.17)
    for side in [-1,1]:
        shape('pine',(side*.49,-.62,2.11),(.33,.1,.135),rot=(0,-side*.37,0))
    for x,z in [(-.11,2.19),(.1,2.21),(0,2.04)]:
        dot('red',x,-.74,z,.136)

def cocoa():
    disc('oak',0,0,.12,1.43,.12)
    disc('cream',0,0,.26,1.34,.06)
    hoop('red',(.84,0,.92),.43,.125,True)
    disc('red',-.12,0,.92,.85,.6)
    hoop('cream',(-.12,0,1.51),.8,.073)
    disc('wood',-.12,0,1.49,.75,.035)
    heart(-.12,-.85,.98,'cream')
    for i,(x,y) in enumerate([(-.52,0),(.05,-.33),(.26,.17)]):
        box('snow',x,y,1.68,.21,.22,.2,.2-i*.22,r=.096)
        for j in [-1,1]:
            dot('coal',x+j*.083,y-.207,1.7,.029)
    for i in range(8):
        disc('cream' if i%2 else 'red',-.18,.47,1.54+.132*i,.095,.067)
    for x in [-.14,.12]:
        shape('oak',(x,0,.37),(.34,.37,.058)).location.y=-1.04
    for x in [-.31,.08,.31]:
        dot('wood',x,-1.08,.415,.058)

def sled():
    for y in [-.48,.48]:
        box('red',0,y,.17,1.54,.078,.1)
        box('red',1.55,y,.34,.27,.078,.1,-.84)
        for x in [-.95,.95]:
            box('gold',x,y,.39,.096,.078,.24)
    for i in range(5):
        box('oak',0,(i-2)*.295,.65,1.4,.132,.077)
    for x,y,z,w,k,ribbon in [(-.63,.04,1.3,.55,'leaf','gold'),(.45,-.08,1.18,.45,'red','cream')]:
        box(k,x,y,z,w,w,w,r=.08)
        box(k,x,y,z+w*.78,w+.044,w+.044,.14)
        box(ribbon,x,y,z,.092,w+.052,w+.018)
        box(ribbon,x,y,z,w+.055,.088,w+.024)
        for side in [-1,1]:
            hoop(ribbon,(x+.15*side,y,z+w+.14),.14,.053,True)
    for i in range(3):
        dot('snow',1.11,.26-i*.28,.925,.205)
    dot('snow',1.09,-.03,1.22,.22)

def render_prop(name,model,width,center):
    studio()
    cam=s.camera
    cam.data.ortho_scale=width
    cam.location=(4,-13,6.4)
    cam.rotation_euler=(Vector((0,0,center))-cam.location).to_track_quat('-Z','Y').to_euler()
    s.render.resolution_x=s.render.resolution_y=480
    model()
    s.render.filepath=str(out/('prop-'+name+'.png'))
    b.render.render(write_still=True)

def cabin():
    box('red',0,0,.97,1.3,.94,.95,r=.1)
    for side in (-1,1):
        x=side*.8
        for z in (.33,1.7):
            box('cream',x,-.966,z,.5,.065,.06)
        box('wood',x,-.99,1,.36,.075,.47)
        box('glow',x,-1.05,1,.3,.06,.4)
        for w,h in [(.32,.035),(.035,.43)]:
            box('oak',x,-1.13,1,w,.03,h)
        box('wood',side*.73,0,2.19,.91,1.21,.12,side*.48)
        box('snow',side*.73,0,2.34,.93,1.23,.15,side*.48,r=.12)
    box('red',0,0,2,.68,.94,.52)
    box('wood',.93,.36,2.65,.21,.24,.61)
    box('snow',.93,.36,3.23,.27,.29,.093)
    box('pine',0,-1,.75,.37,.12,.76)
    dot('gold',.21,-1.14,.74,.064)
    hoop('leaf',(0,-1.16,1.24),.19,.062,True)
    heart(0,-1.18,1.87,'gold')
    for i in range(3):
        box('oak',0,-1.17-i*.17,.25-i*.08,.54,.14,.06)

def bench():
    for x in [-1,1]:
        for y in [-.3,.3]:
            box('pine',x,y,.31,.09,.09,.31)
        box('pine',x,.32,.95,.08,.08,.58)
    for i in range(3):
        box('oak',0,i*.29-.29,.6,1.36,.13,.082)
        box('oak',0,.29,.86+i*.28,1.36,.086,.125)
    box('snow',0,.29,1.58,1.42,.135,.081,r=.078)
    for x in [-1,1]:
        dot('gold',x,.18,1.41,.053)

def fence():
    for x in [-1.22,0,1.22]:
        box('wood',x,0,.61,.145,.155,.61)
        box('snow',x,0,1.26,.19,.19,.1,r=.09)
    for z in [.36,.86]:
        box('oak',0,0,z,1.36,.093,.106)
    for i in range(9):
        dot(['gold','red','glow'][i%3],i*.28-1.12,-.16,.85+.16*math.cos(i*math.pi/2),.092)

def spruce():
    pine(0,0,1.5)
    for i in range(13):
        a=i*2.4
        radius=.84-.036*i
        dot('red' if i%2 else 'gold',radius*math.cos(a),radius*math.sin(a),.48+i*.15,.102)
    dot('glow',0,0,3.14,.143)

def rink():
    disc('snow',0,0,.11,1.85,.1)
    disc('ice',0,0,.22,1.68,.034)
    for i in range(14):
        a=math.pi*i/13
        shape('snow',(1.68*math.cos(a),1.68*math.sin(a),.26),(.32,.29,.16))
    for x,y in [(-.8,.2),(.55,-.37),(.98,.1)]:
        for a in [-.78,.78]:
            box('snow',x,y,.27,.016,.02,.16,a)

def render_piece(name,model,resolution=480):
    studio()
    model()
    bpy.context.view_layer.update()
    cam=s.camera
    # Fit each standalone piece to its projected bounds, including the roof and snow.
    axes=cam.rotation_euler.to_matrix()
    points=[axes.transposed() @ (o.matrix_world @ Vector(v))
            for o in s.objects if o.type=='MESH' for v in o.bound_box]
    xs,ys=[p.x for p in points],[p.y for p in points]
    w=max(xs)-min(xs)
    h=max(ys)-min(ys)
    cam.data.ortho_scale=max(w,h)*1.045
    cam.location=axes @ Vector(((min(xs)+max(xs))/2,min(ys)+cam.data.ortho_scale*.47,18))
    s.render.resolution_x=s.render.resolution_y=resolution
    s.render.filepath=str(out/('piece-'+name+'.png'))
    b.render.render(write_still=True)

if '--themes' in sys.argv:
    themes = Path(__file__).with_name('themes.py')
    exec(compile(themes.read_text(), str(themes), 'exec'))
elif '--pieces' in sys.argv:
    for name,model in [('cabin',cabin),('bench',bench),('fence',fence),('spruce',spruce),
                       ('lamp',lambda:lamp(0,0)),('rink',rink),('pine',lambda:pine(0,0,1))]:
        render_piece(name,model)
    for name in ('post','common','xpost','garden','camp','snow'):
        render_piece(name,lambda:landmark(name))
elif '--props' in sys.argv:
    render_prop('lantern',lantern,3.5,1.44)
    render_prop('cocoa',cocoa,3.28,1.02)
    render_prop('sled',sled,3.95,1.06)
else:
    for name in ('post','common','xpost','garden','camp','snow'):
        build(name)
