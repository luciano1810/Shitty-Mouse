"""Publish the relocation plans, the layered study model and the game photographs."""
from pathlib import Path
import json
import shutil
import subprocess
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader

root=Path(__file__).resolve().parents[3]
plates=root/'output/playwright/planning'
out=root/'docs/planning'
pdf=root/'output/pdf/gallery.pdf'
pdf.parent.mkdir(parents=True,exist_ok=True)
survey=json.loads((out/'survey.json').read_text())
hall,old=survey['hall'],survey['before']
area=hall['w']*hall['d']*len(survey['floors'])
reserve=old['w']*old['d']
# Capture the original once, before replacing the parcel. Never recreate it from the new plan.
for name in ['home','map','split','night','bay']:
    shutil.copy2(plates/(name+'.png'),out)
for name in ['day','block','walk','landing','model','train','future','night','face']:
    subprocess.run(['sips','-s','format','jpeg','-s','formatOptions','92',plates/'game'/(name+'.png'),
                    '--out',out/('game-'+name+'.jpg')],check=True,stdout=subprocess.DEVNULL)

for name,family,index in [('cn','STHeiti Light',1),('bold','STHeiti Medium',1),
                          ('roman','Avenir Next',0),('latin','Avenir Next',2)]:
    pdfmetrics.registerFont(TTFont(name,'/System/Library/Fonts/'+family+'.ttc',subfontIndex=index))
W,H=1320,932
ivory='#FAF8F1'
ink='#143940'
teal='#0E6C69'
clay='#AC4926'
slate='#466467'
border='#B4C6C1'
c=Canvas(str(pdf),pagesize=(W,H),pageCompression=1)
c.setTitle('规划展览馆  /  潮湾市镜湖区南港大道')
c.setAuthor('潮湾市 · 城市建筑图册')
def rect(x,y,w,h,color):
    c.setFillColor(HexColor(color))
    c.rect(x,H-y-h,w,h,stroke=0,fill=1)
def text(x,y,label,size=16,color=ink,font='cn',align='left',limit=None):
    label=str(label)
    if limit and pdfmetrics.stringWidth(label,font,size)>limit:
        size*=limit/pdfmetrics.stringWidth(label,font,size)
    c.setFillColor(HexColor(color))
    c.setFont(font,size)
    (c.drawRightString if align=='right' else c.drawString)(x,H-y,label)
def img(file,x,y,w):
    path=out/(file+'.jpg') if file.startswith('game-') or file=='current' else plates/(file+'.png')
    pic=ImageReader(str(path))
    a,b=pic.getSize()
    h=b*w/a
    c.drawImage(pic,x,H-y-h,w,h)
    return y+h
def tagline(x,y,n,title,width=390,bright=False):
    text(x,y,n,15,clay if not bright else '#FFBA82','latin')
    text(x+43,y,title,18,ink if not bright else ivory,'bold',limit=width-44)
def paragraph(x,y,lines,size=17,step=29,width=380,color=slate):
    for i,line in enumerate(lines):
        text(x,y+i*step,line,size,color,limit=width)
def top(n,title,section,dark=False):
    col=ivory if dark else ink
    sub='#AAC4C2' if dark else slate
    rect(0,0,W,H,'#102938' if dark else ivory)
    text(48,42,'潮湾市   /   镜湖区      规划展览馆',15,sub,'bold')
    text(W-48,42,section.upper(),14,sub,'latin','right')
    rect(48,62,1224,1,sub if dark else border)
    if title:text(48,121,title,40,col,'bold')
    rect(48,871,1224,1,sub if dark else border)
    text(48,902,'南港大道北侧      /      城市建筑图册',14,sub)
    text(W-48,902,f'{n:02}    /    07',15,sub,'latin','right')
    c.bookmarkPage(str(n))
    c.addOutlineEntry(title or '规划展览馆',str(n))
def small(x,y,s):
    text(x,y,s,14,slate)
def end():
    c.showPage()

top(1,None,'Urban Planning Gallery')
img('home',417,110,855)
# The three level lines repeat the rounded canopy in plan.
for j in range(3):
    x=48+j*8
    y=H-203+j*6
    w=100-j*16
    h=68-j*12
    p=c.beginPath()
    p.moveTo(x+10,y+6)
    p.curveTo(x-9,y+13,x-1,y+h-2,x+23,y+h-5)
    p.curveTo(x+68-j*14,y+h-10,x+w-16,y+h+10,x+w-5,y+h-4)
    p.curveTo(x+w+9,y+h-23,x+w-9,y-6,x+w-33,y+1)
    p.curveTo(x+w-44,y+4,x+25,y-5,x+10,y+6)
    c.setStrokeColor(HexColor(teal))
    c.setLineWidth(2.4)
    c.drawPath(p)
text(48,303,'规划展览馆',60,ink,'bold')
text(50,340,'南港大道迁址设计',23,teal,'bold')
paragraph(50,421,['沿着南港大道过街，旧馆的屋顶花园','在四层新馆上重新出现。向南望去，','原址紧挨中央医院，整块留给院区。'],18,31,350)
for j,(v,label) in enumerate([(str(area),'新馆总楼面面积  /  平方米'),
                                ('+'+str(area-reserve*2),'较旧馆增加  /  平方米'),
                                (str(reserve),'医院预留用地  /  平方米')]):
    y=590+j*74
    rect(50,y-49,322,1,border)
    text(50,y,v,36,clay if j==2 else ink,'latin')
    text(161,y-5,label,16,slate)
text(418,794,'东南侧鸟瞰   /   设计模型',15,slate)
text(1272,794,'16 × 12 m     /     4 F     /     RF   +12.80 m',15,teal,'latin','right')
end()

top(2,'隔街迁址，旧馆用地留给医院','Site  /  before and after')
for x,name in [(48,'former'),(672,'map')]:img(name,x,153,600)
for x,n,title,lines in [
    (48,'A','医院西侧腾出 342 平方米',['原馆占地 18 × 19 米。新馆南门面向旧址，医院西侧的两米小巷','仍可通行。现有医院的门和停机坪都留在原位。']),
    (672,'B','街屋 517 沿南港大道迁至西侧',['博物馆街弯道旁留出 12 × 12 米的街屋，面宽减少两米。','一楼仍是山海茶铺，二楼仍是红砖披萨。篮球场、地铁口和','12 路的两个站点均沿用原位。'])]:
    tagline(x,702,n,title,585)
    paragraph(x,743,lines,17,29,592)
small(48,845,'图中箭头表示建筑迁移方向。街区轮廓取自城市地块和路网，省略零散街具。')
end()

top(3,'从高架和人行道都能找到入口','Street  /  game views')
img('game-day',48,152,749)
tagline(48,695,'A','新馆从高架上方露出两层展窗',700)
paragraph(48,736,['旧馆只有两层，行人从桥下看得见入口，车上更容易看见屋顶。','新馆将主牌抬到三层，南门上方再挂一块小牌，分别朝向两种视线。'],18,31,735)
img('current',823,152,449)
tagline(823,486,'B','迁址前，屋顶花园紧邻医院',449)
img('game-walk',823,513,449)
tagline(823,850,'C','迁址后，沿北侧人行道走到南门',449)
small(48,845,'本页均为游戏实景。新南门的城市坐标为 x 710.5，z 530.5。')
end()

top(4,'四道檐带沿着街角转弯','Form  /  light and canopy',True)
img('night',48,152,745)
tagline(48,755,'A','夜景中的玻璃展厅',704,True)
paragraph(48,795,['浅色檐带绕过转角，木色竖片为东西两面遮阳。天黑后，层间透出的暖光','勾出四道高低不同的曲线，三层馆名留在深色玻璃前。'],17,28,728,'#BCCFCD')
img('entry',818,152,454)
tagline(818,446,'B','首层檐口在南门处挑出',454,True)
img('garden',818,487,454)
tagline(818,837,'C','十字步道把屋顶花园分成四座花岛',454,True)
end()

top(5,'从开埠码头走到未来街区','Section  /  four galleries')
img('split',48,152,508)
for i,title in enumerate(['港湾开埠','潮湾全景','轨道与桥梁','未来街区']):
    x,y=586+i%2*351,152+i//2*341
    img('f'+str(i),x,y,335)
    tagline(x,y+292,str(i+1)+'F',title,323)
    text(x+335,y+291,'+%.2f m'%(i*3.2),14,slate,'roman','right')
small(48,854,'分层示意    /    每层 192 平方米，层高 3.2 米')
small(586,836,'南门入馆后左侧是咨询台。北侧横廊向西通电梯，向东通楼梯。')
end()

top(6,'四座展台，四种观察城市的尺度','Exhibits  /  study models')
for i,(key,title,lines) in enumerate([
    ('harbour','港口街景',['骑楼沿着岸线展开。','两个栈桥伸入水面，','客轮停在码头外。']),
    ('bay','全城沙盘',['朝南看镜湖两岸，','橙色小楼标出新馆。','更高的金色细塔','是中央电视塔。']),
    ('rail','轨道交通',['一列车驶上斜拉桥。','绕到展台侧面，','能看到索塔和拉索','怎样支撑桥面。']),
    ('district','社区设计',['水街穿过两排住宅，','三座步行桥横跨水面。','北窗边安排了两组','街区设计工位。'])]):
    x=48+i%2*624
    y=153+i//2*355
    img(key,x,y,411)
    x+=431
    text(x,y+30,str(i+1)+'F',18,clay,'latin')
    text(x,y+74,title,24,ink,'bold')
    rect(x,y+95,158,1,border)
    paragraph(x,y+136,lines,16,28,168)
small(48,845,'二层沙盘使用游戏中的海岸线、湖泊、地块和主要道路。楼高做了夸张处理，便于辨认地标。其余三座展台为主题模型。')
end()

top(7,'在游戏里看潮湾市沙盘','Exhibits  /  in game')
img('game-model',48,152,778)
tagline(48,717,'2F','在展台边认出海湾、机场跑道和中心城区',774)
paragraph(48,761,['沙盘长约 6 米，宽约 4 米。中央电视塔立在建筑群中，海岸线另一头是机场。','沿着沙盘向北走，可以换个方向看城市。'],17,29,768)
img('game-landing',851,152,421)
tagline(851,471,'1F','骑楼街和客轮',420)
img('game-train',851,510,421)
tagline(851,833,'3F','沿桥头望向双塔',420)
small(48,845,'本页均为游戏实景。设计模型中的人物、街具与局部材质为示意，实际画面以游戏为准。')
end()
c.save()
shutil.copy2(pdf,out/'gallery.pdf')
print(pdf)
