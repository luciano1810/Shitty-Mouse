const DistrictEvents={
  oldtown:[
    {id:'hygiene_award',title:'居委会卫生流动红旗评比',label:'搞砸流动红旗评比',kinds:['plaza','pocketpark','courtyard'],
      spawnToast:'附近街头正在进行「卫生流动红旗评比」！'},
    {id:'steamer_stall',title:'老街早点蒸笼开锅',label:'顶翻早点蒸笼',kinds:['plaza','market','pocketpark'],
      spawnToast:'附近飘来包子香！「早点蒸笼车」开锅了'},
    {id:'quilt_line',title:'大爷晒被子 / 晾衣竿',label:'咬断晾衣竿绳',kinds:['courtyard','setbackgarden','pocketpark'],
      spawnToast:'巷口大爷刚晾出「大花被子与咸鱼」'}
  ],
  commercial:[
    {id:'inflatable_cat',title:'商铺开业充气招财猫',label:'咬破招财猫鼓风机',kinds:['plaza','market','nightmarket'],
      spawnToast:'前边商铺开业摆出「巨型充气招财猫」！'},
    {id:'nightmarket_tasting',title:'夜市免费试吃长龙',label:'掀翻夜市辣椒台',kinds:['nightmarket','market','tempmarket','plaza'],
      spawnToast:'夜市「免费试吃摊」正排着长队！'},
    {id:'street_busker',title:'骑楼霓虹街舞快闪',label:'把音箱切到鼠叫电音',kinds:['plaza','nightmarket','cafe'],
      spawnToast:'骑楼街口正举行「霓虹街舞快闪」围观中！'}
  ],
  'residential-west':[
    {id:'square_dance',title:'广场舞音响车巡演',label:'把音响拧到 2 倍速',kinds:['pocketpark','courtyard','playground'],
      spawnToast:'小区公园响起「广场舞音响车」！'},
    {id:'dog_leash_tangle',propType:null,title:'遛狗公园牵引绳相逢',label:'从两狗之间穿插绕圈',kinds:['dogpark','pocketpark','courtyard'],
      spawnToast:'前边两位遛狗人正牵着狗狭路相逢！'},
    {id:'matchmaking_corner',title:'小区相亲角简历摊',label:'掀翻相亲角雨伞',kinds:['courtyard','pocketpark','setbackgarden'],
      spawnToast:'小区院里支起了「相亲角简历摊」！'}
  ],
  downtown:[
    {id:'ribbon_cut',title:'大厦盛大剪彩仪式',label:'冲刺咬断剪彩红绸',kinds:['plaza','art','cafe'],
      spawnToast:'前边写字楼门口正在举行「盛大剪彩仪式」！'},
    {id:'coffee_relay',title:'早高峰冰美式竞走团',label:'绊倒冰美式竞走团',kinds:['cafe','plaza','pocketpark'],
      spawnToast:'一队白领端着叠罗汉「冰美式」快步路过！'},
    {id:'soap_bubble',title:'擦窗泡泡桶与送餐无人机',label:'踢翻泡泡桶劫持无人机',kinds:['plaza','art','pocketpark'],
      spawnToast:'广场降下「擦窗泡泡桶」与悬停送餐无人机！'}
  ],
  'residential-mid':[
    {id:'chess_disaster',title:'大榕树下象棋残局',label:'掀翻大爷象棋残局',kinds:['pocketpark','courtyard','setbackgarden'],
      spawnToast:'大榕树下两位大爷正杀到「绝世象棋残局」！'},
    {id:'school_balloons',title:'放学校门口气球小贩',label:'咬断五彩氦气球绳',kinds:['pocketpark','courtyard','playground'],
      spawnToast:'前边街口出现举满「五彩氦气球」的小贩！'},
    {id:'viaduct_top',title:'立交桥下巨型大陀螺',label:'拨歪暴走大陀螺',kinds:['pocketpark','courtyard','basketball'],
      spawnToast:'附近广场大爷正猛抽一只「巨型大陀螺」！'}
  ],
  'civic-park':[
    {id:'taichi_squad',title:'湖畔大爷太极慢动作方阵',label:'冲散太极慢动作方阵',kinds:['plaza','pocketpark','fountain','art'],
      spawnToast:'镜湖步道旁出现「大爷太极慢动作方阵」！'},
    {id:'lake_wedding',title:'镜湖畔露天婚纱摄影组',label:'冲进湖畔婚纱照抢镜',kinds:['fountain','pocketpark','plaza'],
      spawnToast:'镜湖边正在拍「浪漫露天婚纱照」！'},
    {id:'goose_patrol',propType:null,title:'镜湖霸道大白鹅巡逻队',label:'惹怒大白鹅去拧追兵',kinds:['pocketpark','plaza','fountain'],
      spawnToast:'湖边走来一队脾气暴躁的「大白鹅巡逻队」！'}
  ],
  industrial:[
    {id:'forklift_drift',title:'失控叉车倒车运货',label:'拔掉叉车液压插销',kinds:['loading','containeryard','openstorage','plaza'],
      spawnToast:'货场里一台「叉车」正顶着高叠纸箱倒车！'},
    {id:'paint_spill',title:'荧光油漆桶推车',label:'踢翻荧光彩虹油漆桶',kinds:['openstorage','loading','plaza'],
      spawnToast:'施工队推着一车开盖「荧光油漆桶」路过！'},
    {id:'blindbox_qc',propType:'crate',title:'电商巨型盲盒质检开箱',label:'咬断易碎盲盒打包带',kinds:['loading','plaza','containeryard'],
      spawnToast:'仓库外质检员正在开箱「易碎巨型盲盒」！'}
  ],
  waterfront:[
    {id:'fish_escape',title:'东埠鱼市活鱼筐卸货',label:'踢翻活鱼筐放鱼越狱',kinds:['market','plaza','dock','boardwalk','fishmarket'],
      spawnToast:'码头刚卸下三大筐活蹦乱跳的「东埠海鱼」！'},
    {id:'crab_auction',title:'海鲜拍卖会 · 帝王蟹起拍',label:'冲上台抢敲拍卖木槌',kinds:['plaza','market','courtyard','boardwalk'],
      spawnToast:'港湾集市正热闹举行「巨型帝王蟹拍卖会」！'},
    {id:'seagull_raid',propType:null,title:'海滨贪吃海鸥编队',label:'吹响海鸥抢食总攻哨',kinds:['boardwalk','dock','plaza','pocketpark'],
      spawnToast:'头顶盘旋着一队眼神贼亮的「贪吃海鸥空军」！'}
  ],
  'cape-village':[
    {id:'dried_fish',title:'渔村晒咸鱼大阵',label:'推倒晒咸鱼竹架引猫',kinds:['courtyard','pocketpark','setbackgarden'],
      spawnToast:'巷口刚支起三排香气扑鼻的「晒咸鱼大阵」！'},
    {id:'sandcastle_contest',title:'沙滩冠军沙堡大赛',label:'拆平冠军沙堡或拉屎加冕',kinds:['pocketpark','playground','courtyard'],
      spawnToast:'前边空地正举行「年度冠军沙堡大赛」！'},
    {id:'shrimp_paste',title:'虾酱铺百年老坛开坛',label:'踢翻百年虾酱老坛',kinds:['courtyard','pocketpark','setbackgarden'],
      spawnToast:'渔村巷口刚揭开三口「百年老坛虾酱」！'}
  ],
  'cape-park':[
    {id:'birdwatching_masters',title:'湿地观鸟老法师长枪短炮团',label:'冲进长焦镜头抢白鹭C位',kinds:['pocketpark','plaza','fountain','art'],
      spawnToast:'芦湾湿地边架起一排长焦大炮，正在拍优雅的「白鹭群」！'},
    {id:'wetland_sketch',title:'湿地水彩写生美术班',label:'撞翻水彩画架印鼠掌名画',kinds:['plaza','pocketpark','art'],
      spawnToast:'湿地旁一排画架正举行「水彩风景写生课」！'},
    {id:'camping_mattress',title:'湿地露营帐篷与充气床垫',label:'拔掉充气床垫气阀当火箭',kinds:['pocketpark','playground','plaza'],
      spawnToast:'草坪上支起亮黄色露营帐篷与鼓鼓的「充气大床垫」！'}
  ],
  'cape-strand':[
    {id:'cliff_meditation',title:'悬崖海景“情绪疗愈”冥想班',label:'往颂钵里捣乱破功冥想班',kinds:['plaza','cafe','pocketpark','setbackgarden'],
      spawnToast:'海堤边 5 位白袍度假客正闭眼参加「情绪疗愈冥想班」！'},
    {id:'wig_escape',title:'风车巷妖风 · 优雅绅士护假发',label:'吓跳绅士放飞金色大波浪假发',kinds:['cafe','plaza','market','nightmarket'],
      spawnToast:'海风口一位端红酒的绅士正死命按着头上的「金色大波浪假发」！'},
    {id:'tidal_selfie',title:'礁石观潮 · 作死泰坦尼克打卡团',label:'踢倒警告牌触发 4 米望潮大浪',kinds:['plaza','nightmarket','cafe','pocketpark'],
      spawnToast:'海堤边几个游客正无视警告牌摆「泰坦尼克」等大浪拍照！'}
  ],
  'sail-north':[
    {id:'rc_regatta',title:'风帆湾遥控帆船锦标赛',label:'抢搓遥控器让帆船上岸追人',kinds:['pocketpark','courtyard','setbackgarden'],
      spawnToast:'风帆湾岸边几位戴船长帽的大叔正在激烈比拼「遥控帆船赛」！'},
    {id:'kindergarten_walk',title:'白鹭幼儿园自然观察课',label:'混进萌娃队伍假装惊喜萌宠',kinds:['playground','pocketpark','courtyard'],
      spawnToast:'一群戴小黄帽的「白鹭幼儿园萌娃」推着零食车路过！'},
    {id:'windchime_alley',title:'风铃巷百串风铃打卡廊',label:'猛摇主绳引爆百串风铃魔音',kinds:['courtyard','pocketpark','setbackgarden'],
      spawnToast:'前边巷口挂起了一整排叮当作响的「百串风铃廊」！'}
  ],
  'sail-city':[
    {id:'symphony_tuba',title:'东岛音乐厅户外交响乐团',label:'钻进大号喇叭口制造极低音破音',kinds:['plaza','art','cafe','pocketpark'],
      spawnToast:'广场草坪上燕尾服交响乐团正在优雅演奏！'},
    {id:'robot_launch',title:'“绝不跌倒”防摔机器人发布会',label:'糊住防摔机器人激光雷达',kinds:['plaza','art','market'],
      spawnToast:'前边会展广场正在举办「绝不跌倒机器人发布会」！'},
    {id:'art_heist_swap',title:'海风美术馆百万名画押运',label:'把百万名画调包成鼠屁股真迹',kinds:['art','plaza','cafe'],
      spawnToast:'两名白手套保安正小心抬着一幅「金框百万名画」路过！'}
  ],
  'sail-energy':[
    {id:'zero_days_sign',title:'安全生产 3650 天庆祝横幅',label:'把安全生产 3650 天清零成 0000',kinds:['plaza'],
      spawnToast:'核电站门口正在庆祝「安全生产 3650 天」！'},
    {id:'geiger_panic',title:'核电站辐射巡检盖革计数器',label:'贴近盖革计数器触发绿光爆表',kinds:['plaza'],
      spawnToast:'院内巡检员正举着「盖革计数器」沿墙检测辐射！'}
  ],
  'sail-quay':[
    {id:'delay_lunchbox',propType:'crate',title:'航班延误五小时免费盒饭车',label:'撞翻航空免费盒饭车引发哄抢',kinds:['plaza','courtyard','market'],
      spawnToast:'广场排起长队领取「晚点五小时免费航空盒饭」！'},
    {id:'vip_honor_guard',title:'豪华游轮 VIP 红毯仪仗欢送队',label:'走上红毯冒充神秘 VIP 受敬礼',kinds:['plaza','boardwalk','dock','pocketpark'],
      spawnToast:'帆影汇滨海广场列起「豪华游轮 VIP 红毯仪仗队」！'}
  ]
};
