"""潮湾市｜城市与建筑。图文编排、公用图例与分章版式。"""
from plates import *
import functools
seafoam='#BDD9D1';bronze='#A24D31';lacquer='#B84932';forest='#165554';indigo='#254761';brass='#AE7633';colour='#EDF1E9';taro='#64647B'
def field(n):return 'field_'+n
def detail(n):return 'detail_'+n
def add(k,t,fn,lv=1):P.add(k,t,fn,lv)
def caption(s,x,y,w,n=10.9,col=muted):return P.para(s,x,y,w,max(10.75,n),max(10.75,n)*1.46,col,maxy=626)
def mast(topic,tag=None,t=None,k=None,tc=None,bc=None,at=88):
 col=tc or P.bcol
 if t is None:t=P.sectitle
 if P.secno:
  P.txt(f'{P.secno:02d}',M,38,11.9,col,'demi',tracking=.3)
  P.line(M+24,34,M+43,34,col,1.1)
  P.txt(t,M+55,38,11.85,col,'bold',tracking=1.46,w=325)
 else:P.txt(t,M,38,11.85,col,'bold',tracking=1.46,w=340)
 if k or P.chapterkey in P.mark:P.link(k or P.chapterkey,M-5,13,240,31)
 if tag:P.txt(tag,R,38,11.1,soft,'sans','right',tracking=1.05,w=465)
 if topic:P.txt(topic,M-1,at,34.7,bc or ink,'display',tracking=.32,w=CW)
def headline(title,x,y,w,n=32.5,face='display',col=ink,tracker=.52):
 for row in title.split('\n'):
  P.txt(row,x,y,n,col,face,w=w,tracking=tracker);y+=n*1.32
 return y
def body(t,x,y,w,end=612,n=14.1,lead=None,col=ink,f='sans',pad=11):
 if f=='sans' and n>=13.32 and col in (ink,muted,deep):f='song';n+=.48
 if isinstance(t,str):t=t.split('\n')
 pars=[z for z in t if z]
 if not pars:return y
 lead=lead or n*1.68
 lineht=lead/n;ori=n;arm=pad
 while True:
  parlines=[wrap(z,w,n,f)for z in pars];count=sum(len(z)for z in parlines)
  last=y+(count-1)*lead+(len(pars)-1)*pad
  if last<=end+.25 or n<=11.3:break
  n-=.17;lead=n*lineht;pad=min(arm,n*.69)
 if n<ori-2.05:P.warn('dense',round(n,2),pars[0][:13])
 if last>end+.45:P.warn('body',round(last-end,1),pars[0][:23])
 for q in parlines:
  for j,row in enumerate(q):
   extra=(w-size(row,f,n))/max(1,len(row)-1)
   tr=extra if 0<extra<n*.058 and j<len(q)-1 else 0
   P.txt(row,x,y,n,col,f,w=w+.35*n,tracking=tr);y+=lead
  y+=pad
 return y-pad-lead
def item(num,x,y,t,w,col=None,key=None,n=12.2):
 P.txt(f'{num:02}',x,y,11,col or P.bcol,'demi')
 P.txt(t,x+24,y,n,ink,'sans',w=w-29)
 if key:P.link(key,x-3,y-17,w,24)
def listing(items,x,y,w,cols=2,gap=24,n=11.8,col=None):
 for i,t in enumerate(items):item(i+1,x+i%cols*w/cols,y+i//cols*gap,t if type(t)==str else t[0],w/cols,col,n=n)
 return y+math.ceil(len(items)/cols)*gap
def photo(k,x,y,w,h,**opts):
 if callable(k):return k(x,y,w,h)
 if type(k)in (list,tuple):return P.image(k[0],x,y,w,h,**{**opts,**k[1]})
 P.image(k,x,y,w,h,**opts)
def fade(x,y,w,h,col=deep,lower=.82,raw=.0,power=1.2,horizontal=False):
 from reportlab.pdfbase import pdfdoc as doc
 # 单一连续灰度透明蒙版。消除窄条之间的拼缝，放大时也保持平滑。
 x,y,w,h=extend(x,y,w,h)
 c=P.c;c.saveState()
 c.translate(x,H-y-h)
 ref=c._doc.Reference;pd=doc.PDFDictionary;pn=doc.PDFName
 function=doc.PDFExponentialFunction([raw],[lower],power)
 axis=(0,0,w,0) if horizontal else (0,h,0,0)
 shading=doc.PDFAxialShading(*axis,function,'DeviceGray',Extend='[true true]')
 resources=pd(dict(Shading=pd(dict(Shade=ref(shading)))))
 group=pd(dict(S=pn('Transparency'),CS=pn('DeviceGray'),I='true'))
 mask=doc.PDFStream(pd(dict(Type=pn('XObject'),Subtype=pn('Form'),Group=group,
           BBox=doc.PDFArray([0,0,w,h]),Resources=resources)),b'/Shade sh\n')
 gloss=pd(dict(S=pn('Luminosity'),G=ref(mask)))
 ident='SoftTone'+str(len(c._extgstate._c))
 c._extgstate._c[('SMask',ref(gloss))]=ident
 c._code.append('/'+ident+' gs')
 c.setFillColor(HexColor(col));c.rect(0,0,w,h,stroke=0,fill=1)
 c.restoreState()
def linkline(k,label,x,y,w,col=None,co=ink,n=12.35):
 col=col or P.bcol
 P.txt(label,x,y,n,co,'sans',w=w-36)
 P.txt(str(P.p(k)),x+w,y,12,col,'demi','right')
 P.link(k,x-4,y-18,w+6,26)
def chapter(k,title,english,text,pic,col=green,cap=None,style=0):
 num=P.chapter(k,title,english,text,col)
 def cover():
  P.exempt=True
  if style==0:
   photo(pic,0,0,W,481)
   P.rect(0,481,W,H-481,deep)
   P.txt(num,M-1,528,19,gold,'med',tracking=.7)
   P.line(M+41,521,M+67,521,seafoam,1)
   P.txt(english.upper(),M+80,526,11.1,seafoam,'demi',tracking=1.8,w=352)
   P.txt(title,M-2,591,46.5,paper,'display',tracking=2.3,w=414)
   body(text,486,537,421,621,14.6,24.8,paper)
   if cap:P.txt(cap,M,648,10.6,seafoam,'sans',w=705)
  elif style==1:
   photo(pic,0,0,W,H);fade(0,235,W,H-235,deep,.96,.0,1.04)
   P.txt(num,M,487,20,'#EDCE80','med')
   P.line(M+37,480,M+60,480,paper,.8)
   P.txt(english.upper(),M+76,485,11.7,paper,'demi',tracking=2.1,w=670)
   P.txt(title,M-2,555,51,paper,'display',tracking=3,w=440)
   body(text,506,518,401,612,14.8,24.7,pearl)
   if cap:P.txt(cap,M,625,11.1,seafoam,'sans',w=431)
  else:
   P.rect(0,0,W,H,col);photo(pic,395,0,W-395,H)
   P.txt(num,M,76,32,gold,'med')
   P.txt(english.upper(),M,108,11.4,paper,'demi',tracking=1.68,w=306)
   P.txt(title,M-1,229,40,paper,'display',tracking=1.25,w=315)
   body(text,M,304,294,514,15,26,pearl)
   if cap:body(cap,M,592,300,638,11.2,17,seafoam)
  P.txt(str(P.num),R,648,12.5,paper,'demi','right')if style!=2 else None
  P.link('toc',0,465 if style<2 else 0,442,193 if style<2 else H)
 add(k,title,cover,0)
def feature(k,name,tag,pic,cap,lead,essay,where=None,short=None,lev=1,register=True,ht=382):
 """A full-width establishing view with a locational essay."""
 if register:P.register(k,name,where or tag)
 def view():
  P.exempt=True
  photo(pic,0,0,W,ht)
  P.txt(tag,M,ht+33,11.6,P.bcol,'bold',tracking=1.4,w=343)
  P.txt(name,M-2,ht+87,38,ink,'display',tracking=.95,w=355)
  body(lead,M,ht+126,350,615,16.15,25.2,muted,'song')
  body(essay,426,ht+38,490,593,13.97,22.9,ink)
  if cap:caption(cap,426,617,491,n=10.3,col=soft)
  P.footer()
  P.link(P.chapterkey,M-5,ht+8,330,40)
 add(k,short or name,view,lev)
def scene(k,title,tag,pic,cap,text,where=None,lev=2,swap=False,crop=None,lower=None,blurb=None):
 def content():
  mast(title,tag,where)
  xx=389 if swap else M;tx=M if swap else 607
  photo(pic,xx,120,528,445,**(crop or {}))
  caption(cap,xx,588,524,10.9)
  y=143
  if blurb:
   v=body(blurb,tx,y+2,307,241,17.3,27.2,P.bcol,'song');y=v+46
  if lower:
   body(text,tx,y,309,456,14.05,23.75)
   P.line(tx,485,tx+308,485,line,.6)
   P.txt(lower[0],tx,515,14.3,P.bcol,'bold',w=305)
   body(lower[1],tx,544,307,608,12.6,20.6,muted)
  else:body(text,tx,y,309,603,14.4,24.5,pad=17)
 add(k,(where+' · 'if where else '')+title,content,lev)
def pair(k,title,tag,cases,where=None,lev=2,height=278):
 def content():
  mast(title,tag,where)
  for i,(pic,head,text)in enumerate(cases):
   x=M+449*i
   photo(pic,x,118,425,height);y=118+height
   P.txt(head,x,y+34,18.6,P.bcol,'display',w=422,tracking=.53)
   body(text,x,y+65,422,608,13.65,22.1,pad=7.6)
 add(k,(where+' · 'if where else '')+title,content,lev)
def horizon(k,title,tag,pic,caption_,paras,where=None,lev=2,ht=290):
 def page():
  mast(title,tag,where);photo(pic,M,114,CW,ht)
  caption(caption_,M,134+ht,CW,10.7)
  for i,t in enumerate(paras):
   body(t,M+i*452,175+ht,421,608,14.15,23.75,pad=9)
 add(k,(where+' · 'if where else '')+title,page,lev)
def localmap(bounds,pts=(),track=False,style='gallery',high=False,scale=True,labels=None,highlight=None,poi=None):
 def mapview(x,y,w,h):
  xy,r=base(x,y,w,h,bounds,highlight,style,track=track,highway=high,scale=scale,shade=True,poi=poi)
  if pts:pins(xy,pts,x,y,w,h,P.bcol,9.3)
  if labels:
   for pt,title,*delta in labels:
    a,b=xy(*position(pt));dx,dy=delta or [0,0]
    if abs(dx)+abs(dy)>15:P.line(a,b,a+dx,b+dy,ink,.7);P.dot(a,b,1.7)
    P.label(title,a+dx,b+dy,ink,pearl,10.3)
  return xy,r
 return mapview
def location(k,title,tag,bounds,points,essay,where=None,pic=None,cap=None,track=True,lev=2,**opts):
 def page():
  mast(title,tag,where);localmap(bounds,points,track,**opts)(M,116,526,395)
  listing(points and [s for _,s in points],M,544,529,2,24,11.7)
  tx=603
  if pic:
   photo(pic,tx,116,314,187)
   caption(cap,tx,323,313,10.65);yy=374
  else:yy=146
  body(essay,tx,yy,310,607,14,23.3,pad=13)
 add(k,(where+' · 'if where else '')+title,page,lev)
def floorplate(k,house,title,level,plane,pic,cap,essay,pts,vis=None,crop=None,over=None,north=True,tint=True,ht=None,small=False,where=None,lev=2,guide=None,flip=False):
 """Architectural chart, locator numbers, a field photograph, and a short essay."""
 def page():
  mast(title,level,where or house)
  dd=ht or (418 if len(pts)<=6 else 397 if len(pts)<=8 else 372)
  xp=R-527 if flip else M
  if vis:vis(xp,117,527,dd)
  else:showplan(xp,117,527,dd,plane,features=pts,loc=crop,over=over,north=north,tint=tint)
  listing(pts,xp,117+dd+29,527 if flip else 540,2,24,11.93)
  x=M if flip else 604;w=313
  if pic:
   hh=164 if small else 201
   photo(pic,x,117,w,hh)
   z=caption(cap,x,hh+137,w,10.5,soft)
   body(essay,x,z+27,w,609,13.85,23,pad=12)
  else:
   y=142
   if cap:y=body(cap,x,y,w,278,18.1,29.5,P.bcol,'song')+47
   body(essay,x,y,w,609,14.2,24.2)
  if guide:
   anchor,label=guide;linkline(anchor,label,M,617,255)
 add(k,house+' · '+title,page,lev)
def notespread(k,title,chaptertitle,tag,draw,essays,lev=2,bottom=428):
 def page():
  mast(title,tag,chaptertitle);draw(M,119,CW,bottom-119)
  dx=28;ww=(CW-dx*(len(essays)-1))/len(essays)
  for j,(head,t)in enumerate(essays):
   x=M+j*(ww+dx);P.txt(head,x,bottom+37,16.7,P.bcol,'display',w=ww)
   body(t,x,bottom+66,ww,610,13.5,22.3)
 add(k,(chaptertitle+' · 'if chaptertitle else '')+title,page,lev)
