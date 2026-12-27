"""Print the museum design and location survey, using the same shapes as the viewer."""
import json, math, shutil, subprocess
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
root=Path(__file__).resolve().parents[3]
work=root/'output/playwright/museum'
out=root/'docs/museum'
tmp=root/'tmp/pdfs/museum'
tmp.mkdir(exist_ok=True,parents=True)
export=root/'output/pdf'
export.mkdir(exist_ok=True,parents=True)
data=json.loads((out/'survey.json').read_text())
city=json.loads((work/'region.json').read_text())
plan=data['proposal']
for name,face,index in [('C','STHeiti Light',1),('B','STHeiti Medium',1),('A','Avenir Next',0),('D','Avenir Next',2)]:
    pdfmetrics.registerFont(TTFont(name,'/System/Library/Fonts/'+face+'.ttc',subfontIndex=index))
for name in ('home','night','front','sea','dinosaur','skull','split','site','green','aerial','before'):
    shutil.copy2(work/(name+'.jpg'),out/(name+'.jpg'))
pdf=out/'潮湾自然博物馆_街区设计.pdf'
W,H=1440,1000
c=Canvas(str(pdf),pagesize=(W,H),pageCompression=1)
c.setTitle('潮湾自然博物馆 | 镜湖博物馆街');c.setAuthor('潮湾市 · 游戏建筑设计')
paper='#F6F4EA'
ink='#123D37'
soft='#415D54'
clay='#AE4324'
warm='#EDAD6B'
peach='#F7D9AC'
line='#BFC9BC'
water='#D1E5E0'
pale='#E8EBDD'
white='#FFFFFF'
def box(x,y,w,h,col):
    c.setFillColor(HexColor(col));c.rect(x,H-y-h,w,h,fill=1,stroke=0)
def txt(t,x,y,size=19,col=ink,font='C',align='left'):
    c.setFillColor(HexColor(col));c.setFont(font,size)
    {'left':c.drawString,'right':c.drawRightString,'center':c.drawCentredString}[align](x,H-y,t)
def rule(x,y,x2,y2,color=line,weight=1):
    c.setStrokeColor(HexColor(color));c.setLineWidth(weight);c.line(x,H-y,x2,H-y2)
def shape(pts,fill=None,edge=None,width=1,closed=True):
    p=c.beginPath();p.moveTo(pts[0][0],H-pts[0][1])
    for x,y in pts[1:]:p.lineTo(x,H-y)
    if closed:p.close()
    if fill:c.setFillColor(HexColor(fill))
    if edge:c.setStrokeColor(HexColor(edge));c.setLineWidth(width)
    c.drawPath(p,fill=int(bool(fill)),stroke=int(bool(edge)))
def oval(x,y,w,h,col):
    c.setFillColor(HexColor(col));c.ellipse(x-w,H-y-h,x+w,H-y+h,fill=1,stroke=0)
def dot(x,y,r,col):oval(x,y,r,r,col)
def label(t,x,y,col=ink,size=16):
    w=pdfmetrics.stringWidth(t,'B',size)+19
    box(x-w/2,y-size*.9,w,size*1.55,col)
    txt(t,x,y+size*.254,size,paper,'B','center')
def para(text,x,y,w,size=19,leading=31,col=soft):
    val=''
    for ch in text:
        if ch=='\n' or (pdfmetrics.stringWidth(val+ch,'C',size)>w and ch not in '，！。？！、」）'):
            txt(val,x,y,size,col);y+=leading;val=''
            if ch=='\n':continue
        val+=ch
    if val:txt(val,x,y,size,col)
    return y+leading
def image(name,x,y,w,h,vertical=.5):
    fn=out/'current.png' if name=='current' else work/(name+'.jpg')
    iw,ih=ImageReader(str(fn)).getSize()
    sc=max(w/iw,h/ih)
    c.saveState();b=c.beginPath();b.rect(x,H-y-h,w,h);c.clipPath(b,stroke=0)
    c.drawImage(str(fn),x+.5*(w-iw*sc),H-y-h+vertical*(h-ih*sc),iw*sc,ih*sc)
    c.restoreState()
def mark(x,y,r,col):
    def pt(i):
        a=1.32+i*math.pi*4.34/96;d=r*math.exp((i/96-1)*2.32)
        return x+d*math.cos(a),y-d*math.sin(a)
    shape([pt(j) for j in range(97)],edge=col,width=r*.066,closed=False)
    for j in range(45,97,3):rule(*pt(j),*pt(j-44),col,r*.031)
def openpage(n,title,subtitle):
    c.bookmarkPage(str(n));c.addOutlineEntry(title,str(n))
    box(0,0,W,H,paper);mark(68,43,16,clay)
    txt('潮湾自然博物馆',99,50,18,ink,'B')
    txt('镜湖    /    博物馆街',264,49,15,soft)
    txt(subtitle,1386,48,15,clay,'D','right')
    rule(54,76,1386,76)
    txt(title,52,139,40,ink,'B')
    rule(54,934,1386,934)
    txt('潮湾市    /    游戏建筑概念设计',54,971,15,soft)
    txt(f'{n:02d}   /   08',1386,971,15,soft,'D','right')
def note(k,t,s,x,y,w):
    txt(k,x,y,16,clay,'D');txt(t,x+42,y,23,ink,'B')
    return para(s,x,y+38,w,18.6,30)
def north(x,y):
    txt('N',x,y,15,ink,'D','center')
    shape([(x,y+6),(x-7,y+31),(x,y+25),(x+7,y+31)],ink)
# Cover
c.bookmarkPage('1');c.addOutlineEntry('潮湾自然博物馆','1')
box(0,0,W,H,ink);image('home',0,220,1440,780)
mark(113,111,59,peach)
txt('潮湾自然博物馆',216,117,64,paper,'B')
txt('T I D E   B A Y     /     N A T U R A L   H I S T O R Y   M U S E U M',221,166,17,peach,'D')
rule(986,52,986,168,'#618078')
txt('镜湖   /   博物馆街',1029,82,24,paper,'B')
txt('临街看恐龙，穿过鲸腹去海边',1029,127,23,peach)
txt('游戏街区改建设计     ·     方案 01',1029,168,17,'#BBD0BC')
c.showPage()
# Regional index
openpage(2,'潮湾市的八处馆舍','01    /    CITY SURVEY')
txt('按城市建筑清单中的 museum 用途筛选。橙色标记为这次选中的镜湖自然博物馆。',54,185,20,soft)
mx,my,mw,mh=54,222,863,542
box(mx,my,mw,mh,water)
scale=.414
def mappt(p):return mx+70+p[0]*scale,my+62+p[1]*scale
c.saveState();clip=c.beginPath();clip.rect(mx,H-my-mh,mw,mh);c.clipPath(clip,stroke=0)
for a in city['land']:shape([mappt(p) for p in a['points']],paper,'#7DA698',1.1)
for r in city['roads']:
    if len(r)>1:shape([mappt(p) for p in r],edge='#C6CCB9',width=1.16,closed=False)
for a in city['lagoons']:shape([mappt(p) for p in a['points']],water,'#8CB6AA',.6)
for name,u,v in [('主  城',314,294),('白 帆 岛',1458,486),('清 岬 岛',444,837)]:
    txt(name,*mappt((u,v)),21,soft,'B','center')
for i,b in enumerate(data['inventory']):
    x,z,a,d=b['bounds'];u,v=mappt(((x+a)/2,(z+d)/2))
    dx,dy=[(-34,-3),(23,-23),(-37,-24),(36,-23),(32,16),(26,33),(-27,27),(-13,40)][i]
    col=clay if not i else ink
    rule(u,v,u+dx,v+dy,col,1.42);dot(u,v,4.3,col)
    dot(u+dx,v+dy,16,paper);dot(u+dx,v+dy,14.6,col)
    txt(str(i+1),u+dx,v+dy+5.4,15,white,'D','center')
c.restoreState()
north(84,255);rule(83,731,83+200*scale,731,ink,3)
txt('200 m',83,719,13,ink,'D')
for t,x in [('馆名',1005),('街区',1210),('楼层',1322)]:txt(t,x,253,16,soft,'B')
for i,b in enumerate(data['inventory']):
    y=278+i*60
    if i==0:box(943,y,441,58,'#F4E4CD')
    rule(943,y,1386,y)
    col=clay if i==0 else ink
    dot(971,y+29,13,col);txt(str(i+1),971,y+34,14,white,'D','center')
    txt(b['name'],1005,y+36,20,col,'B');txt(b['district'],1210,y+36,17,soft)
    txt(str(b['storeys'])+'F',1358,y+36,18,soft,'D','right')
rule(943,758,1386,758)
note('01','为什么选这一栋','八处馆舍里，只有镜湖的这栋直接叫「自然博物馆」。第四章的鉴定会和冒充化石的街头事件也都发生在这里。',54,820,660)
note('02','哪些场馆不动','规划展览馆、海风美术馆等共用这类建筑用途，各有自己的展览和位置。本方案只改博物馆街的临海街区。',765,820,621)
c.showPage()
# Matched north-up comparison. Both captures use the same orthographic camera.
openpage(3,'合并三处原址，留出海滨步道','02    /    SITE')
txt('街道、岸线与地块取自游戏城市。两图同尺度，北向朝上，橙线为本次设计范围。',54,184,20,soft)
for x,k in [(54,'oldplan'),(730,'site')]:
    image(k,x,217,656,484.19)
    north(x+26,247);rule(x+22,676,x+22+10*484.19/62,676,ink,3)
    txt('10 m',x+22,666,13,ink,'D')
for s,u,v in [('街屋 344',-19.5,0),('自然博物馆',0,1.5),('街屋 554',19.5,-1.5)]:
    label(s,382+u*484.19/62,459+(v-1.5)*484.19/62,ink,15.4)
txt('现状    /    三栋原楼',54,733,19,clay,'B')
txt('方案    /    潮湾自然博物馆',730,733,19,clay,'B')
para('自然博物馆占地 360 平方米。西边街屋占 195 平方米，东边占 180 平方米。两栋都是普通临街商铺，没有固定剧情或车站入口。',54,778,635,19.5,32)
para('加上楼间的 69 平方米窄地，合计 804 平方米。西翼退到露天影院边，东翼沿海岸收窄。原来夹在楼间的四处公共艺术用地，在新馆四角各留一处雕塑位置。',730,778,640,19.5,32)
c.showPage()
# Exterior
openpage(4,'从博物馆街看展','03    /    STREET FRONT')
image('current',54,183,491,327)
image('front',564,183,822,327,.13)
txt('原馆实拍   /   北门外的车道上摆着化石展台。',54,545,17.5,soft)
txt('新馆北门   /   展台退入门前檐下，主入口仍对着原导航点。',564,545,17.5,soft)
image('night',54,582,688,327)
note('01','把骨架放进长窗','二楼和三楼共用一扇弧形长窗。前排只留细窗框，铜色遮阳片向两翼逐渐加密。夜间照明沿石板下缘展开，勾出恐龙的轮廓。',779,624,607)
note('02','从原门牌进馆','北门对准世界坐标 (638.5, 567.5)。玩家在西侧前庭冒充巨鼠化石，沿檐下向东走便能进入售票大厅。',779,788,607)
c.showPage()
# Layer stack
openpage(5,'从海湾大厅走到海岸温室','04    /    SECTION')
image('split',54,172,683,745)
for i,(n,h,t,s) in enumerate([
    ('RF','19.11','菊石天窗','五十根细肋向偏心圆环收拢。标高取天窗顶端。'),
    ('4F','13.05','海岸温室','沿着植物岛走到南窗看海。茶室在西，种子库在东。'),
    ('3F','8.90','标本回廊','从修复台走向矿物柜，途中能与恐龙头骨平视。'),
    ('2F','4.65','白垩纪展厅','骨架占据中央，两端分别陈列海洋化石和化石工场的标本。'),
    ('1F','0.13','海湾大厅','悬鲸下方的通道贯穿南北，两翼安置原街屋的五家店。')]):
    y=206+131*i
    rule(783,y-20,1385,y-20)
    txt(n,784,y+16,25,clay,'D');txt(t,858,y+16,24,ink,'B')
    txt('+ '+h+' m',1386,y+15,19,soft,'D','right')
    para(s,858,y+54,525,18.5,29)
box(783,861,603,52,pale)
txt('两座折返楼梯与一部客梯连通四层。分层图拉开了层间距离。',798,894,17,soft)
c.showPage()
# True plan contours with schematic programmes. North points to the top in all four views.
openpage(6,'四层平面与参观路线','05    /    FLOOR PLANS')
txt('四张平面同尺度。深绿为楼梯和电梯，铜色为展陈与接待设施，浅绿为种植区。',54,185,19,soft)
north(1366,147)
for i,title in enumerate(['海湾大厅','白垩纪展厅','标本回廊','海岸温室']):
    x=54+(i%2)*678
    y=221+351*(i//2)
    rule(x,y,x+654,y)
    txt(str(i+1)+'F',x,y+38,25,clay,'D')
    txt(title,x+55,y+38,22,ink,'B')
    txt('+ %.2f m'%plan['heights'][i],x+652,y+38,17,soft,'D','right')
    s=11.75
    def point(u,v):return (x+324+u*s,y+157+v*s)
    def world(p):return point(p[0]-639,p[1]-575.5)
    def local(poly):return [world(p) for p in poly]
    def zone(u,v,w,d,col):oval(*point(u,v),s*w,s*d,col)
    def tag(t,u,v,size=15,clr=ink):txt(t,*point(u,v),size,clr,'B','center')
    shape(local(data['boundary']),None,'#C9CBC1',1.2)
    shape(local(plan['lobby' if i==0 else 'floor']),'#E9DDC5',ink,1.6)
    for j,p in enumerate(plan['stairs']):
        shape(local(p),ink)
        for q in range(11):
            u=(12.23+q*.319)*(-1 if not j else 1)
            rule(*point(u,-.61),*point(u,1.61),pale,.86)
    shape(local(plan['lift']),ink)
    tag('L',-10.27,1.89,12,white)
    if i==0:
        zone(0,2.18,6.46,.91,'#65969C')
        for u in (-5.7,5.5):zone(u,-1.65,2.41,.69,'#C48952')
        for u in (-1.55,1.11):rule(*point(u,-4.74),*point(u,7.23),clay,1.7)
        tag('北门',-.42,-5.45);tag('南门',-.42,9.69)
        tag('悬鲸',0,2.57,14,white)
        tag('花店',-20,-2.09);tag('集市',-14.5,-2.09)
        tag('披萨店',-18.91,3.54);tag('唱片店',14.24,-2.09);tag('火锅档',20.4,.51)
        tag('咨询',-5.71,-1.29,13,white);tag('票务',5.41,-1.29,13,white)
    elif i==1:
        zone(-.45,0,8.31,1.87,'#B87543')
        tag('恐龙骨架',-.45,.55,16,white)
        tag('鉴定台',1.05,-3.15);tag('远古海洋',-19.68,.54);tag('化石工场',20.11,.54)
        for u in (-19.68,-14.25,14.25,19.68):zone(u,-3.67,1.77,.59,'#C58D5A')
        tag('展墙',-1.12,5.89)
    elif i==2:
        void=local(plan['void'])
        shape(void,paper)
        shape(void,edge=clay,width=2.4,closed=False)
        tag('挑空看骨架',.6,-.63,16,clay);tag('观展回廊',-.1,4.97)
        tag('岩石展',-19.89,.41);tag('修复台',20.1,.41)
        for u in (-19.65,-14.33,14.33,19.65):zone(u,-3.47,1.74,.71,'#C58D5A')
    else:
        for u,v,a,b in [(-5.38,1.21,3.06,2.31),(.4,-2.69,3.37,1.69),(5.32,1.01,2.51,1.95)]:
            zone(u,v,a,b,'#86A276')
        tag('浅池',-5.38,1.61,14,white);tag('植物岛',.4,-2.23,14,white)
        tag('茶室',-20,.54);tag('种子库',20.1,.54)
        tag('观海长椅',-1.1,6.84)
    captions=['沿中轴穿过大厅，或从咨询台旁转向西侧客梯。','从北侧看骨架正面，鉴定台两边留出记者的位置。','临街一侧让出 18 米宽的开口，沿南侧回廊绕到另一翼。','植物岛之间留有两条通路，南窗前设五张长椅。']
    txt(captions[i],x,y+313,17.5,soft)
c.showPage()
# Interactive exhibit
openpage(7,'鉴定会上的意外','06    /    CRETACEOUS GALLERY')
image('dinosaur',54,178,858,525)
image('skull',932,178,454,251)
image('after',932,451,454,252)
note('01','从二楼看到三楼','恐龙从尾端到吻端的水平跨度约 14 米。二楼看得到整副骨架，沿两端的楼梯上到回廊，头骨的孔洞和上、下颌会出现在视线正前方。',54,767,636)
note('02','第四章的互动演示','在模型里选择「推倒骨架」，点击红色机关或按 E。小鼠跳上开关，骨架从头部开始分节倒下。演示沿用游戏的 24,000 元定损，点「重置」可以再看一次。',733,767,653)
c.showPage()
# Interior and rear
openpage(8,'从悬鲸下方走到海边','07    /    WATERFRONT')
image('arrival',54,177,651,351)
image('green',723,177,663,351)
txt('首层    /    从鲸腹下穿过，两侧咨询台和票务台之间留出直道。',54,566,17.7,soft)
txt('四层    /    屋顶引入日光，温室里的浅池朝向南侧休息区。',723,566,17.7,soft)
image('sea',54,602,619,301)
note('01','向海的一面','南门从两条铜线之间打开，穿过雕塑区就到原有岸线。西翼在露天影院前收住，原有坐席留在室外。',716,641,662)
note('02','打开本地交互模型','打开同目录下的 index.html，选择楼层后点「进入展厅」。按住 Shift 拖动可以平移。邻楼默认收起，便于看清建筑。游戏地图、商铺和任务仍保持现状。',716,787,662)
c.showPage()
c.save()
shutil.copy2(pdf,export/pdf.name)
for n,name in [(2,'city'),(6,'plans')]:
    subprocess.run(['pdftoppm','-f',str(n),'-l',str(n),'-singlefile','-scale-to','1780','-png',pdf,out/name],check=True)
subprocess.run(['pdftoppm','-scale-to','755','-png',pdf,tmp/'page'],check=True)
print(pdf)
