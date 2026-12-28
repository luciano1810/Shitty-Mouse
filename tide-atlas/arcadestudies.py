def treeshops():
 mast('一棵树旁的十八家店','一至三层   商铺索引','新湾城')
 # Transverse detail through the planted court below the southern offices.
 wash(M,113,CW,243,'#E5EEEB','#F9F0DA')
 s=Section(480,325,13.22);elm=read('details')['tree']
 for j in range(3):
  y=3.6*j
  s.box(-31,y,62,3.6,mix('#9BC6C4',paper,.3+.16*j))
  for t in range(-30,31,3):s.box(t,y,.055,3.6,pearl)
  for f in (-1,1):
   lo,hi=(9.3,31)if f==1 else(-31,-9.3)
   s.box(lo,y-.21,hi-lo,.21,ink);s.box(lo,y-.35,hi-lo,.12,sun)
   a=25*f-4.45
   cl=next('#%06x'%r['style'][2]for r in C['bayShops'][j] if abs(r['x']-elm['x']-25*f)<.35)
   s.box(a,y,8.9,3.19,mix(cl,paper,.77),ink)
   for jj in range(5):
    z=a+.38+jj*1.64
    s.box(z,y+.095,1.56,2.26,mix(cl,paper,.43),pearl)
    for h0 in [.6,1.16,1.72,2.26]:
     s.box(z,y+h0,1.56,.075,bone)
     for t in range(3):s.box(z+.13+t*.45,y+h0-.39,.265,.324,[sun,paper,glass,oak][(jj+t+j)%4])
   s.box(a,y+2.78,8.9,.43,cl)
   s.box(a+2.21,y,4.32,.85,oak);s.box(a+2.1,y+.85,4.54,.08,pearl)
   s.box(a+(8.74 if f<0 else 0),y,.15,2.8,ink)
   s.box(30.86*f,y,.21,3.6,navy)
   s.person(f*(18.4-j*.72),y,[clay,green,brass][j],1,f==1)
   s.person(f*(12.2+j*.79),y,navy,.97,f==-1,False)
   if j:
    s.rail(9.3 if f==1 else -11.4,y,2.1,1.01,.51,pine,True)
    if j==2:s.table(f*14.7-.75,y)
   s.box(lo,y+3.39,hi-lo,.21,ink)
   for q in range(4):s.box(f*(12+q*2.1)-.54,y+3.23,1.08,.11,pearl)
  if j:
   s.rail(-9.3,y,18.6,1.01,1.45,zinc)
   s.line(-9.3,y-.14,9.3,y-.14,zinc,1.56)
 s.box(-31,-.29,62,.29,ink)
 s.box(-elm['seat'],-.025,2*elm['seat'],.555,oak,ink)
 s.box(-elm['soil'],.53,elm['soil']*2,.173,pine)
 s.tree(0,.7,9.18,20)
 for a,c,r in [(6.5,clay,.95),(7.67,navy,.75),(-6.72,navy,1.03)]:s.person(a,0,c,r,a>0)
 s.tag(-25,9.98,-45,'西翼店铺',pine)
 s.tag(0,9.5,-51,'到达花园',pine)
 s.tag(25,9.98,-45,'东翼店铺',pine)
 s.dim(-5.16,5.16,-1.43,'坐凳直径 10.32 米')
 for j,(lab,t)in enumerate([('西翼','从北往南'),('东翼','从北往南')]):
  x=M+468*j
  P.txt(lab,x,399,17.5,green,'display')
  P.txt(t,x+404,398,11.2,muted,'sans','right',tracking=.8)
  P.line(x,412,x+404,412,green,1.05)
  for i in [2,1,0]:
   v=439+36*(2-i)
   P.txt(str(i+1)+'F',x,v,13.3,muted,'demi')
   labels=sorted([r for r in C['bayShops'][i]if (r['x']>620)==j],key=lambda r:r['z'])
   P.link('newBay'+str(i+2),x,v-20,404,29)
   for e,r in enumerate(labels):
    u=x+58+117*e;col='#%06x'%r['style'][2]
    P.rect(u,v-10,4.6,10,col);P.txt(r['style'][0],u+13,v,13.2,ink,'sans')
   P.line(x,v+10,x+404,v+10,line,.57)
 body('树冠几乎够到三楼，最浓的一团绿留给了二楼的唱片店。沿廊看过去，窗外是树叶，树叶那一头就是放映厅。',M,560,401,616,13.8,22)
 body('楼下的木坐凳沿着树池围成一圈。两边的朋友各自逛完，回到树下便能碰面。抬头看，两道栏杆在树梢上方合成了椭圆。',511,560,406,616,13.8,22)
def crossings(x,y,w,h):
 P.rect(x,y,w,h,'#E4EBE5')
 dt=read('details');z=(w-42)/30
 px=lambda r:x+21+(r-613)*z;py=lambda r:y+18+(r-228)*z
 def box(a,b,c,d,col,edge=None):P.rect(px(a),py(b),c*z,d*z,col,edge,.55)
 box(613,233,30,16,'#88A19C',ink)
 box(613,228,30,4,bone)
 box(621,232,5,6,green)
 for t in range(9):box(622.13,238.23+.69*t,2.74,.34,paper)
 for i in range(11):
  for zz in [233,244]:
   if zz==233 and i==4:continue
   box(613+3*i,zz,.048,5,pearl)
   if i<10 and not (i==3 and zz==233):box(613.67+3*i,zz+(.84 if zz==233 else 4.04),1.65,.16,gold)
 for a,b,kind,c in dt['parked']:
  l=4.13 if kind=='van'else 3.89
  box(a-.902,b-l/2,1.804,l,c,ink)
  for e in [-1.22,.63]:box(a-.75,b+e,1.5,.58,ink)
  box(a-.72,b-.47,1.44,.97,mix(c,pearl,.22))
  for e in [-.67,.32]:box(a+e,b+1.74,.35,.087,gold)
 for i in [615,635]:
  P.line(px(i),py(241),px(i+4),py(241),bone,1.08)
  P.path([(px(i+4+a),py(241+b))for a,b in [(-.52,-.22),(0,0),(-.52,.22)]],bone)
 for i in [621.25,625.75]:box(i-.18,233.14,.36,3.3,navy)
 box(622,228,3,2,ink)
 P.txt('客梯',px(623.5),py(229)+4,10.2,paper,'bold','center')
 P.txt('湾巷书市',px(629.17),py(230.5)+4,12.1,ink,'bold')
 P.txt('步行',px(623.5),py(235.5)+3,11.2,white,'bold','center')
 P.north(x+w-13,y+21)
def gable(x,y,w,h):
 wash(x,y,w,h)
 s=Section(x+w*.5,y+h-26,(w-50)/39.4);m=C['marina'];r=m['roofLine']
 def roof(a):
  for (x,v),(b,u)in zip(r,r[1:]):
   if a<=b:return v+(u-v)*(a-x)/(b-x)
  return r[-1][1]
 s.shape([(-19.45,6.4)]+r+[(19.68,6.4)],glass,ink)
 for j in range(27):
  a=-19.29+j*1.49
  s.line(a,6.4,a,roof(a),navy,.85)
  if j%2==0:s.line(a+.087,6.4,a+.087,roof(a)-.07,brass,.67)
  for t in range(1,13):
   z=6.4+t*1.51
   if j<26 and z<min(roof(a),roof(a+1.49)):s.line(a,z,a+1.49,z,zinc,.56)
 s.poly(r,ink,2.8);s.poly([(a,b-.23)for a,b in r],bone,2)
 for a in [-17.45,-3.38,3.38,17.64]:
  s.box(a-.44,0,.88,6.28,zinc,ink)
  s.box(a-.67,0,1.34,.49,navy)
  s.shape([(a-.44,5.2),(a-1.55,6.17),(a+1.55,6.17),(a+.44,5.2)],navy)
 s.box(-19.45,5.98,39.13,.42,ink);s.box(-19.45,6.37,39.13,.18,buff)
 for a,v,k,t in [(-10.2,9.55,'R','海湾线'),(10.2,13.35,'A','机场快线')]:
  c=rc[k]
  s.box(a-3.54,v-.6,7.08,5.65,bone,navy)
  s.box(a-3.45,v,6.9,4.78,ink,c,1.4)
  s.box(a-7.93,v-.64,15.86,.545,navy)
  s.box(a-7.93,v-.23,15.86,.11,c)
  for e in [a-1.73,a+1.73]:
   s.box(e-1.34,v+.15,2.68,3.33,pearl)
   s.box(e-1.33,v+1.01,2.66,2.16,'#10252F')
   s.box(e-1.33,v+.55,2.66,.49,c)
   s.box(e-.82,v+1.55,1.64,1.12,zinc)
   for q in [-.93,.93]:s.dot(e+q,v+.815,.099,pearl)
  s.box(a-4.16,v+5.1,8.32,1.83,navy)
  P.txt(k+'   '+t,*s.xy(a,v+5.62),10.05,paper,'bold','center')
  s.box(a-4.1,v+5.1,8.2,.13,c)
  P.txt(fmt(v)+' m',*s.xy(a,v-2.1),11.3,ink,'demi','center')
 s.line(-21,0,21,0,navy,1.27)
 for a,c in [(-6.1,pine),(7.15,clay),(8.25,pine)]:s.person(a,0,c)
 s.tree(-13,0,4.42);s.tree(14.65,0,4.25,13)
 s.box(-3.5,11.9,7,2.45,navy,brass)
 P.txt('帆影汇',*s.xy(0,12.67),11.95,paper,'display','center',tracking=1.5)


from sections import *
def landing(x,y,w,h):
 wash(x,y,w,h,'#E2EBE4','#F6EFDA')
 s=Section(x+73,y+235,50.3)
 s.box(-1.45,-.08,8.44,.08,ink)
 for u in [4.06,5.39]:
  s.box(u-.045,0,.09,2.06,zinc,ink,.6);s.box(u-.096,0,.192,.106,navy)
 s.shape([(0,.9),(3.88,3.05),(3.88,2.15),(0,0)],glass)
 s.person(-.56,0,clay)
 s.person(4.54,2.15,green,1.01,True,False)
 s.stair(0,0,3.88,2.15,13,.9)
 s.box(3.88,2.01,1.645,.14,navy,ink)
 s.rail(3.88,2.15,1.645,.9,.55,navy)
 s.line(3.88,3.05,5.525,3.05,sun,2.39)
 for v in [0,2.15]:
  s.line(5.71,v,6.53,v,zinc)
  s.line(6.03,v-.044,6.11,v+.044,ink,1.01)
 s.line(6.07,0,6.07,2.15,ink)
 P.label('2.15 米',*s.xy(6.07,1.06),ink,bone,11)
 s.dim(0,3.88,-.68,'3.88 米');s.dim(3.88,5.525,-.68,'1.65 米')
 s.tag(1.27,1.24,-99,'十三道踏步',pine,-20)
 cutlabel(x+17,y+27,'老城商场   /   扶梯侧剖面',navy)
def arcade(x,y,w,h):
 wash(x,y,w,h)
 s=Section(x+21,y+h-47,(w-42)/23.4)
 cream='#FCF1D1';stone='#D6C696'; wall='#E9DBB9'
 for i,(lo,hi) in enumerate([(.13,3.33),(3.33,6.53),(6.53,10.35)]):
  wide=15 if i<2 else 23
  s.box(0,lo,wide,hi-lo,wall,pine,.6)
  for j in range(5 if i<2 else 8):
   a=(15-.42)/5 if j<5 else 8.06/3;u=.21+a*j if j<5 else 14.79+a*(j-5)
   s.box(u+.08,lo,a-.16,hi-lo-1.02,glass)
   s.arch(u+.08,hi-1.02,a-.16,.78,glass)
   for l in range(1,6):
    t=l/6;r=(a-.21)*t+u+.105
    s.line(r,lo,r,hi-1.02+3.13*t*(1-t),zinc,.68)
   s.line(u,hi-1.01,u+a,hi-1.01,oak,.81)
   s.poly(curve(u+.14,hi-1.02,a-.28,lambda r:r*(1-r)*3.13),oak,.85)
   for ab in [u,u+a]:
    s.box(ab-.145,lo,.29,hi-lo-.1,cream,stone,.55)
    s.box(ab-.218,hi-1.08,.436,.214,cream,oak)
    s.box(ab-.201,lo,.402,.47,pine)
    s.box(ab-.2,lo+.45,.4,.079,sun)
   s.box(u+a*.5-.104,hi-.5,.208,.434,sun)
   if i:s.rail(u+.11,lo,a-.22,1,.34,pine);s.line(u+.11,lo+1,u+a-.11,lo+1,sun,1.1)
   elif j==2:
    s.box(u+.14,lo,a-.28,2.41,pine)
    for n in [.23,.55]:s.box(u+a*n,lo+.21,a*.216,1.715,navy,brass)
    s.box(u+.08,lo+2.19,a-.16,.51,pine,sun)
  s.box(-.1,hi-.25,wide+.23,.21,pine)
  s.box(-.14,hi-.046,wide+.29,.072,sun)
 for a in [15.17,22.48]:
  s.box(a,.13,.46,6.4,bone,zinc);s.box(a-.08,.13,.62,.52,pine)
 s.box(-.95,0,25,.13,navy)
 s.person(4.32,.13,clay);s.person(8.86,.13,navy,.94,True);s.person(18.11,.13,green)
 s.dim(.08,14.95,-1.23,'西楼五开间   15 米');s.dim(15,23,-1.23,'8 米')
 s.tag(19.3,9.5,-42,'三楼茶室',pine)
 cutlabel(x+17,y+27,'油坊街   /   西楼局部立面')
 P.txt('中街',*s.xy(19.44,2.37),10.9,muted,'bold','center')
