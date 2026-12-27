"""Lay out the published tower plates using the same views as the offline viewer."""
from pathlib import Path
import shutil,json
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
root=Path(__file__).resolve().parents[3]
src=root/'output/playwright/tvtower'
out=root/'docs/tvtower'
survey=json.loads((out/'survey.json').read_text(encoding='utf-8'))
proposal=survey['proposal']
tip=proposal['tip']
deck,tea,roof=proposal['heights'][3:]
existing=survey['skyline']['buildings'][0]
for k,n,i in [('C','STHeiti Light',1),('B','STHeiti Medium',1),('A','Avenir Next',0),('D','Avenir Next',2)]:
    pdfmetrics.registerFont(TTFont(k,'/System/Library/Fonts/'+n+'.ttc',subfontIndex=i))
W,H=1330,940
paper='#f9f7ef';ink='#102f3e';soft='#405d69';red='#c54922';cream='#ffe3ad'
c=Canvas(str(out/'中央电视塔_原址设计.pdf'),pagesize=(W,H),pageCompression=1)
c.setTitle('潮湾市 · 中央电视塔原址设计')
c.setAuthor('潮湾市建筑研究')
def box(x,y,w,h,col):
    c.setFillColor(HexColor(col));c.rect(x,H-y-h,w,h,fill=1,stroke=0)
def txt(t,x,y,size=18,col=ink,f='C',align='left'):
    c.setFillColor(HexColor(col));c.setFont(f,size)
    {'left':c.drawString,'right':c.drawRightString,'center':c.drawCentredString}[align](x,H-y,t)
def lines(t,x,y,w,size=19,lead=30,col=soft):
    s=''
    for a in t:
        if a=='\n' or (pdfmetrics.stringWidth(s+a,'C',size)>w and a not in '，。！？、）：「」；'):
            txt(s,x,y,size,col);y+=lead;s=''
            if a=='\n':continue
        s+=a
    if s:txt(s,x,y,size,col)
    return y+lead
def photo(k,x,y,w,h):
    iw,ih=ImageReader(str(src/(k+'.png'))).getSize()
    scale=max(w/iw,h/ih)
    c.saveState();p=c.beginPath();p.rect(x,H-y-h,w,h);c.clipPath(p,stroke=0)
    c.drawImage(str(src/(k+'.png')),x+(w-iw*scale)/2,H-y-h+(h-ih*scale)/2,iw*scale,ih*scale)
    c.restoreState()
def begin(n,t,en):
    c.bookmarkPage(str(n));c.addOutlineEntry(t,str(n))
    box(0,0,W,H,paper)
    txt('潮湾市    /    中央电视塔',48,46,16,soft,'B')
    txt(en,1280,46,14,red,'D','right')
    box(48,66,1234,1,'#bac8c8')
    txt(t,48,124,37,ink,'B')
    txt('%02d    /    07'%n,1283,907,14,soft,'D','right')
    txt('原址改建设计    ·    游戏概念模型',48,907,14,soft)
def note(n,t,s,x,y,w):
    txt(n,x,y,15,red,'D');txt(t,x+47,y,22,ink,'B')
    return lines(s,x,y+38,w,18,29)
def cap(t,x,y):
    txt(t,x,y,16,soft,'B')
def tag(t,x,y):
    w=pdfmetrics.stringWidth(t,'B',15)+19
    box(x-w/2,y-19,w,28,ink)
    txt(t,x,y+1,15,paper,'B','center')
box(0,0,W,H,ink)
photo('home',W-665,0,665,940)
txt('潮湾市      /      海湾新城',58,72,18,cream,'B')
txt('TIDE BAY    /    CENTRAL TELEVISION TOWER',58,118,15,cream,'D')
txt('中央电视塔',52,295,76,paper,'B')
txt('剧院巷原址改建设计',58,356,31,paper,'C')
box(58,410,73,4,'#ef6d3a')
lines('玻璃幕墙环绕三层椭圆塔座。浅银灰色塔身向上收腰，光滑的曲面在双层环窗下方缓缓展开。细长的发射天线从露天平台中央升起。',58,485,506,22,38,'#d2e5e5')
for x,v,t in [(58,f'{tip:g} m','总高（含天线）'),(247,'20 × 22 m','原地块'),(475,'6','使用楼层')]:
    txt(v,x,790,33,cream,'D');txt(t,x,830,17,paper)
txt('游戏建筑     /     中央电视塔',58,899,15,'#a9c1c9')
c.showPage()
begin(2,'只替换原塔，四周照常通行','01   /   SITE')
photo('site',48,165,800,675)
# Local orthographic plan shares the centre and scale of the 1540 × 1300 plate.
for t,x,z in [('都会广场',-28,-20),('北辰保险大楼',-1,-24),('银座酒店',29,-7),('原塔地块',0,1),('金融街',-26,20),('剧院巷',14,-13),('海湾线',5,27),('街屋 692',-35,6),('街屋 633',-19,9)]:
    tag(t,448+(x+6)*675/79,502.5+(z+3)*675/79)
txt('N ↑',67,200,18,ink,'D')
box(67,807,85.44,3,ink);txt('10 m',67,797,14,ink,'D')
cap('橙线为地契边界。图中收起塔身，保留首层和周围建筑。',48,868)
note('01','原地块够用','地块面积 440 平方米。模型投影最宽 19.60 米、最深 21.60 米。首层原址接待，二楼制作新闻，不另占用相邻街屋。',890,203,381)
note('02','从公交站步行到东门','沿剧院巷西侧，从 P194 站台向南约 10 米到东门。反向站台 P214 在街对面。保留南侧咖啡座和金融街上方的海湾线。',890,438,381)
note('03','保留既有玩法','都会广场保留第三章快闪展，北辰保险大楼保留门前招牌机关。塔西两栋街屋与对街酒店、街屋和停车楼全部保留。',890,664,381)
c.showPage()
begin(3,f"观景廊比{existing['name']}的塔尖高约 {deck-existing['top']:.0f} 米",'02   /   SKYLINE')
photo('compare',48,155,540,681)
photo('night',835,155,447,681)
txt(f'{tip:g} m',612,247,38,red,'D')
txt('新塔顶端',612,282,20,ink,'B')
txt(f'{roof:g} m',612,383,34,ink,'D')
txt('观景露台',612,418,20,ink,'B')
txt(f'{deck:g} m',612,519,34,ink,'D')
txt('玻璃观景廊',612,554,20,ink,'B')
txt(f"{existing['top']:.2f} m",612,655,32,ink,'D')
txt(existing['name']+'最高点',612,690,20,ink,'B')
lines('含屋顶冠部、桅杆和障碍灯。',612,729,183,16,25)
cap('左图按相同比例比较建筑高度。现有地标以简化立面表示，横向位置仅供排版。',48,865)
c.showPage()
begin(4,'椭圆塔座与剧院巷东门','03   /   ARRIVAL')
photo('street',48,158,583,322);photo('plans',144,495,1042,344)
note('01','东门与梯厅','首层弧形座椅顺着外窗布置，进门右手是接待台。二楼保留新闻演播与导播席，三楼剪辑工位沿弧形幕墙排布。各层客梯朝南，楼梯朝东。',676,199,565)
note('02','沿街立面','玻璃幕墙环绕塔座，细银框沿楼层水平延伸。东门略向内退，从剧院巷可以透过玻璃看见等候区。',676,362,566)
for t,x in [('1F    接待大厅',322),('2F    新闻演播厅',665),('3F    后期制作',1008)]:
    txt(t,x,864,17,ink,'B','center')
c.showPage()
begin(5,'玻璃隔墙两边，一场直播','04   /   ON AIR')
photo('live',48,159,800,481);photo('studio',864,159,418,360)
cap('2F 平面斜视，靠图下方为北侧演播区。',864,550)
photo('pirate',864,581,418,268)
note('01','演播区与导播席','两台摄像机对准主播，另一侧的控制台接入广场上的 12 米大屏。南半层安排采编桌、录音间和轮班茶水区。',48,693,365)
note('02','第三章的两种切播方式','可以直接跳上切播键，也可以先踩复印机，用飞出的报纸糊住保安。切播后广告变为鼠尾特写，沿用剧情定损 28,000 元。',463,693,370)
c.showPage()
begin(6,'玻璃步道、茶座与露台','05   /   SKY ROOMS')
for i,(k,f,t,desc) in enumerate([
 ('deck',f'4F    /    +{deck:.2f} m','观景环廊','沿环窗绕行，经过城市模型和三处望远镜。站在东南侧的玻璃步道上，可以俯看塔身的曲面。'),
 ('tea',f'5F    /    +{tea:.2f} m','云端茶座','六张双人桌沿着环窗排开。客人和服务员从内圈通行，西侧是备茶的吧台。'),
 ('roof',f'6F    /    +{roof:.2f} m','观景露台','露天平台环绕锥形天线座。长椅靠近塔芯，沿外圈的金属栏杆可以绕行一周。')]):
    x=48+i*415
    photo(k,x,160,399,353)
    txt(f,x,554,17,red,'D');txt(t,x,601,26,ink,'B')
    lines(desc,x,641,371,18,30)
box(48,774,1230,1,'#bcc9c6')
lines('标高以街面为零点。六个使用楼层由同一组梯厅串联，3F 与 4F 之间为塔身区段。图中移除了外墙，便于查看家具和通道。',48,824,1184,18,29)
c.showPage()
begin(7,'六个使用楼层，一根连续塔芯','06   /   SECTION')
photo('split',48,153,446,712)
photo('sky',520,153,762,435)
for i,(v,t) in enumerate(zip(reversed(proposal['heights']),['露台','茶座','观景','剪辑','演播','大厅'])):
    txt(f'+ {v:.2f}',64,268+i*86,14,ink,'D')
    txt(t,65,290+i*86,14,ink,'B')
note('01','塔冠和天线',f'银色环边勾勒出观景廊和茶座的双层环窗。露天平台中央的锥形基座托起分节天线，{tip:g} 米高的塔尖设有一盏红色障碍灯。',520,641,745)
note('02','设计范围','左图为拉开间距的楼层示意。游戏内从东门进入，沿南侧电梯厅前往各层。二楼西北侧是导播室，第三章可以在这里切换直播信号。',520,786,745)
c.showPage();c.save()
for k in ['home','plans','base','lobby','studio','edit','compare','crown','street','night','live','pirate','split','site','sky']:
    shutil.copyfile(src/(k+'.png'),out/(k+'.png'))
