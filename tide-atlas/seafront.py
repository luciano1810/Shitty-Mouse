"""海峡两岸的公共建筑，剖面和楼层对读。"""
from sections import *
from civicplans import slabview,survey

def hospitalcut():
 mast('四座连桥，两幢楼','东西向示意剖面    自南向北','中央医院')
 wash(M,113,554,502)
 s=Section(79,571,11.22)
 c=survey['hospital'];ys=c['heights']
 s.box(-3.18,-3.88,49.35,3.88,'#E0E4D8')
 s.line(-3.18,0,46.15,0,navy,1.1)
 origin=696.3
 def slabbox(k,i):
  x=[a-origin for a,b in F[k][i]['contour']]
  return min(x),max(x)
 def counter(x,z,w=2.15):
  s.box(x,z,w,1,'#9CC3BF',navy)
  s.box(x-.07,z+.95,w+.14,.13,buff,oak)
  s.box(x+.29,z+1.1,.58,.32,blueblack)
 def seat(x,z,w=1.7):
  for dx in [.13,w-.18]:s.box(x+dx,z,.055,.49,navy)
  s.box(x,z+.4,w,.41,'#659F97',pine)
  s.box(x,z+.38,w,.095,oak)
 def bed(x,z):
  for a in (.25,1.76):s.dot(x+a,z+.11,.111,blueblack);s.box(x+a,z+.1,.08,.55,zinc)
  s.box(x,z+.52,2.08,.18,glass,navy);s.box(x+.12,z+.7,1.89,.19,pearl,zinc)
  s.box(x+.57,z+.83,1.47,.15,'#87BFBA',pine)
  s.box(x+.04,z+.52,.06,.61,navy);s.box(x+.15,z+.9,.38,.12,pearl,navy)
  s.line(x+1.92,z+.69,x+1.92,z+1.78,navy,.69);s.box(x+1.78,z+1.46,.18,.25,bone,navy)
 def bay(a,b,z,h,i,k):
  mid=(a+b)/2
  s.box(a,z,b-a,h,bone,navy)
  if i>=5:
   for j in range(3):
    l=720-origin+j*5.48
    s.glazing(l+.34,z+.54,4.8,h-1.37,1.6,'#D1E5E2')
    s.box(l-.06,z,.12,h,navy)
    if i<8:bed(l+.42,z);bed(l+2.96,z)
    else:bed(l+1.24,z);seat(l+3.85,z,1.14)
   s.box(l+5.42,z,.12,h,navy)
  else:
   s.glazing(a+.4,z+.17,b-a-.8,h-.83,1.83,'#CFE4E2',zinc)
   if i==0:
    for j in [-1,1]:s.person(mid+3.43*j,z,oak if j<0 else navy,.96,j<0)
    counter(mid-1.73,z,3.46);s.person(mid+.75,z,pine,.98)
    for f in (a+1.12,b-3.53):seat(f,z,2.43)
    for j in [-1,1]:
     s.line(mid+j*1.9,z+h-.31,mid+j*1.9,z+3.1,navy,.57)
    s.box(mid-2.2,z+3,4.4,.16,sun)
   elif i==1:
    n=4 if k=='hospital'else 3
    for j in range(n):
     l=a+(b-a)*j/n
     s.box(l,z,.17,h,navy);s.table(l+1.03,z,1.32);s.person(l+3.4,z,green if j%2 else clay,.93,j%2)
   elif i==2 and k=='hospitalWest':
    s.dot(a+4,z+1.2,1.16,pearl,navy,.8);s.dot(a+4,z+1.2,.73,glass,navy);s.dot(a+4,z+1.2,.59,navy)
    s.box(a+3.5,z+.45,4.4,.29,pearl,navy);s.box(a+6.1,z,1.1,.49,bluegray,navy)
    s.box(a+8.65,z,.18,h,navy);counter(a+9.71,z);s.person(a+13.11,z,pine,.96)
   elif i==3 and k=='hospitalWest':
    for u in (a+4,a+12):
     s.box(u-.46,z,.92,.87,bluegray,navy)
     s.box(u-1.22,z+.8,2.44,.23,pine)
     s.person(u-1.82,z,pine);s.person(u+1.71,z,navy,.97,True)
     s.line(u+.26,z+h,u+.26,z+2.3,navy,.9)
     s.box(u-.32,z+2.22,1.18,.17,buff,navy)
    s.box(mid,z,.15,h,navy)
   elif i==4:
    for u in (a+3,mid,b-5.4):
     seat(u,z,2.21);s.person(u-.72,z,clay,.97,True)
   else:
    for j in range(4):
     l=a+(b-a)*j/4
     s.box(l,z,.145,h,navy)
     if i==3:bed(l+2.14,z)
     else:counter(l+1.3,z,2.48)
     s.person(l+.72,z,green if j in (0,3)else navy,.94,j%2)
  for u in (a,b):s.box(u-.111,z,.222,h,navy)
  s.box(a-.14,z-.24,b-a+.28,.26,blueblack)
 for k,n in [('hospital',9),('hospitalWest',4)]:
  for i in range(n):
   a,b=slabbox(k,i);z=ys[i]
   bay(a,b,z,ys[i+1]-z,i,k)
  a,b=slabbox(k,n);s.box(a,ys[n]-.28,b-a,.28,blueblack)
 for i,br in enumerate(c['spans']):
  z=ys[i+1];d=br['width'];x=c['cx']-origin+br['x']-d/2
  s.box(x-.11,z-.24,d+.22,.24,navy)
  if i!=3:
   s.glazing(x,z,d,ys[i+2]-z-.18,1.22,'#8FC5CB')
   s.person(x+d*.51,z,navy if i==0 else clay,.91,i%2)
  else:
   s.rail(x,z,d,1.08,.85,green,1)
   s.person(x+d*.62,z,pine)
 s.rail(0,18,17.4,1.01,1.7,zinc)
 for t in (1.3,15.6):s.tree(t,18,3.78,int(t))
 for x in (4.1,6.45,8.8,11.15):s.box(x,18,.21,2.61,oak)
 s.box(3.44,20.56,8.5,.24,oak)
 for i in range(16):s.box(3.41+i*.55,20.79,.23,.26,brass)
 seat(4.54,18);s.person(9.88,18,navy)
 a,b=slabbox('hospital',9);s.box(a+1.4,38.22,b-a-2.8,.23,green)
 for j in range(7):s.dot(a+1.55+j*(b-a-3.1)/6,38.49,.074,clay)
 s.box(a+.04,38.2,1.97,2.05,pearl,navy)
 s.line(b-.37,38.2,b-.37,40.35,ink,.96)
 for u in range(5):
  t=b-.37-u*.33;r=.23-u*.032
  s.shape([(t,40.1+r),(t-.33,40.03+r-.032),(t-.33,40.03-r+.032),(t,40.1-r)],clay if u%2==0 else pearl,oak,.29)
 for n,h,t in [(9,38.2,'屋顶停机坪'),(8,34,'九楼单人病房'),(5,22,'六至八楼双人病房')]:
  l,v=s.xy(20.6,h)
  P.line(216,v,l,v,zinc,.66);P.dot(l,v,2.2,green)
  P.txt(t,72,v+4,12.25,ink,'bold')
 s.tag(11,21.08,-37,'康复花园',pine)
 for a,z,t in [(8.6,-2.32,'西翼'),(31.9,-2.32,'东楼')]:P.txt(t,*s.xy(a,z),12.3,pine,'bold','center',tracking=1.7)
 for j,(t,b,k)in enumerate([('屋顶与病房','西翼在五楼就到了屋顶，东楼还要再往上四层。六楼起，临海的一排房间转作病房，最上面是直升机坪。','upperAir'),
     ('花园前的露天桥','到了离地十八米的五楼，东楼的露台向西伸出。过了短桥，脚下的木色铺地一直通到花架下面。','hospital5'),
     ('玻璃廊里的三条路','二楼，两翼的门诊相通。三楼，西翼的影像检查室与东楼的检验室隔桥相望。四楼的桥，一头是手术区，另一头是日间治疗区。','hospital2')]):
  y=145+j*169
  P.txt(t,628,y,17.3,ink,'display')
  P.line(628,y+15,R,y+15,line,.6)
  body(b,628,y+45,289,y+141,13.75,22.45)
  P.link(k,628,y-21,290,38)


def wardplans():
 mast('病房朝南，护士站朝北','东楼    六至九楼','中央医院')
 for i,(level,hd,content) in enumerate([
  (5,'六至八楼的双人病房','从电梯出来，北面是护士站，南面三间病房排成一行。每间有两张床，床头靠近临海的窗，床尾留给从走廊进出的人。'),
  (8,'九楼的陪护座','顶层的三间病房和楼下同样宽。病床移到窗前正中，靠门的一侧多了一张陪护长凳。走廊另一头，等候的座位依旧沿窗排列。')]):
  x=M+451*i
  slabview(['hospital'],level,[])(x,113,423,326)
  P.txt(hd,x,482,18.1,ink,'display')
  body(content,x,517,416,603,14,23.7)

def watchplans():
 mast('楼上三层，逐层向海','二至四楼    平面均为上北下南','清岬警察局')
 rows=[('二楼','物证、案卷和谈话室',[('物证保管',496.5,732.5),('案卷室',506.4,736.2),('谈话室',514,729.2),('影像采集室',523.6,734.5)],'楼梯和电梯并排靠在北墙。物证保管室在西端，沿着南廊往东，先经过案卷室，尽头是影像采集室。'),
       ('三楼','交班与调度',[('交班简报室',496.6,732.2),('指挥调度厅',521,733)],'简报室与楼下的物证保管室上下相叠。东面几间小屋在这一层合成一座大厅，三排调度席朝向海图。'),
       ('四楼','值班室外的观海平台',[('海防值班室',498.3,732.1),('海图桌',515.5,732.1),('观海平台',527.2,731.8)],'东端的外墙往里收了近八米。两架望远镜在平台北沿，面向隔海的博物馆和医院。')]
 for i,(a,b,marks,story) in enumerate(rows):
  y=112+i*172
  slabview(['policeStation'],i+1,marks)(M,y,419,157)
  xx=491
  P.txt(a,xx,y+23,12,green,'bold')
  P.txt(b,xx+45,y+24,17.5,ink,'display')
  for j,(t,_,__) in enumerate(marks):
   item(j+1,xx+(j%2)*207,y+55+22*(j//2),t,202,n=11.6)
  body(story,xx,y+(105 if len(marks)>2 else 87),421,y+153,13.45,21.55)
  if i!=2:P.line(xx,y+165,R,y+165,line,.6)
  P.link('policeWatch'if i==2 else'policeUpper',xx,y,400,32)
