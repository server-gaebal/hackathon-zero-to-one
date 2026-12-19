"""Blender -b --factory-startup -t 4 -P scripts/village/xpost.py -- xpost final ../tmp"""
from pathlib import Path

shared = Path(__file__).with_name('render.py')
exec(compile(shared.read_text(), str(shared), 'exec'))

# Post office facade. All distances are in the walking scene's world units.
paint = '09544e'
trim = 'a51328'
brick = 'ab4533'

def bay(x):
    with group(x, 3.19, 1.745):
        box(0, 0, 0, 2.32, .39, 2.32, wood, .16)
        box(0, -.135, 0, 2.21, .28, 2.23, trim, .135)
        box(0, -.285, 0, 2.04, .14, 2.05, cream, .09)
        box(0, -.354, 0, 1.88, .082, 1.91, 'ffb13d:4', .041)
        for dx in [-.32, .32]:
            box(dx, -.421, 0, .086, .13, 1.99, oak)
        for dz in [-.365, .443]:
            box(0, -.422, dz, 1.98, .11, .079, oak)
        box(0, -.36, -1.125, 2.41, .624, .21, paint, .065)
        box(0, -.488, -.986, 2.35, .37, .13, snow, .059)
        for j in range(9):
            x = (j - 4) * .268
            tone = red if j % 2 == 0 else cream
            box(x, -.43, 1.165, .271, .698, .145, tone, .034, (.38, 0, 0))
            box(x, -.732, 1.001, .27, .115, .211, tone)
            ball(x, -.732, .91, .135, tone, .056, .106)
            if j % 2:
                ball(x, -.76, .79, .052, bulb)
        box(0, -.373, 1.329, 2.46, .592, .124, snow, .058, (.38, 0, 0))
        for i in [-1, 1]:
            line([(i*.666, -.48, .938), (i*.666, -.48, .07)], .009, gold)
            star(i*.666, -.49, .067, .158, trim)
        for j in range(3):
            with group((j - 1)*.434, -.47, -.791, roll=rand(-.14,.14)):
                box(0, 0, 0, .39, .08, .256, pick([cream, snow]))
                line([(-.17, -.046, .094), (0, -.046, -.01), (.17, -.046, .094)], .009, oak)
                ball(0, -.063, -.012, .038, red)
        light(0, -1.53, -.62, 89, 'ffa238', .798)

def entrance():
    box(0, 3.28, 1.68, 2.286, .42, 3.42, wood, .156)
    box(0, 3.09, 1.74, 2.133, .215, 3.268, cream, .108)
    box(0, 3, 1.725, 1.944, .124, 3.117, paint, .06)
    box(0, 2.924, 2.239, 1.576, .115, 1.735, gold, .11)
    box(0, 2.875, 2.247, 1.449, .104, 1.59, glow, .08)
    for i in [-1, 1]:
        box(.477*i, 2.823, 2.225, .08, .093, 1.631, paint)
        box(0, 2.823, 2.225+.459*i, 1.535, .095, .079, paint)
        box(.418*i, 2.932, .753, .689, .14, .996, green, .056)
        box(.418*i, 2.86, .753, .568, .053, .879, paint, .022)
    wreath(0, 2.582, 2.218, 1.349)
    box(0, 2.81, 1.218, .793, .135, .212, gold, .048)
    box(0, 2.729, 1.218, .67, .036, .072, dark, .017)
    ball(.76, 2.766, 1.264, .111, gold)
    box(0, 2.858, .081, 2.389, .94, .186, wood)
    box(0, 2.54, .177, 2.396, .43, .093, oak)
    for i in [-1, 1]:
        ball(i*1.078, 2.53, .227, .217, snow, .29, .077)
    light(0, 1.193, 2.973, 88, 'ffbb62', .846)

def roof():
    # Snow-capped gable with illuminated fascia
    for j in range(11):
        box(0, 4.84, 3.758+j*.192, 8.88-.823*j, 2.899, .195, pick([oak, 'b96338']))
    for i in [-1, 1]:
        with group(i*2.286, 5.69, 4.724, roll=i*.431):
            box(0, 0, 0, 5.172, 6.54, .344, trim, .119)
            box(0, -3.285, -.02, 5.195, .141, .319, red, .065)
            box(0, -3.374, -.045, 5.178, .095, .058, gold)
            box(0, 0, .304, 5.231, 6.75, .442, snow, .215)
            for j in range(18):
                ball(rand(-2.3,2.3),rand(-2.92,3),.49,rand(.134,.365),snow,rand(.142,.434),rand(.048,.094))
            for j in range(19):
                x = (j-9)*.269
                ball(x, -3.302, .206, .206, snow, .215, rand(.132,.266))
                ball(x, -3.388, -.176, .055, bulb)
                if j % 4 == 0:
                    light(x, -3.49, -.25, 4.8)
    box(0, 5.69, 6.094, .886, 6.77, .429, snow, .2)
    for j in range(6):
        box(2.99, 5.303, 4.599+j*.272, .772, .74, .259, brick, .047)
    box(2.99, 5.303, 6.06, .916, .9, .211, wood)
    box(2.99, 5.303, 6.235, .963, .956, .219, snow, .108)
    box(2.99, 5.303, 6.346, .515, .514, .024, dark)

def sign():
    for i in [-1,1]:
        line([(i*1.324, 2.43, 5.19), (i*1.324, 1.87, 4.504)], .046, metal)
    # Parallel to the image plane. Text center (0, 4.7), usable rectangle 2.70 x .74.
    a = radians(27)
    with group(0, 1.855, (4.7-1.855*sin(a))/cos(a), tilt=-a):
        box(0, 0, 0, 3.617, .239, 1.166, wood, .112)
        box(0, -.139, 0, 3.565, .18, 1.126, gold, .089)
        box(0, -.244, 0, 3.404, .127, .968, '981126', .061)
        for i in [-1,1]:
            star(i*1.493, -.325, 0, .127, 'ffce5b:1')
            ball(i*1.17, -.117, .538, .548, snow, .104, .067)
        tube(0, .13, .89, .579, .157, paint, rot=(pi/2,0,0))
        tube(0, .041, .89, .508, .093, gold, rot=(pi/2,0,0))
        tube(0, -.022, .89, .46, .071, trim, rot=(pi/2,0,0))
        envelope(0, -.109, .91, 1.009)
        for i in [-1, 1]:
            for j in range(3):
                box(i*(.641+.047*j), .132, .741+.137*j, .495+j*.094, .102, .094, gold)
        light(0, -1.91, .69, 34, 'ffeac2', 1.2)

def facade():
    box(0, 6.028, 1.817, 8.545, 5.239, 3.716, wood)
    for j in range(13):
        box(0, 3.42, .144+j*.282, 8.61, .25, .279, pick([oak,'cf8144','da8a58']))
    for i in [-1,1]:
        for x in [1.26, 4.078]:
            box(i*x, 3.252, 1.909, .256, .358, 3.836, trim)
            for z in [.329, 3.233]:
                box(i*x, 3.252, z, .305, .41, .136, gold)
        bay(i*2.711)
        for j in range(25):
            x = i*(1.29+j*.124)
            z = 3.852-.354*sin(j*pi/24)
            ball(x, 2.494, z, .167, pick([fir,green]), .182, rand(.16,.216))
            if j%3 == 1: ball(x, 2.316, z, .101, pick([red,gold]))
        bow(3.025*i, 2.244, 3.55, 1.193)
    entrance()
    roof()
    sign()

def surroundings():
    box(0,0,-.319,46,48,.632,snow)
    for j in range(23):
        pine(rand(-13,13), rand(12,17), rand(1.15,2.136))
    for i in [-1,1]:
        cabin(i*6.881, 10.014, -i*.296, 1.16)
        cabin(i*11.444, 8.769, -i*.426, .935)
        pine(i*4.411, 7, 1.52)
        pine(i*5.61, 4.73, .846, True)
        pine(i*9.115, 4.312, 1.552)
        pine(i*11.663, 2.817, 1.641)
        fence(i*7.48-2, 3.451, 0, 11)
        lamp(i*7.64, 3.047, 1.161)
        light(i*7.64, 1.937, 1.239, 128, 'ff9f32', .905)
        light(i*5.421, 1.06, 1.1, 58, 'ffb562', 1.053)
        stringlights((i*4.49,2.52,3.78),(i*7.64,3.067,3.21),.543,12)
        for j in range(5):
            bush(i*(7.986+j), 3.09, rand(.71,1.05))
        bush(i*4.08, 3.13, .804)
        bush(i*3.405, 3.07, .545)
        candy(i*4.401, 3.129, 1.206, 0 if i>0 else pi)
        present(i*1.556, 2.753, .019, .605, trim, gold, .207*i)
        present(i*2.064, 2.753, .006, .434, green, cream, -.15*i)
        for j in range(65):
            x, y = rand(1.547,12)*i, rand(-9,3)
            ball(x,y,0,rand(.058,.305),snow,rand(.05,.304),rand(.033,.084))
        for j in range(4):
            pine(i*(9.1-j*1.8), -10.12-j*.71, rand(.78,1.123))
        for j in range(5):
            bush(i*(2.296+j), -7.619, rand(.817,1.211))
    for j in range(31):
        y=2.217-j*.427
        for i in range(-2,3):
            x=(i+.5*(j%2))*.579+.219*sin(y*.761)
            if abs(x)>1+rand(-.358,.429): continue
            box(x,y,rand(-.096,-.063),.577,.428,.257,pick(['d1ad95','e1c6af','e1bc9a']),.122,(0,0,rand(-.124,.124)))
    for i in range(60):
        x,y = rand(-1.412,1.412),rand(-9,2.32)
        ball(x,y,.015,rand(.057,.226),snow,rand(.061,.226),.036)

bg.inputs[0].default_value=(.323,.412,.926,1)
light(-5,-4,9,1.204,'ffe5d0',.356,'SUN',(.579,-.514,0))
light(1,-4,9,319,'fff0db',7,'AREA')
facade()
surroundings()
camera(0,2,24,14,120 if quality=='final' else 48)
s.cycles.samples=8 if quality=='final' else 3
s.render.film_transparent=False
save('xpost')
