"""Blender -b --factory-startup -P scripts/village/square.py -- common final dist/art"""
from pathlib import Path

shared = Path(__file__).with_name("render.py")
exec(compile(shared.read_text(),str(shared),"exec"))

stone = 'd7b6a0'
edge = 'a06c59'
paint = '206068'
water = '05a8d6:0.8'
foam = 'abffff:1.8'
flag = [red,'ffb329','43b7ba',cream]

def fountain():
    with group(0,3.5):
        for r,z,h,c in [(2,.053,.09,edge),(1.966,.113,.116,stone),(1.795,.296,.32,edge),(1.724,.47,.046,water)]:
            tube(0,0,z,r,h,c,n=64)
        for i in range(24):
            with group(az=i*tau/24):
                box(0,-1.764,.49,.468,.316,.181,stone)
                box(0,-1.764,.318,.441,.191,.178,'c5977d')
                if i%3==0: ball(0,-1.867,.314,.044,gold)
        for r,t,z,h,c in [(.489,.318,.862,.83,stone),(.422,.421,.754,.085,gold),(.552,.55,.509,.143,edge),(.347,.877,1.296,.385,stone),(.896,.886,1.492,.09,edge),(.879,.877,1.563,.065,water),(.183,.096,1.839,.516,stone)]:
            tube(0,0,z,r,h,c,t,n=48)
        for i in range(12):
            with group(az=i*tau/12):
                line([(0,-(.77+.563*j/24),1.581+.186*j/24-1.33*(j/24)**2) for j in range(25)],.034,foam)
                ball(0,-1.343,.487,.115,foam,.138,.048)
                ball(.09,-1.368,.581,.035,foam)
                if i%2:
                    line([(0,-(.062+.576*j/24),2.011+.382*j/24-.801*(j/24)**2) for j in range(25)],.03,foam)
                    ball(0,-.627,1.592,.129,foam,.081,.043)
        star(0,0,2.29,.311,gold)
        light(0,-.563,2.449,26,'ffc056')
        for x in [-1,1]: light(x,-.437,.71,12,'58ffff',.21)

def tower():
    with group(0,9.54):
        box(0,0,1.705,2.478,2.312,3.459,'d78c57')
        for i in [-1,1]:
            box(i*1.122,-1.164,1.673,.22,.145,3.364,cream)
        for z in [.242,1.717,3.421]:
            box(0,0,z,2.625,2.434,.147,cream)
        with group(0,-1.314,2.561,tilt=-.172):
            for r,c,t in [(.841,paint,0),(.744,gold,-.056),(.664,'fff2ce:1',-.118)]:
                tube(0,t,0,r,.129,c,rot=(pi/2,0,0),n=48)
            for i in range(12):
                a=i*tau/12
                box(.548*sin(a),-.205,.548*cos(a),.049,.041,.104,metal,.012,(0,a,0))
            line([(-.295,-.23,.194),(0,-.23,0),(.348,-.23,.296)],.045,dark)
            ball(0,-.261,0,.088,red)
        tube(0,0,4.06,2.025,1.304,paint,.454,(0,0,pi/4),n=4)
        tube(0,0,4.201,1.968,1.298,snow,.45,(0,0,pi/4),n=4)
        ball(0,0,4.94,.173,gold)
        window(0,-1.24,.934)
        for i in (-1,1):
            with group(i*1.961,-.262):
                box(0,0,1.154,1.472,1.566,2.286,stone)
                window(0,-.856,1.273)
                box(0,0,2.37,1.604,1.866,.193,paint)
                box(0,0,2.52,1.672,1.875,.161,snow)

def shop(i):
    tone=wine if i<0 else paint
    with group(i*5.496,8.27,az=-.246*i):
        box(0,0,1.966,4.586,3.326,3.97,'e1ae7f' if i<0 else '87aa99')
        for j in [-1,0,1]:
            window(j*1.41,-1.709,3.109)
            if j:
                with group(j*1.477,-1.755,1.213,k=1.174):
                    window(0,0,0)
                box(j*2.122,-1.723,1.102,.186,.209,2.278,tone)
        box(0,-1.769,1.09,1.222,.166,2.181,tone)
        box(0,-1.878,1.427,.905,.078,1.064,glow)
        ball(.485,-1.908,.702,.071,gold)
        wreath(0,-2,.975,.684)
        for j in range(-7,8):
            c=cream if j%2 else tone
            x=j*.317
            box(x,-2.134,2.34,.336,1.174,.132,c,.024,(.405,0,0))
            box(x,-2.652,2.044,.329,.111,.249,c)
            ball(x,-2.652,1.967,.159,c,.064,.098)
        box(0,0,4.041,4.913,3.661,.251,tone)
        box(0,0,4.236,4.896,3.693,.221,snow,.111)
        light(0,-2.69,1.506,97)

def bench(i):
    with group(i*4.861,3.236,az=-i*.271):
        for j in range(3):
            box(0,.203,j*.196+.69,2.454,.143,.173,oak)
            box(0,.11-.21*j,.544,2.4,.187,.113,wood)
        box(0,.217,1.203,2.432,.241,.091,snow)
        for j in [-1,1]:
            box(.966*j,.31,.593,.108,.124,1.199,metal)
            box(.966*j,-.281,.273,.108,.124,.497,metal)
            box(.966*j,0,.765,.154,.843,.081,metal)

def garland(a,d):
    def at(t):
        u,v,z=Vector(a).lerp(Vector(d),t)
        return u,v,z-4*t*(1-t)*.773
    line([at(j/36) for j in range(37)],.016,wood)
    for j in range(11):
        t=(j+.5)/11
        x,y,z=at(t)
        tube(x,y,z-.201,.012,.404,flag[j%4],.178,n=3,rot=(0,0,pi/2))

def plaza():
    bg.inputs[0].default_value=(.425,.571,1,1)
    light(-4,-3,8,1.481,'ffe5ca',.334,'SUN',(.49,-.534,0))
    light(1,-1,8,284,'fff3eb',6,'AREA')
    box(0,0,-.34,43,43,.659,snow)
    tube(0,.646,-.09,6.273,.196,'dcc2b2',n=96)
    for j in range(1,14):
        r=j*.431
        n=j*5
        for i in range(n):
            a=tau*(i+.5*(j%2))/n
            shade=pick(['e6c8ac','e8cdbb','e1bca6','d4afa1']) if j not in (5,12) else 'b48172'
            box(r*sin(a),.646-r*cos(a),-.024,.515,.402,.121,shade,.044,(0,0,a))
    for j in range(24): pine(j*1.243-14,rand(11.5,14.5),rand(1.282,2.263))
    tower()
    fountain()
    for i in [-1,1]:
        shop(i)
        bench(i)
        garland((1.142*i,7.49,3.465),(6.467*i,4.36,3.521))
        lamp(6.404*i,4.436,1.289)
        lamp(2.61*i,5.402,.906)
        for j in range(5): bush(i*(3.496+j),4.36,1)
        for x,y,k in [(8.496,3.513,1.797),(9.941,.736,1.355),(11.792,3.343,2.093),(8.051,-5.79,1.31),(9.737,-3.618,1.397),(6.131,-8.772,1.36),(4.036,-9.765,1.176),(2.186,-11.79,1.205)]:
            pine(i*x,y,k)
        fence(i*5.26-2.064,-5.342,0,12)
        lamp(4.015*i,-5.549,1.086)
        for j in range(6): bush(i*(3.042+j),-6.14,rand(.852,1.14))
    for j in range(112):
        x,y=rand(-11,11),rand(-11,5)
        if hypot(x,y-.646)>6.054:
            ball(x,y,0,rand(.092,.471),snow,rand(.094,.483),rand(.05,.193))

plaza()
camera(0,2,24,16,52 if quality=='draft' else 120)
s.cycles.samples=4 if quality=='draft' else 14
save('common')
