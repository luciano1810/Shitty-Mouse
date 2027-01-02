# 全游戏建模资产覆盖清单

与[升级计划](FULL_GAME_ART.md)配套。以生产配方为盘点单位，程序生成的颜色、旋转、尺寸和同一场地的实例共用配方。源文件与网格登记说明生产范围，实拍说明可见效果。两者分开记录。

## 按资产查实拍

|对象|原报告编号|补充信息|
|---|---|---|
|普通建筑、屋面、门窗、楼梯和陈设|[01–12](ART_REVIEW.html#1)、[13–20](ART_REVIEW.html#13)|[强制项 2A](ART_REVIEW.html#4) · [出生点](ART_REVIEW.html#12) · [书架与电唱机](art-review/people-books.jpg) · [唱片](art-review/close-vinyl.jpg) · [目录柜](art-review/close-catalog.jpg) · [厨卫](art-review/close-finishes.jpg)|
|特殊建筑与站点|[21–28](ART_REVIEW.html#21)|[新湾城](ART_REVIEW.html#23) · [机场](ART_REVIEW.html#25) · [帆影汇](ART_REVIEW.html#27) · [地铁站前](art-review/station-apron.jpg)|
|街道、任务、工具与食品|[29–38](ART_REVIEW.html#29)、[39–48](ART_REVIEW.html#39)|[152 个登记事件和机关](ART_EVENTS.md) · [广告排版](art-review/print-size.jpg) · [宣传车](ART_REVIEW.html#30) · [绿篱](ART_REVIEW.html#31) · [机器人](ART_REVIEW.html#34)|
|角色、动物、装备与交通|[49–54](ART_REVIEW.html#49)、[55–64](ART_REVIEW.html#55)|[手部道具](ART_REVIEW.html#37) · [坦克运动](ART_REVIEW.html#55) · [坦克失效](ART_REVIEW.html#56) · [客舱遮光板](art-review/close-shades.jpg) · [事故清障](ART_REVIEW.html#63)|
|基础设施、自然和街面|[65–72](ART_REVIEW.html#65)|[断桥](ART_REVIEW.html#66) · [货场](ART_REVIEW.html#68) · [沙堆承载](art-review/close-yard-sand.jpg) · [松树加载](art-review/close-grove.jpg) · [海岸晴雨](art-review/close-shoreline.jpg) · [老城后院](ART_REVIEW.html#72)|
|共享表面、损毁与分档|[73–80](ART_REVIEW.html#73)|[通道与尺度](ART_MATERIALS.md) · [炭化与断片](art-review/close-hearth.jpg) · [原生开销](ART_PERFORMANCE.md) · [逐件复用统计](ART_INVENTORY.md)|

## 可复用模型

|资源与图集|模型名|精度档|
|---|---|---|
|[atelier](../assets/source/atelier.glb)|shutter、windowGarden、sedum、parkSeat、gardenLight、pantile、cornice、sash、flutedPier、spout、condenser、basinTap、callPanel、plinth、lightTray|3|
|[fancyRat](../assets/source/fancyRat.glb)|hoodedCoat、blueMask|3|
|[frontage](../assets/source/frontage.glb)|bayWindow、cedarWindow、shopWindow、entryPull、brassRing、intercom、greeting、postSlot、roundKnob、caution|2、3|
|[kerb](../assets/source/kerb.glb)|esplanade、standpipe、litterBin、planeTree|3|
|[living](../assets/source/living.glb)|ashChair、casterChair、ashTop、bayPlace、quartz、oakFront、pull、board、workScreen、keyDeck、opticalMouse、workUnit、porcelainCup、soupBowl、records0、records1、records2|2、3|
|[market](../assets/source/market.glb)|rack、daily、juice、milk、sardine、soda、oats、peach、berry、checkout、island、till、iceBox、chillLabel、frozenPeach、frozenPeas、frozenFish、shopDoor、welcome、fixture、tile、ceramic、offer、paneRail、glider|2、3|
|[mobility](../assets/source/mobility.glb)|roadTyre、scooter、insulatedBox、scooterLid|3|
|[uniform](../assets/source/uniform.glb)|workApron、helmet、cap、serviceCap|3|

## 生成路径

依照[生产脚本清单](../tools/build/manifest.json)中 324 个渲染入口归类。data 行包括八个烘焙库与 Z4 网格。湾心里由其他开发者同步建设，此处列出已登记的文件，取景记录没有覆盖该新区的专项验收。

|类目|实际入口|
|---|---|
|共享|[claim-effects](../src/render/claim-effects.js) · [core3d](../src/render/core3d.js) · [form](../src/render/form.js) · [fx](../src/render/fx.js) · [green](../src/render/green.js) · [interaction-fx](../src/render/interaction-fx.js) · [kit](../src/render/kit.js) · [lighting](../src/render/lighting.js) · [part-geometry](../src/render/part-geometry.js) · [primitives](../src/render/primitives.js) · [pursuit-art](../src/render/pursuit-art.js) · [quality](../src/render/quality.js) · [sewer](../src/render/sewer.js) · [submit](../src/render/submit.js) · [surfaces](../src/render/surfaces.js) · [visibility](../src/render/visibility.js) · [works](../src/render/works.js)|
|assets|[instances](../src/render/assets/instances.js) · [library](../src/render/assets/library.js) · [market](../src/render/assets/market.js)|
|buildings/shared|[cuts](../src/render/buildings/shared/cuts.js) · [elevator](../src/render/buildings/shared/elevator.js) · [entry-door](../src/render/buildings/shared/entry-door.js) · [fall](../src/render/buildings/shared/fall.js) · [fracture](../src/render/buildings/shared/fracture.js) · [furniture](../src/render/buildings/shared/furniture.js) · [glass](../src/render/buildings/shared/glass.js) · [interior-kit](../src/render/buildings/shared/interior-kit.js) · [kit](../src/render/buildings/shared/kit.js) · [lighting](../src/render/buildings/shared/lighting.js) · [lobby](../src/render/buildings/shared/lobby.js) · [platforms](../src/render/buildings/shared/platforms.js) · [remains](../src/render/buildings/shared/remains.js) · [roofs](../src/render/buildings/shared/roofs.js) · [room-props](../src/render/buildings/shared/room-props.js) · [rubble-skin](../src/render/buildings/shared/rubble-skin.js) · [rubble](../src/render/buildings/shared/rubble.js) · [sections](../src/render/buildings/shared/sections.js) · [stairs](../src/render/buildings/shared/stairs.js) · [station-entry](../src/render/buildings/shared/station-entry.js) · [views](../src/render/buildings/shared/views.js)|
|buildings/special|[powerplant](../src/render/buildings/special/powerplant.js)|
|buildings/special/airport|[cockpit](../src/render/buildings/special/airport/cockpit.js) · [exterior](../src/render/buildings/special/airport/exterior.js) · [fittings](../src/render/buildings/special/airport/fittings.js) · [frame](../src/render/buildings/special/airport/frame.js) · [luggage](../src/render/buildings/special/airport/luggage.js) · [rooms](../src/render/buildings/special/airport/rooms.js) · [station-link](../src/render/buildings/special/airport/station-link.js) · [treads](../src/render/buildings/special/airport/treads.js)|
|buildings/special/marina|[exterior](../src/render/buildings/special/marina/exterior.js) · [garden](../src/render/buildings/special/marina/garden.js) · [gateway](../src/render/buildings/special/marina/gateway.js) · [glasshouse](../src/render/buildings/special/marina/glasshouse.js) · [hall](../src/render/buildings/special/marina/hall.js) · [interior](../src/render/buildings/special/marina/interior.js) · [pier](../src/render/buildings/special/marina/pier.js) · [skin](../src/render/buildings/special/marina/skin.js) · [station](../src/render/buildings/special/marina/station.js)|
|buildings/special/newbay|[building](../src/render/buildings/special/newbay/building.js) · [interiors](../src/render/buildings/special/newbay/interiors.js) · [model](../src/render/buildings/special/newbay/model.js) · [roof](../src/render/buildings/special/newbay/roof.js)|
|buildings/special/oldtown|[facades](../src/render/buildings/special/oldtown/facades.js) · [floors](../src/render/buildings/special/oldtown/floors.js) · [roofs](../src/render/buildings/special/oldtown/roofs.js) · [scene](../src/render/buildings/special/oldtown/scene.js) · [walls](../src/render/buildings/special/oldtown/walls.js) · [weather](../src/render/buildings/special/oldtown/weather.js) · [windows](../src/render/buildings/special/oldtown/windows.js)|
|buildings/special/wanxinli|[arcade](../src/render/buildings/special/wanxinli/arcade.js) · [base](../src/render/buildings/special/wanxinli/base.js) · [building](../src/render/buildings/special/wanxinli/building.js) · [clock](../src/render/buildings/special/wanxinli/clock.js) · [hall](../src/render/buildings/special/wanxinli/hall.js)|
|buildings/special/yard|[crane](../src/render/buildings/special/yard/crane.js) · [frame](../src/render/buildings/special/yard/frame.js) · [grounds](../src/render/buildings/special/yard/grounds.js) · [model](../src/render/buildings/special/yard/model.js)|
|buildings/standard|[atrium](../src/render/buildings/standard/atrium.js) · [blocks](../src/render/buildings/standard/blocks.js) · [entries](../src/render/buildings/standard/entries.js) · [facilities](../src/render/buildings/standard/facilities.js) · [floors](../src/render/buildings/standard/floors.js) · [frame](../src/render/buildings/standard/frame.js) · [galleries](../src/render/buildings/standard/galleries.js) · [geometry](../src/render/buildings/standard/geometry.js) · [glazing](../src/render/buildings/standard/glazing.js) · [levels](../src/render/buildings/standard/levels.js) · [lights](../src/render/buildings/standard/lights.js) · [materials](../src/render/buildings/standard/materials.js) · [mid](../src/render/buildings/standard/mid.js) · [near](../src/render/buildings/standard/near.js) · [options](../src/render/buildings/standard/options.js) · [panels](../src/render/buildings/standard/panels.js) · [scene](../src/render/buildings/standard/scene.js) · [shadows](../src/render/buildings/standard/shadows.js) · [shells](../src/render/buildings/standard/shells.js) · [shop-atlas](../src/render/buildings/standard/shop-atlas.js) · [signs](../src/render/buildings/standard/signs.js) · [skyline](../src/render/buildings/standard/skyline.js) · [storefronts](../src/render/buildings/standard/storefronts.js) · [tenements](../src/render/buildings/standard/tenements.js) · [view](../src/render/buildings/standard/view.js) · [walls](../src/render/buildings/standard/walls.js) · [window-atlas](../src/render/buildings/standard/window-atlas.js)|
|buildings/standard/roof|[assembly](../src/render/buildings/standard/roof/assembly.js) · [crowns](../src/render/buildings/standard/roof/crowns.js) · [equipment](../src/render/buildings/standard/roof/equipment.js) · [landmarks](../src/render/buildings/standard/roof/landmarks.js) · [terraces](../src/render/buildings/standard/roof/terraces.js)|
|camera|[follow](../src/render/camera/follow.js) · [islands](../src/render/camera/islands.js) · [projection](../src/render/camera/projection.js) · [sewer](../src/render/camera/sewer.js)|
|data|[atelier](../src/render/data/atelier.js) · [fancyRat](../src/render/data/fancyRat.js) · [frontage](../src/render/data/frontage.js) · [kerb](../src/render/data/kerb.js) · [living](../src/render/data/living.js) · [market](../src/render/data/market.js) · [mobility](../src/render/data/mobility.js) · [uniform](../src/render/data/uniform.js) · [z4_mesh](../src/render/data/z4_mesh.js)|
|effects|[beams](../src/render/effects/beams.js) · [fire](../src/render/effects/fire.js) · [hits](../src/render/effects/hits.js) · [labels](../src/render/effects/labels.js) · [oldtown](../src/render/effects/oldtown.js) · [particles](../src/render/effects/particles.js) · [screen](../src/render/effects/screen.js) · [shards](../src/render/effects/shards.js) · [temporary](../src/render/effects/temporary.js) · [wreck](../src/render/effects/wreck.js)|
|encounters|[birds](../src/render/encounters/birds.js) · [craft](../src/render/encounters/craft.js) · [daily](../src/render/encounters/daily.js) · [districts](../src/render/encounters/districts.js) · [fixtures](../src/render/encounters/fixtures.js) · [lettering](../src/render/encounters/lettering.js) · [metro](../src/render/encounters/metro.js) · [satire](../src/render/encounters/satire.js) · [scatter](../src/render/encounters/scatter.js) · [world](../src/render/encounters/world.js)|
|environment|[coast](../src/render/environment/coast.js) · [daylight](../src/render/environment/daylight.js) · [foliage](../src/render/environment/foliage.js) · [island](../src/render/environment/island.js) · [nearby](../src/render/environment/nearby.js) · [quay](../src/render/environment/quay.js) · [sea](../src/render/environment/sea.js) · [seawall](../src/render/environment/seawall.js) · [water-kit](../src/render/environment/water-kit.js) · [water-materials](../src/render/environment/water-materials.js) · [water](../src/render/environment/water.js) · [weather](../src/render/environment/weather.js)|
|environment/weather|[lighting](../src/render/environment/weather/lighting.js) · [lightning](../src/render/environment/weather/lightning.js) · [materials](../src/render/environment/weather/materials.js) · [precipitation](../src/render/environment/weather/precipitation.js) · [wind](../src/render/environment/weather/wind.js)|
|items|[assembly](../src/render/items/assembly.js) · [cash](../src/render/items/cash.js) · [cleaner](../src/render/items/cleaner.js) · [equipment](../src/render/items/equipment.js) · [fixture-effects](../src/render/items/fixture-effects.js) · [fixture-motion](../src/render/items/fixture-motion.js) · [fixtures](../src/render/items/fixtures.js) · [food](../src/render/items/food.js) · [gear-break](../src/render/items/gear-break.js) · [harbour-market](../src/render/items/harbour-market.js) · [hinges](../src/render/items/hinges.js) · [landmarks](../src/render/items/landmarks.js) · [loose-fixtures](../src/render/items/loose-fixtures.js) · [sandwich](../src/render/items/sandwich.js) · [stalls](../src/render/items/stalls.js) · [workshop](../src/render/items/workshop.js)|
|items/furniture|[bath](../src/render/items/furniture/bath.js) · [decor](../src/render/items/furniture/decor.js) · [household](../src/render/items/furniture/household.js) · [kitchen](../src/render/items/furniture/kitchen.js) · [passages](../src/render/items/furniture/passages.js) · [reading](../src/render/items/furniture/reading.js) · [recipes](../src/render/items/furniture/recipes.js) · [rest](../src/render/items/furniture/rest.js) · [seating](../src/render/items/furniture/seating.js) · [shop](../src/render/items/furniture/shop.js) · [storage](../src/render/items/furniture/storage.js)|
|items/street|[lamps](../src/render/items/street/lamps.js) · [recipes](../src/render/items/street/recipes.js) · [signs](../src/render/items/street/signs.js) · [trees](../src/render/items/street/trees.js)|
|items/streetscape|[cargo](../src/render/items/streetscape/cargo.js) · [chunks](../src/render/items/streetscape/chunks.js) · [corners](../src/render/items/streetscape/corners.js) · [kit](../src/render/items/streetscape/kit.js) · [lamps](../src/render/items/streetscape/lamps.js) · [scene](../src/render/items/streetscape/scene.js) · [shops](../src/render/items/streetscape/shops.js) · [signs](../src/render/items/streetscape/signs.js) · [street](../src/render/items/streetscape/street.js)|
|npc|[bridge-cats](../src/render/npc/bridge-cats.js) · [commuters](../src/render/npc/commuters.js) · [patrol](../src/render/npc/patrol.js) · [street](../src/render/npc/street.js) · [visitors](../src/render/npc/visitors.js)|
|parks|[arts](../src/render/parks/arts.js) · [fixtures](../src/render/parks/fixtures.js) · [gardens](../src/render/parks/gardens.js) · [kit](../src/render/parks/kit.js) · [markets](../src/render/parks/markets.js) · [paving](../src/render/parks/paving.js) · [sports](../src/render/parks/sports.js)|
|physics|[fixtures](../src/render/physics/fixtures.js)|
|player|[ground](../src/render/player/ground.js) · [model](../src/render/player/model.js) · [portrait](../src/render/player/portrait.js) · [stains](../src/render/player/stains.js)|
|rigs|[cat](../src/render/rigs/cat.js) · [human](../src/render/rigs/human.js) · [kit](../src/render/rigs/kit.js) · [pets](../src/render/rigs/pets.js) · [rat](../src/render/rigs/rat.js) · [reactions](../src/render/rigs/reactions.js)|
|rigs/cat|[body](../src/render/rigs/cat/body.js) · [motion](../src/render/rigs/cat/motion.js)|
|rigs/human|[body](../src/render/rigs/human/body.js) · [clothing](../src/render/rigs/human/clothing.js) · [motion](../src/render/rigs/human/motion.js) · [tools](../src/render/rigs/human/tools.js)|
|rigs/rat|[body](../src/render/rigs/rat/body.js) · [coat](../src/render/rigs/rat/coat.js) · [motion](../src/render/rigs/rat/motion.js)|
|roads|[batches](../src/render/roads/batches.js) · [chunks](../src/render/roads/chunks.js) · [crossings](../src/render/roads/crossings.js) · [crosswalks](../src/render/roads/crosswalks.js) · [damage](../src/render/roads/damage.js) · [furniture](../src/render/roads/furniture.js) · [gantries](../src/render/roads/gantries.js) · [highways](../src/render/roads/highways.js) · [instances](../src/render/roads/instances.js) · [materials](../src/render/roads/materials.js) · [newbay](../src/render/roads/newbay.js) · [palette](../src/render/roads/palette.js) · [paths](../src/render/roads/paths.js) · [ribbons](../src/render/roads/ribbons.js) · [scene](../src/render/roads/scene.js) · [signs](../src/render/roads/signs.js) · [streets](../src/render/roads/streets.js) · [strips](../src/render/roads/strips.js) · [supports](../src/render/roads/supports.js) · [terrain](../src/render/roads/terrain.js) · [treads](../src/render/roads/treads.js)|
|story|[arcade](../src/render/story/arcade.js) · [campaign-van](../src/render/story/campaign-van.js) · [cinema](../src/render/story/cinema.js) · [coast](../src/render/story/coast.js) · [downtown](../src/render/story/downtown.js) · [exhibits](../src/render/story/exhibits.js) · [mirror](../src/render/story/mirror.js) · [motion](../src/render/story/motion.js) · [movie](../src/render/story/movie.js) · [oldtown](../src/render/story/oldtown.js) · [press](../src/render/story/press.js) · [props](../src/render/story/props.js) · [sail](../src/render/story/sail.js)|
|submit|[buffers](../src/render/submit/buffers.js) · [lighting](../src/render/submit/lighting.js) · [lod](../src/render/submit/lod.js) · [materials](../src/render/submit/materials.js) · [pipelines](../src/render/submit/pipelines.js) · [prewarm](../src/render/submit/prewarm.js) · [profiles](../src/render/submit/profiles.js) · [visibility](../src/render/submit/visibility.js)|
|transit/air|[airfield](../src/render/transit/air/airfield.js) · [operations](../src/render/transit/air/operations.js)|
|transit/rail|[boards](../src/render/transit/rail/boards.js) · [camera](../src/render/transit/rail/camera.js) · [lights](../src/render/transit/rail/lights.js) · [structure](../src/render/transit/rail/structure.js) · [track](../src/render/transit/rail/track.js)|
|vehicles|[aircraft-wreck](../src/render/vehicles/aircraft-wreck.js) · [aircraft](../src/render/vehicles/aircraft.js) · [airframe](../src/render/vehicles/airframe.js) · [broken-airframe](../src/render/vehicles/broken-airframe.js) · [capsize](../src/render/vehicles/capsize.js) · [commute](../src/render/vehicles/commute.js) · [ebike](../src/render/vehicles/ebike.js) · [ferry](../src/render/vehicles/ferry.js) · [flatbed](../src/render/vehicles/flatbed.js) · [footprint](../src/render/vehicles/footprint.js) · [frame](../src/render/vehicles/frame.js) · [impact-site](../src/render/vehicles/impact-site.js) · [impact](../src/render/vehicles/impact.js) · [jet-intake](../src/render/vehicles/jet-intake.js) · [machinery](../src/render/vehicles/machinery.js) · [moored](../src/render/vehicles/moored.js) · [pilot](../src/render/vehicles/pilot.js) · [recovery](../src/render/vehicles/recovery.js) · [road](../src/render/vehicles/road.js) · [tank-parts](../src/render/vehicles/tank-parts.js) · [tank](../src/render/vehicles/tank.js) · [traffic-wheels](../src/render/vehicles/traffic-wheels.js) · [traffic](../src/render/vehicles/traffic.js) · [train](../src/render/vehicles/train.js)|
|works|[bridges](../src/render/works/bridges.js) · [construction](../src/render/works/construction.js) · [fixtures](../src/render/works/fixtures.js) · [loading](../src/render/works/loading.js) · [materials](../src/render/works/materials.js) · [painter](../src/render/works/painter.js) · [parking](../src/render/works/parking.js) · [paving](../src/render/works/paving.js) · [services](../src/render/works/services.js) · [sites](../src/render/works/sites.js) · [storage](../src/render/works/storage.js)|
|world|[bay-parts](../src/render/world/bay-parts.js) · [bay](../src/render/world/bay.js) · [city](../src/render/world/city.js) · [models](../src/render/world/models.js) · [placement](../src/render/world/placement.js) · [wayfinding](../src/render/world/wayfinding.js)|

## 家具、餐食、道具和奇遇逐项复查

下表保留代码名便于定位。奇遇按触发事件及其工厂分别列出，同一个模型可能供多个事件使用。

|脚本|配方与事件|
|---|---|
|[items/furniture/bath.js](../src/render/items/furniture/bath.js) · 5|tub、sink、basin、toilet、washer|
|[items/furniture/decor.js](../src/render/items/furniture/decor.js) · 10|rug、bathmat、books、papers、frame、mirror、lampitem、plantbig、plantlittle、jar|
|[items/furniture/household.js](../src/render/items/furniture/household.js) · 10|toybox、whiteboard、shoerack、coatrack、bike、laundrybasket、cradle、clock、dish、easel|
|[items/furniture/kitchen.js](../src/render/items/furniture/kitchen.js) · 7|counter、cabinet、island、stove、hood、fridge、freezer|
|[items/furniture/passages.js](../src/render/items/furniture/passages.js) · 5|escalator、beam、rail、hole、stairs|
|[items/furniture/rest.js](../src/render/items/furniture/rest.js) · 4|bed、bunk、wardrobe、nightstand|
|[items/furniture/seating.js](../src/render/items/furniture/seating.js) · 10|desk、deskL、chair、casterChair、stool、armchair、sofa、coffee、table、diningtable|
|[items/furniture/shop.js](../src/render/items/furniture/shop.js) · 2|shelf、counter2|
|[items/furniture/storage.js](../src/render/items/furniture/storage.js) · 8|tv、bookshelf、sideboard、boxes、atticShelf、atticChest、trunk、bin|
|[items/street/recipes.js](../src/render/items/street/recipes.js) · 31|tree、hedge、planter、bench、fence、trash、lamp、hydrant、rock、pond、fountain、parkingline、parkedcar、parkedcar2、container、crate、barrel、bricks、sand、junk、pitmark、scaffold、crane、dumpster、building、vending、trafficlight、cart、garden、sign、__fallback|
|[items/streetscape/cargo.js](../src/render/items/streetscape/cargo.js) · 8|constructionScaffold、crane、container、barrel、pallet、railCar、pipeRack、siloPipe|
|[items/streetscape/corners.js](../src/render/items/streetscape/corners.js) · 20|stallTable、stringLight、crate、gardenLamp、drinkingFountain、courtBench、waterBucket、ball、lotLamp、hoarding、warningSign、materialPile、mooringBollard、fishingNet、lifeRing、tireBumper、crashBarrier、graffitiBoard、cornerLamp、dockLight|
|[items/streetscape/lamps.js](../src/render/items/streetscape/lamps.js) · 10|streetlamp、trafficlight、crosswalkSign、busStop、bench、trash、hydrant、tree、planter、bollard|
|[items/streetscape/shops.js](../src/render/items/streetscape/shops.js) · 10|bikeRack、newspaperBox、phoneBooth、vendingMachine、billboard、neonSign、foodStall、cafeTable、parkFence、playground|
|[items/streetscape/street.js](../src/render/items/streetscape/street.js) · 8|parkingMeter、wayfinding、taxiStand、sculpture、trafficCone、parcelLocker、utilityCabinet、drawerUnit|
|[items/food.js](../src/render/items/food.js) · 12|cheese、banana、durian、soda、ice、rainbow、chili、milk、glow、fish、coffee、rice|
|[items/equipment.js](../src/render/items/equipment.js) · 17|fan、fan2、toy、can、can2、box、box2、yarn、slipper、boots、remote、bucket、pot、pfan、lamp2、clock、bell|
|[items/stalls.js](../src/render/items/stalls.js) · 7|night_stall、produce_stall、alley_clutter、cargo_bay、fish_stand、cbd_corner、plaza_node|
|[encounters/birds.js](../src/render/encounters/birds.js) · 1|makeArticulatedBird|
|[encounters/daily.js](../src/render/encounters/daily.js) · 17|MorningTree、NoonLockers、DuskCrayfish、NightDrunk、NightSnackCart、ClawMachine、ArchRoll、DrivingSchool、MagicBox、BronzeStatue、ProposalDrone、BarberStall、CarwashFoam、HotelLuggage、GymProtein、HospitalNeedle、AptCabbage|
|[encounters/districts.js](../src/render/encounters/districts.js) · 43|hygiene_award、steamer_stall、quilt_line、inflatable_cat、nightmarket_tasting、street_busker、square_dance、dog_leash_tangle、matchmaking_corner、ribbon_cut、coffee_relay、soap_bubble、chess_disaster、school_balloons、viaduct_top、taichi_squad、lake_wedding、goose_patrol、forklift_drift、paint_spill、blindbox_qc、fish_escape、crab_auction、seagull_raid、dried_fish、sandcastle_contest、shrimp_paste、birdwatching_masters、wetland_sketch、camping_mattress、cliff_meditation、wig_escape、tidal_selfie、rc_regatta、kindergarten_walk、windchime_alley、symphony_tuba、robot_launch、art_heist_swap、zero_days_sign、geiger_panic、delay_lunchbox、vip_honor_guard|
|[encounters/fixtures.js](../src/render/encounters/fixtures.js) · 47|PigeonFlock、Teapot、PollenPot、Projector、Shutter、DurianRack、Sprinkler、Seesaw、TrashStation、SewerGrate、NewsVan、ArtPedestal、InsSign、Basketball、FlourSack、MazeDecoy、DinoFossil、HospitalBed、FountainValve、QuietBoard、Conveyor、MagnetCrane、CryoValve、WetConcrete、PortaPotty、CraneCtrl、SiteMegaphone、FishTank、ChampagnePier、Foghorn、OperaGong、SaltPile、FishNetTrap、BirdStation、WaveTank、ReedBounce、MorseKey、VinylDeck、SailWindmill、LifeboatSled、WeatherBalloon、AnglerBucket、WindTunnel、Conductor、CuckooClock、HazmatRack、GlowMicrowave|
|[encounters/metro.js](../src/render/encounters/metro.js) · 3|busker、rush、swing|
|[encounters/satire.js](../src/render/encounters/satire.js) · 31|AntiFraudVan、GiantCheckCar、PetTherapist、BorderSweeper、OrganicLabelTruck、OpeningVsRent、CyberFortune、ScreamBooth、RiggedWheel、TrapChair、ScalperPancake、BubbleTeaLine、LowAltDrone、GymContract、AirCotton、AIPhotoBooth、WalkClass、TwoYearFence、TiredClown、FogPhotoCrew、RainCheckin、HeatTeambuild、CashOnlyBreakfast、NoonFoldChair、AdMovie、CafeLatte、OfficeCoffeeLimit、MallGuardMannequin、HotelWaxDessert、GymSlackingCoach、AptMahjong|
|[encounters/world.js](../src/render/encounters/world.js) · 12|WaterTruck、BotsDeadlock、WeddingConvoy、SofaMovers、RainPuddle、StormSelfie、FoodPhoto、BossPPT、EggRush、WindowRig、WantedPoster、ChampionPoodle|

## 本轮取景索引

以下为首批历史取景。每个主题有近、中、远、夜、雨五张基础图。破口、翻倒、姿态、室内、屋面和补拍机位另计。共 58 个主题，verification/atelier 内共 363 张 PNG，含材质对照、历史镜头和更正前样本。状态按[计划中的验收记录](FULL_GAME_ART.md#本轮实景与缺口)判断。

|场景来源|图集与主题|
|---|---|
|街区普通楼|[住宅](art-review/house.jpg) house · [街面](art-review/frontages.jpg) parkade、arcade、works、bureau、stepback、retail · [高位修订](art-review/sky.jpg) upper、sky、terraces 机位，garden 指同一栋住宅|
|街区剧情|[剧情道具](art-review/story.jpg) booth、breakfast、plaza|
|街区设施|[场景](art-review/places.jpg) airport、coast、marina、bay、rail、plant、yard、viaduct|
|街区受控车辆|[追击坦克](art-review/tank.jpg) patrol，含开火|
|隔离角色与物品|[角色和道具](art-review/cast.jpg) outfit、rat、capybara、hamster、pets、dogs、steamer、coffee、chess、countdown、snacks|
|隔离室内与街道|[室内与街道](art-review/props.jpg) bedroom、bath、dining、groceries、store、pavement、fan、sash、rack、locker、gym|
|隔离交通|[载具](art-review/fleet.jpg) auto、truck、tank、wreck、scooter、train、salon、jet、cabin、ship|
|隔离摊点|[商业与后巷](art-review/stalls.jpg) 文件名前缀 vignette 加上 items/stalls.js 的七个配方名|

## 补充取景与资产登记

[现场六图](art-review/field-overview.jpg)依次为自行车与绿篱、沿街花箱、院落外机、第二章宣传车、老宅直接受击和街屋破口。下列为中期图组，保留作对照。本地 verification/atelier-field 中有 166 张补充 PNG，包含早期、遮挡及机位调整前的图，和首批 363 张分开计。任务展品使用游戏原生渲染器隔离取景，其余组取自游戏世界。表中最后一列保留当时待核的条件，本轮处理见[逐项清单](ART_REMAINING.md)。

|资产和生成路径|本轮证据|尚缺|
|---|---|---|
|普通楼 [楼层和开间](../src/render/buildings/standard/frame.js)、[玻璃与室内](../src/render/buildings/shared/views.js)、[隔墙](../src/render/buildings/standard/walls.js)|[街区住宅和老宅裂痕](art-review/field-damage.jpg) 中 house 组含斜视、破口、近中远、雨夜和室内。近窗可见真实房间，中远景只画外立面和灯色，破口使用真实楼层平面，[墙角连锁损毁](art-review/corner-loss.jpg)沿断边装配保留房间。|所有户型和退台的开间独立性，梯井与顶层交界，大空间陈设。|
|沿街及边缘地块 [tenements](../src/render/buildings/standard/tenements.js)、[分块实例](../src/render/world/bay-parts.js)|[街屋和店面](art-review/field-street.jpg) 中 infill-0015 与 arcade-118。实体墙板、前后侧窗、过梁和窗台，市场专属棚架和门牌。|转角连排、多层变形、屋面落差及不同朝向灯光。|
|老宅受击 [scene](../src/render/buildings/special/oldtown/scene.js)、[裂痕与断面](../src/render/buildings/shared/fracture.js)、[原生特效](../runtime/effects.gd)|[受击与破坏](art-review/field-repairs.jpg) 中 impact 组为直接撞墙，wall 组为爆炸，street 组为住宅开孔。|非墙体小道具的投影、阁楼、弧形幕墙及修复后复位。|
|[公园设施](../src/render/parks/fixtures.js)、[后院](../src/render/parks/gardens.js)、[分档](../src/render/green.js)|[绿篱、自行车与花箱](art-review/field-park.jpg) · [衣物和新湾城](art-review/field-linen.jpg) · [院落设备](art-review/field-yard.jpg)。花箱沿土面生长，近处增加叶簇、轮辐和车篮，晾衣按绳线垂度分衣片。|连续修剪、转角、密集自行车架与整排设施同步损坏。|
|[保洁机](../src/render/items/cleaner.js)、[布置与路线](../src/app/encounters/pranks.js)|[四处实景](art-review/field-cleaners.jpg)。home 为老宅，flat 为公寓，shop 为办公楼，office 为商业综合体。后两处以实际楼层用途为准。|所有户型长距离巡航、多人拥堵及污渍交互。|
|[第二章宣传车](../src/render/story/campaign-van.js)、[车辆姿态](../src/sim/vehicles/support.js)、[坦克](../src/render/vehicles/tank.js)、[残骸](../src/render/effects/wreck.js)|[巡街、翻车、追击、炮击和残骸](art-review/field-vehicles.jpg)。宣传车取景早于沿街小楼改造，背景以街屋组为准。|[炮管复位](art-review/recoil.jpg)、[爆炸残骸](art-review/tank-blast.jpg)已取景，坡地履带与多车遮挡仍需复查。|
|剧情 [展品配方](../src/render/story/exhibits.js)|[十件物品五组镜头](art-review/field-exhibits.jpg) · [中远档放大](art-review/field-lod.jpg)。museum 骨架、archive 档案柜、concert 铜管乐器、wetland 观测镜、projector 放映机、crab 水族箱、cryo 冷藏机、hotel 登记台、theatre 展台、hotpot 火锅桌。|十件物品各自的剧情摆放、遮挡、受击与恢复。|
|[家具断件](../runtime/physical_models.gd)、[碎片分类](../src/render/effects/shards.js)|[橱柜、衣柜、寄存柜、档案柜](art-review/field-storage.jpg)。[三组寄存柜和混排四柜](art-review/fixture-rows.jpg)。|狭小空间推挤和离场重进。|
|枢纽、地下卖场|[白帆机场和帆影汇](art-review/field-transit.jpg) · [新湾城](art-review/field-islands.jpg)。安检机、候船椅和货架陈列。|大范围拆除及跨层遮挡。|
|[楼群实例](../src/render/buildings/standard/skyline.js)|[办公区](art-review/field-skyline.jpg)。远近开间和五楼联动受击。|极端倒塌负载、相邻冠顶雷同。|
|[入口规格](../src/worldgen/buildings/shared/doors.js)、[共用门扇](../src/render/buildings/shared/entry-door.js)、[中远景实例](../src/render/buildings/standard/skyline.js)|[八种门开关](art-review/door-families.jpg) · [门前后与破墙](art-review/door-continuity.jpg) · [建筑三档与碎门](art-review/field-entries.jpg)。门扇、横梁、分格按闭合姿态复用，开启时保留原交互与接触。|[八种复位](art-review/entry-reset.jpg)和[四种撞痕](art-review/leaf-marks.jpg)已取景。极低屏占比和连续坍塌仍需观察。|
|[室内设备](../src/render/buildings/shared/room-props.js)|[会议桌、行李箱、阀门](art-review/room-hardware.jpg) 实际楼层近摄、细节和夜间。|翻倒、断件归属及交互姿态。|
|[老宅门洞](../src/worldgen/buildings/special/oldtown/rooms.js)、[出生点装配](../src/render/buildings/special/oldtown/scene.js)|[两层手动木格移门](art-review/manual-home.jpg)。12 处开口，E 键开关、近身、门槛、横向门、阁楼和门侧墙破损。[全开后右门框连续近摄](art-review/home-edge.mp4)。|追逐、快速跨层和门边多人交错。|
|普通建筑 [窗景](../src/render/buildings/standard/window-atlas.js)、[受损房间](../src/render/buildings/shared/fracture.js)|[西岸住宅和办公楼](art-review/field-occupied.jpg)。多开口复用楼层，窗内家具按用途变化。|真实房型与窗景逐间对应、跨层连续坍塌。|
|[冠顶](../src/render/buildings/standard/roof/crowns.js)、[远景实例](../src/render/buildings/standard/skyline.js)|[办公楼、地标、停机坪](art-review/field-caps.jpg)。三类均记录到 LOD0、1、2。|[四种办公楼轮廓、酒店和尖顶](art-review/roof-switch.jpg)已有近中远图，连续变焦和夜间灯带待验。|
|[专用家具](../src/render/buildings/shared/room-props.js)、[梯段](../src/render/buildings/shared/stairs.js)、[电梯](../src/render/buildings/shared/elevator.js)|[商场、办公室、大堂、医疗楼、影城](art-review/field-rooms.jpg)。|运动中的轿厢，桌面散件、管道、行李与座椅破损。|
|[新湾城幕墙](../src/render/buildings/special/newbay/model.js)、[停车车辆](../src/render/vehicles/road.js)|[窗格和车位](art-review/field-parking.jpg)。窗框分格，商铺按距离简化，停车场三档投影。|地下车道全程、透窗遮挡、车辆掀翻衔接。|
|[报刊亭](../src/render/parks/fixtures.js)、[断板](../runtime/physical_models.gd)|[销售窗、背门、货架、破坏](art-review/field-news.jpg)。[按亭身取色](art-review/kiosk-finish.jpg)，五块碎片命中三套共享网格。|多色变体和多亭同时损坏。|
|[轮渡](../src/render/vehicles/ferry.js)、[沉没](../src/render/vehicles/capsize.js)、[海浪](../src/render/environment/sea.js)|[驾驶台与沉没](art-review/ferry-loss.jpg) · [漂浮物](art-review/flotation.jpg)|贴岸、极远距离及满员。|
|[飞机](../src/render/vehicles/airframe.js)、[残骸](../src/render/vehicles/aircraft-wreck.js)|[停机位与内舱](art-review/flight-deck.jpg) · [滑行起飞到撞击](art-review/flight-sequence.jpg)|正常降落、满员和遮挡。|

## 共享库引用与增量实拍

[烘焙清单](ART_INVENTORY.md)列出八个模型库的精度档、材质槽、图集尺寸、逐档三角面及脚本引用位置。通过[盘点脚本](../tools/assets/inventory.py)从当前烘焙数据重新生成。程序生成资产、交互和物理状态的取景记录见[原 80 项逐项对照](ART_PROGRESS.md)。

### 跨街区实机巡查

[取景脚本](../tools/assets/field/tour.js)从当次城市生成结果里选摊位、亭子、长椅和松树。观测点只在临时工程注入。调整物件生成次序后先核对日志里的相机坐标。下一轮巡查可修改取样分位和局部相机偏移，在改画面之前保存一组新基线。

```sh
python3 tools/checks/check_art_field.py --gpu-samples 100 \
  tour-stalls tour-bazaar-night tour-papers tour-arcade-rain \
  tour-grove tour-pines tour-paws tour-den tour-dusk \
  tour-offices-night tour-bay tour-corner-night
```

近看检查物体接地、轮廓和材质区分，远看检查窗光重复、屋顶密度和雾层。夜窗须同时看透明近窗、整栋不透明窗和远景代理。固定视角 GPU 计时不覆盖转场尖峰。

窗户沿用 Git 提交 `b42e615` 移除模拟室内的决定。精修前检查目标文件的历史和当前未提交差异。玻璃不叠加虚构的桌椅、人物、窗帘剪影或假投影。用近窗、夜景和远景核对室内、窗框、反射与灯光。重点检查同一楼层连续亮窗的下沿。
