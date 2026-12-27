// 跨层挑战、地图和泥脚印都按同一组商场判定。
function isMallHub(b){
  return !!b&&(!!b.complex||b.kind==='mall'&&b.floorCount>=4&&(b.district==='commercial'||b.district==='cape-strand'));
}

const DistrictChallenges=[
  ['old','老城 · 尾巴差一点','让追来的猫滑倒，再钻进鼠洞'],
  ['mall','商场 · 跨层作案','同一商场两层各翻出食物并闯祸，再离开'],
  ['rail','轨交 · 差一站','带猫上车，换站下车后甩开它'],
  ['site','南港 · 开工了','操作机械，让它引发连续物损'],
  ['airport','白帆 · 行李先走','用行李车撞坏设施，再进客舱就座'],
  ['crash','白帆 · 鼠机失控','在 T1 和客机找齐飞行笔记，自己飞上天，再捣乱'],
  ['plant','核电站 · 毁掉整个城市','咬断 01 号冷却线并咬破 02 号冷却管，糊住叶轮引开值班员，再短路主控踩下红钮逃出南门'],
  ['shipwreck','帆影 · 同舟共沉','乘上潮声号，在甲板闯祸引开船员，再溜进驾驶室捣乱'],
  ['commercial','骑楼 · 巨幕首映','在骑楼影院或露天银幕投出巨幕鼠影，并在夜市引发 3 人连环中招'],
  ['west','西关 · 社区公敌','用菜园洒水器淋湿追兵或猫，搅乱 1 场社区奇遇，再钻进西关鼠洞'],
  ['downtown','新城 · 黄金时段','抢镜电视台直播车、在雕塑台完成当代艺术，并搅乱 1 场 CBD 奇遇'],
  ['banyan','榕荫 · 棋王退场','搅乱 1 场榕荫奇遇、用篮球砸中猫或追兵，并引爆 1 次面粉袋白雾'],
  ['mirror','镜湖 · 文明游园','冒充 1 次博物馆化石、用医院推床或喷泉整蛊追兵/猫，并搅乱 1 场镜湖奇遇'],
  ['industrial','南港 · 质检合格','用传送带或电磁吸盘整蛊追兵/猫、拧爆 1 次冷库急冻阀，并搅乱 1 场工业区奇遇'],
  ['waterfront','东埠 · 鲜味风暴','解放 1 次活鱼缸、拉响远洋雾笛或香槟救生圈整蛊追兵/猫，并搅乱 1 场东埠奇遇'],
  ['village','鹭湾 · 渔村霸主','敲响鹭湾戏台大锣、用大渔网或盐山雪崩整蛊追兵/猫，并搅乱 1 场渔村奇遇'],
  ['cape','清岬 · 珍稀物种','完成观鸟站一级保护水鼠伪装、启动海洋研究院十级造浪池，并搅乱 1 场湿地奇遇'],
  ['strand','望潮 · 荒诞假期','用灯塔发报机发假 SOS、用黑胶大转盘甩飞追兵/猫，并搅乱 1 场望潮奇遇'],
  ['sailNorth','白帆北 · 实习船长','放飞北角灯塔探空气球、启动救生艇滑坡或踢翻钓鱼佬鱼桶，并搅乱 1 场白帆北奇遇'],
  ['sailCity','白帆中心 · 阳春白雪','启动帆船会馆 12 级测风风机、用布谷鸟花钟或指挥台整蛊追兵/猫，并搅乱 1 场白帆中心奇遇']
];

// 顺序决定还缺多项时先提示哪一项。只有西关钻洞必须最后完成。
const DistrictGoals={
  commercial:[
    {key:'commercialCinema',hint:'去星光影城或露天影院投出巨幕鼠影'},
    {key:'commercialChain',hint:'去夜市引发 3 人连环中招',count:3}
  ],
  west:[
    {key:'westSoak',hint:'用菜园洒水器淋湿追兵或猫'},
    {key:'westEvent',hint:'再搅乱 1 场社区奇遇'},
    {key:'westHole',hint:'钻进西关鼠洞脱身',last:true}
  ],
  downtown:[
    {key:'downtownLive',hint:'去直播车抢镜'},
    {key:'downtownArt',hint:'去雕塑台完成当代艺术'},
    {key:'downtownEvent',hint:'再去搅乱 1 场 CBD 奇遇'}
  ],
  banyan:[
    {key:'banyanDunk',hint:'去篮球场砸中猫或追兵'},
    {key:'banyanFlour',hint:'去街铺引爆面粉袋'},
    {key:'banyanEvent',hint:'再去搅乱 1 场榕荫奇遇'}
  ],
  mirror:[
    {key:'mirrorFossil',hint:'在潮湾自然博物馆北门外的展台冒充化石'},
    {key:'mirrorTrick',hint:'用医院推床或音乐喷泉整蛊猫/追兵',after:{mirrorEvent:'用推床或喷泉整蛊追兵/猫'}},
    {key:'mirrorEvent',hint:'再去搅乱 1 场镜湖奇遇'}
  ],
  industrial:[
    {key:'indDevice',hint:'用传送带或电磁吸盘整蛊猫/追兵'},
    {key:'indCryo',hint:'去冷库拧爆急冻阀'},
    {key:'indEvent',hint:'再去搅乱 1 场工业区奇遇'}
  ],
  waterfront:[
    {key:'wfTank',hint:'去鱼市解放活鱼缸'},
    {key:'wfHorn',hint:'拉响远洋雾笛或用香槟救生圈'},
    {key:'wfEvent',hint:'再去搅乱 1 场东埠奇遇'}
  ],
  village:[
    {key:'villageGong',hint:'去鹭湾戏台敲响大锣'},
    {key:'villageTrap',hint:'用大渔网或盐山雪崩整蛊追兵/猫'},
    {key:'villageEvent',hint:'再去搅乱 1 场渔村奇遇'}
  ],
  cape:[
    {key:'capeBird',hint:'去观鸟站伪装保护水鼠'},
    {key:'capeWave',hint:'去海洋研究院启动十级造浪池'},
    {key:'capeEvent',hint:'再去搅乱 1 场湿地奇遇'}
  ],
  strand:[
    {key:'strandMorse',hint:'去青岬灯塔发假 SOS 广播'},
    {key:'strandVinyl',hint:'去潮声唱片用黑胶转盘甩飞追兵/猫'},
    {key:'strandEvent',hint:'再去搅乱 1 场望潮奇遇'}
  ],
  sailNorth:[
    {key:'sailNorthBalloon',hint:'去北角灯塔放飞气象气球'},
    {key:'sailNorthTrick',hint:'去船长之家放救生艇或踢翻钓鱼桶'},
    {key:'sailNorthEvent',hint:'再去搅乱 1 场白帆北奇遇'}
  ],
  sailCity:[
    {key:'sailCityWind',hint:'去帆船会馆启动 12 级测风风机'},
    {key:'sailCityTrick',hint:'用布谷鸟花钟或交响指挥台整蛊追兵/猫'},
    {key:'sailCityEvent',hint:'再去搅乱 1 场白帆中心奇遇'}
  ],
};
const ChallengeDistricts={
  'commercial':'commercial',
  'residential-west':'west',
  'downtown':'downtown',
  'residential-mid':'banyan',
  'civic-park':'mirror',
  'industrial':'industrial',
  'waterfront':'waterfront',
  'cape-village':'village',
  'cape-park':'cape',
  'cape-strand':'strand',
  'sail-north':'sailNorth',
  'sail-city':'sailCity'
};
