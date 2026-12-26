# 共享模型引用清单

由 `python3 tools/assets/inventory.py` 汇总烘焙结果、脚本引用和[原生游戏中的资源记录](art-review/library.json)。图集尺寸针对每张底色图和表面图。实际通道、明暗及尺度见[材质表](ART_MATERIALS.md)。

|库|部件|精度档|材质槽|每张图集|访问入口文件|
|---|---:|---:|---:|---|---:|
|[atelier](../src/render/data/atelier.js)|15|45|3|512 × 512|13|
|[fancyRat](../src/render/data/fancyRat.js)|2|6|1|512 × 512|1|
|[frontage](../src/render/data/frontage.js)|10|29|3|512 × 512|2|
|[kerb](../src/render/data/kerb.js)|4|12|3|512 × 512|3|
|[living](../src/render/data/living.js)|17|48|6|1024 × 1024|5|
|[market](../src/render/data/market.js)|25|62|4|1024 × 1024|5|
|[mobility](../src/render/data/mobility.js)|4|12|4|512 × 512|3|
|[uniform](../src/render/data/uniform.js)|4|12|3|512 × 512|1|

当前共 81 件、226 档、27 个有效材质槽。按量化顶点和索引比对，二进制完全相同的有 0 组。没有合并旋转后形似、拓扑不同或破坏归属不同的零件。

## 两次运行期间的复用

跨房、跨区、街区倒塌和全城事件合计查询 25,761 次，访问 81/81 件，解码过 205/226 档。未用的 21 档继续按首次投影需求加载。查询包含预热、接触和碎片取样，不能当作出现在屏幕上的次数。

|连续运行，重启后另计|访问件数|解码档数|解码数组字节|图集页数|重复解码的档|重复上传的页|
|---|---:|---:|---:|---:|---:|---:|
|rush-rooms → rush-journey-night → stress-cascade → stress-return|78|195|4,960,164|16|0|0|
|stress-reopen → panorama-wave|80|131|4,520,496|16|0|0|

字节数只含解码后的顶点属性和索引，不含 JS 对象、材质和显存。相同模型可能需要多个实例池或拥有不同的衣色。两次记录取得时尚未移除空材质槽。已引用模型和精度档未因此改变。

## 配方与三角面数

入口按库调用点、装配器、带数字后缀的模型名匹配。名称只用于定位代码。动态选型以游戏的资源记录为准。

|模型|从近到远|查询次数|已用档|入口，最多三处|
|---|---:|---:|---:|---|
|atelier / shutter|240 → 144 → 12|244|0、2|[glazing.js](../src/render/buildings/standard/glazing.js)|
|atelier / windowGarden|1182 → 264 → 24|191|0、2|[facilities.js](../src/render/buildings/standard/facilities.js)、[glazing.js](../src/render/buildings/standard/glazing.js)、[terraces.js](../src/render/buildings/standard/roof/terraces.js)|
|atelier / sedum|2916 → 588 → 60|77|0、1、2|[terraces.js](../src/render/buildings/standard/roof/terraces.js)|
|atelier / parkSeat|384 → 144 → 72|10|0、2|[terraces.js](../src/render/buildings/standard/roof/terraces.js)|
|atelier / gardenLight|336 → 192 → 144|10|0、2|[terraces.js](../src/render/buildings/standard/roof/terraces.js)|
|atelier / pantile|84 → 28 → 12|814|0、2|[assembly.js](../src/render/buildings/standard/roof/assembly.js)|
|atelier / cornice|48 → 16 → 12|712|0、1、2|[facilities.js](../src/render/buildings/standard/facilities.js)、[near.js](../src/render/buildings/standard/near.js)|
|atelier / sash|180 → 120 → 60|2074|0、1、2|[glazing.js](../src/render/buildings/standard/glazing.js)|
|atelier / flutedPier|224 → 48 → 12|736|0、1、2|[frame.js](../src/render/buildings/standard/frame.js)、[galleries.js](../src/render/buildings/standard/galleries.js)|
|atelier / spout|296 → 96 → 24|46|0、1、2|[facades.js](../src/render/buildings/special/oldtown/facades.js)、[near.js](../src/render/buildings/standard/near.js)|
|atelier / condenser|1688 → 208 → 52|248|0、1、2|[facades.js](../src/render/buildings/special/oldtown/facades.js)、[facilities.js](../src/render/buildings/standard/facilities.js)、[gardens.js](../src/render/parks/gardens.js)|
|atelier / basinTap|428 → 140 → 40|47|0、1、2|[bath.js](../src/render/items/furniture/bath.js)|
|atelier / callPanel|1044 → 324 → 24|17|0、2|[elevator.js](../src/render/buildings/shared/elevator.js)|
|atelier / plinth|28 → 12 → 12|549|0、1、2|[walls.js](../src/render/buildings/standard/walls.js)|
|atelier / lightTray|204 → 60 → 12|226|0、1、2|[floors.js](../src/render/buildings/standard/floors.js)|
|fancyRat / hoodedCoat|3916 → 1004 → 276|2|0、1、2|[coat.js](../src/render/rigs/rat/coat.js)|
|fancyRat / blueMask|1676 → 444 → 136|2|0、1、2|[coat.js](../src/render/rigs/rat/coat.js)|
|frontage / bayWindow|788 → 132 → 60|524|0、1、2|[facades.js](../src/render/buildings/special/oldtown/facades.js)|
|frontage / cedarWindow|788 → 132 → 60|114|0、1、2|[facades.js](../src/render/buildings/special/oldtown/facades.js)|
|frontage / shopWindow|1164 → 300 → 204|104|0、1、2|[facades.js](../src/render/buildings/special/oldtown/facades.js)|
|frontage / entryPull|624 → 320 → 24|4|0、2|[entry-door.js](../src/render/buildings/shared/entry-door.js)|
|frontage / brassRing|900 → 208 → 24|8|0、2|[entry-door.js](../src/render/buildings/shared/entry-door.js)|
|frontage / intercom|216 → 24 → 12|12|0、1、2|[entry-door.js](../src/render/buildings/shared/entry-door.js)|
|frontage / greeting|168 → 36 → 12|16|0、2|[entry-door.js](../src/render/buildings/shared/entry-door.js)|
|frontage / postSlot|264 → 48 → 24|4|0、2|[entry-door.js](../src/render/buildings/shared/entry-door.js)|
|frontage / roundKnob|584 → 216 → 80|4|0、2|[entry-door.js](../src/render/buildings/shared/entry-door.js)|
|frontage / caution|256 → 144|12|0、1|[entry-door.js](../src/render/buildings/shared/entry-door.js)|
|kerb / esplanade|2232 → 204 → 156|35|0、1、2|[recipes.js](../src/render/items/street/recipes.js)|
|kerb / standpipe|2548 → 660 → 260|2|0、1、2|[recipes.js](../src/render/items/street/recipes.js)|
|kerb / litterBin|1224 → 304 → 144|2096|0、1、2|[recipes.js](../src/render/items/street/recipes.js)、[fixtures.js](../src/render/parks/fixtures.js)|
|kerb / planeTree|1222 → 416 → 88|2|0、1、2|[recipes.js](../src/render/items/street/recipes.js)、[trees.js](../src/render/items/street/trees.js)|
|living / ashChair|1840 → 240 → 108|46|0、1、2|[pranks.js](../src/app/encounters/pranks.js)、[recipes.js](../src/render/items/furniture/recipes.js)|
|living / casterChair|2156 → 432 → 108|2|0、1、2|[seating.js](../src/render/items/furniture/seating.js)|
|living / ashTop|264 → 24 → 12|50|0、1、2|[seating.js](../src/render/items/furniture/seating.js)|
|living / bayPlace|444 → 180 → 44|46|0、1、2|[seating.js](../src/render/items/furniture/seating.js)|
|living / quartz|132 → 24 → 12|25|0、1、2|[kitchen.js](../src/render/items/furniture/kitchen.js)|
|living / oakFront|668 → 60 → 12|61|0、1、2|[kitchen.js](../src/render/items/furniture/kitchen.js)|
|living / pull|168 → 72 → 12|61|0、1、2|[kitchen.js](../src/render/items/furniture/kitchen.js)|
|living / board|204 → 12|25|0、1|[kitchen.js](../src/render/items/furniture/kitchen.js)|
|living / workScreen|984 → 84 → 48|312|0、1、2|[room-props.js](../src/render/buildings/shared/room-props.js)|
|living / keyDeck|192 → 24 → 12|312|0、1、2|[room-props.js](../src/render/buildings/shared/room-props.js)|
|living / opticalMouse|248 → 12|312|0、1|[room-props.js](../src/render/buildings/shared/room-props.js)|
|living / workUnit|1040 → 96 → 24|312|0、1、2|[room-props.js](../src/render/buildings/shared/room-props.js)|
|living / porcelainCup|460 → 172 → 28|349|0、1、2|[room-props.js](../src/render/buildings/shared/room-props.js)、[recipes.js](../src/render/items/furniture/recipes.js)|
|living / soupBowl|520 → 40|25|0、1|[kitchen.js](../src/render/items/furniture/kitchen.js)|
|living / records0|168 → 36 → 24|3036|0、1、2|[room-props.js](../src/render/buildings/shared/room-props.js)|
|living / records1|168 → 36 → 24|3018|0、1、2|[room-props.js](../src/render/buildings/shared/room-props.js)|
|living / records2|168 → 36 → 24|3034|0、1、2|[room-props.js](../src/render/buildings/shared/room-props.js)|
|market / rack|2116 → 612 → 192|36|0、1、2|[market.js](../src/render/assets/market.js)|
|market / daily|108 → 12|36|0、1|[market.js](../src/render/assets/market.js)|
|market / juice|108 → 12|854|0、1|[market.js](../src/render/assets/market.js)、[building.js](../src/render/buildings/special/newbay/building.js)、[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / milk|180 → 12|852|0、1|[market.js](../src/render/assets/market.js)、[building.js](../src/render/buildings/special/newbay/building.js)、[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / sardine|204 → 28 → 12|752|0、1、2|[market.js](../src/render/assets/market.js)、[building.js](../src/render/buildings/special/newbay/building.js)、[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / soda|192 → 28 → 12|930|0、1、2|[market.js](../src/render/assets/market.js)、[building.js](../src/render/buildings/special/newbay/building.js)、[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / oats|108 → 12|760|0、1|[market.js](../src/render/assets/market.js)、[building.js](../src/render/buildings/special/newbay/building.js)、[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / peach|192 → 28 → 12|750|0、1、2|[market.js](../src/render/assets/market.js)、[building.js](../src/render/buildings/special/newbay/building.js)、[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / berry|280 → 128 → 12|28|0、1、2|[market.js](../src/render/assets/market.js)、[hinges.js](../src/render/items/hinges.js)|
|market / checkout|932 → 192 → 60|22|0、1、2|[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / island|564 → 108 → 36|8|0、2|[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / till|592 → 108 → 48|24|0、1、2|[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / iceBox|672 → 264 → 168|21|0、1、2|[market.js](../src/render/assets/market.js)|
|market / chillLabel|108 → 12|21|0、1|[market.js](../src/render/assets/market.js)|
|market / frozenPeach|132 → 12|96|0、1|[market.js](../src/render/assets/market.js)|
|market / frozenPeas|132 → 12|98|0、1|[market.js](../src/render/assets/market.js)|
|market / frozenFish|132 → 12|92|0、1|[market.js](../src/render/assets/market.js)|
|market / shopDoor|780 → 204 → 84|2|0、1、2|[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / welcome|108 → 12|2|0、1|[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / fixture|372 → 48 → 24|16|0|[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / tile|24 → 12|24|0|[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / ceramic|48 → 12|6|0、1|[interior-kit.js](../src/render/buildings/shared/interior-kit.js)、[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / offer|36 → 12|4|0、1|[interiors.js](../src/render/buildings/special/newbay/interiors.js)|
|market / paneRail|308 → 36 → 12|174|0|[interior.js](../src/render/buildings/special/marina/interior.js)|
|market / glider|252 → 60|48|0|[market.js](../src/content/marina/market.js)|
|mobility / roadTyre|1152 → 288 → 80|33|0、1、2|[ebike.js](../src/render/vehicles/ebike.js)、[road.js](../src/render/vehicles/road.js)、[traffic-wheels.js](../src/render/vehicles/traffic-wheels.js)|
|mobility / scooter|3472 → 724 → 180|4|0、2|[ebike.js](../src/render/vehicles/ebike.js)|
|mobility / insulatedBox|1292 → 84 → 36|2|0、2|[ebike.js](../src/render/vehicles/ebike.js)|
|mobility / scooterLid|432 → 48 → 24|2|0、2|[ebike.js](../src/render/vehicles/ebike.js)|
|uniform / workApron|580 → 408 → 48|30|0、1、2|[body.js](../src/render/rigs/human/body.js)|
|uniform / helmet|1464 → 400 → 184|20|0、1、2|[clothing.js](../src/render/rigs/human/clothing.js)|
|uniform / cap|488 → 168 → 104|17|0、1、2|[clothing.js](../src/render/rigs/human/clothing.js)|
|uniform / serviceCap|804 → 340 → 136|29|0、1、2|[clothing.js](../src/render/rigs/human/clothing.js)|

## 旧实现

历史鼠形只在[离线对照工具](../tools/assets/inspect.js)的 `archivedRat` 与 `studyRig` 中构造。碰撞模板、远景替身和原有损毁区间仍各有用途。
生产脚本中已移除 `classicModels` 开关。
