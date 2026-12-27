# 全游戏美术修复逐项对照

[原 PDF](ART_GAPS.pdf) 的 80 项按原编号排列，第三列保留当时的反馈，最后一列记录修复、取景方式和证据范围。第 26、29、56 项沿用已确认的实拍。新增反馈单列。第 38 项按名称另列 [152 个事件与机关](ART_EVENTS.md)。

[打开对照图册](ART_REVIEW.html#1)可按编号、资产或活动名称查找，左右方向键翻页，点击图片放大。原图来自[原始图册](ART_GAPS.html)，按原来的双项页定位。运行 `python3 tools/assets/review.py` 可同时导出独立携图文件到 `verification/ART_REVIEW.html`。

[交付与取景限制](ART_REMAINING.md) · [原生渲染开销](ART_PERFORMANCE.md) · [材质通道](ART_MATERIALS.md) · [模型引用](ART_INVENTORY.md)

## 新增反馈

- 广告看[三处排版前后](art-review/print-size.jpg)、[穿插和背面](art-review/ad-fittings.jpg)、[店名截断前后](art-review/blade-letters.jpg)、[横竖灯箱](art-review/ad-fronts.jpg)、[回廊店招和铺装](art-review/gallery-type.jpg)、[影院银幕与光束](art-review/cinema-film.jpg)及[二十处任务实景](art-review/story-signs.jpg)。对照图均为左旧右新。横竖灯箱中首行中图为临时场景挂载工业版。
- 出生点看[玩家手动门](art-review/manual-home.jpg)和[主人开门](art-review/landlord.jpg)。地铁看[站口高度与损毁](art-review/station-apron.jpg)。
- 任务看[场地调整和放映机](art-review/story-rooms.jpg)、[互动后](art-review/after-interactions.jpg)。场地旧图和互动后取自不同阶段，最新牌面以二十处实景为准。
- 爆炸看[追击坦克和剧情坦克](art-review/tank-blast.jpg)、[玩家误伤结算](art-review/self-blast.jpg)。破坏看[三栋高机位与手动复位](art-review/loss-chain.jpg)、[五栋低机位连锁](art-review/collapse-street.jpg)。
- 书柜、唱片箱和电唱机看[整柜、书脊和抽碟](art-review/people-books.jpg)、[散架与落书](art-review/people-break.jpg)、[唱片箱破损](art-review/close-vinyl.jpg)和[目录柜破损](art-review/close-catalog.jpg)。书架保留原刚体。直接击毁唱片箱会散落带中心标的唱片与木片，目录柜会散落书本与索引卡。
- 主人抓取看[同一角色的抓取动作](art-review/people-eyes.jpg)。移除脸外的独立发光球，目光跟随双手，眨眼遮住虹膜。最后收薄眼白沿用本组图。
- 厨卫看[原有厨具与龙头](art-review/world-kitchenbefore.jpg)、[调整后的设备与五金](art-review/close-finishes.jpg)。保留原铰链和支撑，补齐炉架、烤箱观察窗、门封、滚筒、釉面和排水。
- 扫地机器人看[机型与投放地点](art-review/close-fleet.jpg)、[会车](art-review/close-turnbots.jpg)、[避让与间隙](art-review/people-gap.jpg)。在 212 帧的静止玩家取景中，修正前重叠 48 帧，修改后未发生重叠，最小间隙约 4.7 厘米。保留主动骑乘、冲刺及推翻。

- 老城区沙堆看[铁锹、坡脚、登顶和下坡](art-review/close-yard-sand.jpg)。装卸区和工地的沙堆共用起伏网格，角色脚底和刚体按同一坡面取高，铁锹单独登记碰撞。实拍位于老城区装卸场（68，52），沿取景路线脚下地面从 0 升至 0.439 米，离开后回到 0。工地沿用同一配方。

- 全线车站闸机看[原图与望潮街站实拍](art-review/close-fare-signs.jpg)。侧式和岛式站厅都取消了闸机上方的“进站”“出站”小牌、横梁和吊杆。保留站名、到发屏、地面箭头、闸机灯带和街面出口导向。全线共用生成逻辑，取景为一站。
- 小巷通行看[原图与巷内通行](art-review/close-alley.jpg)、[巷口与广场](art-review/close-lane-exit.jpg)。原来两栋楼之间的余地会分配到公共艺术、咖啡座等用途，消防栓还会独立补放。现在按相对墙线识别最宽 5 米的窄巷，普通狭长地块和街具让出通道，临时摊位也避开门口和巷道。取景地块 fl-1771 原为 2 米宽、8 米长的公共艺术用地，老鼠沿巷实际前进约 7 米。
- 广场雕塑看[尖锥与风帆](art-review/close-sails.jpg)、[双螺旋与天球仪](art-review/close-orbit.jpg)。共用石座、金属镶边和近景细节批次。短边不足 4 米或绕行空间受阻的地块只铺地。此次实机按地块和碰撞归属找到 14 处风帆、14 处双螺旋、10 处天球仪。
- 工地钢管看[重叠管壁与分列后的管捆](art-review/close-pipebundle.jpg)、[同一次侧移中的管口和侧面](art-review/close-pipe-motion.jpg)。将管中心沿横截面排开，增加管腔、切口、箍带和支承，独立街边建材堆也使用同一管件。实拍工地钢管与最近砖垛相隔约 12 厘米。三帧未见原图的大块重叠。
- 老城导向牌和藤架看[原图与牌面](art-review/close-waymarker.jpg)、[背面和墙上植物](art-review/close-trellis.jpg)。图标、地名和方位箭头随双面牌摆动，藤架加上种植槽、支架、攀援枝条和叶片。

上述五组左侧原图来自反馈，右侧为同类场景实拍，点位和机位可能不同。实拍用隔离副本，未包含当时仍在写入的新湾城前场模块。该模块补齐后已同步主项目构建清单。

技术说明见[升级计划](FULL_GAME_ART.md#本轮交付)。

## 普通建筑与门窗

|编号和原图|检查项|原报告记录|处理结果与取景范围|
|---|---|---|---|
|[01](ART_GAPS.html#n1)|住宅窗景与真实户型|窗外已能看到桌椅和书架，但内容来自双层图集。没有按窗后实际房间匹配家具，也没逐窗核对进屋前后的视线。|[同层内外、夜景和雨景](art-review/close-residence.jpg) [查看实拍](art-review/high-rooms.jpg) 近处从窗洞看见的是本层户型、家具和窗帘，物件沿用屋内的拿取、损毁和遮挡状态。屏幕上较小的窗格仍使用共享图集，避免装配整条街的家具。|
|[02](ART_GAPS.html#n1)|相邻开间的重复感|相邻窗格避开了相同的图集编号，仍能辨认出重复的书架、桌椅和花箱。整层亮灯节奏和住户差异还要调整。|[连续开间与转角](art-review/close-row.jpg) [查看实拍](art-review/high-rooms.jpg) 同一户的主灯随房间保持，按窗所在房间装配书桌、窗帘、百叶和搁架。连续开间的正视与斜视能区分户型。|
|[03](ART_GAPS.html#n3)|中远景楼群辨识度|同一街区多栋楼仍使用规整的窗墙网格。需要把不同用途的开间宽度、转角、退台和亮灯分布保留到远景。|[街区与远景对照](art-review/close-town.jpg) [查看实拍](art-review/skyline-pitch.jpg) 远景分成八种立面节奏，开间和灯带按楼型取样。办公楼、塔楼、河岸及夜雨镜头保留形体差异。|
|[04](ART_GAPS.html#n3)|普通楼 LOD0 主体和多层破坏|近景已按楼层和开间装配，能看到墙体厚度和办公层。强制验收仍缺转角连续受损、相邻柱梁保留、楼板断开、整楼倒塌及复位。|[三种楼型和断面](art-review/close-structure.jpg) [退远、雨天与夜间](art-review/close-structure-light.jpg) [整栋倒塌和复位](art-review/close-wreckage.jpg) [查看实拍](art-review/corner-loss.jpg) [退台井口](art-review/setback-core.jpg) 强制项 2A。普通楼近景的墙板、柱梁、厚楼板、层缝和洞口按楼层与开间组装。对照住宅、公寓、仓库连续损毁与邻跨，另记录整栋失稳、落定和重建。|
|[05](ART_GAPS.html#n5)|街屋转角与连排破坏|街屋使用独立装配路径。同层破口已有图，尚缺两面墙交界、多层破坏、相邻房屋和高低屋面衔接。|[连排街屋及破坏](art-review/close-arcade.jpg) [查看实拍](art-review/corner-loss.jpg) 街屋两面以同一地块中心计算可见范围，避免高低屋面和墙板分开消失。核对沿街、转角、破口、雨天及修复。|
|[06](ART_GAPS.html#n5)|停车楼与综合体楼板|停车楼层板偏亮，百货顶面仍有大块平面。还需核对敞开柱网、中庭洞口和跨层破坏时的板边与梁底。|[中庭向另一侧破坏](art-review/close-mall-floors.jpg) [车库上下层、柱与梁](art-review/close-carpark.jpg) [停车楼拆除](art-review/close-parking-cost.jpg) [查看实拍](art-review/parking-doors.jpg) [中庭板边](art-review/gallery-loss.jpg) [回廊铺装](art-review/gallery-type.jpg) [楼角坍塌](art-review/gallery-corner.jpg) 中庭和停车楼分别检查了失去楼板的相邻跨、保留的梁底柱网与反向视线。停车层的拆除图另列在第 78 项。|
|[07](ART_GAPS.html#n7)|办公楼冠顶与地标|两座样楼都以水平层叠为主。办公楼四种上部造型只拍到一种，其余三种以及酒店、尖顶建筑没有完整的三档对照。|[冠顶推拉](art-review/close-step.jpg) [办公楼、桅杆和酒店](art-review/close-crowns.jpg) [查看实拍](art-review/roof-switch.jpg) 退台、杆件、灯带和酒店冠顶共用同一套位置与配色。中远景复用实例，倒塌时跟随所属建筑。|
|[08](ART_GAPS.html#n7)|停机坪切档|H 保留了，外圈、边灯和底板轮廓却明显变化。需要在较低精度下保留同一圆形识别特征。|[切换前后与光照](art-review/close-pad.jpg) [查看实拍](art-review/roof-switch.jpg) 停机坪底板、圆环、H 标和边灯以相同基准定位，细杆和亮点随投影缩小。|
|[09](ART_GAPS.html#n9)|屋面瓦、检修区与花园|花园已有坐凳和花境，大片草地及直线路径仍很整齐。瓦片只用于部分檐边，检修构件、屋顶出口和梯井交界缺细节核对。|[檐角与天窗](art-review/close-tiles.jpg) [设备与检修区](art-review/close-service.jpg) [园路与种植](art-review/close-terrace.jpg) [屋面三档](art-review/terrace-scale.jpg) [出口与机组](art-review/roof-desk.jpg) 按坡屋、设备区和花园分别核对檐瓦、天窗、检修梯、水箱、花境铺路及排水细节。|
|[10](ART_GAPS.html#n9)|八类入口的近远一致性|公寓和商场做过三档放大检查。其余六类主要看过靠近、退开和开启，尚缺不同朝向、极小投影和门厅灯光切换。|[八类门在街面与夜间](art-review/close-thresholds.jpg) [八类入口](art-review/entries-eight.jpg) [遮挡修复前后](art-review/door-fins.jpg) [开合](art-review/door-families.jpg) 入口由建筑级门型决定，近远景与开启过程沿用同一套门框和五金。补拍八类街面的小投影以及门厅灯光切换。|
|[11](ART_GAPS.html#n11)|破门后退远与复位|公寓和街铺已有局部破门记录。仍需覆盖其他门型、摧毁相邻墙板、倒塌与修复后的门扇、门槛及门禁。|[八类门旁的缺口](art-review/close-neighbor.jpg) [复位和重新进入](art-review/close-return.jpg) [邻墙与开关门](art-review/door-continuity.jpg) [八种门破坏及复位](art-review/entry-reset.jpg) [六种门断件](art-review/door-panels.jpg) 破门、邻墙破坏、退远与修复分开核对。破门记录不改变两侧墙面，建筑复位后恢复相同门型和门槛。|
|[12](ART_GAPS.html#n11)|出生点木格门|已安装两层共十二处。门槛定位截图没有覆盖高速跑过、尾巴跟随、追逐、跨层和多个角色同时出入。|[两层门口通行](art-review/close-landlord.jpg) [查看实拍](art-review/landlord.jpg) 两层十二处均使用手动门。检查追逐、跨门、主人主动推门、猫与尾巴通过和多人聚集。|

## 室内空间与家具

|编号和原图|检查项|原报告记录|处理结果与取景范围|
|---|---|---|---|
|[13](ART_GAPS.html#n13)|大户型与室内空白|走廊和工位旁仍有连续空墙、大片空地。要按房间用途补齐陈设，同时保留门、家具和寻路所需的净空。|[六种室内空间](art-review/close-suites.jpg) [办公室](art-review/desk-life.jpg) 按房间用途补充工位、过道、墙饰与地毯，门和家具前保留活动空间。对照六种住宅和公共空间。|
|[14](ART_GAPS.html#n13)|破口可见的室内深度|预览只显示最近三个楼层，家具取各破口周围 10.5 格的并集。远端房间、跨层及沿街移动时的陈设连续性未解决。|[沿街、多层、昼夜及雨天](art-review/close-opening.jpg) [查看实拍](art-review/corner-loss.jpg) [中庭重进](art-review/gallery-reentry.jpg) 取消只显示三层的限制。共享实际户型和家具状态，大房间保留到下一道实墙的可见物，失去楼板支撑的陈设也从街面消失。|
|[15](ART_GAPS.html#n15)|楼梯与电梯运动|已有斜底板、护栏和轿厢内饰。开门图是固定开度，仍需检查乘梯升降、换层、转角、顶层梯井和破坏后的接地。|[顶层和受损梯井](art-review/close-stairs.jpg) [轿厢升降](art-review/close-lift.jpg) [步行转角](art-review/stairs-turn.jpg) [升降](art-review/lift-motion.jpg) 从斜梯转角抵达顶层，再看破损层的落脚位置。电梯补拍从呼梯到抵达和楼板破损。|
|[16](ART_GAPS.html#n15)|会议桌、行李箱和管道阀门|三类已改装配，仍缺新版近摄。左图可定位会议桌，右图只显示行李任务环境。会议桌面、箱轮和管道阀门的细节都还不能确认。|[会议桌和桌面](art-review/close-banquet.jpg) [行李箱及断件](art-review/close-travel.jpg) [阀门与相邻破坏](art-review/close-plumbing.jpg) [查看实拍](art-review/room-hardware.jpg) 会议桌、旅行箱保留各自断件和配色，管线在相邻楼板损毁后核查。固定管线没有独立的可击毁判定。|
|[17](ART_GAPS.html#n17)|影院座椅与医疗设备|仍需检查不同身材坐姿、扶手穿插、椅排受损，以及支架倾倒后吊袋和管线的连接。|[影院座位与受损](art-review/close-seated.jpg) [医疗支架](art-review/close-hospital.jpg) [座椅、输液架](art-review/film-care.jpg) 影院坐姿跟随实际排位和层高，座椅丢失后退出坐姿。补拍吊袋支架及管线随支架倾倒、落定和重进。|
|[18](ART_GAPS.html#n17)|柜子受损后的堆叠|白块问题已有替换证据。狭窄位置的木板仍可能堆得过于整齐，连续推倒、遮挡及断件落地还要复查。两图不是同一次破坏。|[唱片箱散架](art-review/close-vinyl.jpg) [目录柜散架](art-review/close-catalog.jpg) [连倒、堆叠和回访](art-review/close-stacked.jpg) [单件](art-review/field-storage.jpg) [成排损毁](art-review/fixture-rows.jpg) 柜体连倒和回访时保留原木色、门片与板材断面。唱片箱直接受击时散出三张带中心标的唱片和木片。目录柜散出四本书、两张卡片和断木。两组均按完好、受击、下落和落地排列。|
|[19](ART_GAPS.html#n19)|金属柜与文件架断件|已看到薄板与档案夹。反向摆放、连续破坏、多个柜体交叠及重新进屋后的碎片状态没有完整对照。|[文件架和多柜破坏](art-review/close-filing.jpg) [零件](art-review/field-storage.jpg) [同时受击](art-review/fixture-rows.jpg) 记录四种方向的相邻柜架，金属框、隔板和文件夹沿各自朝向脱落，复核反面和稳定后的轮廓。|
|[20](ART_GAPS.html#n19)|其他家居、厨卫和商用设备|家电、厨具、阁楼储物、挂件和设备没有逐件对应的现场记录。仍要核对摆放、开合、拿取、材质与断件归属。|[冰箱与衣柜](art-review/close-apartment.jpg) [软包和屏幕](art-review/close-lounge.jpg) [卫浴、洗衣机和炉灶](art-review/close-bath.jpg) [电器断面](art-review/close-appliances.jpg) [商柜和冷藏柜](art-review/close-purchases.jpg) [厨卫五金和面板](art-review/close-finishes.jpg) [厨房、浴室、阁楼](art-review/home-kitchen.jpg) 门扇和抽屉各有开合轴，拾取后的货品同步消失，受损时跳过已经清空的实例。按材质区分软包、屏幕、金属与陶瓷。炉架、烤箱门、冰箱门封、洗衣机滚筒和水龙头按原件补齐。|

## 特殊建筑与枢纽

|编号和原图|检查项|原报告记录|处理结果与取景范围|
|---|---|---|---|
|[21](ART_GAPS.html#n21)|新湾城幕墙和屋面|外墙已压低亮度并补分格。日照下屋面仍偏亮，窗面主要靠反射和色调，尚缺逐扇室内进深与转角斜视对照。|[转角、近景与夜景](art-review/close-windows.jpg) [屋顶日照、雨天与夜景](art-review/close-wing.jpg) [幕墙](art-review/gap-buildings.jpg) [取景变化](art-review/zoom-mall.jpg) 陶板曲面按窗台和过梁分段，斜窗后设置约六十厘米深的橱窗、百叶和商品。屋面加入种植分区、光伏板、检修走道及排水。所见为橱窗展示层，商场内衬仍沿用原通行边界。|
|[22](ART_GAPS.html#n21)|新湾城远景与连续变焦|远景整栋缺失已补查，首末帧有外壳。快速拉远、回近、长焦、受损后切档和遮挡变化还没连续核对。|[内外破口及返回](art-review/close-inout.jpg) [斜距切档连续取样](art-review/close-slant.jpg) [邻楼遮挡和恢复](art-review/close-streets.jpg) [变焦序列](art-review/zoom-mall.jpg) 受损幕墙和远景沿用同一处裁切，破口贯穿内衬。先沿邻楼遮挡区往返，再在通畅视线上升降。后一路径的远景在第 29 帧接替，第 50 帧回近，破口数保持为一。|
|[23](ART_GAPS.html#n23)|新湾城地下商场与车道|地上、地下已分开提交。缺最新版本沿四个入口连续进出、急转弯、穿过坡顶及破坏后从地面俯视的证据。|[三处街层坍塌和反向视线](art-review/close-passage.jpg) [四向下穿道](art-review/tunnel-legs.jpg) 地面结构、广场铺装、地下吊顶和车道顶板共用洞口记录。移除地下空间内的海面遮挡，站在地面可看见货架、停车位和车道，地下可反向看到上层。|
|[24](ART_GAPS.html#n23)|地下陈列与商品变化|果蔬和包装仍成组重复，陈列疏密与摆放变化不足。需要检查分档后轮廓和货架受损时残留的商品，沿用现有交互规则。|[称重、取货与打包](art-review/close-handoff.jpg) [六件任务物品](art-review/close-manual.jpg) [货架破坏与邻架](art-review/close-lower.jpg) [清空货架与重进](art-review/close-seaweed.jpg) [楼板断面及下层保留](art-review/close-ceiling.jpg) [货架](art-review/stores.jpg) [包装切档](art-review/labels-lod.jpg) 商品跟随所属货架和层板，拾取、交付和损毁后按货位清空。B1 破口能看到下层货架，B2 底板沿用原有基础保护。|
|[25](ART_GAPS.html#n25)|白帆机场航站楼与登机路径|近景设备挡住部分立面。欠缺乘客高度下从航站楼到廊桥、舱门的连续检查，以及通道与幕墙受损后的构造。|[从值机厅到客舱](art-review/close-airpath.jpg) [廊桥断座及相邻机位](art-review/close-jet.jpg) [玻璃与门边](art-review/close-breakage.jpg) [沿幕墙对照](art-review/close-stableglass.jpg) [安检](art-review/check-in.jpg) [机坪到客舱](art-review/flight-deck.jpg) 同一班次从出发厅、安检后候机区经 01 廊桥转入客舱。廊桥和机舱分别触发，登机计数为一。三块幕墙与 01 廊桥受损后固定座、机体和 02 机位分别保留。|
|[26](ART_GAPS.html#n25)|机场安检机与输送带|输送带已有专用断件。尚缺多机连续损坏、近距离穿行、相邻隔断保留和不同照明下的软帘辨识度。|[两台连续破坏](art-review/check-in.jpg) 帘口白天、夜景和雨天，触发扫描，先后打坏中间两台，保留隔断及两端机器。|
|[27](ART_GAPS.html#n27)|帆影汇与候船区|已见局部座椅断件。帆顶、候船厅、栈桥和船舱之间缺连续取景，大面积拆除与跨层遮挡仍待查。|[从候船区上船](art-review/close-sail.jpg) [两层连毁和仰视](art-review/close-cutdeck.jpg) [沿幕墙对照](art-review/close-stableglass.jpg) [候船厅](art-review/terminal-rest.jpg) [上船](art-review/traveler.jpg) [夜雨](art-review/port-weather.jpg) 从帆顶、客运大堂、候船区经栈桥至船舱，记录南门由关闭到开启和进入客船的状态。二层和三层各失去 54 格，跨层简模和本层同步扣除楼板，能看到首层地砖和上方顶棚。|
|[28](ART_GAPS.html#n27)|车站、站台与换乘|缺车站入口、闸机、楼梯、站台到车门的一段完整通行记录。还要检查列车进站、旅客遮挡和受损后的开口。|[从街口换乘上车](art-review/close-change.jpg) [电梯间与闸机缺口](art-review/close-reader.jpg) [高架站失稳前后](art-review/close-lostrail.jpg) [站口与大厅](art-review/station-apron.jpg) [高架站](art-review/bay-platform.jpg) [列车](art-review/train-ride.jpg) 望潮街经电梯、换乘厅、楼梯至站台，实车开门后登车随行。补齐地下电梯间挡墙与导向，闸机读卡器按台拆除，邻机保留。高架站三根支撑受损后候车乘客不再留在空中，桥下按站台宽度铺设混凝土断板和钢梁，四根独立入口支撑保持原判定。|

## 用户反馈与街区细节

|编号和原图|检查项|原报告记录|处理结果与取景范围|
|---|---|---|---|
|[29](ART_GAPS.html#n29)|零鼠患地摊与背板|桌布、蛋盒、桌牌和立牌已有细节，仍缺背面、拥挤遮挡、剧情前后阶段及触发恢复。相机位置与原图不同。|[现场和背面](art-review/booth-story.jpg) 近看桌牌与海报，扑翻后检查支架和飞页，调用章节重置后恢复。背面紧贴外墙，第三格用独立机位展示。|
|[30](ART_GAPS.html#n29)|剧情宣传车与广播员|车体和广播员已有同场记录，巡街和翻车也已取景。原图人物悬空的那个瞬间，仍缺同剧情时刻、同方向的逐帧核对。|[第二章巡街连续镜头](art-review/close-broadcast.jpg) [离车与跑离](art-review/close-dismount.jpg) [路沿高度变化](art-review/close-gutter.jpg) [随车实拍](art-review/van-anchor.jpg) [原巡街记录](art-review/field-vehicles.jpg) 第二章用茶铺事件生成宣传车。雨天第一站有两辆邻车，抽查 205 帧车体、人物模型和踏垫同步，偏移小于 1 毫米。隔离副本中触发恐慌离车，155 帧人物不再占用车辆支撑，另按实测 10.65 厘米路沿逐步摆位校验接地。没有原截图的逐帧存档，车流种子与机位为同场景复现。|
|[31](ART_GAPS.html#n31)|绿篱、自行车和花槽|叶面和辐条已细化。仍缺密集车架、连续修剪、转角接缝，以及花槽和多辆单车一起被破坏的效果。|[转角与夜间端面](art-review/close-joints.jpg) [受击到相邻段拆除](art-review/close-pruned.jpg) [双花槽双车连毁](art-review/close-planter.jpg) [车架与连倒](art-review/cycle-stand.jpg) [绿篱与花槽](art-review/field-park.jpg) 实景绿篱迷宫的两个垂直段先受击，随后按段拆除。保留原接触范围，端面随本段收口，叶片、主枝和断茬随本段回收。另在同一街角一次拆掉两辆车及两条花槽，散落的木片、泥土和车件有各自材质。|
|[32](ART_GAPS.html#n31)|自行车散件的落地|已在物理记录里找到带辐条的轮子，轮子滚出原画面。缺车轮、车把、车架全部落稳且同时可见的镜头。|[2720 × 1700 同帧落点](art-review/close-cycleall.jpg) [原位逐件特写](art-review/close-cycleparts.jpg) [七种断件](art-review/cycle-damage.jpg) 同一辆车的七个断件全部落稳，逐个刚体读到线速度为零。原帧上方是脚踏与青色车架，右侧是车座，左下轮子和前叉，下方链盘与黄线上的车把。按世界坐标取景，没有移动散件。另五块静态网格残片改用同色车篮、挡泥板和后架轮廓。|
|[33](ART_GAPS.html#n33)|裂痕贴面与消失|老宅已改成墙面分岔纹。曲面幕墙、小道具、阁楼、浅角观察与修复复位尚未逐类排除悬浮、穿透和残影。|[门叶受击和移动](art-review/close-surface.jpg) [卷帘](art-review/close-roll.jpg) [阁楼复位](art-review/close-loftmark.jpg) [日用物贴面](art-review/close-scuff.jpg) [曲面掠角](art-review/close-pane.jpg) [斜向玻璃](art-review/close-slanted.jpg) [同机位完好至击穿](art-review/close-stableglass.jpg) [门扇撞痕](art-review/leaf-marks.jpg) [废墟坡板](art-review/rubble-groove.jpg) 门扇按碰撞坐标投到当前门叶，卷帘收起遮掉对应伤痕。帆影汇和机场的裂隙随单片玻璃的真实切向、生长阶段与朝向绘制，掠角无双影，击穿后撤去裂纹。走近完好的玻璃已能看到同一大厅。另看阁楼复位、小物件各表面与破口的连续实拍。|
|[34](ART_GAPS.html#n33)|扫地机器人数量与活动|已有多处部署，记录为老宅、公寓各一台，办公、零售层各两台，按空间加载。还缺全户型巡航、拥堵、污渍互动和长距离接地验证。|[十类楼层](art-review/close-fleet.jpg) [双机折返](art-review/close-turnbots.jpg) [顾客与货架避让](art-review/close-foottraffic.jpg) [污迹传播](art-review/close-smudge.jpg) [多处部署](art-review/field-cleaners.jpg) [老宅一圈](art-review/cleaner-loop.jpg) 抽查公寓、办公、零售、酒店、餐馆、活动室、医疗、健身、教学和大堂，另到超市与老宅。六台机器分别逐步推进 28 米。受控会车最近 0.777 米，超市两侧来人、转向后最近中心距 0.621 米。轮底按实际地面放置，刷头同步。瓷砖上的原始污渍由 4 减到 3，留下五道派生污迹，保留原游戏传播机制。|
|[35](ART_GAPS.html#n35)|报刊亭外观与断件配色|白色方块已换成带窗框和报刊的断件，但各亭共用涂装，尚未逐亭还原原色。多亭连毁和校色后的背面、夜雨缺图。|[正背面、夜雨和撤场](art-review/close-press.jpg) [三座连毁与保色](art-review/close-presspaint.jpg) [查看实拍](art-review/kiosk-finish.jpg) 外侧杂志、托架和地面报堆并入本亭的绘制和接触记录。验证三批顶点区间同时清空。另三座相邻亭子依次破坏，原生面板保留 #458380、#884949、#436c52 三种亭身漆色。|
|[36](ART_GAPS.html#n35)|七类街边摊点|远处白色细件和背景接近。夜宵、果蔬、后巷、货场、鱼摊、咖啡台、广场伞桌均缺完整街面托放、倾倒和打碎验证。|[前三摊连续实拍](art-review/close-nightstall.jpg) [后四摊连续实拍](art-review/close-foodstall.jpg) [七类摊位](art-review/seller-counter.jpg) 按行依次为夜宵、果蔬、杂物与货场、活鱼、咖啡、伞桌。每行跟随同一个实例 163 帧，从摊面完整、打翻、摊架分离到街面散落，取景从近处拉开。补全炉锅、果格、外机、绑箱、冰盆、仪表和杯具等随摊状态更新的细节。|
|[37](ART_GAPS.html#n37)|食物、工具与日常小物|尚缺整套食品、饮料、遥控器、玩具、桶、鞋和工具逐件在手里、桌上及破坏后的对照，图中仅为少数样本。|[岛台与桌边](art-review/close-worktop.jpg) [其余四款](art-review/close-tasting.jpg) [手持工具](art-review/close-hands.jpg) [握杆与路沿](art-review/close-brushes.jpg) [九件日用品拆解](art-review/close-fallen-gear.jpg) [八件家用品拆解](art-review/close-vessels.jpg) [17 件日用品](art-review/small-goods.jpg) [12 种食物](art-review/kitchen-plate.jpg) 餐食沿用实际食物生成器及岛台，在隔离的游戏副本受控摆放，12 种网格底面与台面相差 1 毫米。17 件日用品沿原装配缝拆分并继承材质，桌面和地面按实际支撑分开。手机、手电、袋、箱、杖、瓶及清扫工具沿用原手掌关节，推帚跨路沿跟随刷头高度。|
|[38](ART_GAPS.html#n37)|奇遇专属物件与事件分支|倒计时牌只做了受控状态切换。日常、地区、地铁和特殊事件的专属物件仍缺逐事件的出现、互动、结束和恢复图。|[喷泉](art-review/world-fountain.jpg) [菜畦喷灌](art-review/world-garden.jpg) [垂钓者与鱼桶](art-review/world-hook.jpg) [婚车清障](art-review/transport-clearance.jpg) [医院推床](art-review/close-hospitalroll.jpg) [水族箱](art-review/close-tankfish.jpg) [地铁现场](art-review/close-metroshows.jpg) [全城与室内 001–006](art-review/close-events-daily1.jpg) [全城与室内 007–012](art-review/close-events-daily2.jpg) [全城与室内 013–018](art-review/close-events-daily3.jpg) [全城与室内 019–024](art-review/close-events-daily4.jpg) [全城与室内 025–030](art-review/close-events-daily5.jpg) [全城与室内 031–036](art-review/close-events-daily6.jpg) [全城与室内 037–042](art-review/close-events-daily7.jpg) [全城与室内 043–048](art-review/close-events-daily8.jpg) [全城与室内 049–054](art-review/close-events-daily9.jpg) [全城与室内 055–060](art-review/close-events-daily10.jpg) [区域活动 061–066](art-review/close-events-localshow1.jpg) [区域活动 067–072](art-review/close-events-localshow2.jpg) [区域活动 073–078](art-review/close-events-localshow3.jpg) [区域活动 079–084](art-review/close-events-localshow4.jpg) [区域活动 085–090](art-review/close-events-localshow5.jpg) [区域活动 091–096](art-review/close-events-localshow6.jpg) [区域活动 097–102](art-review/close-events-localshow7.jpg) [区域活动 103–103](art-review/close-events-localshow8.jpg) [常驻机关 104–109](art-review/close-events-district1.jpg) [常驻机关 110–115](art-review/close-events-district2.jpg) [常驻机关 116–121](art-review/close-events-district3.jpg) [常驻机关 122–127](art-review/close-events-district4.jpg) [常驻机关 128–133](art-review/close-events-district5.jpg) [常驻机关 134–139](art-review/close-events-district6.jpg) [常驻机关 140–145](art-review/close-events-district7.jpg) [常驻机关 146–149](art-review/close-events-district8.jpg) [地铁现场 150–152](art-review/close-events-railshow1.jpg) [奇遇牌面](art-review/stunt-posters.jpg) [交易翻页](art-review/poster-trade.jpg) [海滨抢食](art-review/gulls.jpg) [拍卖行、导播室与董事会](art-review/item-finale.jpg) 按登记名核过 60 个全城与室内事件、43 个区域活动、46 个常驻机关和 3 个地铁事件。病床离开人行道、婚车装上拖板、滴灌和倒桶已换成能看到动作的机位。长等待推进了游戏计时，销毁后重建与正常冷却在分项表中区分。|

## 剧情道具逐件验收

39 至 48 的图组前三格为独立展品的近、中、远档。中排为夜间、雨天和任务现场。下排为互动、另一次直接撞毁和其中一件落地断件的特写，两个状态独立触发。湿地末两格沿用现场事件记录。早期截图若有旧牌面，以最新现场印刷面为准。

|编号和原图|检查项|原报告记录|处理结果与取景范围|
|---|---|---|---|
|[39](ART_GAPS.html#n39)|博物馆骨架|现场记录不足，尚需核对细骨、脊柱与底座的连接、玩家视角遮挡、撞击后的散落和恢复。|[分段倒伏、重进与重建](art-review/close-museum.jpg) [直接撞毁及五块残件](art-review/close-museumshards.jpg) [单项对照](art-review/item-museum.jpg) 同一骨架从尾段起依次散开，六段脊柱与头骨单独旋转贴地。离开再进入保留倒塌姿态，重置章节后恢复完整。直接撞毁沿用五个实体断件，头骨、骨节、台板分开。|
|[40](ART_GAPS.html#n39)|档案柜与封条|柜门和封条已可见。要在档案任务中检查抽屉层次、受击时封条归属和重新进入后的状态，普通文件柜的结果不能代替。|[倒柜与章节复位](art-review/close-archive.jpg) [三块封条面和两摞底档](art-review/close-archiveshards.jpg) [单项对照](art-review/item-archive.jpg) 三柜各自绕下沿倒伏，封条与对应抽屉面同动。直接撞毁后追踪到三件有红封蜡的柜面和两摞底档。任务互动后重进保留倒伏，物理撞毁后重进不再发放任务。|
|[41](ART_GAPS.html#n41)|音乐会铜管乐器|缺舞台灯下的金属高光、远处喇叭口识别度，以及展台翻倒时乐器与台面是否分离的证据。|[舞台灯与大号滚落](art-review/close-concert.jpg) [击毁后分件](art-review/close-concertshards.jpg) [单项对照](art-review/item-concert.jpg) 加入两盏交替打光的舞台灯。实拍由喇叭口近景退至观众席，互动后原大号从托座脱出，落入观众席前。直接受击时一只喇叭口、两组活塞和两块木台分开。|
|[42](ART_GAPS.html#n41)|湿地观测镜|三脚架在展示木台上可见。实景栈道的脚底接触、镜筒与栏杆遮挡、碰倒与恢复仍缺图。|[湿地冲击到恢复](art-review/close-wetland.jpg) [单项对照](art-review/item-wetland.jpg) 三脚架脚垫落在栈道上，普通爆炸和车辆冲击波可分别掀倒范围内机位，随后扶正。记录了侧面、脚下、倒伏、恢复、拍照及离场再回。支架只作视觉反应，沿用原来无单独计分、碰撞和永久报废的规则。|
|[43](ART_GAPS.html#n43)|放映机与片盘|尚未对照任务放映光束、镜头出口、片盘与机身连接，以及任务切换时机器和灯光的同步状态。|[第二章街道至上楼](art-review/close-cinema-road.jpg) [片盘、进光束、插播到恢复](art-review/close-cinema-light.jpg) [单项对照](art-review/item-projector.jpg) [三幕、光束和插播](art-review/cinema-film.jpg) 从东广场交接到第三章，用方向输入、交互和空格实跑，按原有媒体时序过茶铺、宣传车、入口、楼梯、放映厅。片盘随放映转动，光源随插播变化。实跳最高约 0.94 米，39 帧高度达到 0.2 米。取景启用无敌，第一章两个前置场所使用场景跳转。|
|[44](ART_GAPS.html#n43)|螃蟹展示缸|需要在现场斜视检查玻璃、水面与蟹腿的前后层次，并核对缸体受击后的内容物及残留。|[水面、三蟹离缸与重进](art-review/close-crab.jpg) [直接破缸](art-review/close-crabshards.jpg) [左中右三蟹落点](art-review/close-crabrest.jpg) [单项对照](art-review/item-crab.jpg) 任务爆缸时前玻璃和水面撤下，原缸左、中、右三只蟹翻过边框落地并横移。直接撞毁时对照每只蟹和两件玻璃框，约 3 秒后最高速度低于 0.001 米每秒。重进不再叠一套整缸，重置章节恢复三只。|
|[45](ART_GAPS.html#n45)|低温设备与阀门|仪表与管线只在单独展示中看过。缺任务现场近距离读表、触发状态、设备受损和恢复的连续记录。|[读表、泄压和重进](art-review/close-cryo.jpg) [仪表与阀门落点](art-review/close-cryoshards.jpg) [单项对照](art-review/item-cryo.jpg) 正常鼠眼高度可读左右表盘，近拍可见刻度、手轮、泄压前后两根指针。冰晶随特效消退，重进保留泄压姿态，重置时回转。直接撞毁出现两片表盘、一组阀轮、两件货箱，按原有刚体落下。|
|[46](ART_GAPS.html#n45)|酒店登记台|需检查实际大堂人流下登记簿、台铃和笔的可见性，以及台面损坏后小物是否仍悬在原位。|[签约、重进、重置](art-review/close-hotel.jpg) [增加围观前后与后移背板](art-review/close-hotelcrowd.jpg) [印章、合同和木台残件](art-review/close-hotelshards.jpg) [单项对照](art-review/item-hotel.jpg) 原签约角色加六位临时旁听者，最多 11 人参与近台检查，采样 2504 次掌心姿态，未进入桌上合同、笔和印章的包围盒。背板后移给总裁留出站位。原剧情为签约台，金色物件为印章，落印、翻纸、损毁和重进均按原任务状态。|
|[47](ART_GAPS.html#n47)|剧场展台|展品与底座在舞台实际灯光和观众遮挡下尚未确认。还缺任务触发、受击及重置后的摆放对照。|[舞台、领取和重置](art-review/close-theatre.jpg) [五件残件和空场](art-review/close-theatreshards.jpg) [单项对照](art-review/item-theatre.jpg) 望潮剧院授勋时暂闭另一套放映光闸，金牌升起翻面后回到红垫。现场确认观众视角、领奖、返回、重置后的牌面、底座与展品。直接受击后仅一块金牌、两块绒垫和两块台板。|
|[48](ART_GAPS.html#n47)|火锅桌与餐具|仍需检查任务餐桌上的锅沿、餐盘、食材与角色手部遮挡，以及掀桌和复位时各部件是否跟随。|[互动、清场和重置](art-review/close-hotpot.jpg) [两档人流](art-review/close-hotcrowd.jpg) [掀桌到泼洒](art-review/close-spill.jpg) [撞毁后的五件残件](art-review/close-hotpotshards.jpg) [单项对照](art-review/item-hotpot.jpg) 揭开原来盖住汤底的锅面，分开建模鸳鸯汤、配菜、碗筷和双耳锅。掀桌时锅、碗、筷离开桌面，汤汁泼洒，切章清场，重置后全套复原。加六位旁听者至 12 人，2748 次掌心采样未侵入餐具包围盒。|

## 角色与动物

|编号和原图|检查项|原报告记录|处理结果与取景范围|
|---|---|---|---|
|[49](ART_GAPS.html#n49)|玩家鼠的身体、面部和尾巴|有分姿态记录，缺连续起跳、落地、转向和钻过低矮空间时脚掌着地、尾巴穿墙、面部与轮廓稳定性检查。|[废墟与桌椅下](art-review/people-terrain.jpg) [跑跳与转向](art-review/leap-turn.jpg) 用同一只玩家鼠走过受损斜板、桌腿和椅下。56 帧中脚底最小间隙约 1.5 毫米、尾部约 12.4 毫米，茶几边缘侧距最小约 26 毫米。保留身体和尾部原骨架。|
|[50](ART_GAPS.html#n49)|仓鼠与水豚体型|两种体型都需在实际门槛、梯段和载具旁检查脚底、身体宽度及抓取动作，不能由站姿推断动态接触。|[斜板与轮胎](art-review/people-pets.jpg) [同一椅下的净空](art-review/people-gap.jpg) [仓鼠、水豚](art-review/climb-pets.jpg) 轮胎旁仓鼠和水豚分别留约 63 和 66 毫米间隙。约 39.6 厘米净空的椅子下，鼠和仓鼠通过，水豚停在入口。沿用各自的体型和通行判定。|
|[51](ART_GAPS.html#n51)|NPC 人脸、服装、鞋帽与配饰|样本能看出职业，面部与服装变化仍有限。未逐组合确认发型和帽檐、衣领与背包、裤脚与鞋子的衔接。|[发型、帽子与耳机](art-review/people-hats.jpg) [背包、服装与鞋帮](art-review/people-kit.jpg) [街道与肖像](art-review/walk-cycle.jpg) 修整帽冠下的发束、耳机、领口、背包肩带、袖口、裤脚与鞋帮。24 组共 96 个搭配样本中选取代表组合，距离切换保持头饰和服装配色。|
|[52](ART_GAPS.html#n51)|NPC 坐姿、抓取和跌倒|现有场景只覆盖部分站坐姿态。还需检查不同身高的扶手穿插、拿物、被撞倒、起身和多人挤压时的关节表现。|[五人联排座位](art-review/people-cinema.jpg) [住户抓取动作与视线](art-review/people-eyes.jpg) [摔倒与起身](art-review/fall-rise.jpg) 影院五人联排坐姿按坐垫与腿长调整，膝前留空，手落到腿上。住户先屈膝再托起玩家，视线跟随手掌，删除了悬在脸外的红色发光球。最后收薄眼白未另拍。|
|[53](ART_GAPS.html#n53)|猫狗四肢、毛色与追逐|静态造型有样本。追逐、急转、跨台阶、扑击和滑倒时的足爪、尾巴及项圈位置未连续验证。|[斜坡、转向和扑击](art-review/people-climb.jpg) [雨天路缘与遛狗](art-review/people-step.jpg) [遛狗](art-review/walk-cycle.jpg) [追逐](art-review/cat-street.jpg) 猫按实际坡面和当前支承爪调整姿态，保留离地扑击。三只猫斜板合计 186 个采样，最低点低于支撑面约 0.87 毫米。雨天路缘最低处高约 2.4 毫米。犬只按肩臀高差调整，项圈和尾巴跟随转向。|
|[54](ART_GAPS.html#n53)|鸟类和其他小动物|缺真实街道近景，尚无法判断群鸟起落、翅膀收折、栖停和远近切换。其他小动物也缺逐类动作记录。|[鱼市、逃鱼、蟹和鸟类](art-review/people-creatures.jpg) [展缸](art-review/close-crab.jpg) [损毁](art-review/close-crabshards.jpg) [鸽群](art-review/plaza-birds.jpg) [白鹭](art-review/waterfront-birds.jpg) [海鸥](art-review/gulls.jpg) 东港鱼市使用鱼缸与活动共用的鱼身、尾鳍、背鳍，保留接触形状。沿用各鸟类、鱼、蟹、鹅和布谷鸟的已有实景。|

## 车辆与公共交通

|编号和原图|检查项|原报告记录|处理结果与取景范围|
|---|---|---|---|
|[55](ART_GAPS.html#n55)|坦克实战运动与履带|追击、移动和开火已有实机记录，起始位置和目标受控。还缺坡地、急转、履带贴地、多车遮挡和连续后坐的自然实战镜头。|[转向与坡道](art-review/transport-tread.jpg) [开炮、后坐和碾压](art-review/transport-recoil.jpg) [转弯和命中](art-review/tank-blast.jpg) [后坐连续阶段](art-review/recoil.jpg) 主车身与炮架按两边履带的路面高度校正。负重轮独立采样，转向时内外履带差速。坡道 161 帧前进 4.24 米，约 0.119 弧度坡角，最低点偏差最大约 1.02 毫米。两次开炮后坐归零，实战碾过两车。|
|[56](ART_GAPS.html#n55)|坦克退出战斗后的残骸|右图由检查脚本直接设置失效。现有追击回收路径没有自然生成坦克残骸的入口，因此无法验收从实战击毁到残骸落稳的全过程。|[查看实拍](art-review/tank-blast.jpg) 通过真实炮弹与车辆爆炸路径产生失效、燃烧和残骸，另验剧情坦克被提前击毁后的任务。|
|[57](ART_GAPS.html#n57)|普通汽车与停车场分档|静止车辆已分档。这张远机位仍在中档，尚缺低视角下连续切档、翻车、装载及事故后从车体转为残骸的对照。|[轿车、出租车、Z4 与皮卡](art-review/transport-saloon.jpg) [厢车、货车与公交](art-review/transport-freight.jpg) [高架翻滚](art-review/transport-overturn.jpg) [拖载](art-review/transport-wrecker.jpg) [远近、昼夜和雨](art-review/car-lot.jpg) [车漆与破坏](art-review/sedan-strike.jpg) [微小断件](art-review/car-chips.jpg) 普通车让出实际驾乘空间，补座位、仪表和方向盘。三级分档沿用灯组、车漆及轮廓。车身网格、主色与破损后的残片对应。普通和特殊车合计 13 种具有实际运动与破坏记录。高架翻车给定初始侧滑角，后续由原模拟推进。|
|[58](ART_GAPS.html#n57)|工程车和特殊车辆|特殊车的驾驶室、设备连接和车尾细节没有按车型逐辆验收。消防车、救护车、油罐车和其他任务车也缺完整运动及损坏图。|[五类特种车](art-review/transport-rescue.jpg) [施工机械](art-review/works-line.jpg) [转轴修复前后](art-review/arm-fix.jpg) 消防、救护、洒水、搅拌和油罐车的上装分别保留独特外形、灯带和设备接口。图组逐行展示外观、内饰、损毁瞬间和冷却后残骸。|
|[59](ART_GAPS.html#n59)|电动车和骑手|主要沿用原模型。车把与手、脚踏与鞋底、座垫、轮毂、外卖箱及倒地接触还需精修和街面验证。|[骑手、转向和倒地](art-review/transport-saddle.jpg) [查看实拍](art-review/delivery.jpg) 两款车各取 106 个手部锚点，握把偏差最大约 0.058 毫米。脚踏与脚部同向，车架和外卖箱随坡度、转向及倒地姿态更新。|
|[60](ART_GAPS.html#n59)|列车外壳、车门与车厢|乘客上下车、门扇开合、车体过弯与站台间隙没有连续验证。还需核对远景车厢连接、受损后的车门及座椅。|[过弯、车门和车厢](art-review/transport-rail.jpg) [断轨与脱轨](art-review/transport-derail.jpg) [同车过岔](art-review/world-turnout.jpg) [站台到发车](art-review/train-ride.jpg) [远景](art-review/rail-distance.jpg) 车体和车门采用同一路径取向，乘客跟随车厢座位与扶手。道岔运行和脱轨后车厢段、轨道断口与桥下残件分开记录。|
|[61](ART_GAPS.html#n61)|飞机外壳、发动机与客舱|缺滑行与起降、起落架接地、廊桥对接、登机穿行及舱内拥挤时的实景图。外观和客舱不能单独证明内外衔接。|[舷窗改动前后](art-review/close-shades.jpg) [两航班原登机流程](art-review/transport-checkin.jpg) [起落架与滑行](art-review/transport-landing.jpg) [机场与客舱](art-review/flight-deck.jpg) [滑行、起飞与坠毁](art-review/flight-sequence.jpg) 每架客机两侧各 19 扇舷窗都已拉下遮光板，窗套内有密封边与下拉手，机坪侧保留玻璃。遮光板组左上为旧画面，其余为更新后的窗列、单窗和过道。完整客舱从实际登机口和驾驶舱门计算可见外景，机体破损后撤销这层遮挡。登机和起落沿用此前的正常流程记录。每个可用登机口生成 3 名旅客，已移除人为补座。|
|[62](ART_GAPS.html#n61)|船舶、内舱与码头|现有图以外观和敞开甲板为主。驾驶舱、封闭舱室、靠岸落差、乘客穿行和破损区域缺直接对照。|[去程、靠泊、返程与下船](art-review/transport-ferry.jpg) [港口到船舱](art-review/traveler.jpg) [船体夜雨](art-review/port-weather.jpg) [驾驶室及沉没](art-review/ferry-loss.jpg) [调整前后](art-review/flotation.jpg) 从码头 0 经 1 返至 0 后步行上岸。共 1,596 个子步，其中 960 个航行子步。乘客在站位范围内侧移、转头避让约 9.15 厘米，角色与船体保持相对位置。|
|[63](ART_GAPS.html#n63)|汽车与航空器残骸|只有局部残件和受控放置记录。各车型、列车、船只、飞机从碰撞、燃烧到沉降的整段过程没有逐类确认。|[拖移](art-review/transport-wrecker.jpg) [清障重派](art-review/transport-clearance.jpg) [婚车上板](art-review/transport-wedding.jpg) [机体解体](art-review/transport-rupture.jpg) [原闪光与首帧问题](art-review/transport-glare.jpg) [机身撞击首帧修复后](art-review/close-jet-cabin.jpg) [轿车旧块体和新断件](art-review/sedan-strike.jpg) [机坪](art-review/flight-deck.jpg) [从起飞到残骸](art-review/flight-sequence.jpg) 普通车、特殊车和婚车按原车型及主色形成残骸。修正了清障重派和婚车拖板偏移。实际坠机的 11 段机体和 174 件碎片均落稳，拖痕约 14.82 米。首帧漏绘已改成进近时预热断段并在撞击当帧优先提交。|
|[64](ART_GAPS.html#n63)|第二章车辆翻覆与承载|宣传车已可见，倾倒也有记录。仍需验证广播员、车顶音响和宣传牌在坡路、急转及不同碰撞角度下是否始终贴合。|[干燥与雨天坡道](art-review/transport-van-grade.jpg) [横转、侧撞与脱离](art-review/transport-van-cross.jpg) [巡街、转向与脱离](art-review/van-anchor.jpg) 车体、音响、话筒、标牌和广播员共享真实路面姿态。经过约 12% 和 15% 自然坡道，另给定约 90 度转向与侧撞，脱离后连续观察 31 帧。保留剧情路线。|

## 道路、自然与公共设施

|编号和原图|检查项|原报告记录|处理结果与取景范围|
|---|---|---|---|
|[65](ART_GAPS.html#n65)|路面接缝、标线与路口|需沿地面检查贴花闪烁、转角标线、坡度接缝和损坏后的边缘。高位镜头只能覆盖布局。|[斑马线、双黄线与路缘破坏](art-review/world-paving.jpg) [路口与坡道](art-review/tunnel-legs.jpg) 从实际路面顶点和标线取样，破面保留原标线方向和截断位置，露出沥青、粗骨料与底土。合并重叠坑口交界，保留坑径和下沉时序。|
|[66](ART_GAPS.html#n65)|桥梁、高架和支座|支座、栏杆、伸缩缝和不同跨径连接缺逐段近摄。还需检查破坏后断跨、桥墩和高架下方的遮挡关系。|[梁底和支座](art-review/world-bearings.jpg) [高架断跨](art-review/world-flyover.jpg) [跨海桥段断裂](art-review/world-collapse.jpg) [右图为断口行人修正后](art-review/close-port-clear.jpg) [桥墩和底部](art-review/overpass.jpg) [夜雨桥面](art-review/rail-distance.jpg) 桥墩、垫石和支座按实际桥面中心线放置。断跨边缘露出断梁、钢筋与分层铺面，连续坍塌移除旧断面。已补救两名断桥悬空行人，判定依据下层实际缺口、桥高和陆地或码头支撑。同一跨修正后未再记录到悬空行人。|
|[67](ART_GAPS.html#n67)|轨道、道床和沿线设备|轨枕、轨底、转弯接缝和站外设备未按线路逐段比对。还缺列车通过和线路受损时的近景。|[连续过岔](art-review/world-turnout.jpg) [接触网、夜景和断面](art-review/world-wire.jpg) [枕木和车钩](art-review/train-ride.jpg) [轨道层](art-review/bay-platform.jpg) [高架远景](art-review/rail-distance.jpg) 钢轨、岔心、尖轨、长枕和扣件共用实际过岔曲线。列车横向从 +1.36 米过渡到 −1.36 米。断轨沿移除区间露出轨头、混凝土和钢筋，接触网随相应段损毁。|
|[68](ART_GAPS.html#n67)|电厂、港区与装卸场|缺设备背面、管线转接、货柜与起重设备的近距离细节，以及局部损坏后其余部件的保留情况。|[电厂局部损伤](art-review/world-control.jpg) [货场、叉车与吊具](art-review/world-dock.jpg) [叠箱与邻件保留，含修前残骸](art-review/world-portdiagnosis.jpg) [左图为货柜残件修正后](art-review/close-port-clear.jpg) [发电设备](art-review/turbines.jpg) [施工机械](art-review/works-line.jpg) [港区昼夜](art-review/port-weather.jpg) 电缆断头和泄压口随受损位置保留。单台转子停止，邻机继续转。货柜的波纹板、锁杆和叠箱角件对接，吊具连接缆索与横梁。港机残骸改用原物件网格和五金，避免套用轿车。|
|[69](ART_GAPS.html#n69)|树木、花草、灌木和岩石|草地有大片平色，树冠和石块轮廓相近。仍需调整密度、尺寸、色差和根部过渡，并核对受损与切档。|[到岸首屏树干与树冠](art-review/close-grove.jpg) [菜园植株](art-review/world-garden.jpg) [远中近、倒伏和落稳](art-review/close-tree-settled.jpg) [查看实拍](art-review/lake-materials.jpg) 行道树、公园和工地树冠共享分档和倒伏变换。海岛同批提交松树的树冠、主枝、树干与根盘，修复刚到岸边时树冠悬空。植被与礁石按种子变形，保留原交互范围。|
|[70](ART_GAPS.html#n69)|岸线、湿痕与水陆交界|近岸湿色、岩石水线、沙滩与草地衔接没有同一位置的干湿对照。雨天图中水线覆盖也不够。|[岸线同机位晴雨对照](art-review/close-shoreline.jpg) [外海及厂区水位](art-review/close-ocean.jpg) [查看实拍](art-review/lake-materials.jpg) 晴天在上，雨天在下，左侧为修复前，右侧为修复后。统一近海和远海波纹，沿水深交界收低波峰，去掉海面黄线。礁石改用石粒、湿痕和碎石过渡，消除砖缝和水平环带。沙滩与草坡沿实际岸线衔接。|
|[71](ART_GAPS.html#n71)|街道小设施与交通标志|缺站牌、信号灯、护栏及成排设施在车撞、倒伏、遮挡和夜间远景中的逐项检查。|[护栏和桥面设施](art-review/world-bearings.jpg) [夜间、倒伏、站牌落稳](art-review/close-signal-settled.jpg) [查看实拍](art-review/lake-seats.jpg) 交通标牌加后撑，候车棚广告与线路牌落在钢脚和底座上，顶灯连接原顶架。灯杆、信号灯倒伏时沿用原件颜色和轮廓，护栏只按命中段撤除。|
|[72](ART_GAPS.html#n71)|老城区后院与设备|需要检查空调支架、管线、衣夹和晾衣绳在不同墙向、背面与拆墙后的附着，避免支撑消失而饰件留在空中。|[四向空调](art-review/world-fanwalls.jpg) [壁挂晾晒](art-review/world-racks.jpg) [阳台](art-review/world-balconies.jpg) [管道与支脚](art-review/world-pipes.jpg) [侧视与夜雨](art-review/world-alley.jpg) [断绳与拆杆](art-review/world-washline.jpg) [后院外机](art-review/backlot.jpg) 四向墙面外机、晾晒区、支架和管线依附实际墙面部件。院中两根支杆、三根绳和 36 件衣物，剪断一绳余 24 件。再拆一侧支杆只保留另一侧支杆。|

## 材质、破坏与性能

|编号和原图|检查项|原报告记录|处理结果与取景范围|
|---|---|---|---|
|[73](ART_GAPS.html#n73)|多通道材质的一致性|已有货架通道对照。尚未逐类核对木、金属、玻璃、砖石、混凝土、塑料、橡胶、布和陶瓷在图集与程序模型上的尺度、亮度和粗糙度。|[厨卫、设备及夜间布艺](art-review/close-finishes.jpg) [木材](art-review/people-books.jpg) [玻璃](art-review/close-slanted.jpg) [砖石及混凝土](art-review/close-structure.jpg) [塑料外壳](art-review/close-fleet.jpg) [轮毂和胎面](art-review/transport-saloon.jpg) [织物](art-review/close-velvet.jpg) [屋顶设备](art-review/roof-desk.jpg) [湖岸](art-review/lake-materials.jpg) 统一九类常用材质的尺度和高光。八套图集保留 27 个有效材质槽，按模型表面积汇总亮度、法线、粗糙度、遮蔽、金属度及发光。轮胎与轮毂共页时按粗糙度区分金属响应。材质表列出各槽数据与取样方法。|
|[74](ART_GAPS.html#n73)|雨水、积水与反射|车漆与路面亮度有变化。积水边缘、排水方向、墙脚湿痕和雨停后变化仍缺细化与逐材质对照。|[路缘与墙脚](art-review/close-drop.jpg) [同机位雨中到雨后](art-review/close-wetfoot.jpg) [查看实拍](art-review/lake-materials.jpg) 将路缘水膜、墙脚渗水和积水强度分开。降雨时有波纹，雨停后波纹收住，路面积水继续衰减。取景以加速时间观察消退。反光来自天空和环境的近似采样。|
|[75](ART_GAPS.html#n75)|污渍、老化、烧焦与破损|没有同一物体从完好到污损、老化、烧焦再破裂的成套图片。火场远景和木柜断件不能证明各类材质都有完整状态。|[飞散、椅脚及地面前后](art-review/close-hearth.jpg) [完好、燃烧与烟散后的客厅](art-review/close-embers.jpg) [沙发损伤过程](art-review/close-velvet.jpg) [墙面与断口](art-review/close-sootchips.jpg) [查看实拍](art-review/rubble-groove.jpg) 老城座具烧毁后露出焦木框、断布和弹簧，茶几保留断板、杯碟瓷片。飞散和地面残片按来源选材，替换了黄色块、黑圆盘和整齐的灰石堆。碎片对照每行左旧右新。墙体与沙发的早期损伤过程另列。|
|[76](ART_GAPS.html#n75)|白天过亮与夜间自发光|浅色墙面与屋面、夜间窗灯和金属边条的层次仍需统一。还要确保三阶明暗和描边在远处没有糊成一片。|[街景、屋面与夜间光照](art-review/close-cel.jpg) [调整后的夜间跨区](art-review/close-afterdark.jpg) [屋面出口](art-review/roof-desk.jpg) [安检](art-review/check-in.jpg) 降低浅色材质上的锐利高光，在中远景的窗灯贴图同步加入窗挺、窗帘、家具和暗边。夜间按开间变化灯色与亮度，保留三阶明暗与描边。街景组早于最后一次窗灯调整。|
|[77](ART_GAPS.html#n77)|整楼坍塌、废墟与修复|没有覆盖连续倒塌、残骸落稳、重新加载和修复复位的完整序列。局部破口不能代替整楼废墟验收。|[七栋倾倒和落稳](art-review/close-cliff.jpg) [跨区返回与继续打碎](art-review/close-rubble-after.jpg) [重启后的街区、入口和室内](art-review/close-rebuilt.jpg) [查看实拍](art-review/collapse-street.jpg) 七栋楼按六帧间隔依次破坏承载区，经失稳和倾倒全部变成可再次破坏的废墟。离区再返回，原现场保留，击碎一块残板后缺口存在。重启并载入偏好后按游戏原规则开启新一局，楼体复原，章节 2 保留。游戏没有把本局破坏快照写入存档。|
|[78](ART_GAPS.html#n77)|高负载破坏预算|只核对了部分机位的场景提交量（SceneSubmit）。尚缺多栋连续倒塌、原生碎片与后处理在内的 GPU 帧时、显存峰值和持续掉帧记录。|[七栋连毁高负载段](art-review/close-pivot.jpg) [全城传播高负载段](art-review/close-crest.jpg) [完整传播过程](art-review/close-propagation.jpg) [帆影汇夜间原机位](art-review/close-quay.jpg) [站口优化后](art-review/close-hall-end.jpg) [停车楼破坏](art-review/close-parking-cost.jpg) [五楼连毁](art-review/collapse-street.jpg) [坡道](art-review/tunnel-legs.jpg) 七栋连续倒塌的高负载段峰值降到 1,632,525 图元，GPU 峰值 15.68 毫秒。全城传播完整记录包含 1,107 栋，改后截取最重的 680 帧，峰值 1,770,504 图元。帆影汇夜间站口原超标位置最后一段 37 帧峰值 1,811,941 图元。早期超标帧、冷启动耗时和客舱取景的计数范围详见性能明细。|
|[79](ART_GAPS.html#n79)|实例化、遮挡与远景过渡|镜头分档与预热已有局部记录。连续快速移动时的冷加载、室内外互相遮挡、阴影、图集占用和实例回收仍需联合核查。|[室内切换](art-review/close-mounted.jpg) [夜间街区到港口](art-review/close-afterdark.jpg) [帆影汇入口遮挡与玻璃](art-review/close-hall-projection.jpg) [同段最后调整](art-review/close-hall-end.jpg) [变焦](art-review/zoom-mall.jpg) [坡道](art-review/tunnel-legs.jpg) 连续 16 次切换进入 14 栋实际室内，缓存峰值 12，录到 6 次逐出。快速跨区同时记录可见档位、遮挡剔除、阴影提交和原生资源回收。高速取景用受控镜头，部分位置会穿过墙面，未据此判断正常跟随镜头。保留玻璃后候车空间与楼梯井可见范围。|
|[80](ART_GAPS.html#n79)|旧实现清理与全量资产核对|两图只能对照造型。还没逐条确认旧配方是否仍被引用、同类网格是否重复常驻，以及覆盖清单中所有未取景生成分支是否达到验收标准。|[跨室内复用](art-review/close-mounted.jpg) [跨区取景](art-review/close-afterdark.jpg) [机器人变体](art-review/close-turnbots.jpg) [破坏与实例回收](art-review/close-cliff.jpg) [立面](art-review/frontages.jpg) [包装](art-review/labels-lod.jpg) 清除已替代的运行时旧模型开关和空材质槽。八库 81 件共 226 档，没有完全相同的编码。两个游戏生命周期合计查询 25,761 次，覆盖 81 件并实际解码 205 档。每次各有 16 张图集页，未见同档重复解码或同页重复上传。21 档按需加载，查询和解码不能代替逐镜视觉判断。|
