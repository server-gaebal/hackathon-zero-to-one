"""blender -b --factory-startup -t 4 -P scripts/village/snowfield.py -- snowfield final ../tmp/art"""
from pathlib import Path

shared = Path(__file__).with_name('render.py')
exec(compile(shared.read_text(), str(shared), 'exec'))

mint = '159889'
berry = 'de2843'
peach = 'fa8873'
ice = 'b1e9ff'
navy = '20435c'


def textured(color, scale, strength):
    material = mat(color)
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    noise = nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = scale
    noise.inputs['Detail'].default_value = 2
    bump = nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = strength
    bump.inputs['Distance'].default_value = .012
    links.new(noise.outputs['Fac'], bump.inputs['Height'])
    links.new(bump.outputs['Normal'], nodes['Principled BSDF'].inputs['Normal'])
    return color


# Distinct materials keep the grain off the surrounding field and buildings.
powder = textured('f2fbff', 78, .32)
fleece = textured('fff4df', 42, .48)
textured(berry, 58, .32)
textured(mint, 58, .32)


def holly(x, y, z, size):
    with group(x, y, z, k=size):
        for side in (-1, 1):
            ball(.098*side, 0, .051, .121, green, .037, .065, (0, -.52*side, 0))
        for dx, dz in [(-.043, .02), (.044, .033), (0, -.04)]:
            ball(dx, -.05, dz, .051, red)
            ball(dx-.014, -.095, dz+.019, .011, white)


def snow_pal(x, y, turn, size, scarf, hat, expression=None, hat_color=None, tall=False):
    hat_color = hat_color or scarf
    expression = expression or ('smile' if hat == 'muffs' else 'joy')
    if tall:
        with group(x, y, az=turn, k=size):
            ball(0, 0, .08, 1.12, powder, .92, .16)
            ball(0, 0, .794, 1.025, powder, .907, .89)
            for j in range(-2, 3):
                a = j*.285
                with group(1.033*sin(a), -.918*cos(a), .831-.105*cos(a*3), az=a, tilt=.13):
                    star(0, 0, 0, .106 if j == 0 else .077, gold if j%2 == 0 else scarf)
    with group(x, y, z=1.28*size if tall else 0, az=turn, k=size):
        if not tall:
            ball(0, 0, .08, .88, powder, .75, .16)
        ball(0, 0, .656, .762, powder, .685, .737)
        accent = {berry: 'ff6664', navy: '85abde'}.get(scarf, '50c8b5')
        for side in (-1, 1):
            high = .21 if side * turn < 0 else -.13
            line([(.53*side, 0, .77), (.886*side, 0, 1.007), (1.092*side, 0, 1.225+high)], .046, wood)
            with group(1.108*side, 0, 1.264+high, roll=.61*side):
                tube(0, 0, -.097, .133, .113, cream)
                ball(0, 0, .077, .145, scarf, .122, .192)
                tube(0, 0, -.082, .136, .026, accent)
                star(0, -.12, .085, .067, cream)
                ball(-side*.13, -.033, .056, .07, scarf, .071, .109)
        for j, z in enumerate([.423, .683, .948]):
            # Carved wooden buttons with a raised brass rim and cross stitching.
            with group(0, -.67+.054*abs(j-1), z, tilt=(1-j)*.32):
                ball(0, 0, 0, .083, gold, .054, .083)
                ball(0, -.027, 0, .069, dark, .046, .069)
                for side in (-1, 1):
                    line([(-.023, -.073, side*.023), (.023, -.073, -side*.023)], .0075, cream)
        ball(0, 0, 1.22, .698, scarf, .643, .18)
        ball(0, -.04, 1.138, .684, scarf, .63, .12)
        # The stitches follow the rounded scarf, including its receding sides.
        for j in range(-11, 12):
            a = j*.128
            with group(.687*sin(a), -.634*cos(a), 1.227, az=a):
                for side in (-1, 1):
                    line([(0, -.017, -.046), (.037*side, -.017, .016)], .012, cream if j%3==0 else accent)
        with group(-.324, -.635, 1.137, az=-.38):
            ball(0, 0, 0, .113, gold)
            ball(0, -.104, -.005, .031, dark, .012, .031)
            line([(0, -.101, 0), (0, -.079, -.082)], .009, dark)
            bow(0, 0, .112, .45, berry if scarf == mint else green)
        with group(.327, -.651, .965, roll=-.253):
            box(0, 0, 0, .249, .102, .606, scarf, .05)
            for j in range(9):
                x = (j-4)*.025
                line([(x, -.049, -.23), (x, -.049, .21)], .0055, accent)
            star(0, -.064, .012, .079, cream)
            for z in [-.137, -.214]:
                box(0, -.053, z, .251, .016, .039, cream)
            for j in range(5):
                tube((j-2)*.045, 0, -.33, .022, .104, scarf)
        with group(z=1.715, tilt=-.32, roll=turn*.374):
            ball(0, 0, 0, .63, powder, .596, .563)
            for side in (-1, 1):
                if expression == 'laugh' or (expression == 'wink' and side == 1):
                    line([(.176*side+.021*j, -.593+.007*j*side, .039-.006*j*j)
                          for j in range(-3, 4)], .019, black)
                else:
                    ball(.176*side, -.57, .034, .057, black, .047, .076)
                    ball(.193*side, -.613, .013, .009, cream)
                    if hat == 'muffs':
                        line([(.21*side,-.59,.065),(.25*side,-.573,.091)],.012,dark)
                    ball(.159*side, -.604, .061, .012, white)
                ball(.336*side, -.483, -.071, .103, peach, .047, .063)
                for j in (-1, 0, 1):
                    ball((.337+j*.034)*side, -.529, -.069+.015*(j%2), .009, cream)
            tube(0, -.697, -.026, .078, .314, 'ff7924', .018, rot=(pi/2, 0, 0))
            if expression in ('smile', 'wink'):
                line([(.036*j, -.566, -.158+.008*j*j) for j in range(-3, 4)], .018, dark)
            else:
                ball(0, -.555, -.149, .091, dark, .029, .069)
                ball(0, -.577, -.179, .054, peach, .012, .027)
            if hat == 'muffs':
                line([(.636*cos(j*pi/28), 0, .623*sin(j*pi/28)) for j in range(29)], .053, navy)
                for side in (-1, 1):
                    ball(side*.62, 0, .008, .159, cream, .236, .262)
                    ball(side*.706, -.023, .02, .124, hat_color, .211, .204)
                    for j in range(16):
                        a = tau*j/16
                        ball(side*.639, .195*cos(a), .012+.218*sin(a), .064, fleece)
                bow(.417, -.365, .371, .69, berry)
                star(.417, -.439, .375, .076, gold)
            elif hat == 'top':
                with group(-.045, 0, .486, roll=-.15):
                    tube(0, 0, -.042, .613, .09, navy, bev=.04, n=56)
                    tube(0, 0, .228, .384, .48, navy, .442, n=56)
                    tube(0, 0, .083, .409, .147, berry, .425, n=56)
                    tube(0, 0, .16, .429, .022, gold, n=56)
                    ball(0, 0, .467, .44, powder, .44, .073)
                    holly(.173, -.404, .102, .83)
            else:
                with group(.041, 0, .445, roll=.13):
                    ball(0, 0, .066, .534, hat_color, .496, .383)
                    tube(0, 0, -.048, .579, .174, cream, .564, bev=.065, n=48)
                    for j in range(34):
                        a = tau*j/34
                        ball(.568*sin(a), .568*cos(a), -.054, .04, cream, .041, .083)
                    for j in range(40):
                        a = tau*j/40
                        line([(.531*sin(a)*cos(t), -.494*cos(a)*cos(t), .066+.382*sin(t))
                              for t in [i*.095 for i in range(15)]], .009, 'ff6664' if hat_color == berry else accent)
                    ball(0, 0, .475, .15, fleece)
                    for j in range(16):
                        a = tau*j/16
                        ball(.116*sin(a), .11*cos(a), .48+.049*sin(3*a), .061, fleece)
                    for side in (-1, 1):
                        for j in (1, 2, 3):
                            a = side*j*.355
                            with group(.537*sin(a), -.504*cos(a), .171, az=a, tilt=-.12):
                                star(0, 0, 0, .056, cream)
                    star(0, -.523, .173, .13, gold)
                    holly(-.363, -.445, -.021, .72)


def lantern_house():
    # Ice-brick dome and a warm arched entrance, set back from the snowmen.
    with group(0, 9.5):
        ball(0, 0, .035, 2.89, ice, 2.89, 2.89)
        for j, n in enumerate([30, 29, 27, 23, 17, 10]):
            a = (j+.5)*pi/13
            r = 2.89*cos(a)
            for i in range(n):
                with group(az=(i+.5*(j%2))*tau/n):
                    box(0, -r, 2.89*sin(a), tau*r/n-.01, .31, .681, pick([snow, 'd7f2fc', 'd0ebfc']), .079, (-a, 0, 0))
        ball(0, 0, 2.919, .642, snow, .642, .185)
        with group(y=-2.916):
            box(0, 0, .54, 1.674, 1.031, 1.128, wood)
            tube(0, 0, 1.071, .836, 1.031, wood, rot=(pi/2, 0, 0))
            box(0, -.514, .537, 1.448, .064, 1.09, glow)
            tube(0, -.514, 1.08, .724, .064, glow, rot=(pi/2, 0, 0))
            for j in range(9):
                a = pi*(j+.5)/9
                box(.977*cos(a), -.063, 1.08+.977*sin(a), .393, 1.255, .327, snow, .082, (0, pi/2-a, 0))
            for side in [-1, 1]:
                for j in range(3):
                    box(.97*side, -.063, .18+.36*j, .396, 1.254, .358, snow, .064)
                box(.334*side, -.554, .83, .066, .07, 1.657, oak)
            box(0, -.551, 1.085, 1.45, .07, .068, oak)
            wreath(0, -.614, .983, .873)
            light(0, -1.195, 1.042, 103, 'ff953b', .74)
        for side in (-1, 1):
            with group(az=side*.689):
                tube(0, -2.811, .966, .47, .293, navy, rot=(pi/2, 0, 0))
                tube(0, -2.963, .966, .382, .044, glow, rot=(pi/2, 0, 0))
                box(0, -2.997, .966, .071, .069, .761, oak)
                box(0, -2.997, .966, .761, .069, .071, oak)
        tube(0, 0, 3.251, .042, .493, gold)
        star(0, 0, 3.624, .497, 'ffca49:3')
        light(0, -.415, 3.55, 41)


box(0, 0, -.33, 45, 44, .656, snow)
bg.inputs[0].default_value = (.151, .226, .621, 1)
light(-4, 0, 8, 1.18, '95b6ff', .38, 'SUN', (.225, -.67, 0))
light(0, -4, 6, 346, 'ffe5ce', 5, 'AREA', (.545, 0, 0))
for j in range(21):
    pine(-15+j*1.54, rand(12.66, 16), rand(1.434, 2.214))
lantern_house()
snow_pal(-1.67, 3.934, .268, 1.164, berry, 'beanie')
snow_pal(1.652, 3.867, -.302, 1.063, mint, 'muffs')
for i in (-1, 1):
    cabin(i*7.128, 8.877, -.272*i, .913)
    pine(i*3.951, 7.764, .914, True)
    for x, y, k in [(10.31, 6.7, 1.49), (8.83, 2.59, 1.31), (11.2, .58, 1.72),
                    (10.03, -4.87, 1.54), (7.84, -7.9, 1.42), (5.64, -9.11, 1.24),
                    (3.389, -11.67, 1.236), (1.036, -13.65, 1.167)]:
        pine(x*i, y, k)
    fence(i*6.51-2.33, 5.426, 0, 13)
    for j in range(4):
        bush(i*(4.433+j), 5.003, rand(.77, 1.113))
    lamp(i*3.867, 3.688, 1.086)
    lamp(i*5.968, -6.367, .946)
    with group(i*5.475, 3.593, az=-.211*i, k=1.062):
        snowman(0, 0)
    snow_pal(i*7.158, 3.452, -.44*i, .704, 'dd7957' if i < 0 else navy, 'beanie')
    for x, y, k in [(3.194, 3.616, .512), (3.543, 3.273, .363), (4.446, 3.744, .54)]:
        present(i*x, y, .024, k, pick([red, green, cream]), gold, rand(-.27, .27))
    for j in range(4):
        bush(i*(4.031+j), -6.33, rand(.88, 1.14))
    candy(4.49*i, -6.74, 1.23, .24 if i<0 else 2.87)
    tube(i*4.244, 5.62, 2.892, .071, 5.786, wood)
    ball(i*4.244, 5.62, 5.805, .153, gold)
    stringlights((i*4.244, 5.62, 5.684), (i*10.7, 2.451, 4.328), 1.161, 20)
    for j in range(12):
        ball(i*(2.936+.162*j+.137*(-1)**j), 2.642-.633*j, .004, .087, 'c1cee6', .156, .012, (0, 0, -.216*i))
stringlights((-4.244, 5.62, 5.684), (4.244, 5.62, 5.684), 1.347, 30)
for j in range(230):
    x, y = rand(-13, 13), rand(-11, 8)
    if abs(x) < 7.98 and -4.87 < y < 3.256:
        continue
    ball(x, y, -.031, rand(.093, .636), snow, rand(.111, .563), rand(.052, .223))

camera(0, 2, 24, 14, 120)
s.render.film_transparent = False
s.render.image_settings.color_mode = 'RGB'
s.cycles.samples = 7
save('snowfield')
