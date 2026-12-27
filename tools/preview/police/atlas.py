"""Publish the plates and a vector location diagram. Coordinates on the locator use the city survey."""
from pathlib import Path
import json, shutil, subprocess
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics as metrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader

root=Path(__file__).resolve().parents[3]
src=root/'output/playwright/police'
out=root/'docs/police'
survey=json.loads((out/'survey.json').read_text())
for face,file,idx in [('CN','STHeiti Light',1),('B','STHeiti Medium',1),('EN','Avenir Next',2)]:
    metrics.registerFont(TTFont(face,'/System/Library/Fonts/'+file+'.ttc',subfontIndex=idx))
dest=root/'output/pdf'
dest.mkdir(parents=True,exist_ok=True)
book=dest/'清岬警察局_海岛设计.pdf'
W,H=1260,840
paper='#faf9f4';ink='#112f4c';soft='#516575';fire='#b65321';blue='#23628a';gold='#f2b455';light='#cdd8da'
c=Canvas(str(book),pagesize=(W,H),pageCompression=1)
c.setTitle('潮湾市 · 清岬警察局 / 海岛建筑设计')
c.setAuthor('潮湾市建筑设计')
def rect(x,y,w,h,col):
    c.setFillColor(HexColor(col));c.rect(x,H-y-h,w,h,fill=1,stroke=0)
def line(x,y,u,v,col=light,s=1):
    c.setStrokeColor(HexColor(col));c.setLineWidth(s);c.line(x,H-y,u,H-v)
def dot(x,y,r,col):
    c.setFillColor(HexColor(col));c.circle(x,H-y,r,stroke=0,fill=1)
def text(t,x,y,s=18,col=ink,font='CN',align='left'):
    c.setFont(font,s);c.setFillColor(HexColor(col))
    {'left':c.drawString,'center':c.drawCentredString,'right':c.drawRightString}[align](x,H-y,t)
def photo(k,x,y,w,h):
    path=str((src if (src/(k+'.png')).exists() else out)/(k+'.png'));pw,ph=ImageReader(path).getSize()
    f=max(w/pw,h/ph)
    c.saveState()
    p=c.beginPath();p.rect(x,H-y-h,w,h);c.clipPath(p,stroke=0)
    c.drawImage(path,x+(w-pw*f)/2,H-y-h+(h-ph*f)/2,pw*f,ph*f)
    c.restoreState()
def page(n,title,en):
    c.bookmarkPage(str(n));c.addOutlineEntry(title,str(n))
    rect(0,0,W,H,paper)
    text('潮湾市    /    清岬警察局',48,43,16,ink,'B')
    text(en,1212,43,14,fire,'EN','right')
    line(48,62,1212,62)
    text(title,48,117,36,ink,'B')
    line(48,781,1212,781)
    text('清岬岛   ·   鹭湾渔村   /   游戏建筑概念设计',48,813,14,soft)
    text('%02d    /    07'%n,1212,813,14,soft,'EN','right')
def label(t,x,y,w=0):
    w=w or metrics.stringWidth(t,'B',15)+22
    rect(x-w/2,y-17,w,26,ink)
    text(t,x,y+1,15,paper,'B','center')
def call(t,x,y,dy):
    line(x,y,x,y+dy,ink,1.5)
    dot(x,y,5.4,paper);dot(x,y,3.8,'#ed752a')
    label(t,x,y+dy)
def locator(x,y,w,h):
    rect(x,y,w,h,'#cee7eb')
    s=min(w/1840,h/1040)
    def point(u,v):
        return x+w/2+(u-777)*s,y+h/2+(v-486)*s
    for l in survey['locator']:
        p=c.beginPath()
        for i,pair in enumerate(l['outline']):
            u,v=point(*pair)
            (p.moveTo if i==0 else p.lineTo)(u,H-v)
        p.close()
        c.setFillColor(HexColor('#f3eadd' if l['id']!='cape' else '#92b9a1'))
        c.drawPath(p,stroke=0,fill=1)
    for a,b in [((330,603),(488,771)),((1041,795),(1248,605)),((1008,323),(1229,276))]:
        line(*point(*a),*point(*b),'#688694',2.5)
    for name,u,v in [('主城',491,310),('白帆岛',1366,447),('清岬岛',660,875)]:
        text(name,*point(u,v),15,ink,'B','center')
    u,v=point(*survey['origin'])
    line(u,v,u+55,v-42,fire,1.6);line(u+55,v-42,u+141,v-42,fire,1.6)
    dot(u,v,7,paper);dot(u,v,5,'#de5e24')
    text('清岬警察局',u+100,v-48,15,fire,'B','center')
def sub(t,x,y):
    text(t,x,y,20,ink,'B')
def note(t,x,y):
    text(t,x,y,16.5,soft)

# Cover
c.bookmarkPage('1');c.addOutlineEntry('清岬警察局', '1')
photo('home',0,0,W,H)
text('潮湾市    /    清岬岛北岸',44,50,17,ink,'B')
text('清岬警察局',39,113,50,ink,'B')
text('QINGJIA    /    ISLAND POLICE',44,148,16,ink,'EN')
rect(44,169,62,4,'#e8913e')
text('建筑设计稿     01    /    07',1212,47,14,ink,'B','right')
c.showPage()
# Survey
page(2,'从青岬大桥上岛，沿环海公路往东','01      /      LOCATION')
locator(48,151,410,238)
photo('aerial',48,406,410,273)
text('游戏实拍   /   从左至右为 474、302、472 号',48,707,15,ink,'B')
text('画面最右侧的 33 号街屋保留。',48,738,16,soft)
photo('site',479,151,733,546)
# Match the orthographic camera in the independent viewer.
def pos(x,z):
    return 479+733*.5+(x-511)*546/79,151+546*.5+(z-740)*546/79
for name,x,z,delta in [('海边步道',507,716,-26),('清岬警察局',512,734,-43),('33 号街屋',547,738,-35),
                       ('环海公路',524,751.1,35),('青岬大桥',467,749,-46),('青岬桥南站',511,766.38,-43)]:
    call(name,*pos(x,z),delta)
text('N',1186,181,15,ink,'EN','center')
line(1186,190,1186,219,ink,2);line(1186,190,1180,199,ink,2);line(1186,190,1192,199,ink,2)
line(1104,662,1173,662,ink,3)
for x in (1104,1173):line(x,655,x,668,ink,2)
text('10 m',1138,651,14,ink,'EN','center')
text('橙线内共 1,285 平方米，三栋普通街屋占 716 平方米。',479,721,17,ink,'B')
text('另含口袋公园、社区花园及退线绿带共 539 平方米，通道与铺地 30 平方米。',479,751,16,soft)
c.showPage()
# Faces
page(3,'正门朝街，观察席朝海','02      /      STREET & CHANNEL')
photo('street',48,150,573,389)
photo('coast',639,150,573,389)
for x,n,t,lines in [(48,'S','南面  /  办事与出勤',[
    '从青岬桥南站过来，沿人行道即可看见雨棚上的局名。',
    '左侧是两扇车库门，出勤车辆直接驶向环海公路。',
    '主入口前用短柱留出步行空间，等候座靠东窗布置。']),
    (639,'N','北面  /  海峡与救援',[
    '沿海一侧保留步道和栏杆，楼背后重新布置低矮绿植。',
    '东端较窄，留作救援艇拖车位，车头方向朝向公路。',
    '四层东侧退台设置两副望远镜，视线越过树冠望向北岸。'])]:
    text(n,x,594,22,fire,'EN');sub(t,x+43,593)
    for i,s in enumerate(lines):note(s,x,641+31*i)
c.showPage()
# Form
page(4,'四层共用一组楼梯和电梯','03      /      SECTION')
photo('split',48,144,593,621)
for j,(k,y,title,detail) in enumerate([('04','13.40','海上值班室','海图桌、值班席与临海露台'),('03','9.20','联合调度厅','十五席调度台与交班简报室'),('02','5.00','调查与物证','案卷、谈话区与影像采集室'),('01','0.18','综合服务大厅','三扇服务窗口、失物招领室与双车库')]):
    top=163+109*j
    line(680,top,1212,top)
    text(k,682,top+44,26,fire,'EN');text(title,756,top+43,23,ink,'B')
    text('+'+y+' m',1207,top+44,18,blue,'EN','right')
    note(detail,756,top+78)
rect(680,620,532,138,ink)
text('屋面标高',705,658,16,'#d5e3ee');text('天线最高点',965,658,16,'#d5e3ee')
text('17.60 m',705,715,35,paper,'EN');text('24.80 m',965,715,35,paper,'EN')
c.showPage()
def rooms(n,t,en,rows):
    page(n,t,en)
    for k,(view,floor,name,desc) in enumerate(rows):
        y=151+319*k
        photo(view,48,y,601,247)
        photo(view+'-in',664,y,548,247)
        text(floor,49,y+280,18,fire,'EN');sub(name,106,y+280)
        text(desc,1209,y+280,16,soft,'CN','right')
    c.showPage()
rooms(5,'从接报案窗口到物证库','04      /      PUBLIC SERVICE',[
    ('lobby','1F','综合服务大厅','从南门进来，左侧取号，正前方办理业务，右侧等候。'),
    ('case','2F','调查与物证','西面整理物证，中部安排谈话，最东面是影像采集室。')])
rooms(6,'从值班台看到海峡对岸','05      /      OPERATIONS',[
    ('command','3F','联合调度厅','大屏按游戏地理数据绘制青岬大桥、海岸线和警局位置。'),
    ('watch','4F','海上值班室','东面玻璃门通往观海平台，望远镜朝北。')])
# The in-world reaction is illustrative, not a shipped mission.
page(7,'一张证件照，两种身份','06      /      WATER RAT')
for x,k,t in [(48,'suspect','01     按下快门，系统认出了在逃嫌疑鼠。'),(639,'photo','02     调取湿地档案，身份改为一级保护水鼠。')]:
    photo(k,x,151,573,322);text(t,x,506,17,ink,'B')
photo('night',48,536,388,225)
sub('二楼  /  水鼠证件照',470,580)
note('在离线模型里选择「水鼠证件照」，先按快门，再调取湿地档案。',470,625)
note('这段互动借用了第八章的身份反转，画面会随操作变化。',470,659)
line(470,691,1212,691)
note('实机中可在二楼按下快门并调取湿地档案。比对结果仅显示在室内，不改变通缉状态。',470,731)
c.showPage()
c.save()
shutil.copyfile(book,out/book.name)
for k in ['home','street','night','site','old','coast','split','current','aerial','lobby-in','command-in','photo','lobby','case','command','watch']:
    if (src/(k+'.png')).exists():
        shutil.copyfile(src/(k+'.png'),out/(k+'.png'))
subprocess.run(['pdftoppm','-f','2','-l','2','-singlefile','-scale-to','1800','-png',str(book),str(out/'location')],check=True)
print(book)
