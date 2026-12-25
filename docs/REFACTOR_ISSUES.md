# 重构复查清单

代码版本 `3c42ff9`，基准 `83dccef`。配合[实施与验收](REFACTOR_PROGRESS.md#acceptance)和[架构入口](ARCHITECTURE.md)阅读。下面按同一现象合并主对话、侧对话和验收记录。表中的代码入口均指向当前版本，旧实现已经删除的条目写明了替代入口。

**如何读这份清单**　“已确认”有实测或可直接核实的逻辑依据。“待复现”表示已收到现象或发现了具体风险，仍缺触发或排除它的证据。“样例通过”只涵盖所列场景。这里没有将潜在后果记作已经发生的故障，也没有将通过构建等同于通过游玩验收。

### 索引

- [A01–A03](#仍存在的限制) 记录 1 项代码覆盖缺口和 2 项验收限制。
- [B01–B09](#反馈涉及的场景仍须复核) 对应原现场和组合情形。[C01–C05](#静态复查发现的组合风险) 来自代码审查，尚未证实为故障。
- [D01–D04](#原版行为与约定差异) 记录原版做法、延期范围与明确变更。
- [E01–E35](#resolved) 记录已删除的重复路径与通过的样例。[F01–F10](#构建与验收过程中发现的故障) 记录运行、构建与检查本身的故障及复查结果。

同一现象可以同时有已通过的样例与尚未复核的现场，例如 E11 的装车误差和 B04 的玩家落脚。不能把表格行数当作未修复缺陷数。

## 仍存在的限制

| 编号 | 现象和影响 | 代码与证据 |
|---|---|---|
| A01 | 主线会检查目标、设备、目标所在的楼板和替代目标，尚无从所有剩余入口经楼梯、电梯、破口到交互点的完整动态连通性证明。如果目标完好但所有通路都断了，可能仍推荐前往。 | [StoryRoutes.canVisit、mainReady、copyReady、screenReady、flightPossible](../src/app/tasks/routes.js)和[中断提交](../src/app/tasks/story-kit.js)。静态确认了检查范围，未复现死局。局部塌陷、设备毁坏和替代路线已有[样例](../tools/checks/check_story_routes.js)。 |
| A02 | 三平台的运行证据不齐。Windows 包完成导出与内容检查，尚无 Windows 原生进游戏、载入场景和退出记录。 | [桌面构建](../tools/build/build_desktop.py)与[宿主](../native/desktop.cjs)。本机兼容环境未能启动便携 Node，不能凭此推断 Windows 上也有故障。 |
| A03 | 尚无独立显卡、实体手柄热拔插和长时间跨区运行的验收数据，无法确认不同驱动下的表现和长期占用。 | [运行说明](DESKTOP.md)、[输入检查](../tools/checks/check_input.js)和[房间检查](../tools/checks/check_rooms.js)。已覆盖合成输入、命令、失焦与缓存淘汰。按本轮约定未建立性能基线。 |

## 反馈涉及的场景仍须复核

下表列出在公共机制接入后仍需用原场景或组合事故检查的部分。对应的代码变化和已通过的测量见后文。

| 编号 | 现象和可能影响 | 核查位置与状态 |
|---|---|---|
| B01 | 出生屋外从草地横移到马路，草叶、纸屑和路边细节成批出现。 | [近景绘制](../src/render/environment/nearby.js)和[地表分格](../src/sim/world/surface.js)已改为逐格判定。没有同一路口、同镜头方向的连续帧对照，仍需排除可见性裁剪导致的突变。 |
| B02 | 汽车打滑时车尾或车身穿入建筑。高速旋转、墙角、斜撞、破口和多车挤压可能让画面与碰撞面分离。 | [车体扫掠](../src/sim/vehicles/contact.js)和[空间接触](../src/app/physics/contact.js)。已覆盖典型墙面与旋转样例，缺原现场速度和方向。 |
| B03 | 板车在路口看似凭空出现。视野内应延迟派车，路网拥堵也可能使车辆迟迟到不了。 | [派车和路径](../src/sim/vehicles/recovery/route.js)、[任务](../src/sim/vehicles/recovery/jobs.js)和[接入](../src/app/vehicles/recovery.js)。可通道路实机流程通过，尚未在截图路口连续转动镜头复查。 |
| B04 | 跳到板车上瞬间滑出，或拖车、残骸、乘员和附着物高低错位。 | [车辆承载](../src/app/vehicles/support.js)、[车体](../src/sim/vehicles/bodies.js)和[装车](../src/sim/vehicles/recovery/load.js)。跟车、装载坡道和锁定后有数值检查，连续急转、二次冲击、碰到驾驶室边角仍需实际游玩确认。 |
| B05 | 脱轨后车辆仿佛浮空、离开重返后残骸位置或遮挡不一致。 | [残骸安置](../src/app/vehicles/impact.js)与[高架检查](../tools/checks/check_viaduct.js)。已按车体底面复查三节车厢和重返，烟雾中心不能代替车底。多段断桥、叠车与二次爆炸未穷举。 |
| B06 | 老城区局部坍塌后栏杆、花槽、梯子、灯或家具悬空，碰撞与画面可能不同步。 | [旧城屋顶](../src/render/buildings/special/oldtown/roofs.js)、[结构](../src/sim/buildings/structure.js)、[散落物](../src/app/physics/dynamics.js)。已查跨 33 格的露台与独立屋顶梯，其他附属件、相邻格多轮坍塌及截图同机位待复查。 |
| B07 | 整楼倒塌呈整齐层叠的“蛋糕”，不同楼的外形相近。 | [废墟生成](../src/sim/buildings/ruins.js)和[装配](../src/app/buildings/ruins.js)。已有五类建筑近、中、俯视对照，接触面有实测。造型真实性和全城差异度仍需视觉确认。 |
| B08 | 地铁车内滑倒、被击飞后身体可能穿座椅、门或车壁。猫在车站被强制滑动时尤其需要核对碰撞轮廓。 | [车厢](../src/sim/npc/cabin-slip.js)、[站台](../src/sim/npc/platform-slip.js)、[站内猫](../src/sim/npc/cats/station.js)。人物样例通过。猫的滑移检查阻挡与落点，未证明在同样的姿态下可完全容纳模型。 |
| B09 | 奇遇整组突然入镜、占道或退场后遗留目标。 | [调度](../src/app/encounters/director.js)、[位置](../src/app/world/sites.js)与[占地](../src/sim/world/placement.js)。场景和抽样通过，快速转镜、边界重入及所有种子未穷举。 |

## 静态复查发现的组合风险

| 编号 | 现象和可能影响 | 核查位置与状态 |
|---|---|---|
| C01 | 猫的领地巡查范围会受全局噪声表影响。别层产生的声响有可能让本层猫更早进入搜索距离。 | [噪声累计](../src/app/npc/hearing.js)与[领地行为](../src/sim/npc/cats/territory.js)。静态确认 `G.noise > 35` 时半径增加 2。具体听觉事件已按所在面过滤，全局警觉是否也应局部化需区分玩法意图。 |
| C02 | 露天站口和街面需要共享爆炸、火势。高度相近但被楼板隔开的物体可能被选为候选。 | [targets](../src/app/damage/contacts.js)。起点高度至少 −1.2 米才跨街面和车站查找，热量与爆炸的向上查询范围分别为 1.25、3.45 米。候选不等于命中，仍需复查封闭夹层。 |
| C03 | 空港旅客正在入座、离座或通过闸机时，新增火点可能改变可落脚位置。高架猫在跳跃中途也可能失去安全落点。 | [机场旅客](../src/sim/npc/airport-passengers.js)、[高架猫](../src/sim/npc/cats/bridges.js)和[避险](../src/sim/npc/safety.js)。移动已接入公共检查，尚缺危险和动作同帧变化的完整组合。 |
| C04 | 飞机、客轮、列车的专属操作与普通交互切换时，原焦点可能已经失效，需核实提示、提交对象和取消时点一致。 | [交互注册与提交](../src/app/interact-registry.js)。普通交互会复核目标和空间。专属控制器接管输入的瞬间、长按中换层及同帧目标销毁尚未逐一复现。此前怀疑的影院坐标差异已经排除。 |
| C05 | 特殊建筑的座位、工作人员、商品、破损物和火源同时变化后再淘汰重建，可能丢失关联。 | [世界会话](../src/app/world/session.js)、[室内缓存](../src/app/world/rooms.js)与[检查](../tools/checks/check_rooms.js)。超过 12 份缓存再返场已有样例，尚未覆盖每个特殊场所和状态排列。 |

## 原版行为与约定差异

| 编号 | 现象和影响 | 证据与处理 |
|---|---|---|
| D01 | 第 9、10 章可直接进入董事会，可能绕开美术馆、坦克或导播室。§21.1 给出了章节顺序。 | [后两章](../src/content/story/chapter9_10.js)与 `83dccef:runtime/chapter9_10_sail_finale.js` 对照，原版可直达。保留旧玩法，未擅加关卡门槛。 |
| D02 | 地面巴士仍沿路找站，车上的道路编号不代表一条可乘坐的运营线路，因而不会作为固定线路提供换乘。 | [道路驾驶](../src/sim/vehicles/driving.js)、[公共交通](../src/sim/transit/)。按约定留到巴士重做。已有固定线路损毁后本局停运。 |
| D03 | 出生屋原有的外墙管道和爬管路线已撤，低矮普通楼的垂直通行方式改变。 | [旧城](../src/render/buildings/special/oldtown/)和[户型](../src/worldgen/buildings/shared/floors.js)。按要求移除旧爬管验收，保留楼梯、鼠洞与下水道。两层普通楼用楼梯，专设的换乘设施按场所布局保留。 |
| D04 | 破口、登乘和上下楼时不再自动弹出操作教学。 | [交互](../src/app/interact-registry.js)和[提示界面](../src/app/ui/notice.js)。按要求去掉“可以从墙上的破口进出”等主动提醒，保留可交互目标、结果、任务和危险提示。 |

<a id="resolved"></a>

## 已随机制统一消除的重复与已通过的样例

“已移除”表示能从调用关系确认旧路径已经删除。“通过”表示此前的问题已由相应场景重新检查。关联 B、C 项的条目仍保留前述复验边界。

| 编号 | 原现象与影响 | 当前入口和验证 |
|---|---|---|
| E01 | 城区、全城奇遇分别写猫和追兵的控制状态，效果与恢复计时不一致。全城写入的 `u.stun` 没有对应的追兵更新。 | [EventNPCs.reactions](../src/app/npc/events.js)、[PursuitRules.delay](../src/sim/pursuit/rules.js)、[追捕更新](../src/app/pursuit/update.js)。删除两套本地实现和无消费者字段，猫使用实际警觉状态，追兵使用 `slipT`。城区额外冷却仍保留。城区、追兵、坦克场景通过。 |
| E02 | 多组奇遇分开结算打断，可能在同帧重复切换状态或恢复。 | [beginDisruption](../src/app/encounters/director.js)。地铁、城区、全城只提交一次，各自保留原计时。城区和喜剧场景通过。 |
| E03 | 机场职员拦截时绕过主动避火。旅客步行和入座只看目标点，可能走进危险处。 | [避险](../src/app/npc/avoidance.js)、[旅客](../src/sim/npc/airport-passengers.js)、[落脚](../src/app/world/safety.js)。跳过拦截者的分支已移除，步行与入座使用实际位移检查。机场专项通过，另见 C03。 |
| E04 | 高架猫追逐、撤退和不同空间的污迹反应分开处理，容易漏掉火场或断口。 | [高架行为](../src/sim/npc/cats/bridges.js)和[猫滑倒](../src/app/npc/cat-slips.js)。追逐与回撤共用避险和落脚，四处分散的污迹判定已合并。猫和滑倒专项通过，另见 B08、C03。 |
| E05 | 行人、猫、巡逻者和短距离反应自行寻路，部分路径未应用同一安全条件。找食物、接近玩家、清扫、躲雨各写转向或重选路点。 | [NpcSafety](../src/app/npc/safety.js)、[步行](../src/sim/npc/movement.js)与[任务](../src/app/npc/tasks.js)。共享路线约束、转向和实际落点，保留各自的距离、速度与取消条件。坦克仍按车体尺寸规划。Final9、Final10 对应专项通过。 |
| E06 | 没有 `deckY` 的食物绕过高差限制，可能隔层拾取。 | [canPickUpFood](../src/app/items/search.js)与[每帧拾取](../src/app/update.js)。玩家与 NPC 按实际支撑高度判断，不再以字段缺失放行。[屋顶检查](../tools/checks/check_roofs.js)通过。 |
| E07 | 只看平面距离会让火、污迹、爆炸或任务行为隔层生效。旧车撞墙和区域冲击也有重复入口。 | [接触](../src/app/damage/contacts.js)、[火场](../src/sim/damage/fire.js)与[物体脚底](../src/sim/physics/actors.js)。删去 `carSmashAt`、`smashImpact` 和 `skipLegacy` 旧分流，按空间、承载高度和实际目标收集。上下层样例通过，另见 C02。 |
| E08 | 外卖车停住、骑手脱离后缺少恢复路径，或车已毁、车在火中和坑内仍去复骑。 | [日常车流](../src/app/vehicles/delivery.js)、[车辆](../src/sim/vehicles/delivery.js)和[骑手](../src/app/npc/delivery.js)。独立于奇遇，原骑手安全返回、扶正、复骑，损毁或已回收终止。三辆车 1,210 帧各行驶 169.75、102.16、23.82 米，危险区和清场样例通过。 |
| E09 | 巡游车可能被剧情和车流当作两辆车，乘员位置脱离碰撞后的车体。 | [乘员](../src/sim/vehicles/passengers.js)与[车流](../src/app/vehicles/traffic.js)。同一车辆由事故系统接手，按最终姿态更新。车辆与章节场景通过。 |
| E10 | 拖车工人离场后绘制仍遍历 `j.cars`，触发截图里的 `tideTick TypeError`。 | [救援绘制](../src/render/vehicles/recovery.js)与[任务](../src/sim/vehicles/recovery/jobs.js)。工人与任务生命周期分开，装载中断、恢复和离场通过。 |
| E11 | 板车曾下陷约 73 厘米，残骸装车时浮空，玩家与附着物未同步。 | [车辆支撑](../src/sim/vehicles/support.js)、[承载](../src/app/vehicles/support.js)、[救援检查](../tools/checks/check_recovery.js)。支撑点和载荷姿态统一。样例通过容差检查，轮胎 2 毫米、坡面 4 毫米、拖运 1 厘米、锁定后 4 毫米。另见 B04。 |
| E12 | 板车无法作为普通车辆被选中，不能咬刹车线或油箱。刹车线断裂后会随普通滑移倒计时恢复。 | [板车](../src/sim/vehicles/recovery/flatbed.js)、[破坏](../src/app/vehicles/sabotage.js)、[车流](../src/app/vehicles/traffic.js)。在车辆名册登记同一车体，停车时断线状态保留，达到触发条件后 `brakeFailed` 持续生效，直到损毁或退场。多轮滑移、油箱受损、退场和站乘 145 帧样例通过。 |
| E13 | 车身旋转时原接触检查可能漏掉车尾，救援车的出生点也可能靠近镜头。 | [车体扫掠](../src/sim/vehicles/contact.js)按平移和旋转分步，[派车](../src/sim/vehicles/recovery/route.js)按车辆可见范围、6 米近区和占地筛选，受阻重试。车辆检查和救援 53 项通过，另见 B02、B03。 |
| E14 | 脱轨车厢落地和重返时可能使用不同位置。 | [restingTrains](../src/app/vehicles/impact.js)与[高架检查](../tools/checks/check_viaduct.js)。三节车厢核对接触、可见性、离开重返和新局清理，抽测车底与路面间隙小于 8 毫米。另见 B05。 |
| E15 | 第 7、9、10 章仍推荐已停运红线，机场站曾错误提示红线直达。 | [导乘](../src/app/transit/rail/guide.js)、[档案](../src/content/story/journal.js)与[章节](../src/content/story/chapter9_10.js)共享运营图。红线出发须在帆影汇换机场快线。单线停运、维修不复运、地面抵达、旅客处置和新局恢复有检查。 |
| E16 | 部分室内目标只看整栋楼。局部损毁后可能仍指向毁坏设备，或忽略可用替代项。 | [目标判断](../src/app/tasks/routes.js)和[场景检查](../tools/checks/check_story_routes.js)。财务室可用复印机，广播塔仍需总控台，第四章三选二，第五章可走地面。破坏放映机可触发原剧情，银幕损毁会找其他场地。无可选项时本局中断，允许自由探索。剩余边界见 A01。 |
| E17 | 高额事故新闻提前跳章、楼上标记重复加高、后半程最高章节未写入，影响任务与档案。 | [章节装配](../src/app/tasks/stages.js)、[舞台](../src/app/tasks/story-kit.js)与[任务档案](../src/content/story/journal.js)。一次提交完成状态，四组章节共用室内装配。连续主线 95 项通过。另见 D01。 |
| E18 | 模型重建后帆影汇玻璃会重现，新湾城柜台或 T1 座椅可能丢失人员关联。 | [房间恢复](../src/app/world/rooms.js)和[房间专项](../tools/checks/check_rooms.js)。按本局身份和家具编号重新绑定，住宅、帆影汇、T1 淘汰重入及新湾城场景通过。另见 C05。 |
| E19 | 首次进入未预览楼层，电梯装配和交互注册可能早于井道或控制器初始化。 | [楼层生成](../src/worldgen/buildings/shared/floors.js)、[交互](../src/app/interact-registry.js)。改正初始化顺序，全城初始户型和新湾城 395 项通过。此处为完好户型，不能据此排除 A01。 |
| E20 | 旧城栏杆、梯子和陈设未按所在断面受力，失去支撑后仍显示或阻挡通行。 | [保留区段](../src/app/buildings/oldtown.js)、[屋顶通行](../src/app/player/roofs.js)与[分段检查](../tools/checks/check_sections.js)。合批和独立构件读取同一支撑记录。保留侧、掉落侧、梯子、花槽、碰撞和重开样例通过。另见 B06。 |
| E21 | 完整楼板等间距压叠，废墟视觉坡面与脚下高度容易脱节。 | [废墟](../src/sim/buildings/ruins.js)和[专项](../tools/checks/check_ruins.js)。按倒塌方向、建筑样式和尺寸拆分，三角面与射线接触样例相差小于 1 毫米。另见 B07。 |
| E22 | 近景地表细节随玩家所在室内外状态整体开关。 | [逐格地表](../src/sim/world/surface.js)与[绘制](../src/render/environment/nearby.js)。原整批开关已移除，按采样格判定，原镜头待核对，见 B01。 |
| E23 | 断桥曾用缺失的起点和长度推算断口，灯面和车流相位分开，路口让行重复判定。 | [桥梁](../src/app/roads/bridges.js)、[相位](../src/sim/roads/signals.js)与[路权](../src/sim/roads/intersections.js)。按真实里程破坏，灯和车流共用相位与路权。高架、街区、车辆检查通过。 |
| E24 | 汽水泡沫缺回调、巡游车香蕉陷阱缺半径，可能让范围效果报错或计量失效。 | [污迹处理](../src/app/damage/stains.js)和[接触目标](../src/app/damage/contacts.js)。接回统一目标查询和污迹登记，喷射、章节、喜剧专项通过。 |
| E25 | 旧奇遇在靠近玩家时才布置，缺少整组占地与最近视野检查。 | [调度](../src/app/encounters/director.js)、[占地](../src/sim/world/placement.js)。室外、室内分别有 4 秒和 6 秒等待期，复查最近 1.6 秒镜头。40 组路侧场景和 7 组并线车通过，另见 B09。 |
| E26 | 部分中文新闻屏缺字，手柄提示混用档案键与地图键。 | [共享字形](../ui/typefaces.gd)、[新闻](../ui/news_art.gd)与[目标栏](../ui/tracker.gd)。地图用 Back，档案用 Y。界面、新闻屏和旅程检查通过，实体手柄见 A03。 |
| E27 | 新湾城登车时站猫读取旧车厢坐标，追逐轨迹错位。 | [站猫](../src/sim/npc/cats/station.js)与[列车](../src/sim/vehicles/train.js)共用车体变换。新湾城 395 项及乘客、车辆、奇遇复查通过。车厢内滑动另见 B08。 |
| E28 | 炮弹或脱轨车厢的震荡与爆炸分开触发，可能重复施力。 | [车厢冲击](../src/app/vehicles/impact.js)和[坦克](../src/app/vehicles/pursuit-tank.js)。一次物理冲击携带该来源的半径，表现单独消费。坦克和高架专项通过。 |
| E29 | 建筑被清空后，后续街区物件还能刷回受损格内。 | [SpawnSites.disrupted](../src/app/world/sites.js)排除受损地块，覆盖街区生成与现场选点。区域复查通过。 |
| E30 | 移动中的办公椅脱离合批后遭破坏，碎片或回收时可能使用完好的原实例。 | [恶作剧道具](../src/app/encounters/pranks.js)与[分段检查](../tools/checks/check_sections.js)。移动实体保留受损归属，只将完好物归还实例。破坏和分段复查通过。 |
| E31 | 固定输入下原版重开曾带入 50 元定损，影响新局结算。 | [本局初始化](../src/app/world/round.js)、[理赔记录](../src/app/records/claims.js)。回放重开归零，跨局档案和最近 12 笔记录另验。 |
| E32 | 帆影汇码头缺接触，机场机坪检查没有从真实入口触发，可能掩盖场景更新失败。 | [帆影汇](../src/app/marina/marina.js)与[实机检查](../tools/checks/gameplay_checks.js)。`414e914` 后码头、机场和实际登机流程通过。 |
| E33 | 外卖车离开铺装路面时支撑高度回零，侧倾后骑手手掌和车把错位。 | [配送车辆](../src/sim/vehicles/delivery.js)和[骑手](../src/app/npc/delivery.js)。以车身局部座位和车轮支撑为准，A4d 复骑、近景 76 项、救援 53 项通过。 |
| E34 | 街景拆分后远景楼体光照引用错误，室内外街景更新次序不一致。 | [街景帧](../src/app/scene/frame.js)与[远景](../src/render/buildings/standard/skyline.js)。`81e5dda` 后固定输入与实际街景检查通过，工业区沿用原有细节距离。 |
| E35 | 多车事故和车队奇遇中，整组处理会使单辆残骸失去独立装车位置。 | [回收作业](../src/sim/vehicles/recovery/jobs.js)。共用灭火和疏散，一次只装一辆，剩余车辆排队。洒水车、环卫车和三辆婚车分别核对装载位置。 |

## 构建与验收过程中发现的故障

| 编号 | 现象与影响 | 验证结果 |
|---|---|---|
| F01 | 原版 macOS 包缺菜单音乐，主场景预载失败。离线地契生成在白帆西站中断。 | [macOS 构建](../tools/build/build_macos.sh)与[生成工具](../tools/)。导出清单含关联资源，Final10 进游戏通过。离线规划复查通过，未改变线上地契。 |
| F02 | 迁移中巡逻者局部函数和注入的移动函数同名，启动后递归，导致回放与主线失败。 | [巡逻移动](../src/sim/npc/patrol.js)。Final7 暴露，`9127ac6` 分离名称，Final8 至 Final10 的启动与主线通过。 |
| F03 | 分段检查仍调用废弃入口，送餐机器人检查用缺尺寸和高度的假车，不能验证新接触机制。 | [分段](../tools/checks/check_sections.js)使用实际命中点，[城区](../tools/checks/check_districts.js)用真实车流入口。Final8 两项失败，Final9 复查通过。没有恢复旧接口。 |
| F04 | 实机救援检查选择不连通道路并冻结车流，未等到工人就跳过了另一项车轮和车门刚体检查。 | [interruptedLoad 和 roadDamage](../tools/checks/gameplay_checks.js)。选择可通路段并推进真实车流，独立执行车损断言。Final8 失败后 Final9 通过 53 项。原路口仍见 B03。 |
| F05 | Linux 包到达 `Release PASS` 之后卸载扩展崩溃，退出码 139。 | [扩展与构建说明](DESKTOP.md)。`c5ca972` 恢复 C++ 析构登记和卸载顺序。Final10 核对压缩包 20 个文件后，在 Ubuntu 24.04.4 ARM64 虚拟机经 QEMU x86-64 无头运行发布包，进入游戏并正常退出，退出码 0。未验证原生显卡呈现。 |
| F06 | 旧验收曾使用已删除路网接口、整表替换 NPC、假设水平座位与固定起火时刻，或只数断口而不校验位置。 | [实施记录](REFACTOR_PROGRESS.md)保留各批次失败与复查。改用实际名册、车体局部坐标、延时起火和桥面里程。废弃的爬管用例按要求删除。 |
| F07 | 原高架规划依赖玩家，离线检查早停，补齐后又暴露新湾城几何与统计缺项，老城独立加载及户型图输出曾失效。 | [规划检查](../tools/checks/verify_plans.cjs)。Final4 按 1,107 栋、3,757 层和 6,404 个落脚点完成，堵门与几何错误均为 0。 |
| F08 | 原版综合、档案、救援、撞机、喷射和海岛检查包含失效按键、触发时序、航迹、登机队列和取样位置。 | [原始计数与逐批记录](REFACTOR_PROGRESS.md)保留失败数，重叠断言不折算为独立故障。主流程 656、档案 239、救援 53、撞机 182、喷射 28、登乘 170、海岸与海面 334 项分别通过。 |
| F09 | 旧巡逻和坦克断言要求人物留在火里，清扫者起点可能已在随机滑倒半径内。旧奇遇检查替换全员，外卖长回放还引用已删路网接口。 | [专项检查](../tools/checks/)。按实际避险、半径、现有名册和现行路网复验。新湾城曾只产出部分截图，该次未计通过，后续完整复查通过。 |
| F10 | 回放一度因提取函数后缩进变化漏记工地。图形资源消耗随机数，移除出生屋管道还会改变候选格，不能直接推断原版与现版每一步随机结果相同。 | [回放](../tools/checks/replay.cjs)与[随机序列说明](REFACTOR_PROGRESS.md#固定输入和随机序列)。按源文件定位更新入口。保留原始轨迹，开启 `--game-rng` 时使用对应出生屋的对照数据。 |
