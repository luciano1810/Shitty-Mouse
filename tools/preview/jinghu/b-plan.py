"""B 案双馆总平面。原始测绘保持只读，所有路径按世界坐标计长。"""
import json
import math
import subprocess
from pathlib import Path
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

base=Path(__file__).resolve().parents[3]/'docs/jinghu'
site=json.loads((base/'survey.json').read_text())
# 统一屋面和新通道直接读取方案模型，避免用另一套近似线代替。
wing,music,exit_bounds=json.loads(subprocess.check_output(
    ['node','-e',"""const roof=require('./b-wing.cjs').outline()
const {route,hole}=require('./b-metro.cjs')
process.stdout.write(JSON.stringify([roof,route,hole]))"""],
    cwd=Path(__file__).resolve().parent))
if math.dist(music[-1],site['B04'][:2])<math.dist(music[0],site['B04'][:2]):
    music.reverse()
out=base/'east'
out.mkdir(parents=True,exist_ok=True)
for key,name,idx in [('C','STHeiti Light',1),('B','STHeiti Medium',1),('A','Avenir Next',0),('D','Avenir Next',2)]:
    fm.registerFont(TTFont(key,'/System/Library/Fonts/'+name+'.ttc',subfontIndex=idx))
lake=site['lake']
def offset(d):
    pts=[]
    for i,(x,z) in enumerate(lake):
        a,b=lake[i-1],lake[(i+1)%len(lake)]
        dx,dz=b[0]-a[0],b[1]-a[1]
        s=d/math.hypot(dx,dz)
        pts.append((x+s*dz,z-s*dx))
    return pts
def meet(points,axis,v):
    for i,(a,b) in enumerate(zip(points,points[1:])):
        if (a[axis]-v)*(b[axis]-v)<=0 and a[axis]!=b[axis]:
            t=(v-a[axis])/(b[axis]-a[axis])
            return i,tuple(x+t*(y-x) for x,y in zip(a,b))
    raise ValueError('Unmatched doorway')
def length(points):
    return sum(math.dist(a,b) for a,b in zip(points,points[1:]))
# 取距水线 1.60 m 的环湖小径中心，精确截取对应两扇门的交点。
ring=offset(1.6)
west=min(range(len(ring)),key=lambda i:ring[i][0])
route=ring[west:]+ring[:west]
i,touch=meet(route,1,436.5)
j,turn=meet(route,0,773)
walk=[(650.5,436.5),touch]+route[i+1:j+1]+[turn,(773,412)]
subway=site['passage'][:-2]+[(647,449.8),(647,445)]
guide=[(654.5,455),(654.5,444.5),(645.6,444.5),(645.6,438),(634,438)]
green_box=[(575.81,425.61),(649.59,416.41),(656.81,474.33),(583.02,483.52)]
north=[(751,386.8),(797,386.8),(797,423),(751,423)]

W,H=1640,1170
pdf=Canvas(str(out/'plan.pdf'),pagesize=(W,H),pageCompression=1)
pdf.setTitle('镜湖双馆总平面与地铁出入口  /  B 案')
pdf.setAuthor('潮湾市')
ink='#103a3b';paper='#f7f5ed';muted='#495f5b';green='#4d8156';rule='#becdc3'
clay='#a65f42';aqua='#007f72';blue='#14609e';gold='#f2a436';white='#fffef9'
lakeblue='#a2d6ce';pale='#ebecdf';stone='#d2d5c9';edge='#b9c5b7'
def fill(c):pdf.setFillColor(HexColor(c))
def pen(c,w):
    pdf.setStrokeColor(HexColor(c));pdf.setLineWidth(w)
def txt(t,x,y,sz=17,c=ink,f='C',a='l'):
    fill(c);pdf.setFont(f,sz)
    {'l':pdf.drawString,'m':pdf.drawCentredString,'r':pdf.drawRightString}[a](x,H-y,t)
def rect(x,y,w,h,c,r=0):
    fill(c);pdf.roundRect(x,H-y-h,w,h,r,stroke=0,fill=1)
def dot(x,y,r,c):
    fill(c);pdf.circle(x,H-y,r,stroke=0,fill=1)
def line(q,c,w=1,dash=(),close=False,solid=False,cap=0):
    p=pdf.beginPath();p.moveTo(q[0][0],H-q[0][1])
    for x,y in q[1:]:p.lineTo(x,H-y)
    if close or solid:p.close()
    pdf.setLineJoin(1);pdf.setLineCap(cap);pdf.setDash(list(dash));pen(c,w);fill(c)
    pdf.drawPath(p,stroke=not solid,fill=solid);pdf.setDash([]);pdf.setLineCap(0)
def tag(t,x,y,sz=16,bg=ink,fg=white,pad=8):
    w=fm.stringWidth(t,'B',sz)+pad*2
    rect(x-w/2,y-sz*.5-5,w,sz+10,bg,3)
    txt(t,x,y+sz*.36,sz,fg,'B','m')
def symbol(x,y,c,r=6):
    dot(x,y,r+2.7,white);dot(x,y,r,c);dot(x,y,r*.39,white)
def arrow(x,y,angle,c,r=8):
    co,si=math.cos(angle),math.sin(angle)
    line([(x+u*co-v*si,y+v*co+u*si) for u,v in [(r,0),(-r*.68,r*.7),(-r*.68,-r*.7)]],c,solid=True)

k=5.8;X=562;Z=366;L=45;T=144;MW=1550;MH=850
def xy(x,z):return L+(x-X)*k,T+(z-Z)*k
def poly(points,*args,**kwargs):line([xy(*v) for v in points],*args,**kwargs)
def block(x,z,w,h,c,r=0):rect(*xy(x,z),k*w,k*h,c,k*r)
def letter(s,x,z,sz=15,c=ink,f='B'):txt(s,*xy(x,z),sz,c,f,'m')
def halo(t,x,z,sz=15,c=ink,bg=paper,pad=6):tag(t,*xy(x,z),sz,bg,c,pad)
def mark(points,fraction,c):
    target=length(points)*fraction
    for a,b in zip(points,points[1:]):
        d=math.dist(a,b)
        if d>target:
            x,z=(u+(v-u)*target/d for u,v in zip(a,b))
            arrow(*xy(x,z),math.atan2(b[1]-a[1],b[0]-a[0]),c,8.2)
            return
        target-=d
def tree(x,z,r=1.14):
    dot(*xy(x+.22,z+.22),r*k,'#b5c8a9');dot(*xy(x,z),r*k,'#8db486')
    dot(*xy(x-.26,z-.28),r*k*.58,'#a6c592')
def tennis(x,z,w,d,colour):
    block(x,z,w,d,'#528773',.25)
    block(x+1.05,z+1.33,w-2.1,d-2.66,colour)
    a,b=x+1.42,x+w-1.42
    poly([(a,z+1.6),(b,z+1.6),(b,z+d-1.6),(a,z+d-1.6)],white,1.05,close=True)
    for s in [-1,1]:
        v=x+w/2+s*w*.19
        poly([(v,z+2.2),(v,z+d-2.2)],white,.85)
        v=z+d/2+s*(d/2-2.2)
        poly([(a,v),(b,v)],white,.85)
    poly([(x+w*.31,z+d/2),(x+w*.69,z+d/2)],white,.85)
    poly([(x+w/2,z+.89),(x+w/2,z+d-.89)],ink,1.4)

rect(0,0,W,H,paper)
rect(45,28,26,6,clay);rect(45,38,26,3,green)
txt('镜湖双馆',82,43,18,ink,'B');txt('JINGHU   /   SITE PLAN',193,43,15,green,'D')
txt('B 案     /     迁建研究',1595,43,16,muted,'B','r')
line([(45,62),(1595,62)],rule,1.2)
txt('双馆总平面与地铁出入口',45,116,39,ink,'B')
for x,c,s,d in [(605,blue,'体育场通道',(9,5)),(816,aqua,'音乐厅通道',(9,5)),
                (1020,gold,'三层导引带',()),(1228,clay,'沿湖步行',()),(1420,green,'研究范围',(7,4))]:
    line([(x,103),(x+46,103)],c,3.2 if c in (green,clay) else 5.2,d)
    txt(s,x+58,109,17,ink,'B')

pdf.saveState()
clip=pdf.beginPath();clip.rect(L,H-T-MH,MW,MH);pdf.clipPath(clip,stroke=0,fill=0)
rect(L,T,MW,MH,pale)
# 绿带、步道和水面共用城市的闭合 B 样条岸线。
for d,c in [(7,'#d1e1c0'),(2.75,'#fff8e0'),(.46,'#79b3a5'),(0,lakeblue)]:
    poly(offset(d),c,solid=True)
for z,x in [(433,693),(449,760),(437,794),(451,705),(455,784),(442,681)]:
    for j in range(2):poly([(x+j,z+.79*j),(x+4.1-j*.22,z+.79*j)],'#c4e7db',1.6)
skip={'bld-civic-park-'+str(i) for i in (123,128,129,130)}|{'infill-0368','infill-0393','infill-0470'}
for name,x,z,w,d,h,id in site['buildings']:
    if id in skip:continue
    block(x+.32,z+.4,w,d,edge,.58)
    block(x,z,w,d,stone,.48)
    block(x+.82,z+.82,w-1.64,d-1.64,'#dbded3',.35)
# 道路穿过原图边界，不裁去北岸榕荫路。
for roadColour,extra in [('#c9caba',3.14),('#f4f1e5',2.82),('#fffefa',0)]:
    for name,width,points in site['roads']:
        poly(points,roadColour,k*(width+extra))
for name,width,points in site['roads']:poly(points,'#c6cec2',1.05,(9,7))
for x,z in [(682,407),(687,408),(692,409),(706,408),(717,409),(728,410),(725,407),
            (753,414),(796,409),(789,404),(792,407),(790,416),(795,418),(736,398),
            (689,468),(694,468),(719,475),(724,478),(763,473)]:
    tree(x,z,1.31)
for x,z,w,d,col in [(663,402,14,9,'#6caeaa'),(653.25,414.25,12,9,'#d46f4c'),(733,402,20,9,'#6caeaa')]:
    tennis(x,z,w,d,col)
block(746,382,10,16,'#8bc9c7',.56)
block(651.65,429.8,5.45,12.6,'#bed3a2',.6)
for z in [431.8,441.1]:tree(653.6,z,1.36)
for i,c in enumerate(['#dcbe95','#fdf3dc','#61bfbc']):dot(*xy(658.86,426.37),k*(1.6-i*.2),c)
# 新场馆与研究边界相互独立。虚线只表示选址范围。

# 西岸，球场和原址广场。
block(589.18,466.55,27.33,16.26,'#f0d4ac',.5)
for x in [594.35,613.43]:
    for z in [468.86,474.76,480.53]:tree(x,z)
tree(590,471);tree(590.4,480.48)
for z in [474.15,477.35]:block(589.55,z-1.25,1.9,2.5,'#bd7248',.2)
for r,c in [(5.27,'#d3a66b'),(4.88,'#f4dfbe')]:dot(*xy(603.93,474.81),r*k,c)
poly([(596,466),(615,466),(615,483),(596,483)],'#ad6033',1.9,(4,4),close=True)
# 同一屋面覆盖碗体、东厅与车库上方的大厅。浅色虚线仅标地面道路投影。
poly(wing,paper,9.5,close=True)
poly(wing,ink,6,close=True)
poly(wing,'#276464',solid=True)
pdf.saveState()
shell=pdf.beginPath()
for i,v in enumerate(wing):
    x,y=xy(*v)
    (shell.moveTo if i==0 else shell.lineTo)(x,H-y)
shell.close()
pdf.clipPath(shell,stroke=0,fill=0)
block(640,455,18,20,'#245764')
poly([(640,455),(658,455)],'#7aa09c',1.55,(3,4))
cx,cy=xy(609.5,442.5);pdf.translate(cx,H-cy);pdf.rotate(7.1);pdf.scale(k,k)
for w,h,r,c in [(57.4,37.4,11.7,'#225857'),(48.2,31.2,3.3,'#a1d7bf'),(47.7,30.7,3,'#398a67')]:
    fill(c);pdf.roundRect(-w/2,-h/2,w,h,r,fill=1,stroke=0)
for i in range(5):
    fill('#439570');pdf.rect(-22+8.8*i,-14,4.4,28,fill=1,stroke=0)
pen(white,.15);pdf.rect(-22,-14,44,28,fill=0,stroke=1);pdf.line(0,-14,0,14)
pdf.circle(0,0,3.8,fill=0,stroke=1)
for s in [-1,1]:
    pdf.rect(22*s,-5,-5.6*s,10,fill=0,stroke=1)
    pdf.rect(22*s,-1.7,s*.96,3.4,fill=0,stroke=1)
    for i in range(-2,3):
        fill('#e7e3ca');pdf.rect(i*7.2-.28,s*15.76,.56,s*2.81,fill=1,stroke=0)
pdf.restoreState()
poly(wing,'#e7c890',1.73,close=True)
# 两条街在局部上跨看台的投影下保持原线位。
for name,w,pts in site['roads']:
    if name=='环湖西路':
        poly([v for v in pts if 415<v[1]<466],'#f7edd5',1.55,(3,4))
    elif name=='桂园街':
        poly([(579.07,457.98),(633.93,464.6)],'#f7edd5',1.55,(3,4))
poly(green_box,white,3.75,close=True)
poly(green_box,green,2.2,(9,5),close=True)
for x,z in green_box:dot(*xy(x,z),3.15,green)
poly(guide,gold,k*3)
for q in [.071,.838]:mark(guide,q,ink)
for x,z in site['bus']:
    dot(*xy(x,z),7.3,white)
    dot(*xy(x,z),6.1,'#594672')
    letter('12',x,z+.49,8,white,'D')
# 西侧地面车辆仍由环湖西路进入原车道，与上部步行带分层表达。
poly([(634,464.5),(642.75,464.5)],white,5.8)
poly([(634,464.5),(642.75,464.5)],ink,2.8)
arrow(*xy(641.85,464.5),0,ink,6.8)
# 北岸，南北双门及亲水平台。
block(756.1,392,41.55,29.87,'#e9d7b6',.44)
block(758,392,30,20,'#713e2d',.76)
block(758.51,392.51,28.98,18.98,'#ad5935',.45)
for i in range(17):
    block(759.3+i*1.66,393,.38,18,'#cb7d49')
for j in range(3):block(758.8-.3*j,415.54+1.13*j,9.62+.6*j,.96,'#b38354')
block(776.79,413.81,10.9,5.43,'#78bcbc',1.25)
block(790,392.8,7,8,'#d1b280',.8)
for x,z in [(763.52,388.54),(782.47,389.24),(791.56,391.24),(791.8,406.12),(795.96,409.66),(790.92,411.01),(791.24,416.87),(795.46,418.13)]:tree(x,z)
poly([(773,387.2),(773,392)],white,10.2)
arrow(*xy(773,390),math.pi/2,ink,6)
poly(north,white,4.2,close=True)
poly(north,green,2.6,(9,5),close=True)
for x,z in north:dot(*xy(x,z),3.15,green)
# 音乐厅口梯厅与西门之间保留短横向平台。
x0,x1,z0,z1=exit_bounds
block(x0,z0,x1-x0,z1-z0,'#6cb2a4',.34)
block(x1,401,758-x1,2,aqua)
# 比例尺和指北针固定在图框中，距离按平面路线量取。
rect(63,162,218,70,paper,4)
txt('N',87,181,14,ink,'D','m')
line([(87,187),(79,216),(87,210),(95,216)],ink,solid=True)
txt('0',120,191,14,ink,'A','m');txt('10',178,191,14,ink,'A','m');txt('20 m',236,191,14,ink,'A','m')
rect(120,200,58,7,ink);rect(178,200,58,7,rule)
# 车站南口、体育场口、音乐厅口各自落位，地面湖滨步行线使用较细的实线。
sx,sz=site['B04'][:2];south=site['south']
block(sx-13.1,music[0][1],26.2,sz+6.08-music[0][1],'#accede',1.1)
poly([(sx,sz),south],ink,2.95,(5,3))
symbol(*xy(*south),ink,5)
poly(walk,white,6.2,cap=1)
poly(walk,clay,2.85,cap=1)
for x,z in [walk[0],walk[-1]]:symbol(*xy(x,z),clay,4.2)
for branch,c in [(subway,blue),(music,aqua)]:
    poly(branch,white,9.3,cap=1)
    poly(branch,c,5.35,(10,5))
    for q in [.156,.51,.815]:mark(branch,q,c)
    symbol(*xy(*branch[-1]),c,6.5)
if math.dist(subway[0],music[0])<2.6:
    symbol(*xy(*subway[0]),ink,5)
else:
    for branch,c in [(subway,blue),(music,aqua)]:symbol(*xy(*branch[0]),c,5)
# 文字与图中建筑按同一基准面定位。
letter('镜     湖',711,441.5,31,'#266c71')
letter('J I N G H U',711,445.65,13,'#398685','D')
halo('镜湖足球场',609.5,442.5,20,white,ink,10)
letter('球迷广场',605.5,474.58,18)
halo('音乐厅旧址',605.5,478.05,13,'#7e4729','#f4dfbe',3)
letter('P',648.2,464.49,25,white,'D')
letter('体育场停车场',648.2,469.11,13,white)
letter('东厅',645.4,433.82,15,white)
halo('车行口',628,469.53,13,ink,white,5)
poly([(631.9,469.53),(634,469.53),(636.74,464.5)],ink,1.25)
letter('城市音乐厅',773,402.03,21,white)
letter('北岸新馆',773,406.47,16,'#fff0c8')
halo('南门',778.18,421.09,13,ink,paper,5)
halo('B04  镜湖站',sx,sz+.43,18,white,blue,9)
letter('原南口',747.63,507.7,15,ink)
halo('沿湖步行   约 %d 米'%round(length(walk)),714.8,401.23,15,clay,paper,8)
poly([(714.8,403.44),(714.8,416.74)],clay,1.1)
halo('体育场通道   约 %d 米'%round(length(subway)),701.3,474.4,16,white,blue,10)
poly([(701.3,472.12),(701.3,465)],blue,1.25)
_,point=meet(music,1,444.25)
poly([point,(point[0]+9,point[1])],aqua,1.5)
halo('音乐厅通道   约 %d 米'%round(length(music)),point[0]+21.7,point[1],17,white,aqua,11)
poly([music[-1],(music[-1][0]-3,397.64),(743,397.64)],aqua,1.65)
halo('音乐厅口',737.2,397.64,16,white,aqua,7)
poly([(648.51,445),(653.58,441.95),(662.49,441.95)],blue,1.5)
halo('体育场口',668.46,441.95,16,white,blue,7)
halo('三层公共大厅',668.54,462.24,14,ink,'#ffe2a8',7)
poly([(654.5,452.53),(659.52,462.24),(660.8,462.24)],'#92531c',1.45)
halo('迁建网球场',657.45,411.32,13,ink,paper,5)
halo('北门',778.24,389.52,13,ink,paper,4)
for t,x,z in [('榕荫路',744,378.38),('桂园街',623.41,463.1),('环湖西路',629,408),('南湾大道',687.88,488.54)]:
    halo(t,x,z,14,muted,white,5)
pdf.restoreState()
line([(L,T),(L+MW,T),(L+MW,T+MH),(L,T+MH)],'#b3c4b7',1.08,close=True)

# 说明与地图使用同一组入口名称。
for x,col,no,title,desc in [
    (45,aqua,'01','音乐厅口直达北岸','从镜湖站沿湖底通道到北岸，出站即达音乐厅西门。'),
    (576,blue,'02','体育场口接入东厅','从东厅上至三层公共大厅，沿橙色导引带前往观众环廊。'),
    (1103,ink,'03','体育场停车场与东厅共用大厅','保留西侧车行口。三层大厅内的橙色导引带宽 3 米。')]:
    txt(no,x,1039,18,col,'D');txt(title,x+40,1039,22,ink,'B')
    txt(desc,x,1075,16,muted)
line([(45,1102),(1595,1102)],rule,1)
txt('图示距离按游戏世界平面路径估算，不含厅内换层。两馆之间另有沿湖步道。原南口和环湖西路两侧的 12 路公交站保留。',45,1139,15,muted)
txt('JINGHU    /    B',1595,1139,15,green,'D','r')
pdf.showPage();pdf.save()
subprocess.run(['pdftoppm','-png','-singlefile','-r','144',str(out/'plan.pdf'),str(out/'plan')],check=True)
