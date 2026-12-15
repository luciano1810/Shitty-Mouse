# 桌面平台与构建

游戏入口为仓库根目录的 [project.godot](../project.godot)。默认使用 Godot 4.8、Forward+ 和 Jolt。请保留 [bin](../bin/) 里的扩展配置、UID 和对应平台的库。

## 在编辑器中运行

- **macOS 13 及以上，Apple Silicon**　用 Godot 4.8 导入工程，首次资源导入完成后按 F5。脚本通过系统 JavaScriptCore 运行。
- **Linux x86-64**　先在根目录执行 `python3 tools/build_desktop.py --target linux --editor`，再用 Godot 打开工程。
- **Windows x86-64**　先在根目录执行 `py -3 tools/build_desktop.py --target windows --editor`，再用 Godot 打开工程。

Windows 和 Linux 首次准备运行环境需要联网。[下载工具](../tools/fetch_desktop.py)校验各依赖的 SHA-256，并将脚本运行环境、绘图库和中文字体装进本机的 `engine/`。发布时一起打包，启动游戏时无需下载依赖。

## 导出

安装与编辑器版本匹配的 Godot 导出模板，在项目根目录运行对应命令。产物写入本机 `delivery/`。

```sh
bash tools/build_macos.sh
python3 tools/build_desktop.py --target linux
py -3 tools/build_desktop.py --target windows
```

macOS 构建脚本接受 `GODOT` 和 `MACOS_TEMPLATE` 环境变量。设置 `TIDE_CHECK_EXPORT=1` 可在替换本地应用前进行启动和地图检查。已有签名有效的同版本 Apple Silicon 应用时，可用 `TIDE_REUSE_EXPORT=1` 复用引擎，重新打包资源和扩展并做本地签名。签名供本机使用，未做公证。

Windows 和 Linux 构建脚本接受 `--godot` 和 `--template` 参数。解压后保留可执行文件旁的 PCK、原生库和 `engine/`。Linux 若丢失执行权限，可在解压目录执行 `chmod +x ShittyMouse.x86_64 engine/node`。

## 重建原生扩展

需要 CMake 3.22 或更新版本和 C++17 编译器。macOS 用 `bash tools/build_bridge.sh`，可设置 `GODOT_CPP` 指向已有的 godot-cpp 4.5 源码。Windows 和 Linux 请在目标平台运行以下命令。

```sh
cmake -S native -B ../tide-build -DCMAKE_BUILD_TYPE=Release
cmake --build ../tide-build --config Release --target tide
```

## 画质

在「游戏设置 → 画质设置 → 图形质量」中有 18 项设置。将鼠标放在右侧列表上滚动，或使用触控板、拖动滚动条、触屏滑动、PgUp / PgDn、Home / End。手柄用方向键或 X / Y。点「应用」保存，Esc 放弃草稿。预设保留曝光、锐度、饱和度和对比度，恢复默认会同时重置这些值。

粒子密度同时控制雨雪、尘土和破坏特效。阴影距离也会影响投影物的筛选。切换时域重建和 MSAA 时会先关闭冲突模式。「显示与帧率」提供 6 项设置，启用动态分辨率时会考虑 30 和 45 帧的上限，避免把主动限帧误判为性能不足。

「显示与帧率」中可调渲染比例和动态分辨率。配合时域重建使用时，100% 用于原分辨率抗锯齿，降低实际渲染比例后才进行放大。FSR 锐度仅在 FSR 2.2 下可调。[Godot 4.8 的分辨率缩放模式](https://docs.godotengine.org/en/4.8/classes/class_viewport.html#enum-viewport-scaling3dmode)

游戏使用屏幕空间反射和间接光照。离开画面的物体可能无法参与反射。项目未启用硬件光追或 DLSS。

动物造型只参考照片的特征，参见 [黑白花枝鼠](https://commons.wikimedia.org/wiki/File:Lyonblackandwhitehoodedrat.jpg)、[卡皮巴拉](https://commons.wikimedia.org/wiki/File:Gfp-capybara.jpg) 和 [金丝熊](https://commons.wikimedia.org/wiki/File:Mesocricetus_auratus_-pet_hamster-8a.jpg)。选角图由游戏模型渲染。
