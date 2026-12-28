"""老城商场首层轴测。剖开临街外墙，展示两处入口、扶梯、收银区和货架。"""
from plates import *
sand1='#CDA777';sand2='#DDB881';chalk='#FEFCF5';oak='#A87548';sage='#468681';pine='#6C9D96';copper='#C06442';denim='#4C7488';coal='#204347';iron='#799198'
def shell(x,y,w,h,b,d,objs,doors):
 # Oblique orthographic projection, cut walls to keep the furniture visible.
 wide=b/d>1.9
 ax,az=(.923,-.445) if wide else (.793,-.663); bx,bz=(.319,.60) if wide else (.427,.548)
 ah=1.025
 lw=b*ax-d*az;lh=d*bz+b*bx+2.7
 sc=min((w-38)/lw,(h-34)/lh)
 u=x+w*.5-sc*(ax*b+az*d)/2;v=y+h*.5-sc*(bx*b+bz*d-1.24)/2
 def at(i,j,yy=0):return u+sc*(i*ax+j*az),v+sc*(i*bx+j*bz-yy*ah)
 def shape(coords,fill,stroke=None,width=.43):P.path([at(*o)for o in coords],fill,stroke,width)
 def seg(p,q,c=coal,f=.51,dash=None):P.line(*at(*p),*at(*q),c,f,dash)
 def flat(I,J,B,D,Y,F,ST=None,wd=.45):shape([(I,J,Y),(I+B,J,Y),(I+B,J+D,Y),(I,J+D,Y)],F,ST,wd)
 def box(I,J,B,D,Y,T,c,st='#455E5D',wd=.36):
  if B<=0 or D<=0:return
  q=Y+T
  shape([(I+B,J,Y),(I+B,J+D,Y),(I+B,J+D,q),(I+B,J,q)],mix(c,coal,.27),st,wd)
  shape([(I,J+D,Y),(I+B,J+D,Y),(I+B,J+D,q),(I,J+D,q)],mix(c,oak,.20),st,wd)
  flat(I,J,B,D,q,c,st,wd)
 def pane(i,j,base,wd,h,c,st=coal,wt=.41):
  shape([(i,j,base),(i+wd,j,base),(i+wd,j,base+h),(i,j,base+h)],c,st,wt)
 P.rect(x,y,w,h,'#E9EEE5');P.clip(x,y,w,h)
 # Shadow, insulating base and floor finishes.
 for j in range(7):flat(-.3+.038*j+.22,-.35+.045*j+.35,b+.78-.051*j,d+.75-.05*j,-.36,mix('#E9EEE5','#748A81',.05+.04*j))
 box(-.33,-.33,b+.66,d+.66,-.38,.38,coal,ink,.78)
 flat(-.29,-.29,b+.58,d+.58,0,'#F9EDD7')
 c='#DEDFC9'
 flat(0,0,b,d,.01,c,'#A79980',.35)
 for n in range(1,d):seg((0,n,.02),(b,n,.02),mix(c,ink,.18),.27)
 for n in range(3,b,3):
  for t in range(n%2,d,2):seg((n,t,.02),(n,t+1,.02),mix(c,ink,.16),.27)
 for k,i,j,B,D in objs:flat(i+.16,j+.19,B-.03,D-.025,.029,'#C8BFAB')
 queue=[]
 def postpone(i,j,fn,weight=0):queue.append((i*(-az)+j*ax+weight,fn))
 # Back and side wall strips.
 box(-.29,-.29,b+.57,.29,0,1.14,'#F6F2DF',coal,.62);box(-.29,0,.29,d,0,1.15,'#FDF7E8',coal,.62)
 seg((0,0,.17),(b,0,.17),'#A9835F',.68);seg((0,0,.17),(0,d,.17),'#A9835F',.68)
 def stub(i,j,B,D,ht):
  box(i,j,B,D,.015,ht,'#E5DECB','#677B76',.46)
  flat(i,j,B,D,ht+.018,'#FFFBEC',coal,.53)
 for j in range(d):postpone(b,j+.5,lambda j=j:stub(b,j,.26,1,.26))
 for i in range(b):
  if any(a<=i<end for a,end in doors):continue
  postpone(i+.5,d+.08,lambda i=i:stub(i,d,1,.26,.31))
 def furniture(k,i,j,B,D,*meta):
  i+=.065;j+=.065;B-=.13;D-=.13;ii=i+B/2;jj=j+D/2
  solid=lambda ht,c:box(i,j,B,D,.03,ht,c)
  if k=='counter2':
   h=.86
   solid(h-.05,'#99B9B4')
   box(i-.015,j-.02,B+.03,D+.04,h-.02,.078,chalk)
   for n in range(1,round(B)):seg((i+n,j+D,.1),(i+n,j+D,h-.055),oak,.5)
   box(i+.13,j+.09,.39,.35,h+.065,.18,coal)
   pane(i+.19,j+.455,h+.097,.27,.105,'#A7CCC6')
  if k=='shelf':
   h=1.17;solid(h,'#BB8D61')
   colors=[denim,accent,'#EBCA88',chalk,green,'#D78E46']
   for q in range(3):
    step=(h-.11)/3;row=q*step+.087
    for n in range(max(1,int(B*3))):
     rel=(B-.10)/max(1,int(B*3));c=colors[(q*5+n*3+n//2+round(i))%len(colors)]
     pane(i+.058+n*rel,j+D+.012,row,rel*.84,step*(.62+((3*n+q)%4)*.07),c,None)
    seg((i,j+D+.012,row),(i+B,j+D+.012,row),chalk,.55)
  if k=='escalator':
   for q in range(13):box(i+q*3.88/13,j+.345,3.88/13,1.16,.021,2.15*(q+1)/13,sage)
   for j0 in [j+.30,j+1.534]:seg((i,j0,.73),(i+3.86,j0,2.88),coal,1.47)
  if k=='freezer':
   solid(.83,'#95B5B3')
   for m in range(round(B/2)):
    flat(i+.08+2*m,j+.088,1.72,D-.176,.875,'#CADEDD',iron,.61)
    flat(i+.37+2*m,j+.175,.08,D-.344,.88,chalk)
   return
 for o in objs:
  k,i,j,B,D=o
  postpone(i+B*.55,j+D*.58,lambda o=o:furniture(*o))
 for _,do in sorted(queue,key=lambda a:a[0]):do()
 for a,b0 in doors:
  flat(a,d-.013,b0-a,.303,.025,accent,white,.39);xx=(a+b0)/2
  shape([(xx-.284,d+1,.046),(xx,d+.48,.046),(xx+.284,d+1,.046)],accent)
 P.restore()
 return at,sc
