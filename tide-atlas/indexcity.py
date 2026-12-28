"""卷末地名索引。页码全部由实际篇目换算。"""
from folio import *
from trains import sviews
def indexcity():
 P.chapter('buildindex','建筑与地名索引','Gazetteer','建筑、街区和车站。',green)
 def buildings():
  mast('建筑与地标','按正文页次排列    点选剖视页码可直接翻阅','潮湾市   索引',k='toc')
  ls=P.fronts+[('xiguanInterchange','西关站','海湾线与南北线')]
  ls=sorted(ls,key=lambda a:P.p(a[0]))
  drawn={'wanxinli':'wlevels','newBay':'bayEnds','tvTower':'tvtable','musicHall':'musiccut','museum':'museumcut','hospital':'upperAir','planning':'planningGuide','policeStation':'policePlans','stadium':'jsection','parkingWing':'parkarrive','hospitalWest':'hospitalCut'}
  drawn.update({'high'+a['name']:'inside_'+k for k,a in read('nine').items()})
  rows=math.ceil(len(ls)/2)
  for i,(k,t,g)in enumerate(ls):
   x=M+i//rows*451;y=138+26.9*(i%rows)
   P.line(x,y-18.4,x+423,y-18.4,green if not i%rows else line,.56)
   P.txt(t,x,y,13.55,ink,'bold',w=160)
   P.txt(g,x+(148 if k in drawn else 166),y,11.65,muted,'sans',w=166 if k in drawn else 205)
   P.txt(str(P.p(k)),x+423,y,13.25,green,'demi','right')
   if k in drawn:
    ref=drawn[k]
    P.txt('剖视',x+323,y,10.9,bronze,'sans')
    P.txt(str(P.p(ref)),x+374,y,11.7,bronze,'demi','right')
    P.link(ref,x+317,y-18.3,65,26.6)
    P.link(k,x-3,y-18.3,318,26.6)
    P.link(k,x+384,y-18.3,42,26.6)
   else:P.link(k,x-3,y-18.3,428,26.6)
 P.add('buildindex','建筑与地标',buildings,0,sec='buildindex')
 def names():
  mast('街区与车站','十五个街区   十七座地铁站','潮湾市   索引',k='toc')
  for x,t in [(M,'街区'),(494,'地铁站')]:
   P.txt(t,x,136,15.7,green,'bold',tracking=1.15);P.line(x,150,x+423,150,green,.65)
  reg=['海角站、钟楼街','西岸学校与社区','骑楼站、榕树街','海湾中央站、电视塔','榕荫里站、南港大道','足球场、音乐厅、两座展馆','南港站、码头路','东埠港站、水产街','风帆湾、白帆电厂路','剧场街、白帆站','帆影汇、白帆机场','鹭湾站、晒网场市集','青岬站、环海公路','望潮街站、双岛大桥','客轮栈桥、岛心草坡']
  for i,d in enumerate(dist):
   k='area'+str(i+1);y=172+26*i
   P.rect(M,y-11,5.1,12.5,zonecolors[i]);P.txt(f'{i+1:02d}',M+13.5,y,11.4,mix(zonecolors[i],ink,.56),'demi')
   P.txt(d['name'],M+37,y,13.3,ink,'bold')
   P.txt(reg[i],M+150,y,11.89,muted,'sans')
   P.txt(str(P.p(k)),M+423,y,12.8,green,'demi','right');P.link(k,M-3,y-17,427,25)
  P.line(M,558,M+423,558,line,.63)
  for j,(k,t) in enumerate([('allmap','城市全图'),('busatlas','公交'),('railmap','地铁')]):linkline(k,t,M+152*j,591,119)
  for i,s in enumerate(D['stops']):
   x=494;y=172+26*i
   tags=[(r['code'],q['code'])for r in rail for q in r['stops']if s['name']==q['name']]
   dest=sviews.get(s['id'],'rail'+tags[0][0])
   P.txt(s['name'],x,y,13.3,ink,'bold');P.link(dest,x-3,y-17,147,25)
   for j,(code,t)in enumerate(tags):
    x1=x+151+j*65
    P.line(x1,y-4,x1+10,y-4,rc[code],2.9)
    P.txt(t,x1+16,y,11.6,rc[code],'demi')
    P.link('rail'+code,x1-4,y-17,56,25)
   P.txt(str(P.p(dest)),R,y,12.8,green,'demi','right')
   P.link(dest,R-42,y-17,47,25)
 P.add('names','街区与车站',names,1,sec='buildindex')
 def last():
  P.exempt=True
  photo('spire_cape2',0,0,W,H)
  fade(0,414,W,266,deep,.93,0,1.02)
  P.txt('潮湾市',M,591,29,paper,'display',tracking=4.5)
  P.txt('TIDE BAY',M+2,624,11.8,pearl,'demi',tracking=4.25)
  P.txt('外海，日暮',R,624,12.8,paper,'song','right',tracking=2.8)
  P.link('cover',0,0,W,H)
 P.add('end','外海，日暮',last,0,sec='back')
