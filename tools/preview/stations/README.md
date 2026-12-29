# 潮湾地铁站外观方案

首次构建先运行 `npm ci --prefix tools/preview/stations`，并安装苹方、冬青黑体或微软雅黑。然后在工程根目录执行 `node tools/preview/stations/survey.cjs && node tools/preview/stations/build.cjs`。测绘脚本读取当前城市，构建脚本复用最近一次测绘和九座地标的几何、地块及 GLB 工具。输出位于 `output/stations`。

直接打开「潮湾地铁站.html」。点站口图面或「线路图」查看本站对应的全网图，按 Esc 关闭。点击「全部车站」对照造型，选一座进入模型。方向键左右换站，Esc 切换总览，拖动旋转，滚轮或双指缩放，右键拖动平移。可在文件地址后加 `#all` 或站点 ID，例如 `#sail-west`。

`models/sites.json` 记录轨面、入口轴、模型摆位和站牌位置。GLB 使用米制，X 向东，Y 向上，Z 向南。地面及高架站取站台中心的地面投影为原点，地下站取主口电梯中心的地面投影。按站点的 x、z 平移即可落位。中文站名由预览器绘制，GLB 内嵌本站线路图、标牌底板与线路色条。

「线路图」文件夹内共 17 张图，站序、编号、颜色与游戏共用数据。镜湖的体育场口和音乐厅口共用镜湖站图。

游戏中的 13 座独立车站与预览共用外观。游戏按实际线路、站位和高度生成站房，保留动态电梯、可走楼梯、站台、承重系统及特殊建筑的既有入口。预览中的固定门、简化踏步、桥墩和周边街景只用于展示。全部 19 个入口使用当前运营线路图。

修改外观后，在仓库根目录运行 `node tools/preview/stations/compile.cjs && node tools/build/scripts.cjs --sync` 生成游戏脚本。用 `node tools/preview/stations/check-entries.cjs` 验证站口图集，用 `python3 tools/checks/check_stations.py --capture output/stations-game` 在临时存档中检查外观、通行、镜头和损毁。
