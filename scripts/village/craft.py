"""Construction-scale details for the maker. Loaded in the atlas studio by themes.py."""

def scroll(x,y,z,r,side=1,k='roof',wire=.027):
    cord([(x+side*r*(1-i/44)*cos(i*.19),y,z+r*(1-i/44)*sin(i*.19))
          for i in range(37)],k,wire)

def timber(t):
    # Deep eaves over a projecting balcony, with shaped balusters and knee braces.
    for side in (-1,1):
        for y in (-1.08,-.56,0,.56,1.08):
            box('wood',side*1.34,y,1.83,.225,.06,.074,side*.48)
        box('wood',side*.96,-1.21,1.57,.055,.06,.25,-side*.65)
        box('wood',side*.92,-1.37,1.94,.055,.052,.28)
        for i in range(4):
            x=side*(.45+.23*i)
            box('wood',x,-1.21,2.49-.51*abs(x),.035,.046,.145)
        for j in range(3):
            box('oak',side*.83,-1.3,.54+.069*j,.39,.028,.026,r=.012)
    box('wood',0,-1.23,1.69,1.16,.23,.068)
    box('cream',0,-1.465,1.7,1.17,.026,.022)
    box('oak',0,-1.42,2.06,.99,.078,.048)
    for j in range(-6,7):
        x=.145*j
        box('roof',x,-1.41,1.9,.044,.035,.16,r=.016)
        box('roof',x,-1.41,1.916,.065,.044,.065,.785,.014)
        t.bead('cream',(x,-1.46,1.916),.024)
    for j in range(3):
        box('coal',.93,.36,3.34+.074*j,.17,.2,.018,r=.013)
    for side in (-1,1):
        disc('coal',.93+side*.12,.36,3.405,.023,.113)
    box('roof',.93,.36,3.51,.27,.29,.047)
    front('glow',0,-1.06,2.37,.225,.066)
    hoop('wood',(0,-1.14,2.37),.235,.041,True)
    for a in (0,math.pi/2):
        box('oak',0,-1.16,2.37,.018,.018,.21,a,.01)

def clockwork(t):
    for i in range(60):
        a=i*tau/60
        r=.333 if i%5==0 else .378
        box('coal',r*sin(a),-.661,1.97+r*cos(a),.016 if i%5==0 else .007,
            .009,.054 if i%5==0 else .017,a,.004)
    hoop('coal',(0,-.657,1.97),.401,.016,True)
    hoop('gold',(0,-.66,1.97),.269,.009,True)
    for sign in (-1,1):
        x=sign*.58
        for z in (.62,1.38,1.54,2.36,2.5):
            box('cream',x,-.451,z,.099,.095,.038,r=.014)
        for j in range(5):
            box('oak',sign*.49,-.415,.72+j*.123,.14,.022,.013,r=.007)
        box('roof',sign*.33,-.57,.92,.054,.069,.369)
        scroll(sign*.407,-.533,1.19,.117,sign,'gold',.019)
        for j in range(3):
            box('oak',sign*.68,-.114+j*.274,1.948,.035,.103,.31)
            box('glow',sign*.716,-.114+j*.274,1.948,.019,.064,.254)
    for i in range(3):
        box('cream',0,-.69-i*.173,.48-i*.107,.46+i*.071,.132,.061)
    for i in range(8):
        a=tau*i/8
        x,y=.846*cos(a),.18+.846*sin(a)
        disc('roof',x,y,2.598,.079,.104)
        shape('gold',(x,y,2.827),(.104,.104,.18),'cone')
        t.bead('gold',(x,y,3.01),.036)

def engine(t):
    # Brass boiler bands, steam dome, feed pipe, eccentric rods and buffer beam.
    for x in (.19,.49,.82,1.18):
        shape('gold',(x,-.3,1.13),(.528,.528,.028),'cyl',.01,(0,math.pi/2,0))
    disc('gold',.381,-.3,1.704,.168,.146)
    t.bead('gold',(.381,-.3,1.841),(.17,.17,.093))
    for z in (1.68,1.988,2.194):disc('gold',.98,-.3,z,.239,.033)
    for z in (1.02,1.28):
        cord([(-.143,-.834,z),(1.29,-.834,z),(1.46,-.701,z-.174)],'gold',.027)
    for i in range(9):
        x=-1.38+.175*i
        box('roof',x,-.309,2.268,.029,.726,.026,r=.017)
    for x in (-1,-.34,.38,1.04):
        for i in range(8):
            a=tau*i/8
            box('accent',x+.185*sin(a),-1.089,.51+.185*cos(a),.022,.016,.121,a,.011)
        front('gold',x,-1.146,.389,.067,.041)
    box('oak',0,-1.155,.389,1.04,.028,.03)
    box('accent',1.539,-.32,.643,.105,.698,.092)
    for j in range(7):
        box('coal',1.728,-.912+j*.198,.42,.052,.032,.268,-.63)
    box('gold',1.885,-.32,.21,.049,.69,.048)
    for x in (-1.32,-.067):
        box('gold',x,-.91,1.38,.023,.034,.54)
    box('wood',-.69,-.933,1.025,.44,.044,.139)
    box('cream',-.69,-.984,1.025,.382,.018,.088)
    for j in (-1,0,1):
        box('berry',-.69+j*.136,-1.01,1.025,.035,.01,.035,.785,.01)

def mailbox(t):
    for z in (.146,.262,.353):
        box('coal' if z<.2 else 'gold',0,0,z,1.169,.715,.05,r=.04)
    for x in (-.803,.803):
        for z in (.79,1.51):
            disc('gold',x,-.795,z,.057,.127)
        box('gold',x,-.794,2.162,.035,.1,.133)
    box('roof',0,-.785,1.814,.456,.044,.145)
    box('cream',0,-.835,1.814,.423,.013,.108)
    for i in range(3):
        for side in (-1,1):
            box('wood',side*.198,-.852,1.75+i*.067,.132,.007,.011,r=.004)
    for j in range(3):
        box('wood',.49,-.872,1.025+.065*j,.119,.013,.008,r=.005)
    for x in (-.7,.7):
        scroll(x,-.747,2.51,.132,1 if x>0 else -1,'gold',.019)
    box('accent',1.176,-.16,2.044,.041,.046,.643)
    box('gold',1.176,-.16,2.7,.055,.064,.039)
    box('accent',1.369,-.16,2.493,.184,.043,.126)
    front('gold',1.355,-.209,2.496,.062,.014)

def pergola(t):
    for j in range(-4,5):
        box('wood',j*.351,.46,2.593,.071,.568,.072)
        box('cream',j*.351,-.105,2.593,.055,.026,.046)
    for sign in (-1,1):
        x=sign*.99
        for y in (.14,.814):
            box('wood',x,y,1.119,.063,.061,1.023)
            box('oak',x-sign*.208,y,1.896,.058,.053,.343,-sign*.726)
            for z in (.197,.362,2.095):box('gold',x,y,z,.101,.104,.047)
        for i in range(5):
            box('oak',x,.476,.561+i*.289,.036,.328,.032)
        for i in range(14):
            a=i*2.39
            x=sign*(1.1+.15*sin(a))
            z=2.697+.036*i
            t.bead('leaf',(x,.44+.22*cos(a),z),(.235,.103,.069),(0,.44,a))
            if i%3==0:bloom(t,(x,.234,z),.096,'trim')

def artisan(t,name):
    builders={'cabin':timber,'common':clockwork,'post':engine,'xpost':mailbox,'garden':pergola}
    if name=="garden":paper_lights(t)
    if name in ("arch","festival"):festival_trim(t,name)
    if name in builders:builders[name](t)
    elif name in ("bench","lamp","fence"):street(t,name)
    elif name in ("rink","camp","snow"):outdoors(t,name)
    elif name in ("lantern","cocoa","sled"):gifts(t,name)

def street(t,name):
    if name=='bench':
        for side in (-1,1):
            x=1.19*side
            for j in range(2):
                y=-.349+.57*j
                scroll(side*.91,y,.362,.158,side,'roof',.038)
                box('roof',side*1.006,y,.075,.185,.118,.068)
            cord([(x,-.141+.151*(1-i/46)*cos(i*.19),.866+.15*(1-i/46)*sin(i*.19))
                  for i in range(39)],'gold',.029)
        box('wood',0,-.421,.56,1.354,.041,.052)
        for j in range(3):
            box('wood',0,.203,.765+j*.28,1.341,.012,.02,r=.007)
        box('roof',-.28,.165,1.157,.311,.031,.137)
        box('gold',-.28,.126,1.157,.275,.015,.101)
        for j in (-1,0,1): box('wood',-.28+j*.134,.101,1.157,.038,.015,.038,.785,.008)
    if name=='lamp':
        for j in range(8):
            a=j*tau/8
            cord([(.237*cos(a),.237*sin(a),1.359),(.05*cos(a),.05*sin(a),1.496)],'gold',.011)
            disc('coal',.085*cos(a),.085*sin(a),.291,.014,.087)
        disc('coal',0,0,.052,.184,.045)
        for side in (-1,1):
            scroll(side*.149,-.035,.765,.098,side,'coal',.019)
            cord([(0,0,.607),(side*.261,0,.759),(side*.261,0,.874)],'coal',.021)
            t.bead('gold',(side*.261,0,.886),.039)
            if side==1:
                box('roof',.267,.01,.637,.091,.022,.163)
                box('gold',.267,-.017,.653,.053,.01,.053,.785,.008)
    if name=='fence':
        for j in (-1,0,1):
            x=j*1.22
            box('gold',x,0,1.172,.17,.175,.027)
            box('wood',x,0,.106,.185,.187,.077)
            t.bead('gold',(x,0,1.381),.069)
        for sign in (-1,1):
            for i in range(4):
                x=sign*(.286+i*.215)
                z=.998+.111*abs(i-1.5)
                box('cream',x,.13,z/2,.077,.05,z/2)
                box('cream',x,.13,z,.058,.052,.058,.785,.009)
                for j in range(3):
                    t.bead('leaf',(x+.064*j,-.187,.123),(.049,.042,.156),(0,.74-j*.53,0))
                if not i%2:bloom(t,(x,-.203,.202),.062)

def outdoors(t,name):
    if name=='rink':
        if season=='winter':
            for i in range(3):
                for side in (-1,1):
                    cord([(-1.04+j*.058,.39*i-.63+.21*sin(j*.155+i*2)+side*.041,.262)
                          for j in range(36)],'snow',.009)
            for x in (-1.18,1.18):
                for j in range(3):
                    box('oak',x,.386+j*.184,.372,.343,.081,.044)
                for sign in (-1,1):disc('wood',x+sign*.294,.41,.253,.053,.224)
        else:
            for sign in (-1,1):
                for i in range(6):
                    x=sign*(1.24+.122*sin(i*4))
                    y=.22+i*.142
                    h=.61+.158*cos(i*3)+i*.054
                    cord([(x,y,.238),(x+.054*sign,y,h)],'leaf',.019)
                    t.bead('wood',(x+.058*sign,y,h),(.046,.044,.141),(0,sign*.091,0))
                    t.bead('lime',(x-.071*sign,y,.423),(.056,.03,.231),(0,-sign*.48,0))
            for x,y in [(-.82,.34),(.93,-.32),(-.46,-.72)]:
                for j in range(12):
                    a=tau*j/12
                    t.bead('petal',(x+.147*cos(a),y+.147*sin(a),.408),(.162,.066,.044),(0,-.54,a))
    if name=='camp':
        for j in range(7):
            a=tau*j/7
            x,y=1.134*cos(a),1.134*sin(a)
            for r,k,d in [(.134,'cream',0),(.092,'wood',.01),(.063,'oak',.02),(.027,'wood',.03)]:
                shape(k,(x+d*cos(a),y+d*sin(a),.781+d),(r,r,.012),'cyl',.005,(0,.86,a))
        for j in range(15):
            a=tau*j/15
            t.bead('coal',(1.305*cos(a),1.305*sin(a),.153),(.204,.293,.166+.034*cos(j)),(0,.194,a))
        for j in range(11):
            a=tau*j/11
            t.bead('glow',(.52*cos(a),.52*sin(a),1.217+.328*cos(j)),(.086,.068,.39),(0,.34,a))
    if name=='snow':
        if season=='winter':
            for sign in (-1,1):
                t.bead('red',(sign*1.399,-.103,1.884),(.089,.096,.131),(0,.446*sign,0))
                for j in range(3):
                    t.bead('cream',(sign*(1.282+.046*j),0,1.606+.034*j),(.031,.151,.138),(0,-.95*sign,0))
            for i in range(22):
                a=tau*i/22
                cord([(.631*cos(a)*sin(j*.105),.04+.631*sin(a)*sin(j*.105),2.83+.631*cos(j*.105))
                      for j in range(3,15)],'leaf',.026)
            for j in range(6):box('cream',.315+.055*j,-.879,1.121,.014,.038,.092,-.28,.011)
        else:
            for sign in (-1,1):
                for i in range(3):
                    cord([(.211*sign,-.743,1.46),(sign*.566,-.611,1.41+.061*i)],'wood',.011)
                t.bead('cream',(sign*.591,-.202,.622),(.102,.048,.123))
            for i in range(7):
                x=-.31+.094*i
                t.bead('cream',(x,-.62+.26*x*x,1.124),(.034,.026,.054),(0,.43,0))
            if season=='autumn':
                t.bead('trim',(.761,.117,.581),(.252,.209,.467),(0,.719,0))
                t.bead('cream',(1.023,.108,.894),(.203,.182,.232),(0,.719,0))

def gifts(t,name):
    if name=='lantern':
        disc('roof',0,0,2.525,.381,.097)
        disc('gold',0,0,2.638,.428,.035)
        for j in range(16):
            a=tau*j/16
            t.bead('coal',(.381*cos(a),.381*sin(a),2.544),(.017,.039,.065),(0,0,a))
        for sign in (-1,1):
            scroll(sign*.391,-.584,.736,.153,sign,'roof',.033)
            scroll(sign*.391,-.584,1.575,.153,sign,'roof',.033)
            cord([(sign*.594,0,1.789),(sign*.934,0,1.928),(sign*.934,0,2.282),
                  (sign*.634,0,2.679),(sign*.287,0,2.83)],'gold',.033)
            front('gold',sign*.589,-.592,1.813,.101,.043)
    if name=='cocoa':
        for z in (.641,1.351):hoop('gold',(-.12,0,z),.856,.023)
        for i in range(30):
            a=tau*i/30
            for sign in (-1,1):
                t.bead('cream',(-.12+.854*cos(a),.854*sin(a),1.28+.037*sign),(.029,.087,.019),(0,sign*.42,a+1.57))
        for j in (0,1):
            x=-.692+j*.144
            shape('oak',(x,.24,1.816),(.078,.082,.412),'cyl',.012,(0,-.242,0))
            disc('wood',x-.098,.24,2.222,.054,.009)
            disc('oak',x-.098,.24,2.232,.027,.006)
        for i in range(30):
            a=i*2.4
            r=.61*abs(sin(i))
            t.bead('oak',(-.12+r*cos(a),r*sin(a),1.53),(.032,.024,.016))
        for j in range(3):
            cord([(.146*j+.087*sin(i*.27+j),.336,1.86+.039*i) for i in range(17)],'cream',.013)
    if name=='sled':
        box("wood",2.071,0,.44,.055,.174,.06,r=.042)
        for sign in (-1,1):
            y=.478*sign
            if season=='winter':
                cord([(-1.49,y,.061),(1.394,y,.061)]+[(1.394+.42*sin(j*.138),y,.481-.42*cos(j*.138))
                      for j in range(22)],'coal',.043)
                scroll(1.496,y,.528,.241,1,'accent',.047)
            else:
                for x in (-.96,.96):
                    hoop('coal',(x,y*1.38,.2),.351,.048,True)
                    for j in range(10):
                        a=tau*j/10
                        box('cream',x+.23*sin(a),y*1.38-.113,.2+.23*cos(a),.021,.016,.099,a,.009)
        cord([(1.35+.72*sin(j*math.pi/32),.468*cos(j*math.pi/32),.68-.239*sin(j*math.pi/32))
              for j in range(33)],'gold',.038)
        for j in range(5):t.bead('leaf',(.938,-.521,.948),(.232,.065,.058),(0,-.393*j,0))
        for j in range(3):t.bead('red',(.944+j*.091,-.598,.908+.093*sin(j*2)),.066)

def paper_lights(t):
    for x,y,z in [(-1.25,-1,.48),(.94,-1.13,.52),(-.23,.06,2.99),(.53,.31,3.36),(.06,-.76,1.13)]:
        for j in range(-2,3):
            box('accent',x,y,z+j*.085,.218,.201,.012,r=.011)
        disc('roof',x,y,z+.291,.182,.045)
        hoop('gold',(x,y,z+.368),.071,.016,True)
        if z<1.5:
            disc('wood',x,y,(z-.28)/2,.052,(z-.28)/2)
            disc('roof',x,y,.079,.209,.054)
        else:
            disc('gold',x,y,(z-.28+2.61)/2,.031,(z-.28-2.61)/2)

def festival_trim(t,name):
    if name=='arch':
        # Paired curved rails and lattice spandrels beneath the finials.
        for sign in (-1,1):
            for j in range(3):
                x=sign*(1.34-j*.134)
                h=2.47-.157*(2-j)
                cord([(x,-.012,h),(x,-.012,2.52+.41*sin((j+1)*.24))],'roof',.024)
            cord([(sign*(1.407-.452*(1-cos(j*.077))),0,1.853+.579*sin(j*.077))
                  for j in range(21)],'roof',.048)
            scroll(sign*1.221,-.032,2.122,.126,sign,'gold',.023)
            for z in (.163,.295):hoop('gold',(sign*1.41,0,z),.277,.024)
            for j in range(6):
                a=tau*j/6
                t.bead('leaf',(1.41*sign+.227*cos(a),.23*sin(a),.37),(.173,.065,.059),(0,-.46,a))
        for j in range(23):
            a=(j+.5)*math.pi/23
            x=1.41*cos(a)
            z=2.62+.45*sin(a)
            box('roof',x,.01,z,.043,.042,.117,.785,.013)
            t.bead('gold',(x,-.055,z+.064),.031)
        return
    # Inset paving and four paired corner lights on the festival dais.
    for j in range(32):
        a=tau*j/32
        shape('roof' if j%2 else 'trim',(1.17*cos(a),1.17*sin(a),.35),
              (.093,.112,.039),'box',.015,(0,0,a))
    for j in range(4):
        a=tau*(j+.5)/4
        x,y=1.147*cos(a),1.147*sin(a)
        disc('roof',x,y,.492,.088,.127)
        for z in (.427,.604,.801):disc('gold',x,y,z,.105,.025)
        t.bead('glow',(x,y,.702),(.088,.088,.121))
        shape('roof',(x,y,.879),(.147,.147,.087),'cone')
    if event in ('harvest','cherry','summerfest'):
        for sign in (-1,1):
            for j in range(6):
                x=sign*(.53+j*.077)
                h=.733+.171*cos(j)
                cord([(x,-.39,.389),(x+sign*.12,-.389,h)],'leaf',.017)
                if event=='harvest':
                    for i in range(6):
                        t.bead('gold',(x+sign*(.121+.026*(-1)**i),-.389,h+i*.049),
                               (.039,.041,.076),(0,(-1)**i*.641,0))
                else:bloom(t,(x+sign*.12,-.389,h),.081,'petal' if j%2 else 'trim')
    elif event=='classic':
        for j in range(9):
            a=tau*(j+.5)/9
            for i in range(5):
                r=.701+.047*i
                t.bead('ice',(r*cos(a),r*sin(a),.536+.126*sin(.67*i)),.052-i*.006)
    elif event=='newyear':
        for j in (-1,0,1):
            for i in range(-2,3):
                t.bead('trim',(.69*j+.049*i,-.174,1.071-.56*abs(j)),(.026,.036,.174),(0,-.127*i,0))
    elif event=='halloween':
        for sign in (-1,1):
            x=sign*.846
            for i in range(8):
                a=i*tau/8
                t.bead('trim',(x+.119*cos(a),-.428+.118*sin(a),.617),(.116,.107,.18))
            box('leaf',x,-.427,.823,.041,.038,.078,-sign*.21)
    else:
        for sign in (-1,1):
            x=.316*sign
            hoop('trim',(x*.54,-1.064,.588),.143,.044,True)
            box('trim',x*.37,-1.085,.489,.064,.038,.155,-sign*.636)
        t.bead('gold',(0,-1.108,.585),.085)
