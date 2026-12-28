"""建筑图集。所有剖面均以米为单位。粗线是剖切构件，细线是可见表面。"""
from folio import *

sun='#D99B4C'; clay='#B85838'; oak='#BA8157'; buff='#ECDAB4'; navy='#225461'
aqua='#CEE6E0'; bone='#F7F1DF'; zinc='#6D9293'; glass='#B6D7D6'; pine='#1D5751'
bluegray='#93B9B9'; skin='#DC9D69'; blueblack='#233E44'; mist='#E8EFEB'; ash='#91A298'
def wash(x,y,w,h,c='#E6EFEB',b='#FCF8EB',n=55):
 for i in range(n):
  P.rect(x,y+i*h/n,w,h/n+.08,mix(c,b,i/(n-1)))
def curve(u,v,w,h,q=65):
 return [(u+w*i/(q-1),v+h(i/(q-1))) for i in range(q)]
def cutlabel(x,y,s,c=green):
 P.txt(s,x,y,11.2,c,'bold',tracking=1.1)
def groupmark(x,y,n,title,w):
 P.txt(n,x,y,12.8,P.bcol,'demi')
 P.txt(title,x+36,y,15.5,ink,'bold',w=w-38)
class Section:
 def __init__(self,x,y,s):
  self.x=x;self.y=y;self.s=s
 def xy(self,u,v):return self.x+self.s*u,self.y-self.s*v
 def box(self,x,y,w,h,c=None,b=None,t=.55):
  P.rect(*self.xy(x,y+h),w*self.s,h*self.s,c,b,t)
 def dot(self,x,y,r,c=None,b=None,t=.55):P.dot(*self.xy(x,y),r*self.s,c,b,t)
 def line(self,x,y,x2,y2,c=ink,t=.52,d=None):P.line(*self.xy(x,y),*self.xy(x2,y2),c,t,d)
 def shape(self,a,c,b=None,t=.52):P.path([self.xy(u,v) for u,v in a],c,b,t)
 def poly(self,a,c=ink,t=.55,d=None):P.poly([self.xy(u,v) for u,v in a],c,t,d)
 def arch(self,x,y,w,h,c,b=None,t=.54):
  self.shape([(x,y)]+curve(x,y,w,lambda j:4*j*(1-j)*h,33)+[(x+w,y)],c,b,t)
 def person(self,x,y=0,c=blueblack,r=1,flip=False,walking=True):
  def pt(u,v):return [x+u*r*(-1 if flip else 1),y+v*r]
  def form(a,c):self.shape([pt(u,v) for u,v in a],c)
  def limb(a,c,t):self.poly([pt(u,v) for u,v in a],c,self.s*r*t)
  a=.28 if walking else .08
  limb([(-.05,.86),(-.09,.49),(-a,.1),(-a+.071,.071)],blueblack,.113)
  limb([(.024,.86),(a*.64,.46),(a*.83,.09),(a*.83+.09,.071)],mix(blueblack,c,.22),.119)
  form([(-.155,.75),(-.13,1.32),(-.08,1.42),(.088,1.43),(.154,1.3),(.117,.74)],c)
  self.dot(*pt(.015,1.562),.138*r,skin)
  form([(-.112,1.48),(-.148,1.633),(-.053,1.73),(.079,1.71),(.172,1.63),(.014,1.605),(-.059,1.49)],blueblack)
  limb([(.017,1.32),(-.041,1.055),(-a*.46,.869)],mix(c,paper,.25),.083)
  self.dot(*pt(-a*.46,.861),.046*r,skin)
 def tree(self,x,y,h=4,seed=0):
  f=h/4;gen=random.Random(seed)
  for u,v in [(0,3.35),(-.81,2.72),(.91,2.35)]:
   self.poly([(x,y),(x,y+1.23*f),(x+u*f,y+v*f)],'#805F48',self.s*.135*f)
  for u,v,r in [(-.57,2.3,.8),(.62,2.56,.89),(.04,3.02,1.01),(-.86,2.96,.52),(.06,2.33,.67)]:
   self.dot(x+u*f,y+v*f,r*f,mix('#4B8172','#B5C97D',gen.random()*.75))
  for i in range(39):
   a=gen.random()*pi*2;d=sqrt(gen.random())
   self.dot(x+1.28*f*cos(a)*d,y+f*(2.78+d*sin(a)),f*(.075+.19*gen.random()),mix('#408372','#C4D586',gen.random()*.98))
 def rail(self,x,y,w,h=1,d=.87,c=pine,panes=0):
  n=max(1,round(w/d))
  if panes:self.box(x,y+.07,w,h-.085,mix(aqua,paper,.41))
  for j in range(n+1):
   a=x+w*j/n;self.line(a,y,a,y+h,c,max(.47,self.s*.043))
  self.line(x,y+.12,x+w,y+.12,c,.54)
  self.line(x,y+h,x+w,y+h,c,max(.85,.077*self.s))
 def glazing(self,x,y,w,h,d=1.8,c=glass,b=navy):
  n=max(1,round(w/d));self.box(x,y,w,h,c,b)
  for j in range(n):
   u=x+j*w/n
   self.shape([(u+.06*w/n,y+.12*h),(u+.06*w/n,y+.28*h),(u+.96*w/n,y+.9*h),(u+.96*w/n,y+.74*h)],mix(c,paper,.27))
   self.line(u,y,u,y+h,b,.68)
  self.line(x,y+h*.81,x+w,y+h*.81,b,.52)
 def stair(self,x,y,w,h,n=15,hh=.92,edges=navy):
  s=self.s;d=w/n;r=h/n
  a=[(x,y)]
  for i in range(n):a+=[(x+d*i,y+r*(i+1)),(x+d*(i+1),y+r*(i+1))]
  self.shape(a+[(x+w,y+h-.23),(x+.17,y-.2),(x,y-.2)],bone,edges,.52)
  self.line(x,y-.12,x+w,y+h-.15,edges,max(1,s*.135))
  for i in range(0,n+1,max(1,n//3)):self.line(x+d*i,y+r*i,x+d*i,y+r*i+hh,zinc,max(.55,s*.04))
  self.line(x,y+hh,x+w,y+h+hh,oak,max(1,s*.075))
 def table(self,x,y,w=1.45):
  self.box(x,y+.73,w,.069,oak)
  for a in [.14,w-.18]:self.box(x+a,y,.055,.73,navy)
  for a in [-.36,w-.09]:
   self.box(x+a,y+.43,.447,.095,oak)
   for b in [.031,.384]:self.box(x+a+b,y,.045,.43,ink)
   self.box(x+a+(.39 if a>0 else 0),y+.525,.059,.31,oak)
 def story(self,x,y,w,h,c,b=ink):
  self.box(x,y,w,h,c)
  self.box(x,y-.19,w,.19,b)
  self.box(x,y,w,.047,sun)
 def tag(self,x,y,dy,t,c=ink,dx=0,n=11.3):
  a,b=self.xy(x,y);p=a+dx;q=b+dy
  P.poly([(a,b),(a,q+(12 if dy<0 else -12)),(p,q+(12 if dy<0 else -12))],c,.68)
  P.dot(a,b,2.35,c,paper,.75)
  P.txt(t,p,q+3.9,n,c,'bold','center')
 def dim(self,x0,x1,y,text,c=soft,size_=10.7):
  u,v=self.xy(x0,y);z=self.xy(x1,y)[0]
  l=size(text,'sans',size_)/2+4
  P.line(u,v,(u+z)/2-l,v,c,.62);P.line((u+z)/2+l,v,z,v,c,.62)
  for j in [u,z]:P.line(j-2,v+3,j+2,v-3,c,.86)
  P.txt(text,(u+z)/2,v+3.71,size_,c,'sans','center')
