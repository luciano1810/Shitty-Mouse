# 潮湾市规划展览馆

[设计稿与游戏实景对照](implementation.html) · [打开三维模型](index.html) · [迁址前后](index.html#map) · [分层查看](index.html#split) · [原设计图册](gallery.pdf) · [静态模型](gallery.glb) · [地块数据](survey.json)

游戏里的规划展览馆已经迁到镜湖区南港大道北侧。沿北侧人行道走到南门，进门左边是咨询台，往里走到横廊，西侧乘电梯，东侧走楼梯。南港大道对面的原址现为中央医院西翼。

![南港高架旁的新馆，游戏日景](game-east.jpg)

[旧馆](current.jpg) · [街区俯视](game-block.jpg) · [桥下入口](game-walk.jpg) · [正立面](game-face.jpg) · [游戏夜景](game-night.jpg)

## 南港大道两侧

| 建筑 | 地块范围（米） | 门口坐标（米） | 使用情况 |
|---|---|---|---|
| 规划展览馆 | x 704–720，z 518–530 | 南门 710.5，530.5 | 沿用 `bld-civic-park-124`，四层，屋面高 12.8 米 |
| 旧馆地块 | x 696–714，z 543–562 | 中央医院西翼北门 704.5，542.5 | 18 × 19 米，整块归中央医院西翼 |
| 中央医院 | x 716–740，z 543–569 | 北门 727.5，542.5 | 主楼和屋顶停机坪 |
| 镜湖街屋 517 | x 658–670，z 542–554 | 北门 663.5，541.5 | 一层山海茶铺，二层红砖披萨 |

新馆正对旧址。原来的街屋向西迁到博物馆街弯道旁的开放空间，替换该处的喷泉等街景。为避开人行道，街屋面宽从 14 米缩至 12 米，进深仍为 12 米。新馆东侧篮球场、镜湖站和 12 路的规划展览馆站、中央医院站保留原位。

定稿的迁址总图保留了最初划给医院的 342 平方米地块。当前游戏中，这块地已由[中央医院西翼](../hospital/README.md)使用，东西两翼之间留有两米通道。地图上点击四条檐带的图标，导航到展馆南门。

![展馆、街道和医院两翼的游戏地图](game-atlas.jpg)

## 展厅

| 楼层 | 内容 | 实机画面 |
|---|---|---|
| [一层](index.html#f0) | 港湾开埠，码头和骑楼街 | [俯视](game-plan1.jpg) · [展台](game-harbour.jpg) · [客轮](game-ferry.jpg) |
| [二层](index.html#f1) | 潮湾全景，约 6 × 4 米的城市沙盘 | [俯视](game-plan2.jpg) · [地形和建筑](game-bay.jpg) · [市中心](game-skyline.jpg) |
| [三层](index.html#f2) | 轨道与桥梁，双塔斜拉桥和列车 | [俯视](game-plan3.jpg) · [展台](game-rail.jpg) · [轮组与斜拉索](game-coach.jpg) |
| [四层](index.html#f3) | 未来街区，水街模型和设计工位 | [俯视](game-plan4.jpg) · [展台](game-district.jpg) · [步桥](game-street.jpg) · [工位](game-desk.jpg) |
| [屋顶](index.html#garden) | 十字步道和四座花岛 | [屋面鸟瞰](game-garden.jpg) |

新馆有四层，每层 192 平方米，共 768 平方米，比旧馆多 84 平方米。二层沙盘读取城市岸线、道路、建筑、桥和机场数据，适当放大楼高。其余三座模型展示港口、桥梁和街区的设计意向。

## 游戏实装

[入口](game-entry.jpg) · [咨询台](game-reception.jpg) · [折返楼梯](game-stair.jpg) · [大堂](game-lobby.jpg) · [工作区](game-office.jpg)

用 Godot 4.8 打开根目录的 `project.godot`，按 F5 进入游戏。在地图找到镜湖区南港大道北侧的规划展览馆，或乘 12 路到规划展览馆站。四张大展台分别位于一至四楼，楼层内设盖章、模型、打印、放映设备。日间有咨询员、讲解员、参观者和设计师，按游戏时间 09:00 至 18:00 排班。屋顶花园沿用游戏的屋面系统，客梯停靠一至四楼。

[楼层与地契](../../src/worldgen/buildings/standard/planning-hall.js)、[外立面](../../src/render/buildings/standard/planning-hall.js)、[家具及场地构件](../../src/render/buildings/standard/planning-design.js)和[四座展台](../../src/render/buildings/standard/planning-models.js)供游戏和模型生成程序共用。[游戏装配代码](../../src/render/buildings/standard/planning-fit.js)负责接入场景、玻璃、碰撞及损毁状态。设计稿中用来表示比例的人物由游戏里的 NPC 代替。原图册中的实景记录早期版本，最新画面见[对照页](implementation.html)。

## 核对方法

对照页保留了各层原图。游戏俯视图把相机近裁面放到天花板下方，展示当前楼层。四楼实际只保留下行梯段。拍摄近景时保留游戏人物、室内灯光和窗外街区。按原图轴线补建的[游戏细部](../../src/render/buildings/standard/planning-details.js)与家具共用损毁记录，独立于原稿的几何比对。实机检查另外核对客轮桅杆、机场标线、五节车厢的轮组、三座步桥的栏杆和两名设计师的键盘位置。

三维定稿保存在 `index.html`，可拖动查看各层。比对工具把模型重新生成到临时目录，再读取原稿内嵌的几何、材质和展签。二楼沙盘中的建筑会随当前城市变化。实机验证在独立临时项目内运行，沿街步行入馆，走完三段楼梯后乘电梯下楼并从南门离开。取景时使用游戏内的摄影相机。

```sh
node tools/checks/planning_model.cjs
python3 tools/checks/check_planning.py --capture output/playwright/planning/review/visit
python3 tools/preview/planning/game.py
python3 tools/preview/planning/compare.py
```
