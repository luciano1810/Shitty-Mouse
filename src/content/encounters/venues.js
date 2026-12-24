function districtVenues(city,screens,sewerHoles,{addProp,px,isRoad,openSpot}){
  const P=Math.PI, T=TILE;
  // ---- ① 老城区常驻机关 ----
  // 1. 钟楼前地 + 老城广场鸽群
  // 老城喷泉北侧。接缝广场的中心是车道，向两侧寻找能容下整群的空地。
  const plazas=[{x0:41,x1:56,y0:59,y1:72,cx:49.5,cz:62.5},
    ...city.seamPlazas.filter(s=>s.id==='seam-plaza-east'||s.id==='seam-plaza-south')];
  for(const plaza of plazas){
    const cx=plaza.cx??(plaza.x0+plaza.x1)/2,cz=plaza.cz??(plaza.y0+plaza.y1)/2;
    let pt=null,best=Infinity;
    for(let x=plaza.x0+1.5;x<plaza.x1;x++)for(let z=plaza.y0+1.5;z<plaza.y1;z++){
      const d=(x-cx)**2+(z-cz)**2;
      if(d>=best||isRoad(x,z)||!openSpot(x*T,z*T,1.4*T))continue;
      pt=px(x,z);best=d;
    }
    if(!pt)continue;
    addProp({kind:'pigeons',propType:null,district:'oldtown',x:pt.x,y:pt.y,label:'惊飞广场鸽群',cool:0,flyUntil:0,mesh:DistrictModels.makePigeonFlockMesh()});
  }
  // 2. 西北海角里：海风茶楼功夫茶壶 & 小满花铺花粉花架
  {
    const tea=city.allBuildings.find(b=>b.id==='arcade-115'||b.name==='海风茶楼');
    if(tea?.entrance){
      const pt=px(tea.entrance.x+1.4,tea.entrance.y+1.8);
      addProp({kind:'teapot',district:'oldtown',x:pt.x,y:pt.y,label:'踢翻功夫茶壶',cool:0,mesh:DistrictModels.makeTeapotMesh()});
    }
    const flower=city.allBuildings.find(b=>b.id==='arcade-114'||b.name==='小满花铺');
    if(flower?.entrance){
      const pt=px(flower.entrance.x-1.2,flower.entrance.y-1.6);
      addProp({kind:'pollen',district:'oldtown',x:pt.x,y:pt.y,label:'撞翻花粉花架',cool:0,mesh:DistrictModels.makePollenPotMesh()});
    }
  }

  // ---- ② 骑楼街市常驻机关 ----
  {
    // 3. 露天影院巨幕皮影鼠
    for(const screen of screens){
      const pt=px(screen.x,screen.z);
      addProp({kind:'cinema',propType:null,district:'commercial',x:pt.x,y:pt.y,ang:0,label:'钻进露天放映光束',cool:0,activeUntil:0,mesh:DistrictModels.makeProjectorMesh()});
    }
    // 4. 骑楼卷帘门关门打猫（沿骑楼商铺挑 6 处）
    const arcades=city.allBuildings.filter(b=>b.district==='commercial'&&b.id.startsWith('arcade-')&&b.entrance);
    for(let i=0;i<Math.min(6,arcades.length);i++){
      const b=arcades[Math.floor(i*arcades.length/6)];
      const d=b.entrance.dir||'S';
      const ox=d==='E'?1.4:d==='W'?-1.4:0,oz=d==='S'?1.4:d==='N'?-1.4:0;
      const pt=px(b.entrance.x+ox,b.entrance.y+oz);
      const ang=d==='E'||d==='W'?P/2:0;
      addProp({kind:'shutter',district:'commercial',x:pt.x,y:pt.y,ang,label:'拉下卷帘门',cool:0,closedUntil:0,mesh:DistrictModels.makeShutterMesh()});
    }
    // 5. 阿梅果栏 & 城市集市榴莲保龄球
    const fruitBlds=city.allBuildings.filter(b=>b.district==='commercial'&&(b.id==='arcade-022'||b.name==='阿梅果栏'||b.name==='城市集市')&&b.entrance);
    for(const b of fruitBlds){
      const d=b.entrance.dir||'E';
      const ox=d==='E'?2.1:d==='W'?-2.1:0,oz=d==='S'?2.1:d==='N'?-2.1:0;
      const pt=px(b.entrance.x+ox,b.entrance.y+oz);
      addProp({kind:'durianRack',district:'commercial',x:pt.x,y:pt.y,label:'推翻榴莲果架',cool:0,mesh:DistrictModels.makeDurianRackMesh()});
    }
    const mkts=city.fillers.filter(f=>f.district==='commercial'&&(f.kind==='nightmarket'||f.kind==='market')).slice(0,3);
    for(const f of mkts){
      const pt=px(f.x0+(f.w||6)*.5,f.y0+(f.h||6)*.5);
      addProp({kind:'durianRack',district:'commercial',x:pt.x,y:pt.y,label:'推翻榴莲果架',cool:0,mesh:DistrictModels.makeDurianRackMesh()});
    }

    // ---- ③ 西关里常驻机关 + 下水道鼠洞 ----
    // 6. 社区菜园 360° 暴走洒水器
    const gardens=city.fillers.filter(f=>f.district==='residential-west'&&f.kind==='allotment').slice(0,8);
    for(const f of gardens){
      const pt=px(f.x0+(f.w||6)*.5,f.y0+(f.h||6)*.5);
      addProp({kind:'sprinkler',district:'residential-west',x:pt.x,y:pt.y,label:'拧爆菜园洒水阀',cool:0,sprayUntil:0,nextPulse:0,mesh:DistrictModels.makeSprinklerMesh()});
    }
    // 7. 儿童游乐场翘翘板弹射
    const plays=city.fillers.filter(f=>f.district==='residential-west'&&f.kind==='playground').slice(0,8);
    for(const f of plays){
      const pt=px(f.x0+(f.w||6)*.5,f.y0+(f.h||6)*.5);
      addProp({kind:'seesaw',district:'residential-west',x:pt.x,y:pt.y,label:'猛踩翘翘板',cool:0,kickUntil:0,mesh:DistrictModels.makeSeesawMesh()});
    }
    // 8. 四色垃圾分类亭
    const parks=city.fillers.filter(f=>f.district==='residential-west'&&(f.kind==='pocketpark'||f.kind==='courtyard')).slice(0,6);
    for(const f of parks){
      const pt=px(f.x0+1.8,f.y0+1.8);
      addProp({kind:'trashStation',district:'residential-west',x:pt.x,y:pt.y,label:'推翻四色垃圾桶',cool:0,tippedUntil:0,mesh:DistrictModels.makeTrashStationMesh()});
    }
    // 9. 下水道鼠洞模型（西关里 + 白帆北）
    for(const h of sewerHoles){
      addProp({kind:'sewerVisual',propType:null,district:h.district||'residential-west',x:h.x,y:h.y,label:null,mesh:DistrictModels.makeSewerGrateMesh()});
    }

    // ---- ④ 海湾新城常驻机关 ----
    // 10. 潮湾电视台街头直播抢镜车（放在大屏广场西侧开阔地，彻底错开发布会舞台 621.5,187.8 与剪彩台 621.5,198.5，绝不重叠穿模！）
    const vanPt=px(612.5,191.5);
    addProp({kind:'newsVan',propType:'kiosk',district:'downtown',x:vanPt.x,y:vanPt.y,label:'冲进直播镜头抢镜',cool:0,panicUntil:0,mesh:DistrictModels.makeNewsVanMesh()});

    // 11. CBD 抽象雕塑 · 当代行为艺术展台（6 处核心广场）
    const arts=city.fillers.filter(f=>f.district==='downtown'&&(f.kind==='art'||f.kind==='plaza')&&(f.w||0)>=5&&(f.h||0)>=5);
    for(let i=0;i<Math.min(6,arts.length);i++){
      const f=arts[Math.floor(i*arts.length/Math.min(6,arts.length))];
      const pt=px(f.x0+(f.w||5)*.5,f.y0+(f.h||5)*.5);
      addProp({kind:'artPedestal',propType:'kiosk',district:'downtown',x:pt.x,y:pt.y,label:'上台摆当代艺术造型',cool:0,praiseUntil:0,mesh:DistrictModels.makeArtPedestalMesh()});
    }

    // 12. 金穗/北辰保险大厦翻车霓虹招牌
    const insBlds=city.allBuildings.filter(b=>b.district==='downtown'&&(b.name==='金穗保险大厦'||b.name==='北辰保险大楼')&&b.entrance);
    for(const b of insBlds){
      const d=b.entrance.dir||'N';
      const ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
      const pt=px(b.entrance.x+ox,b.entrance.y+oz);
      const ang=d==='E'||d==='W'?P/2:0;
      addProp({kind:'insSign',district:'downtown',x:pt.x,y:pt.y,ang,label:'弄短路保险招牌',cool:0,brokenUntil:0,mesh:DistrictModels.makeInsSignMesh()});
    }

    // ---- ⑤ 榕荫里常驻机关 ----
    // 13. 球场巷 · 鼠鼠抢断暴扣篮球
    const courts=city.fillers.filter(f=>f.district==='residential-mid'&&f.kind==='basketball').slice(0,4);
    for(const f of courts){
      const pt=px(f.x0+(f.w||8)*.5,f.y0+(f.h||8)*.5);
      addProp({kind:'basketball',district:'residential-mid',x:pt.x,y:pt.y,label:'抢断暴扣大篮球',cool:0,mesh:DistrictModels.makeBasketballMesh()});
    }

    // 14. 顺安粮油 / 东来饼家 / 榕记面馆 · 面粉袋大爆炸
    const flourBlds=city.allBuildings.filter(b=>b.district==='residential-mid'&&(b.name==='顺安粮油'||b.name==='东来饼家'||b.name==='榕记面馆')&&b.entrance);
    for(const b of flourBlds){
      const d=b.entrance.dir||'N';
      const ox=d==='E'?1.8:d==='W'?-1.8:0,oz=d==='S'?1.8:d==='N'?-1.8:0;
      const pt=px(b.entrance.x+ox,b.entrance.y+oz);
      addProp({kind:'flourSack',district:'residential-mid',x:pt.x,y:pt.y,label:'咬破白面粉袋',cool:0,burstUntil:0,mesh:DistrictModels.makeFlourSackMesh()});
    }

    // 15. 树篱迷宫 · 假声逗猫躲猫猫
    const mazes=city.fillers.filter(f=>f.district==='residential-mid'&&f.kind==='maze'&&(f.w||0)>=6&&(f.h||0)>=6).slice(0,3);
    for(const f of mazes){
      const pt=px(f.x0+(f.w||7)*.5,f.y0+(f.h||7)*.5);
      addProp({kind:'hedgeMaze',district:'residential-mid',x:pt.x,y:pt.y,label:'吹假声口哨骗追兵',cool:0,mesh:DistrictModels.makeMazeDecoyMesh()});
    }

    // ---- ⑥ 镜湖公园常驻机关 ----
    // 16. 自然博物馆 · 白垩纪巨鼠化石展台
    const mus=city.allBuildings.find(b=>b.district==='civic-park'&&b.name==='自然博物馆'&&b.entrance);
    if(mus){
      const d=mus.entrance.dir||'S',ox=d==='E'?2.8:d==='W'?-2.8:0,oz=d==='S'?2.8:d==='N'?-2.8:0;
      const pt=px(mus.entrance.x+ox,mus.entrance.y+oz);
      addProp({kind:'dinoFossil',propType:'kiosk',district:'civic-park',x:pt.x,y:pt.y,label:'冒充白垩纪珍稀化石',cool:0,activeUntil:0,mesh:DistrictModels.makeDinoFossilMesh()});
    }
    // 17. 中央医院 & 市急救中心 · 暴走空推床
    const hosps=city.allBuildings.filter(b=>b.district==='civic-park'&&(b.name==='中央医院'||b.name==='市急救中心')&&b.entrance);
    for(const b of hosps){
      const d=b.entrance.dir||'S',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
      const pt=px(b.entrance.x+ox,b.entrance.y+oz);
      addProp({kind:'hospitalBed',district:'civic-park',x:pt.x,y:pt.y,label:'一脚踢飞医院空推床',cool:0,mesh:DistrictModels.makeHospitalBedMesh()});
    }
    // 18. 镜湖 6 处音乐喷泉 · MAX 冲天水柱
    const founts=city.fillers.filter(f=>f.district==='civic-park'&&f.kind==='fountain');
    for(let i=0;i<Math.min(6,founts.length);i++){
      const f=founts[Math.floor(i*founts.length/Math.min(6,founts.length))];
      const pt=px(f.x0+(f.w||4)*.5,f.y0+(f.h||4)*.5);
      addProp({kind:'lakeFountain',district:'civic-park',x:pt.x,y:pt.y,label:'拧爆音乐喷泉 MAX 水压',cool:0,sprayUntil:0,mesh:DistrictModels.makeFountainValveMesh()});
    }
    // 19. 城市图书馆 · 999 dB 请保持安静反向大喇叭
    const lib=city.allBuildings.find(b=>b.district==='civic-park'&&b.name==='城市图书馆'&&b.entrance);
    if(lib){
      const d=lib.entrance.dir||'S',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
      const pt=px(lib.entrance.x+ox,lib.entrance.y+oz);
      addProp({kind:'quietBoard',propType:'kiosk',district:'civic-park',x:pt.x,y:pt.y,label:'按爆图书馆 999dB 静音警报',cool:0,alarmUntil:0,mesh:DistrictModels.makeQuietBoardMesh()});
    }

    // ---- ⑦ 南港工业区常驻机关 + 南港二期工地 4 项喜剧升级 ----
    // 20. 物流仓 / 电商分拨中心 · 暴走滚筒传送带
    const logis=city.allBuildings.filter(b=>b.district==='industrial'&&/分拨|物流|货运|保税/.test(b.name)&&b.entrance).slice(0,4);
    for(const b of logis){
      const d=b.entrance.dir||'N',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
      const pt=px(b.entrance.x+ox,b.entrance.y+oz);
      addProp({kind:'conveyorBelt',district:'industrial',x:pt.x,y:pt.y,label:'切到 MAX 逆向暴走传送带',cool:0,mesh:DistrictModels.makeConveyorMesh()});
    }
    // 21. 集装箱/露天堆场 · 工业电磁大吸盘
    const yards=city.fillers.filter(f=>f.district==='industrial'&&(f.kind==='containeryard'||f.kind==='openstorage')).slice(0,4);
    for(const f of yards){
      const pt=px(f.x0+(f.w||6)*.5,f.y0+(f.h||6)*.5);
      addProp({kind:'magnetCrane',district:'industrial',x:pt.x,y:pt.y,label:'猛踩工业电磁吸盘开关',cool:0,activeUntil:0,mesh:DistrictModels.makeMagnetCraneMesh()});
    }
    // 22. 恒温冷库 / 冷链仓库 · 急冻液氮泄压阀
    const colds=city.allBuildings.filter(b=>b.district==='industrial'&&/冷链|恒温|冷库/.test(b.name)&&b.entrance);
    for(const b of colds){
      const d=b.entrance.dir||'N',ox=d==='E'?2.2:d==='W'?-2.2:0,oz=d==='S'?2.2:d==='N'?-2.2:0;
      const pt=px(b.entrance.x+ox,b.entrance.y+oz);
      addProp({kind:'cryoValve',district:'industrial',x:pt.x,y:pt.y,label:'拧爆冷库急冻液氮阀',cool:0,mesh:DistrictModels.makeCryoValveMesh()});
    }
    // 23. 南港二期工地 4 项喜剧玩法
    const ws=city.worksite;
    if(ws){
      const wetPt=px(ws.frame.x1+3.2,ws.frame.z1-2.5);
      addProp({kind:'wetConcrete',propType:null,district:'industrial',x:wetPt.x,y:wetPt.y,label:'在湿水泥地印永久鼠签名',cool:0,signed:false,mesh:DistrictModels.makeWetConcreteMesh()});
      const pottyPt=px(ws.pedestrian.x-4.5,ws.pedestrian.z-1.2);
      addProp({kind:'portaPotty',district:'industrial',x:pottyPt.x,y:pottyPt.y,label:'撞翻工地蓝色移动厕所',cool:0,tippedUntil:0,mesh:DistrictModels.makePortaPottyMesh()});
      const cranePt=px(ws.tower.x+2.2,ws.tower.z+2.2);
      addProp({kind:'towerCraneCtrl',district:'industrial',x:cranePt.x,y:cranePt.y,label:'扳动塔吊狂甩水泥吊篮',cool:0,mesh:DistrictModels.makeCraneCtrlMesh()});
      const megaPt=px(ws.pedestrian.x-1.8,ws.pedestrian.z+3.2);
      addProp({kind:'siteMegaphone',district:'industrial',x:megaPt.x,y:megaPt.y,label:'拉响「甲方查安全帽」假警报',cool:0,mesh:DistrictModels.makeSiteMegaphoneMesh()});
    }

    // ---- ⑧ 东埠港常驻机关 ----
    // 24. 东埠活鱼市 & 东港水产市场 · 发光玻璃活鱼缸大解放
    const fishMkts=city.allBuildings.filter(b=>b.district==='waterfront'&&/水产|渔人|港湾集市/.test(b.name)&&b.entrance).slice(0,3);
    for(const b of fishMkts){
      const d=b.entrance.dir||'W',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
      const pt=px(b.entrance.x+ox,b.entrance.y+oz);
      addProp({kind:'fishTank',district:'waterfront',x:pt.x,y:pt.y,label:'拔塞解放发光活鱼缸',cool:0,spillUntil:0,mesh:DistrictModels.makeFishTankMesh()});
    }
    const pierFish=(city.piers||[]).find(x=>x.id==='pier-fish');
    if(pierFish){
      const pt=px(pierFish.x0-1.5,(pierFish.y0+pierFish.y1)*.5);
      addProp({kind:'fishTank',district:'waterfront',x:pt.x,y:pt.y,label:'拔塞解放发光活鱼缸',cool:0,spillUntil:0,mesh:DistrictModels.makeFishTankMesh()});
      const hornPt=px((pierFish.x0+pierFish.x1)*.5,(pierFish.y0+pierFish.y1)*.5);
      addProp({kind:'foghorn',district:'waterfront',x:hornPt.x,y:hornPt.y,label:'拉响远洋货轮超低音雾笛',cool:0,mesh:DistrictModels.makeFoghornMesh()});
    }
    // 25. 游艇栈桥 & 东港大酒店 · 香槟塔与救生圈套猫
    const pierYacht=(city.piers||[]).find(x=>x.id==='pier-yacht');
    if(pierYacht){
      const pt=px(pierYacht.x0-1.5,(pierYacht.y0+pierYacht.y1)*.5);
      addProp({kind:'champagnePier',propType:'crate',district:'waterfront',x:pt.x,y:pt.y,label:'咬爆香槟塔甩救生圈',cool:0,mesh:DistrictModels.makeChampagnePierMesh()});
    }
    const eastHotel=city.allBuildings.find(b=>b.district==='waterfront'&&b.name==='东港大酒店'&&b.entrance);
    if(eastHotel){
      const d=eastHotel.entrance.dir||'W',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
      const pt=px(eastHotel.entrance.x+ox,eastHotel.entrance.y+oz);
      addProp({kind:'champagnePier',propType:'crate',district:'waterfront',x:pt.x,y:pt.y,label:'咬爆香槟塔甩救生圈',cool:0,mesh:DistrictModels.makeChampagnePierMesh()});
    }
    // 26. 货运栈桥 · 远洋货轮超低音雾笛
    const pierCargo=(city.piers||[]).find(x=>x.id==='pier-cargo');
    if(pierCargo){
      const pt=px((pierCargo.x0+pierCargo.x1)*.5,pierCargo.y0+1.5);
      addProp({kind:'foghorn',district:'waterfront',x:pt.x,y:pt.y,label:'拉响远洋货轮超低音雾笛',cool:0,mesh:DistrictModels.makeFoghornMesh()});
    }

    // ---- ⑨ 鹭湾渔村常驻机关 ----
    // 27. 鹭湾戏台 · 鼠大侠敲大锣登台
    const stageBld=city.allBuildings.find(b=>b.district==='cape-village'&&b.name==='鹭湾戏台'&&b.entrance);
    if(stageBld){
      const d=stageBld.entrance.dir||'S',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
      const pt=px(stageBld.entrance.x+ox,stageBld.entrance.y+oz);
      addProp({kind:'operaGong',propType:'kiosk',district:'cape-village',x:pt.x,y:pt.y,label:'冲上戏台猛敲大铜锣',cool:0,ringUntil:0,mesh:DistrictModels.makeOperaGongMesh()});
    }
    // 28. 海盐工坊 · 巨型盐山雪崩
    const saltBld=city.allBuildings.find(b=>b.district==='cape-village'&&b.name==='海盐工坊'&&b.entrance);
    if(saltBld){
      const d=saltBld.entrance.dir||'S',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
      const pt=px(saltBld.entrance.x+ox,saltBld.entrance.y+oz);
      addProp({kind:'saltPile',propType:'crate',district:'cape-village',x:pt.x,y:pt.y,label:'刨塌晒盐巨型盐山',cool:0,slideUntil:0,mesh:DistrictModels.makeSaltPileMesh()});
    }
    // 29. 晒网场市集 & 鹭湾渔埠 · 弹力大渔网兜猫陷阱
    const netMkt=city.allBuildings.find(b=>b.district==='cape-village'&&b.name==='晒网场市集'&&b.entrance);
    if(netMkt){
      const d=netMkt.entrance.dir||'S',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
      const pt=px(netMkt.entrance.x+ox,netMkt.entrance.y+oz);
      addProp({kind:'fishNetTrap',district:'cape-village',x:pt.x,y:pt.y,label:'拉绳用大渔网兜住追兵',cool:0,trapUntil:0,mesh:DistrictModels.makeFishNetTrapMesh()});
    }
    const pierHeron=(city.piers||[]).find(x=>x.id==='pier-heron');
    if(pierHeron){
      const pt=px((pierHeron.x0+pierHeron.x1)*.5,pierHeron.y0-2.5);
      addProp({kind:'fishNetTrap',district:'cape-village',x:pt.x,y:pt.y,label:'拉绳用大渔网兜住追兵',cool:0,trapUntil:0,mesh:DistrictModels.makeFishNetTrapMesh()});
    }

    // ---- ⑩ 清岬湿地常驻机关 ----
    // 30. 观鸟站 · 国家一级保护水鼠伪装台 + 可动白鹭群
    const birdBld=city.allBuildings.find(b=>b.district==='cape-park'&&(b.name==='观鸟站'||b.name==='湿地教育馆')&&b.entrance);
    if(birdBld){
      const d=birdBld.entrance.dir||'S',ox=d==='E'?2.6:d==='W'?-2.6:0,oz=d==='S'?2.6:d==='N'?-2.6:0;
      const pt=px(birdBld.entrance.x+ox,birdBld.entrance.y+oz);
      addProp({kind:'birdStation',district:'cape-park',x:pt.x,y:pt.y,label:'上木桩伪装一级保护水鼠',cool:0,activeUntil:0,mesh:DistrictModels.makeBirdStationMesh()});
    }
    // 31. 海洋研究院 · 十级台风造浪实验池
    const oceanBld=city.allBuildings.find(b=>b.district==='cape-park'&&b.name==='海洋研究院'&&b.entrance);
    if(oceanBld){
      const d=oceanBld.entrance.dir||'S',ox=d==='E'?2.6:d==='W'?-2.6:0,oz=d==='S'?2.6:d==='N'?-2.6:0;
      const pt=px(oceanBld.entrance.x+ox,oceanBld.entrance.y+oz);
      addProp({kind:'waveTank',district:'cape-park',x:pt.x,y:pt.y,label:'拧到十级台风造浪实验',cool:0,waveUntil:0,mesh:DistrictModels.makeWaveTankMesh()});
    }
    // 32. 芦湾湿地 · 4 处弹簧芦苇荡弹射床
    const capeParks=city.fillers.filter(f=>f.district==='cape-park'&&(f.kind==='pocketpark'||f.kind==='plaza'||f.kind==='fountain'));
    for(let i=0;i<Math.min(4,capeParks.length);i++){
      const f=capeParks[Math.floor(i*capeParks.length/Math.min(4,capeParks.length))];
      const pt=px(f.x0+(f.w||5)*.5,f.y0+(f.h||5)*.5);
      addProp({kind:'reedBounce',district:'cape-park',x:pt.x,y:pt.y,label:'踩弹簧芦苇荡飞跃 9 米',cool:0,bounceUntil:0,mesh:DistrictModels.makeReedBounceMesh()});
    }

    // ---- ⑪ 望潮街常驻机关 ----
    // 33. 青岬灯塔 · 摩斯电码假 SOS 发报机
    const lh=city.beacons.find(x=>x.id==='cape-light')||{x:970,z:915};
    const lhPt=px(lh.x,(lh.z??lh.y)-4.2);
    addProp({kind:'morseKey',propType:'kiosk',district:'cape-strand',x:lhPt.x,y:lhPt.y,label:'乱踩灯塔摩斯发报机发假 SOS',cool:0,flashUntil:0,mesh:DistrictModels.makeMorseKeyMesh()});

    // 34. 潮声唱片 · 3 米黑胶唱盘 780 转离心甩猫机
    const recBld=city.allBuildings.find(b=>b.district==='cape-strand'&&(b.name==='潮声唱片'||b.name==='望潮剧院')&&b.entrance);
    if(recBld){
      const d=recBld.entrance.dir||'N',ox=d==='E'?2.8:d==='W'?-2.8:0,oz=d==='S'?2.8:d==='N'?-2.8:0;
      const pt=px(recBld.entrance.x+ox,recBld.entrance.y+oz);
      addProp({kind:'vinylDeck',district:'cape-strand',x:pt.x,y:pt.y,label:'拧到 780 转鬼畜搓碟甩飞',cool:0,turboUntil:0,mesh:DistrictModels.makeVinylDeckMesh()});
    }

    // 35. 帆布商行 & 海风街市 · 海风大风车兜风滑翔
    const sailBlds=city.allBuildings.filter(b=>b.district==='cape-strand'&&(b.name==='帆布商行'||b.name==='海风街市')&&b.entrance);
    for(const b of sailBlds){
      const d=b.entrance.dir||'N',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
      const pt=px(b.entrance.x+ox,b.entrance.y+oz);
      addProp({kind:'sailWindmill',district:'cape-strand',x:pt.x,y:pt.y,label:'咬断帆缆兜风滑翔 12 米',cool:0,spinUntil:0,mesh:DistrictModels.makeSailWindmillMesh()});
    }

    // ---- ⑫ 白帆北常驻机关 ----
    // 36. 船长之家 & 航海学堂 · 教学救生艇斜坡雪橇
    const capBlds=city.allBuildings.filter(b=>b.district==='sail-north'&&(b.name==='船长之家'||b.name==='航海学堂')&&b.entrance);
    for(const b of capBlds){
      const d=b.entrance.dir||'S',ox=d==='E'?2.4:d==='W'?-2.4:0,oz=d==='S'?2.4:d==='N'?-2.4:0;
      const pt=px(b.entrance.x+ox,b.entrance.y+oz);
      addProp({kind:'lifeboatSled',district:'sail-north',x:pt.x,y:pt.y,label:'咬断卡扣放飞教学救生艇',cool:0,mesh:DistrictModels.makeLifeboatSledMesh()});
    }
    // 37. 北角灯塔 · 气象探空气球横幅发射台
    const nlh=city.beacons.find(x=>x.id==='sail-light')||{x:1397,z:55};
    const nlhPt=px(nlh.x,(nlh.z??nlh.y)+3.8);
    addProp({kind:'weatherBalloon',district:'sail-north',x:nlhPt.x,y:nlhPt.y,label:'咬断锚绳放飞气象探空气球',cool:0,flyUntil:0,mesh:DistrictModels.makeWeatherBalloonMesh()});
    // 38. 风帆湾 · 空军钓鱼佬的唯一小鱼桶
    const fishPt=px(1287,148);
    addProp({kind:'anglerBucket',district:'sail-north',x:fishPt.x,y:fishPt.y,label:'踢翻钓鱼佬坐六小时钓的唯一小鱼',cool:0,tippedUntil:0,mesh:DistrictModels.makeAnglerBucketMesh()});

    // ---- ⑬ 白帆中心常驻机关 ----
    // 39. 国际帆船会馆 · 12 级飓风测风鼓风机
    const clubBld=city.allBuildings.find(b=>b.district==='sail-city'&&(b.name==='国际帆船会馆'||b.name==='航海中心')&&b.entrance);
    if(clubBld){
      const d=clubBld.entrance.dir||'S',ox=d==='E'?2.8:d==='W'?-2.8:0,oz=d==='S'?2.8:d==='N'?-2.8:0;
      const pt=px(clubBld.entrance.x+ox,clubBld.entrance.y+oz);
      addProp({kind:'windTunnel',district:'sail-city',x:pt.x,y:pt.y,label:'把测风鼓风机推到 12 级飓风档',cool:0,blastUntil:0,mesh:DistrictModels.makeWindTunnelMesh()});
    }
    // 40. 水上剧场 & 东岛音乐厅 · 智能交响指挥台
    const musBlds=city.allBuildings.filter(b=>b.district==='sail-city'&&(b.name==='水上剧场'||b.name==='东岛音乐厅')&&b.entrance);
    for(const b of musBlds){
      const d=b.entrance.dir||'S',ox=d==='E'?2.6:d==='W'?-2.6:0,oz=d==='S'?2.6:d==='N'?-2.6:0;
      const pt=px(b.entrance.x+ox,b.entrance.y+oz);
      addProp({kind:'conductor',propType:'kiosk',district:'sail-city',x:pt.x,y:pt.y,label:'跳上指挥台乱挥交响指挥棒',cool:0,playUntil:0,mesh:DistrictModels.makeConductorMesh()});
    }
    // 41. 观海钟表行 & 双子广场 · 3 米机械布谷鸟花钟
    const clkBlds=city.allBuildings.filter(b=>b.district==='sail-city'&&(b.name==='观海钟表行'||b.name==='双子广场')&&b.entrance);
    for(const b of clkBlds){
      const d=b.entrance.dir||'S',ox=d==='E'?2.6:d==='W'?-2.6:0,oz=d==='S'?2.6:d==='N'?-2.6:0;
      const pt=px(b.entrance.x+ox,b.entrance.y+oz);
      addProp({kind:'cuckooClock',district:'sail-city',x:pt.x,y:pt.y,label:'把 3 米布谷鸟花钟拨到整点',cool:0,popUntil:0,mesh:DistrictModels.makeCuckooClockMesh()});
    }

    // ---- ⑭ 白帆核电站非致命常驻机关 ----
    // 42. 正压防化服充气架 · 2 米大黄球弹射
    const hazPt=px(1461,134);
    addProp({kind:'hazmatInflate',district:'sail-energy',x:hazPt.x,y:hazPt.y,label:'拧爆正压防化服高压充气阀',cool:0,puffUntil:0,mesh:DistrictModels.makeHazmatRackMesh()});
    // 43. 冷却塔核能荧光奶酪茶水微波炉
    const micPt=px(1483,132);
    addProp({kind:'glowMicrowave',district:'sail-energy',x:micPt.x,y:micPt.y,label:'偷吃微波炉核能级荧光奶酪',cool:0,mesh:DistrictModels.makeGlowMicrowaveMesh()});
  }
}
