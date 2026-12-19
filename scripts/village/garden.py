"""blender -b --factory-startup -t 4 -P scripts/village/garden.py -- garden final ../tmp/garden"""
from pathlib import Path

shared = Path(__file__).with_name('render.py')
exec(compile(shared.read_text(), str(shared), 'exec'))

petals = ['fd5a86', 'ef2950', 'ffc8bf', 'f881a7', 'ffdfb3']
rose = 'af3456'
honey = 'ffb35a:5'
blush = 'ff6a84:4'


def flower(x, y, z, k):
    with group(x, y, z, k=k, tilt=rand(-.61, -.22), roll=rand(-.77, .77)):
        c = pick(petals)
        for j in range(5):
            a = tau*j/5
            ball(.084*sin(a), 0, .084*cos(a), .075, c, .073, .109, (0, a, 0))
        ball(0, -.068, 0, .073, 'ffbe4a:0.6')


def lantern(x, y, z, k, color):
    with group(x, y, z, k=k):
        ball(0, 0, 0, .267, color, .267, .36)
        for j in range(-3, 4):
            tube(0, 0, j*.074, .272*(1-(j*.074/.36)**2)**.5, .012, gold)
        for sign in [-1, 1]:
            tube(0, 0, sign*.326, .151, .083, wood)
            tube(0, 0, sign*.285, .171, .031, gold)
        tube(0, 0, -.449, .03, .225, red)
        ball(0, 0, -.567, .058, gold)
        light(0, -.201, -.19, 15, 'ff8348', .28)


def gate(side):
    # Each half of the double-lobed trellis follows two cubic Bezier arcs.
    def at(t):
        if t < .5:
            points = [(1.04, .1), (1.025, 1.32), (2.19, 1.894), (2.19, 3.488)]
            a = 2*t
        else:
            points = [(2.19, 3.488), (2.19, 5.08), (.727, 5.301), (0, 4.116)]
            a = 2*t-1
        coeff = [(1-a)**3, 3*a*(1-a)**2, 3*a*a*(1-a), a**3]
        x, z = [sum(c*v for c, v in zip(coeff, coords)) for coords in zip(*points)]
        return x*side, 4, z

    line([at(j/100) for j in range(101)], .191, fir)
    line([(x, y-.245, z) for x, y, z in (at(j/100) for j in range(101))], .019, gold)
    for j in range(37):
        x, y, z = at(j/37)
        ball(x, y, z, .285, pick([green, fir, '297a57']), .235, .297)
        ball(x, y-.267, z, .054, bulb)
        if j % 5 == 0:
            light(x, y-.434, z, 10, 'ff9a43')
        if j % 2 == 0:
            flower(x+.152*side*cos(j*.082), y-.244, z+.129, rand(.8, 1.156))
        if j % 3 == 0:
            ball(x-side*.144, y-.233, z-.096, .101, pick([red, gold, 'ffbbae']))
        if 21 <= j <= 33:
            ball(x, y, z+.231, .275, snow, .261, .116)
    for z, r, h, c in [(.121, .479, .236, rose), (.413, .378, .456, cream), (.664, .438, .097, gold)]:
        tube(side*1.04, 4, z, r, h, c, n=8)
    bow(side*1.04, 3.592, .496, .852, rose)


def pair(side):
    with group(4.6*side, 3.69, az=-side*.226):
        for j in range(3):
            box(0, .237, .725+j*.214, 2.638, .161, .191, oak)
            box(0, .195-j*.225, .571, 2.668, .216, .124, wood)
        box(0, .224, 1.278, 2.716, .254, .121, snow)
        for i in [-1, 1]:
            box(i*1.105, .238, .626, .108, .133, 1.238, metal)
            box(i*1.105, -.262, .317, .118, .131, .626, metal)
            box(i*1.105, 0, .82, .166, .753, .112, metal)
            with group(.304*i, -.114, .68, az=-i*.61):
                c = '6198c3' if i == 1 else 'f48384'
                ball(0, 0, .243, .267, c, .251, .237)
                ball(0, -.091, .394, .221, c)
                ball(0, -.195, .229, .184, cream, .092, .17)
                for d in [-1, 1]:
                    ball(.092*d, -.284, .427, .033, black)
                    ball(.217*d, .032, .254, .092, c, .228, .159, (.42, 0, 0))
                    ball(.09*d, -.124, .027, .067, gold, .105, .043)
                tube(0, -.351, .366, .065, .153, gold, .009, (pi/2, 0, 0))
    light(side*4.6, 2.577, 2.066, 53, 'ffd58d', .947)


def hedge(x, y, k):
    with group(x, y, k=k):
        ball(0, 0, .444, .799, fir, .763, .684)
        ball(0, 0, .846, .774, snow, .748, .417)
        for i in range(3):
            flower(.322*(i-1), -.685, rand(.531, .78), rand(.77, 1.14))


bg.inputs[0].default_value = (.173, .127, .424, 1)
box(0, 0, -.33, 44, 44, .656, snow)
light(-4, 0, 8, 1.13, 'aec4ff', .38, 'SUN', (.331, -.62, 0))
light(0, -5, 6, 313, 'ffdad5', 5, 'AREA', (.486, 0, 0))
light(0, 2.713, 3.42, 136, 'ff7595', 1.59)
for j in range(23):
    pine(j*1.381-15, rand(12, 15), rand(1.461, 2.2))
for j in range(-12, 22):
    y = j*.487
    for n in range(-3, 4):
        x = .629*(n+.5*(j%2))+.532*sin(y*.63)
        if abs(x) > (.956 if y>2 else 1.51) or rand(0, 1)<.127:
            continue
        box(x, y, -.084, .607, .468, .239, pick(['e6bdc0','f2d4c8','f2cfb6']), .123, (0, 0, rand(-.08, .08)))
for side in (-1, 1):
    gate(side)
    pair(side)
    for j in range(7):
        hedge(side*(3.103+j*.955), 5.432, rand(.979, 1.248))
    for j in range(5):
        hedge(side*(1.338+j*.161), 6.6+j*1.007, .711)
        hedge(side*(3.434+j*.939), -6.813+j*.258, .908)
    cabin(side*7.524, 9.499, -side*.38, .937)
    for x, y, k in [(3.773, 8.97, 1.651), (5.16, 10.316, 1.3), (10.223, 5.5, 1.742),
                    (9.14, 2.377, 1.356), (11.244, -.591, 1.76), (10.416, -4.618, 1.449),
                    (7.882, -7.42, 1.348), (5.39, -9.857, 1.202), (2.956, -11.746, 1.193),
                    (1.026, -13.643, 1.131)]:
        pine(x*side, y, k)
    lamp(6.811*side, 3.769, 1.173)
    lamp(1.044*side, 9.228, .707)
    for j in range(3):
        x, y = 2.607+.273*j, 3.511+.265*j
        hedge(x*side, y, .541)
        hedge((x+3.325)*side, y, .647)
    for j in range(4):
        lantern(side*(2.036+.855*j), -6.244, .66, .836, honey if j%2 else blush)
    a = (side*2.305, 4.027, 4.016)
    d = (side*8.899, 4.277, 5.678)
    stringlights(a, d, 1.201, 25)
    stringlights(d, (side*12.5, .81, 4.16), .884, 15)
    for j in range(5):
        t = .146+j*.177
        x, y, z = Vector(a).lerp(Vector(d), t)
        z -= 4*t*(1-t)*1.201
        line([(x, y, z), (x, y, z-.602)], .015, gold)
        lantern(x, y, z-.922, 1.024 if j%2 else .831, blush if j%2 else honey)
    for j in range(4):
        light(side*(1.56+j*.786), -5.195, .616, 21, 'ff6893')
    for j in range(3):
        with group(side*(1.307+.334*j), 3.894+.416*j, k=.92):
            for i in range(5):
                flower(rand(-.378,.378), rand(-.224,.361), rand(.133,.376), rand(.81,1.163))

stringlights((-3.74, 9.02, 5.562), (3.74, 9.02, 5.562), .968, 26)
bow(0, 3.68, 4.195, 1.573, red)
line([(0, 3.666, 4.057), (0, 3.666, 3.534)], .018, gold)
lantern(0, 3.666, 3.221, .957, honey)
for j in range(176):
    x, y = rand(-9, 9), rand(-6, 6)
    if abs(x) > 7.7 or y > 3.63 or y < -5.417:
        ball(x, y, -.02, rand(.16, .582), snow, rand(.142, .622), rand(.068, .231))
    elif abs(x) > 1 and j%2 == 0:
        ball(x, y, .013, .051, pick(petals), .096, .022, (0, 0, rand(-2, 2)))
camera(0, 2, 24, 14, 120)
s.render.film_transparent = False
s.render.image_settings.color_mode = 'RGB'
s.cycles.samples = 7
save('garden')
