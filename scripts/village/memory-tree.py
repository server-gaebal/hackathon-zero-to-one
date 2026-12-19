"""Blender -b -t 4 -P scripts/village/memory-tree.py -- memory-tree final ../tmp
for i in {0..6}; do cwebp -q 82 ../tmp/memory-tree-$i.png -o public/village/memory-tree-$i.webp; done
"""
from pathlib import Path
shared = Path(__file__).with_name("render.py")
exec(compile(shared.read_text(), str(shared), "exec"))

s.cycles.samples = 6 if quality=='draft' else 9
s.render.threads_mode='FIXED'
s.render.threads=4
bg.inputs[0].default_value=(.64,.72,.94,1)
bg.inputs[1].default_value=.61
camera(0,3,4.5,6,60 if quality=='draft' else 100,6)
light(-3.6,-5.6,8.1,745,'fff1da',4.3,'AREA',(.811,0,-.523))
light(4.6,-5.1,5.9,351,'ffdfba',3.5,'AREA',(1.02,0,.59))
light(.76,2.3,6.37,477,'c6e9ff',3,'AREA',(-.661,0,0))

def ornament(x,y,z,r,c):
    def build(bm):
        ring = []
        for i in range(10):
            radius = 1 if i%2==0 else .56
            ring.append(bm.verts.new((radius*sin(i*pi/5),0,radius*cos(i*pi/5))))
        faces = bmesh.ops.extrude_face_region(bm,geom=[bm.faces.new(ring)])
        bmesh.ops.translate(bm,vec=Vector((0,.3,0)),verts=[v for v in faces['geom'] if isinstance(v,bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
        bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.065,segments=4,affect='EDGES')
    shape('ornament',build,c,(x,y,z),(-.1,0,0),(r,r,r),False)

def stage(step):
    if part != 'wish-tree': save('memory-tree-'+str(step))

# Painted ceramic planter with a raised brass rim.
tube(0,0,.499,.634,.716,'b42032',.796,bev=.066)
tube(0,0,.158,.645,.131,'7f1928',bev=.046)
tube(0,0,.828,.852,.214,red,bev=.073)
tube(0,0,.773,.86,.053,gold)
tube(0,0,.931,.743,.034,wood)
tube(0,0,1.122,.267,.539,wood)
ball(0,0,.944,.731,snow,.726,.123)
for i in range(-2,3):
    with group(az=i*.516):
        ornament(0,-.759,.467,.144 if i else .211,gold)

tiers = [(1.976,1.202,2.102,'0c5145'),(1.476,2.112,1.953,'076450'),(.972,3.02,1.93,'138059')]
for j,(r,z,h,c) in enumerate(tiers):
    bough(0,0,z,r,h,c,j)
    bough(0,0,z+.265*h,.825*r,.773*h,snow,j)
stage(0)

def bauble(x,z,r,j,color):
    radius=tiers[j][0]
    y=-(radius**2-x**2)**.5
    ball(x,y,z,r,color)
    tube(x,y,z+r-.008,.063,.082,gold)
    ball(x-r*.36,y-r*.856,z+r*.37,r*.165,'fff9d8:1.2')

for j,x in enumerate([1.274,.83,.461]):
    for side in [-1,1]:
        bauble(x*side,tiers[j][1]+.15,.223-j*.014,j,'d80b22')
stage(1)

# Two scalloped strands per tier, pitched toward the viewer.
def strand(j,a):
    r,z,h,c=tiers[j]
    rise=.51+.147*cos(a*5)
    return sin(a)*r,-cos(a)*r-.164,z+rise
for j in range(3):
    line([strand(j,(i-40)*pi/80) for i in range(81)],.049,gold)
stage(2)
for j in range(3):
    bauble(0,tiers[j][1]+.146,.213-j*.017,j,'00aed2')
for side in [-1,1]:
    bauble(1.867*side,1.416,.173,0,'00aed2')
    bauble(1.343*side,2.246,.157,1,'00aed2')
stage(3)

for side in [-1,1]:
    bow(.636*side,-1.654,2.16,1.187)
bow(0,-.758,3.969,1.476)
stage(4)

for j,count in enumerate([11,9,7]):
    for i in range(count):
        x,y,z=strand(j,1.332*(2*i/(count-1)-1))
        ball(x,y-.043,z,.091,bulb)
        if i%2==0: light(x,y-.143,z,3.24,'ff882a',.147)
stage(5)

ornament(0,-.104,5.316,.616,'fe9514:.54')
ornament(0,-.184,5.316,.465,'ffca29:1.6')
light(0,-.363,5.071,7,'ffab1d',.352)
stage(6)

if part == 'wish-tree':
    # Separate transparent still for the 1080px portrait postcard.
    s.cycles.samples = 8 if quality == 'draft' else 32
    camera(0,2.86,6.6,6.6,60 if quality == 'draft' else 144,9)
    ball(0,0,.012,3.06,snow,1.85,.215)
    present(-1.63,-.44,.123,1.04,red,gold,.23)
    present(-1.03,-1.06,.122,.61,green,cream,-.24)
    present(1.77,-.61,.095,.98,'20608d',gold,-.18)
    present(1.14,-1.19,.127,.641,wine,cream,.27)
    for i in [-1,1]:
        with group(2.36*i,.042,.17,roll=i*.24,k=.64):
            candy(0,0,1,0)
    save('wish-tree')
