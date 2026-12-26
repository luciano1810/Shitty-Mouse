# 重构计划

**第一阶段**　2026-12-26，本机工作区的架构迁移、旧机制清理与已知故障复验已完成。见[按条款验收](REFACTOR_PROGRESS.md#phase-one)及[问题清单](REFACTOR_ISSUES.md)。手柄通过原生输入事件检查，实体设备未接入。旧包 `3c42ff9` 不含后续修复。跨平台和全面美术升级另行安排。第一阶段之后追加的[可乘地面公交](transport/BUS_PLAN.md)见 §16。

> **当前代码见[架构与入口](ARCHITECTURE.md)，各阶段提交与实测范围见[实施与验收](REFACTOR_PROGRESS.md)。** §1–2 保留 2026-12-21 的工作区快照，§4 保留迁移前的职责映射，§11–12 记录 2026-12-23 的建模调查和后续调整。§13–29 记录系统分工、玩法规则和验收条件。第一阶段后的性能工作按 §29 单独核对，不降低原有画质。

**从 `83dccef` 的可恢复快照开始，沿用现有实现逐项重构。** 架构迁移、近景画质和破坏升级分别记录变更与验收结果。下表保留初始工作分解。§11 的局部试点只代表试点范围。全面画质升级另行盘点、制定计划并确认，今后分别记录技术能力、试点资产和目标资产覆盖率。

| 项目 | 从哪里开始 | 如何判断完成 |
|---|---|---|
| 架构重构（§6–9） | P0 建基线，P1 固定启动顺序，P2 提取公共机制，P3 整理几何装配，P4 分离模拟与表现，P5 迁移目录和清理旧实现 | 启动、存档、玩法时序与现有画面保持兼容，模块可独立验证 |
| 近景画质（§11 A 线） | P0 后即可验证材质通道，再用一家便利店和花枝鼠试点，可与 P3 的几何整理并行 | 同机位对照有可辨认的改善，交互、损毁和动画正常，资源消耗在约定预算内 |
| 破坏升级（§26） | 完成相关建筑、碰撞与定损的基线对照后，先试点一栋可进入的普通楼，再逐处接入特殊建筑 | 半栋坍塌后完好区域仍可进入，废墟可攀爬、钻入、躲藏和再次破坏。本局重访与新开一局均符合预期 |

**建筑只分普通建筑和特殊建筑。** 普通建筑由通用规则批量生成，特殊建筑有专属设计。两类共用资产和玩法接口，具体生产方式、迁移顺序与验收见 §12。

**人类和动物统一归 NPC，汽车、电动车、列车、船舶和飞机统一归载具。** 道路系统提供分层通行数据。公共交通系统由原轨道交通系统扩展而来，负责线路、运营与换乘协调。各系统的分工见 §13–16。

**玩家系统包含排泄，环境系统包含时间、天气、海洋与岸线。** 物品统一管理，交互独立。追捕、定损与结算、破坏以及任务、奇遇、成就、新闻的分工见 §17–24。

**世界管理系统独立。** 区域激活、楼层切换与本局状态恢复见 §25。线路按受损原因停运与复运（§16.4），主线无可用完成方式时允许中断并继续自由探索（§21）。其余系统决策见 §27–28，联动验收见 §29。

执行顺序见 §7。§4 是长期职责映射，文件不会按表一次性搬迁。主循环单独迁移，Godot 资源暂留原位。

## 1. 现状快照

| 项 | 数值 |
|---|---|
| JS | `game/` 98 个（含 `three.min.js`），`runtime/` 91 个，合计 189 个文件，原统计约 16.3 万行。常规加载 187 个，另有 2 个诊断脚本 |
| 加载表 | `runtime/scripts.lst` 187 条，`game/` 与 `runtime/` 交错 |
| GDScript | 13,255 行（`runtime/*.gd` 12 个 + `ui/*.gd` 13 个） |
| 原生桥 | 约 1,900 行（`native/tide.cpp` 1,173、`raster.mm` 445、`sound.cpp` 85 等） |
| 工具 | `tools/` 61 项（27 js / 11 cjs / 6 gd / 5 py / 3 sh，另有 json/gz/html/cpp/pycache） |
| 大文件 | 20 个文件 > 2,000 行；前 10 个合计 48,953 行 = JS 总量的 30% |
| 依赖形态 | 约 2,767 处 `typeof` 探测；约 340 个全局导出常量/模块对象 |
| 文档 | `docs/` 10 个 md + `xinwancheng/` 71MB + `wanxinli/` 3.9MB（后两者未跟踪） |
| Git | HEAD `15bfc72`（2026-12-19）；131 个已修改 + 21 个未跟踪；`delivery/Shitty Mouse.app` 为 12-18 00:15 旧包 |

## 2. 问题清单

### 2.1 模块系统缺失，依赖靠隐式全局

- `native/tide.cpp` 把 `runtime/scripts.lst` 里的 classic script 逐个 `JSEvaluateScript` 进同一个 JS 全局上下文（便携端由 `native/desktop.cjs`（构建时复制为 `engine/desktop.cjs`）用 `vm.runInThisContext` 逐个执行），没有 import/export、没有模块边界。
- 跨模块连接靠全局符号 + `typeof X !== 'undefined'` 探测；`game/game3d.js` 等在顶层直接执行逻辑（如 `rat.hero=HERO3.load().id`），顺序或命名出错只在启动时暴露。
- 代码缺少完整的依赖声明，按需裁剪与独立测试需要手动补齐上下文。

### 2.2 目录按历史切分，不表达职责

- `game/` 97 个自写 JS / 116,209 行：38 个文件（80,010 行）直接建 THREE 场景/网格，另外 59 个文件（36,199 行）是纯逻辑/数据/音频。模拟与渲染混装。
- `runtime/` 91 个 JS / 46,717 行：既有 GDScript 旁边的平台适配（`platform.js`、`submit.js`、`session.js`），又有章节/奇遇/机场/码头/新湾城等内容模块，还有 `newbay_model.js`、`marina_skin.js`、`airport_layout.js` 这类几何与渲染代码（35 个文件、27,662 行用了 THREE）。按地区堆出来的内容模块约 12.5k 行。
- 同一职责散在两处：3D 建筑外观在 `game/`，新湾城建筑外观在 `runtime/`；主线章节在 `runtime/`，角色 rig 在 `game/`。

### 2.3 重复机制

| 机制 | 证据 |
|---|---|
| 章节舞台脚手架 | `opening_scene.js`、`press_conference.js`、`chapter2/3/4_5/7_8/9_10` 各自复制 `spawnUnified`×7、`tutorialPrompt`×7、`cleanup`×7、`disposeGroup`×6、`activeMarker`×6、`makeSignMat`×4、`buildLobby`×3；完全相同行数 ch7_8↔ch9_10 218 行（40%）、ch3↔ch4_5 162 行（34%）；`session.js` 用 7 段 `typeof` 或运算拼提示 |
| 两套事件导演 | `DistrictPlay`（5,302 行）与 `WorldEncounters`（1,537 行 + extra 748 + more 757）有 28 个同名 helper，6 个函数 5-gram 相似度 1.00；两者并列挂在 `game3d.js:1645`、`runtime/comedy.js`、`game/cars.js:260-261` |
| 交互协议 | 14 个文件各自声明 `function offer(`；`game3d.js:1711-1723` 用 `t.kind === '...'` 字符串分发 |
| 天气参数 | `weather2.js` 的 `DEF` 与 `weather3d.js` 的 `MOODS` / `TYPE_FALLBACK` 重复；`weather3d.js:1101` 读 `st.fogAmt`，`weather2.js:413` 只发布 `g.fog = g.fogDensity`，全仓仅 `weather3d.js` 出现 `fogAmt` —— 雾量实际取自渲染层回退表 |
| 追兵 | `pursuit3d.js` 与 `patrol3d.js` 各有一套 `chase/steer/move`，角色表分两处（`PURSUIT.speed` 靠 `...PATROL3.roles` 拼接）；美术分 `pursuit-art3d.js` 与 `patrol-art3d.js` |
| 旧车流残留 | `game/cars.js` 的 `updateCars()` 直接 `return`（288–291 行），但 `legacyUpdateCars()`（141 行）及旧车道/事故逻辑仍随脚本表加载；现行车流是 `citylife3d.js` 的 CL3 |
| 几何装配/合批 | 十几套各自实现的缓冲/烘焙/合并器并存（见 §11.3）；三份相似的缓存烘焙助手（`pranks.model`、`district_events.makeModel`、`world_encounters.makeModel`）；顶点色色彩空间与 finish 编码不统一（见 §11.4） |
| 假 DOM HUD | `pursuit-ui3d.js` 写 `textContent`，`controls.js:3` 调用更新，`session.js:153`、`:319–321` 读回预警、松紧、噪声和类型提示并写入快照 |

### 2.4 单体文件与全局状态

- top10 大文件：`citylife3d.js` 7,806 行、`district_events.js` 5,302 行、`citybuildings3d.js` 5,115 行、`cityprops3d.js` 5,113 行、`cityinteriors3d.js` 4,895 行、`cityplan3d.js` 4,524 行、`cityroads3d.js` 4,360 行、`npc.js` 4,268 行、`cityworks3d.js` 3,790 行、`citygreen3d.js` 3,780 行。
- `citylife3d.js` 一个 IIFE 里是车流 + 行人 + 场所人群 + 救护车/消防车调度 + 渲染；`cityplan3d.js` 把城市数据和规划算法混编；`cityinteriors3d.js` 平面 / 几何 / 家具 / 电梯混写。
- 全局 `G`、`G.pursuit`、`rat` 被直接读写；主循环调用顺序散在 `update.js`（1,504 行）、`game3d.js`（2,726 行）、`session.js`（390 行）里。

### 2.5 工程卫生

- 131 个已修改 + 21 个未跟踪（+10,217 / −2,349），`delivery/Shitty Mouse.app` 仍是 12-18 的旧包。
- `docs/xinwancheng` 71MB、`docs/wanxinli` 3.9MB 未跟踪；`verification/` 803MB 且含 `pursuit-atlas 2` 重复目录。
- `tools/` 混着 `.gz`、`.cpp`、`.html`、`__pycache__`；`engine/desktop.cjs` 是构建缓存里的旧副本（真正源文件是 `native/desktop.cjs`）。

## 3. 重构目标与边界

### 3.1 目标

1. 让模块显式声明初始化依赖。缺少必需模块时，给出文件名和依赖链。
2. 统一章节舞台、事件导演和交互注册方式，保留各自的玩法规则、触发顺序与优先级。
3. 将模拟规则从 THREE、场景和界面中拆出。用可替换的查询接口提供碰撞、视野和地图数据，让模拟能在无渲染环境下独立运行。
4. 提取重复的几何处理逻辑，保留领域差异。高频近景资产采用模块化精模与程序化装配，单独验收画质。
5. 每栋建筑只选一种生产方式。普通建筑与特殊建筑共用空间数据约定，保留老城区、新湾城、帆影汇等场所的独有设计。
6. 明确 NPC、载具、道路与公共交通之间的状态归属。跨系统移动时保留原对象，每个对象同一时刻只由一方控制移动。
7. 每次改动都能用对应检查与基线对照，失败时可单独回退。

### 3.2 边界

- 保留 Godot 前端、TideRuntime 原生桥和单一 JS VM，等价迁移时保持原有时间步处理、暂停、存档、玩法与数值。§16.4 的停运规则、§21 的主线中断和 §26 的破坏升级分别记录预期差异，独立验收。
- 结构迁移保持既有外观。精模替换、色彩校正等有意的视觉变化独立评审。
- 第一阶段按原约定只做功能对照和资源检查。后续性能改动按 §11.7 和 §29 另记同机前后结果。

### 3.3 目标目录

以下是 P5 之后的参考结构。P1–P4 优先在现有路径拆职责，新增文件随其使用方接入加载和检查流程。

```
Shitty Mouse/
├─ project.godot  export_presets.cfg
├─ main.tscn  map_preview.tscn  world_overlay.tscn
├─ src/
│  ├─ core/             平台适配、计时工具、设置、通用工具
│  ├─ sim/              纯模拟规则与状态
│  ├─ worldgen/         布局、空间数据与生成算法
│  ├─ audio/            音频事件消费与播放
│  ├─ render/           几何、装配、LOD、角色、镜头、材质与提交
│  ├─ content/          章节、奇遇、城区与数据插件
│  └─ app/              游戏流程、世界管理、主循环、注册、输入分发与 HUD 快照
├─ vendor/              three.min.js
├─ runtime/             GDScript、音频资源、生成的 scripts.lst
├─ ui/  shaders/        Godot 界面、美术与着色器保留原位
├─ native/  bin/
├─ assets/              正式游戏资产与导入说明
├─ tools/               checks/、build/、data/、preview/、ui_art/
├─ tests/harness/       诊断脚本
├─ docs/
└─ verification/  delivery/  engine/  .godot/  output/   本地产物
```

建筑目录按职责分别放在 `src/worldgen/` 和 `src/render/` 下。前者提供空间数据，后者负责模型装配。两层按需采用以下子目录，空目录无需预建。

```
buildings/
├─ standard/       普通建筑的通用生成器与模板
├─ special/        特殊建筑的专属设计
│  ├─ oldtown/
│  ├─ newbay/
│  ├─ marina/
│  ├─ yard/        专属场地
│  └─ airport/     T1 航站楼
└─ shared/         两类共用的工具与组件，不接收建筑注册
```

`content` 保留各地的内容注册和场所玩法，`app` 负责选取生成器和装配服务，`sim` 通过查询接口访问空间数据。NPC、载具、道路、公共交通分别使用 `npc/`、`vehicles/`、`roads/`、`transit/`，按需放入对应层。`transit/` 下按轨道、水运、航空分开运营规则。沿用 §3.4 的依赖方向，由 `app` 把场所、线路和载具接起来。

系统按职责划分，目录按依赖分层。世界管理放在 `app/world/`，只协调现有模块。物理规则、寻路和导航状态按需放入 `sim/`，Jolt 对接仍经 `app` 和 Godot。动画、特效与图形资源缓存留在 `render` 及现有 Godot 实现。详见 §25–28。

### 3.4 分层规则

| 层 | 允许直接依赖 | 职责边界 |
|---|---|---|
| `core` | 宿主平台接口 | 无玩法和 THREE 依赖 |
| `sim` | `core` | 只消费数据、查询接口与输入，输出状态和事件 |
| `worldgen` | `core`、`sim` | 提供布局、坐标和空间查询数据，网格构建交给 `render` |
| `audio` | `core`、`sim` | 消费声音事件，播放失败不改变模拟 |
| `render` | `core`、`sim`、`worldgen`、THREE | 创建场景、网格和材质，提供视野等查询实现 |
| `content` | `core`、`sim`、`worldgen`、`render`、`audio` | 导出数据或 `register(api)`，通过传入的接口注册 |
| `app` | 上述各层 | 组装服务、接入内容、执行更新与生成快照 |

分层约束用于检查依赖方向。启动顺序按 §6 处理。尚未拆开的混合模块保留在原路径，记录例外与迁出条件，避免通过全局对象绕过依赖检查。

## 4. 迁移映射

本表从迁移前文件追溯主要职责。一个文件横跨多层时，规则、数据和表现分别有自己的入口。原计划中的部分路径在迁移后进一步拆分，当前目录以[架构说明](ARCHITECTURE.md)和[脚本清单](../tools/build/manifest.json)为准。

### 4.1 `game/*.js` → `src/`

| 现路径 | 目标 | 备注 |
|---|---|---|
| `cityplan3d.js` | `src/worldgen/` 下的 `cityplan.js`、`buildings/standard/`、`roads/`、`transit/rail/` | 保留地块、地址与水域查询，提取普通建筑、道路和轨道布局，特殊建筑按 ID 引用 |
| `world3d.js` | `src/render/oldtown.js` + `src/render/buildings/special/oldtown/` | 分开街区场景与建筑墙体、屋顶 |
| `citybuildings3d.js` | `src/render/buildings/standard/` | 普通建筑外观与 LOD |
| `cityprops3d.js` | `src/render/street-props.js` | |
| `citygreen3d.js` | `src/render/green.js` | |
| `cityworks3d.js` | `src/render/works.js` | |
| `citybay3d.js` | `src/render/bay-structures.js` | |
| `citywater3d.js` | `src/render/environment/water.js` + `src/render/vehicles/` | 海面和岸线表现、停泊船只分别装配，码头和市场按场所归属拆分（§24） |
| `cityroads3d.js` | `src/worldgen/roads/` + `src/render/roads/` | 道路断面与空间采样、路面设施与桥体表现分开 |
| `citydeck3d.js` | `src/worldgen/roads/decks.js` + `src/sim/roads/` | 桥面采样和连接归布局，上下桥与坠落判定归模拟 |
| `citytrack3d.js` | `src/worldgen/transit/rail/` + `src/sim/transit/rail/` + `src/render/transit/rail/` | 轨道里程与共轨关系、受损与停运状态、断轨表现分开，列车脱轨运动归载具 |
| `cityrail3d.js` | `src/sim/transit/rail/` + `src/sim/vehicles/train.js` | 运营和列车运动分开，站体归建筑，客流归 NPC，模型按 §16 拆至对应的 `render` 目录 |
| `cityinteriors3d.js` | `src/worldgen/buildings/` + `src/render/buildings/` | 通用户型归 `standard`，场所专属布局归 `special`，共用的楼层装配、家具与电梯归 `shared` |
| `citylife3d.js` | `src/worldgen/roads/` + `src/sim/roads/`、`src/sim/vehicles/`、`src/sim/npc/` | 拆分车道图、信号、CL3 行驶、应急调度与行人，表现迁入各自的 `render` 目录 |
| `city3d.js` | `src/app/citygame.js` + `src/app/world/` | 保留楼层与预览入口，提取室内切换、缓存失效和预热协调 |
| `citybreach3d.js` | `src/sim/damage/` + `src/render/breach.js` | 区分破口状态与几何表现 |
| `cityimpact3d.js` | `src/render/runaway-impact.js` | |
| `citydamage3d.js` | `src/sim/damage/` | 共用受损流程与建筑专属响应分开 |
| `cityplay3d.js` | `src/app/world/` + `src/sim/cityplay.js`、`src/sim/npc/`、`src/sim/vehicles/` | 街区和房间状态交接、人口激活、玩家与车互动分别迁移 |
| `citycats3d.js` | `src/sim/npc/cats/` + `src/render/visibility.js` | 保留常住猫、跨区交接和离开视野后才清理死亡猫的条件 |
| `station-cats3d.js` | `src/sim/npc/cats/station.js` | 站台、轿厢与列车的坐标转换通过查询接口提供 |
| `transit-cats3d.js` | `src/sim/npc/cats/bridges.js` + `src/render/npc/` | 分开高架追踪与随行模型同步 |
| `citycommuters3d.js` | `src/sim/npc/passengers.js` + `src/render/npc/` | 保留步行路线、车门与座位间的乘客交接 |
| `cityinteract3d.js` | `src/content/street-interactables.js` | |
| `cityparts3d.js` | `src/worldgen/parts.js` + `src/render/part-geometry.js` | 分开归属记录与几何变形、碎片提取 |
| `catplaces3d.js` | `src/worldgen/catplaces.js` | |
| `rooftops3d.js` | `src/render/rooftops.js` | |
| `site3d.js` | `src/render/site.js` | |
| `office3d.js` | `src/sim/npc/office.js` | 保留工位和日程 |
| `landings3d.js` | `src/worldgen/landings.js` | |
| `oldstairs3d.js` | `src/worldgen/buildings/special/oldtown/stairs.js` | 楼梯与扶梯连接，移动规则归 `sim`，表现归 `render` |
| `cityentry3d.js` | `src/worldgen/buildings/` + `src/sim/transit/rail/` + `src/render/buildings/` | 站体与竖向通道按 §12 归档，站内通行与换乘按 §16 协调 |
| `update.js` | `src/app/update.js` | 独立迁移，保持调用顺序和时间步（§6.3） |
| `game3d.js` | `src/app/game.js` + `src/render/` | 交互接入注册表，保留角色实例缓存，镜头与遮挡查询由外部提供 |
| `interact3d.js` | `src/app/interact-registry.js` + `src/render/interaction-fx.js` | 分离 I3 的交互状态和高亮表现 |
| `init.js` | `src/sim/init.js` | |
| `state.js` | `src/sim/state.js` | |
| `config.js` | `src/sim/config.js` | |
| `core.js` | `src/sim/core.js` | P5 按 §10 清理已停用的 2D 绘制钩子 |
| `util3d.js` | `src/core/util.js` + `src/render/form.js` | 纹理、材质、`FORM3` 等 THREE 逻辑归 render |
| `input3d.js` | `src/sim/input.js` + `src/app/pointer.js` | 分离输入状态和镜头坐标换算，仍在使用的目标筛选与操作接入 §20 |
| `day3d.js` | `src/sim/environment/time.js` + `src/render/environment/day.js` + `src/core/settings.js` | 昼夜时钟、日照天空、画质配置分开，渲染器应用画质选择 |
| `core3d.js` | `src/render/core3d.js` | |
| `heroes3d.js` | `src/sim/player/heroes.js` | 共用主角配置，保留选角存档键 |
| `npc.js` | `src/sim/npc/` + `src/render/npc/` | 拆分生成、感知、通用反应、专属行为与对话，外观装配归表现层 |
| `owner.js` | `src/sim/npc/owner.js` | 住户的睡眠、搜索和追赶规则独立保留 |
| `phys.js` | `src/sim/collision.js` + `src/sim/navigation/` | 分开碰撞与现有寻路工具，按 §5 核实初始化及回退路径 |
| `steer.js` | `src/sim/steer.js` | |
| `contacts3d.js` | `src/sim/contacts.js` + `src/render/contact-geometry.js` | 拆开接触规则与依赖 THREE 的包围盒、矩阵和足底采样 |
| `events.js` | `src/sim/events.js` + `src/sim/player/` | 提取进食、配方与恢复，现场事件保持原抽取条件 |
| `chaos.js` | `src/sim/damage/chaos.js` | 保留连锁事故与局部影响 |
| `fire.js` | `src/sim/damage/fire.js` | 保留传播、扑灭和更新时机 |
| `poop.js` | `src/sim/player/` | 排泄归玩家内部模块，冲刺回到移动模块，受影响对象自行响应 |
| `spray.js` | `src/sim/player/spray.js` | 主次污迹共用来源 |
| `stains.js` | `src/sim/player/stains.js` | 维护污迹寿命、耐久和接触范围 |
| `interact.js` | `src/app/interact-registry.js` + `src/sim/items/` | 分离目标选择和物品使用，换层、地漏等交给原处理方 |
| `quest.js` | `src/sim/tasks/` + `src/content/quests.js` | 分开短任务进度与定义 |
| `scores.js` | `src/sim/settlement/scores.js` | 保留历史记录和旧键兼容 |
| `settle.js` | `src/sim/settlement/settle.js` | 结局与赔付只生成一次 |
| `valuation3d.js` | `src/sim/settlement/valuation.js` | 统一报价和资产分类 |
| `report3d.js` | `src/app/report.js` | 从结算结果生成报告，展示时不重复记账 |
| `weather2.js` | `src/sim/environment/weather.js` | 唯一天气参数源 |
| `routines3d.js` | `src/sim/npc/routines.js` | 沿用 DAILY3 的时钟与日程 |
| `cars.js` | `src/sim/vehicles/accidents.js` | 保留打滑、事故和行人避让等有效规则，清理条件见 §14.3 |
| `pursuit3d.js` | `src/sim/pursuit/` + `src/sim/settlement/ledger.js` | 追捕保留调度，拆出 `record` 的入账与抵扣（§17–18） |
| `patrol3d.js` | `src/sim/pursuit/` + `src/sim/npc/`、`src/sim/vehicles/` | 巡逻任务与追兵行动分别维护 |
| `pursuit-regions3d.js` | `src/sim/pursuit/regions.js` | 区域热度和警戒等级 |
| `patrol-posts3d.js` | `src/sim/pursuit/posts.js` | 岗位与派遣 |
| `pursuit-art3d.js` | `src/render/pursuit-art.js` | 按角色合并 |
| `patrol-art3d.js` | （并入 `src/render/pursuit-art.js`） | |
| `pursuit-ui3d.js` | `src/app/hud.js` | 先迁预警和提示的计算与计时，再移除假 DOM 通道 |
| `fx3d.js` | `src/render/fx.js` | |
| `wreck3d.js` | `src/render/wreck.js` + `src/sim/damage/` | 保留废墟分块绘制，新增可交互残骸的状态与支撑数据见 §26 |
| `actors3d.js` | `src/render/actors.js` + `src/render/vehicles/` | 把车型几何与人物装配分开，行驶与碰撞用的尺寸独立于模型 |
| `camera3d.js` | `src/render/camera.js` + `src/core/settings.js` | 镜头控制与配置读写分开，保留特殊镜头接管 |
| `lighting3d.js` | `src/render/lighting.js` | |
| `weather3d.js` | `src/render/environment/weather.js` | 只消费 WX 状态 |
| `nearby3d.js` | `src/render/nearby.js` | |
| `surfaces3d.js` | `src/render/surfaces.js` | |
| `furniture3d.js` | `src/render/buildings/shared/furniture.js` | 两类共用家具模板，老城整层烘焙归 `special/oldtown` |
| `props3d.js` | `src/render/props.js` | |
| `fillkit3d.js` | `src/render/kit-fill.js` | 并入统一 Kit |
| `news3d.js` | `src/sim/news/` + `src/content/news.js` | 分离事件归并、优先级与标题文案 |
| `rigkit.js` | `src/render/rigs/kit.js` | |
| `rig-rat.js` | `src/render/rigs/rat.js` | |
| `rig-cat.js` | `src/render/rigs/cat.js` | |
| `rig-human.js` | `src/render/rigs/human.js` | |
| `rig-pets.js` | `src/render/rigs/pets.js` | |
| `audio-actions.js` | `src/audio/actions.js` | |
| `audio-music.js` | `src/audio/music.js` | |
| `audio-world.js` | `src/audio/world.js` | |
| `map.js` | `src/worldgen/map.js` + `src/sim/damage/` | 保留街区网格和老城地块，拆出物件、墙体受损与碎片处理 |
| `blocks.js` | `src/worldgen/blocks.js` | |
| `house.js` | `src/worldgen/buildings/special/oldtown/house.js` | |
| `designs.js` | `src/worldgen/buildings/special/oldtown/designs.js` | |
| `platform-slip3d.js` | `src/sim/npc/platform-slip.js` | 乘客滑倒、跌落与归队，列车打滑另由轨道和载具协作处理 |
| `z4_mesh.js` | `src/render/data/z4_mesh.js` | |
| `three.min.js` | `vendor/three.min.js` | |

### 4.2 `runtime/*.js` → `src/` 或 `tests/`

| 现路径 | 目标 |
|---|---|
| `platform.js` | `src/core/platform.js`（保留现有偏好存储适配，配置和跨局档案共用读写能力） |
| `session.js` | `src/app/session.js` + `src/app/hud.js`（保留 tideTick 与快照时机，地图数据和 UI 展示分开） |
| `controls.js` | `src/app/controls.js` + `src/app/world/`、`src/sim/navigation/`（按 §25、§27–28 拆分重开协调、输入分发和玩家目的地判定） |
| `physics.js` | `src/app/physics.js` + `src/sim/damage/`（保留 Jolt 数据往返与活动范围，断裂、受损与归因接入 §19、§26） |
| `submit.js` | `src/render/submit.js` |
| `audio.js` | `src/audio/core.js` |
| `diagnostics.js` | `tests/harness/diagnostics.js` |
| `rail_inspect.js` | `tests/harness/rail-inspect.js` |
| `aerokit.js` | `src/render/aerokit.js`（保留 `TIDE_KIT`，共用 `src/render/kit.js` 底层） |
| `geography.js` | `src/worldgen/geography.js` |
| `airport_layout.js` | `src/worldgen/airport/layout.js` |
| `airport_objects.js` | `src/worldgen/airport/objects.js` |
| `airport_roads.js` | `src/worldgen/roads/airport.js`（保留 T1 双层路缘与单向匝道） |
| `terminal_frame.js` | `src/worldgen/buildings/special/airport/terminal-frame.js` |
| `terminal_rooms.js` | `src/worldgen/buildings/special/airport/terminal-rooms.js` |
| `terminal_structure.js` | `src/worldgen/buildings/special/airport/` + `src/render/buildings/special/airport/`（门洞与碰撞范围、航站楼结构表现） |
| `station_link.js` | `src/worldgen/buildings/special/airport/` + `src/sim/transit/rail/`（T1 站台与出发厅共用门洞，开闭状态只维护一份） |
| `marina_form.js` | `src/worldgen/buildings/special/marina/form.js` |
| `marina_layout.js` | `src/worldgen/buildings/special/marina/` + `src/render/buildings/special/marina/`（楼层布局、壳体与内装） |
| `marina_skin.js` | `src/render/buildings/special/marina/skin.js` |
| `marina_gateway.js` | `src/render/buildings/special/marina/gateway.js` |
| `newbay_model.js` | `src/worldgen/buildings/special/newbay/` + `src/render/buildings/special/newbay/`（共享空间参数、曲面造型） |
| `newbay_skin.js` | `src/render/buildings/special/newbay/skin.js` |
| `newbay_roads.js` | `src/worldgen/roads/newbay.js` + `src/sim/roads/` + `src/render/roads/`（隧道、车库坡道与地面广场） |
| `newbay_interiors.js` | `src/worldgen/buildings/special/newbay/` + `src/render/buildings/special/newbay/`（商铺与设备点位、陈设表现） |
| `airport.js` | `src/content/airport/airport.js` |
| `airport_staff.js` | `src/content/airport/staff.js`（岗位配置，地勤与安保行为归 `src/sim/npc/`） |
| `airfield.js` | `src/render/transit/air/airfield.js`（航班和跑道调度归 `src/sim/transit/air/`，滑行与起降归 `src/sim/vehicles/`） |
| `airfield_ops.js` | `src/render/transit/air/operations.js` |
| `aircraft.js` | `src/render/vehicles/aircraft.js`（机体与客舱装配，客舱空间数据归 `src/worldgen/vehicles/`） |
| `aircraft_wreck.js` | `src/sim/vehicles/aircraft-wreck.js` + `src/render/vehicles/`（解体、落点与残骸表现） |
| `broken_airframe.js` | `src/render/vehicles/broken-airframe.js` |
| `jet_hazard.js` | `src/content/airport/jet-hazard.js` |
| `runaway.js` | `src/content/airport/runaway.js` |
| `terminal.js` | `src/content/airport/terminal.js` |
| `terminal_passengers.js` | `src/sim/npc/airport-passengers.js`（旅客个人凭证、排队与登机） |
| `flight_deck.js` | `src/content/airport/flight-deck.js` |
| `luggage.js` | `src/content/airport/luggage.js` |
| `marina.js` | `src/content/marina/marina.js`（场所注册，幕墙与损毁按 §12.3 拆分） |
| `marina_arcade.js` | `src/content/marina/arcade.js` |
| `marina_ferry.js` | `src/content/marina/ferry-gate.js` |
| `marina_garden.js` | `src/content/marina/garden.js` |
| `marina_glasshouse.js` | `src/content/marina/glasshouse.js` |
| `marina_hall.js` | `src/content/marina/hall.js` |
| `marina_market.js` | `src/content/marina/market.js` |
| `marina_station.js` | `src/content/marina/station.js`（站体归帆影汇，R/A 换乘接入 `src/sim/transit/rail/`） |
| `marina_visitors.js` | `src/content/marina/visitors.js` |
| `ferry.js` | `src/sim/transit/water/` + `src/sim/vehicles/ferry.js`（班次与靠泊、船体运动与登乘分别管理） |
| `ferry_plan.js` | `src/worldgen/vehicles/ferry-plan.js`（甲板、客舱、乘员点位共用平面） |
| `capsize.js` | `src/content/marina/capsize.js`（船员行为归 NPC，倾覆运动归载具，剧情触发与结局留在内容层） |
| `islands.js` | `src/content/islands.js` |
| `swarm.js` | `src/content/swarm.js` |
| `newbay.js` | `src/content/newbay/newbay.js`（场所注册，楼层碰撞数据与外观按 §12.3 拆分） |
| `ferry_art.js` | `src/render/vehicles/ferry-art.js`（船体、跳板和随船人物表现，乘员身份归 NPC） |
| `island_art.js` | `src/render/island-art.js` |
| `impact_site.js` | `src/render/impact-site.js` |
| `board.js` | `src/render/board.js` |
| `district.js` | `src/content/powerplant.js` |
| `district_events.js` | `src/content/encounters/districts.js`（导演内核抽到 `src/app/encounters/director.js`，动物和外卖骑手归 NPC，电动车归载具） |
| `world_encounters.js` | `src/content/encounters/world.js` |
| `world_encounters_extra.js` | `src/content/encounters/world-extra.js` |
| `world_encounters_more.js` | `src/content/encounters/world-more.js` |
| `pranks.js` | `src/content/encounters/pranks.js` |
| `world_systems.js` | `src/content/systems/world.js` |
| `street_ecology.js` | `src/content/systems/street.js` |
| `indoor_systems.js` | `src/content/systems/indoor.js`（设施按 §20 注册物品和交互，保留场所专属效果） |
| `story.js` | `src/content/story/story.js` + `src/sim/tasks/`（章节内容与主线进度分离，舞台由 app 组装） |
| `opening_scene.js` | `src/content/story/opening.js` |
| `press_conference.js` | `src/content/story/press-conference.js` |
| `chapter2_arcade.js` | `src/content/story/chapter2.js` |
| `chapter3_cbd.js` | `src/content/story/chapter3.js` |
| `chapter4_5_mirror_metro.js` | `src/content/story/chapter4_5.js` |
| `chapter7_8_port_cape.js` | `src/content/story/chapter7_8.js` |
| `chapter9_10_sail_finale.js` | `src/content/story/chapter9_10.js` |
| `achievements.js` | `src/content/achievements.js` + `src/sim/achievements/`（成就定义、解锁和本局记录） |
| `casebook.js` | `src/content/casebook.js` + `src/sim/tasks/`（地区挑战及档案，保留独立进度） |
| `satire.js` | `src/content/satire.js`（保留趣闻与报价内容，费用经 §18 入账） |
| `channel.js` | `src/content/channel.js` + `src/sim/news/`（节目内容与频道调度分离） |
| `commute.js` | `src/content/street/commute.js` |
| `sewer_network.js` | `src/content/sewer.js`（布局移 `src/worldgen/sewer.js`，网格移 `src/render/sewer.js`） |
| `deeds.js` | `src/content/data/deeds.js` |
| `lots.js` | `src/content/data/lots.js` |
| `antics.js` | `src/sim/antics.js` |
| `burrow.js` | `src/sim/burrow.js` |
| `comedy.js` | `src/sim/comedy.js` |
| `event_npcs.js` | `src/sim/npc/events.js`（事件配置归 `content`，依赖 THREE 的场地测量归 `render`） |
| `evidence.js` | `src/sim/settlement/evidence.js`（关联来源、事故链和实收金额） |
| `mischief.js` | `src/sim/mischief.js` |
| `response.js` | `src/sim/vehicles/response.js` + `src/render/vehicles/`（救援任务与板车表现分开） |
| `road_damage.js` | `src/sim/roads/damage.js` + `src/render/roads/`（断口和高度变化、桥板碎片与材质分开） |
| `senses.js` | `src/sim/senses.js` |
| `scripts.lst` | 保留 `runtime/scripts.lst` 作为生成结果，声明来源见 §6 |

### 4.3 GDScript、场景与资源

- 保留根目录的三个场景、`project.godot`、`export_presets.cfg`，以及 `runtime/*.gd`、`runtime/menu.ogg`、`ui/` 和 `shaders/`。本轮不引入 `godot/` 子目录。
- JS 迁移时同步维护导出包含与排除规则、诊断脚本路径、构建脚本复制清单和 PCK 内容检查。保持现有 `res://` 场景、图标、着色器与音频路径。

### 4.4 `tools/`、`docs/` 与其余

| 现路径 | 目标 |
|---|---|
| `tools/check_*.{js,cjs,py,gd}`、`verify_plans.cjs`、`verify_wildlife.cjs`、`gameplay_checks.*`、`island_checks.*`、`flight_checks.js`、`ground_checks.js` | `tools/checks/` |
| `tools/build_bridge.sh`、`build_desktop.py`、`build_macos.sh`、`build_rtx_preview.py`、`fetch_desktop.py`、`check_macos.sh` | `tools/build/` |
| `tools/fit_lots.cjs`、`old_town_rooms.cjs`、`parcel_data.cjs`、`room_survey.cjs`、`light_survey.cjs`、`seed_city.cjs`、`old_town_businesses.json`、`old_town_reference.json`、`room_reference.json`、`floorplans_before.json.gz`、`render_cues.cpp` | `tools/data/` |
| `tools/xinwancheng.cjs`、`wanxinli.cjs`、`wanxinli.html`、`floor_atlas.html` | `tools/preview/` |
| `tools/ui_art/` | `tools/ui_art/`（保留） |
| `tools/__pycache__/` | 删除 |
| `docs/*.md`、`docs/central-tod.svg` | `docs/`（保留） |
| `docs/xinwancheng/`、`docs/wanxinli/` | 区分生成结果、手工源文件和文档引用图，按 §10 管理 |
| `native/*`、`bin/*` | 保留位置。涉及加载协议、诊断路径或材质通道时同步更新桥接实现和对应平台库 |
| `verification/`、`delivery/`、`engine/`、`.godot/`、`output/` | 作为本地产物管理，P5 核实重复内容和可重建性后再清理，保留基线 |
| 根 `README.md`、`THIRD_PARTY_NOTICES.md` | 更新工程结构表与文档链接 |

## 5. 公共机制与兼容条件

| 机制 | 迁移方式 | 必须保留的行为 |
|---|---|---|
| 建筑 | 按 §12 用稳定 ID 选取唯一的普通或特殊建筑定义 | 同一空间数据驱动外观、室内、通行、地图和交互，切层与重进时对象和损毁状态一致 |
| NPC | 人类和动物按 §13 共用身份、行为与交接接口 | 保留各自的生成、休眠和回收条件，场景切换时核对同一角色的归属 |
| 载具 | 按 §14 提取定位、乘员、碰撞与损毁的共用部分 | 各载具独立驱动，外卖骑手离车与复骑保持人车身份连续 |
| 道路 | 按 §15 统一分层通行查询 | 地下、地面与高架分别判定，破坏后通行与画面一致 |
| 公共交通 | 按 §16 协调轨道、公交、水运与航空的运营和换乘 | 同一班次的时刻、载具位置、开门条件与提示一致。设备修复后按线路复运，地面公交按运行方向和站台调度 |
| 世界管理 | 按 §25 复用街区激活、房间交接与缓存失效机制 | 区域重载不改变本局损毁、线路停运和主线进度。淘汰模型后仍能恢复原对象状态 |
| 物品 | 按 §20 复用已有物品实例和能力 | 生成、拾取、使用、损毁和重进后，库存与对象状态一致 |
| 章节舞台 | `src/app/tasks/story-kit.js` 管理生成、标记、提示、退出和资源释放，章节提供场景与步骤 | 多条提示的优先级、切章时的清理、重进后无重复对象 |
| 事件导演 | `src/app/encounters/director.js` 通过 `Encounters.register(options, registerContent)` 接入城区事件与全城奇遇 | 各自保留触发条件、冷却、抽取顺序和进度。切换空间或远距离跳转后，室外至少等 4 秒，室内至少等 6 秒。按 §21 验证整组占地和近期视野 |
| 交互 | `src/app/interact-registry.js` 统一 `scan/use/reset/update` 与描述符 | 保留距离、可见性、同分优先级和一次按键只触发一次的约束 |
| 环境 | 按 §24 共享时间、天气和水域查询，`src/sim/environment/weather.js` 发布独立的 `fogDensity` 和 `fogAmt` | 前者控制场景雾密度，后者控制雾粒子和精灵强度。以原 `TYPE_FALLBACK` 的各天气雾量为基准，分别核对室内外和天气切换 |
| 追捕 | 按 §17 统一派遣和预警，NPC 与载具按需复用追踪、移动和攻击逻辑 | 保留不同角色的移动、攻击预警、命中时机、分区升降警和脱离条件 |
| 定损与结算 | 按 §18 统一报价、抵扣、归因与结算 | 逐笔对照账本，复看结案单不重算赔付 |
| 破坏 | 按 §19 统一受损流程，保留各对象的响应 | 破口、碰撞、通行、连锁事故与修复同步 |
| 任务、奇遇、成就与新闻 | 按 §21–22 分别消费同一件事的结果 | 进度、冷却、解锁和播报分别维护，避免重复推进或入账 |
| 玩家 | 按 §23 拆分角色、移动、进食和排泄 | 保留手感、资源消耗、喷射与污迹判定 |
| HUD | 由 `src/app/hud.js` 生成快照字段，迁移 `controls.js`、`session.js` 和相关检查 | 对照 `notice`、`slackLabel`、`noise`、`type`，覆盖攻击前摇、标记、暂停与重开。新旧结果一致后再删除 `pursuit-ui3d.js` |
| 车流 | 保留 `citylife3d.js` 中的 CL3 和 `cars.js` 仍被调用的规则 | `game/update.js:125–133` 仍调用空的 `updateCars`。先迁调用点，再清理旧入口和独占逻辑。保留车流和音频内的同名函数，以及第二章宣传车仍依赖的 `G.cars` 接口 |
| 碰撞 | 对 `CONTACT3.ready` 为假的路径记录调用来源，拆分场景采样与碰撞判定 | 覆盖开局、重开、换层和无渲染检查。只在替代路径覆盖全部有效调用后移除旧网格，否则保留并说明用途 |
| 几何装配 | `src/render/kit.js` 提取共同缓冲和烘焙操作，各领域保留自己的 API | 几何分段、颜色、材质、归属区间、场景挂载和损毁行为按 §11 B 线核对 |

## 6. 加载、依赖与主循环

### 6.1 P1 保持两端启动协议

1. 为现有 classic script 建立一份机器可读的 manifest。每项记录路径、`provides`、初始化时必须具备的 `deps`，另列运行时才调用的接口和可选能力。将诊断入口与正式脚本分开。
2. 从 manifest 稳定生成 `runtime/scripts.lst`。首版逐项复现 P0 的顺序，未声明完整的旧模块保留相对顺序。声明与现有顺序冲突时先查明原因，禁止自动重排有顶层副作用的脚本。
3. 生成时报告路径缺失、重复提供者、缺失依赖和初始化依赖环。启动时校验必需入口，报错包含脚本与依赖链。保留真实可选能力、数据缺失和分阶段初始化的判断，逐项替换用于掩盖必需模块缺失的 `typeof`。
4. 平台引导脚本（现为 `runtime/platform.js`，P5 迁至 `src/core/platform.js`）必须先单独执行。`native/tide.cpp` 和 `native/desktop.cjs` 在第一份脚本执行后注入 `Tide.prefs`、`Tide.mobile`、窗口尺寸等，再执行其余脚本。`game/game3d.js:17` 已在顶层调用 `HERO3.load()`，提前执行可能读到默认角色。
5. 生成的清单随工程提供，保证编辑器直接启动。检查和打包前校验清单与声明一致。编辑器诊断仍可按需追加 `rail_inspect.js`、`diagnostics.js`，测试工具只向临时工程追加检查脚本。

### 6.2 长期迁往 ESM

等初始化依赖可解释、模块接口可独立验证后，逐个将模块迁到 ESM，由构建工具生成 VM 可执行的脚本。保留独立平台引导脚本和宿主调用的全局入口。只有在两端都验证设置注入、诊断、导出包和回退路径后，才考虑替换 `scripts.lst` 协议。ESM 全量切换不作为 P5 的完成条件。

### 6.3 主循环独立迁移

- 先记录 `runtime/session.js` 的 `tideTick`、`game/update.js` 的 `update` 与 `game/game3d.js` 的绘制调用关系。记录每个系统的执行条件、时间参数、提前返回、读写状态与执行次数。
- 保留 `tideTick` 的时间截断、计时器和输入处理、暂停重绘、音频更新和快照时机。命中顿帧期间，冷却等仍区分 `rawDt` 与缩放后的 `dt`。
- 以旧顺序注册系统。当前主动冲撞检查先于车流分支，`TideFire.tick` 先于常规主人和 NPC 更新，追捕随后处理。后台 NPC、登船、室内、坠落和结束分支分别保留。
- 用同一初始状态、输入、时间步序列和可控随机源对照新旧调用轨迹，定位首个不同的帧与字段。先完成等价迁移，任何时序调整另行评估并独立提交。

## 7. 分阶段计划

每个阶段可分成多个独立提交，每次只切换一个可验证的行为或接口。路径、检查入口、构建和导出规则随受影响的改动同步更新。保留上一个已通过验收的版本，出现差异时只回退相关改动。

### P0　保存当前版本，建立基线

- 盘点已修改与未跟踪文件，区分源码、正式资产、预览、产物和个人文件。为当前可运行版本建立可恢复的快照，记录版本、平台、原生库和运行配置。保留现有交付包，另存对应本次基线的构建。
- 按 §8 记录检查结果和已有失败。采集同机位截图、关键玩法状态与主循环调用顺序。记录测试用存档、输入、时间步、天气和随机条件，标明暂时无法复现的部分。
- 按 §12.4 记录建筑清单与代表样本，标明每栋的生成入口、稳定标识和需要保留的状态。
- 按 §8.3–8.4 录制交接和跨系统场景，记录换层、登乘和事故前后的对象身份、位置、移动控制方与定损，以及交互目标、任务进度、玩家和环境状态。
- 本阶段不删旧实现、不搬目录、不批量提交未跟踪文件。

**完成条件**　能恢复基线、复现代表场景，能区分已有问题与新增回归。A 线可从这里独立启动。

### P1　建立加载清单和依赖校验

按 §6.1 接入生成器与启动校验。沿用现有脚本路径和主循环，两端共用一份脚本顺序。保留已有检查工具的临时追加能力。

**完成条件**　生成清单与 P0 逐项一致。必需依赖缺失时能定位原因。原生端和便携端均能用非默认角色、窗口和设置启动、开局与重开，诊断入口可用。

### P2　逐个提取章节、事件与交互机制

按 §5 依次迁移章节舞台、事件导演和交互注册表。先用一个章节、两类事件和一组互相竞争的交互点验证接口，再扩展到其余内容。每次仅启用一套实际执行路径，避免重复触发。

**完成条件**　在目标可用的正常流程中，主线 11 章节点可推进，重复进出无残留。事件触发、目标选择、按键消费与基线相符，新增内容可通过注册接入。

### P3　整理几何装配，配合近景试点

按 §11 B 线先提取缓存、烘焙和克隆逻辑，再选一种可破坏街具验证顶点归属与修复。逐类迁移已有生成器。按 §12.4 用普通建筑和特殊建筑各一例验证组件复用与对象归属。A 线单独验证材质和精模，双方仅共享已确认的资源格式和装配接口。

**完成条件**　已迁移的模型保持几何、颜色、挂载、碰撞与损毁行为。每类有对照结果和回退方式。剩余生成器逐项排期，A 线与 P4 均可独立推进。

### P4　分离模拟与表现，独立迁移主循环

1. 先迁天气和 HUD，再拆碰撞、猫、追捕、车流、NPC 与服务调度。将 `contacts3d.js` 的矩阵、包围盒和足底采样留在渲染适配层。`citycats3d.js:300` 的清理规则通过注入的可见性查询获取结果。
2. 按职责拆分城市规划、室内布局与几何、车流与行人、事件和会话。每个模块写明输入、输出、状态归属和可独立验证的场景。
3. 按 §12 逐栋或按模板接入两类建筑，分离空间数据、模型与玩法状态。先比较新旧结果，再切换该批的唯一生成入口。
4. 按 §13–16 分批迁移。先用现有数据提供道路查询和 NPC、载具接口，再验证外卖骑手的人车交接。沿用现有运营时钟，依次验证轨道、客轮与飞机。每批保留旧入口作为回退选项，运行时只启用一个控制方。
5. 按 §17–24 分批接入现有逻辑。先分开账本与区域警戒，再逐类接入破坏和物品。任务、奇遇、成就、新闻沿用 P2 已验证的入口。玩家与环境分别核对时间步、输入、状态和表现。每批只切换已对照的部分。
6. 按 §25、§27–28 依次提取世界调度、表现、输入和流程接口。先核对换层与重进，再核对暂停、重开和资源释放。保留 §26.1 的物理分工与预算。
7. 在独立提交中按 §6.3 迁移主循环。保持行为的改动与调整玩法的提议分开处理。

**完成条件**　纯模拟可在不加载 THREE 的环境用固定查询数据完成一局初始化和多帧更新。真实场景的追捕、碰撞、HUD、暂停与结算和基线一致，主循环逐帧对照无未解释差异，§8.3–8.4 对应场景的控制权交接和状态连续性通过核对。

### P5　按职责迁移目录，清理与交付

- 依照 §12.4 核对全部建筑的分类与注册，移除已替换的重复分发逻辑。保留仍承载玩法的地区标记。
- 按 §4 小批移动 JS、工具和诊断脚本。每批同步更新 manifest、检查脚本的路径与源码插桩、临时工程复制列表、原生诊断路径、导出过滤器、构建脚本和文档命令。Godot 资源保持原位。
- 按 §5、§10 逐项核实旧车流、碰撞回退、假 DOM 和 2D 兼容逻辑。已完成替换且验证通过的部分单独删除，仍有用途的部分注明保留原因。
- 更新 README 和架构说明，生成交付包，核对 PCK 中的脚本、着色器、正式资产及诊断文件排除结果。

**完成条件**　干净检出后按文档可启动、检查和构建。两端导出包可开局并读取已有配置与跨局记录，检查实际执行且无新增失败，保留必要的兼容说明与回退版本。

### 玩法升级与迁移分开交付

P0 先记录现有行为，按 §29 保存可复查的场景。线路停运与任务中断可在对应接口稳定后单独接入。破坏升级按 §26.3 逐栋试点，每批保留原有整栋坍塌路径作回退。未接入新能力的建筑继续运行原逻辑。各批均需对照已迁移功能，避免把新规则提前写进等价迁移的基线。

## 8. 验收

### 8.1 按改动选择检查

以下命令使用当前仓库路径。P0 记录代表性基线，之后按变更范围选择相关项目，在完成修改和自查后集中执行。路径变化时当批更新命令。固定输入和原始对照见[验收记录](REFACTOR_PROGRESS.md#固定输入和随机序列)。

| 覆盖范围 | 当前命令 |
|---|---|
| 清单、初始化依赖和分层 | `node tools/build/scripts.cjs` |
| 无渲染模拟 | `node tools/checks/simulation.cjs` |
| 固定输入、开局、建筑目录与逐帧对照 | `node --max-old-space-size=5600 tools/checks/replay.cjs . verification/replay --game-rng` 后执行 `node tools/checks/compare.cjs verification/replay --game-rng` |
| 两次连续 11 章、任务档案、结算与新局 | `python3 tools/checks/check_gameplay.py --story --capture verification/story` |
| 日常外卖车发车、并线和骑姿 | `node --max-old-space-size=5800 tools/checks/delivery.cjs` |
| 喷射、上下层、污迹归属和天气 | `node tools/checks/verify_wildlife.cjs tools/checks/check_poop.js tools/checks/check_weather.js`、`python3 tools/checks/check_gameplay.py --spray` |
| 近景资产、贴图和交互 | `python3 tools/checks/check_gameplay.py --assets --capture verification/models` |
| 短任务实际触发、奇遇选址与释放 | `node tools/checks/verify_wildlife.cjs tools/checks/check_task_events.js tools/checks/check_encounter_sites.js tools/checks/check_districts.js` |
| 车厢与站台滑倒、板车装载和释放 | `node tools/checks/verify_wildlife.cjs tools/checks/check_rail_falls.js tools/checks/check_recovery.js` |
| 输入、中断和重开 | `node tools/checks/verify_wildlife.cjs tools/checks/check_input.js tools/checks/check_story_routes.js` |
| 楼层淘汰、局部坍塌和废墟 | `node tools/checks/verify_wildlife.cjs tools/checks/check_rooms.js tools/checks/check_sections.js tools/checks/check_ruins.js` |
| 同画质实机计时与画面对照 | `python3 tools/checks/profile_city.py --capture verification/city-sample`，对照截图另用 `--visual-only` 及独立目录，见[复测方法](PERFORMANCE.md#复测方法) |
| 脚本解析、城市规划、户型与老城区房间 | `node tools/checks/verify_plans.cjs` |
| 机场、频道 | `node tools/checks/verify_wildlife.cjs tools/checks/check_airport.js tools/checks/check_channel.js` |
| 分区追捕、屋顶 | `node tools/checks/verify_wildlife.cjs tools/checks/check_pursuit_regions.js tools/checks/check_roofs.js` |
| 定损、连带损失与警戒 | `node tools/checks/verify_wildlife.cjs tools/checks/check_balance.js` |
| 追兵与 HUD 预警 | `node tools/checks/verify_wildlife.cjs tools/checks/check_patrol.js tools/checks/check_tank.js` |
| 几何变形、碎片、修复与损毁规则 | `node tools/checks/verify_wildlife.cjs tools/checks/check_destruction.js tools/checks/check_balance_destruction.js tools/checks/check_enhanced_destruction.js` |
| 猫、车流与相关碰撞场景 | `node tools/checks/verify_wildlife.cjs tools/checks/check_cats.js tools/checks/check_cars.js` |
| 人物反应、滑倒与外卖骑手 | `node tools/checks/verify_wildlife.cjs tools/checks/check_humans.js tools/checks/check_attitude.js tools/checks/check_slips.js tools/checks/check_delivery.js tools/checks/check_rail_falls.js tools/checks/check_districts.js` |
| 高架与道路事故救援 | `node tools/checks/verify_wildlife.cjs tools/checks/check_viaduct.js`、`python3 tools/checks/check_gameplay.py --response` |
| 客轮登船、返程与航空 | `python3 tools/checks/check_islands.py --parts boarding return flight` |
| 跑道撞击与火灾 | `python3 tools/checks/check_gameplay.py --impact` |
| 海面与昼夜对照 | `python3 tools/checks/check_islands.py --parts ocean --capture verification/ocean` |
| 新湾城商铺与换乘 | `python3 tools/checks/check_gameplay.py --newbay` |

帆影汇在 Godot 验证场景中分别传入用户参数 `--verify --harbour-only`、`--verify --harbour-services`、`--verify --harbour-return`。建筑各项检查的覆盖范围见 §12.4。若 `verify_plans.cjs` 在进入 `room_survey.cjs` 前中断，老城区房间检查记为未执行。

`verify_wildlife.cjs` 只执行指定的完整路径，找不到文件时会报错。未指定路径时对全部 `check_*.js` 逐个创建新进程。它会加载 THREE，无渲染检查使用 `simulation.cjs`。HUD 检查直接读取快照。

### 8.2 行为、画面与结构

- **行为**　对照初始角色与设置、移动与碰撞、损失和追捕等级、事件触发帧、任务进度与结算。实机覆盖主线 11 章、机场、帆影码头、新湾城、屋顶、换乘、破坏、暂停和重开。
- **建筑**　每栋有且只有一个有效定义。核对普通建筑批量生成结果和特殊建筑专属路线，按 §12.4 记录实测与待补检查。
- **画面**　固定版本、硬件、分辨率、画质、机位、时间和天气。记录对照截图与测量条件，A、B 两线按 §11.7 分别评审。
- **结构**　依赖方向清晰，公共接口可独立验证，模拟层无需 THREE 或场景对象。文件超过 2,000 行只提示复查职责，不作为验收失败条件。
- **记录**　保存版本、命令、实际执行项、结果与差异说明。已有失败、环境阻塞和未测平台单独列出，未验证项保持待验收状态。

### 8.3 NPC、载具与公共交通的交接验收

下表列出迁移前后要对照的场景。§8.1 的脚本只覆盖其中一部分，缺项先实机记录，随对应迁移补检查。正常流程和中断流程都要检查重进与重开。

| 场景 | 核对结果 |
|---|---|
| 人物与动物 | 固定种子下核对身份、外观、作息和主角差异反应。猫上桥、下桥或随玩家换层后仍是原个体，升警不补猫。关门前未上车的猫留在站台，剧情橘猫按章节清理 |
| 外卖骑手 | 分别验证摔倒后复骑、原车已毁、返回途中再次受扰、车辆先被回收。检查清场、原车引用和骑手状态，禁止重复生成或隔空上车 |
| 道路与特殊车辆 | 核对老城接缝、高速并道、车顶骑乘、上下叠层和断桥。重放油罐车泄漏、消防灭火、板车拖离与救援失败，核对残骸、任务及每笔定损。第二章宣传车应从茶铺事件触发，经广场停靠后驶至影城。核对墙体、横车、跟车、路口、恢复行驶、翻车与重开 |
| 轨道 | 开门步行上下车，关门不能穿越。核对乘客跌落归队、共轨与分层线路的故障范围、列车打滑和脱轨。走通 §16.2 的换乘路径 |
| 客轮与飞机 | 跳板有人时延迟收起，靠岸可下船或继续乘坐。核对翻船触发和单次定损。T1 旅客依序值机、安检、验票、入座，飞机离位后廊桥封闭，驾驶挑战和事故结局保持原样 |

### 8.4 跨系统验收

按改动范围选取下列场景，与 P0 的输入、随机条件和逐帧记录对照。未被 §8.1 脚本覆盖的步骤保留实机记录。

| 场景 | 核对结果 |
|---|---|
| 连环撞车后跨区脱逃 | 按 §18 核对打滑抵扣、三车总额和事故来源。分别核对事发区、玩家所在区的警戒变化。脱离追捕后累计定损不减少 |
| 破墙、坍塌、离开再返回 | 对照破口、碰撞、可通行范围与碎片清理，坍塌时抵扣同栋已收费用。火灾蔓延和扑灭保留原时序 |
| 多个可交互目标重叠 | 物品、乘车口和任务点同时可用时，提示、高亮和执行目标一致。中途目标失效或换层后无残留操作 |
| 切换短任务、触发奇遇与播报 | 主线和地区挑战按原条件推进。同局成就不能跨局拼接。电视与大屏播放同一进度，回顾、重进和复看结案单均不增加费用 |
| 三名主角进食、蓄力与喷射 | 对照体力、肚量、配方、消耗、落点和任务计数。核对桥面与下方街道互不误触，离开污迹再踩时按原条件判定 |
| 昼夜、天气与海面 | 对照暂停恢复、室内外雾量、岸线、浪花、船尾航迹和跳板接缝。切换画质后，天气进程、靠泊和登船判定不变 |

世界管理、线路停运、任务中断、局部坍塌与各系统重开检查见 §29。新增场景须单独记录覆盖情况。

## 9. 风险与回退

| 风险信号 | 处理方式 |
|---|---|
| 启动后角色或画质设置恢复默认值 | 恢复上版脚本顺序，检查第一份脚本后的设置注入时机 |
| 任务重复生成、同一按键触发多次 | 暂时切回该内容的旧入口，检查注册、注销和优先级 |
| 火灾、命中、追捕或结算提前一帧 | 回退对应系统的调度改动，按首个差异帧检查分支、时间步和随机数消费 |
| 拆分后整片偏亮、贴图错位或损毁错件 | 切回该类模型旧装配路径，逐项核对色彩空间、UV、索引和归属区间 |
| 同一栋楼重复出现、入口错层、存量重置或损毁错位 | 按建筑 ID 恢复上一版定义和配套状态映射，核对楼层标识、坐标变换与对象归属 |
| 离车后骑手仍随车走、换乘后人物重复或事故重复计费 | 回退发生交接的那一批，按时间顺序核对对象、所在空间、控制方和事故记录，恢复原调度入口 |
| 楼层缓存还原了已毁构件，或清理碎片后玩家坠空 | 暂停该楼的局部坍塌试点，核对分区状态和楼层缓存失效条件，保留原整楼路径 |
| 仍有故障时因单件修复、重新进站或切换区块而误复运 | 核对本局停运记录与设备故障的清除时机，将线路状态从场景缓存中移出 |
| 编辑器能跑，检查或导出包缺脚本 | 对照 manifest、临时工程、导出过滤器和 PCK，连同路径引用一起回退该批移动 |
| 旧存档、无渲染检查仍走兼容路径 | 保留相关实现，补齐替代方案和回归样例后再决定移除 |

## 10. 本轮方案选择

| 议题 | 采用方案 |
|---|---|
| 建筑分类 | 仅普通（`standard`）与特殊（`special`）两类。按单栋的生产方式选择，地区、用途、建模工具和画质独立设置，详见 §12 |
| NPC | 人类与动物统一管理，通用行为与专属行为组合，保留动态人口、常驻动物及各自调度，玩家独立（§13） |
| 载具 | 汽车、电动车、列车、船舶、飞机共用基础能力，运动与事故保留专属规则（§14） |
| 道路 | 统一道路数据和分层查询，保留特殊路段与原有通行规则（§15） |
| 公共交通 | 原轨道交通系统扩展为公共交通系统，协调线路、运营、登乘和换乘。站体归建筑，乘客归 NPC，交通工具归载具。受损线路按 §16.4 处置，地面公交按 §16 接入 |
| 追捕 | 独立管理分区警戒、岗位、派遣、搜索和脱离。追兵实体归 NPC 或载具（§17） |
| 定损与结算 | 统一账本、归因、结案与赔付。连带损失按全额计入，警戒热度独立计算（§18） |
| 破坏 | 共用受损流程，保留对象专属后果。火灾、爆炸等局部影响归破坏系统。另行升级分区坍塌与可交互废墟（§19、§26） |
| 物品与交互 | 物品按能力统一管理，交互系统独立负责选择目标和提交操作（§20） |
| 任务、奇遇与成就 | 三者独立。主线、短任务、地区挑战和委托归任务，城区与全城奇遇共用调度。主线必需目标被毁且无现有完成路径时，本局主线中断，可继续自由探索（§21） |
| 新闻 | 独立管理快讯、频道与回顾，复用已发生的事件和定损结果（§22） |
| 玩家 | 三名主角共用玩家系统，排泄与污迹作为内部模块（§23） |
| 环境与设置 | 时间、天气、自然环境、海洋、海浪、水面和岸线归环境，画质归设置（§24） |
| 世界管理 | 独立协调街区、楼层、载具空间的激活与交接。保留原有动态人口、缓存和加载预算（§25） |
| 物理与碰撞 | 统一查询，保留 JS 逻辑碰撞与局部 Jolt 模拟（§26） |
| 地图与导航 | 统一全城图、小地图、楼层图及玩家目的地。NPC 和车辆继续自行选路（§27） |
| 镜头、输入与 UI | 三者独立。特殊镜头统一接管，输入区分操作场景，HUD 归 UI（§27） |
| 音频、设置与存档 | 三者独立。保留现有跨局档案和配置，不增加中途读档（§27） |
| 渲染、动画与特效 | 渲染负责提交和画质，动画与特效各自维护表现逻辑，沿用已有模型、骨骼和效果预算（§28） |
| AI 与寻路 | 共用基础查询、局部避障和寻路工具，行为与选路留在对应系统（§28） |
| 游戏流程、资源与调试 | 游戏流程独立，资源缓存按原所有者管理，诊断与测试沿用现有入口（§28） |
| 模块化 | 近期使用 classic script 和自动生成的清单，长期渐进迁移至 ESM，切换条件见 §6 |
| Godot 路径 | 场景、GDScript、UI、音频和着色器继续放在原位置 |
| 资产管理 | 可重复生成的预览模型和网页保留生成器及生成说明，输出不入库。手工源文件、选定的参考图和文档引用图单独核实。正式大型二进制资产使用 Git LFS，交付前验证可完整拉取和导出 |
| 2D 兼容 | 分批删除已停用的绘制与输入分支，先用历史存档样本核实分数键、角色和设置的读写。保留仍需读取的旧键或迁移逻辑。`shitty-mouse.scores.v1` 的旧分数与 `shitty-mouse.claims.v1` 的赔付金额分开处理 |

## 11. 建模层专项评估（2026-12-23 补充）

> 对象：三维模型的生成、装配、合批与提交方式，以及近景画质路线。沿用 §3.2 的技术栈与玩法边界，画质变化按 §11.7 独立验收。

### 11.1 结论

1. **程序化留在布局与装配层**：城市数据、楼层平面、路网、摆放、变体与远景 LOD 继续运行时生成；不做全城手摆，也不把整城换成外部资产。
2. **近景画质走“模块化精模 + 程序化装配”**：主角、常见家具道具、近景立面模块与常见载具改用高细节模型、贴图和材质；程序化负责拼装、调色与变体（§11.6 A 线）。
3. **几何装配/合批内核收敛只作为可维护性整理**：统一十几套重复 builder、消除约定漂移，但不提高画质（§11.6 B 线）。

渲染出口（`runtime/submit.js` → `native/tide.cpp` → Godot RenderingServer）与表面系统（`SURFACE3`）保留；外部精模需要新增资产接入通道（§11.6 A 线）。

### 11.2 现状

- 全程序化：`FORM3`（`bevel`/`cushion`/`loft`/`tube`/`crown`/`frond`，`game/util3d.js:597`）与 `TIDE_KIT`（`runtime/aerokit.js:58`）的单位件拼装；贴图多为 canvas/`DataTexture` 运行时生成。游戏内无外部模型资产；唯一例外是 `game/z4_mesh.js` 的 Base64 Z4 网格，`docs/xinwancheng/*.glb`、`docs/wanxinli/*.glb` 只是概念模型，不进游戏。
- 合批：按材质或材质通道合并成 `BufferGeometry`；建筑有 LOD0/1/2（`game/citybuildings3d.js`）；多处以格网区块合并（`citybuildings3d`、`cityprops3d`、`fillkit3d` 为 32 格，`citygreen3d` 为 48 格）。
- 角色：`RIG.bake` 烘焙顶点色网格（`game/rigkit.js:131`）；人物走 `skinOf` 蒙皮（`:219`），鼠、猫、宠物按关节挂刚体网格。
- 损毁：`CITYPARTS` 记录顶点区间（`game/cityparts3d.js`），破坏时按区间弯曲/裁切/隐藏。
- 提交：所有 `THREE.Mesh`/`InstancedMesh`/`SkinnedMesh` 经 `runtime/submit.js` 的 `__bridge`（1 几何 / 2 材质 / 4、13、14 实例 / 5 提交 / 10 骨骼）交给 `native/tide.cpp`。

当前画质上限的具体来源（对照 `docs/xinwancheng/game-shops.png`、`game-railBlueOut.png`、`game-atrium.png`）：

- **造型**：建筑、货架、商品、柜台、墙面与天花以盒/柱/平面和少量倒角件拼装；缺线脚、接缝、凹槽、把手、管线、杂物等近景层次。
- **贴图/材质**：`fillkit3d` 贴图 128px，`SURFACE3` 通用细节贴图 256px，LOD1 立面 256×512（`game/citybuildings3d.js:1615`）；法线贴图只用于海水/湿地面（`game/citywater3d.js:1528`、`game/world3d.js:437`），没有随模型走的法线、粗糙度、AO 贴图或贴花。
- **LOD 与预算**　通用建筑渲染器的近景精模上限 `LOD0_CAP = 10`（`game/citybuildings3d.js:44`），其余为 LOD1 盒体 + 立面贴图，远景为全局剪影。
- **着色**：`shaders/surface.txt` 的三阶 Risograph cel 着色把明暗压成少数色阶；几何和贴图缺高频细节时，画面接近“白模上色”。
- **密度**：`cityinteriors3d` / `cityprops3d` 以必要设施为主，大空间的陈设、标识、贴花与杂物少。

### 11.3 重复实现清单

几何装配/合批没有共享层，至少十几处各自实现（下表只列“缓冲/烘焙/合并”这一层）：

| 文件 | 实现 | 用途 / 特点 |
|---|---|---|
| `game/fillkit3d.js` | `api.merge:281`、`Batch:307`、`Kit:335` | 绿地/工地；按材质合并，32 格分块，远景只留 base 层 |
| `runtime/aerokit.js` | `TIDE_KIT.Kit:58` + `RIG.bake` | 机场/码头/新湾城/离岛；按 kind 分组，保留可破坏 owner 区间 |
| `game/rigkit.js` | `bake:131`、`meshOf:211`、`skinOf:219` | 角色与轻量道具；每个顶点可带颜色与 finish（写 UV.x），可生成蒙皮网格 |
| `game/props3d.js` | `Bake:196`、`Kit:418` | 街具/家具（`F3` 共用）；按材质通道分桶，自记 `ranges` 供破坏系统使用 |
| `game/citybuildings3d.js` | `Bucket:251`、`makeMesh:502` | 普通建筑，UV 图集 + 顶点色，LOD0/1/2，32 格分块 |
| `game/cityprops3d.js` | `bases:874`、`newBucket:894`、`emit:926`、`ChunkBuilder:967` | 街道器件；基础件先 `toNonIndexed()` 展开，按 32 格分块与材质分桶 |
| `game/cityinteriors3d.js` | `Batch:2560`、`finishBatch:2647`、`appendGeo:2684`、`mergeFurnitureRoots:2727` | 室内楼面与家具；按索引展开成非索引网格，按材质通道分桶，记录面板/碰撞区间 |
| `game/citygreen3d.js` | `Buf:128`、`newBuckets:3343` | 公园/广场；TypedArray 预分配缓冲，finish 存 `Uint8Array` 再写入 UV.x |
| `game/cityworks3d.js` | `Buf:244`、`Painter:286` | 厂区/工地；手写盒子/圆柱面，`CITYPARTS.mark` |
| `game/citywater3d.js` | `newBatch:442`、`vtx:475`、`quad:484` | 水域码头与船；局部变换 + 合批 |
| `game/cityroads3d.js` | `Bucket:401` | 路面/标线/护栏；`quad`/`tri` 记录 `CITYPARTS.mark` |
| `game/citylife3d.js` | `paintGeo:219`、`boxGeo:231`、`cylGeo:238`、`sphereGeo:245`、`mergeGeos:251` | 车流载具；逐车合并几何，另有 `RIG.addPart` 路径 |
| `game/cityinteract3d.js` | 本地 `Kit:280` | 街道可交互物件；`FORM3.bevel` + 自建缓冲 |
| `runtime/pranks.js`、`runtime/district_events.js`、`runtime/world_encounters.js` | `model:22`、`makeModel:69`、`makeModel:86` | 三份流程相似、参数与挂载行为有差异的缓存烘焙助手：`RIG.addPart` + `RIG.bake` + Lambert 材质，按 key 缓存后 `clone()` |

说明：`runtime/newbay_model.js` / `newbay_skin.js` 的参数曲面 patch 属于单场地异形造型，不按重复实现处理。

### 11.4 已经出现的约定漂移

1. **顶点色色彩空间不统一**。`game/three.min.js` 为 r149，默认 `legacyMode`，`new THREE.Color(hex)` 不会自动转换。`citygreen3d.js:111`、`cityinteriors3d.js:2596`/`:2691`、`props3d.js:250`、`rigkit.js:25` 手动 `convertSRGBToLinear()`（`citygreen3d.js:111` 上方注释写明“不做这一步，木色 / 铺装会整片发白（实测）”）；`cityprops3d.js:372`、`citywater3d.js:74`、`citybuildings3d.js:286`、`citylife3d.js:219` 直接使用 `THREE.Color` 的原始 sRGB 分量。着色器 `shaders/surface.txt:247` 以 `base*=COLOR` 在光照前相乘，同一套着色器里两种写法并存，没有统一规则。
2. **finish 表达三条路并存**：按独立材质分桶（`fillkit3d`、`cityinteriors3d` 部分路径）、把 finish 编号写进 `UV.x`（`props3d`、`citygreen3d`、`rigkit`、`TIDE_KIT`）、走独立 UV 图集（`citybuildings3d`、`cityprops3d` 的招牌/广告）。
3. **索引策略不同**：`citybuildings3d`、`cityroads3d`、`cityworks3d`、`citygreen3d` 保留索引；`cityprops3d`（`bases()` 先 `toNonIndexed()`）、`cityinteriors3d`（`Batch` 按索引逐顶点展开）、`fillkit3d`（`api.merge` 先 `toNonIndexed()`，`:291`）输出非索引网格。同样的基础件在不同路径里顶点规模不同。
4. **损毁/归属接口三套**：`CITYPARTS` 区间接口——`mark`/`finish`（`cityroads3d`、`cityworks3d`、`citygreen3d`、`citywater3d`）与 `bind`（`cityinteriors3d`、`aerokit`）；`props3d` 自有的 `ranges` Map；`cityprops3d` 的 `CONTACT3.cityPart`。
5. **缓存助手的差异**。`district_events.js:69` 与 `world_encounters.js:86` 使用 12 段圆柱、9×6 球体，允许旋转圆柱，返回克隆体交给调用方挂载。`pranks.js:22` 使用 16 段圆柱、10×7 球体，并在返回前执行 `world.root.add(m)`。三处的缓存和名称前缀各自独立。`rigkit.js:342` 的 `makeModel` 返回含更新与释放方法的包装对象，另行保留。

每加一种表面类型、色彩规则或顶点区间需求，都要改 N 个实现；漏改不报错，只表现为局部亮度、质感或破坏行为不同。这是实际的维护成本，不是假设。

### 11.5 路线选择

- **全量手摆 / 全量外部资产**：不可行。整城建筑、上千层室内、街具与车流由参数批量生成，手摆资产或 GLB 撑不起这个密度，`CITYPARTS` 顶点区间、LOD 与碰撞也要逐件重做。
- **纯程序化精修**：继续在代码里给每个模型堆细节，能提升但成本按资产数线性增长，观感上限低于精模；只作为补杂物、变体和贴花的辅助手段。
- **模块化精模 + 程序化装配（采用）**：精模只覆盖近景高频资产，数量可控；布局、变体与远景继续自动生成。渲染出口与 `SURFACE3` 保留；需要整理的是“几何装配/合批”（B 线）与“近景资产来源”（A 线）。
- **现有可复用通道**：`WorldOverlay` + `BuildingSlot.replace_building_id` 可把某栋楼的室外壳换成 Blender 导出的 `.glb`（`runtime/building_slot.gd`、`runtime/main.gd:581`、`game/citybuildings3d.js:5091`）。当前只换室外壳：进入室内会隐藏，未接碰撞与破坏，适合先做地标/单体试点。道具、角色、载具与室内家具没有现成加载路径；`game/z4_mesh.js` 的自解码网格是 JS 侧唯一外部网格先例。
- **材质限制**：`runtime/submit.js:242–255` 将 `normalMap` 用于类型 19 的海水路径，其他材质复用该槽传递细节图集或自发光贴图。普通模型的粗糙度以标量提交，缺少独立的法线、粗糙度和 AO 贴图通道。`shaders/surface.txt` 的混合材质还会读取 `UV.x` 作为表面编号。精模接入必须先验证材质传输以及贴图坐标和表面编号能否共存。

### 11.6 两条工作线

#### A 线　近景画质升级（P0 后独立启动）

**A1　先用一件样品打通资产与材质通道。**

- 以有贴图的货架为样品。构建期将 GLB 烘成工程内资源，记录单位、朝向、轴心、顶点、法线、UV、索引、材质槽、LOD、碰撞代理和可破坏子件。运行时优先构建 `THREE.BufferGeometry`，沿用 `submit.js`、`CITYPARTS` 与 `CONTACT3`。静态建筑外壳可继续使用 `BuildingSlot`，单独注明损毁时的隐藏或替换规则。
- 沿 `submit.js → native/tide.cpp → shaders/surface.txt` 核对贴图槽位、采样空间与缓存更新。为普通模型验证颜色、法线、粗糙度、AO 的传输和采样，明确切线空间的来源。保留海水、已有细节图集、自发光和无贴图模型的兼容路径。
- 保留有贴图模型完整的 UV，材质编号通过独立材质槽或单独属性传递。逐项开关贴图，用侧光、近景和昼夜画面对照确认实际生效。未打通的通道记录为限制，暂缓依赖该通道的批量资产制作。

普通建筑室内的家具实例化路径目前会取 `obj.material[0]`。A1 要用多材质货架核对每个材质槽、子件和实例的碰撞与损毁归属，避免整件只显示首个材质。

**A2　确定风格和预算。** 用同一件样品比较手绘 cel 与带表面细节的材质方案，结合现有三阶着色选择风格。将每件 2–4 级 LOD、约 1K 贴图作为试算起点，按屏幕占比调整。记录调色区域、合图方式、碰撞代理、破坏分件与资源命名。在扩大试点前按 §11.7 填写预算。

**A3　试做一家便利店和花枝鼠。** 先做约 10 件高频资产，包含货架、商品组、冷柜、柜台、门、灯具、墙地材质等，补齐标识、贴花和必要陈设。花枝鼠单独核对关节挂点、比例、动作、接地和碰撞；在 A1/A3 中明确角色采用按关节分件挂接还是蒙皮，并验证与现有动作通道一致。保留旧配方，能够切回相同场景进行对照。

用试点资产检查跨建筑复用。普通商铺、老城超市和新湾城的湾角便利对照货架，帆影汇对照橱窗与玻璃分隔。只替换对应模型，保留各店的陈列、库存、设备与交互规则。

**A4　通过试点后逐类扩展。** 先覆盖高频室内道具，再扩展到其他角色与服装、沿街店面和门窗、街具、树木与常见载具。原估计的 50–150 种室内资产仅供估算工作量，按复用频率和屏幕占比确定批次。布局、变体、远景体量和中远景 LOD 继续程序化生成。

#### B 线　几何装配整理（架构 P3）

只提取已经验证可复用的缓冲、变换、法线、颜色、索引、包围体、合批与烘焙逻辑。保留 `P3.Kit` 的道具语义、`TIDE_KIT` 的归属区间、`RIG` 的骨架和动作。A 线可使用已验证的接口，无需等待全部生成器迁完。

| 批次 | 迁移对象 | 重点核对 |
|---|---|---|
| 1 | `pranks`、`district_events`、`world_encounters` | 共享烘焙和克隆流程，保留独立缓存、细分参数、旋转、命名与挂载职责，防止同名键串用 |
| 2 | `cityinteract3d` 本地 Kit、`fillkit3d` | 用一件可破坏街具验证材质、区间、弯曲、碎片和修复，再扩展到分块 |
| 3 | `citygreen3d`、`cityworks3d`、`citywater3d` | 顶点颜色、分块尺度、局部变换与 owner 区间 |
| 4 | `cityprops3d`、`cityinteriors3d` | 索引展开、图集、面板、家具与碰撞归属 |
| 5 | `citybuildings3d`、`cityroads3d`、`citylife3d` | 建筑 LOD、路面损毁、车流更新和载具材质 |
| 6 | `TIDE_KIT`、`RIG` | 仅替换可复用底层，保留挂点、蒙皮、动作和释放方式 |

**先保持外观，再单独修正颜色。** 迁移时标注输入颜色和既有转换方式，避免二次转换。新资产采用明确的线性顶点色约定。旧资产如需转为线性空间，另做有意的画面变更，保留前后对照，通过评审后更新对应基线。

**按用途选择数据格式。** 未贴图的混合材质可沿用 `UV.x` 编号，图集与带贴图模型保留正常 UV。索引与非索引路径先保持原布局，改变索引时验证顶点归属和破坏区间。分块、归属、蒙皮作为可选能力。

### 11.7 验收与回退

**执行范围**　第一阶段未要求回溯测量重构前的性能。其后在当前画质下比较优化前后两份工程，全面美术升级仍单列。A2 先按[近景模型与资源预算](CLOSE_UP_ASSETS.md)约束各档三角面数、共享图集和合批方式，结合实机材质与交互检查决定能否扩展。

**共同测量条件**　P0 固定硬件、分辨率、画质、机位、时间、天气与加载路径。记录版本、采样时长、预热方式和多次测量的波动范围。下表的本机对照为本轮重构收口后、性能改动前的 A6 与 A7，两次各 2,700 帧。详见[采样条件和原始记录](PERFORMANCE.md#复测方法)。A2 应按实际试点资产与机位另测，未填预算前不判定试点达标。

| 指标 | P0 基线与波动 | A2 允许上限 | 试点实测 |
|---|---|---|---|
| 同机位可见三角面数 | 仅取得提交队列峰值 2,066,806–2,072,536，屏幕唯一可见面数未测 | 待定 | 待测 |
| 峰值显存（MiB） | 2,076.1–2,140.1 | 待定 | 待测 |
| 帧耗中位数与 P95（ms） | 中位数 14.38–14.47，P95 22.86–22.99 | 待定 | 待测 |
| 冷启动至可操作时间（s） | 17.868–17.880，沿用系统文件及着色器缓存 | 待定 | 待测 |

- **A 线**　对照便利店全景、货架近景和花枝鼠动作，逐项确认轮廓、材质层次、陈设密度和交互目标可读性。验证碰撞、损毁、动画、LOD 切换与预算。未通过时切回旧资产，缩小试点或调整规格后再扩展。
- **B 线**　将 A 线资产保持在同一版本，逐类对比几何、亮度、材质和场景挂载。执行 §8 对应的损毁检查并复核弯曲、裁切、隐藏与修复。帧耗和加载时间超出基线波动范围时查明原因，未解释的回归阻止该批切换。
- **范围**　保留程序化生成和装配，不做全城手摆或全量 GLB 替换。画质试点、几何整理和目录迁移分别提交，可独立回退。

## 12. 建筑生产方式与迁移

出生屋拆除 A、B 两条跨层管道，原管口恢复为可通行、可破坏的楼板。保留通往阁楼的木梯、院中鼠洞及全城下水道网络。

### 12.1 每栋建筑只选一种生产方式

**新建一栋楼时，先看通用生成器能否用现有配置表达设计。** 能表达就选普通建筑。需要为这栋楼单独维护平面、结构、出入口或跨层连接时，选特殊建筑。只换招牌、材质、家具或店铺内容，沿用原分类。

| 类别 | 作者提供什么 | 由谁生成 | 典型建筑 |
|---|---|---|---|
| 普通建筑（`standard`） | 地块、用途、层数、风格、户型与陈设配置 | 通用生成器批量产出外观与逐层布局 | 常规住宅、写字楼、商场、酒店、学校、医院、厂房、海角里街屋 |
| 特殊建筑（`special`） | 专属平面或生成器，注明需要覆盖的部分 | 专属定义负责整栋楼，可调用通用组件补齐其余部分 | 老城区出生屋及阁楼、八户手工住宅、老城超市与商场、新湾城、帆影汇、白帆机场 T1 |

分类落实到单栋建筑。老城区可以同时有两类建筑。同样是商场，通用商场选普通，新湾城选特殊。特殊建筑只需一张专属户型表时，沿用通用的墙体、门窗和家具装配，无需编写整套生成器。商铺、楼层、站厅和附属空间随所属建筑装配，保留各自的用途和玩法。

建议用独立字段 `production` 表示分类，只接受 `standard` 与 `special`。`kind`、`use` 继续表达用途，`newBay`、`marina`、`airport`、`legacy` 等旧标记按实际用途保留或迁移。手工平面、程序化造型和 GLB 都是制作手段。`shared` 只存放复用能力。画质、LOD 和损毁要求对两类建筑同样适用。

**跨层通行。** 普通单层楼没有跨层井道，两层小楼只设楼梯，三层及以上保留电梯和楼梯。地块定址后统一确定井道，入口、家具、层间落点、地图和交互均按实际布局生成。特殊建筑沿用专属图纸，包括白帆机场 T1 的两层公共电梯和到达旅客楼梯。

### 12.2 从设计到运行时

1. **确定身份和入口。** 城市规划保留地块、地址和建筑 ID。老城缺少稳定 ID 的对象先按原地块及设计键建立对照表，避开会随排序变化的数组下标。加载时检查 ID、分类和生成入口。缺失、冲突或找不到专属定义时报告具体建筑，禁止自动补建一栋普通楼。
2. **生成空间数据。** 每栋楼只维护一份权威布局，记录坐标原点与轴向、楼层标识与实际标高、外轮廓、入口、房间和跨层连接。按需补充碰撞范围、交互点和可破坏部件标识。简单住宅可从原网格读取，复杂场所可提供曲线和专属查询。保留现有按层加载能力。
3. **装配与注册。** `worldgen` 产出布局，`render` 按布局装配外壳、室内、材质与远近景。碰撞、导航、地图和交互共用楼层与入口标识。`sim` 经查询接口取得通行与对象状态。库存、门锁、损毁等可变状态跟随逻辑对象，换层、切换 LOD 或重建模型时按原有规则恢复。
4. **复用资产。** 门窗、货架、灯具、墙地材质等按 §11 共用资产与组件。专属造型可独立制作。相同模板的多个实例各自绑定碰撞和损毁对象，破坏其中一个只影响该实例。制作预览与游戏读取同一版空间参数，静态预览只验造型，通行、交互和损毁以运行时结果为准。

### 12.3 现有建筑怎样接入

#### 普通建筑

`game/cityplan3d.js` 结合地块与地址数据生成建筑，`game/citybuildings3d.js` 负责通用外观，`game/cityinteriors3d.js` 按楼层生成室内。现有外观循环跳过机场、帆影汇和新湾城。迁移后由建筑定义统一选择生成入口，保留原地块分配、生成顺序和随机数消费顺序。共用家具模板时核对尺寸、朝向、材质槽及 `CITYPARTS.bind` 的实例归属。

#### 特殊建筑

**老城区核心沿用手工平面和网格。** `game/map.js` 的 `LOT_PLAN` 在 4×5 街区中定位地块。`house.js` 建出生屋、阁楼、超市与商场，并将 `designs.js` 的八户平面写入网格。

- 保留地面与阁楼网格、门洞、木梯和商场夹层扶梯。`world3d.js` 继续按网格表现墙体与屋顶，沿用原有室内外切换流程。
- `furniture3d.js` 整层烘焙时保留逐件碰撞、损毁区间和门盖挂点。核对物件顺序、容器 `src`、库存与掉落。

**新湾城（`xinwancheng`）保留专属曲面与多层换乘。** 从 `runtime/newbay_model.js` 提取中庭、回廊和外壳参数，供建模、碰撞与预览共用。保留 B2、B1、1F 至 5F 共七层，1F 对应 `streetLevel = 2`。

- `newbay.js` 的 `solid` 当前按绘制分组推算楼层。改为显式传入楼层标识，读取实际标高，统一处理局部坐标到世界坐标的 180° 旋转与平移。调整绘制顺序后碰撞仍应落在原楼层。
- 外墙破洞依赖非索引三角形区间，保留隐藏和修复规则。`newbay_interiors.js` 中湾角便利的陈设与互动设备分别核对。
- `tools/preview/xinwancheng.cjs`、`tools/preview/wanxinli.cjs` 在拆分参数后同步更新引用。`ui/new_bay_map.gd` 可保留示意图坐标，按楼层与入口标识核对点击目标和实机落点。

**帆影汇（`marina-tod`）由同一份轮廓驱动建筑和通行。** 以 `runtime/marina_form.js` 的五层轮廓、北翼、门轴与层高为依据。把 `marina_layout.js` 的平面数据与壳体、内装分开，保留 `marina_skin.js` 的曲面幕墙。

- 区分主体局部坐标与北翼世界坐标。站厅、商场和花园共用连接点，`stage` 预加载的楼层交给 `into` 接管，进入时避免重复生成。
- 每块幕墙玻璃的内外表现、碰撞和破损共用同一对象。`marina_market.js` 的橱窗与可破坏隔断保持对应。

**白帆机场 T1 保留旋转坐标系。** 由 `runtime/airport_layout.js` 和 `terminal_frame.js` 提供布局与坐标变换。房间、门洞和登机桥使用同一变换，核对进出方向和碰撞。航班调度归公共交通，旅客和地勤归 NPC，飞机与地勤车辆归载具，场务设施与运作继续由机场模块协调。

### 12.4 迁移顺序与验收

- **P0 记录现状。** 固定种子和存档样本，列出建筑 ID、地块、地址、拟归类别、现有入口和关键状态。保存下表路线的布局、截图与交互结果。已有失败按 §8 单列。
- **P3 验证复用。** 用一栋普通住宅和一户老城手工住宅验证同一件家具的装配、碰撞、破坏和恢复。只切换装配实现，画质替换按 §11 A 线独立验收。
- **P4 分批切换。** 先接入普通建筑模板，再依次接入老城区核心、新湾城、帆影汇和 T1。每批离线对照新旧布局，实机只启用一条生成路径。专属模块可以复用通用函数，禁止再次注册整栋建筑。
- **P5 清理旧入口。** 全量核对建筑清单，要求分类缺失、未知分类、重复 ID、重复生成及专属定义缺失均为零。确认旧入口没有调用方后再删除，按 §4 迁移目录。

| 验收对象 | 必查结果 |
|---|---|
| 普通建筑 | 固定输入下逐栋核对数量、地址、楼层和入口。抽查住宅、商铺及海角里街屋，换层、进出和 LOD 切换后物件无重复、交互仍可用 |
| 老城区 | 用 `tools/data/old_town_rooms.cjs` 所读的住宅和商铺参考数据核对八户、超市与商场。实机从出生屋上阁楼并返回，检查房间可达性、翻找库存、商场扶梯及老城外缘通行 |
| 新湾城 | 从南北入口进入，检查中庭、湾角便利和 B1 停车场。分别走通 5F 海湾线站厅与 B2 通往 B3 中央线站厅的路线，核对客梯和付费区电梯、破洞与修复 |
| 帆影汇 | 从 3F 共用站厅到 1F 轮渡入口并返回，检查 4F 花园、预加载交接与重复进出。打破并修复同一块玻璃，从内外两侧验证可见性与通行 |
| 白帆机场 T1 | 结合 §8 的机场检查与实机路线，核对旋转后的入口、候机区、登机口与登机桥 |
| 两类共用 | 在固定样本中注入重复注册和专属定义缺失，确认能定位到建筑 ID。比较换层、重进、读档前后应保留的状态，并实际演练回退 |

以上是验收目标。§8 的现有脚本未覆盖的部分，先记录实机结果，再随对应迁移补充自动检查。

**普通建筑改为特殊建筑时**，保留建筑 ID、地址、地块和对外连接，替换该 ID 对应的生产定义。楼层、门、容器或任务目标发生变化时，逐项列出旧标识到新标识的映射，用旧存档验证可达性和状态。验证失败时一起恢复旧定义、配套映射和切换前的存档样本。

## 13. NPC 统一管理人类与动物

### 13.1 通用行为与专属行为

人类和非玩家动物统一归入 NPC。花枝鼠、卡皮巴拉和金丝熊作为可选主角，继续由玩家系统控制。每个 NPC 可组合两套行为，职业、物种、场所和剧情决定具体使用哪些能力。

- **通用行为**按需复用感知、目标选择、移动、避让、受惊、滑倒和恢复。沿用现有判定次序、冷却、随机数消费和伤害规则。滑倒、抛飞等反应中断任务时，按原条件恢复或结束任务。
- **行动安全由 NPC 系统统一判断。** 普通行走、接近目标、清场维修、返回岗位和登乘检查角色状态、所在空间、目标及实际落脚点。复用火场范围与路面断口数据，区分上下层。行人、住户、场馆访客和猫用同一套同层火源筛选、避火方向、绕障选路与落脚检查。警戒距离、体型、速度和叫声等按角色配置。危险出现时可中断任务并避险，恢复前重新检查。载具提供自身是否可用及支撑位置，职业脚本不另建危险判定。
- **专属行为**保留住户搜索、职员办公、外卖骑行、旅客登乘、猫的捕猎、警犬执勤等规则。场所和剧情提供任务及目标。每帧只允许一方推进角色移动，避免通用行走与专属路线同时改变位置。
- **外观与动画**保留现有骨骼、挂点、动作与远近景切换。参数化人体、模块化精模和服装适配放入 §11 的后续画质工作，独立评审。

### 13.2 保留现有生成、休眠和控制方式

| 对象 | 迁移时保留的规则 |
|---|---|
| 行人、住户与工作人员 | 沿用动态人口、现有身份和性格配置、`DAILY3` 日程、楼层与街区休眠、远处降频和寻路预算。保留主人、固定岗位和剧情角色原有的身份与任务。不建立全城永久人口档案，不新增生理需求模拟 |
| 猫 | 保留七种猫配置、地盘、栖息地、追捕名额与离开视野后清理的条件。地面、室内、高架、车站与车厢之间交接同一只猫。机场不生成常住猫，允许实际追来的猫进入。第五章橘猫由章节控制，外岛围攻使用当地猫群 |
| 犬类 | 警犬继续由巡逻和追捕系统调度，保留嗅迹与扑击。宠物狗保留跟随主人及对猫、污迹的反应。奇遇犬按事件脚本行动 |
| 鸽子、白鹭、海鸥和大白鹅等 | 保留场所及奇遇的群体动作、触发和退场机制。复用已有的模型与反应接口，无需给每只鸟增加独立寻路 |

先在 `G.npcs`、`G.owners`、`G.cats` 和乘客列表上统一查询与交接。保留各自的更新条件、对象引用和释放时机。场景演出人物仍按现有范围参与交互与碰撞。角色随载具移动时，载具负责整体位移，角色只更新自身动作和相对位置。

## 14. 统一载具架构

### 14.1 共用能力与控制权

汽车、电动车、列车、船舶和飞机均归载具系统。按需提取尺寸、位置与朝向、碰撞、模型装配、乘员和座位、损毁与残骸管理。车型、用途和控制方分别记录。例如同一款 Z4 可由城市车流驾驶，也可由婚车奇遇控制。

每辆载具同一时刻只有一个移动控制方。保留公路行驶、轨道运行、航行、滑行与飞行各自的运动规则。保留现有路网密度、车型权重、速度、事故条件、玩家责任判定和定损数值。乘员进出见 §16.3。

### 14.2 外卖电动车与骑手

外卖电动车属于日常道路交通，骑手始终是 NPC。发车、行驶、避让、碰撞、事故与回收由载具系统管理。车流密度独立于奇遇主题，不占用奇遇名额。停放起步时从视野外的路侧并入同层车道，车身仅登记一次，探路排除自身。关闭或重置奇遇不应中断配送。骑行时两者绑定。玩家干扰导致翻车时，解除骑行绑定，分别处理原骑手和原车。**摔倒后仍可骑的车与已损毁的车必须分开判定。**

| 时机 | 骑手 | 电动车 |
|---|---|---|
| 骑行 | 保留原 NPC，按车身位置同步骑姿，暂停步行 | 控制移动，保持现有礼让、转向和打滑规则 |
| 人车分离 | 交还 NPC 系统处理滑倒、受惊、起身与再次受扰 | 独立滑行、倾倒或损毁，保留外卖散落和环卫清场 |
| 原车可用 | 车扶正且骑手恢复行动后，走回原车旁，上车前再次确认原车完好、同层且不在火场、爆炸坑或桥面断口内 | 重新绑定原骑手，继续行驶 |
| 原车已毁或已回收 | 取消返回目标，按原 NPC 状态和回收条件继续处理 | 已毁车辆进入相应清理流程，已回收车辆不再引用 |

清场与复骑持续读取所在层的真实火场、坑沿和支撑面。车身、车轮或骑手在危险区内时暂停，危险消除后重新判断原车是否可用。已毁或已回收的原车永远不能因火灭、清场完成或地面恢复而重新绑定。

沿用原有翻车、清场扶正和复骑流程，NPC 系统负责骑手落地后的反应。`crashed` 在复骑时会被清除，不能单凭该标记认定车辆报废。迁移时补齐损毁判定和原车失效检查，保留同一个骑手与同一辆车。禁止因车先回收就一并移除近处可见的骑手。

### 14.3 道路车辆与特殊用途

| 现有对象 | 保留的控制方式与差异 |
|---|---|
| 常规车流 | 保留 CL3 的生成、跟车、让行、转弯、公交进站、高速与地面衔接。保留车顶骑乘、钻车底和冲撞 |
| 油罐车、搅拌车、洒水车 | 使用正常道路行驶逻辑，分别保留事故后的燃油泄漏与起火、湿水泥黏滞、喷水灭火与湿滑区域 |
| 救护车、消防车、平板拖车 | 沿用 CL3 和 `Response3` 的分工。保留出车、到场施救、灭火、装载残骸和驶离，以及救援车辆打滑、撞毁、二次事故和无法到达的处理 |
| 剧情及奇遇车辆 | 宣传车由章节指定起点、停靠点及演出，派车和驾驶交给路网。婚车队、无人配送车、环卫车、教练车等保留专属行程。各车保留避让、碰撞、失控和拖离能力 |
| 场所车辆、停放车辆与坦克 | 工地机械、机场牵引车和行李挂车沿用场所作业逻辑。停放车辆保留破坏与清理规则。围捕坦克和剧情坦克分别由追捕系统和章节控制 |

**旧车流清理。** 第二章宣传车在 `G.cars` 登记同一个街面实体，供碰撞、车顶、灯光、音效及事故使用。行驶期间车道状态进入普通车流的邻车网格，退出行程时释放路权。已删除章节逐路点写坐标和单独的跟车减速。`game/cars.js` 内仍使用的打滑、碰撞、起火、爆炸和责任判定独立迁出。P5 只删除已无调用的旧网格车流代码。

## 15. 道路数据与分层通行

保留城市布局、道路尺寸、连接关系和交通规则。`CITY3D` 维护道路中心线、宽度、标高与连接关系，从同一组数据派生行车路线、步行区域与渲染几何。`roads` 与 `drivingRoads` 的差异要保留，例如新湾城地面广场下的行车隧道。

| 职责 | 归属 |
|---|---|
| 路段、车道方向、交叉口、坡度、连接点 | 道路布局。保留老城网格与新城折线路网的接缝，沿海短巷按原规则仅供步行 |
| 当前可通行范围、路面高度、信号相位、断口 | 道路系统提供查询。玩家、NPC、载具按所在路段、标高和移动方向判断去向 |
| 路线选择、跟车、让行、制动与失控 | 载具系统读取道路状态，保留原有车流更新顺序与高峰规则 |
| 路面、标线、护栏、路灯、站牌、桥墩及坠落碎片 | 渲染层按布局和损毁状态装配。设施交互和破坏继续关联原对象 |

**避免跨层误判。** 同一平面位置可以同时有隧道、地面街道与高架。只有沿实际坡脚、匝道或接缝才切换路段。核对新湾城地下隧道、B1 车库坡道、白帆机场到达与出发层路缘、单向接送机环路和跨海桥。

**破坏后沿用同一处断口。** 从 `RoadDamage` 分离弹坑高度、桥面缺口与表现。角色脚下判定、车辆前方探测和画面读取同一位置与高度。保留桥墩损毁、桥板坠落、车辆制动或坠落及重开复原。公铁共桥时按实际受损构件通知相关线路。

## 16. 公共交通系统

**将轨道交通系统扩展为公共交通系统，负责线路、运营和各系统之间的协调。** 轨道、水运、航空保留各自的运行规则和时钟。第一阶段保留了地面巴士原有行为。后续[公交运营版 05](transport/BUS_PLAN.md)将可乘坐地面公交接入同一职责划分，保持轨道与地面交通各自的运营规则。

### 16.1 谁负责什么

| 系统 | 持有的数据和行为 |
|---|---|
| 公共交通 | 线路、站序、班次、停站与靠泊安排、航班和跑道调度、本局停运、新局复原与换乘关系。到站提示、站牌和导乘机读取同一运营状态 |
| 载具 | 列车、船舶、飞机的位置和运动，车厢、甲板、客舱、座位、车门和随载具移动的部件。按运营安排执行进站、制动、开门、航行和起降 |
| 建筑 | 车站、候船厅、航站楼及固定的站台、出入口、楼梯和电梯。按 §12 选普通或特殊建筑，保留综合体内共用的门洞和空间 |
| NPC | 乘客、船员和地勤的身份与行为。保留候车、换乘、检票、入座、滑倒、避让、归队以及动物追踪 |
| 道路 | 地面接驳、机场道路、公交站位置与道路信号。轨道里程、股道和轨道故障由公共交通的轨道模块维护 |

### 16.2 保留实际站场与换乘关系

线路停靠点与实体站场分别记录。以实际共用的空间和构件判断状态共享范围，避免同名车站跨层误判，避免在综合体里重复生成站房。

| 站场 | 保留的连接与验收路线 |
|---|---|
| 海湾中央站 · 新湾城 | R 海湾线与 B 中央线十字换乘。核对共用梯厅和 B4、B3、4F、5F 四站换乘直梯，区分付费区与商场客梯 |
| 帆影码头站 · 帆影汇 | R 海湾线与 A 机场快线分层停靠，从 3F 站厅进入商场，再到 1F 候船厅，经栈桥步行登船 |
| 白帆机场站 · T1 | A 机场快线站台与二楼出发厅共用门洞，核对双向步行、门禁与损毁后的通行状态 |
| 望潮街站 | R 海湾线和 G 南北线上层共轨，里程方向相反，按实际股道和车门交接。B 中央线位于下层，独立判定轨道损毁和停运 |

### 16.3 登乘、移动空间与事故

- **登乘。** 保留玩家步行跨过打开的车门、放平的跳板和开放的廊桥。用实际接缝判断交接时机，保留世界位置、朝向和所在层。载具内部使用局部坐标，乘员、座位、脚下高度和碰撞采用同一变换。保留车厢、客轮和客舱各自的警戒区域。
- **轨道。** 同一乘客在步行路线和车厢间交接，保留原座位和行程。车厢、站台和站厅内的滑倒、受撞与归队由 NPC 处理。按实际体型校验滑行、卧倒和起身的身体空间，车厢内与玩家共用地板、座椅、扶杆和车壁数据，随列车转弯、爬坡。倒地者不能被上下车流程直接移位。侧式和岛式站台都保留滑落轨道、停靠车体阻挡、来车撞击和爬回站台的规则。列车打滑、脱轨或高架断裂时，公共交通记录受影响的线路和停运状态，载具处理列车运动、碰撞与残骸。
- **水运。** 潮声号沿用 120 秒往返时钟。有人站在跳板上时延迟收板，靠岸后可留船。保留甲板、船员离岗与返回、驾驶台互动、倾覆和结局。停泊渔船、货驳、游艇和小艇保留原有水面起伏与损毁，无需注册班次。
- **航空。** 保留旅客个人凭证、行李、登机口与廊桥联动，玩家仍可按原规则进入客舱。保留驾驶舱挑战、滑行与起降、失控撞击、解体和残骸。驾驶挑战接管时避免航班调度重复推动车体。

按 §8.3 验证每次交接。一次事故可产生不同项目的损失，沿用现有归因与计费规则，避免载具、场所和公共交通重复登记同一笔损失。

### 16.4 线路停运与复运

公共交通系统按稳定线路 ID 记录停运。保留各交通方式已有的损毁判定、疏散与事故结局。普通延误、短暂打滑、单个入口关闭或可绕开的装饰受损沿用原结果。

- **站内维修。** 站台控制柜损坏后，`BAYTRACK.stationFault` 暂停对应线路。站内设施共用维修工单，通常在 2 秒后派人，到场后控制柜需维修 8 秒，其他设备需 5 秒。离站仍推进，玩家占用原位置时延迟复位。构件复位时撤销对应故障，最后一处故障排除后恢复运营。
- **结构损毁。** 严重脱轨、断轨和站体坍塌触发的停运保留到新局。设备修复、切换楼层或重建模型不能解除这类停运。望潮街按实际受损股道或共用站体判定，独立楼层的线路保持原状态。新局由 `BAYRAIL.reset(true)` 调用 `BAYTRACK.reset()` 清除停运。
- **乘员与信息。** 停运后停止该线正常运营和上客，保留原车停车、开门疏散与事故处理。站牌、导乘、换乘提示和地图使用同一结果。沿用 `runtime/session.js` 的 `city.down` 与 `ui/atlas.gd` 的停运显示。保持其他线路运营。
- **水运与航空。** 沿用现有班次、靠泊、廊桥、翻船和飞机事故结局。只有实际判为线路损毁时才按线停运。单一泊位或登机口故障按原范围处理。
- **地面公交。** 由线路号、运行方向、所处路段和下个站台共同确定行程。车辆按道路信号与车距行驶。站台、车内屏和地图共享下一站与运营状态。单站损坏跳站，必经车道断开后该线本局停运。机场上下层按各自标高判断。

## 17. 追捕系统

追捕系统独立管理区域警戒、巡逻岗位、追兵名额、派遣、追踪与搜索、攻击预警、抓捕和脱离。沿用现有六级警戒、分区边界、角色解锁条件、增援上限和降警计时。保留室内、站台、车厢、船舱与地面之间的切换规则。

- **调度。** 从 `pursuit3d.js`、`patrol3d.js`、`patrol-posts3d.js` 和 `pursuit-regions3d.js` 提取角色配置、岗位与调度。保留原有目标选择、视野、失去目标后的搜索和归岗条件。
- **行动。** 人类追兵、猫和警犬归 NPC，坦克、无人机等归载具。追捕系统分配目标并协调攻击。各对象按原规则移动、预警、命中、受扰和恢复。保留猫的地盘、住户的搜索和各类特殊攻击，避免升警时重复生成或同帧移动两次。
- **警戒。** 按原有事件位置和所在空间选择警戒区。区域热度决定当地警戒，脱逃和降警只改变追捕状态。HUD 读取同一份警戒及攻击时序。保留 `PURSUIT.record` 作为过渡入口，账本由 §18 接管。

## 18. 定损与结算系统

**一次有效损失只记一笔。** 先从 `PURSUIT.record` 提取现有记账逻辑，保留调用顺序和旧接口。逐项核对报价、实收、来源、明细和总额，再迁移调用方。

1. **报价与归因。** 破坏、滑倒等事件带上原有对象、地点、直接或连带标记和来源。沿用 `VALUATION3` 的分类与报价，按 `claimAsset` 等现有归属识别同一资产。保留 `Evidence` 的因果链，现场趣闻产生的实际费用也经过同一入口。
2. **抵扣与入账。** 直接和连带物损都按全额报价。同一辆车报废时扣除已收打滑费，同一栋楼坍塌时扣除已收破墙费。只入账正差额。保留行为次数、分项明细、累计金额与结案附单，单价不一致时沿用原有展示规则。
3. **分发结果。** 追捕、新闻、金额提示和报告使用实际入账值。沿用区域规则，物件破坏、破墙、车辆报废、列车和轨道损毁这五类直接事件，在同一区域内相隔不足 8 秒时，后一次按实收金额的 1.5 倍增加热度。连带损失不触发该倍率，账本金额始终不乘警戒倍率。
4. **结案。** 沿用现有评级、排行、结案原因与历史记录。本局定损低于 ¥150,000 时一次抽取 2%–20% 的赔付比例，达到或超过该值时拒赔。重看报告或切换页面复用既有结果。存档兼容见 §10。

**数值基线。** 按 `tools/checks/check_balance.js` 的独立场景验收。轿车先收 ¥400 打滑费，报废再补 ¥31,600。三辆轿车报废，其中两辆为连带损失，合计 ¥96,000，达到二级。列车与轨道合计 ¥250,000，另计现有加班餐费，达到三级。[游玩指南](PLAY.md#claims)已按同一套检查值修正，重构沿用原有收费规则。

## 19. 破坏系统

**破坏系统处理受损过程，各对象保留专属后果。** 沿用对象已有的耐久、破坏阈值、受击部位、责任来源和恢复条件。先在现有入口之间共享受损判定、连锁传播、碎片生成与清理规则，按对象逐类接入。禁止给原本不可破坏的对象统一添加破坏能力。

| 对象 | 受损后的分工 |
|---|---|
| 建筑与结构件 | 建筑维护墙体、门窗、楼板、破口与坍塌状态。模型、碰撞、楼层通行和重进恢复读取同一结果。沿用普通建筑和特殊建筑已有的部件归属 |
| 物品 | 物品根据自身能力处理破碎、失效、掉落和使用中断。附着于建筑或载具的物品沿用原有损失归属 |
| 载具、道路与轨道 | 载具执行失控、报废、脱轨、倾覆或解体。道路更新断口和通行，公共交通更新故障范围与运营。保留各自的残骸、救援和恢复条件 |
| 局部影响 | 火灾、爆炸、触电、燃油泄漏、喷水和水泥等按原规则分别处理范围、传播、持续、扑灭或清理。天气提供外部条件，受影响的 NPC、玩家和载具自行响应 |

以油罐车事故为例，载具确定碰撞和泄漏位置，破坏系统沿用原时序处理起火、爆炸及波及对象。每个受损目标保留来源，按 §18 单独定损。灭火、拖离、碎片消失和修复沿用各自条件，清理表现时不能提前恢复通行或清空已记费用。

## 20. 物品与独立交互系统

### 20.1 物品统一管理

家具、街道设施、食物及容器、工具、设备和任务道具统一归入物品。按现有用途组合可拾取、可食用、可使用、可推动、可破坏等能力。保留来源、所在楼层或载体、库存、剩余次数、冷却、损毁及归属。先复用原列表和对象引用，避免为静态陈设增加逐帧更新。

建筑和场所提供摆放位置与生成条件，物品维护运行状态。墙、门、窗等结构件归建筑，车门、座位等载具部件归载具。交互点可以直接引用它们。任务引用同一件道具，食物消耗由物品确认，玩家处理进食结果。

### 20.2 交互独立处理目标和操作

按 §5 把 `game3d.js`、`interact.js`、`interact3d.js`、`cityinteract3d.js` 与场所交互逐批接入同一注册入口。

1. **选目标。** 沿用楼层、距离、朝向、可见性、场景限制和同分优先级。物品、NPC、载具、建筑、任务和场所均可提供操作。提示和高亮共用当前目标。
2. **提交。** 保留按下、长按、松开、取消及原有生效帧。提交时核对目标仍有效，一次操作只交给一个处理方。物品使用、开门、登乘和任务推进由对应系统执行。
3. **中断。** 目标消失、被破坏、切层、离场或重开时，按原条件清理焦点、提示和未完成操作。迁移期间同一个交互点只启用一个入口。

## 21. 任务、奇遇与成就

三套系统分别管理进度、现场事件和解锁记录。共享已有行为结果，保留各自的触发顺序、重置范围与存档键。

| 系统 | 迁移内容与兼容条件 |
|---|---|
| 任务 | 11 章主线保持原有顺序、前置条件和章节演出。短任务可以更换，地区挑战并行推进，场所委托保留各自步骤。换任务、隐藏提示或标记地点不清空其他进度 |
| 奇遇 | 将 `DistrictPlay` 与 `WorldEncounters` 的共用调度归入奇遇系统。分别保留城区、全城和场所内容的地域、时间、天气、优先级、互斥、冷却、随机抽取和退场条件。先各迁一个实例，对照后再扩大范围 |
| 成就 | 读取本局行为、任务和挑战完成结果。分开本局进度、本局新解锁与历史记录。沿用旧档补录和隐藏线索规则。同局联动只认同一局内的完成记录，先后顺序按原条件处理 |

章节舞台负责创建和撤销本章的角色、载具、物品、标记与提示。通过对应系统注册原对象，切章或退出时只清理本章拥有的内容。奇遇借用常驻对象时，保留其身份和原有恢复条件。成就与档案展示不会再次触发任务、奇遇或结算。

**随机事件的出现、选址和建模**（2026-12-23 补充）

- 进入街区、室内、站台或车厢的当帧不生成随机现场。保留原有时段、天气、主题、冷却和互斥条件。在玩家视野和刚扫过的范围外选址，找不到地点就延后，不能回退到玩家身旁。原有固定设施和章节演出沿用各自触发条件。
- 按旋转后的整组模型、道具和人物站位检查占地。避开行车道、水面、墙体和不可通行区。婚车、教练车等需要上路的奇遇载具在路侧出发，检查同层可通行的并入路径，沿用原行驶规则。站台、车厢和室内使用各自的空间查询。
- 复用几何、材质和占地测量结果，按距离降低细分，保留独立动作挂点、碰撞和交互。退场从原空间移除相关人员及场景对象，不能留下重新进楼时可见的旧角色。

### 21.1 毁坏关键目标后的主线处理

> **实现核对**　楼内目标现在按本局损毁图、可用入口、垂直通路、实际交互范围与原有替代项判断。重开、断路和保留替代路线已有专项验收。T1 入口同时考虑地面、上层落客平台和车站连廊的实际可用状态。跨岛按完整桥面、可步行轨道与渡运判断。停运、仍可徒步和物理断开分别处理。楼内按实际梯口、跨层落点和允许的操作距离判断，可从楼上绕行。第九、十章保留原版可以直接到董事会的行为。下面的章节顺序仍是方案要求，核对差异见[清单 A01、D01](REFACTOR_ISSUES.md)。

**允许本局主线中断，保留自由探索，下局重新挑战。** 主线在目标受损或进入相关章节时，先检查已完成条件、原有替代方式和实际可达性。仅在必需目标已毁且全部现有完成方式均失效时中断。暂未加载、暂时关门、单侧通道受阻或仅损毁外观都不能直接判失败。

- 第四章沿用三处地点完成两处的规则。第五章沿用 `src/content/story/chapter4_5.js` 的地面到达判定，蓝线停运后仍可到海湾中央站附近推进。提示和标记应反映可用路线。第九章前往海风美术馆，第十章保留坦克现场和二楼导播室的选择，再到董事会。保留原有任务 ID。
- 中断时说明原因，停止失效的主线指引和后续章节触发，按原归属释放本章专用控制。保留已发生的破坏、定损、警戒、成就和无关任务。主线中断本身不结算，不补造目标、不自动跳章、不临时复运。已有沉船、坠机等正式结局仍按原规则执行。
- 本局中断状态随新局清空。历史最高章节和结局记录仍按 §27 保存，不把新局起点改成中断章节。

## 22. 新闻系统

新闻独立处理快讯和频道播出。`news3d.js` 接收已发生的事件及实际入账结果，保留标题选择、同类合并、优先级和播报节奏。`channel.js` 负责日常节目、插播与回顾。室内电视和城市大屏读取同一频道时钟，建筑卸载期间节目按原模拟时间推进。

- 新闻使用已有地点、来源和金额。播出、回放或多个屏幕同时显示均不会再次触发事故或定损。
- 主线的传闻、剧情条件与章节推进归任务，NPC 的围观和反应归 NPC。`Satire` 保留趣闻内容，实际发生的趣味收费按 §18 处理。
- `board.js` 和 Godot 新闻界面负责显示。保留暂停、重进、切换屏幕和重开时的播放行为。

## 23. 玩家系统

**花枝鼠、卡皮巴拉和金丝熊共用玩家系统。排泄作为玩家内部模块。** 沿用现有主角配置、输入手感和状态更新顺序。保留各自的体型、碰撞轮廓、步频与动作差异，以及花枝鼠的长尾轻步、卡皮巴拉的重物推撞和金丝熊的颊囊存粮。选角与存档保持兼容。

- **移动与状态。** 保留移动、冲刺、冲撞、受击、被抓、挣脱、体力与恢复。将 `poop.js` 中的 `tryDash` 放回玩家移动逻辑，保持原调用帧。换层、骑乘、登船及驾驶接管沿用 §14–16 的控制权规则。
- **进食与排泄。** 从 `events.js` 等原入口提取进食、食材组合、肚量和恢复。保留类型选择、轻点、蓄力上限、自动喷射、漏出、消耗和中断条件。主污迹负责本次喷射的扣料、计费请求与任务推进，沿途附属污迹继承同一来源。
- **污迹。** 在玩家系统内维护落点、支撑面、拖痕、数量上限、耐久、寿命和清理。保留现有接触范围与重复踩踏判定。NPC 与载具各自处理滑倒、打滑和恢复，由此引发的事故按 §19 处理。桥面、车厢、楼梯和街道按实际所在空间判断。

## 24. 环境系统与画质设置

**时间、天气与自然环境统一归环境系统，海洋、海浪、水面和岸线一起纳入。画质由设置系统管理。** 沿用现有地理数据和时钟，按 §3.4 分离环境状态、空间查询与渲染。

| 范围 | 保留的职责和数据来源 |
|---|---|
| 时间与昼夜 | 从 `DAY3` 分离时钟、时段与昼夜推进。日照、天空、照明和作息读取时间。保留暂停、重开、时间倍率及各业务原有的计时方式 |
| 天气 | `WX` 统一提供晴、雨、雷暴、雾、雪、灰烬和大风的参数及过渡。保留天气对玩法的原有影响。`WX3` 消费状态，按 §5 分开核对场景雾密度与粒子雾量 |
| 海洋与岸线 | 沿用 `TIDE_SITE` 的地理坐标和 `CITY3D` 的 `isSea`、`shoreDistance`、`seaDepth` 等查询。海岸、水域与沿岸场所共用边界，保留桥面、码头等可站立区域的例外。海面装配不另建一套海陆判定 |
| 水面与海浪 | 环境表现根据现有时间、天气和船只位置、航向、速度与历史轨迹绘制波浪、浪花和尾流。保留近远景变化、停泊船只起伏与岸边衔接。甲板、跳板、碰撞和登乘沿用载具的实际支撑高度，视觉浪峰不改变通行 |
| 画质设置 | 设置系统保存画质选项，渲染层应用阴影、粒子、距离和细节预算。切换画质不重置环境时钟、天气状态或运营进度 |

拆分 `citywater3d.js` 时，海面和岸线表现归环境，固定码头及市场设施依原用途归场所、建筑或物品，停泊船和航行中的船归载具，客轮班次及靠泊协调归公共交通。雷暴由环境提供落雷条件和位置，命中后引发的局部起火、爆炸与损毁按 §19 处理。

## 25. 独立的世界管理系统

**世界管理负责决定何时激活、休眠、切换和恢复。** 各系统保留对象本身与玩法规则。世界生成继续提供静态布局，渲染按视野和画质选择表现，存档只接收已有的跨局数据。保留当前城市坐标、街区划分和各系统不同的更新范围。

| 现有入口 | 复用方式 | 不能丢失的状态 |
|---|---|---|
| `cityplay3d.js` 的 `update/retire` | 沿用 18 格分块、48 格唤醒与 66 格休眠。普通运行时按距离分批生成，保留严格验证模式的差异 | 已生成的街区、在场人物和物品。追兵离开出生区后仍按距离与可见性决定退场 |
| `CITYPLAY.enter/leave`、`capture/restore` | 沿用建筑 ID 和楼层键，保留街面与房间交接、预览猫、首次布置和返回恢复 | 本层人物、库存、火灾、污迹及破损，帆影汇旅客与船员、T1 岗位继续使用专属安排 |
| `city3d.js` 的 `cacheRoom/takeCachedRoom` | 复用现有 12 项室内缓存、地标预热和损毁校验。局部坍塌后使受影响楼层及相连通道的旧缓存失效 | 淘汰模型只释放图形资源。重建从当前布局和本局状态恢复，不能补回墙、门或库存 |
| `citybuildings3d.js` 的分块与 `processQueue` | 保留近景优先、每帧建模上限与远距离切换时丢弃过期请求的逻辑 | 楼层切换、LOD 变化和镜头隐藏不改变承重、支撑面和通行 |
| 载具、公共交通与道路 | 沿用移动空间、客舱局部坐标、原有运营时钟和 `RoadDamage` 最近 32 处路面及公路桥面破坏记录上限 | 客舱乘员、停运和事故状态按原归属维护。载具驶出可见范围不能清除线路故障 |

先在原调用处接入调度。换层时按原顺序保存离开区域、解除旧焦点、校验目标楼层及碰撞，再恢复原对象或首次布置。载具交接按 §16，重开按 §28。保持已有同帧调用与随机数顺序，不增加全城逐帧扫描、全量存档或第二份实体列表。

## 26. 物理与碰撞、破坏升级

### 26.1 复用现有物理机制

- **逻辑碰撞。** 复用 `CONTACT3` 的分层索引、角色轮廓、门扇、家具、车轮和车身采样，以及 `phys.js` 的阻挡、脱困和视线查询。按 §5 验证初始化回退。建筑、道路、载具提供真实支撑面，玩家和 NPC 保留各自移动规则。
- **局部刚体。** 复用 `TideDynamics.snapshot/receive` 和 Godot `physics.gd` 的同步与反馈。当前同一空间内普通道具按休眠 12 格、活跃 16 格筛选，抛飞物另按 15 格筛选。继续校验基底高度，沿用运动预测、静态碰撞更新、暂停和休眠反馈。以上范围仅适用于对应物体。
- **交接。** 同一物件从固定构件脱离后只保留一个运动控制方。传递原对象、位置、方向、冲击和来源，按现有双向接触去重。物理提供接触结果，§19 处理破坏，§18 记账，特效不能反向产生伤害。

### 26.2 允许局部坍塌和废墟内活动

现有 `citybreach3d.js` 已有墙段耐久、破口合并、承重角、失稳预警、整楼倾倒和沿途撞击。`collapse` 会标记整栋损毁、清除占地、处理室内玩家离场并发起整楼定损。**局部坍塌必须在这些整楼操作之前分流。**

1. **按结构分区。** 普通楼从现有楼层、墙段、柱和楼板提取支撑关系。特殊建筑按已有布局标明分区、支撑和跨层连接。只在构件受损或支撑改变时复核关联区域，未接入分区的楼沿用原阈值。试点楼在原整楼判定前检查仍有支撑的区域，局部失稳只处理对应区域，整体失稳再走原整楼路径。保留大型撞击直接摧毁小楼、全城灾难演出、基础地形及受保护设施的原有规则。
2. **局部失稳。** 受损区域按撞击方向开裂、脱落、失去支撑并分段坍塌。同步更新外壳、室内、地图、楼板、视线、入口与可达连接。完好半栋可进入、活动和继续破坏。只在脚下支撑消失时按实际高度处理坠落，保留安全侧玩家和 NPC 的位置。NPC 按原能力避障、重新选路。影响车站时执行 §16.4。
3. **保留可玩废墟。** 残骸按原楼尺度、外墙材料和倒塌方向生成，楼板斜落，碎料在受力侧堆积。近景和远景共用断口、楼板标高和承重关系。 复用 `wreck3d.js` 中 `remains` 和 `drawRemains` 的街区缓存和实例绘制。为可攀爬的斜板、能钻入的孔隙、可遮挡视线的断墙等主要残骸保留稳定标识、支撑、碰撞和受损状态。按角色实际尺寸判断通行，沿用原有视线、听觉和追踪规则。二次破坏更新对应残骸、遮挡、落脚点和通路。区块重进时恢复本局结果，新局复原。
4. **区分结构与碎屑。** 近处可动物件、大碎块按现有 Jolt 预算模拟，静止后保留必要的简化碰撞。小碎片、尘雾和火花按原预算回收。沿用 `effects.gd` 的分档上限、每帧至多新建 14 个碎片刚体及远处批量绘制。清理特效或调低画质不能移除玩家脚下的楼板、藏身处或事故结果。
5. **分次定损。** 本次设计采用已塌楼面累计面积占比作为局部坍塌计价起点，沿用 `VALUATION3` 的整栋报价与同一建筑抵扣。按各层实际面积去重，累计目标金额取整后减去该楼已计入的对应墙体及坍塌费用，只补正差额。整栋坍塌时按原整栋报价补差。重复命中已塌区域不重复收费，家具、车辆和邻楼按独立资产原规则处理。此项为新增计价方案，需与原墙体费用一起验证。例如整栋报价 ¥200,000，已收同栋外墙费 ¥3,600，首次塌落占楼面四分之一时补收 ¥46,400，之后整栋坍塌再补 ¥150,000。

### 26.3 试点顺序与表现目标

先用一栋可进入的普通多层楼验证局部坍塌、支撑面、通道、重进和抵扣。随后按 §12 分别接入老城区的网格墙体与楼板、新湾城曲面外壳和换乘梯厅、帆影汇幕墙与候船通道、T1 斜向布局与站厅连接。保留各地独立坐标转换、门洞和装配方式。地面、地下与高架只沿实际结构连接传播损毁。

沿用 `CITYPARTS.deform/extractShards`、车辆残骸、断桥、列车脱轨、火灾和爆炸的现有入口。优先增强命中位置与材质差异，表现玻璃裂纹与分片、混凝土断面、金属凹陷、家具分件、车门和轮胎脱落。保留事故轨迹、消防处置、清障和连锁因果。未单独验证的车辆操控改动不随特效上线。

## 27. 玩家操作、界面与本地记录

| 系统 | 保留的实现与职责 |
|---|---|
| 地图与玩家导航 | 复用 `tideMap`、`CITYUI.setWaypoint`、`atlas.gd`、`atlas_layer.gd`、`new_bay_map.gd`。统一全城图、小地图、楼层图、目的地和提示。保留 T1 坐标转换、帆影汇分段引导、新湾城换乘和同层到达判定。地图读取停运、入口、损毁与任务状态，保留客轮航线和码头，继续隐藏船位与发船倒计时 |
| 镜头 | 独立协调 `camera3d.js` 的跟随、旋转、缩放、回正、遮挡和震动。轨交、驾驶、事故及演出保留各自机位算法，统一交接和恢复。最终视线校验不重复推进跟随或震屏 |
| 输入 | 保留 `game_ui.gd`、`gamepad.gd` 和 `controls.js` 的设备与命令通道。按游玩、地图、菜单、楼层选择、驾驶等场景分发。保留按键、手柄死区、触控、长按、松开、断连及失焦清理。交互目标仍由 §20 选择 |
| UI | HUD、菜单、功能页面、信息提示、特殊界面和公共组件统一归 UI。Godot 保留现有画面和操作，玩法系统提供状态。按 §5 逐字段替换假 DOM，保留消息优先级、暂停时限和重开清理。移除自动操作教学，包括开局、破墙、靠近楼梯、电梯开门、屋顶和乘车。保留真实交互按键、任务档案、危险警告和操作结果 |
| 音频 | 复用 `runtime/audio.js`、动作、音乐与世界声库，保留 Godot 混音、混响、菜单音乐、NPC 语音和电视播放。音量、静音和播放失败均不改变噪声事件及 NPC 听觉 |
| 设置 | 统一管理显示画质、游戏时间、镜头和声音配置。沿用 `settings.gd` 的草稿、分类重置和应用流程。标题界面设置开局时间，局内调整当前时刻。由各系统应用配置 |
| 存档 | 统一读写和兼容检查。保留 `platform.js` 的偏好适配、`main.gd` 写入 `user://settings.json` 的临时文件替换流程和 `user://display.cfg`。沿用原键和字段，不增加中途存读档、存档槽或跨局世界快照 |

跨局保留选角、提示偏好、设置、最高章节、已记录结局、任务与挑战记录、成就、最佳成绩及最近 12 条理赔记录。沿用 §10 的旧分数兼容。新局重置人物与载具运行状态、玩家位置、任务现场、主线中断、损毁、停运、警戒与本局账本。

## 28. 其余系统与协作规则

| 领域 | 采用方案与现有接入点 |
|---|---|
| 渲染 | 保留 THREE 场景装配、`runtime/submit.js`、原生桥与 Godot `stage.gd`。统一几何提交、材质、光照、阴影、合批和 LOD。沿用 §11 的画质试点与几何整理顺序 |
| 动画 | 在表现层提取共用姿态、挂点和缓动。复用 `rigkit.js`、现有主角、人类、猫和宠物骨骼。车轮、车门、机械与楼体倾倒按对象专属状态驱动。动画不决定攻击命中、开门通行或定损 |
| 特效 | 独立管理表现事件，复用 `fx3d.js`、`wreck3d.js`、`runtime/effects.gd` 和现有着色器。按距离与画质分配火光、烟尘、粒子、贴痕与碎片预算。保留原有随机源和时序，新增纯视觉变化不消耗玩法随机数 |
| AI 与寻路 | 共享 `CONTACT3` 查询、`phys.js` 的 `findPath` 和 `steer.js` 的局部避障能力。NPC 按原日程、任务、感知和寻路预算行动，车辆用 CL3 车道图，追捕负责派遣，玩家导航只负责目的地。仅对受损区域及相关路径更新通行信息 |
| 游戏流程 | 独立协调 `main.gd` 分段加载、`Tide.resetRound/beginRun`、`game/init.js`、`tideTick` 与结案。保留出生点、暂停、顿帧、主线中断后自由探索、正式结局和重开顺序。各系统沿用自身清理逻辑 |
| 资源管理 | 统一资源预热、引用和释放约定。保留分区建模、室内缓存、`game3d.js` 角色缓存、RIG 几何复用和 `submit.js` 分帧上传。私有实例由创建方释放，共享资源在最后一个使用方释放后再回收。沿用现有缓存上限，先测量再调整 |
| 调试与测试 | 复用 `tools/` 的现有检查、`runtime/verify.gd`、诊断脚本和编辑器验证、基准入口。按 §8 选择检查，诊断运行不覆盖玩家档案。已有入口无法覆盖的场景列入 §29 |

**系统间传递。** 同帧必须得到结果的碰撞、支撑和交互保留直接查询。事故、计费、任务与播报沿用原调用顺序，由已有入口传递对象标识、所在空间、位置和来源。跨层协调由 `app` 完成。已有 ID、楼层键、载具引用和事故来源可用时直接复用。对新增分区与主要残骸补充稳定标识，禁止以临时网格序号作为永久身份。

## 29. 新增与跨系统验收

下表保留原验收条件。原有行为与新增玩法的实测版本、批次和平台覆盖见[验收记录](REFACTOR_PROGRESS.md#acceptance)，尚存缺口与复核状态见[问题清单](REFACTOR_ISSUES.md)。按 §8.1 选择检查。

| 场景 | 通过条件 |
|---|---|
| 分区加载与换层 | 跨街区追逐、进出帆影汇、切换超过室内缓存容量的楼层后返回。原猫、乘员、库存和损毁正确恢复，角色不会因缓存淘汰而复制 |
| 线路损毁与重开 | 对照轻微打滑、严重脱轨、站控设备损毁、同层共站和异层换乘。设备故障排除后复运，离区返回不清除故障，结构性停运持续到本局结束，车上可按原规则疏散，地图与导乘同步。新局恢复。地面公交可载客和跳过坏站，必经车道损毁后按线路停运 |
| 主线可达与中断 | 第四章一处不可用但另两处可完成时继续。第五章蓝线停运后走地面抵达。必需目标提前或当章毁坏且无可用方式时只中断主线，仍能探索、结算并重开 |
| 局部坍塌 | 分别站在完好侧和塌落侧触发同一事故。核对支撑、坠落、楼层断面、室内外通行、NPC 避障、地图及仅受影响的交通连接。进入剩余半栋继续破坏，再触发整体失稳 |
| 废墟与计价 | 攀爬、钻入、躲藏、二次破坏后切换画质、离开再返回。核对碰撞与遮挡，分次核算墙体、两次局部坍塌、重叠范围和整楼补差，防止碎片重复入账 |
| 操作与持久化 | 从蓄力切地图、手柄断连、特殊镜头交还、静音下触发追捕、调整本局时刻并重开。核对输入残留、听觉、开局时刻、旧档与同局成就隔离 |

**第一阶段后的本机性能专项**　[九段实机路线](PERFORMANCE.md)对照画面、帧耗、启动时间、渲染提交、活动刚体与内存。覆盖繁忙路口、新湾城换乘、帆影汇、跨区切层、半栋坍塌、废墟重访、连环爆炸和夜雨追逐。相机、细节距离、角色更新条件、物理步长、天气与特效预算保持原值。物理场景同步与求解耗时分开解释。
