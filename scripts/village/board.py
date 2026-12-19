"""Reusable carved and snow-covered display stand for 6.6 x 3.25 artwork."""
from pathlib import Path
shared = Path(__file__).with_name('render.py')
exec(compile(shared.read_text(), str(shared), 'exec'))
s.cycles.samples = 14
for i in (-1,1):
    box(2.38*i,.24,-1.47,.48,.5,3.05,wood,.07)
    box(2.38*i,-.014,-2.52,.31,.022,1,oak,.015)
    box(2.38*i,0,-2.92,.72,.72,.3,metal,.07)
    ball(2.38*i,-.24,-3,.53,snow,.38,.129)
    ball(2.38*i-.42,-.24,-3.03,.274,snow,.22,.08)
box(0,.16,0,7.46,.54,4.13,wood,.23)
box(0,-.08,0,7.36,.31,4.02,oak,.15)
box(0,-.22,0,6.88,.14,3.48,gold,.065)
box(0,-.27,0,6.67,.14,3.31,dark,.05)
for i in (-1,1):
    for j in range(6):
        ball(3.54*i,-.267,-1.58+.61*j,.078,bulb)
    for j in range(4):
        ball((1.19+j*.628)*i,-.25,-1.82,.074,gold)
box(0,-.36,-1.931,1.7,.15,.585,dark,.06)
box(0,-.42,-1.931,1.61,.15,.49,wood,.065)
box(0,-.02,2.016,7.65,.77,.32,snow,.154)
for n in range(30):
    ball(-3.60+n*.246,-.24,2.02,rand(.22,.36),snow,.22,rand(.12,.225))
for x in (-3.19,-2.95,1.98,3.3):
    ball(x,-.357,1.88,.126,snow,.11,rand(.23,.31))
for j in range(5):
    x=2.73+j*.23
    ball(x,-.47,1.974,.284,fir,.089,.134,(0,(-.5 if j<2 else .5),0))
bow(3.31,-.61,1.879,1.31)
light(-2,-4,4,490,'ffead5',5,'AREA',(radians(46),0,0))
light(4,-4,-1,115,'ffce93',3)
camera(0,-.375,8,5.6,124,0)
save('ad-stand')
