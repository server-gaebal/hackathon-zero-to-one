"""blender -b --factory-startup -t 4 -P scripts/village/popo.py -- popo final ../tmp/art"""
from pathlib import Path

source = Path(__file__).with_name('snowfield.py')
exec(compile(source.read_text().split('def lantern_house():')[0], str(source), 'exec'))

bg.inputs[0].default_value = (.21, .28, .63, 1)
light(-4, 0, 8, 1.18, '95b6ff', .38, 'SUN', (.225, -.67, 0))
light(-2, -4, 4, 342, 'ffe5ce', 4, 'AREA', (.732, -.27, 0))
light(2, .77, 2.82, 113, 'ffb964', 1.2)
snow_pal(0, 0, .08, 1, berry, 'beanie')
camera(0, 1.23, 3.3, 3.3, 256)
s.cycles.samples = 9
save('popo')
