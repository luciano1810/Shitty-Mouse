"""新湾城。北广场立面与屋顶平面共页，车站从南侧剖开。"""
from sections import *
from editions import roofplan

def facades():
 mast('从金融街望向新湾城','北广场立面与屋顶花园','新湾城')
 w=766;h=w*1650/4644;x=(W-w)/2;y=112
 P.rect(M,y,CW,h,'#F0F1E9')
 photo('xb_north',x,y,w,h)
 center=W/2;scale=w/86;base=y+h*.5+12.6*scale
 s=Section(center,base,scale)
 P.txt('新 湾 城   NEW BAY CITY',center+.848*scale,base-5.3*scale+2.95,9,pearl,'bold','center',w=119)
 for xx,shirt,r in [(-4.45,pine,1),(-3.32,clay,.9),(1.7,navy,1.03),(2.47,sun,.7),(4.85,pine,1.09)]:
  s.person(xx,0,shirt,r,xx>0)
 s.line(-39,0,39,0,muted,.65)
 P.txt('东',M+13,base+3,11.5,muted,'sans')
 P.txt('西',R-13,base+3,11.5,muted,'sans','right')
 roofplan(M,403,375,214)
 for xx,title,words,ref,lab in [
  (445,'长檐下的北门','深色长匾下，二十一米宽的雨篷伸到广场上。顺着白墙往上看，前三层的窗框斜向西，到了列车穿楼的四层，又向东折了回来。','roadsbelow','北广场与地下道路'),
  (694,'两道屋脊之间','东侧屋脊比西侧高三米。玻璃天窗沿着两片绿地之间的弧线穿过屋面。深蓝色的光伏板沿坡排开，小径贴着树篱通往露台。','newBay6','五楼站厅入口')]:
  P.line(xx,403,xx+223,403,line,.68)
  P.txt(title,xx,437,19.5,ink,'display')
  body(words,xx,469,223,580,13.6,22.1)
  linkline(ref,lab,xx,612,223,green,muted,11.7)

def inside():
 mast('楼上与地下的两条地铁','海湾中央站    自南向北剖视','新湾城')
 P.rect(M,112,CW,425,'#F0F2E9')
 photo('cut_bay',89,112,782,425)
 body('列车从四楼穿过，车窗下方就是中庭的树冠。向下穿过三层商场，地底还有书市和超市。再下两层，中央线沿南北方向穿过大楼，与头顶的海湾线交叉。',M,559,CW,584,13.55,21.7)
 # 两条线各自链接到商场通往车站的楼层。
 for x,route,txt,clr,k in [(M,'海湾线','四楼站台，五楼进站',rc['R'],'newBay6'),(R-248,'中央线','地下四层站台，楼上是站厅',rc['B'],'newBay0')]:
  P.line(x,605,x+23,605,clr,2.8)
  P.txt(route,x+32,609,12.4,clr,'bold')
  P.txt(txt,x+81,609,11.6,ink,'sans')
  P.link(k,x,590,244,30)
 linkline('bayexchange','站内换乘',421,609,119,green,muted,11.7)
def bayfaces():
 P.alias['bayroof']='bayNorth'
 add('bayNorth','新湾城 · 从金融街望向新湾城',facades,2)
 add('bayEnds','新湾城 · 楼上与地下的两条地铁',inside,2)
