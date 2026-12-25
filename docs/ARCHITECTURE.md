# 架构与代码入口

按要改的行为找入口。旧文件的去向和每阶段的验证结果分别见[重构方案](REFACTOR_PLAN.md)与[实施记录](REFACTOR_PROGRESS.md)。已知限制、重现条件及实测边界见[重构复查清单](REFACTOR_ISSUES.md)。

## 一帧从哪里来

1. [Godot 主场景](../runtime/main.gd)通过 TideRuntime 加载 [scripts.lst](../runtime/scripts.lst)。[平台引导脚本](../src/core/platform.js)先执行，宿主注入偏好、设备与窗口数据后再执行余下脚本。macOS 走 [JavaScriptCore](../native/tide.cpp)，便携宿主走 [Node](../native/desktop.cjs)。
2. [会话入口](../src/app/session.js)的 `tideBoot` 读取设置，`tideTick` 依次处理计时器和[输入命令](../src/app/controls.js)。`start_world`、`start_ai` 和 `again` 复用[开局流程](../src/app/world/round.js)。旧档和跨局记录从 [records](../src/app/records/) 查找。
3. [更新顺序](../src/app/update.js)在装配层定义。[模拟时钟](../src/sim/frame.js)接收截断到 0 至 0.033 秒的时间步。命中顿帧将模拟时间乘以 0.04，动作冷却仍读原时间步。暂停下的重绘用零步长。
4. [场景帧](../src/app/scene/frame.js)调用 [SceneSubmit](../src/render/submit.js) 提交画面。会话更新音频，再从 [HUD](../src/app/hud.js) 与[地图](../src/app/ui/atlas.js)等接口取快照。[Godot UI](../ui/)消费快照。操作按键来自实际可交互目标，破墙、开局、屋顶、电梯、乘车都不会自动弹出操作教学。

## 状态归属

| 要改的行为 | 先读这里 | 交接条件 |
|---|---|---|
| 街区与换层 | [WorldManager](../src/app/world/session.js)、[CityRooms](../src/app/world/rooms.js) | 进入室内时街道状态和室内状态分开保存。角色、物品和本局损毁独立于 12 份离场模型及导航格缓存。`MAP[0]` 指向当前空间，取室外数据用 `MAP.ground` |
| 建筑与户型 | [BuildingCatalog](../src/worldgen/buildings/catalog.js)、[FloorPlans](../src/worldgen/buildings/shared/floors.js) | 每个 ID 只登记一种生产方式。普通楼走 [standard](../src/worldgen/buildings/standard/)，老城区、新湾城、帆影汇、机场等走 [special](../src/worldgen/buildings/special/)。图纸按楼层记录缓存 90 份。本局改动不能写回图纸 |
| 支撑与碰撞 | [RigidSupport](../src/sim/physics/support.js)、[车辆支撑](../src/sim/vehicles/support.js)、[RidingSurface](../src/app/vehicles/support.js) | 按接触面计算最终姿态后，再更新乘员、车上玩家和附着物。装载后的残骸随板面移动。牵引、坠落和回收时交还控制权 |
| 人与动物 | [名册](../src/sim/npc/roster.js)、[避险](../src/sim/npc/safety.js)、[移动](../src/sim/npc/movement.js) | 动态人口保留身份。共享火场、爆坑和落脚检查，专属行为由各角色决定。列车乘客在[乘客逻辑](../src/sim/npc/passengers.js)内切换站台和车厢，滑倒使用[车内边界](../src/sim/npc/cabin-slip.js) |
| 道路车辆与外卖 | [驾驶](../src/sim/vehicles/driving.js)、[乘员](../src/sim/vehicles/passengers.js)、[外卖车](../src/app/vehicles/delivery.js)、[救援](../src/sim/vehicles/recovery/) | 外卖车属于日常车流。原骑手离车后由 NPC 更新。现场安全、车仍完好且可达时才允许走回原车。剧情车辆也复用事故与乘员接口 |
| 公共交通 | [线路与运营](../src/sim/transit/)、[导乘](../src/app/transit/rail/guide.js)、[列车](../src/sim/vehicles/train.js) | 站体归建筑，车体归载具，乘客归 NPC。停运按实际受损线路锁定到本局结束。地图、导乘和任务查询同一运营状态。地面巴士保留原有停站规则 |
| 物品与交互 | [ItemStore](../src/sim/items/store.js)、[Interactions](../src/app/interact-registry.js)、[选中与投影](../src/app/interaction/focus.js) | 用 `register(kinds, {scan, use, priority})` 登记。候选按注册顺序探测，数值较小者优先，同分沿用先到者。提示、高亮和操作共用选中对象 |
| 奇遇 | [调度](../src/app/encounters/director.js)、[选址](../src/app/world/sites.js)、[占地](../src/sim/world/placement.js) | 切换空间或远距离移动后，室外等 4 秒，室内等 6 秒，已有现场继续运行。新现场按整组朝向、占地、视野、路面与其他占用挑选位置 |
| 主线 | [章节装配](../src/app/tasks/stages.js)、[舞台](../src/app/tasks/story-kit.js)、[可达性](../src/app/tasks/routes.js)、[章节内容](../src/content/story/) | 先读已完成条件，再检查目标楼层、设备和可替代目标。已知完成方式失效时中断本局主线。全部入口的动态连通性仍见[清单 A01](REFACTOR_ISSUES.md)。章节变化由 [TideStory](../src/sim/tasks/story.js) 写入[跨局记录](../src/app/records/story.js) |
| 建筑受损与通行 | [结构](../src/sim/buildings/structure.js)、[破坏](../src/app/damage/city.js)、[通行变更](../src/app/damage/passages.js)、[废墟](../src/app/buildings/ruins.js) | 外墙、楼层、路面和站点连接按受损范围更新。[可达格](../src/sim/world/reachability.js)用于开局和破坏后的重新计算。[动态碎片](../src/app/physics/dynamics.js)清理后仍由结构记录决定承载 |
| 定损与结案 | [估价、凭据与账本](../src/sim/settlement/)、[结案记录](../src/app/records/claims.js) | 对同一事故核对来源与已有赔付。局部坍塌按新增受损范围计价，整楼失稳时补差。档案只读已结算结果 |

### 共享规则和专属行为

| 行为 | 谁决定规则 | 调用方保留什么 |
|---|---|---|
| 找路、落脚、跌倒 | [NpcSafety](../src/app/npc/safety.js) 将同层火源、爆坑、断面、避让条件交给[模拟规则](../src/sim/npc/safety.js)，`route` 复用[寻路](../src/sim/navigation/path.js)。[行人任务](../src/app/npc/tasks.js)通过 `npcApproach` 和 `npcFollowTo` 跟随移动目标或前往固定位置，`npcSteer` 统一转向。实际移动仍核对落脚 | 职业决定目的地、步速和放弃条件。猫、旅客、骑手各自决定追逐、入座、扶车时机。车厢和站台给出各自边界，坦克保留车体宽度约束 |
| 作用于人物的奇遇 | [调度器](../src/app/encounters/director.js)的 `beginDisruption` 负责一次状态提交。[EventNPCs.reactions](../src/app/npc/events.js)派发跌倒、猫受惊和追兵减速。[PursuitRules.delay](../src/sim/pursuit/rules.js)写入追捕更新实际消费的计时器 | 地铁、城区和全城可选不同台词、时长和额外冷却。现场只管理自己生成的人与道具，常驻人员保留原身份 |
| 车辆移动、装载、受损 | [路权](../src/sim/roads/intersections.js)与[车流](../src/app/vehicles/traffic.js)决定通行与失控。[车体扫掠](../src/sim/vehicles/contact.js)读取[接触查询](../src/app/physics/contact.js)。[车辆破坏](../src/app/vehicles/sabotage.js)共用交互目标 | [救援](../src/sim/vehicles/recovery/jobs.js)负责派车、工人、绞盘和装载阶段。`j.truck` 就是街面车辆名册中的车。短时滑移和刹车损毁分别计时和记状态，后者不会被短时恢复覆盖 |
| 物品、污迹和冲击 | [物品拾取](../src/app/items/search.js)按实际支撑面检查。[受损目标](../src/app/damage/contacts.js)汇集空间内物件和墙体，火焰、污迹、事故读取同一来源和位置 | 来源决定冲击范围、可损材料、燃烧和任务归属。车上附着物跟随最终车体变换，室内物体按楼层进行坐标转换 |
| 主线、导乘、新闻 | [导乘](../src/app/transit/rail/guide.js)读取本局停运记录，地图、站内提示、章节和[档案](../src/content/story/journal.js)读取同一行程。[新闻](../src/app/news/)消费已提交的状态 | 章节保留完成条件、替代目标、台词与结局。新闻展示与任务推进分开，临时卸载模型不改变目标的损毁状态 |
| 玩家、环境和显示 | [玩家](../src/app/player/)管理移动、进食与排泄。[天气](../src/app/weather.js)与[地表分格](../src/sim/world/surface.js)提供环境数据。[输入](../src/app/input/)按当前控制权分发 | UI 读取快照，画质控制渲染，碰撞与持久状态由原系统持有。近景逐格查询地表，不能根据玩家一处的位置开关整片街道 |

### 坐标与高度

旧城角色的 `x, y` 以像素计，场景水平坐标 `x, z` 以米计，`y` 为高度。用[单位换算](../src/core/units.js)中的 `TILE = 40`、`w3x`、`w3z`、`w3px` 转换。`WorldManager.layerHeight()` 给出碰撞层原点高度，街道以海拔零点为准。`groundAt()` 按地点取地面，`standingHeight()` 优先读对象明确的承载面，`playerBase()` 给出玩家所在表面高度。室内物件保存世界损伤范围和相对本层的接触面，转换一次即可。判断两个对象能否接触时先核对所属空间，再比较真实高度。

## 修改与验证

- 规则放在 [sim](../src/sim/)，仅依赖 [core](../src/core/) 和注入的查询。城市规划与户型放在 [worldgen](../src/worldgen/)，网格与材质放在 [render](../src/render/)，玩法内容放在 [content](../src/content/)。[app](../src/app/) 连接各层。近景模型的烘焙、分档和材质约定见[近景资产](CLOSE_UP_ASSETS.md)。
- 增删脚本先在[清单](../tools/build/manifest.json)安排路径和顺序。首次执行 `npm ci --prefix tools`。修改脚本后用 `node tools/build/scripts.cjs --sync` 更新依赖与列表。单独执行 `node tools/build/scripts.cjs` 可查缺失、重名、顺序、环和分层。诊断脚本只从 [tests/harness](../tests/harness/) 追加到验证环境。
- 按实际修改选择 [README 中的检查](../README.md#checks)。规则可用 `node tools/checks/simulation.cjs` 脱离渲染验证。户型检查用 `node tools/checks/verify_plans.cjs`。完整章节联动用 `python3 tools/checks/check_gameplay.py --story --capture verification/story`。导出步骤见[桌面构建](DESKTOP.md)。
