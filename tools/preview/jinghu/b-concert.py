"""Draw the existing hall from the game's production floor plans."""
from pathlib import Path
import json
import math
import subprocess
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor

root=Path(__file__).resolve().parents[3]
out=root/'docs/jinghu/east'
out.mkdir(exist_ok=True,parents=True)
# plans.cjs only loads the production modules and exposes the generated city.
floors=json.loads(subprocess.check_output(['node','-e',"""
const city=require('./tools/checks/plans.cjs');
const b=city.getBuilding('bld-civic-park-123');
console.log(JSON.stringify(b.floors.map((f,i)=>{
  const {w,h,x0,y0,objs,stageCenter,grid,exit}=FloorPlans.generate(b,i);
  return {w,h,x0,y0,objs,stageCenter,grid,exit};
})));
"""],cwd=root))
for key,font,idx in [('C','STHeiti Light',1),('B','STHeiti Medium',1),('A','Avenir Next',0),('M','Avenir Next',2)]:
    pdfmetrics.registerFont(TTFont(key,'/System/Library/Fonts/'+font+'.ttc',subfontIndex=idx))
W,H=1440,920
p=Canvas(str(out/'concert.pdf'),pagesize=(W,H))
p.setTitle('镜湖  /  城市音乐厅旧馆现状核查')
p.setAuthor('潮湾市')
paper='#F7F5ED';ink='#103A3B';muted='#466362';teal='#00756D';faint='#CDDAD1'
white='#FFFDF8';gold='#E6AE4C';warm='#B94922';wine='#993746';fog='#E6ECE4'
def line(x,y,u,v,c=faint,w=1,dash=()):
    p.setDash(list(dash));p.setStrokeColor(HexColor(c));p.setLineWidth(w)
    p.line(x,H-y,u,H-v);p.setDash()
def text(s,x,y,size=16,c=ink,font='C',a='l'):
    p.setFont(font,size);p.setFillColor(HexColor(c))
    {'l':p.drawString,'m':p.drawCentredString,'r':p.drawRightString}[a](x,H-y,s)
def rect(x,y,w,h,c,r=0,outline=None,pen=1):
    p.setFillColor(HexColor(c))
    if outline:p.setStrokeColor(HexColor(outline));p.setLineWidth(pen)
    p.roundRect(x,H-y-h,w,h,r,stroke=bool(outline),fill=1)
def dot(x,y,r,c):
    p.setFillColor(HexColor(c));p.circle(x,H-y,r,stroke=0,fill=1)
def arrow(x,y,u,v,c,w=1.8,size=6):
    a=math.atan2(v-y,u-x)
    line(x,y,u,v,c,w)
    for t in [-.53,.53]:line(u,v,u-size*math.cos(a+t),v-size*math.sin(a+t),c,w)
def dim(x,y,u,v,label):
    line(x,y,u,v,muted,.85)
    for a,b in [(x,y),(u,v)]:line(a-3.3,b+3.3,a+3.3,b-3.3,muted,1.15)
    p.saveState();p.translate((x+u)/2,H-(y+v)/2)
    if x==u:p.rotate(90)
    p.setFillColor(HexColor(paper));p.rect(-31,-9,62,18,fill=1,stroke=0)
    p.setFont('M',13);p.setFillColor(HexColor(muted));p.drawCentredString(0,-4.4,label)
    p.restoreState()
def seats(f):
    return sum(o['w'] for o in f['objs'] if o['kind']=='cinemaBank')
def floor(i,X,Y,k):
    f=floors[i];x0=f['x0'];z0=f['y0'];w=f['w'];d=f['h']
    def pt(x,z):return (X+x*k,Y+z*k)
    def box(x,z,l,h,c,r=0):rect(*pt(x,z),l*k,h*k,c,k*r)
    def segment(x,z,u,v,c,width):line(*pt(x,z),*pt(u,v),c,width*k)
    def circle(x,z,r,c):dot(*pt(x,z),r*k,c)
    def note(s,x,z,n=14,c=ink):text(s,*pt(x,z),n,c,'B','m')
    box(.12,.12,w,d,'#D9DED3')
    box(0,0,w,d,white)
    if i>0:
        box(0,0,w,4.0,'#E4EFE9')
        box(8,10.9 if i==1 else 6.9,2,5.1 if i==1 else 9.1,'#D9EBE3')
    for a in range(1,w):segment(a,0,a,d,'#DFE5DC',.017)
    for a in range(1,d):segment(0,a,w,a,'#DFE5DC',.017)
    for z,row in enumerate(f['grid']):
        for x,ch in enumerate(row):
            if ch=='#':box(x,z,1,1,muted)
    for o in sorted(f['objs'],key=lambda obj:obj['kind']!='rug'):
        a=o['kind'];x=o['x']-x0;z=o['y']-z0
        l=o.get('w',1);h=o.get('h',1)
        if a=='cinemaBank':
            box(x,z,l,1,'#D9BBB7',.06)
            for j in range(l):
                u=x+j
                box(u+.067,z+.045,.866,.90,'#713442',.105)
                box(u+.135,z+.245,.73,.66,'#C95D59',.07)
                box(u+.115,z+.085,.77,.18,'#9D3543',.07)
                if i==1:
                    segment(u+.195,z+.79,u+.805,z+.79,'#EC9B85',.034)
                    for s in [.065,.935]:box(u+s-.045,z+.28,.09,.52,'#5D403E',.028)
        elif a=='cinemaScreen':
            box(x,z+.33,l,.34,ink)
            box(x+.18,z+.19,l-.36,.14,gold)
            for q in [x,x+l-.21]:box(q,z+.12,.21,.62,wine)
        elif a=='elevator':
            box(x,z,l,h,ink)
            for q in [.11,1.043]:box(x+q,z+.095,.84,1.7,'#629E96')
            box(x+.2,z+1.87,1.6,.13,white)
            if i==1:
                box(.21,.59,1.58,.79,ink,.05)
                note('客梯',1,1.145,13,white)
                arrow(*pt(1,2.04),*pt(1,3.16),teal)
        elif a=='stairs':
            box(x,z,l,h,ink)
            for j in range(12):box(x+.1,z+.1+j*.321,1.8,.29,'#B1CFC6')
            if i==1:
                box(17.21,1.53,1.58,.8,ink,.045)
                note('楼梯',18,2.09,13,white)
                arrow(*pt(18,4),*pt(18,5.15),teal)
        elif a in ('plantbig','planter'):
            circle(x+.5,z+.5,.39,'#CADBC1')
            for j in range(5):
                u=j*math.pi*.4
                circle(x+.5+.185*math.cos(u),z+.5+.185*math.sin(u),.163,('#62916E','#83AA79')[j%2])
            circle(x+.5,z+.5,.165,'#497F65')
        elif a in ('bench','sofa','armchair','chair'):
            box(x+.04,z+.08,l-.08,h-.16,'#508A83',.12)
            for j in range(l):box(x+.11+j,z+.29,.78,.53,'#A6C7B9',.063)
        elif a=='rug':box(x+.04,z+.04,l-.08,h-.08,'#E7DDD0')
        elif a=='displayCase':box(x+.05,z+.05,l-.1,h-.1,'#639C9D',.04)
        else:
            box(x+.05,z+.05,l-.1,h-.1,'#AC8D67',.05)
            box(x+.12,z+.132,l-.24,h-.264,'#E5D1AE',.03)
            if a in ('shelf','bookshelf'):
                for j in range(1,l*4):segment(x+j*.25,z+.14,x+j*.25,z+.86,'#BD9D74',.04)
            if i==1 and a=='counter':note('服务台',x+l/2,z+.667,13)
    p.setStrokeColor(HexColor(ink));p.setLineWidth(3 if i==1 else 1.6)
    p.rect(X,H-Y-d*k,w*k,d*k,fill=0,stroke=1)
    if f.get('exit'):
        u=f['exit']['gx']+.5
        segment(u-.6,d,u+.6,d,white,.19)
        arrow(*pt(u,d+.63),*pt(u,d-.78),warm,1.8,5)
    if i!=1:return
    # Chapter 4 overlay. The actors, podium, and 5 × 4 m carpet are not fixed seats.
    m=f['stageCenter'];u=m['x']-x0;v=m['z']-z0
    box(u-2.5,v-2,5,4,'#F7DFCC',.03)
    for a in (-1,1):
        line(*pt(u+a*2.5,v-2),*pt(u+a*2.5,v+2),warm,1.4,(5,3))
        line(*pt(u-2.5,v+2*a),*pt(u+2.5,v+2*a),warm,1.4,(5,3))
    box(u-1.2,v-1.4,2.4,1.4,'#884830',.055)
    box(u-1.12,v-1.32,2.24,1.24,'#AB6841',.04)
    for j in range(3):box(u+.11+j*.17,v-1.04,.12,.65,'#F2C65D',.04)
    for r,c in [(.534,'#FCE2A2'),(.469,'#D9902E'),(.296,'#B86822'),(.162,'#643C21')]:
        circle(u-.27,v-.7,r,c)
    def actor(a,b,c):
        box(a-.328,b-.15,.656,.37,c,.17)
        circle(a,b,.213,white);circle(a,b,.158,c)
    actor(u-1.58,v+.2,'#823622')
    segment(u-1.28,v+.18,u-1.08,v-.18,warm,.05)
    for j in range(-2,3):
        actor(u+j,v+1.6,warm)
        arrow(*pt(u+j,v+1.25),*pt(u+j,v+.65),warm,1.8,5)
    for a in [5.5,12.5]:arrow(*pt(a,14.28),*pt(a,15.77),teal,2.2,8)
    note('等候区',6.02,2.71,13,muted)
    note('北侧横廊',9,4.92,16,muted)
    for x,z,title,tx in [(7.46,7.15,'指挥台与低音大号',5.66),(7.03,8.2,'首席指挥',5.66),
                         (6.5,9.6,'剧情观众  5 人',5.66)]:
        segment(x,z,tx+.19,z,warm,.034)
        text(title,*pt(tx,z+.165),14,warm,'B','r')
    text('朝北观看',*pt(12.21,9.02),15,warm,'B')
    text('固定座席',*pt(15.49,11.64),15,wine,'B')
    text('每排  5 + 5 席',*pt(15.49,12.37),14,wine,'C')
    text('面朝南',*pt(15.49,14.97),15,teal,'B')
    segment(8.12,12.5,9.88,12.5,teal,.036)
    for a in [8.12,9.88]:segment(a,12.33,a,12.67,teal,.036)
    note('2 m',9,12.16,14,teal)
    note('中央通道',9,13.9,13,teal)
    note('放映幕',15.44,16.62,14,ink)

rect(0,0,W,H,paper)
rect(45,31,26,6,warm);rect(45,41,26,3,teal)
text('镜湖片区',83,46,17,ink,'B')
text('JINGHU   /   EXISTING CONDITIONS',186,46,14,teal,'M')
text('北岸迁建研究     /     旧馆现状核查',1394,46,16,muted,'B','r')
line(45,66,1395,66)
text('城市音乐厅  ·  二层放映与剧情演出',44,117,37,ink,'B')
text('原址范围    X 596–615    /    Z 466–483       南门中心    (605.5, 483.5)',1395,114,16,muted,'C','r')
line(45,145,848,145,ink,1.7);line(881,145,1395,145,ink,1.7)
text('2F',45,179,24,teal,'M')
text('二层原图',95,179,22,ink,'B')
text('楼面  +3.20 m     /     1 格 = 1 米',846,178,15,muted,'C','r')
X,Y,k=138,230,32
floor(1,X,Y,k)
dim(X,209,X+k*19,209,'19 m')
dim(X-24,Y,X-24,Y+17*k,'17 m')
arrow(62,277,62,233,ink,2.8,10);text('N',62,220,15,ink,'M','m')
text('10 m 放映幕占地',X+9*k,798,14,muted,'B','m')
for j in range(5):rect(45+j*k,829,k,6,ink if j%2==0 else '#AABEB2')
for j in [0,1,5]:text(str(j)+(' m' if j==5 else ''),45+j*k,823,12,muted,'M','m' if j else 'l')
for x,c,s in [(270,wine,'固定座席'),(412,warm,'第四章临时布景与人物'),(653,teal,'放映方向与交通')]:
    rect(x,820,13,13,c,2);text(s,x+22,833,15,ink,'C')
line(864,146,864,843,faint,1)
text('同一栋楼的另外两层',881,178,20,ink,'B')
for i,x in [(0,884),(2,1163)]:
    floor(i,x,203,12)
    text('1F    接待大厅' if i==0 else f'3F    放映厅  /  {seats(floors[2])} 席',x,441,17,teal,'B')
    text('南向入口、接待台与展柜' if i==0 else '四排固定座席，均朝南',x,468,15,muted)
line(881,493,1395,493)
text('固定座席背对剧情舞台',881,531,24,ink,'B')
text(f'二层共 {seats(floors[1])} 席，分两排朝南看放映幕。第四章使用北面',881,569,17)
text('的空地搭台，另设 5 名面向北侧的剧情观众。',881,598,17)
text('若新馆要让观众共用座席，舞台和放映幕应设在同一侧。',881,634,17,warm,'B')
line(881,666,1395,666,ink,1.5)
text('迁建时保留什么',881,706,23,ink,'B')
text('沿用原地契编号',881,743,17)
text('bld-civic-park-123',1024,744,18,teal,'M')
text('保留首层导览和通往二层的楼梯、客梯，重新定位剧情台口。',881,778,16)
text('低音大号是第四章三处任务目标之一，玩家完成任意两处',881,806,16)
text('即可进入第五章的镜湖站逃脱任务。',881,834,16)
line(45,860,1395,860)
text('资料依据    游戏当前楼层图纸与第四章剧情脚本。家具按实际占地绘制，人物、乐器和朝向为示意。',45,892,14,muted)
text('MUSIC HALL    /    01',1395,892,14,teal,'M','r')
p.showPage();p.save()
subprocess.run(['pdftoppm','-singlefile','-png','-r','72',str(out/'concert.pdf'),str(out/'concert')],check=True)
