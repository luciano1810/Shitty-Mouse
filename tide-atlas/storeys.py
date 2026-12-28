"""分层轴测，以场地平面为依据，拉开层距以显示相邻关系。"""
from folio import *
from precision import bayboundary
def layerchart(key,title,hid,bname,items,subtitle,tag,main=green):
 def page():
  if hid=='wanxinli':
   from cutaways import westcut
   return westcut(items)
  mast(title,tag,bname)
  first=F[hid];levels=len(first);y1=173;y2=555;step=(y2-y1)/(levels-1)
  if hid=='wanxinli':bounds=(196,80,243,117);width=287
  elif hid=='newBay':bounds=(585,203,654,249);width=303
  else:bounds=(1252,636,1327,675);width=331
  x0,z0,x1,z1=bounds;u=(x0+x1)/2;v=(z0+z1)/2;scale=width/((x1-x0)+.385*(z1-z0))
  projected=lambda a,b:(207+scale*((a-u)-.385*(b-v)),scale*(.128*(a-u)+.355*(b-v)))
  yy=lambda i:y2-step*i
  for i,p in enumerate(first):
   dst,head,body_=items[i]
   xz=lambda X,Z:(projected(X,Z)[0],yy(i)+projected(X,Z)[1])
   q=lambda X,Z:xz(X+p['x0'],Z+p['y0'])
   def poly(v,fill,edge=None,weight=.59):P.path([xz(a,b)for a,b in v],fill,edge,weight)
   def slab(pts,col,edge=green,thick=5):
    top=[xz(*ab)for ab in pts]
    base=[(a,b+thick)for a,b in top];P.path(base,edge)
    for j,pt in enumerate(top):
     t=(j+1)%len(top)
     if pt[0]>top[t][0]:P.path([pt,top[t],base[t],base[j]],edge)
    P.path(top,col,edge,.76)
   col=(['#BED5C5','#E5C791','#BCDCD3','#DFB593','#ABC7CC','#E4BE75','#C5D2CC'])[i]
   if hid=='newBay':
    slab(vertices(bayboundary(i),.117),col,ink)
    if i in [2,3,4]:
     poly(disk(dt['tree']['x'],221,9.3,5.35),paper,green)
     poly(disk(dt['tree']['x'],221,3.1),green)
     for sp in C['bayShops'][i-2]:
      poly(rectpoly(sp['x']-4.4,sp['z']-3.35,8.8,6.7),mix(col,pearl,.55),ink,.37)
    if i==1:
     poly(rectpoly(613.2,233.2,29.6,15.6),'#8C9E9D',deep)
     for tx,tz,_,sh in dt['parked']:poly(rectpoly(tx-.86,tz-1.6,1.72,3.2),sh,ink,.32)
   elif hid=='marina':
    pts=[[max(1252,a),max(636,b)]for a,b in C['marina']['outline']if b>=636]
    pts=sorted(set(map(tuple,pts)),key=lambda t:math.atan2(t[1]-655.5,t[0]-1289.5))
    if i<=3:slab(pts,col,ink)
    if i>=3:slab(rectpoly(1260,641,53,28),mix(col,pearl,.42),ink,3.35)
    if i==3:
     for xx,zz in [(1318,645),(1321,653),(1318,664),(1316,668),(1256,657),(1256,648),(1295,672),(1274,672)]:
      P.dot(*xz(xx,zz),3.84,green,pearl,.66)
    if i in [0,1,2]:
     poly(rectpoly(1286.8,636.2,5.4,38.4),mix(col,pearl,.89),ink,.35)
     if i>0:poly(disk(1289.5,655,9,5.9),'#FBFAEC',deep,.65)
     for rx in p['rooms']:
      if rx['w']>17:continue
      poly(rectpoly(p['x0']+rx['x']+.52,p['y0']+rx['y']+.52,rx['w']-1,rx['h']-1),mix(col,pearl,.58),ink,.37)
   else:
    tiles=list(tile_rows(p))
    # Draw contiguous plan strips and only the edges exposed to air.
    for delta,fc in [(4.8,ink),(0,col)]:
     for ix,j,w,h,ch in tiles:
      P.path([(a,b+delta)for a,b in [q(u1,v1)for u1,v1 in rectpoly(ix,j,w,1)]],fc,fc,.3)
    for ix,j,w,h,ch in tiles:
     for u1 in range(ix,ix+w):
      for m,n,m1,n1,di,dj in [(0,0,1,0,0,-1),(0,1,1,1,0,1),(0,0,0,1,-1,0),(1,0,1,1,1,0)]:
       if not (0<=j+dj<p['h']and 0<=u1+di<p['w']and p['grid'][j+dj][u1+di]!='#'):
        P.line(*q(u1+m,j+n),*q(u1+m1,j+n1),ink,.78)
    if i<=3:poly(rectpoly(202,82,3,2),paper,green)
    if i==3:
     for part in p['rooms']:poly(rectpoly(p['x0']+part['x'],p['y0']+part['y'],part['w'],part['h']),pearl,ink,.56)
    if i==5:
     P.dot(*xz(223.7,90.8),7,gold,ink,1.15)
     P.dot(*xz(223.7,90.8),2.9,pearl,ink,.66)
   for s0 in ['stairs','elevator']:
    s=p.get(s0)
    if s and 'gx'in s:poly(rectpoly(p['x0']+s['gx'],p['y0']+s['gy'],s['w'],s['h']),bronze if s0=='stairs'else green,paper,.65)
   for sr in p.get('rooms',[]):
    if hid!='wanxinli' and i>=3:continue
    if hid=='wanxinli' and i==3:continue
    if hid=='marina':continue
    P.dot(*q(sr['x']+sr['w']*.5,sr['y']+sr['h']*.5),1.95,bronze,pearl,.5)
   xx=410;y=yy(i)
   P.line(xx-17,y-28,R,y-28,line,.52)
   P.txt(p['label'],xx,y+2,15.5,main,'demi',w=52)
   P.txt(head,xx+61,y+2,15.8,ink,'display',w=366)
   P.txt(body_,xx+61,y+24,11.92,muted,'sans',w=426)
   if dst:P.txt(str(P.p(dst)),R,y+2,12,main,'med','right');P.link(dst,xx-10,y-23,R-xx+14,55)
  P.txt(subtitle,M,615,10.8,soft,'sans',w=CW)
 add(key,bname+' · '+title,page,2)
def placesof(p,terms):
 fields={t['label']:t for t in p['rooms']if t.get('label')};ls=[]
 for a in terms:
  if isinstance(a,str):
   v=fields[a];ls.append((a,v['x']+v['w']/2,v['y']+v['h']/2))
  else:ls.append(a)
 return ls
def fp(k,i,title,tag,pic,cap,text,marks,**kw):
 p=F[k][i];b=p['buildingName']
 pts=placesof(p,marks)
 if (k=='wanxinli' and i in (0,1,2,4,5)) or (k=='newBay'and i in (3,5,6)) or (k=='marina'and i in (1,4)):
  def imaged():
   mast(title,tag,b)
   flip=i in (1,4,6)
   xx=395 if flip else M;px=M if flip else 600
   photo(pic,xx,116,522,284)
   caption(cap,xx,421,518,n=10.76)
   body(text,xx,464,517,610,13.88,22.89,pad=8.8)
   hh=286 if k=='wanxinli' else (187 if k=='newBay'and i>4 else 228)
   P.txt('楼层平面',px,135,12.5,P.bcol,'bold',tracking=1.46)
   P.txt(p['label'],px+312,135,13.2,P.bcol,'demi','right')
   showplan(px,154,317,hh,p,features=pts)
   if len(pts)<=4 and k!='wanxinli':
    for j,v in enumerate(pts):
     yy=154+hh+36+j*40
     item(j+1,px,yy,v[0],310,n=12.75)
     if j+1<len(pts):P.line(px,yy+14,px+312,yy+14,line,.57)
   else:
    listing(pts,px,154+hh+34,320,2,31,12.14)
   P.line(px,580,px+315,580,line,.7)
   key0={'newBay':'baylevels','wanxinli':'wlevels','marina':'mlevels'}[k]
   linkline(key0,b+('剖视图'if key0=='wlevels'else'分层图'),px,606,313,n=11.7)
  add(k+str(i),b+' · '+title,imaged,2)
 else:floorplate(k+str(i),b,title,tag,p,pic,cap,text,pts,**kw)
