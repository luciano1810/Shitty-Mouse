"""车厢平面、公交站序与轨道换乘。"""
from folio import *
def busprofile(x,y,w,h):
 # 10 路快巴的门侧、轮轴和客舱。前端在右手，路缘在下。
 P.rect(x,y,w,h,'#E4EFEA');cx=x+w*.5;r=min((w-74)/5.21,(h-94)/3.39)
 bottom=y+40+r*1.74;top=bottom+44
 yellow='#ECB143';blue='#23596C';metal='#7C9893';shade='#D0E4E2'
 def to(s,v):return cx+r*s,bottom-v*r
 def plan(s,t):return cx+r*s,top+t*r
 def shape(a,c,co=ink,t=.68):P.path([to(*q)for q in a],c,co,t)
 def band(s,z,u,v,fill,stroke=None,t=.7):P.rect(*to(s,z+v),r*u,r*v,fill,stroke,t)
 P.line(x+19,bottom,x+w-19,bottom,muted,.87)
 P.ellipse(cx,bottom+1,2.43*r,3.9,'#B0C7C2')
 shape([(-2.54,.28),(-2.54,1.51),(-2.47,1.643),(-2.31,1.68),(2.33,1.68),(2.46,1.642),(2.515,1.51),(2.515,.39),(2.43,.265)],'#0E5265',ink,1.15)
 band(-2.51,.851,5.015,.729,ink)
 band(-2.51,.753,5.015,.068,pearl)
 band(-2.48,.29,4.97,.058,'#D8DFC8')
 for i in range(8):
  s=-2.105+.595*i
  if i in (3,7):
   s=-.32 if i==3 else 2.06
   band(s-.28,.277,.56,1.29,ink)
   for j in [-.258,.008]:
    band(s+j,.311,.25,1.22,metal)
    band(s+j+.015,.32,.222,1.2,blue)
    band(s+j+.023,.36,.206,.441,'#A5CCCA');band(s+j+.023,.861,.206,.65,'#A5CCCA')
    band(s+j+.049,.39,.026,1.095,yellow)
   band(s-.28,.279,.56,.034,yellow)
  else:
   band(s-.276,.88,.546,.663,'#83B0B2')
   band(s-.256,.925,.496,.569,'#B8D5D3')
   band(s-.252,1.334,.51,.024,ink)
   band(s-.243,.91,.212,.18,blue)
   band(s+.235,.884,.023,.646,metal)
   shape([(s-.246,1.313),(s-.16,1.313),(s+.053,1.002),(s-.028,1.002)],'#D7E6DD',None)
   if i in (2,4,6):band(s-.179,.98,.018,.34,yellow)
 for s in (-1.751,1.339):
  a,b=to(s,.218)
  for d,c in [(.249,ink),(.206,'#21373D'),(.141,shade),(.113,metal),(.059,deep)]:P.dot(a,b,d*r,c)
  for j in range(6):P.dot(a+.086*r*cos(j*pi/3),b+.086*r*sin(j*pi/3),1.09,ink)
 band(-1.13,.421,.439,.298,ink);P.txt('10',*to(-.907,.483),.218*r,gold,'demi','center')
 band(2.43,.48,.098,.113,pearl);band(-2.54,.411,.102,.238,accent)
 P.line(*to(2.3,1.561),*to(2.621,1.575),ink,1.8);band(2.603,1.365,.05,.212,deep)
 P.txt('机场快巴',x+19,y+24,11.4,indigo,'bold',tracking=2.1)
 def rect(u,v,a,b,c,co=None,wt=.55):P.rect(*plan(u,v),a*r,b*r,c,co,wt)
 rect(-2.54,0,5.08,1.077,pearl,ink,1.03)
 rect(-2.44,.357,4.75,.365,'#D9E5DB')
 for s in [-.32,2.06]:
  rect(s-.278,.861,.556,.236,yellow)
  a,b=plan(s,1.101)
  P.line(a,b,a,b+13,muted,.68)
  P.txt('前门'if s>0 else '中门',a,b+28,11,ink,'sans','center')
 for j in range(6):
  for k in (0,1):
   if k==1 and j==3:continue
   u=-2.135+.591*j;v=.20+.68*k
   rect(u-.17,v-.146,.34,.292,blue if j<5 else yellow,ink)
   rect(u-.115,v-.109,.241,.218,'#5F9F9C' if j<5 else '#F8CB74')
   rect(u-.166,v-.139,.056,.275,deep if j<5 else bronze)
 rect(1.609,.076,.34,.303,ink);rect(2.145,.081,.313,.338,muted)
 rect(1.6,.751,.136,.14,accent)
 for s in (-1.51,.086,1.191):
  for v in (.33,.748):P.dot(*plan(s,v),1.84,brass)
 P.txt('驾驶席',*plan(1.829,-.126),10.7,muted,'sans','center')
 P.txt('客舱平面',*plan(-2.54,-.126),11.2,indigo,'bold',tracking=1.2)
 P.txt('黄色为优先座',*plan(-2.54,1.46),10.55,muted)
def buslifeart(k):
 def page():
  mast('从望潮街到出发厅','10 路   机场快巴')
  busprofile(M,117,506,369)
  photo(k,576,117,341,369,pos=(.495,.482))
  P.txt('车窗下的十一席',M,525,18.3,indigo,'display')
  body('车门开在朝向人行道的一侧。沿着黄色扶手往里走，窗边各有一列座席，靠门这列在车厢中间空出一席，正好让出门口。最靠前的两个座位留给有需要的乘客。',M,555,500,613,13.6,22.75)
  P.txt('过桥后直达二层',576,525,18.3,indigo,'display')
  body('从望潮街上车，下一站就是航站楼二层。车子随后沿匝道下到一层，在到达厅外接上回城的旅客。',576,555,338,613,13.6,22.75)
  P.link('bus09',576,499,335,43)
 add('buslife','10 路机场快巴的车厢',page)
def dataline(x,y,w,calls,sig,col,rows,fs=12.95,gap=21.6):
 names=[c['name']for c in calls]
 def cast(n):
  out=[];ln=[];used=0
  for i,label in enumerate(names):
   a=size(label,'bold' if i in sig else 'sans',n)
   d=0 if i not in sig else n*1.32
   if ln and used+a+d+n*1.1>w:out.append(ln);ln=[];used=0
   if ln:used+=n*1.1
   ln.append((i,label,used,d));used+=a+d
  if ln:out.append(ln)
  return out
 li=cast(fs)
 while len(li)>rows and fs>11.15:
  fs-=.12;li=cast(fs)
 if len(li)>rows:P.warn('站序过长',calls[0]['name'],len(li))
 for j,ln in enumerate(li):
  t=y+gap*j
  for i,label,pos,m in ln:
   if pos:P.dot(x+pos-fs*.535,t-fs*.34,1.35,soft)
   if m:P.marker(sig.index(i)+1,x+pos+fs*.505,t-fs*.34,fs*.526,col)
   P.txt(label,x+pos+m,t,fs,col if m else ink,'bold' if m else 'sans')
 return y+(len(li)-1)*gap

def platform_pair(x,y,w,h):
 P.rect(x,y,w,h,pale)
 a=x+24;b=x+w-24
 P.line(a,y+h-25,b,y+h-25,soft,.84)
 for j,(code,k,route)in enumerate([('R07','R','海湾线'),('A01','A','机场快线')]):
  pt=next(s for r in rail for s in r['stops']if s['code']==code)
  u=x+21+j*126;v=y+h-25-pt['y']*7.1
  P.line(u+6,v,u+6,y+h-25,'#95AFAB',4.3);P.line(u+108,v,u+108,y+h-25,'#95AFAB',4.3)
  P.rect(u,v,115,5.85,muted)
  P.line(u,v-1.6,u+115,v-1.6,brass,1.08)
  for m in range(3):
   x0=u+3+36.6*m
   P.rect(x0,v-19.5,35.7,17.2,white,ink,.6)
   P.rect(x0,v-8.6,35.7,4.4,rc[k])
   for i in range(4):P.rect(x0+1.2+8.4*i,v-17.7,7.6,8.1,deep)
   P.rect(x0+13.45,v-18,8.6,15.45,rc[k])
   P.rect(x0+14.45,v-17,6.6,8.56,ink)
   P.line(x0+17.75,v-18,x0+17.75,v-2.9,paper,.48)
  P.txt(code,u+3,v-32,11.7,rc[k],'demi')
  P.txt(route,u+36,v-32,12.5,ink,'bold')
 P.txt('帆影码头站',x+21,y+h-7,10.9,soft,'sans')
 P.txt('站台示意',x+w-22,y+h-7,10.8,soft,'sans','right')
