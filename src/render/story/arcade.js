const ArcadeStage = (() => {
  'use strict';
  const PI=Math.PI;
  function tea(spot,gy,beforeBreak){
    const g=new THREE.Group();
    g.name='story:ch2_tea_booth';
    g.position.set(spot.x,gy,spot.z);
    const {parts,box,cyl}=RIG.partList(10);
    // 醒目的红金直播地毯舞台区
    box(0xa62632,-0.65,0.015,0,2.55,0.025,3.35);
    box(0xffcb38,-0.65,0.018,-1.64,2.55,0.028,0.08);
    box(0xffcb38,-0.65,0.018,1.64,2.55,0.028,0.08);
    // 亮色应急辟谣直播桌 + 专业大麦克风 + 免费榴莲/香蕉/汽水赠品筐
    box(0xd93030,-0.15,0.40,0,0.68,0.76,1.82);
    box(0xfff7e2,-0.15,0.80,0,0.74,0.06,1.88);
    box(0xffcb38,-0.50,0.52,0,0.04,0.24,1.56);
    cyl(0x1f2429,-0.26,0.96,0,0.025,0.30);     // 桌面电容麦支架
    cyl(0x2a323c,-0.26,1.14,0,0.06,0.12);      // 话筒防喷海绵
    box(0x9a6b3b,-0.15,0.93,0.56,0.46,0.24,0.48);
    cyl(0xffe047,-0.23,1.08,0.50,0.08,0.14);   // 香蕉
    cyl(0x88b83c,-0.07,1.09,0.62,0.10,0.16);    // 榴莲
    cyl(0x3ab8e8,-0.15,0.98,-0.56,0.07,0.20);   // 汽水罐
    // 直播间背后高挑龙门桁架 + 顶部横梁（架高到人物头顶上方，前后面看都绝不遮挡主播！）
    for(const sz of [-1.50,1.50])box(0x252d36,0.72,1.62,sz,0.12,3.24,0.12);
    box(0x252d36,0.72,3.20,0,0.16,0.16,3.16);
    // 两组高大三脚架专业直播机位 + 双侧柔光灯架
    for(const [lx,lz] of [[-1.35,-0.95],[-1.35,0.95]]){
      cyl(0x1f252c,lx,0.82,lz,0.035,1.64);
      box(0x1a1f26,lx,1.66,lz,0.16,0.44,0.44);
    }
    cyl(0x1f252c,-1.45,0.72,0.0,0.04,1.44);    // 主机位三脚架
    box(0x14181e,-1.42,1.46,0.0,0.24,0.18,0.16);// 专业摄像机机身
    cyl(0x323c48,-1.28,1.46,0.0,0.06,0.16);     // 摄像机镜头
    const m=RIG.meshOf(parts,RIG.matBody());
    g.add(m);

    // 自发光双环形补光灯（纯白亮环，隔一条街就能一眼认出是网红直播间！）
    const ringMat=new THREE.MeshBasicMaterial({color:0xfffef4,side:THREE.DoubleSide});
    for(const [lx,lz] of [[-1.26,-0.95],[-1.26,0.95],[-1.34,0.0]]){
      const ring=new THREE.Mesh(new THREE.RingGeometry(0.18,0.28,20),ringMat);
      ring.rotation.y=PI/2;
      ring.position.set(lx,lz===0?1.66:1.68,lz);
      g.add(ring);
    }

    // 背后高位自发光《● LIVE 紧急辟谣直播间》高清双面横幅（PlaneGeometry 保证文字绝对正立，1024×512 + sRGB + Mipmaps 清晰锐利，下沿抬高至 y=1.82 绝不遮挡主播！）
    const cv=inkCanvas(1024,512);
    const ctx=cv.getContext('2d');
    ctx.fillStyle='#102a3d';ctx.fillRect(0,0,1024,512);
    ctx.fillStyle='#d42222';ctx.fillRect(0,0,1024,158);
    ctx.fillStyle='#ffcf3d';ctx.fillRect(0,158,1024,16);
    ctx.fillStyle='#ffffff';
    ctx.beginPath();ctx.arc(108,79,24,0,PI*2);ctx.fill();
    ctx.font='900 76px sans-serif';ctx.textAlign='left';ctx.textBaseline='middle';
    ctx.fillStyle='#5c0808';ctx.fillText('LIVE  紧急辟谣直播间',156,86);
    ctx.fillStyle='#ffffff';ctx.fillText('LIVE  紧急辟谣直播间',152,82);
    ctx.textAlign='center';
    ctx.font='900 96px sans-serif';
    ctx.fillStyle='#06141f';ctx.fillText('潮湾连续七年零鼠患',515,296);
    ctx.fillStyle='#fffcf2';ctx.fillText('潮湾连续七年零鼠患',512,292);
    ctx.font='800 54px sans-serif';
    ctx.fillStyle='#06141f';ctx.fillText('现场免费试吃 · 绝无鼠患',514,424);
    ctx.fillStyle='#ffdc5e';ctx.fillText('现场免费试吃 · 绝无鼠患',512,421);
    const signMat=StoryProps.placard(cv);
    // 黑色金属背板 + 前后双面正立 PlaneGeometry 高清画面（抬高到 y=2.48，绝不旋转90度发糊、也不遮挡主播！）
    const backPlate=new THREE.Mesh(RIG.boxG(0.10,1.38,2.98),new THREE.MeshLambertMaterial({color:0x1b232b}));
    backPlate.position.set(0.72,2.48,0);
    g.add(backPlate);
    const frontSign=new THREE.Mesh(new THREE.PlaneGeometry(2.90,1.32),signMat);
    frontSign.rotation.y=-PI/2;
    frontSign.position.set(0.66,2.48,0);
    g.add(frontSign);
    const rearSign=new THREE.Mesh(new THREE.PlaneGeometry(2.90,1.32),signMat);
    rearSign.rotation.y=PI/2;
    rearSign.position.set(0.78,2.48,0);
    g.add(rearSign);

    // 顶部巨大闪烁红球 ON AIR 直播提示灯
    const teaLed=new THREE.Mesh(RIG.sphG(0.20,10,8),new THREE.MeshBasicMaterial({color:0xff2424}));
    teaLed.position.set(0.72,3.44,0.0);
    g.add(teaLed);

    // 可扑倒的「全是P图 · 紧急辟谣直播」立牌
    const bp=[];
    RIG.addPart(bp,RIG.boxG(0.08,1.26,0.92),0x163d59,0,0.64,0);
    RIG.addPart(bp,RIG.boxG(0.04,1.04,0.80),0xfff5db,-0.04,0.66,0);
    RIG.addPart(bp,RIG.boxG(0.04,0.24,0.74),0xc93b3b,-0.05,0.96,0);
    const teaBoard=RIG.meshOf(bp,RIG.matBody());
    teaBoard.position.set(0.05,0,-1.18);
    teaBoard.castShadow=true;
    g.add(teaBoard);

    R3.add(g);
    g.updateMatrixWorld(true);
    CITYPARTS.registerGroup(g,{type:'booth',scope:'street',beforeBreak});
    return {teaRoot:g,teaBoard,teaLed};
  }
  function cinema(spot,gy){
    const g=new THREE.Group();
    g.name='story:ch2_starlight_entry';
    g.position.set(spot.x,gy,spot.z);
    const {parts,box,cyl}=RIG.partList(10);
    // 通往星光影城玻璃正门 (z=98) 的写实红毯 + 镀金礼宾隔离柱
    box(0x9e2431,0,0.015,-0.55,1.85,0.025,2.55);
    box(0xd9a838,-0.88,0.018,-0.55,0.08,0.028,2.55);
    box(0xd9a838,0.88,0.018,-0.55,0.08,0.028,2.55);
    for(const sx of [-1.05,1.05])for(const sz of [-1.55,-0.35]){
      cyl(0xd9a838,sx,0.44,sz,0.04,0.88);
      cyl(0x2a2420,sx,0.04,sz,0.14,0.08);
    }
    // 门边红白爆米花推车 + 洒落进门口的爆米花碎粒
    box(0xc93b3b,-2.1,0.50,-0.6,0.86,0.98,0.62);
    box(0xfff1a8,-2.1,1.10,-0.6,0.72,0.22,0.50);
    for(let i=0;i<6;i++){
      box(0xfff0a4,-1.4+i*0.26,0.04,-0.5+i*0.18,0.10,0.06,0.10);
    }
    const m=RIG.meshOf(parts,RIG.matBody());
    g.add(m);
    R3.add(g);
    return g;
  }

  return {tea, cinema};
})();
