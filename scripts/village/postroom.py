"""Blender -b -t 4 -P scripts/village/postroom.py -- postroom final ../tmp
cwebp -q 91 ../tmp/postroom.png -o public/village/postroom.webp
Repeat with postroom-smile in place of postroom for the greeting pose.
"""
from pathlib import Path
shared = Path(__file__).with_name('render.py')
exec(compile(shared.read_text(),str(shared),'exec'))

s.cycles.samples = 6 if quality=='draft' else 10
s.render.threads_mode='FIXED'
s.render.threads=4
bg.inputs[0].default_value=(.82,.69,.67,1)
bg.inputs[1].default_value=.45
teal='14635c'
pinewood='6f3329'
butter='f7b75b'
fur='ffebb8'
ear='b06336'
navy='123f40'
front=(pi/2,0,0)
camera(0,2.7,15,10,56 if quality=='draft' else 140,20)

smile = part=='postroom-smile'

def clerk():
    # The clerk looks up from behind the service desk.
    with group(0,.14,3.91,tilt=-.19):
        ball(0,0,-1.12,.68,teal,.58,.76)
        ball(0,-.06,-.77,.71,red,.62,.22)
        ball(0,-.06,-.81,.72,gold,.63,.057)
        with group(roll=-.06):
            ball(0,0,0,.96,fur,.76,.81)
            for i in [-1,1]:
                ball(i*.95,-.015,-.019,.363,ear,.41,.688,(.06,-i*.29,0))
                ball(i*.46,-.637,-.159,.13,'ff996e',.036,.069,(0,0,.41*i))
            ball(.313,-.688,.078,.242,'da904a',.078,.268,(0,.26,.32))
            for i in [-1,1]:
                if smile:
                    arc=[(i*.265+.093*cos(tau*j/32),-.81,.017+.073*sin(tau*j/32)) for j in range(17)]
                    line(arc,.022,black)
                    for end in arc[0],arc[-1]: ball(*end,.022,black)
                else:
                    ball(i*.265,-.758,.015,.065,black,.055,.101)
                    ball(i*.265-.015,-.804,.057,.018,white)
            for i in [-1,1]:
                ball(.108*i,-.741,-.174,.157,cream,.086,.124)
                line([(i*j*.011,-.837,-.181-.03*sin(j*pi/12)) for j in range(13)],.014,black)
            ball(0,-.839,-.089,.103,black,.056,.077)
            ball(-.023,-.887,-.055,.016,white)
            with group(0,0,.544,roll=-.10):
                ball(0,0,.198,.964,teal,.77,.313)
                tube(0,0,.088,.819,.187,navy)
                tube(0,0,.05,.824,.044,gold)
                ball(0,-.59,-.007,.706,teal,.409,.064)
                ball(0,0,.51,.072,navy)
                envelope(0,-.773,.264,.54)
        with group(-.22,-.68,-1.167,roll=-.326):
            for xx,r in [(-.22,.396),(.183,.318)]:
                ball(xx,0,0,r,wood,.183,r)
                ball(xx,-.058,0,r*.981,butter,.177,r*.94)
            box(.929,-.134,0,1.12,.145,.181,pinewood)
            box(1.517,-.14,0,.329,.164,.249,oak,.07)
            tube(.063,-.227,0,.154,.034,gold,rot=front)
            tube(.063,-.249,0,.13,.032,black,rot=front)
            box(-.328,-.213,0,.084,.062,.22,pinewood)
            for i in [-1,1]:
                for n in range(2): ball(1.44+n*.143,-.145,.157*i,.042,gold)
            for n in range(4):
                line([(-.328,-.261,(n-1.5)*.031),(1.558,-.235,(n-1.5)*.031)],.008,cream)
        if smile:
            ball(-.831,-.661,-.795,.312,teal,.189,.173,(0,.411,0))
            ball(-1.081,-.783,-.626,.199,fur,.178,.228)
            ball(-1.081,-.954,-.667,.092,'e3916d',.027,.072)
            for j in range(-1,2):
                ball(-1.081+j*.082,-.948,-.546-.035*abs(j),.034,'e3916d',.022,.043)
        else:
            ball(-.648,-.826,-.952,.184,fur,.19,.177)
        ball(.694,-.799,-.956,.158,fur,.155,.146)

def plaque():
    with group(0,2.27,5.686,tilt=-.22):
        box(0,0,0,4.57,.303,1.236,pinewood,.15)
        box(0,-.154,0,4.435,.15,1.125,gold,.07)
        box(0,-.214,0,4.315,.108,1.009,teal,.053)
        for i in [-1,1]: star(1.813*i,-.294,0,.159,bulb)
        def ink(x,coords):
            pts=[(x+a,-.31,c) for a,c in coords]
            line(pts,.054,cream)
            for pos in [pts[0],pts[-1]]: ball(*pos,.054,cream)
        for i in [-1,1]: ink(-1.016,[(-.2,.281*i),(.2,-.281*i)])
        ink(-.37,[(.185*sin(tau*j/32),.159+.125*cos(tau*j/32)) for j in range(33)])
        ink(-.37,[(-.258,-.105),(.258,-.105)])
        ink(-.37,[(0,-.105),(0,-.32)])
        ink(.334,[(-.192,.261),(-.13,.261)])
        ink(.334,[(-.304,.116),(-.024,.116)])
        ink(.334,[(-.16,.11),(-.16,.004),(-.311,-.2)])
        ink(.334,[(-.16,.004),(-.022,-.188)])
        ink(.334,[(.115,.297),(.115,-.248)])
        ink(.334,[(.115,.006),(.013,.006)])
        ink(.334,[(.266,.303),(.266,-.311)])
        ink(1.054,[(-.197,.302),(.202,.302),(.202,.103)])
        ink(1.054,[(-.269,.057),(.269,.057)])
        ink(1.054,[(0,.051),(0,-.107)])
        ink(1.054,[(-.211,-.121),(.202,-.121),(.202,-.331)])

# Honey-colored plank floor and cedar wall.
for j in range(22): box(0,4-j*.63,-.12,17,.624,.24,pick(['bf7147','ad5839','b8683e']),.022)
for j in range(-13,14):
    box(j*.625,4.06,3.3,.616,.28,7.9,pick(['99482f','aa563a','b15c37']),.038)
for i in [-1,1]:
    x=4.61*i
    box(x,3.46,2.86,5.55,.92,5.7,pinewood,.108)
    for row in range(7):
        for col in range(6):
            xx=x+(col-2.5)*.865
            z=.679+row*.691
            box(xx,2.96,z,.824,.307,.654,pick([teal,navy,'216657','8a3730']),.039)
            box(xx,2.784,z+.169,.546,.058,.098,black)
            box(xx,2.771,z-.079,.314,.065,.148,gold)
            box(xx,2.731,z-.079,.234,.02,.084,cream)
            ball(xx,2.753,z-.222,.051,gold)
            if rand(0,1)<.20: envelope(xx,2.711,z+.166,.561)
    box(x,3.31,5.429,5.78,1.349,.216,oak,.081)
    box(x,3.31,5.61,5.92,1.471,.153,pinewood)
    stringlights((1.82*i,2.44,5.62),(7.3*i,2.44,5.62),.676,16)
    wreath(x,2.47,4.265,1.81)
    for j in range(3):
        present(i*(2.92+j*1.11),3,5.696,rand(.7,1.22),pick([teal,red,cream]),gold,rand(-.27,.27))
    with group(i*6.34,.19,k=1.14):
        for n in range(4):
            tube(0,0,.84+n*.766,1.215-.189*n,1.85,pick([green,fir]),.023,bev=.096)
            for j in range(12):
                a=tau*j/12
                r=1.071-.154*n
                ball(r*cos(a),r*sin(a),.99+n*.673,.093,pick([gold,red,bulb]))
        star(0,0,4.159,.293,glow)
    for n in range(5): present(i*(5.51+n*.414),-1.54-rand(0,1.19),0,rand(.47,.95),pick([teal,wine,cream,red]),gold,rand(-.65,.65))
    for x in [2.63*i,5.74*i]:
        tube(x,1.06,6.811,.036,3.61,black)
        tube(x,1.06,5.134,.094,.291,gold)
        tube(x,1.06,4.866,.485,.44,teal,.159)
        tube(x,1.06,4.656,.486,.048,gold)
        ball(x,1.06,4.603,.207,bulb)
        light(x,.932,4.235,68,'ffb543',.35)
# A snowy evening beyond the clerk's window.
box(0,3.597,3.287,3.61,.338,3.895,pinewood,.09)
box(0,3.367,3.287,3.332,.154,3.631,'556aae:0.56')
for j in range(105):
    ball(rand(-1.617,1.617),3.272,rand(2.48,5.02),rand(.009,.034),'e5f4ff:1.6')
for i in [-1,1]:
    for n in range(4):
        x=i*(.648+n*.271)
        z=rand(2.96,3.93)
        tube(x,3.164,z-1.011,.043,1.858,'664547')
        for j in range(3):
            tube(x,3.164,z+j*.312-.32,.279-.052*j,.62,'29445a',.007)
            tube(x,3.164,z+j*.312-.226,.228-.045*j,.526,snow,.007)
    box(i*.798,2.918,3.352,.087,.222,3.608,oak)
    box(i*1.684,2.918,3.352,.127,.23,3.674,oak)
box(0,3.076,1.805,3.37,.116,1.029,snow)
for i in [-1,1]: ball(i*1.169,3.074,2.274,.54,snow,.09,.228)
box(0,2.916,4.047,3.461,.243,.087,oak)
box(0,2.916,5.097,3.475,.243,.122,oak)
plaque()
# Rug and service counter.
for j,c in enumerate([wine,gold,red,'aa2731']):
    box(0,-4.65,.017+j*.016,10.13-j*.201,4.238-j*.17,.031,c)
for i in [-1,1]:
    for j in range(33): box((j-16)*.291,-4.65+i*2.19,.034,.136,.224,.037,cream)
    for j in range(5): star(i*(1.7+j*.6),-3.03,.103,.105,gold)
box(0,-1.451,1.259,10.398,1.36,2.478,wood,.145)
for j in range(-5,6):
    box(j*.914,-2.156,1.249,.89,.129,1.942,teal)
    box(j*.914,-2.227,1.237,.722,.069,1.609,navy)
    if not j%2: envelope(j*.914,-2.292,1.389,.826)
for z in [.203,2.216]:
    box(0,-1.49,z,10.58,1.797,.223,pinewood)
    box(0,-2.398,z,10.504,.062,.052,gold)
box(0,-1.52,2.427,10.843,2.071,.24,oak,.107)
for i in [-1,1]:
    stringlights((0,-2.599,2.357),(5.224*i,-2.599,2.357),.464,16)
    bow(i*5.148,-2.602,2.301,1.243)
    for n in range(3):
        present(i*(3.427+.5*n),-1.42,2.547,.665,pick([wine,cream,teal]),gold,rand(-.32,.3))
bow(0,-2.599,2.307,1.35)
for j in range(7):
    with group(-2.23,-1.62,2.607+j*.072,az=rand(-.17,.17)):
        box(0,0,0,1.144,.725,.067,pick([cream,white,'f0cc92']))
with group(-2.23,-1.62,3.09,k=1.61,tilt=-1.57): envelope(0,0,0,1)
tube(1.957,-1.483,2.616,.433,.131,navy)
ball(1.957,-1.483,2.716,.367,gold,.367,.307)
tube(1.957,-1.483,3.027,.052,.132,black)
tube(1.957,-1.483,3.126,.112,.07,gold)
clerk()
light(0,-4.571,7.75,689,'ffdfae',5,'AREA',(.746,0,0))
light(-4,-4.26,5.251,308,'ffb165',3,'AREA',(.875,0,-.506))
light(2,-5,4.91,249,'ffeddf',4,'AREA',(1.116,0,.41))
light(0,1.97,5.054,104,'ffac52',.691)
light(0,1.006,6.997,106,'ffdb9a',.861)
save(part)
