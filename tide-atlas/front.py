"""扉页、篇目与城市总图"""
from folio import *
def front():
 def first():
  P.exempt=True
  photo('pier_coverport',0,0,W,H)
  P.txt('TIDE BAY',R-16,78,14.5,deep,'demi','right',tracking=5.8)
  P.txt('潮湾市',R-6,207,114.5,deep,'display','right',tracking=8.8)
  P.line(R-378,249,R-212,249,deep,.84)
  P.txt('城市与建筑',R-14,258,24.8,deep,'song','right',tracking=10.9)
  P.link('toc',0,0,W,H)
 add('cover','潮湾市  ·  城市与建筑',first,0)
 def intro():
  P.exempt=True
  P.rect(0,0,W,H,deep);photo('field_wharf',0,0,515,553,pos=(.602,.5))
  x=557
  P.txt('开卷',x,78,12.5,gold,'bold',tracking=3.2)
  P.txt('三座桥，一片海',x,158,36.4,paper,'display',tracking=1.25)
  body('从鹭湾的栈桥往北望，海上横着一道红拱。几分钟以前，车窗外还是南港的厂房。过了青岬大桥，迎面已是满街红瓦。\n在潮湾，一座桥的两头，往往就是两种截然不同的街景。白帆大桥这头，货仓和冷库挤在岸边。那头，来听戏的人在剧场街下车。再往南，双岛大桥把客轮码头和望潮街的旅店接在了一起。\n三座桥围出一片内海。想从海上看看这座城，可以到帆影码头搭一班船。',x,211,352,531,15.7,26.45,paper,'song',14)
  P.line(x,564,909,564,'#56817F',.68)
  P.txt('清岬岛西岸',M,592,14.2,gold,'song',tracking=1.8)
  P.txt('在鹭湾渔村，沿街的小铺和伸入海里的栈桥只隔着一条路。',M,621,12.35,seafoam,'sans')
  P.link('area12',M,565,435,71)
  for j,(t,k)in enumerate([('青岬大桥','bridge2'),('白帆大桥','bridge1'),('双岛大桥','bridge3')]):
   a=x+124*j;P.txt(t,a,597,12.35,paper,'sans');P.txt(str(P.p(k)),a,624,14,gold,'demi');P.link(k,a-3,571,104,68)
  P.txt('2',M,657,12.5,paper,'med')
  P.link('toc',x-4,38,91,55)
 add('intro','三座桥，一片海',intro,1)
 def contents():
  mast('目录','TIDE BAY     /     CITY AND ARCHITECTURE','潮湾市   城市与建筑',k='cover')
  chapters=P.chapters
  ncol=math.ceil(len(chapters)/2)
  for j,(k,t,en,desc,c)in enumerate(chapters):
   h=398/ncol;x=M+(j//ncol)*452;y=134+j%ncol*h
   P.line(x,y,x+422,y,muted if not j%ncol else line,.65)
   P.txt('%02d'%(j+1),x,y+30,12.5,c,'demi')
   P.txt(t,x+40,y+31,19.4,ink,'display',tracking=1.02,w=326)
   P.txt(en.upper(),x+41,y+50,9.8,soft,'med',tracking=1.12,w=324)
   P.txt(str(P.p(k)),x+420,y+31,15.35,c,'med','right')
   P.link(k,x-3,y,428,h)
  P.line(M,545,R,545,muted,.73)
  for i,(k,t)in enumerate([('allmap','城市总图'),('bird','全城鸟瞰'),('names','街区与车站索引')]):linkline(k,t,M+302*i,581,267,n=14)
  P.line(M,607,R,607,line,.6)
 add('toc','目录',contents,0)
 def chart():
  P.exempt=True
  x=M;P.txt('潮湾市全图',x,65,31.8,ink,'display',tracking=2.6)
  P.txt('主城   白帆岛   清岬岛   外海',R,64,12.3,green,'sans','right',tracking=1.1)
  w=CW;h=474
  xy,r=base(M,92,w,h,(-132,-57,1914,998),highlight='all',style='simple',scale=False)
  # 跨水段两侧缘线在城市全图上保持连续，路名另引至海面。
  P.c.saveState();P.c.setLineCap(0)
  for span in D['bridges']:
   ends=[xy(span['x']+span['dx']*t,span['z']+span['dz']*t)for t in (span['start'],span['end'])]
   ww=2*span['half']*r
   P.poly(ends,'#659293',ww+.95);P.poly(ends,pearl,ww)
  P.c.restoreState()
  offsets={1:(8,0),6:(-11,-22),8:(-4,-14),9:(8,-15),11:(16,6)}
  for i,d in enumerate(dist):
   dx,dy=offsets.get(i+1,(0,0))
   a,b=xy(d['labelX'],d['labelY']);a+=dx;b+=dy
   name=d['name'];width=size(name,'bold',11.65)+33;left=a-width/2
   P.rect(left,b-10,width,20,pearl);P.rect(left,b-10,3.9,20,zonecolors[i])
   P.txt(f'{i+1:02d}',left+8,b+3.65,10.35,mix(zonecolors[i],ink,.56),'demi')
   P.txt(name,left+26.5,b+4.08,11.65,ink,'bold')
   P.link('area'+str(i+1),left-3,b-13,width+6,26)
  for l in D['lakes']:
   a,b,c,d=extent(l['points']);u,v=xy(mid(a,c),mid(b,d))
   if l['name']=='镜湖':continue
   P.txt(l['name'],u,v+4,9.25,green,'bold','center')
  for i,b in enumerate(D['bridges']):
   (a,b0),(a1,b1)=b['axis'];u,v=xy(mid(a,a1),mid(b0,b1))
   dx,dy=[(7,-24),(-35,22),(-43,-15)][i]
   P.line(u,v,u+dx,v+dy,ink,.62);P.dot(u,v,1.8)
   P.label(b['name'],u+dx,v+dy,green,'#DFEEE6',10.3);P.link('bridge'+str(i+1),u+dx-35,v+dy-13,70,26)
  route=read('sea')['nav']['route']
  P.poly([xy(pt[0],pt[1])for pt in route],ocean,1.07,[3.1,3.9])
  for u,v in [(1289,692),(1814,145)]:P.dot(*xy(u,v),3.1,green,pearl,.92)
  P.north(R-31,411);P.rule(R-128,535,r*200,'200 m')
  P.line(M,589,M+35,589,green,1.08,[3.1,3.9]);P.txt('外海客轮',M+48,593,11.9,ink,'sans')
  P.txt('沿海峡出发，绕过机场跑道，在外海南岸登岛。',M,617,11.9,muted,'sans');P.link('ferry',M,569,356,59)
  for i,(key,t)in enumerate([('roadmap','道路'),('busatlas','公交'),('railmap','地铁')]):linkline(key,t,560+129*i,600,98)
  P.footer()
 add('allmap','潮湾市全图',chart,0)
 def city():
  P.exempt=True
  P.rect(0,0,W,H,deep)
  xy=special_iso(0,18,960,595,dark=True,labels='cover')
  P.txt('隔海相望的屋顶',M,63,30.4,paper,'display',tracking=1.7)
  P.txt('潮湾市鸟瞰',M,92,12,seafoam,'sans',tracking=1.9)
  for name,loc,dest,v,xx,yy,side in [
   ('湾心里','湾心里','wanxinli',36,189,112,-1),
   ('环贸中心','环贸中心','high环贸中心',146.96,363,68,1),
   ('中央电视塔','中央电视塔','tvTower',199,477,103,1),
   ('新湾城','新湾城','newBay',26.2,521,214,1),
   ('清岬警察局','清岬警察局','policeStation',17,135,457,-1),
   ('镜湖足球场','镜湖足球场','stadium',18,294,493,-1),
   ('中央医院','中央医院','hospital',39,398,520,1),
   ('帆影汇','帆影汇','marina',18,562,564,1),
   ('白帆机场','白帆机场 T1','terminal',11,740,484,1),
   ('白帆之门','白帆之门','high白帆之门',96.55,721,240,1),
   ('外海',(1814,77),'offshore',0,889,306,-1)]:
   u,v=xy(*position(loc),v)
   target=[(u,v),(xx,yy),(xx+side*17,yy)]
   if dest=='newBay':target=[(u,v),(u+27,v+17),(xx,yy+40),(xx+17,yy+40)];yy+=40
   P.poly(target,deep,1.94);P.poly(target,'#F3D49C',.88)
   P.dot(u,v,2.65,gold,deep,1)
   ob=P.txt(name,xx+side*24,yy+4.5,12.2,pearl,'sans','left'if side>0 else 'right',tracking=1.16)
   P.link(dest,min(xx,xx+side*(ob+25))-5,yy-14,ob+34,28)
  P.line(M,614,R,614,'#4B7472',.67)
  P.txt('从西向东，高楼在镜湖以北聚成一片。越过海峡，白帆岛的楼群沿着剧场街再次升高。',M,647,13.6,paper,'song')
  P.txt('建筑索引',R-42,647,11.25,seafoam,'sans','right',tracking=1.35)
  P.txt('5',R,647,14,gold,'demi','right')
  P.link('buildindex',R-150,618,126,52)
  P.link('toc',M-6,26,216,77)
 add('bird','潮湾市鸟瞰',city,1)
