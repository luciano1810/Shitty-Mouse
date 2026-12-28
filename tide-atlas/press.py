"""Tide Bay | urban design atlas. Layout coordinates in quarter millimetres, origin at top left."""
from pathlib import Path
from bindery import PT,BLEED,MEDIA,CROP,BLEEDBOX,extend,compose
import os,sys,json,math,collections,re,csv,functools,subprocess,hashlib,random,textwrap,itertools
from collections import Counter,defaultdict
from math import sin,cos,pi,sqrt,hypot
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab import rl_config
from PIL import Image
wd=Path(__file__).resolve().parent
root=Path.cwd()
def read(n):return json.loads((wd/'data'/(n+'.json')).read_text())
D,F,B,O,C,G=[read(n) for n in ['world','floors','bus','old','custom','busgeo']]
bs=D['bs']; bkey={x['design']:x for x in bs if x.get('design')}; byname={x['name']:x for x in bs}; ids={x['id']:x for x in bs}
rail=D['rail'];dist=D['districts']
geo={g['id']:g for g in G['lines']}; routes={b['id']:b for b in B['lines']}; hubs={s['id']:s for s in D['stops']}
districtNames={d['id']:d['name']for d in dist}
fonts={'sans':('STHeiti Light',1),'bold':('STHeiti Medium',1),'display':('Supplemental/Songti',0),'song':('Supplemental/Songti',6),'num':('Avenir Next',0),'med':('Avenir Next',5),'demi':('Avenir Next',2),'light':('Avenir Next',10),'serif':('Supplemental/Georgia.ttf',0)}
for k,(n,i) in fonts.items():
 path='/System/Library/Fonts/'+n+('' if '.' in n else '.ttc')
 fm.registerFont(TTFont(k,path,subfontIndex=i))
W=960;H=680;M=43;R=W-M;CW=W-2*M
ink='#112F36'; ocean='#0B3F46'; deep='#082E36'; green='#126E68'; accent='#BE432C'; teal='#13847B'; gold='#E9B05C'; jade='#A1CCC0'; fog='#D7E7E2'; muted='#39595C'; soft='#526C6E'; line='#B4C8C4'; paper='#FBF9F3'; white='#FFFFFF'; pearl='#FEFDF8'; sand='#E8E2D2'; pale='#ECEFE7'; calm='#E6F0EB'; flame='#EB6945';sky='#5F94A5'; saffron='#ECAC58'
rc={'R':'#CE4B3D','G':'#188262','B':'#285C9E','A':'#7957AD'}
cd={'red':'R','green':'G','blue':'B','airport':'A'}
# 全图、街区分图和索引共用同一套颜色，编号依街区的编排次序。
zonecolors=['#AF473E','#8876AE','#EDB646','#538EBB','#89A960','#19786D','#A46B43','#CB775C',
            '#53A88C','#955D89','#357898','#D99750','#3C7145','#C4607E','#C69D41']
zonecolor_by_id={d['id']:col for d,col in zip(dist,zonecolors)}
def mix(a,b,f):
 q=[int(a[i:i+2],16) for i in [1,3,5]]; u=[int(b[i:i+2],16) for i in [1,3,5]]
 return '#'+''.join('%02x'%round(x*(1-f)+y*f) for x,y in zip(q,u))
def fmt(n):return f'{n:.3f}'.rstrip('0').rstrip('.')
def yl(n):return ('+' if n>0 else '')+fmt(n)+' m'
def clock(m):return '%02d:%02d'%(m//60,m%60)
def tm(t):return '全天' if t==[0,1440] else clock(t[0])+' 至 '+clock(t[1])
def cut(t,n):return t if len(t)<=n else t[:n-1]+'…'
def mid(a,b):return (a+b)/2
def bw(b):return b['x0']+b['w']/2,b['y0']+b['d']/2
def ageo(u,v):
 t=D['site']['terminal'];return [t['origin'][i]+u*t['along'][i]+v*t['forward'][i] for i in [0,1]]
def size(s,f='sans',n=12):return fm.stringWidth(str(s),f,n)
def convertpath(k):
 return str(wd/'plates'/(k+'.jpg'))
@functools.lru_cache(None)
def wrap(t,w,n,f='sans'):
 return [row for para in str(t).splitlines() for row in compose(para,lambda s:size(s,f,n),n,w)]
def listfit(arr,w,n,f='sans',sep='  /  '):
 ret=[];s=''
 for a in arr:
  if s and size(s+sep+a,f,n)>w:ret.append(s);s=a
  else:s+=sep+a if s else a
 if s:ret.append(s)
 return ret
rl_config.useA85=0
class Press:
 def __init__(self):
  self.jobs=[];self.alias={};self.chapters=[];self.mark={};self.fronts=[];self.warnings=[];self.included=set();self.links=[];self.bodies=[];self.charinfo=defaultdict(set);self.pages={};self.action=None;self.c=None;self.sec='start';self.bcol=green;self.num=0
 def add(self,key,title,fn,lev=1,sec=None,**kw):
  if key in self.mark:raise ValueError('duplicate '+key)
  self.mark[key]=len(self.jobs)+1;self.jobs.append((key,title,fn,lev,sec or self.sec,kw))
 def chapter(self,k,title,en,desc,col=green):
  self.sec=k;self.chapters.append((k,title,en,desc,col));return '%02d'%len(self.chapters)
 def register(self,key,title,note):self.fronts.append((key,title,note))
 def p(self,key):return self.mark[self.alias.get(key,key)]
 def render(self,out):
  c=self.c=canvas.Canvas(str(out),pagesize=MEDIA,pageCompression=1,pdfVersion=(1,6),lang='zh-CN',cropBox=CROP,trimBox=CROP,bleedBox=BLEEDBOX,invariant=1,initialFontName='sans',initialFontSize=12)
  c.setTitle('潮湾市｜城市与建筑');c.setAuthor('潮湾市 · 城市与建筑');c.setSubject('潮湾市总图、十五个分区、道路、公交、地铁、海空交通、建筑剖面与城市生活');c.setCreator('Tide Bay · City and Architecture')
  c._doc.Catalog.setPageLayout('SinglePage');c.showOutline()
  scopes={s[0]:(i,s) for i,s in enumerate(self.chapters,1)}
  menu=[]; self.targets=set()
  for pg,(key,title,fn,lev,sec,kw) in enumerate(self.jobs,1):
   self.num=pg;self.key=key;self.bn=title;self.chapterkey=sec;self.secno,detail=scopes.get(sec,(0,('','卷首','INDEX','',green)))
   self.sectitle=detail[1];self.bcol=detail[-1];self.fitdata=[];self.anchors=[];self.platekeys=[];self.views=[];self.exempt=False;self.title=title
   c.bookmarkPage(key,fit='Fit')
   for alias,actual in getattr(self,"alias",{}).items():
    if actual==key:c.bookmarkPage(alias,fit="Fit")
   if lev is not None:c.addOutlineEntry(title,key,level=lev,closed=lev<2 and pg>4)
   c.translate(BLEED*PT,BLEED*PT);c.scale(PT,PT)
   c.setLineJoin(1);c.setLineCap(1)
   self.rect(0,0,W,H,paper)
   fn(**kw)
   if not self.exempt:self.footer()
   c.showPage()
   menu.append({'page':pg,'key':key,'title':title,'section':self.sectitle,'level':lev,'text':self.fitdata,'anchors':self.anchors,'plates':self.platekeys,'views':self.views})
   if not pg%15:print(pg,title,flush=True)
  for face,t in self.charinfo.items():print('glyphs',face,"".join(s for s in sorted(t)if ord(s) not in fm.getFont(face).face.charToGlyph),flush=True)
  print("Link targets not found",set(t for n,t in self.links)-set(self.mark),flush=True)
  c.save()
  report={'menu':menu,'destinations':{**self.mark,**{name:self.p(name)for name in self.alias}},'aliases':dict(self.alias),'images':sorted(self.included),'warnings':self.warnings,'targets':self.links,'chapters':self.chapters,'special':self.fronts}
  (wd/'proof'/'manifest.json').write_text(json.dumps(report,ensure_ascii=False,indent=1))
  print(len(self.jobs),'pages',len(self.included),'plates',len(self.warnings),'issues',self.warnings[:9])
 def rect(self,x,y,w,h,col=None,stroke=None,lw=1):
  if not w or not h:return
  if not stroke and (w>=450 or h>=450):x,y,w,h=extend(x,y,w,h)
  if col:self.c.setFillColor(HexColor(col))
  if stroke:self.c.setStrokeColor(HexColor(stroke));self.c.setLineWidth(max(lw,.39))
  self.c.rect(x,H-y-h,w,h,fill=int(bool(col)),stroke=int(bool(stroke)))
 def path(self,pts,col=None,stroke=None,lw=1,close=True,dash=None):
  if not pts or len(pts)<2:return
  c=self.c;q=c.beginPath();q.moveTo(pts[0][0],H-pts[0][1])
  for p in pts[1:]:q.lineTo(p[0],H-p[1])
  if close:q.close()
  if col:c.setFillColor(HexColor(col))
  if stroke:c.setStrokeColor(HexColor(stroke));c.setLineWidth(max(lw,.39))
  if dash:c.setDash(dash)
  c.drawPath(q,fill=int(bool(col)),stroke=int(bool(stroke)))
  if dash:c.setDash([])
 def poly(self,pts,col=ink,lw=1,dash=None):self.path(pts,None,col,lw,False,dash)
 def line(self,x,y,x1,y1,col=line,lw=.72,dash=None):
  c=self.c;c.setStrokeColor(HexColor(col));c.setLineWidth(max(lw,.39))
  if dash:c.setDash(dash)
  c.line(x,H-y,x1,H-y1)
  if dash:c.setDash([])
 def ellipse(self,x,y,rx,ry,col=None,stroke=None,lw=1):
  c=self.c
  if col:c.setFillColor(HexColor(col))
  if stroke:c.setStrokeColor(HexColor(stroke));c.setLineWidth(max(lw,.39))
  c.ellipse(x-rx,H-y-ry,x+rx,H-y+ry,fill=int(bool(col)),stroke=int(bool(stroke)))
 def dot(self,x,y,r,col=ink,stroke=None,lw=1):self.ellipse(x,y,r,r,col,stroke,lw)
 def clip(self,x,y,w,h):
  c=self.c;c.saveState();q=c.beginPath();q.rect(x,H-y-h,w,h);c.clipPath(q,stroke=0)
 def restore(self):self.c.restoreState()
 def txt(self,s,x,y,n=12,col=ink,f='sans',a='left',w=None,tracking=0,**kw):
  if s==None:return
  s=str(s);t=size(s,f,n)+max(0,len(s)-1)*tracking
  if w and t>w+.15:
   if n*w/t<n*.80:self.warn('tight',s[:42],round(n*w/t,2))
   n=(n*w/t);tracking*=w/t;t=w
  l=x if a=='left' else x-t/2 if a=='center' else x-t
  if l<-.6 or l+t>W+.6 or y>H+.1 or y-n<-2:self.warn('edge',s[:36],[round(l),round(y),round(t)])
  self.charinfo[f].update(s)
  self.fitdata.append([s,round(l,1),round(y,1),round(n,2),round(t,1),f])
  c=self.c;c.setFillColor(HexColor(col));c.setFont(f,n)
  if tracking:
   b=c.beginText(l,H-y);b.setFont(f,n);b.setCharSpace(tracking);b.textOut(s);b.setCharSpace(0);c.drawText(b)
  else:c.drawString(l,H-y,s)
  return t
 def warn(self,*o):self.warnings.append([self.num,self.key,*o])
 def link(self,key,x,y,w,h):
  key=self.alias.get(key,key)
  self.c.linkRect('',key,(x,H-y-h,x+w,H-y),relative=1,thickness=0);self.links.append([self.num,key]);self.anchors.append([key,x,y,w,h])
 def para(self,s,x,y,w,n=13,lead=None,col=muted,f='sans',maxy=None,**kw):
  lead=lead or n*1.67
  lines=wrap(s,w,n,f)
  for row in lines:self.txt(row,x,y,n,col,f,w=w+n*.60);y+=lead
  if maxy and y-lead>maxy+.8:self.warn('overrun',round(y-lead-maxy,1),s[:26])
  return y
 def notes(self,entries,x,y,w,bottom=600,n=13.2,lead=21.6,min_gap=12,cap=16,high=27,col=None):
  if not entries:return
  col=col or self.bcol
  def measure(n,lead):return sum(26+(len(wrap(t,w,n))-1)*lead for k,t in entries)+(len(entries)-1)*(cap+min_gap)
  ori=n
  while measure(n,lead)>bottom-y and n>10.7:n-=.22;lead-=.42
  if n<ori-1.92:self.warn('small',round(n,2),entries[0][0])
  gap=min(high,min_gap+max(0,bottom-y-measure(n,lead))/max(1,len(entries)-1))
  for i,(head,body) in enumerate(entries):
   self.txt(head,x,y,cap,col,'bold',w=w)
   y=self.para(body,x,y+25,w,n,lead,muted,maxy=bottom)-lead+gap+cap
  return y
 def image(self,k,x,y,w,h,fit='cover',crop=(0,0,1,1),pos=(.5,.5),bg=None):
  if k in (None,''):return
  if not (wd/'plates'/(k+'.jpg')).exists():raise FileNotFoundError(k)
  if bg:self.rect(x,y,w,h,bg)
  self.included.add(k);self.platekeys.append(k)
  fn=convertpath(k);im=Image.open(fn);iw,ih=im.size;im.close();sx,sy,ww,hh=crop
  frame=x,y,w,h
  if fit=='cover':x,y,w,h=extend(x,y,w,h)
  if fit=='contain':q=min(w/(iw*ww),h/(ih*hh))
  else:q=max(w/(iw*ww),h/(ih*hh))
  ow=iw*q;oh=ih*q;left=x+(w-ow*ww)*pos[0]-ow*sx;top=y+(h-oh*hh)*pos[1]-oh*sy
  l,t,a,b=frame
  self.views.append((k,l,t,a,b,round(72/q/PT,1),[(l-left)/ow,(t-top)/oh,a/ow,b/oh]))
  self.clip(max(x,left+ow*sx),max(y,top+oh*sy),min(w,ow*ww),min(h,oh*hh))
  self.c.drawImage(fn,left,H-top-oh,ow,oh);self.restore()
 def cap(self,s,x,y,w,n=10.6,col=muted):self.txt(s,x,y,n,col,'sans',w=w)
 def header(self,title=None,kicker=None,sub=None,col=None):
  col=col or self.bcol
  self.txt(self.sectitle,M,37,11.3,col,'bold',tracking=1.75)
  if self.chapterkey in self.mark:self.link(self.chapterkey,M-4,16,151,28)
  if kicker:self.txt(kicker,R,37,11.5,muted,'sans','right',w=530,tracking=.85)
  self.txt(title or self.bn,M-1,91,36,ink,'display',w=CW,tracking=.23)
  if sub:self.txt(sub,M,124,14.2,muted,'sans',w=CW)
 def footer(self):
  outside=R if self.num%2 else M
  direction=-1 if self.num%2 else 1
  at=lambda l:outside+direction*l
  place='right' if self.num%2 else 'left'
  self.line(M,635,R,635,line,.62)
  self.txt(str(self.num),outside,658,14.55,ink,'demi',place)
  if self.secno:self.line(at(39),648,at(39),658,self.bcol,1.2)
  self.link('names',min(at(-4),at(34)),636,38,39)
  if self.secno:
   self.txt(self.sectitle,at(55),657,10.95,muted,'sans',place,tracking=1.55)
   self.link(self.chapterkey,min(at(45),at(222)),636,177,39)
  x=R-159 if self.num%2==0 else M
  self.txt('潮湾市',x,657,10.8,ink,'bold',tracking=1.64)
  self.txt('城市与建筑',x+53,657,10.65,self.bcol,'sans',tracking=1.32)
  self.line(x+43,648,x+43,657,line,.74)
  self.link('toc',x-5,636,122,39)
  self.txt('索引',x+158,657,10.55,muted,'sans','right',tracking=1.18)
  self.link('buildindex',x+119,636,48,39)
 def marker(self,index,x,y,r=9,col=accent):
  self.dot(x,y,r,col,white,1.15);self.txt(str(index),x,y+r*.34,r*1.01,white,'num','center',w=1.57*r)
 def north(self,x,y,col=ink):
  self.path([(x,y),(x-5,y+18),(x,y+14),(x+5,y+18)],col);self.txt('N',x,y-4,9.7,col,'num','center')
 def rule(self,x,y,w,label):
  self.line(x,y,x+w,y,ink,1);self.line(x,y-3,x,y+1,ink,1);self.line(x+w,y-3,x+w,y+1,ink,1)
  self.txt(label,x+w/2,y-5,9.6,ink,'demi','center')
 def captioned(self,key,caption,x,y,w,h,**opts):
  self.image(key,x,y,w,h,**opts);self.cap(caption,x,y+h+17.5,w)
 def label(self,s,x,y,col=ink,bg=paper,n=10.5):
  w=size(s,'bold',n)+12;self.rect(x-w/2,y-n/2-4,w,n+8,bg);self.txt(s,x,y+n*.36,n,col,'bold','center')
P=Press()
