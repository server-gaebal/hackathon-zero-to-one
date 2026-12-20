"""Open a maker JSON as a real 3D blockout, with grouped props, paths and the brief.
Blender -b --factory-startup -P scripts/village/assemble.py -- plan.json originals output.blend
"""
import json, math, sys
from pathlib import Path
import bpy
from mathutils import Vector

raw, originals, output = map(Path, sys.argv[sys.argv.index('--')+1:])
plan=json.loads(raw.read_text())
if plan['version']!=1 or output.suffix!='.blend' or output.exists():
    raise ValueError('Use a v1 plan and a new .blend destination')
season=plan.get('season','winter')
event=plan.get('event','classic')
if season not in ('spring','summer','autumn','winter') or not event.isascii() or not event.isalpha():
    raise ValueError('Unknown theme')
if len(plan['items'])>200 or len(plan['paths'])>100:
    raise ValueError('Plan too large')

b=bpy.ops
b.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name=plan['title'] or 'Village'
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.cycles.use_denoising=True
scene.render.resolution_x=1440
scene.render.resolution_y=960
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.world=bpy.data.worlds.new('Soft sky')
scene.world.color=(.57,.63,.87)
scene.view_settings.look='AgX - Medium High Contrast'
b.object.camera_add(location=(0,-28,18))
cam=bpy.context.object
cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=24
scene.camera=cam
depth=cam.location.z/cam.location.length
for pos,power,color in [((-8,-10,17),4300,(1,.84,.7)),((10,6,12),3200,(.77,.86,1))]:
    b.object.light_add(type='AREA',location=pos)
    light=bpy.context.object
    light.data.energy=power
    light.data.color=color
    light.data.size=10
    light.rotation_euler=(-light.location).to_track_quat('-Z','Y').to_euler()

def at(p,z=0):
    return ((p['x']-720)/60,(480-p['y'])/(60*depth),z)
def material(name,color):
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*color,1)
    m.use_nodes=True
    shader=m.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value=(*color,1)
    shader.inputs['Roughness'].default_value=.86
    return m
b.mesh.primitive_plane_add(size=48)
floor=bpy.context.object
floor.name='Ground · '+plan['ground']
floor.data.materials.append(material(season,{'winter':(.77,.89,1),'spring':(.34,.65,.22),'summer':(.18,.65,.24),'autumn':(.84,.47,.14)}[season]))
path_material=material('Footpath',(.86,.57,.26))
for idx,path in enumerate(plan['paths']):
    if not 2<=len(path)<=500:raise ValueError('Invalid path')
    data=bpy.data.curves.new('Route','CURVE')
    data.dimensions='3D'
    data.bevel_depth=.77
    data.bevel_resolution=4
    line=data.splines.new('POLY')
    line.points.add(len(path)-1)
    for pt,p in zip(line.points,path):pt.co=(*at(p),1)
    ob=bpy.data.objects.new('Route %02d'%idx,data)
    ob.scale.z=.06
    scene.collection.objects.link(ob)
    data.materials.append(path_material)

# Use linked meshes for the scattered petals, grass and cobbles.
import random
rng=random.Random(1219)
dressing=bpy.data.collections.new('Ground details')
scene.collection.children.link(dressing)
def pebble(name,color):
    b.mesh.primitive_ico_sphere_add(subdivisions=2)
    obj=bpy.context.object
    mesh=obj.data
    mesh.materials.append(material(name,color))
    bpy.data.objects.remove(obj,do_unlink=True)
    return mesh
def scatter(mesh,x,y,z,scale,a):
    obj=bpy.data.objects.new('Ground detail',mesh)
    dressing.objects.link(obj)
    obj.location=(x,y,z)
    obj.scale=scale
    obj.rotation_euler.z=a
petal=pebble('Petal',{'spring':(1,.51,.65),'summer':(1,.73,.12),'autumn':(.8,.14,.013),'winter':(1,1,1)}[season])
grass=pebble('Sprig',(.13,.44,.08))
stone=pebble('Stone',(.97,.79,.57))
for _ in range(670):
    x,y=rng.uniform(-12,12),rng.uniform(-16,16)
    r=rng.uniform(.029,.086)
    scatter(petal,x,y,.012,(r,r*.53,.019),rng.random()*math.tau)
    if season!='winter' and rng.random()<.16:
        for j in range(3):
            scatter(grass,x+.07*j,y+.09,.042,(.028,.035,r*(j+1)),j)
for path in plan['paths']:
    for a,bp in zip(path,path[1:]):
        x,y,_=at(a)
        u,v,_=at(bp)
        d=math.hypot(u-x,v-y)
        if d<.01:continue
        angle=math.atan2(v-y,u-x)
        n=max(1,round(d/.43))
        for j in range(n):
            for side in (-1,1):
                t=(j+.5)/n
                scatter(stone,x+(u-x)*t-side*.72*math.sin(angle),y+(v-y)*t+side*.72*math.cos(angle),.022,
                    (min(.186,d/n*.42),.098,.069),angle)
brief=bpy.data.texts.new('Map brief.json')
brief.write(json.dumps(plan,ensure_ascii=False,indent=2))
templates={}
for index,i in enumerate(plan['items']):
    kind=i['kind']
    if not kind.isascii() or not kind.isalpha():raise ValueError('Unknown asset')
    prefix=('event-'+event) if kind in ['festival','arch'] else season
    name=prefix+'-'+kind
    anchor=bpy.data.objects.new('%02d %s %s'%(index,kind,i['label']),None)
    scene.collection.objects.link(anchor)
    anchor.location=at(i,.05)
    anchor['note']=i['label']
    anchor.empty_display_size=.22
    if kind=='pin':
        anchor.show_name=True
        anchor.empty_display_type='CIRCLE'
        continue
    if name not in templates:
        with bpy.data.libraries.load(str((originals/(name+'.blend')).resolve()),link=False) as (available,target):
            target.objects=available.objects
        meshes=[o for o in target.objects if o.type in ('MESH','CURVE')]
        camera=next(o for o in target.objects if o.type=='CAMERA')
        templates[name]=(meshes,camera.data.ortho_scale)
    meshes,base=templates[name]
    ratio=i['size']/60/base
    anchor.scale=(-ratio if i['flip'] else ratio,ratio,ratio)
    anchor.rotation_euler.z=.1974*(-1 if i['flip'] else 1)
    for mesh in meshes:
        obj=mesh.copy()
        scene.collection.objects.link(obj)
        obj.parent=anchor

for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.region_3d.view_perspective='CAMERA'
        area.spaces.active.overlay.show_overlays=False
        area.spaces.active.shading.color_type='MATERIAL'
for obj in scene.objects:obj.select_set(False)
scene.render.filepath=str(output.resolve().with_suffix('.png'))
b.wm.save_as_mainfile(filepath=str(output.resolve()),compress=True)
b.render.render(write_still=True)
