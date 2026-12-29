# 桌面平台与构建

游戏入口为仓库根目录的 [project.godot](../project.godot)。默认使用 Godot 4.8、Forward+ 和 Jolt。请保留 [bin](../bin/) 里的扩展配置、UID 和对应平台的库。

## 在编辑器中运行

- **macOS 13 及以上，Apple Silicon**　用 Godot 4.8 导入工程，首次资源导入完成后按 F5。脚本通过系统 JavaScriptCore 运行。
- **Linux x86-64**　先在根目录执行 `python3 tools/build/build_desktop.py --target linux --editor`，再用 Godot 打开工程。
- **Windows x86-64**　先在根目录执行 `py -3 tools/build/build_desktop.py --target windows --editor`，再用 Godot 打开工程。

Windows 和 Linux 首次准备运行环境需要联网。[下载工具](../tools/build/fetch_desktop.py)校验各依赖的 SHA-256，并将脚本运行环境、绘图库和中文字体装进本机的 `engine/`。发布时一起打包，启动游戏时无需下载依赖。

## 导出

安装与编辑器版本匹配的 Godot 导出模板，在项目根目录运行对应命令。构建前用 Node 校验脚本清单。三个桌面预设共用[工程装配](../tools/build/project.py)与 [PCK 核对](../tools/build/pck.py)，按包内实际路径比对脚本、着色器、扩展注册及导入资源，排除诊断和检查文件。产物写入本机 `delivery/`。

```sh
bash tools/build/build_macos.sh
python3 tools/build/build_desktop.py --target linux
py -3 tools/build/build_desktop.py --target windows
```

macOS 构建脚本接受 `GODOT` 和 `MACOS_TEMPLATE` 环境变量。设置 `TIDE_CHECK_EXPORT=1` 可在替换本地应用前进行启动和地图检查。已有签名有效的同版本 Apple Silicon 应用时，可用 `TIDE_REUSE_EXPORT=1` 复用引擎，重新打包资源和扩展并做本地签名。签名供本机使用，未做公证。

macOS 独立包在前台游玩并锁定鼠标时，通过 TideRuntime 读取左键的 HID 状态。窗口事件可能晚于实际按键到达，界面会按顺序过滤已处理的按下与松开。暂停、打开地图、失焦或退出时停止采样。编辑器和菜单沿用 Godot 输入。两种打包路径都先[检查原生接口和事件顺序](../tools/build/check_macos_input.gd)，将同一份扩展写入应用再签名。

Windows 和 Linux 构建脚本接受 `--godot` 和 `--template` 参数。解压后保留可执行文件旁的 PCK、原生库和 `engine/`。Linux 若丢失执行权限，可在解压目录执行 `chmod +x ShittyMouse.x86_64 engine/node`。

## 重建原生扩展

需要 CMake 3.22 或更新版本和 C++17 编译器。macOS 用 `bash tools/build/build_bridge.sh`，可设置 `GODOT_CPP` 指向已有的 godot-cpp 4.5 源码。Windows 和 Linux 请在目标平台运行以下命令。

```sh
cmake -S native -B ../tide-build -DCMAKE_BUILD_TYPE=Release
cmake --build ../tide-build --config Release --target tide
```

### Linux 启动与退出检查

在解压目录执行 `./ShittyMouse.x86_64 --headless --audio-driver Dummy --log-file "$PWD/release.log" -- --release-check`。须同时看到 `[Tide] Release PASS` 和进程退出码 0。去掉 `--headless --audio-driver Dummy` 另查本机显卡和声音。无窗口运行只能验证引擎、脚本和场景切换。

本轮使用 Zig 0.14.1（`x86_64-linux-gnu.2.31`）交叉链接。用同一目标架构的 GCC 13 `crtbeginS.o` 和 `crtendS.o` 包住原生对象及 godot-cpp 静态库，保留共享库的 C++ 析构入口。裸 Zig 链接在扩展卸载后仍回调失效地址。目标机常规 GCC 构建由编译器自动引入这些启动文件，无需重复添加。

## 画质

在「游戏设置 → 画质设置 → 图形质量」中有 19 项设置。将鼠标放在右侧列表上滚动，或使用触控板、拖动滚动条、触屏滑动、PgUp / PgDn、Home / End。手柄用方向键或 X / Y。点「应用」保存，Esc 放弃草稿。预设保留曝光、锐度、饱和度和对比度，恢复默认会同时重置这些值。

粒子密度同时控制雨雪、尘土和破坏特效。阴影距离也会影响投影物的筛选。切换时域重建和 MSAA 时会先关闭冲突模式。「显示与帧率」提供 6 项设置，启用动态分辨率时会考虑 30 和 45 帧的上限，避免把主动限帧误判为性能不足。

「显示与帧率」中可调渲染比例和动态分辨率。配合时域重建使用时，100% 用于原分辨率抗锯齿，降低实际渲染比例后才进行放大。FSR 锐度仅在 FSR 2.2 下可调。[Godot 4.8 的分辨率缩放模式](https://docs.godotengine.org/en/4.8/classes/class_viewport.html#enum-viewport-scaling3dmode)

菜单文字、状态栏和室外小地图按窗口的实际像素绘制，不受 3D 渲染比例影响。使用 4K 屏幕时，可在「显示与帧率」中选择「无边框全屏」跟随桌面分辨率。调整窗口大小时，界面会自动适配，小地图显示的街区范围保持不变。

开发时可运行 `godot --resolution 3840x2160 -- --verify --ui --map-only`，检查街道小地图、放大后的全城地图和切回游戏后的像素密度。截图与检查结果保存在 `verification/ui-r4/`。

普通版使用屏幕空间反射和间接光照。离开画面的物体可能无法参与反射。

动物造型只参考照片的特征，参见 [黑白花枝鼠](https://commons.wikimedia.org/wiki/File:Lyonblackandwhitehoodedrat.jpg)、[卡皮巴拉](https://commons.wikimedia.org/wiki/File:Gfp-capybara.jpg) 和 [金丝熊](https://commons.wikimedia.org/wiki/File:Mesocricetus_auratus_-pet_hamster-8a.jpg)。选角图由游戏模型渲染。

## Windows RTX

Windows x64 预览包使用 [rtx-godot 4.8 stable](https://github.com/bailaiOWO/rtx-godot/releases/tag/rtx-4.8-stable) 社区分支和随附的 Streamline 2.10.0。完整解压，在本地运行 Play.cmd。预览包包含工程源码和编辑器，供本地测试。普通 Windows 和 Linux 包使用标准 Godot，保持原有渲染方式。

在「游戏设置 → 画质设置 → 图形质量 → DLSS 与硬件光追」选择模式并应用。默认关闭，切换画质预设也会关闭。仅支持超分时只显示前两档。显卡支持 Vulkan 光追本身不足以启用路径追踪，还需要 Forward+、引擎路径追踪接口和 Streamline 光线重建支持。

- **DLSS** 接管抗锯齿。在「显示与帧率」将渲染比例调至 67% 可测试超分。实际比例受动态分辨率和窗口缩放影响，最低为 50%。100% 原生输入使用 DLAA。
- **DLSS + 路径追踪** 同时启用硬件路径追踪和 DLSS 光线重建，暂停 SSAO、SSR 和 SSIL。关闭后恢复原有抗锯齿与屏幕空间设置。

运行 Check-Game.cmd 自动进入机场、开关地图并等待光追着色器编译。日志中的 RTX TLAS instances 应大于零，pending 应为零，最后应显示 Release PASS。首次进入光追场景会显示「正在准备光追场景」，等待模型提交和光线重建稳定后再开始计时。若渲染器持续没有可用场景，等待达到 15 秒后会临时切换至 DLSS，保留原有的磁盘设置。同步编译期间渲染线程可能暂时阻塞。运行 Check-RTX.cmd 单独检查显卡和引擎。脚本用一个立方体依次测试关闭、超分、路径追踪、恢复 MSAA，要求路径追踪时 TLAS 实例数大于零。普通 Godot 下可运行 `godot --script tools/checks/check_rtx.gd` 测试回退。

### 重新打包

下载上述发行页的原始编辑器 ZIP，运行以下命令。构建脚本校验 SHA-256 并使用本机 Godot 4.8 导入资源。

```sh
python3 tools/build/build_rtx_preview.py rtx-godot_v4.8-stable_win64.zip
```

正式 Windows RTX 包需要按分支说明自行编译开启 Streamline 的 x86_64 发布模板。使用同一版本的编辑器、模板及运行库。在 Windows 上执行以下命令，路径按本机实际位置替换。发布前需一并提供所用 SDK 的许可文件。

```powershell
py -3 tools/build/build_desktop.py --target windows --godot C:/RTX/editor.exe --template C:/RTX/template_release.exe --streamline C:/RTX/bin/x64
```

### Windows 启动回归检查

两个 Windows 包共用 `bin/tide.dll`。本轮普通版使用 Zig 0.14.1（`x86_64-windows-gnu`）和 godot-cpp 4.5 stable，静态链接 C++ 运行库。更新 DLL 后需重新生成并分别解压测试两个包。普通版在解压目录运行 `ShittyMouse.exe -- --release-check`，RTX 预览版运行 `Check-Game.cmd`。默认日志在 `%APPDATA%\Tide Bay\Shitty Mouse\logs\godot.log`。

若出现 `Cannot find instance binding callbacks` 并提到 World3D 或 FileAccess，请检查是否混用了旧版 DLL。普通版 DLL 在 EXE 旁，RTX 预览版在 `game\bin`。此时即使 engine 目录完整也可能出现加载失败提示。
