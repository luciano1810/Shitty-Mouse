"""Two orthographic alternatives. No substitution of the first 3D model."""
from pathlib import Path
import json, math
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
directory=Path(__file__).resolve().parents[3]/'docs/jinghu'
src=json.loads((directory/'survey.json').read_text())
for name,font,ix in [('C','STHeiti Light',1),('B','STHeiti Medium',1),('A','Avenir Next',0),('N','Avenir Next',2)]:
    fm.registerFont(TTFont(name,'/System/Library/Fonts/'+font+'.ttc',subfontIndex=ix))
W,H=1440,845
p=Canvas(str(directory/'镜湖足球场_场地比例比选.pdf'),pagesize=(W,H))
p.setTitle('镜湖足球场  /  场地比例比选');p.setAuthor('潮湾市')
ink='#103a3b';paper='#f7f5ed';sub='#47645f';teal='#007668';fog='#d2dcd4';gold='#e87d39';orange='#c85125';white='#ffffff';blue='#1f6797';violet='#633e9a'
def fill(c):p.setFillColor(HexColor(c))
def stroke(c,w):p.setStrokeColor(HexColor(c));p.setLineWidth(w)
def text(s,x,y,sz=17,c=ink,f='C',a='l'):
    fill(c);p.setFont(f,sz);{'l':p.drawString,'m':p.drawCentredString,'r':p.drawRightString}[a](x,H-y,s)
def rect(x,y,w,h,c,r=0):
    fill(c);p.roundRect(x,H-y-h,w,h,r,stroke=0,fill=1)
def line(x,y,u,v,c=fog,w=1):
    stroke(c,w);p.line(x,H-y,u,H-v)
def dot(x,y,r,c):
    fill(c);p.circle(x,H-y,r,stroke=0,fill=1)
def poly(pts,c,w=1,solid=False,dash=()):
    path=p.beginPath();path.moveTo(pts[0][0],H-pts[0][1])
    for x,y in pts[1:]:path.lineTo(x,H-y)
    if solid:path.close()
    p.setDash(list(dash));stroke(c,w);fill(c);p.setLineJoin(1);p.drawPath(path,stroke=not solid,fill=solid);p.setDash()
def label(x,y,s,c=ink,sz=14):
    w=fm.stringWidth(s,'B',sz)+19
    rect(x-w/2,y-sz*.56-5,w,sz+11,c,3);text(s,x,y+sz*.39,sz,white,'B','m')
def head(i,name,title,meta):
    rect(0,0,W,H,paper);rect(45,31,26,6,orange);rect(45,41,26,3,teal)
    text('镜湖足球场',82,45,17,ink,'B');text('JINGHU   /   '+name,211,45,14,teal,'A')
    text('方案研究     /     '+i+'  —  02',1394,45,15,sub,'B','r')
    line(45,65,1395,65);text(title,45,116,37,ink,'B');text(meta,1394,112,16,sub,'C','r')
def footer(note):
    line(45,788,1395,788);text(note,45,817,14,sub);text('DESIGN STUDY    /    02',1395,817,13,teal,'A','r');p.showPage()
# All dimensions are in game metres. The seating ring is diagrammatic, not a capacity plan.
def arena(X,Y,k,new=True,tilt=0,shade=True):
    L,D,r,a,b=(60,40,13,44,28) if new else (72,34,6,46,22)
    p.saveState();p.translate(X,H-Y);p.rotate(tilt);p.scale(k,k)
    def shape(l,d,r,c,f=True,pen=.11):
        fill(c);stroke(c,pen);p.roundRect(-l/2,-d/2,l,d,r,stroke=not f,fill=f)
    if shade:
        p.saveState();p.translate(.45,-.72);shape(L,D,r,'#c7cfc4');p.restoreState()
    shape(L,D,r,ink);shape(L-.52,D-.52,r-.26,'#eac898')
    shape(L-1,D-1,r-.5,'#ecede4')
    outer=(L-1.65,D-1.65,r-.825)
    inner=(a+5.4,b+3.7,2.55 if new else 1.55)
    shape(*outer,'#295f66')
    for i in range(4 if not new else 5):
        t=i/(4 if not new else 5)
        l,h,rad=[v+(u-v)*t for u,v in zip(inner,outer)]
        shape(l,h,rad,['#8fcebd','#65ab9d','#9bc5b0'][i%3],False,.165)
    if not new:
        for sign in (-1,1):
            for q in [.125,.375,.625,.875,.96]:
                x=(outer[0]+(inner[0]-outer[0])*q)*sign/2
                stroke('#86bfaf',.16);p.line(x,-10.85,x,10.85)
    for s in (-1,1):
        for j in range(-3,4):
            x=(a/2-1.5)*j/3
            fill('#f8e8cc');p.rect(x-.29,(b/2+1)*s,.58,s*((D-b)/2-1.55),stroke=0,fill=1)
        for z in [-.32*b,0,.32*b]:
            fill('#efe4cc');p.rect((a/2+1)*s,z-.42,s*((L-a)/2-1.62),.84,stroke=0,fill=1)
            fill(gold);p.rect((a/2+2.57)*s,z-.42,.77*s,.84,stroke=0,fill=1)
    shape(*inner,'#266944')
    l=a/12
    for i in range(12):
        fill(['#3c915e','#459d66'][i%2]);p.rect(-a/2+l*i,-b/2,l+.01,b,stroke=0,fill=1)
    stroke('#f1ffe8',.125);p.rect(-a/2,-b/2,a,b,stroke=1,fill=0);p.line(0,-b/2,0,b/2)
    p.circle(0,0,3,fill=0,stroke=1);fill(white);p.circle(0,0,.18,fill=1,stroke=0)
    for s in (-1,1):
        x=s*a/2;v=x-s*6
        p.line(v,-1.5,v,1.5);p.rect(x,-1.5,s*1.09,3,fill=0,stroke=1)
        for q in [-1,1]:
            p.arc(x-6,q*1.5-6,x+6,q*1.5+6,90 if s>0 and q>0 else 180 if s>0 else 0 if q>0 else 270,90)
        p.circle(x-s*9,0,.155,fill=1,stroke=0)
    p.restoreState()
def dim(x,y,u,v,s):
    line(x,y,u,v,sub,1.25)
    for a,b in [(x,y),(u,v)]:line(a-4,b+4,a+4,b-4,sub,1.35)
    px=(x+u)/2;py=(y+v)/2
    p.saveState();p.translate(px,H-py)
    if x==u:p.rotate(90)
    fill(paper);p.rect(-32,-11,64,22,stroke=0,fill=1);fill(sub);p.setFont('A',15);p.drawCentredString(0,-5,s);p.restoreState()
head('01','PROPORTIONS','缩短两端看台，加宽比赛场地','同一比例   /   看台外轮廓与比赛线   /   单位：米')
line(721,151,721,747)
for new,x in [(False,372),(True,1060)]:
    L,D,a,b=(60,40,44,28) if new else (72,34,46,22)
    c=teal if new else ink;y=414;k=8.12
    text('B    /    新斜框建议' if new else 'A    /    现有设计',x-297,177,23,c,'B')
    text('1.50 : 1' if new else '2.12 : 1',x+294,179,32,c,'A','r')
    arena(x,y,k,new)
    dim(x-k*L/2,216,x+k*L/2,216,f'{L} m')
    dim(x+311,y-k*D/2,x+311,y+k*D/2,f'{D} m')
    line(x-298,615,x+300,615)
    for u,num,n in [(x-295,f'{a} × {b}','比赛线内 / 米'),(x-83,f'{a/b:.2f} : 1','草皮长宽比'),(x+129,f'{a*b:,}','场内面积 / 平方米')]:
        text(num,u,662,29,c,'A');text(n,u,689,15,sub,'C')
    text('两端各收 6 米，长边向两侧各放 3 米，转角改成连续圆弧。' if new else '球门后九排、边线旁四排，最深的看台又叠在了长轴两头。',x-295,743,17,ink,'C')
footer('按看台外缘比较，不含雨篷和地铁侧低厅。新方案为体量研究，未重排座席。原 1,384 席不直接沿用。')
head('02','SITE FIT','把主看台放在斜框西北侧','现状路网叠图   /   北向上   /   建议方案 B')
x,y,w,h,k=45,149,863,605,7.04
def pt(a,b):return (x+(a-558)*k,y+(b-406)*k)
def wp(q):return [pt(*v) for v in q]
def block(a,b,u,v,c):rect(*pt(a,b),u*k,v*k,c)
p.saveState();clip=p.beginPath();clip.rect(x,H-y-h,w,h);p.clipPath(clip,stroke=0)
rect(x,y,w,h,'#e7e7d8')
for kind,a,b,u,v in src['gardens']:
    if kind in ['tennis','playground','opencinema','pocketpark'] and (a<585 or b>455):block(a,b,u,v,'#b6cbaa')
for n,a,b,u,v,_,key in src['buildings']:
    if key in ['bld-civic-park-128','bld-civic-park-130','infill-0368','infill-0393','infill-0470']:continue
    block(a,b,u,v,'#c6c8b9')
for c,pad in [('#cfccbb',3),('#fffefa',0)]:
    for name,d,pts in src['roads']:poly(wp(pts),c,k*(d+pad))
poly(wp(src['lake']),'#8acdc4',solid=True)
outline=[(575.81,425.61),(649.59,416.41),(656.81,474.33),(583.02,483.52)]
poly(wp(outline+[outline[0]]),teal,3.5,dash=(9,5))
for z in outline:dot(*pt(*z),3.2,teal)
block(641.99,429.9,8.52,20.6,'#e2a05e')
block(637.45,437.5,7,5,'#c57837')
arena(*pt(609.5,442.5),k,True,7.10,False)
# Keep the existing road traces in front of the upper deck to show the crossing.
for n,d,q in src['roads']:
    if n in ['桂园街','环湖西路']:
        poly(wp(q),white,5);poly(wp(q),violet,2.5)
    else:poly(wp(q),'#879590',1.1,dash=(4,4))
for q in src['bus']:dot(*pt(*q),6.4,white);dot(*pt(*q),4,violet)
poly(wp([(647,445),(647,449.8),(659,449.8)]+src['passage'][5::-1]),white,8)
poly(wp([(647,445),(647,449.8),(659,449.8)]+src['passage'][5::-1]),orange,4,dash=(7,4))
dot(*pt(647,445),6.5,white);dot(*pt(647,445),4.6,orange)
dot(*pt(633.93,464.60),8.3,white);dot(*pt(633.93,464.60),5.7,violet)
p.restoreState()
for a,b,s,c in [(605,474,'城市音乐厅',ink),(649,468.6,'公共停车楼',ink),(643,424.5,'地铁侧低厅',orange),(668.5,461,'至 B04',orange),(609.5,442.5,'44 × 28',ink),(670.7,438,'镜湖',teal),(571.7,469,'荔枝路',sub),(588.7,462.7,'桂园街',violet),(625,411.3,'环湖西路',violet),(614,486.9,'南湾大道',ink),(646.1,457,'保留路口',violet)]:label(*pt(a,b),s,c,13)
line(*pt(639.25,457.5),*pt(634,464.6),violet,1.4);line(*pt(643,426),*pt(646,430.8),orange,1.4)
rect(61,696,108,39,white,2);text('0',78,715,12,ink,'A');text('10 m',148,715,12,ink,'A','r');line(78,722,148,722,ink,3)
poly([(873,165),(881,191),(873,185),(865,191)],ink,solid=True);text('N',873,208,13,ink,'A','m')
def note(i,y,t,rows):
    line(943,y,1394,y);text(i,943,y+30,16,orange,'A');text(t,982,y+30,20,ink,'B')
    for j,v in enumerate(rows):text(v,943,y+62+j*26,16,sub)
note('01',151,'斜框约 74.4 × 58.4 米',['按截图场线反算，长轴从正东向北转约 7.1°。','绿虚线是可研究的范围，斜框内也有道路和场馆。'])
note('02',279,'收圆东南角，南侧留出空地',['建议中圈落在 X 609.5、Z 442.5 附近。看台外缘','按 13 米圆角试排，避开音乐厅与公共停车楼。','西侧会占用网球场及口袋公园的部分范围。'])
note('03',432,'原来的道路从馆下穿过',['紫线为两条现状道路。上层局部跨桂园街，首层','沿两侧路缘退让。保持交叉口、公交站和车库','出入口通行。结构支点还需避开中央线隧道。'])
note('04',590,'东厅延续地铁接驳',['低层门厅与环廊连成一体。球场口建议向西移约','6 米，平通道估长约 110 米。橙色虚线指向镜湖站，','通道端部及基础需要重新核对。'])
footer('本图用于比较比例与选址。看台投影可跨街，路面与人行道不变。尺寸从游戏地图和用户截图估算，未替换原三维模型。')
p.save()
