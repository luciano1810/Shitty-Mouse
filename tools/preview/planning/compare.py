"""Publish the native photographs beside the frozen design without rebuilding that design."""
from html import escape
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parents[3]
plates = root/'output/playwright/planning'
out = root/'docs/planning'
shots = plates/'game'
rows = [
    ('home','建筑','南港大道北侧','四条浅色檐带沿转角连续起伏。三层馆牌朝向高架，南门上方另设近人尺度的馆牌。','east'),
    ('night','夜景','从高架看灯光','夜间上层窗带透出暖光，首层的玻璃保留街景。日景和夜景使用同一个游戏机位。','night'),
    ('entry','入口','南门与沿街花箱','玻璃滑门两侧是铜色立框。长椅在入口东侧，楼层导览牌设在人行道东端。','entry'),
    ('harbour','01','港湾开埠','十一栋骑楼沿岸排开，门廊和二层窗台按各栋净高收口。两艘客轮补齐了船艏、舷窗和桅杆。存包柜和资料架分列码头两侧。','harbour'),
    ('bay','02','潮湾全景','跑道两端的白色标线和桥墩跟随城市坐标。镜湖附近有金色电视塔和橙色展览馆。医院、博物馆等改建项目会随游戏更新。','bay'),
    ('rail','03','轨道与桥梁','五节车厢穿过两座桥塔。近看能分辨轮组、车门、车顶通风口和车厢连接处。圆形斜拉索从塔柱接到桥面锚座。','rail'),
    ('district','04','未来街区','八栋楼沿水街排列，三座步桥把两岸连在一起。北墙资料架两侧的工位保留双屏，键盘与鼠标位于设计师双手下方。','district'),
    ('garden','屋顶','四座花岛','十字形木步道穿过四片花岛。两条长椅在横向步道北侧，四角摆放盆栽树。','garden'),
    ('split','剖面','从桥梁看上下两层','设计稿将楼层拉开。游戏相机从南侧剖入三楼，上方是四楼水街，脚下是二楼沙盘，保留实际层高。','bridge')
]
details = {
    'harbour': [('ferry','栈桥、双层客轮和沿街骑楼'),('reception','咨询台、导览屏和存包柜')],
    'bay': [('skyline','镜湖、电视塔与市中心'),('city','从北侧回看海岸与岛屿')],
    'rail': [('coach','列车轮组、车门、轨枕与索锚'),('train','沿桥头望向两座索塔')],
    'district': [('street','沿水街看步桥、行道树与屋顶花园'),('desk','设计工位的双屏、输入板和键鼠')]
}
def publish(source, name):
    target = out/(name+'.jpg')
    subprocess.run(['sips','-s','format','jpeg','-s','formatOptions','93',str(source),'--out',str(target)],
                   check=True, stdout=subprocess.DEVNULL)
    return target.name

def figure(source,caption):
    return f'<figure><a href="{source}"><img src="{source}" alt="{escape(caption)}" loading="lazy"></a><figcaption>{escape(caption)}</figcaption></figure>'

for name in ['day','face','walk','block','landing','model','future','lobby','office','studio','stair']:
    publish(shots/(name+'.png'),'game-'+name)
publish(plates/'review/visit/atlas.png','game-atlas')
html = '''<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>规划展览馆 · 设计与游戏实景</title><style>
*{box-sizing:border-box}body{margin:0;background:#f7f5ef;color:#123944;font:16px/1.68 system-ui,"PingFang SC",sans-serif}
main{width:min(94vw,1352px);margin:auto;padding:3.5vw 0 6vw}h1,h2,p,figure{margin:0}h1{font-size:clamp(26px,4vw,58px);line-height:1.32;margin:14px 0}
small,figcaption{font-size:14px;color:#456563}small{font-weight:650;letter-spacing:.12em}a{color:#136b68;text-underline-offset:4px}
nav{display:flex;gap:22px;flex-wrap:wrap;margin:1.5em 0}nav a{text-decoration:none}
section{border-top:1px solid #aabeb9;padding:24px 0 36px}h2{font-size:clamp(20px,2vw,28px);margin-bottom:.25em}
b{color:#a14c2c;font-size:.72em;padding-right:1.2em}p{max-width:52em}
.pair{display:grid;grid-template-columns:1fr 1fr;align-items:start;gap:18px;margin-top:16px}
img{display:block;width:100%;height:auto;background:#e1e6e2}figcaption{padding-top:6px}
@media(max-width:800px){.pair{grid-template-columns:1fr}main{padding:24px 0}nav{gap:14px}section{padding:18px 0}}
@media print{section{break-inside:avoid}.pair{grid-template-columns:1fr 1fr}nav{display:none}}
</style><main><small>潮湾市　/　镜湖区　/　南港大道</small>
<h1>规划展览馆 · 设计与游戏实景</h1>
<p>每层先看展台，再看整层布局和局部细节。对照图左列为原设计，右列为 Godot 实景。点图可看原尺寸。</p>
<p>游戏俯视图用相机近裁面切到天花板下方，保留正在使用的楼梯、家具、设备和人物。四楼楼梯只通往下层。游戏光照、取景和参观者位置与设计稿有差异。</p>
<nav><a href="index.html">三维定稿 ↗</a><a href="game-atlas.jpg">游戏地图 ↗</a>'''
for key,number,title,body,game in rows:
    html += f'<a href="#{key}">{number}</a>'
html += '</nav>'
for key,number,title,body,game in rows:
    design=key+'.png'
    if not (out/design).exists():
        design=publish(plates/(key+'.png'),'design-'+key)
    native=publish(shots/(game+'.png'),'game-'+game)
    html+=f'<section id="{key}"><h2><b>{number}</b>{title}</h2><p>{body}</p><div class="pair">'
    html+=figure(design,'设计稿 · '+('四层分解' if key=='split' else title))+figure(native,'游戏实景 · '+title)+'</div>'
    if key in details:
        level=int(number)
        original=publish(plates/f'f{level-1}.png',f'design-plan{level}')
        actual=publish(shots/f'plan{level}.png',f'game-plan{level}')
        html+='<div class="pair">'+figure(original,'设计稿 · 整层布局')+figure(actual,'游戏俯视剖面 · 上北下南')+'</div>'
        html+='<div class="pair">'
        for image,caption in details[key]:
            html+=figure(publish(shots/(image+'.png'),'game-'+image),'实景近看 · '+caption)
        html+='</div>'
    html+='</section>'
html+='''<section><h2>馆内与周边</h2><p>在地图选择四条檐带标记即可定位南门。由一楼往里走，左侧是电梯，右侧是楼梯。南港大道对面原馆的 342 平方米地块现为中央医院西翼。</p><div class="pair">'''
for k,title in [('stair','通往二楼的折返梯'),('studio','四楼设计师与资料架'),('lobby','门廊与展厅之间的视线'),('atlas','地图中的展馆南门与医院西翼')]:
    html+=figure('game-'+k+'.jpg',title)
(out/'implementation.html').write_text(html+'</div></section></main></html>')
