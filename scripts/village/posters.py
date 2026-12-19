"""Blender -b --factory-startup -P scripts/village/posters.py -- posters final dist/art"""
from pathlib import Path
shared = Path(__file__).with_name('render.py')
exec(compile(shared.read_text(), str(shared), 'exec'))

s.cycles.samples = 6 if quality == 'draft' else 18
s.world.node_tree.nodes.get('Background').inputs[0].default_value = (.5,.53,.73,1)

def rocket():
    with group(-.18,0,.04,roll=.55):
        ball(0,0,0,.52,white,.52,1.14)
        tube(0,0,-.83,.34,.29,metal,.42)
        tube(0,0,-.84,.36,.085,gold)
        ball(0,0,-1.12,.22,'ff811c:2',.22,.41)
        ball(0,-.12,-1.16,.14,'ffda45:4',.14,.32)
        ball(0,0,.81,.357,red,.36,.46)
        tube(0,0,.684,.427,.09,red,.39)
        for i in [-1,1]:
            ball(.48*i,.01,-.59,.194,red,.19,.5,(0,-i*.5,0))
        for y,r,col in [(-.49,.314,gold),(-.52,.244,'203868'),(-.556,.206,'389ade')]:
            ball(0,y,.105,r,col,.086,r)
        ball(-.07,-.642,.18,.04,white)

def cloud():
    with group(0,0,.05,roll=-.12):
        for x,z,r in [(-.65,-.21,.49),(-.27,.12,.63),(.3,.17,.73),(.76,-.16,.49),(0,-.39,.54)]:
            ball(x,0,z,r,white,.51,r)
        for i in (-1,1):
            ball(i*.27,-.534,-.03,.057,black,.049,.09)
            ball(i*.49,-.511,-.22,.109,'ff9891',.042,.062)
            star(i*.83,-.1,.76,.18,'ffcc3c')
        line([(i*.02,-.552,-.22+.003*i*i) for i in range(-5,6)],.025,wood)
        for i in (-1,0,1):
            star(.56*i,-.05,-1.07+.04*i,.163,'ffe953:1')
        for i,c in enumerate(['fa4644','ffb53a','2fbd91']):
            line([(.9*cos(t*.1),.26,.12+(.99-i*.107)*sin(t*.1)) for t in range(32)],.066,c)

def laptop():
    with group(-.05,0,0,az=.26,roll=-.09):
        box(0,0,.03,2.15,.22,1.62,'fab729',.13)
        box(0,-.11,.03,1.935,.08,1.386,'171d38',.04)
        box(0,-.17,.05,1.782,.09,1.215,'253b65',.044)
        for d in [-1,1]:
            line([(.36*d,-.25,.36),(.69*d,-.25,.08),(.36*d,-.25,-.23)],.092,'fff6b4:1')
        line([(-.135,-.25,-.379),(.135,-.25,.473)],.068,'ffae1a:1')
        box(0,-.57,-.766,2.22,1.42,.17,'f0a124',.066)
        for j in range(3):
            for i in range(9):
                box((i-4)*.214,-.37-j*.178,-.663,.185,.144,.079,cream,.025)
        box(0,-1.018,-.677,.78,.25,.04,white)
        star(.95,-.31,.85,.3,'ffdc42')

def books():
    for j,c in enumerate(['b5332a','ffb22f','237981']):
        with group(-.06,0,-.734+.34*j,az=(.17,-.14,.08)[j]):
            box(0,0,0,1.77,1.14,.278,cream,.04)
            for i in [-1,1]:
                box(0,0,.141*i,1.91,1.216,.066,c,.032)
            box(-.91,0,0,.115,1.22,.347,c,.055)
            box(.29,-.38,.065,.19,.84,.03,red,.02)
    with group(-.13,-.05,.14):
        tube(0,0,.384,.41,.76,red,.51,bev=.07)
        tube(0,0,.777,.505,.052,cream)
        tube(0,0,.803,.438,.02,wood)
        line([(.47+.29*cos(i*.15),0,.431+.254*sin(i*.15)) for i in range(-12,13)],.082,red)
        star(0,-.487,.407,.236,cream)
        for i in range(3): ball(.24*i-.22,0,.84+.06*i,.109,white)

for n,(name,primary,deep,make) in enumerate([
    ('yapp','eb4320','8c152b',rocket),
    ('goorm','277add','132e89',cloud),
    ('zerocho','7148ba','34115a',laptop),
    ('hyangro','218876','074039',books),
]):
    with group(n*13,0,0):
        box(0,1,0,8,.23,5,deep)
        ball(-1.97,.75,.14,2.28,primary,.16,2.45)
        with group(-1.715,0,0,k=.98): make()
        for x,z,r in [(-2.81,1,.19),(-2.85,-.62,.13),(-.56,-1.1,.146),(-.41,1.04,.095),(2.87,1.1,.15),(2.62,-1.09,.09)]:
            star(x,-.23,z,r,'ffda54:1.3')
        for j in range(22):
            x=rand(-3.35,3.35)
            z=rand(1.07,1.57)*pick([-1,1])
            ball(x,-.22,z,rand(.017,.045),'fff1c8:1.5')
        for j in range(9):
            ball(.43+j*.39,-.15,-1.79+sin(j*.75)*.14,.59,snow,.16,.39)
        light(-2,-3,3,210,'fff2db',3,'AREA',(radians(43),0,0))
        light(2,-2,.4,38,'fff1cd',2)
        light(-2,.21,2.04,66,'ffca85',1.2)
    camera(n*13,0,6.6,3.25,65 if quality=='draft' else 155,10)
    save('ad-'+name)
