"""Blender -b -t 4 -P scripts/village/story-board.py -- story-board final ../tmp
cwebp -q 92 ../tmp/story-board.png -o public/village/story-board.webp
"""
from pathlib import Path
shared = Path(__file__).with_name("render.py")
exec(compile(shared.read_text(), str(shared), "exec"))

s.cycles.samples = 6 if quality == 'draft' else 10
s.render.threads_mode = 'FIXED'
s.render.threads = 4
bg.inputs[0].default_value = (.85,.72,.64,1)
bg.inputs[1].default_value = .45
camera(0,3,10,6,80 if quality=='draft' else 152,3)
cedar='904629'
walnut='61281e'
pale='fff3d8'

def heart(x,y,z,k):
    with group(x,y,z,k=k):
        def seal(bm):
            vertices=[]
            for i in range(48):
                a=tau*i/48
                vertices.append(bm.verts.new((sin(a)**3,0,(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))/16)))
            face=bm.faces.new(vertices)
            geom=bmesh.ops.extrude_face_region(bm,geom=[face])['geom']
            bmesh.ops.translate(bm,vec=Vector((0,-.32,0)),verts=[v for v in geom if isinstance(v,bmesh.types.BMVert)])
            bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
            bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.055,segments=3,affect='EDGES')
        shape('heart',seal,'f13540',(0,0,0),(0,0,0),(1,1,1),False)

def tack(x,y,z):
    tube(x,y,z,.095,.071,gold,rot=(pi/2,0,0))
    ball(x,y-.04,z,.068,'ffca53',.044,.068)

def holly(x,y,z,side):
    with group(x,y,z):
        for a in [-.82,0,.82]:
            with group(roll=side*a):
                ball(0,0,.32,.164,pick([fir,green]),.09,.394)
                for j in [-1,1]:
                    ball(j*.112,0,.266,.107,green,.076,.153)
                line([(0,-.092,.06),(0,-.094,.548)],.011,'8ab85b')
        for i in range(3):
            a=tau*i/3
            ball(.139*sin(a),-.149,.139*cos(a),.141,red)

# Braced feet, cork and rails.
for side in [-1,1]:
    with group(3.663*side):
        box(0,.086,1.508,.675,.603,2.72,cedar,.09)
        box(0,-.013,.241,.953,.885,.358,walnut,.093)
        box(0,-.031,.392,.788,.735,.089,gold)
        for j in range(3):
            ball((j-1)*.274,-.263,.436,.273,snow,.241,rand(.09,.173))
box(0,0,3.103,9.361,.539,4.383,walnut,.139)
box(0,-.259,3.007,8.824,.196,3.894,'cb834b',.094)
for j in range(450):
    ball(rand(-4.192,4.192),-.356,rand(1.406,3.352),rand(.007,.021),pick(['994d21','e2944c','edb278']),.006,.01)
for side in [-1,1]:
    box(4.469*side,-.209,3.114,.507,.64,4.284,cedar,.111)
    box(4.469*side,-.513,3.12,.297,.075,4.105,oak,.029)
    for z in [1.56,3.096,4.821]: tack(4.469*side,-.563,z)
for z in [1.114,5.304]:
    box(0,-.084,z,9.709,.863,.513,cedar,.116)
    box(0,-.482,z+.016,9.467,.117,.198,oak,.054)
    for side in [-1,1]: tack(4.466*side,-.549,z)
box(0,-.377,4.223,8.303,.223,1.745,walnut,.109)
box(0,-.495,4.223,8.125,.146,1.683,gold,.069)
box(0,-.572,4.223,8.018,.122,1.57,'104838',.06)
for side in [-1,1]:
    for z in [3.631,4.793]: tack(3.789*side,-.661,z)
    holly(side*4.355,-.599,4.101,side)

# A bundle of letters and pinned keepsakes, with no legible handwriting.
for i,(x,z,angle,c) in enumerate([(-3.285,2.166,-.131,'fff3ca'),(-1.669,2.173,.122,'95d6c3'),(0,2.156,-.037,'fff1db'),(1.692,2.071,-.118,'f59082'),(3.259,2.184,.197,'ffda78')]):
    with group(x,-.41-(i%2)*.068,z,roll=angle):
        if i%2==0:
            box(0,0,0,1.658 if i!=2 else 1.806,.088,1.116,c,.042)
            for j in [-1,1]:
                line([(j*.796,-.048,-.498),(j*.233,-.048,.012)],.011,'efbc8e')
            line([(-.801,-.052,.479),(0,-.052,-.091),(.801,-.052,.479)],.024,'cd8052')
            heart(0,-.071,-.084,.208)
            tack(0,-.067,.493)
        else:
            box(0,0,0,1.202,.067,1.378,c,.037)
            box(0,-.046,-.033,.973,.033,1.102,pale,.013)
            heart(.011,-.084,.161,.219)
            for n in range(2): box(-.028*n,-.073,-.19-.145*n,.644-.188*n,.029,.042,'c8936f',.014)
            tack(0,-.082,.569)
# Snow cap, fairy lights and tassels.
box(0,-.123,5.629,9.803,.892,.331,snow,.157)
for i in range(25):
    x=(i-12)*.379
    ball(x,-.333,5.689,.352,snow,.293,rand(.109,.233))
    if i%5==0:
        ball(x,-.503,5.537,.189,snow,.162,.226)
for side in [-1,1]:
    stringlights((0,-.787,5.613),(side*4.796,-.787,5.599),.288,10)
    for i in range(4):
        ball(side*(3.548+i*.288),-.379,1.383,.246,snow,.196,rand(.089,.159))
bow(0,-.827,5.499,1.421)
light(-3.1,-5.673,8.921,691,'ffe3bf',4.8,'AREA',(.822,0,-.455))
light(3.71,-4.452,5.831,281,'fff3de',4,'AREA',(1.101,0,.613))
light(0,1.469,7.593,336,'afe4ff',3.4,'AREA',(-.38,0,0))
save('story-board')
