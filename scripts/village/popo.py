"""blender -b --factory-startup -t 4 -P scripts/village/popo.py -- popo final ../tmp/art"""
from pathlib import Path

source = Path(__file__).with_name('snowfield.py')
exec(compile(source.read_text().split('def lantern_house():')[0], str(source), 'exec'))

bg.inputs[0].default_value = (.21, .28, .63, 1)
light(-4, 0, 8, 1.18, '95b6ff', .38, 'SUN', (.225, -.67, 0))
light(-2, -4, 4, 342, 'ffe5ce', 4, 'AREA', (.732, -.27, 0))
light(2, .77, 2.82, 113, 'ffb964', 1.2)
tall = part == 'wardrobe3'
if tall:
    camera(0, 1.82, 4.55, 4.55, 186, 20)
else:
    camera(0, 1.23, 3.3, 3.3, 256)
s.cycles.samples = 9
if part in ('wardrobe', 'wardrobe3'):
    prefix = 'popo3' if tall else 'popo'
    # Render only offline. The client fetches one transparent sprite per chosen outfit.
    fixed = set(s.objects)
    for hat in ['beanie', 'muffs', 'top']:
        for color, scarf in [('red', berry), ('mint', mint), ('blue', navy)]:
            for expression in ['joy', 'smile', 'wink', 'laugh']:
                if not tall and (hat, color, expression) == ('beanie', 'red', 'joy'):
                    continue  # Existing popo.webp is the default.
                snow_pal(0, 0, .08, 1, scarf, hat, expression, mint if hat == 'muffs' else berry, tall)
                save(f'{prefix}-{hat}-{color}-{expression}')
                for item in set(s.objects) - fixed:
                    b.data.objects.remove(item, do_unlink=True)
else:
    snow_pal(0, 0, .08, 1, berry, 'beanie')
    save('popo')
