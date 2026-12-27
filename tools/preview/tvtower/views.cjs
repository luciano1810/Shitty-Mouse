const {tip,deck,tea,roof}=require('./levels.cjs')
// Orthographic cameras use [x,y,z,azimuth,elevation,height,minWidth].
// Interior walks use [eye xyz, target xyz, vertical fov].
module.exports=(studio,sky,skyline)=>{
 const base='lobby news studio live edit base',top='deck lookout cafe tea pod roof terrace mast'
 const whole=base+' shaft '+top,all='site rail '+whole
 return {
  home:{label:'塔身全景',tag:tip+' m',title:'中央电视塔',desc:'浅银灰色塔身从玻璃塔座向上收腰，光滑的曲面在双层环窗下方展开。细长的发射天线从露天平台中央升起，塔尖高 '+tip+' 米。',show:all,env:1,
   cam:[0,tip/2-2,0,.96,.188,tip+22,85],pins:[['塔尖 '+tip+' m',0,tip,0],['观景环廊 '+deck+' m',8,deck,0],['新闻演播中心',8,9,3]]},
  compare:{label:'全城比高',tag:'同一比例',title:'在现有天际线之上',desc:'全城 '+skyline.count.toLocaleString('en-US')+' 条建筑记录中，原先最高的环贸中心连同塔冠和天线约 '+skyline.buildings[0].top.toFixed(2)+' 米。新塔的观景廊就已高过它。此图将地标移到同一基线，灰蓝色楼体为简化示意。',show:whole+' heights',cam:[-53,tip/2,0,0,0,tip+35,177]},
  site:{label:'地块与交通',tag:'总平面',title:'守住原来的地界',desc:'橙线是原塔 20 × 22 米的地界。剧院巷西侧的 13 路站台距东门约 10 米。周围建筑、南侧咖啡座和海湾线高架都保留。此处收起塔身，露出首层。',show:'site rail lobby outline',env:2,cam:[-6,0,-3,0,1.569,79,89],pins:[['13 路',11,1,-10],['东门',10,.3,-.5],['都会广场',-28,22,-19],['北辰保险',-1,19,-24],['R 海湾线',-12,12,24],['银座酒店',29,26,-6]]},
  street:{label:'剧院巷入口',tag:'东侧',title:'椭圆形的街角大厅',desc:'通透的玻璃幕墙环绕三层椭圆塔座，纤细的银色横框沿楼层延伸。东门略向内退，门外是原有的公交站，沿剧院巷向南可到街边咖啡座。',show:all,env:1,cam:[0,10,0,1.08,.32,34,39],pins:[['东门',9.8,3,-.5],['咖啡座',1,.5,14],['13 路',11,1,-10]]},
  plans:{label:'塔座平面',tag:'1—3F',title:'三层椭圆平面',desc:'从左到右依次是接待大厅、新闻部和剪辑室。首层两组长椅顺着幕墙弯曲，二层将摄像机和导播席布置在北侧，三层剪辑桌沿外窗排成四组。三层共用同一组客梯和楼梯。',show:'lobby news studio live edit',cam:[0,0,0,0,1.569,31,73],pins:[['1F 大厅',-24,2,-11],['2F 新闻部',0,2,-11],['3F 剪辑室',24,2,-11]]},
  lobby:{label:'到达大厅',tag:'1F',title:'从镜头收藏到电梯厅',desc:'入门右转是接待台，左转绕到客梯。等候区朝向老摄像机展台。两部电梯向南开门，楼梯向东开门，各层都保留相同的方向。',show:'lobby',cam:[0,1,0,.75,.89,32,33],pins:[['接待',3,1.3,-4.9],['影像档案',-7,2,0],['客梯',0,2,3.1]]},
  studio:{label:'新闻演播厅',tag:'2F',title:'玻璃两侧的直播现场',desc:'主播与摄像组在东北角录制节目，隔着玻璃就是导播席。南侧留给采编和轮班休息。导播台控制的是远处广场上的 12 米大屏。',show:'news studio live',close:studio.camera,cam:[0,6.4,0,3.33,1.07,29,29],pins:[['演播区',5,7,-7],['总控台',...studio.desk],['复印机',...studio.copier]]},
  play:{label:'劫持直播',tag:'试玩',title:'让头条飞满导播间',desc:'点复印机，飞出的报纸会糊住保安。再点导播台上的红键，或直接切播，看导播墙上的画面变化。',show:'news studio live',eye:studio.cameraClose||studio.camera},
  edit:{label:'后期制作',tag:'3F',title:'剪辑室的换班时间',desc:'四组剪辑台沿外窗弧线排布，素材架靠近南北两端。电梯出来是宽敞的过道，推着器材也能绕过塔芯。再往上，电梯越过中间的设备井，直达观景廊。',show:'edit',cam:[0,12.4,0,.47,.91,30,32]},
  deck:{label:'玻璃观景廊',tag:'4F',title:'在高架上方看列车',desc:deck+' 米高的观景廊沿环窗展开，三处望远镜朝向不同方向。站上东南侧的玻璃步道，低头能看见塔身的浅银灰色曲面。',show:'deck lookout',close:sky.deck,cam:[0,deck+1,0,.55,.91,23.5,24],pins:[['玻璃步道',4.55,deck+.2,5.4],['客梯',0,deck+2,3.1]]},
  tea:{label:'云端茶座',tag:'5F',title:'六张靠窗的小桌',desc:tea+' 米高的茶座沿用楼下的环窗。六张双人桌沿窗排开，客人从南侧梯厅出来就能看到座位。服务员沿内圈回到西侧吧台。',show:'cafe tea',close:sky.tea,cam:[0,tea+1,0,1.14,.81,23.6,24]},
  roof:{label:'露天平台',tag:'6F',title:'在天线座旁看全城',desc:roof+' 米高的露天平台环绕中央的锥形天线座。长椅靠近塔芯，沿外圈的金属栏杆可以绕行一周。',show:'roof terrace',cam:[0,roof+1,0,.77,.66,23.5,24]},
  mast:{label:'塔冠与天线',tag:'构造',title:'从观景窗到塔尖',desc:'银色环边勾勒出观景廊和茶座的双层环窗。露天平台中央的锥形基座托起分节天线，'+tip+' 米高的塔尖亮着一盏红灯。',show:'shaft '+top,cam:[0,tip-36,0,.89,.15,92,45],pins:[['塔尖 '+tip+' m',0,tip,0],['天线座',2,roof+8,0],['露台 '+roof+' m',7,roof,0]]},
  split:{label:'楼层拆解',tag:'轴测',title:'一根塔芯串起六层',desc:'下方三层完成采编、直播和接待，上方三层供市民观景和休息。这里省去中段长井与外壳，拉开楼板，便于逐层对照。',show:'lobby news studio live edit deck lookout cafe tea roof terrace',cam:[0,25,0,.79,.56,69,40],pins:[['6F 露台',7,50,0],['5F 茶座',7,40,0],['4F 观景廊',7,30,0],['3F 剪辑',7,20,0],['2F 新闻部',7,10,0],['1F 大厅',7,0,0]]}
 }
}
