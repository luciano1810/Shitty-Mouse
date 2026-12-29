# 城市穿行与爆炸基准

`--blast-route` 测量进入街区、转弯和爆炸同时发生时的帧耗。场景名是 `city_blast`。从东埠大道沿 `art-core-ns` 进入路口，以 6 米半径转弯，再沿港城大道 `art-central` 向西。全程保持游戏镜头、车流、行人、火焰、破坏与 Jolt 物理运行。

| 条件 | 设置 |
| --- | --- |
| 运动 | 每步 1/60 秒、每步前进 0.5 米，共 360 帧，约 179 米 |
| 场景 | 11 时、晴、固定随机种子 73591 |
| 显示 | Godot 4.8、Forward+、1360 × 850、画质 2、渲染比例 100%、关闭动态分辨率和垂直同步 |
| 事件 | 第 60、165、270 帧，在路线前方 7 米触发车辆爆炸逻辑并点火，保留自然连锁反应 |
| 校验 | 模式保持在游玩状态，路程不少于 170 米，三次爆炸均产生事件，有火焰和碎片 |

基准通过脚本驱动角色和镜头，角色保持无敌。只有进入路线时定位一次。模拟步长固定，Godot 以真实经过时间计时，帧数不锁定在 60 FPS。计时包含首帧和全部爆炸帧，加载时间单独记录在 `ready_ms`。路线开始前的临时工程复制、编辑器资源导入不计入该值。

## 画面模式

`perf/city-blast` 默认按街面相机的像素焦距和最近包围盒距离选择远景。可在启动时传 `--full-detail` 保留原来的几何细节，例如 `"$GODOT" --path . -- --full-detail`。该开关仅对本次运行生效，保留两种模式共有的 CPU 和资源管理优化。单独的 `perf/city-blast-exact` 分支保留引入远景调整前的实现。

- 远景公园仅在完整静态批次中省略短而窄的面，保留原顶点、法线、颜色和材质编号。街屋细杆在远处合并筛选，标牌、灯泡、屋顶与首层实墙继续绘制。
- 距离下限为 110 米。分辨率更高或镜头拉近时切换点更远。距地面 5 至 14 米间逐渐恢复整城细节。室内、地下、过场、正交检查、极高画质和光追视图不使用这一档简化。
- 破坏和复原仍写入完整的源几何。受损或已改色批次回退到原模型。路面破口附近保留原来的材质裁切，完整墙面可以继续遮挡远处的街具。
- 对 160 米之外的部分街区、场馆和公园，按墙面逐列估算还露在外面的投影。至少一半被遮住、只剩小块或细条时才可能整批省略。开阔视野里完整可见的物体、路面、行人和车辆不使用这个近似测试。远处楼缝间的小块背景可能变化。
- 这两种模式都不会下调渲染分辨率、阴影尺寸、爆炸粒子或模拟频率。远景小物的轮廓可能发生变化，需用下面的截图测试评估。

## 复测

从仓库根目录执行。将环境变量 `GODOT` 指向 Godot 4.8 编辑器可执行文件或 Mac 的 Godot.app。先安装 `tools` 的依赖并完成项目导入。在 Linux 和 Windows 上还要按桌面构建说明准备 `engine`。下面以 Linux 为例。

```sh
npm ci --prefix tools
python3 tools/build/build_desktop.py --target linux --editor --godot "$GODOT"
"$GODOT" --headless --import --path .
node tools/checks/city_buffers.cjs
node tools/checks/city_motion.cjs
node --test tools/checks/test_city_reports.cjs
```

对照分支 `bench/city-blast` 的 `0261d88` 基于上游 `0c469b1`，增加测量工具和测试路线，并合入 `fix/hidpi-ui-minimap` 的 `d5773c0`。优化分支 `perf/city-blast` 合入了相同的两笔修复。两边使用相同的原生像素文字、小地图和结局徽章。两版各自使用与其配套的 `bin` 和 `native/desktop.cjs`。更新 Linux 和 Windows 工程后需重新运行桌面构建脚本，确保本机的 `engine/desktop.cjs` 也同步。

本次提供重建后的 Linux 与 Windows x86-64 桥接库。仓库中的 Apple Silicon 动态库仍为上游版本，能运行脚本和着色器改动。要在 macOS 上同时使用 C++ 改动，请在优化版根目录执行 `bash tools/build/build_bridge.sh`。macOS 使用 JavaScriptCore，桌面 Node 的进程间通信和垃圾回收参数只适用于 Linux 和 Windows。

在优化版的仓库根目录执行下面任一命令即可自动对照。基线必须是已在本地的、带同一套基准的可信 Git 修订。工具从 Git 归档提取对照版的原生库和脚本，在临时目录使用本机已安装的引擎。优化版直接读取当前工作区。默认各测两次，顺序为对照、优化、优化、对照。图像和提交核对默认各跑一次。`runs.json` 记录版本、参数和顺序。

```sh
python3 tools/checks/profile_city_pair.py --baseline bench/city-blast --compare-lod --capture verification/rendered
python3 tools/checks/profile_city_pair.py --baseline bench/city-blast --compare-lod --cpu-only --runs 3 --capture verification/cpu
python3 tools/checks/profile_city_pair.py --baseline bench/city-blast --compare-lod --trace-only --capture verification/submissions
python3 tools/checks/profile_city_pair.py --baseline bench/city-blast --compare-lod --visual-only --all-frames --capture verification/pixels
# 关闭新增远景档位，并严格比较逐帧提交
python3 tools/checks/profile_city_pair.py --baseline bench/city-blast --trace-only --full-detail --capture verification/strict
```

配对计时通过工作量校验后会生成 `comparison.json`。其中 `runs` 保留每轮成绩和加载时间，`all` 汇总全部帧，`blast` 汇总每次指定爆炸开始的 30 帧。两组的 `speedup` 都按大于 1 表示改善来计算。吞吐量和 1% low 用优化版除以对照版，P99、标准差和变异系数用对照版除以优化版。离散度为零时相应倍数记为 `null`。`rate_unit` 会区分实际帧率与无窗口模拟步数。

也可以分别在两版的根目录运行测试，再从其中一个工程比较输出。下例假定两个工程同级，结果写入同一父目录下的 `verification`。每次使用空目录，交替运行两版，保持同一台机器、显示设备和驱动，不要同时运行其他负载。

```sh
# 对照工程
python3 tools/checks/profile_city.py --blast-route --capture ../verification/before
# 优化工程
python3 tools/checks/profile_city.py --blast-route --capture ../verification/after
node tools/checks/compare_city.cjs --compare-lod ../verification/before ../verification/after
```

比较工具按帧汇总多轮原始时间，也会单独输出每次指定爆炸开始的 30 帧。示例中每版各有两轮。

```sh
node tools/checks/compare_city.cjs --compare-lod --summary-json ../verification/comparison.json ../verification/a1 ../verification/a2 -- ../verification/b1 ../verification/b2
```

计时文件是 `report.json`。总吞吐量等于帧数除以总耗时。1% low 用最慢的 1% 帧的平均耗时取倒数，帧数向上取整。P99 用排序后下标为 `floor(0.99 × 帧数)` 的帧耗。稳定性同时看 1% low、P99、帧耗标准差、变异系数（标准差除以均值）和峰值。一次 360 帧测试的 1% low 只覆盖 4 帧，建议在同一设备重复测试。工具会拒绝帧数、爆炸事件或逐帧提交三角形数、刚体数、活动刚体数、静态部件数不同的城市穿行测试。

用 `frame` 列计算实际帧耗。Godot 返回的 `renderCpuMs`、`gpuMs`、`draw_calls` 和 `primitives` 可能来自先前完成的渲染帧。异步回读时相邻样本也可能重复。这几列只用于定位瓶颈，勿将单个样本直接归因于同编号的爆炸事件。

## 工作负载与画面核对

临时工程固定音效冷却、事故提示和分帧装配决策所用的模拟时钟，并为模型 UUID 分配独立随机数流。这样机器快慢不会改变后续车辆连锁爆炸。帧内模拟时钟不推进，按毫秒限时的装配可能集中在一帧内完成。游戏发布版保持原有时间预算。性能统计始终读取真实时钟。

| 参数 | 产物与用途 |
| --- | --- |
| 无额外参数 | 完整窗口渲染计时，计时帧不读回截图 |
| `--cpu-only` | 无窗口诊断，包含脚本、场景提交、原生桥和物理，吞吐量为模拟步数/秒，不代表显示帧率 |
| `--trace-only` | Linux 或 Windows 上逐帧核对状态和渲染输入，输出 `city_trace.jsonl`，不用于计时 |
| `--visual-only` | 对齐 JS 和热浪、电视动画时钟，输出 11 张 PNG 和 `visual.json`，不用于计时 |
| `--visual-only --skip-pso-probes` | 内存受限时跳过加载画面背后的合成管线探针，实际游戏帧照常渲染。两版须一致 |
| `--visual-only --all-frames` | 仅用于城市穿行，保存全程 360 张 PNG，每版核对 416,160,000 个像素 |
| `--visual-only --skip-pso-probes --split-host` | Linux 或 Windows 上先无窗口记录本次的原始命令，再由同一版 Godot 渲染。两阶段串行以减少峰值内存，需要约 3 GiB 临时磁盘空间，支持叠加 `--all-frames` |

```sh
# 对照工程
python3 tools/checks/profile_city.py --blast-route --trace-only --capture ../verification/trace-a
python3 tools/checks/profile_city.py --blast-route --visual-only --capture ../verification/image-a

# 优化工程
python3 tools/checks/profile_city.py --blast-route --trace-only --capture ../verification/trace-b
python3 tools/checks/profile_city.py --blast-route --visual-only --capture ../verification/image-b
node tools/checks/compare_city.cjs --compare-lod ../verification/trace-a ../verification/trace-b
node tools/checks/compare_city.cjs --compare-lod ../verification/image-a ../verification/image-b
```

不传 `--compare-lod` 时，提交核对逐帧检查相机、绘制顺序、矩阵、几何内容、实例、骨骼、材质、贴图和游戏状态摘要。网格和材质按实际内容比较，允许预上传引起的资源编号变化。它覆盖整条路线，不能单独证明 GPU 像素一致。

截图取第 40、60、66、85、165、171、190、270、276、295、359 帧。严格模式比较解码后的 RGBA，每个通道允许的差值均为零。不同的画面、场景状态、图形设置或缺失的截图都会导致校验失败。通过抽帧只能证明这组设备、画质和取样画面一致。

### 评估远景细节的取舍

默认比较要求提交和画面都完全一致。若有意改变远景模型，给 `profile_city_pair.py` 或 `compare_city.cjs` 加 `--compare-lod`。此开关仅用于分析，不会改变游戏的画质设置。配对工具在计时、提交和截图三种模式下均生成 `comparison.json`。

- 计时仍逐帧核对刚体、活动刚体和静态部件，检查完整的路线终态、爆炸时刻和峰值。三角形序列允许两个版本不同，但每个版本的多轮结果必须一致。
- 提交核对每一帧的游戏状态摘要和绘制遍数，分别报告两版提交的对象总数。几何、纹理和材质内容允许不同。
- 截图核对两版的路线终态摘要、爆炸记录、特效峰值、图形设置和像素尺寸，并拒绝纯色截帧。逐帧游戏状态需另跑提交核对。输出每帧任一 RGBA 通道有变化、差值大于 8 和大于 32 的像素数，记录变化最多的一帧。RGB 的平均绝对误差以 0 到 255 为单位，峰值信噪比以 dB 为单位，RGB 完全相同时记为 `null`。该模式只报告差异，成功退出不代表画面相同。

```sh
node tools/checks/compare_city.cjs --compare-lod --summary-json verification/pixels.json verification/full-a verification/full-b
```

需要在有限内存下核对每一帧时，在两版分别运行下方第一条命令，将目录名改成 `full-a` 和 `full-b`。软件 Vulkan 首次编译可能很慢，可用 `--timeout` 设置每个阶段的超时秒数。

```sh
python3 tools/checks/profile_city.py --blast-route --visual-only --skip-pso-probes --split-host --all-frames --timeout 42000 --capture ../verification/full-a
node tools/checks/compare_city.cjs --compare-lod ../verification/full-a ../verification/full-b
```

分步回放保留原始网格、实例、材质、贴图、姿态和每个绘制命令的顺序。原生端必须对每次动态网格更新给出与录制相同的应答。回放仅消费当前临时工程生成的私有数据，结束后清理。回放不重新执行 JS 对实时输入或物理反馈的响应，因此要配合独立的提交核对及常规计时测试使用。

## 优化范围

- **首次进入街区**　公园的大块静态几何在加载城市时和天际线一起上传。镜头转向时可直接使用，代价是加载阶段传输更多数据，较早占用显存。重复法线和顶点色按原始 32 位值连续存储，修改时才展开。材质编号以无符号字节保存，提交前恢复为原来的浮点值。
- **日常帧**　复用可见性、投影和模型装配的临时缓冲，减少静态几何的重复检查。保留逐帧相机、骨骼、阴影、材质和破坏更新。车辆沿用原先的更新频率，寻路复用同一次搜索中的障碍查询结果。
- **人车密集区**　车位按固定顺序初始化属性，邻车查询复用相邻网格的引用。每帧仍按原顺序更新各个网格的车辆和行人。行人的固定部件在烘焙时共享只读模板，各角色的最终顶点、骨骼、材质、尺寸和随机序列独立。
- **轨道交通**　地铁乘客在创建时就按相同顺序初始化站台、乘车和换乘相关字段。活动、上下车和姿态更新沿用原有时序。
- **爆炸帧**　按坑沿变化更新道路材质，用保守边界过滤与破口无关的像素。重叠路坑的顶点按原顺序计算沉降，在法线归一化时同步更新包围球半径。保留原始烟火卡片、碎片、热浪和连锁破坏。
- **原生提交**　减少大网格的中间复制和管道写入。Godot 收到绘制队列后即可处理，脚本同时继续整理界面和物理数据。着色器沿用原材质组合，对最终不产生贡献的分支提前退出。
- **实例和阴影**　对超过 96 个槽且连续复用的批次缓存世界坐标包围盒，每槽约 24 字节。实例重传、网格范围或世界矩阵改变都会触发重算。相机与阴影的可见性仍逐帧独立判断。加载界面的预热物体按窗口宽高比排列，让末尾的路面开孔和线条探针也进入镜头。
- **重返街区**　当实例临时隐藏、脚本先回收旧材质时，主画面和阴影实例分别保留各自绑定的材质，直到更换绑定或释放实例。回归检查覆盖隐藏后更新网格、复用同一实例和单独提交阴影的批次。

## 其他回归检查

```sh
node tools/build/scripts.cjs
node tools/checks/verify_plans.cjs
node tools/checks/simulation.cjs
node tools/checks/verify_wildlife.cjs
python3 tools/checks/check_material_lifetime.py
python3 tools/checks/check_instance_bounds.py
c++ -std=c++17 -O2 tools/checks/road_bounds.cpp -o /tmp/tide-road-bounds
/tmp/tide-road-bounds
```

移除 `--blast-route` 即可运行原有九个场景，覆盖雨夜追逐、连环爆炸和室内外切换。单独的图像核对无法覆盖所有硬件、材质和未来游戏状态。
