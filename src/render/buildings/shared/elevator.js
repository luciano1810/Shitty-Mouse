function interiorElevator({Batch,finishBatch,ensureGeo,ensureMats,release}){
  // 井壁和厅门固定在楼层。井壁嵌入开孔边缘，内侧与轿厢外皮之间仍有空隙。
  function buildLiftShaft(plan,batch){
    const g=plan.lift,[left,back,right,front]=g.shaft;
    const w=right-left,depth=front-back;
    if(plan.planningHall){
      const ink=0x183944;
      // 井内留给实际轿厢，外缘与定稿的两米见方核心筒重合。
      batch.box(ink,2,3,.035,g.x,1.555,back+.0175);
      for(const s of [-1,1]){
        batch.box(ink,.035,3,2,g.x+s*.9825,1.555,g.z);
        batch.box(ink,1-g.gap,2.37,.04,g.x+s*(1+g.gap)/2,1.24,front-.02);
      }
      batch.box(ink,2,.63,.045,g.x,2.74,front-.0225);
      return;
    }
    if(g.face<0){
      const target=batch;
      batch={box:(c,w,h,d,x,y,z,k)=>target.box(c,w,h,d,x,y,2*g.z-z,k)};
    }
    const h=g.fixedLanding?(plan.stairs.headroom!=null?plan.stairs.headroom-.055:plan.stairs.rise??plan.flight.rise):
      plan.ceiling?Math.max(2.45,plan.ceilY-plan.floorY):2.45;
    // 看台屋顶和停车楼的井壁由外壳常驻，室内只装配厅门及门框。
    if(!plan.jinghuParking&&!(plan.stadium&&!plan.ceiling)){
      const color=g.fixedLanding?0x284957:0x6b7477;
      batch.box(color,w-.004,h,.008,g.x,h*.5,back+.006,'metal');
      for(const x of [left+.006,right-.006])
        batch.box(color,.008,h,depth-.004,x,h*.5,g.z,'metal');
      if(h>2.45)batch.box(0x224653,w,h-2.45,.042,g.x,(h+2.45)*.5,front+.021,'metal');
    }
    batch.box(0x224653,w,.152,.036,g.x,-.086,front+.023,'metal');
    for(const side of [-1,1]){
      batch.box(0xb17d52,.034,2.45,.036,g.x+side*w*.5,1.225,front+.023,'metal');
      batch.box(0x4a5457,g.half-g.gap,2.45,.048,g.x+side*(g.half+g.gap)*.5,1.225,front+.017,'metal');
      batch.box(0xd6b880,.016,2.258,.012,g.x+side*(g.gap+.013),1.14,front+.043,'metal');
    }
    const button=g.x+(g.half+g.gap)*.5;
    batch.box(0x303a3e,2*g.half,.191,.05,g.x,2.355,front+.02,'metal');
    batch.box(0x1b292d,.092,.272,.024,button,.879,front+.051,'metal');
    for(const dy of [-1,1])batch.box(0xffce83,.047,.045,.012,button,.879+dy*.05,front+.067,'emit');
    batch.box(0x95876d,g.gap*2,.022,.07,g.x,.012,front+.027,'metal');
    batch.box(0x4b4c48,g.gap*2,.004,.011,g.x,.025,front+.027,'rough');
    batch.box(0x7cd9bb,2*g.gap,.006,.024,g.x,.018,front+.106,'emit');
  }
  /* =========================================================
     无缝电梯：轿厢 / 双开门 / 楼层数码牌
     ---------------------------------------------------------
     rig.group 放在 plan.elevator 的世界格中心，y 基准 0；
     主控在门关后按楼层实际标高调用 setCarY(y) 和 setLevel(n)，再开门。
     不弹加载层、不黑幕。
     ========================================================= */
  const SEG7 = {
    '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc',
    '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd',
    '-': 'g', ' ': ''
  };

  function drawSevenSeg(g, str, x0, y0, dw, dh, color){
    const t = Math.max(2, Math.round(dw * 0.16));
    const gap = Math.max(2, Math.round(dw * 0.10));
    const chars = String(str);
    for (let ci = 0; ci < chars.length; ci++){
      const ox = x0 + ci * (dw + gap);
      const seg = {
        a: [ox + t, y0, dw - 2 * t, t],
        b: [ox + dw - t, y0 + t, t, dh / 2 - t - gap / 2],
        c: [ox + dw - t, y0 + dh / 2 + gap / 2, t, dh / 2 - t - gap / 2],
        d: [ox + t, y0 + dh - t, dw - 2 * t, t],
        e: [ox, y0 + dh / 2 + gap / 2, t, dh / 2 - t - gap / 2],
        f: [ox, y0 + t, t, dh / 2 - t - gap / 2],
        g: [ox + t, y0 + dh / 2 - t / 2, dw - 2 * t, t]
      };
      const ch = chars[ci];
      if (ch === '1'){
        /* 1 画成一根通高竖条，小尺寸下不会被误读成两个点 */
        g.fillStyle = color;
        g.fillRect(ox + dw - t, y0 + t, t, dh - 2 * t);
        continue;
      }
      const on = SEG7[ch] || '';
      for (const k in seg){
        if (on.indexOf(k) < 0) continue;
        g.fillStyle = color;
        const s = seg[k];
        g.fillRect(s[0], s[1], s[2], s[3]);
      }
    }
  }

  function buildElevatorRig(scene,building,plan){
    ensureMats();
    const e = plan.elevator;
    const owned = { geos: [], texs: [], mats: [] };
    const group = new THREE.Group();
    group.name = 'ci3:elevator';
    group.position.set(e.x, 0, e.y);

    const shape=plan.lift;
    const {half,deep,wall,gap,inner}=shape,carH=plan.museum?2.53:2.45,carW=2*half,carD=2*deep;
    const frontZ=deep,doorZ=plan.museum?1.179:plan.policeStation?1.809:(shape.door-shape.z)*shape.face;
    if(shape.frame)group.rotation.y=LANDING3.worldYaw(shape,0);
    else if(shape.face<0)group.rotation.y=Math.PI;
    const batch=new Batch(),G=ensureGeo();
    batch.preview=true;
    // 地坎与室内地坪齐平，避免走进轿厢时脚底陷入踢脚板。
    batch.box(0x4e5757,carW,.067,carD,0,-.018,0,'metal');
    batch.box(0x917d64,inner*2-.024,.006,carD-.112,0,.017,-.005,'rough');
    batch.box(0x2e3739,carW,.058,carD,0,carH-.029,0,'metal');
    batch.box(0x6b7477,carW,carH,wall,0,carH/2,-deep+wall/2,'metal');
    for(const sign of [-1,1]){
      const x=sign*(half-wall*.5);
      batch.box(0x7c8586,wall,carH,carD,x,carH/2,0,'metal');
      batch.box(0x354445,.016,.111,carD-wall,sign*(inner-.008),.068,0,'metal');
      batch.box(0x4a5457,half-gap,carH,.043,sign*(half+gap)*.5,carH/2,deep-.031,'metal');
      batch.add(G.cyl,0xbda16d,'metal',sign*(inner-.046),.914,0,Math.PI/2,0,0,.024,carD-.24,.024);
      for(const k of [-1,0,1]){
        batch.box(0x515958,.008,2.3,.011,sign*inner,1.224,k*deep*.59,'metal');
      }
      batch.box(0xfff1d6,.031,2.038,.016,sign*(inner-.028),1.252,-deep+wall+.009,'emit');
    }
    const rear=-deep+wall;
    const warm=plan.tvTower||plan.policeStation||plan.museum||['hotel','apartment','lobby'].includes(plan.program);
    const lining=warm?0x965637:0x45616b,edge=warm?0xe0b369:0x9ab3b8;
    // 分缝与后壁显示器齐平。扶手支座均在轿厢内部，门轨和门扇保留原净空。
    for(const s of [-1,1]){
      batch.box(lining,inner*.34,2.19,.022,s*inner*.783,1.253,rear+.011,warm?'wood':'metal');
      batch.box(edge,.018,2.214,.03,s*inner*.61,1.253,rear+.015,'metal');
      batch.box(edge,.031,.036,.072,s*inner*.74,.899,rear+.036,'metal');
      for(const z of [-1,1])batch.box(edge,.062,.038,.032,s*(inner-.031),.9,z*deep*.65,'metal');
      batch.box(edge,.031,.005,1.67*deep,s*inner*.84,.022,0,'metal');
      batch.box(edge,1.71*inner,.005,.031,0,.022,s*deep*.836,'metal');
      batch.box(0x24323a,.179*inner,.02,1.3*deep,s*inner*.835,carH-.064,0,'metal');
      for(let i=-3;i<=3;i++)
        batch.box(edge,.148*inner,.018,.024,s*inner*.835,carH-.078,i*deep*.155,'metal');
    }
    for(const y of [1.41,1.65])batch.box(edge,.559,.019,.022,0,y,rear+.011,'metal');
    batch.box(0x25343a,inner*1.442,.029,deep*1.304,0,carH-.064,0,'metal');
    batch.box(0x354445,2*inner,.112,.014,0,.068,rear+.007,'metal');
    batch.add(G.cyl,0xbda16d,'metal',0,.914,rear+.051,0,0,Math.PI/2,.024,carW-.246,.024);
    for(const k of [-1,0,1])batch.box(0x4b5252,.009,2.28,.009,k*inner*.61,1.231,rear+.004,'metal');
    batch.box(0xffefd9,inner*1.37,.04,deep*1.22,0,carH-.067,0,'emit');
    batch.box(0x303a3e,carW,.191,.053,0,2.355,frontZ-.0305,'metal');
    batch.box(0x95876d,gap*2,.022,.076,0,.012,frontZ-.0355,'metal');
    batch.box(0x4b4c48,gap*2,.004,.011,0,.025,frontZ-.039,'rough');
    batch.model(AtelierModels.model('callPanel'),inner-.008,1.158,deep*.55,1,1,1,-Math.PI/2);
    batch.box(0xffcd85,.007,.016,.072,inner-.025,1.379,deep*.55,'emit');
    const carBody=finishBatch(batch,'ci3:elevator-body',owned);
    group.add(carBody);
    // 灯板随轿厢升降，光到轿厢地板为止。
    LIGHT3.bar(group,0,carH-.14,0,inner*1.37,0,1.24,null,null,carH+.24).color=0xffefd9;

    const doorMat=new THREE.MeshStandardMaterial({color:plan.museum?0x9f9f8e:plan.planningHall?0x779297:0x959d9e,roughness:.36,metalness:.59});
    if(plan.hospital){
      doorMat.color.setHex(0xdbebe9);
      doorMat.roughness=.74;
      doorMat.metalness=.015;
    }else SURFACE3.apply(doorMat,'metal',true);
    const seamMat=new THREE.MeshBasicMaterial({color:0x4b4841});
    owned.mats.push(doorMat,seamMat);
    const doorGeo=new THREE.BoxGeometry(1,1,1);
    owned.geos.push(doorGeo);
    const doorL=new THREE.Mesh(doorGeo,doorMat);
    const doorR=new THREE.Mesh(doorGeo,doorMat);
    for(const [i,leaf] of [doorL,doorR].entries()){
      leaf.scale.set(gap,plan.museum?2.457:plan.policeStation?2.451:2.24,plan.museum?.053:plan.policeStation?.054:.044);
      leaf.position.set((i*2-1)*gap/2,plan.museum?1.247:plan.policeStation?1.225:1.143,doorZ);
      if(plan.planningHall){
        leaf.scale.set(.715,2.34,.04);
        leaf.position.set((i*2-1)*.365,1.255,1.015);
      }
      leaf.name=i?'ci3:lift-right':'ci3:lift-left';
      const seam=new THREE.Mesh(doorGeo,seamMat);
      seam.scale.set(.013,1,1.07);seam.position.x=i?-.492:.492;
      leaf.add(seam);
      group.add(leaf);
    }

    /* 楼层数码牌：canvas 7 段数字 */
    const cv = inkCanvas(128, 40);
    const cx2 = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    const indMat = new THREE.MeshBasicMaterial({ map: tex, transparent: false, toneMapped: false });
    const indGeo = new THREE.PlaneGeometry(.514,.162);
    owned.texs.push(tex);
    owned.mats.push(indMat);
    owned.geos.push(indGeo);
    const indicator = new THREE.Mesh(indGeo, indMat);
    // 厅外数码牌使用楼面坐标，和轿内数码牌共用纹理。
    const face=LANDING3.world(shape,shape.x,shape.front+shape.face*.062);
    indicator.position.set(face.x,plan.museum?2.572:2.354,face.z);
    indicator.rotation.y=group.rotation.y;
    indicator.renderOrder = 6;
    const adjacent=indicator.clone(),innerDisplay=indicator.clone();
    innerDisplay.rotation.y=0;
    innerDisplay.position.set(0,1.53,rear+.01);
    group.add(innerDisplay);
    // 门楣已经标楼层，数码牌只保留在轿内。
    if(plan.planningHall||plan.hospital)indicator.visible=adjacent.visible=false;

    let level = 0;
    function paintLevel(){
      cx2.clearRect(0, 0, 128, 40);
      cx2.fillStyle = '#0b0d10';
      cx2.fillRect(0, 0, 128, 40);
      cx2.strokeStyle = '#3a3020';
      cx2.lineWidth = 2;
      cx2.strokeRect(1, 1, 126, 38);
      const txt = String(Math.max(1, Math.min(99, Math.round(level)+1)));
      if(plan.directoryLabels){
        cx2.fillStyle='#ffb45e';cx2.font='bold 30px sans-serif';
        cx2.fillText(plan.directoryLabels[level]||'',24,31);
      }else drawSevenSeg(cx2, txt, txt.length > 1 ? 12 : 32, 6, 32, 28, '#ffb45e');
      /* 方向小三角 */
      cx2.fillStyle = '#59e0c0';
      cx2.beginPath();
      cx2.moveTo(105, 13); cx2.lineTo(113, 13); cx2.lineTo(109, 6);
      cx2.closePath(); cx2.fill();
      cx2.fillStyle = '#7a5a3a';
      cx2.beginPath();
      cx2.moveTo(105, 27); cx2.lineTo(113, 27); cx2.lineTo(109, 34);
      cx2.closePath(); cx2.fill();
      tex.needsUpdate = true;
    }
    paintLevel();

    let doorTarget = 0, doorK = 0;
    function applyDoor(){
      const p=LANDING3.panels(shape,doorK);
      const half=plan.museum?.426*(1+doorK):p.center;
      doorL.scale.x=doorR.scale.x=plan.museum?.837*(1-doorK):plan.planningHall?p.width*(.715/.73):p.width;
      doorL.position.x=-half;doorR.position.x=half;
      doorL.visible=doorR.visible=doorK<1;
    }
    applyDoor();

    let t = 0, disposed = false;
    const rig = {
      group: group,
      car: carBody,wing:shape.wing,
      doors: [doorL, doorR],
      indicator: indicator,
      showLanding(room){
        room.add(indicator);
      },
      previewLanding(room){
        adjacent.removeFromParent();
        if(room)room.add(adjacent);
      },
      setDoor: function(v, snap){
        doorTarget = clamp(v, 0, 1);
        if (snap){ doorK = doorTarget; applyDoor(); }
      },
      setCarY: function(y){
        group.position.y = y;
      },
      setLevel: function(n){
        level = n;
        rig.level = level;
        paintLevel();
      },
      update: function(dt){
        if (disposed) return;
        t += dt;
        doorK += (doorTarget - doorK) * Math.min(1, dt * 8.5);
        if (Math.abs(doorTarget - doorK) < 0.001) doorK = doorTarget;
        applyDoor();
        /* 顶灯轻呼吸 + 门缝/数码牌不闪 */
        carBody.userData.flicker = 0.98 + 0.02 * Math.sin(t * 4.2);
      },
      getDoor: function(){ return doorK; },
      dispose: function(){
        if (disposed) return;
        disposed = true;
        indicator.removeFromParent();
        adjacent.removeFromParent();
        group.removeFromParent();
        release(owned);
      }
    };
    rig.level = level;
    scene.add(group);
    return rig;
  }
  return {buildLiftShaft,buildElevatorRig};
}
