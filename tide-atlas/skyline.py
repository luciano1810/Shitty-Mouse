"""新城、白帆中心和望潮街的建筑。横街索引、九座高楼的同尺度立面。"""
from lantern import *
from sections import zinc,navy
from storeys import placesof
def nb(name):return 'neighbour_'+name
def series(name):return 'series_'+name
from towers import hills
def focal(n):return 'folio_'+n
def centre():
 def chart():
  mast('海湾新城的街与楼','纱厂路、艺术街与金融街')
  x=M;y=118;w=578;h=483
  xy,r=base(x,y,w,h,(470,5,889,331),style='gallery',track=True,shade=True)
  pts=[('环贸中心','环贸中心'),('曙光塔','曙光塔'),('银河广场','银河广场'),('铁港大厦','铁港大厦'),('市政塔','市政塔'),('南湾酒店','南湾酒店'),('中央电视塔','中央电视塔'),('新湾城','新湾城')]
  pins(xy,pts,x,y,w,h,bronze,9.5)
  for xx,zz,t in [(615,41,'湾北路'),(525,80,'纱厂路'),(751,81,'艺术街'),(801,134.5,'榕树街'),(534,239,'会展西街'),(705,273,'新城南街'),(748,165,'剧院巷'),(783,216.5,'金融街')]:
   if t=='湾北路':continue
   a,b=xy(xx,zz);P.label(t,a,b,ink,pearl,9.45)
  body('新城北站往南，街道渐渐挤进写字楼的阴影里。纱厂路沿线既有高层酒店，也有成排的百货商店。过了榕树街，电视塔在东，新湾城在西，两处都能从金融街拐进去。',655,143,261,293,13.9,23.45)
  for j,(_,n)in enumerate(pts):
   dest={'中央电视塔':'tvTower','新湾城':'newBay'}.get(n,'high'+n)
   yy=327+j*36
   P.line(655,yy-21,R,yy-21,line,.53);P.marker(j+1,665,yy-4,8.2,bronze)
   P.txt(n,688,yy,13.06,ink,'bold');P.txt(str(P.p(dest)),R,yy,12.46,green,'med','right')
   P.link(dest,654,yy-22,264,33)
 add('centre','海湾新城的街与楼',chart)
def shopping():
 malls=['时代广场','金廊商业体','中央商场','银河百货','都会广场','中城购物中心','双子广场','潮汐百货']
 notes=['纱厂路西段','纱厂路东段','艺术街西口','艺术街与云台街附近','会展大道','光华路','观澜路','白帆环岛路']
 for i,n in enumerate(malls):P.register('cotton'if i<6 else 'isledept',n,('白帆中心'if i>=6 else '海湾新城')+' · '+notes[i])
 def district():
  mast('新城的百货街','海湾新城   从新城北站到海湾中央站')
  x=M;y=114;w=487;h=390
  xy,r=base(x,y,w,h,(467,-4,804,314),style='gallery',track=['B','R'],shade=True)
  for n in malls[:6]:P.path([xy(*j)for j in bpoly(byname[n])],'#C77A58',bronze,.55)
  for a,b,t in [(536,83,'纱厂路'),(744,82,'艺术街'),(621,154,'榕树街'),(533,274,'会展西街'),(755,202,'剧院巷')]:
   P.label(t,*xy(a,b),ink,pearl,9.85)
  for i,(st,label,dx,dy)in enumerate([('north','新城北站',41,6),('central','海湾中央站',-45,2)]):
   u,v=xy(*position(st));P.label(label,u+dx,v+dy,ink,pearl,10.3)
  pins(xy,[(n,n)for n in malls[:6]],x,y,w,h,bronze,9.55)
  listing(malls[:6],M,539,515,2,27,12.55,col=bronze)
  stories=[('先到纱厂路','从新城北站向南，沿会展西街抵达纱厂路。路口两边各有一座六层百货。往西，时代广场一楼有花房和珠宝廊。往东，过了银河广场便是金廊商业体。朝北的店面有三十米宽。'),('两间店门相邻','街道往东过了会展大道，到了艺术街。中央商场和银河百货并肩而立，影城都在五楼。沿南侧人行道走，两家之间只隔着一条很窄的小巷。'),('走到地铁站南边','从艺术街折回会展大道往南，都会广场在路东。若从海湾中央站南门出来，沿光华路到新城南街，便是中城购物中心。两家商场各有七层，家居店和灯饰馆都在五楼。')]
  for i,(t,q)in enumerate(stories):
   yy=138+i*174
   P.txt(t,567,yy,18.7,P.bcol,'display',tracking=.75);body(q,567,yy+31,348,yy+135,13.56,21.1)
 add('cotton','新城的百货街',district,1)
 def floors():
  mast('在中庭碰面','百货商场   五层、六层与七层')
  photo(nb('m30'),M,117,423,280)
  caption('金廊商业体的中庭，浅水池围着一座小喷泉。',M,419,421)
  body('金廊商业体里，喷泉的水声能传到楼上。中庭一圈栏杆围出方形的天井，低头便能找到楼下水池边等你的人。\n新城的百货公司，最上两层通常留给吃饭和看电影。多出来的楼层各有去处，时代广场多一层运动用品，都会广场还多了一层家居和灯饰。',M,460,414,605,14.25,23.5)
  options=[('银河百货',5),('时代广场',6),('都会广场',7)]
  key=['中庭与精品','时装与配饰','数码与书店','运动与生活','家居与设计','美食广场','星空影城']
  palette=['#B7D5C7','#DBBD90','#79A69F','#C77953','#E0CC8E','#477B76','#244963']
  for j,(n,levels)in enumerate(options):
   u=501+144*j;v=469;r=103
   lv=[0,1,2]+([3]if levels>=6 else [])+([4]if levels==7 else [])+[5,6]
   for i,f in enumerate(lv):
    a=v-i*43;col=palette[f]
    P.path([(u,a),(u+r,a),(u+r+20,a-11),(u+20,a-11)],mix(col,pearl,.45),ink,.52)
    P.path([(u+31,a-3),(u+79,a-3),(u+89,a-8),(u+41,a-8)],ink)
    P.path([(u,a),(u+r,a),(u+r,a+9),(u,a+9)],col,ink,.56)
    P.path([(u+r,a),(u+r+20,a-11),(u+r+20,a-2),(u+r,a+9)],mix(col,ink,.25),ink,.54)
    for off in (0,101):P.line(u+off+1,a-1,u+off+1,a-29,ink,.64)
    P.txt(key[f],u+r/2,a-17,11.5,ink,'sans','center')
   P.txt(n,u+56,513,15,ink,'display','center')
   for i,sn in enumerate([['中央商场','潮汐百货'],['金廊商业体','双子广场'],['中城购物中心']][j]):
    P.txt(sn,u+56,542+i*21,11.8,muted,'sans','center')
  P.line(496,581,R,581,line,.65);P.txt('同一列的商场，楼层安排相同。',496,605,11.4,muted,'sans')
 add('gallery2','在中庭碰面',floors,2)
 location('isledept','从白帆站去看一场电影','白帆中心   观澜路与白帆环岛路',(1157,236,1453,480),[('sail','白帆站'),('双子广场','双子广场'),('潮汐百货','潮汐百货'),('白帆之门','白帆之门'),('航海中心','航海中心'),('sail-west','白帆西站')],'从白帆站往西，观澜路西侧、靠近剧场街的路口有一座六层的双子广场。顶楼是星空影城，五楼有餐馆。散场后沿街往西，能看见白帆之门的塔冠。\n沿环岛路北行，另一家影城在潮汐百货五楼。要是从白帆西站来，过了车站以东的十字路口，沿路就能看到商场朝东开的门。',pic=nb('m8b'),cap='白帆环岛路，潮汐百货的临街店面。',lev=1)

def skyline():
 chapter('skyline','新城的天际线','The skyline','从海湾北岸向南看，银白的阳台一路绕过楼角，深蓝色的塔身却越往上越窄。隔着几排街屋，南湾酒店和环贸中心的屋顶几乎挨在一起。',('pier_riverfront',dict(pos=(1,.5))),indigo,'日落时的海湾新城。环贸中心的尖顶在会展西街上方。',1)
 centre()
 hills()
 shopping()
 tower()
