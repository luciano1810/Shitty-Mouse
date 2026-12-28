"""西关站站厅、站台和跨街茶园相对高度。"""
from folio import *
def interchange():
 mast('钟楼下的两条高架线','西关站   换乘剖面示意','湾心里')
 top=105;ground=452;s=9.6
 level=lambda h:ground-h*s
 oxide='#B44833';plum='#A76039';coal='#123D42';wash='#DFE9DE';glass='#86AEB2';brass_='#D49C54';sand_='#F6E6C5';shd='#C8DAD1'
 P.rect(M,top,CW,ground-top+14,'#E5EEE8')
 for t in (5.455,10.35,17.455,22.35,26.6):
  yy=level(t);P.line(M+6,yy,R-8,yy,'#B6CEC5',.56,[3,3])
 def polygon(q,fc,sc=None,sw=.6):P.path([(x,level(t))for x,t in q],fc,sc,sw)
 def block(l,r,b,t,c,edge=None,sw=.5):P.rect(l,level(t),r-l,(t-b)*s,c,edge,sw)
 def seg(u,a,v,b,c=coal,sw=.7,dash=None):P.line(u,level(a),v,level(b),c,sw,dash)
 def deck(a,b,h,col=coal):
  block(a,b,h-.42,h,col);block(a+1,b-1,h-.22,h-.08,'#759F94')
 def balustrade(a,b,h):
  block(a,b,h,h+1.1,'#BED6C9')
  for i in range(0,int(b-a)+1,9):seg(a+i,h,a+i,h+1,green,.68)
  seg(a,h+1.1,b,h+1.1,coal,1.15)
 def arch(l,r,a,b,c):
  rad=(r-l)/2;h=b-rad*.73/s
  outline=[(l,a),(l,h)]+[(l+rad-rad*cos(j*pi/32),h+rad*.73*sin(j*pi/32)/s)for j in range(1,33)]+[(r,a)]
  polygon(outline,c,coal,.56)
  seg(l,h,r,h);seg(l+rad*.69,a,l+rad*.69,b-.14,coal,.43);seg(r-rad*.69,a,r-rad*.69,b-.14,coal,.43)
 def people(xx,h,c):
  u,v=xx,level(h)
  P.line(u-1.41,v-6,u-1.88,v-.6,coal,1.56);P.line(u+1.19,v-6,u+2.24,v-.6,coal,1.56)
  P.line(u,v-11,u,v-6,c,4.74);P.dot(u,v-15,1.88,plum)
 def window(a,b,lo,hi,n):
  block(a,b,lo,hi,sand_,brass_,.45)
  dx=(b-a)/n
  for j in range(n):arch(a+j*dx+2.13,a+(j+1)*dx-2.13,lo+.27,hi-.36,'#76A19E')
  deck(a-2,b+2,lo)
 def shrubs(x,y,n=4):
  block(x,x+n*7,y,y+.43,plum,coal)
  for i in range(n):
   a=x+3.5+i*7
   for ii in range(2):P.dot(a+ii*2.65-1,level(y+.58+ii*.32),3.25,'#477967'if ii==0 else'#7BA354')
 def steps(x,z0,end,z1):
  n=15;u=(end-x)/n;v=(z1-z0)/n
  seg(x,z0,end,z1,coal,3.2)
  for j in range(n):
   seg(x+u*j,z0+v*j,x+u*j,z0+v*(j+1),ink,1.17);seg(x+u*j,z0+v*(j+1),x+u*(j+1),z0+v*(j+1),sand_,1.5)
   if j%3==0:seg(x+u*j,z0+v*(j+1),x+u*j,z0+v*j+1.16,green,.78)
  seg(x,z0+1.16,end,z1+1.16,green,1.76)
 def redcoach(u,h,first=False,last=False):
  for a in [u+13,u+18,u+82,u+87]:P.dot(a,level(h-.15),2.38,ink,coal,.55)
  polygon([(u,h),(u,h+1.6),(u+3,h+2.44),(u+7,h+2.62),(u+95,h+2.62),(u+99,h+2.44),(u+101,h+1.6),(u+101,h)],pearl,coal,.89)
  block(u+21,u+80,h+2.62,h+2.85,glass,coal)
  block(u+.7,u+100.3,h+.22,h+.91,oxide)
  for i in (9,74):
   block(u+i,u+i+16,h+.05,h+2.4,oxide,coal)
   for j in [1,8.8]:block(u+i+j,u+i+j+6.15,h+1,h+2.1,coal)
   seg(u+i+8,h+.21,u+i+8,h+2.4,coal,.7)
  for k in range(4):block(u+26+k*12,u+37.26+k*12,h+1,h+2.21,coal)
  for i in [2,91]:block(u+i,u+i+7.5,h+1,h+2.14,coal)
  if not last:block(u+101,u+104,h+.4,h+2.35,'#637870')
 def greenfront(x,h):
  block(x-11.4,x+11.4,h-.5,h+.2,coal)
  poly=[(-14.2,0),(-14.2,1.94),(-12,2.53),(-8,2.76),(8,2.76),(12,2.53),(14.2,1.94),(14.2,0)]
  polygon([(x+a,h+b)for a,b in poly],pearl,ink,.89)
  block(x-13.7,x+13.7,h+.2,h+.91,green)
  block(x-12.8,x+12.8,h+.94,h+2.22,coal)
  for a in [-10,10]:P.dot(x+a,level(h+.53),1.64,gold)
 def tag(h,a,t,c,sub):
  y=level(h);P.dot(a,y,2.4,c,white,.68);P.line(a+3,y,766,y,c,.78)
  P.txt(t,776,y-4,12.5,c,'bold',w=133)
  P.txt(sub,776,y+11,10.45,muted,'sans',w=134)
 for i in [397,716]:
  block(i-3,i+3,0,16.64,'#9BB1A9',muted);block(i-5,i+5,0,.58,coal)
  polygon([(i-3,15.16),(i-12,16.51),(i+12,16.51),(i+3,15.16)],'#93B6AE',muted)
 for i in (77,177,277):
  block(i-3,i+3,0,10.4,sand_,plum)
 window(77,264,.13,3.33,6);window(77,264,3.33,6.53,6);window(77,314,6.53,10.35,8)
 deck(72,373,10.35);window(73,277,10.35,14.05,7)
 block(69,280,14.05,14.27,coal);shrubs(74,14.27,11);shrubs(191,14.27,12)
 for a in (76,136,196,256):block(a-1,a+1,.06,14.15,brass_)
 P.rect(105,level(10.25),131,29.9,green,brass_,1)
 P.txt('湾 心 里',170.5,level(8.23),13.5,pearl,'display','center',tracking=1.2)
 block(338,367,.1,26.65,'#B7D0C8',coal,.83)
 for a in (342,362):seg(a,.2,a,26.55,green,1.27)
 for a in (.13,10.35,22.35):block(344.3,359.7,a,a+2.56,teal,ink);seg(352,a,352,a+2.56,pearl,.55)
 balustrade(278,337,10.35);people(306,10.35,bronze);people(313,10.35,teal)
 deck(276,523,22.35);window(293,430,22.35,26.6,5)
 block(300,422,26.6,33.21,sand_,coal)
 for a in [303,310,315,405,410,416]:block(a,a+2,26.6,33.21,brass_,coal,.4)
 deck(292,430,33.21);deck(297,425,26.63)
 polygon([(292,33.21),(333,35.03),(389,35.03),(430,33.21)],green,coal,.98)
 for t in range(1,16):
  seg(292+t*8.6,33.33,333+t*3.46,34.92,coal,.5)
 cy=level(29.89)
 P.dot(361,cy,26.64,brass_,coal,.95);P.dot(361,cy,24.14,sand_,coal,.65)
 for i in range(12):
  a=pi*i/6;P.line(361+18.5*sin(a),cy-18.5*cos(a),361+22.85*sin(a),cy-22.85*cos(a),coal,1.16)
 P.line(361,cy,348,cy-7,ink,2.23);P.line(361,cy,367,cy-16,ink,1.54);P.dot(361,cy,2.42,ink)
 # The two platforms are twelve metres apart.
 for a in (546,668):block(a-2.7,a+2.7,0,10,shd,muted)
 block(582,633,0,4.61,'#A9C3B8',muted);deck(548,673,4.96)
 deck(539,574,5.455);deck(642,685,5.455)
 greenfront(591,5.455);greenfront(625,5.455);people(550,5.455,plum);people(664,5.455,indigo)
 deck(366,684,10.35);steps(463,10.35,544,5.455)
 balustrade(367,462,10.35);balustrade(472,684,10.35)
 for u in (390,434,495,623,630,657):people(u,10.35,green if u%2 else bronze)
 block(383,725,16.53,16.8,ink);deck(389,720,17.455)
 for u in (443,601,679):block(u-1.35,u+1.35,17.455,22.1,'#76978F',wall,.4)
 for i in range(3):redcoach(400+i*104,17.455,i==0,i==2)
 deck(429,687,22.35);steps(684,22.35,744,17.455)
 balustrade(431,685,22.35);deck(713,751,17.455)
 for a in (446,484,557,568,630):people(a,22.35,bronze if a%2 else teal)

 P.line(57,ground,903,ground,ink,1.57)
 block(65,753,-.42,0,'#ABB8A6')
 for u in (283,296,385,444,448,598,654):people(u,.0,bronze if u%2 else green)
 for l,r in [(462,516),(709,740)]:
  block(l,r,.11,.88,brass_);shrubs(l,.89,int((r-l)/7))
 tag(26.6,421,'钟楼机房',coal,'六楼')
 tag(22.35,688,'海湾线站厅',oxide,'五楼 · 修表铺')
 tag(17.455,750,'海湾线站台',oxide,'东西向列车')
 tag(10.35,685,'南北线站厅',green,'四楼 · 茶园')
 tag(5.455,686,'南北线站台',green,'南北向列车')
 P.txt('海湾线',M,512,17.5,oxide,'display');P.txt('R02',M+71,511,12.2,oxide,'demi')
 P.txt('南北线',490,512,17.5,green,'display');P.txt('G02',561,511,12.2,green,'demi')
 body('红白列车从钟楼背后横穿西关。下车后上到五楼站厅，往北便是修表铺。去海角在北侧乘车，去海湾中央站则在南侧。',M,546,419,610,13.75,22.43)
 body('南北线站厅比海湾线低十二米。两座站厅之间有直梯相通，走出四楼站厅就到了茶园。往榕荫里走西侧站台，往骑楼走东侧站台。',490,546,418,610,13.75,22.43)
