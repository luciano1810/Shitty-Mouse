# 架构与代码入口

按要改的行为找入口。旧文件的去向和每阶段的验证结果分别见[重构方案](REFACTOR_PLAN.md)与[实施记录](REFACTOR_PROGRESS.md)。已知限制、重现条件及实测边界见[重构复查清单](REFACTOR_ISSUES.md)。

## 一帧从哪里来

1. [Godot 主场景](../runtime/main.gd)通过 TideRuntime 加载 [scripts.lst](../runtime/scripts.lst)。[平台引导脚本](../src/core/platform.js)先执行，宿主注入偏好、设备与窗口数据后再执行余下脚本。macOS 走 [JavaScriptCore](../native/tide.cpp)，便携宿主走 [Node](../native/desktop.cjs)。
2. [会话入口](../src/app/session.js)的 `tideBoot` 读取设置，`tideTick` 依次处理计时器和[输入命令](../src/app/controls.js)。`start_world`、`start_ai` 和 `again` 复用[开局流程](../src/app/world/round.js)。旧档和跨局记录从 [records](../src/app/records/) 查找。
3. [更新顺序](../src/app/update.js)在装配层定义。[模拟时钟](../src/sim/frame.js)接收截断到 0 至 0.033 秒的时间步。命中顿帧将模拟时间乘以 0.04，动作冷却仍读原时间步。暂停下的重绘用零步长。
4. [场景帧](../src/app/scene/frame.js)调用 [SceneSubmit](../src/render/submit.js) 提交画面。会话更新音频，再从 [HUD](../src/app/hud.js) 与[地图](../src/app/ui/atlas.js)等接口取快照。[Godot UI](../ui/)消费快照。操作按键来自实际可交互目标，破墙、开局、屋顶、电梯、乘车都不会自动弹出操作教学。

### 渲染资源归谁释放

[几何与实例](../src/render/submit/buffers.js)和[材质与纹理](../src/render/submit/materials.js)各自持有上传记录。共享网格、材质或贴图仍有引用时，离开房间、镜头裁剪和切换细节级别都不会注销它。最后一个引用消失并被脚本引擎回收后，[SceneSubmit](../src/render/submit.js) 先提交当帧可见列表，再批量发送已回收记录的类型与编号。[原生场景](../native/tide.cpp) 的 `Scene::retire` 按类型清表，同时释放相应的实例、阴影、骨骼和批次。回收时机取决于脚本垃圾收集，不能假设退房当帧显存就会下降。游戏的损毁记录与房间状态仍由世界管理系统持有。

### 创建场景时复用哪些资源

- [网格装配](../src/render/kit.js)从同一组连续顶点计算包围盒和球心，半径取距盒心最远的实际顶点。[物件登记](../src/render/part-geometry.js)只读每个归属区间的视图，保存数值边界。损毁与修复沿用原合批缓冲。
- [渲染预热](../src/render/submit/pipelines.js)与原生材质分档对应。新增会在破坏时才出现的材质组合时，同时核对开口裁切、光照、双面、透明、图集与顶点布局。在加载界面预热已知高开销的组合。
- [楼层入口](../src/app/world/floors.js)先取出 T1 或帆影汇的在场预览，再重置车站。步行与直接切入同层都接手原房间，只有实际跨门才保留位置。切到不同楼层时，预览交回 [CityRooms](../src/app/world/rooms.js)，由它决定缓存或丢弃。预览和当前楼层不能同时持有同一层的两份模型。

### 移动和渲染中复用哪些计算

- [动态物件](../src/render/part-geometry.js)与破坏查询共用 [PartIndex](../src/worldgen/parts.js)。碰撞和室内承载都从 `solidsAt` 取附近的组，再逐子件判断。索引覆盖所有接触范围，候选顺序与登记顺序一致。查询结果只在下一次探针开始前有效。
- [路面高度](../src/worldgen/roads/surface.js)仍按原三角面插值。局部查询横跨多个空间格时，每个三角面仅在查询框与其包围框相交的第一格进入候选集。[街道车辆与板车](../src/app/roads/participants.js)先做相对扫掠，再对平面相交的角色核对所属高度层。
- [高架路径](../src/worldgen/roads/lanes.js)在生成时记录每一段的方向。[车流](../src/sim/vehicles/step.js)按原车池顺序收集环线车和路口邻车。[独立车辆](../src/sim/vehicles/bodies.js)的实心截面随实际位置、朝向、纵坡和侧倾更新。
- [绿化细节](../src/render/green.js)按成品包围球分桶，离开的桶也更新一次。[实例投影](../src/render/submit/lod.js)中，静态批次的世界包围球属于模型，实例矩阵版本、父级矩阵或局部包围球变化时重算。相机、遮挡、细节等级和投影阴影仍按当前帧计算。

复测条件与证据见[本机性能对照](PERFORMANCE.md)。

## 状态归属

| 要改的行为 | 先读这里 | 交接条件 |
|---|---|---|
| 街区与换层 | [WorldManager](../src/app/world/session.js)、[CityRooms](../src/app/world/rooms.js) | 进入室内时街道状态和室内状态分开保存。角色、物品和本局损毁独立于 12 份离场模型及导航格缓存。`MAP[0]` 指向当前空间，取室外数据用 `MAP.ground` |
| 建筑与户型 | [BuildingCatalog](../src/worldgen/buildings/catalog.js)、[FloorPlans](../src/worldgen/buildings/shared/floors.js) | 每个 ID 只登记一种生产方式。普通楼走 [standard](../src/worldgen/buildings/standard/)，老城区、新湾城、帆影汇、机场等走 [special](../src/worldgen/buildings/special/)。图纸按楼层记录缓存 90 份。本局改动不能写回图纸 |
| 建筑首帧显示 | [分档](../src/render/submit/lod.js)、[绘制提交](../src/render/submit.js) | 可见的建筑主体由 `buildingShell` 标记，天际线沿用 `farLOD`。首次上传时，墙窗、街屋主体和远景各档同帧提交，装饰仍可延期。损毁、替换和室内显隐在提交前判定。 |
| 支撑与碰撞 | [RigidSupport](../src/sim/physics/support.js)、[车辆支撑](../src/sim/vehicles/support.js)、[RidingSurface](../src/app/vehicles/support.js) | 按接触面计算最终姿态后，再更新乘员、车上玩家和附着物。装载后的残骸随板面移动。牵引、坠落和回收时交还控制权 |
| 家具失去支撑 | [老城楼板](../src/app/buildings/oldtown.js)、[动态物件](../src/app/physics/dynamics.js)、[离开近场后的运动](../src/sim/physics/loose-fixture.js) | 楼板撤除时同步移除旧碰撞和搜索目标。家具按落脚位置选择承载层。近场由 Jolt 求解，离开后沿交接时的位姿和速度继续下落。尚未进入求解范围的松散物按本局时间补算下落 |
| 室内物品失去支撑 | [分层交接](../src/app/buildings/falls.js)、[楼层状态](../src/app/world/session.js)、[老城台面](../src/app/world/oldtown-view.js) | 楼板失效后，按实际断口将物件、食物和角色移到下方仍有支撑的楼层。未加载的楼层保留待接收者，若继续坍塌就向下转交。重建只接收一次，释放旧名册的占位。污迹随原表面撤掉。吊装件只随吊点撤除。老城家具移除时在其占地内重新采样台面高度 |
| 人与动物 | [名册](../src/sim/npc/roster.js)、[避险](../src/sim/npc/safety.js)、[移动](../src/sim/npc/movement.js) | 动态人口保留身份。共享火场、爆坑和落脚检查，专属行为由各角色决定。列车乘客在[乘客逻辑](../src/sim/npc/passengers.js)内切换站台和车厢，人物与站猫滑倒共用[车内边界](../src/sim/npc/cabin-slip.js)和车体局部坐标。各自模型负责贴地姿态。[乘客过道动作](../src/render/rigs/human.js)按同一倾角控制髋、膝和踝 |
| 道路车辆与外卖 | [驾驶](../src/sim/vehicles/driving.js)、[乘员](../src/sim/vehicles/passengers.js)、[外卖车](../src/app/vehicles/delivery.js)、[救援](../src/sim/vehicles/recovery/) | 外卖车属于日常车流。原骑手离车后由 NPC 更新。现场安全、车仍完好且可达时才允许走回原车。第二章只给宣传车指定出发位置、停靠点、等待时间和演出。[派车](../src/sim/vehicles/dispatch.js)按净宽选路，[车流](../src/sim/vehicles/step.js)共享邻车、行人和路口状态，独立模型经[行程](../src/app/vehicles/scripted.js)同步。断刹后释放路口占用，宣传车与普通车沿惯性滑行并检查首次接触。高架护栏按实际梁、柱和破损状态参与碰撞。断刹本身不引火，碰撞按车型和冲击强度结算。翻车后由事故与拖运接手 |
| 车辆接触与拖运 | [车体扫掠](../src/app/vehicles/traffic.js)、[残骸网格](../src/render/effects/wreck.js)、[承载](../src/sim/vehicles/recovery/load.js) | 普通车、宣传车、出租车与清障车用 `TrafficContact.travel` 在同一段上比较静态障碍与动态车身，取最早接触。派车模型沿车道回退，失控车在接触处结算事故。从压溃后的车身和饰件提取底部支点与[分段轮廓](../src/render/vehicles/footprint.js)。落脚、射线和车壳接触共用[倾斜碰撞盒](../src/sim/vehicles/support.js)。承运车转为残骸时交接承托关系，先更新下层的弹跳和倾斜，再让载荷按地表与下层截面找平，先用[分离轴](../src/sim/physics/contact.js)筛选，再由[实际接触面](../src/sim/physics/facets.js)在投影重叠处求最小抬升量。下层移开后载荷按重力下落 |
| 公共交通 | [线路与运营](../src/sim/transit/)、[导乘](../src/app/transit/rail/guide.js)、[列车](../src/sim/vehicles/train.js) | 站体归建筑，车体归载具，乘客归 NPC。站内设备复用[维修工单](../src/app/items/world.js)与[站内角色](../src/app/npc/rail-guests.js)。控制柜复位时解除对应故障，线路仍有其他故障或结构损毁时继续停运。地图、导乘和任务查询同一运营状态。[地面公交](transport/BUS_PLAN.md)在街面车池内按固定线路运营。 |
| 物品与交互 | [ItemStore](../src/sim/items/store.js)、[Interactions](../src/app/interact-registry.js)、[选中与投影](../src/app/interaction/focus.js) | 用 `register(kinds, {scan, use, priority})` 登记。候选按注册顺序探测，数值较小者优先，同分沿用先到者。提示、高亮和操作共用选中对象 |
| 奇遇 | [调度](../src/app/encounters/director.js)、[选址](../src/app/world/sites.js)、[占地](../src/sim/world/placement.js) | 切换空间或远距离移动后，室外等 4 秒，室内等 6 秒，已有现场继续运行。新现场按整组朝向、占地、视野、路面与其他占用挑选位置 |
| 主线 | [章节装配](../src/app/tasks/stages.js)、[舞台](../src/app/tasks/story-kit.js)、[可达性](../src/app/tasks/routes.js)、[章节内容](../src/content/story/) | 先读已完成条件，再检查目标楼层、设备和可替代目标。已知完成方式失效时中断本局主线。[楼内连通性](../src/sim/tasks/reachability.js)从入口、破口和当前位置搜索目标允许的操作半径。[梯口](../src/sim/buildings/structure.js)同时供玩家和任务使用，区分楼梯上下行和电梯门前的有效格。可经上层折返，也可从断口跌落。缓存按本局追捕对象的身份隔离，同局按建筑版本、物件损毁、目标和玩家所在格区分。T1 还按落客平台支撑、连廊闸机通行状态区分。覆盖边界见[清单 A01](REFACTOR_ISSUES.md)。章节变化由 [TideStory](../src/sim/tasks/story.js) 写入[跨局记录](../src/app/records/story.js) |
| 建筑受损与通行 | [结构](../src/sim/buildings/structure.js)、[破坏](../src/app/damage/city.js)、[通行变更](../src/app/damage/passages.js)、[废墟](../src/app/buildings/ruins.js) | 外墙、楼层、路面和站点连接按受损范围更新。[可达格](../src/sim/world/reachability.js)用于开局和破坏后的重新计算。[道路断口](../src/sim/roads/damage.js)保留至本局结束，[路面显示](../src/render/roads/damage.js)按损毁版本更新开口。[动态碎片](../src/app/physics/dynamics.js)清理后仍由结构记录决定承载 |
| 定损与结案 | [估价、凭据与账本](../src/sim/settlement/)、[结案记录](../src/app/records/claims.js) | 对同一事故核对来源与已有赔付。局部坍塌按新增受损范围计价，整楼失稳时补差。档案只读已结算结果 |

### 共享规则和专属行为

| 行为 | 谁决定规则 | 调用方保留什么 |
|---|---|---|
| 噪声和范围效果 | [帧时钟与噪声](../src/sim/frame.js)按空间和高度累计与衰减，[火爆目标查询](../src/app/damage/contacts.js)检查楼板、桥面和露天站口 | 听觉、猫的领地、限时事件与 HUD 读取同一份噪声。火焰和爆炸沿用各自距离和强度 |
| 车辆接触与清障 | [侧滑](../src/app/vehicles/traffic.js)按同一段[车体扫掠](../src/sim/vehicles/contact.js)选最早接触点。[脱轨安置](../src/app/vehicles/impact.js)按落地顺序用已登记的倾斜车体求支撑 | [清障路线](../src/sim/vehicles/recovery/route.js)复用整车通行和[镜头历史](../src/render/world/placement.js)，保留作业车的接近、倒车、装载和退场过程 |
| 找路、落脚、跌倒 | [NpcSafety](../src/app/npc/safety.js) 将同层火源、爆坑、断面、避让条件交给[模拟规则](../src/sim/npc/safety.js)，`route` 复用[寻路](../src/sim/navigation/path.js)。[行人任务](../src/app/npc/tasks.js)通过 `npcApproach` 和 `npcFollowTo` 跟随移动目标或前往固定位置，`npcSteer` 统一转向。实际移动仍核对落脚 | 职业决定目的地、步速和放弃条件。猫、旅客、骑手各自决定追逐、入座、扶车时机。车厢和站台给出各自边界，坦克保留车体宽度约束 |
| 作用于人物的奇遇 | [调度器](../src/app/encounters/director.js)的 `beginDisruption` 负责一次状态提交。[EventNPCs.reactions](../src/app/npc/events.js)派发跌倒、猫受惊和追兵减速。[PursuitRules.delay](../src/sim/pursuit/rules.js)写入追捕更新实际消费的计时器 | 地铁、城区和全城可选不同台词、时长和额外冷却。现场只管理自己生成的人与道具，常驻人员保留原身份 |
| 车辆移动、装载、受损 | [路权](../src/sim/roads/intersections.js)与[车流](../src/app/vehicles/traffic.js)决定通行与失控。[车体扫掠](../src/sim/vehicles/contact.js)读取[接触查询](../src/app/physics/contact.js)。[车辆破坏](../src/app/vehicles/sabotage.js)共用交互目标 | [救援](../src/sim/vehicles/recovery/jobs.js)负责派车、工人、绞盘和装载阶段。`j.truck` 就是街面车辆名册中的车。短时滑移和刹车损毁分别计时和记状态，后者不会被短时恢复覆盖 |
| 物品、污迹和冲击 | [物品拾取](../src/app/items/search.js)按实际支撑面检查。[受损目标](../src/app/damage/contacts.js)汇集空间内物件和墙体，火焰、污迹、事故读取同一来源和位置 | 来源决定冲击范围、可损材料、燃烧和任务归属。车上附着物跟随最终车体变换，室内物体按楼层进行坐标转换 |
| 主线、导乘、新闻 | [跨岛通路](../src/sim/world/reachability.js)按上下层桥面、可步行的轨道和渡运查连通性。[导乘](../src/app/transit/rail/guide.js)另读本局停运记录，地图、站内提示、章节和[档案](../src/content/story/journal.js)读取同一行程。[新闻](../src/app/news/)消费已提交的状态 | 章节保留完成条件、替代目标、台词与结局。新闻展示与任务推进分开，临时卸载模型不改变目标的损毁状态 |
| 玩家、环境和显示 | [玩家](../src/app/player/)管理移动、进食与排泄。[天气](../src/app/weather.js)与[地表分格](../src/sim/world/surface.js)提供环境数据。[输入](../src/app/input/)按当前控制权分发 | UI 读取快照，画质控制渲染，碰撞与持久状态由原系统持有。近景逐格查询地表，不能根据玩家一处的位置开关整片街道 |

### 坐标与高度

[道路复核及逐路清单](transport/ROAD_REVIEW.md)记录普通车道、机场单向路、步行巷和高架的检查口径。道路的路径与横断面来自 [worldgen/roads](../src/worldgen/roads/)，[车流](../src/sim/roads/flow.js)按车身和实际车道决定能否从下一出口继续。桥板与路面取高读同一份分段尺寸。石梯街旁的明挖段使用 [railCut](../src/worldgen/transit/rail/network.js) 划定洞口和栏杆。[街道与轨道的交接](../src/app/transit/rail/movement.js)保留脚底世界高度与竖直速度，车站、轨道和普通街道各自处理所在空间的移动。

旧城角色的 `x, y` 以像素计，场景水平坐标 `x, z` 以米计，`y` 为高度。用[单位换算](../src/core/units.js)中的 `TILE = 40`、`w3x`、`w3z`、`w3px` 转换。`WorldManager.layerHeight()` 给出碰撞层原点高度，街道以海拔零点为准。`groundAt()` 按地点取地面，`standingHeight()` 优先读对象明确的承载面，`playerBase()` 给出玩家所在表面高度。室内物件保存世界损伤范围和相对本层的接触面，转换一次即可。判断两个对象能否接触时先核对所属空间，再比较真实高度。

### 地面公交一次行程

1. [线路和站台](../src/sim/transit/bus/plan.js)登记方向、道路 ID、路内序号和停靠站台。站名可重复，站台编号区分路侧和楼层。[车道编译](../src/worldgen/roads/bus.js)复用普通道路边和机场单向路径，按站台标高投影到实际车道。编译出的行驶序列、里程和站序同时供驾驶与地图使用。
2. [调度](../src/sim/transit/bus/operations.js)从原街面车池中预留 59 个名额，控制间距、开关门和每站交接。信号、跟车、转弯、碰撞与事故由[车辆系统](../src/sim/vehicles/)处理。车辆实际进入下一路段后才推进站序，公交车的 `lineId` 保持线路号。停靠期间锁定车位，等待上下车的时间不计入堵车。T1 的 X1 和 10 路用 [fy-curb-link](../src/worldgen/roads/airport.js) 下行，07、09 路接驳白帆站片区。
3. [车厢几何](../src/sim/transit/bus/cabin.js)定义门、通道、地板和座位。[乘客](../src/app/npc/bus.js)在街区名册与车辆座位之间交接，近景行人经门洞上下车，空出的候车位留待街区再次激活。[玩家](../src/app/transit/bus.js)和[地铁](../src/app/vehicles/carriage.js)共用移动步长。跨过已开车门的门槛才切换承载面。进出时保留方向和视角，折返或停步由输入决定。前后门都用实际车身姿态核对同层落脚点。车内移动、附着物和人物姿态共用车辆承载坐标。车内乘坐与车顶落脚分开。
4. [运营查询](../src/sim/transit/bus/service.js)计算预计到站和下一可停站。[电子站牌](../src/render/transit/bus/boards.js)按附近站台查询到站时间。[车厢屏](../src/render/vehicles/bus-displays.js)显示下一可停站。[地图](../src/app/ui/bus-map.js)只取线路、站位、方向、车辆和运营状态，乘车期间无到站浮层。站牌损毁跳站，线路必经路面按标高判定断路，停运编号保存在本局 `WorldManager.busClosures` 中。单车故障只处理该车和车内乘员。
5. [地图图层](../ui/atlas_modes.gd)切换默认任务、地铁、[公交](../ui/atlas_bus.gd)和[卫星](../ui/atlas_aerial.gd)。静态线形随地图初始化传递。展开地图时查询全城车辆、跳站方向和停运信息，停运线路用灰色实线。选择公交层再关图后，小地图只接收周围 26 米内的车辆和运营状态。卫星层从城市几何绘制，不依赖网络地图。离线图与 CSV 仅供查阅。
6. [世界管理](../src/app/world/session.js)在换局时清空停运记录、释放旧乘客，下一次街面更新重新布车。[损毁系统](../src/app/damage/city.js)清理事故时保留正常车流。[道路占用](../src/sim/roads/hazards.js)按事故车和倒伏物分别登记。临时障碍清除时保留重叠的永久断口、信号故障和停运记录。事故清理后到达的消防派遣任务由下一帧继续处理。

## 修改与验证

查看[第一阶段验收](REFACTOR_PROGRESS.md#phase-one)和[逐项问题记录](REFACTOR_ISSUES.md)。

- 规则放在 [sim](../src/sim/)，仅依赖 [core](../src/core/) 和注入的查询。城市规划与户型放在 [worldgen](../src/worldgen/)，网格与材质放在 [render](../src/render/)，玩法内容放在 [content](../src/content/)。[app](../src/app/) 连接各层。近景模型的烘焙、分档和材质约定见[近景资产](CLOSE_UP_ASSETS.md)。
- 增删脚本先在[清单](../tools/build/manifest.json)安排路径和顺序。首次执行 `npm ci --prefix tools`。修改脚本后用 `node tools/build/scripts.cjs --sync` 更新依赖与列表。单独执行 `node tools/build/scripts.cjs` 可查缺失、重名、顺序、环和分层。诊断脚本只从 [tests/harness](../tests/harness/) 追加到验证环境。
- 按实际修改选择 [README 中的检查](../README.md#checks)。规则可用 `node tools/checks/simulation.cjs` 脱离渲染验证。户型检查用 `node tools/checks/verify_plans.cjs`。完整章节联动用 `python3 tools/checks/check_gameplay.py --story --capture verification/story`。导出步骤见[桌面构建](DESKTOP.md)。
