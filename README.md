# 鼠害理赔案 · Shitty Mouse

在潮湾市扮演花枝鼠、卡皮巴拉或金丝熊。翻冰箱找食物，在商场穿楼换乘，搭客轮去外海，或沿廊桥溜进客舱。惹出的麻烦会记在同一张理赔单上。每个城区独立追捕，甩开追兵就能逐级降警；累计定损决定称号，赔款另算。可以跟着 11 章主线走遍镜湖、东埠港、清岬岛与白帆岛，也可以爬上街区和普通建筑的屋顶。

## 开始游戏

用 **Godot 4.8** 导入根目录的 [project.godot](project.godot)，资源导入完成后按 **F5**。主场景是 [main.tscn](main.tscn)。macOS 使用 Apple Silicon 原生扩展。Windows 和 Linux x86-64 首次打开前，请按[桌面运行与导出](docs/DESKTOP.md)准备本机运行环境。

**WASD** 移动，**Shift** 奔跑，**E** 交互，**空格** 跳跃，**鼠标左键** 轻按或蓄力，**M** 看地图，**J** 打开任务档案，**Esc** 暂停。列车开门、客轮跳板放平或廊桥开放后，自己走过去即可。

在出生屋试试[屁股墩连弹](docs/PLAY.md#屁股墩与连弹)。原地轻点左键放一坨，按空格跳起，脚下亮圈时再按空格。把追猫震向路人，自己弹到下一摊，三连弹回满体力。

从新湾城东搭 **X1** 可以直达白帆机场出发层。按 **M** 选择「公交」查看站序和换乘。和地铁一样，车门打开后直接走进或走出车厢。[乘车指南](docs/PLAY.md#bus) · [交互线路图](docs/transport/bus-map.html)

想看海，可以从老城出发，乘 R 海湾线到帆影码头站。若沿途有线路停运，先在地图或站内导乘机确认可用路线。坐共用电梯到一楼，沿绿色地线穿过商场，从南门走向栈桥。近岸的浪会放缓，船开动后可以看到船侧分开的浪和双体船尾的泡沫。

[游玩指南](docs/PLAY.md) · [海湾中央站与新湾城](docs/central-tod.md) · [西关站与湾心里](docs/wanxinli/README.md) · [中央电视塔](docs/tvtower/README.md) · [连锁破坏](docs/DESTRUCTION.md) · [喜剧与食谱](docs/COMEDY.md) · [角色和地铁](docs/ANTICS.md) · [恶作剧](docs/PRANKS.md) · [隐藏成就](docs/SATIRE.md) · [功能记录](docs/REQUIREMENTS.md)

## 工程结构

[架构与代码入口](docs/ARCHITECTURE.md) · [重构方案](docs/REFACTOR_PLAN.md) · [实施与验收](docs/REFACTOR_PROGRESS.md) · [重构复查清单](docs/REFACTOR_ISSUES.md)

| 路径 | 内容 |
| --- | --- |
| [src/core/](src/core/) 和 [src/sim/](src/sim/) | 平台接口、公共算法及不依赖渲染器的游戏规则 |
| [src/worldgen/](src/worldgen/) 和 [src/content/](src/content/) | 城市布局、建筑户型、道路与线路、故事及活动内容 |
| [src/render/](src/render/) 和 [src/audio/](src/audio/) | 模型、材质、灯光、画面提交和声音 |
| [src/app/](src/app/) | 游戏入口、系统装配、世界管理与帧更新 |
| [runtime/](runtime/) 和 [vendor/](vendor/) | Godot 场景与物理、宿主入口和随附的 Three.js |
| [tests/](tests/) | 隔离的验收脚本与回放数据，不随游戏导出 |
| [shaders/](shaders/) | 天空、海面、场景材质及特效 |
| [ui/](ui/) | Godot 菜单、地图、结案单与图形资源 |
| [native/](native/) 和 [bin/](bin/) | TideRuntime 的 GDExtension 源码、平台库与注册文件 |
| [tools/build/](tools/build/) 和 [tools/checks/](tools/checks/) | 清单、打包、隔离运行与玩法检查 |
| [tools/data/](tools/data/) 和 [tools/preview/](tools/preview/) | 离线地契、户型测绘、旧版参考数据和概念模型 |
| [assets/source/](assets/source/) 和 [tools/assets/](tools/assets/) | 近景模型原件与[烘焙流程](docs/CLOSE_UP_ASSETS.md)，游戏只加载生成的资源 |
| [docs/](docs/) | 玩法、设计实现和桌面构建说明 |

[脚本清单](tools/build/manifest.json)记录加载顺序和直接依赖。首次开发或运行近景资产检查时，用 `npm ci --prefix tools` 安装本地开发依赖。修改游戏脚本后，用 `node tools/build/scripts.cjs --sync` 更新清单和 [scripts.lst](runtime/scripts.lst)。仅检查已提交的清单可直接运行 `node tools/build/scripts.cjs`，无需安装依赖。

项目用 Forward+ 渲染、Jolt 处理物理。JavaScript 负责模拟和场景生成，经 TideRuntime 交给 Godot。运行游戏无需浏览器。导出应用、本机依赖、检查截图和编辑器缓存由本地生成，不进入版本库。

<a id="checks"></a>

## 按需检查

从根目录执行所需的单项检查。脚本检查使用 Node.js。实机检查还需要 Python 3 和可用的 Godot 4.8 图形环境。

```sh
node tools/checks/verify_plans.cjs
node tools/checks/simulation.cjs
node tools/checks/verify_wildlife.cjs tools/checks/check_airport.js tools/checks/check_channel.js
node tools/checks/verify_wildlife.cjs tools/checks/check_pursuit_regions.js tools/checks/check_roofs.js
python3 tools/checks/check_islands.py --parts ocean --capture verification/ocean
python3 tools/checks/check_gameplay.py --newbay
python3 tools/checks/check_gameplay.py --story --capture verification/story
python3 tools/checks/check_gameplay.py --assets --capture verification/models
python3 tools/checks/check_wanxinli.py --capture verification/wanxinli
python3 tools/checks/check_tvtower.py --capture verification/tvtower
python3 tools/checks/profile_city.py --capture verification/city-sample
python3 tools/checks/profile_city.py --blast-route --capture verification/city-blast
```

[城市性能对照](docs/PERFORMANCE.md)用隔离工程运行九段实机路线，保存每帧计时、物理计数及每段结束后的截图。另用独立目录加 `--visual-only` 可对齐帧内时钟并隔离模型随机数，输出画面与状态供对照。此模式的计时不参与性能统计。

[城市穿行与爆炸基准](docs/CITY_BLAST_BENCHMARK.md)沿实际道路连续前进并转弯，途中触发三次爆炸。计时、逐帧提交核对和逐像素截图对照分开运行。

海面检查会在临时工程中采集码头、低机位、晴雨、昼夜和往返尾流。加入 `--film` 可把连续帧和混音事件写到同一目录。取 `--parts coast` 检查航行，`--parts soles` 检查人物接地。用 `--parts boarding --capture verification/boarding` 记录旅客进舱后，可执行 `node tools/checks/check_doors.cjs verification/boarding/report.json` 复查两道门的通行条件。设定环境变量 `GODOT` 可指定编辑器路径。

分区追捕和室外屋顶检查经 `verify_wildlife.cjs` 加载。`check_gameplay.py --newbay` 在临时工程和独立存档环境中检查新湾城的商铺与两座岛式站台换乘，其他子集如 `--response`、`--screen`、`--spray` 同样可用。概念模型用 `node tools/preview/wanxinli.cjs` 生成到 `docs/xinwancheng/` 与 `docs/wanxinli/`，输出 3D 网页和 GLB。只生成新湾城时加 `--central`。

[界面素材工具](tools/ui_art/)使用 Node.js、Python Playwright 和本地 Chrome。素材已经包含在 [ui/art/](ui/art/) 中。仅在改稿时执行 `python3 tools/ui_art/export_art.py` 或 `python3 tools/ui_art/export_loading.py`，前者可加 `--map` 单独更新地图字图。角色图取自当前项目，站名和底图取自城市数据。

[第三方软件声明](THIRD_PARTY_NOTICES.md)
