const rainbowBands=['#ed4877','#ff9741','#ffe84d','#69e777','#45d7ed','#7386ff','#cd68ff'];
// 污迹的材质、形状和附着动画。
const StainModel = (() => {
  'use strict';
  const {TAU3, V3, addPart, clamp, cylG, makeModel, matBody, matGloss, matGlow, meshOf, num, shadeHex,
    sphG}=RIG;
  // 湿、半干和干痕共用材质，老化只改缩放和材质引用，不重复造网格。
  const stainFinishes=[];
  function stainFinish(stage){
    if(stainFinishes[stage])return stainFinishes[stage];
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,
      color:[0xffffff,0xd4cec2,0x968e83][stage],roughness:[.44,.77,.98][stage]});
    mat.__keep=true;
    SURFACE3.apply(mat,'matte',true);
    return stainFinishes[stage]=mat;
  }
  function updateStain(mesh,p,R){
    const fresh=clamp(num(p.fresh,1),0,1);
    const dry=p.grip<=0||p.flat||(!fresh&&!p.onTrack);
    const scale=poopRadius3(p)/R;
    const smear=clamp(num(p.smear,0),0,1);
    const height=dry?.13:(.62+.38*fresh)*(1-.47*smear);
    mesh.scale.set(scale,height*scale,scale*(p.trail&&!p.pellet?TRAIL_WIDTH:1));
    mesh.material=stainFinish(dry?2:fresh<.45?1:0);
    return dry?0:fresh;
  }

  // 老城碎屑与污迹共用拾取、淘汰和楼层定位，显示只复用少量预烘焙的断片组合。
  const chipGroups=new Map();
  let chipFinish;
  function chipModel(p,R){
    const style=p.chips||'stone',burnt=!!p.burnt,seed=p.seed||0;
    const variation=Math.floor(seed*3/TAU3)%3,key=style+':'+variation+':'+Number(burnt);
    if(!chipGroups.has(key)){
      const parts=[];
      const chip=(i,x,z,len,angle)=>{
        const look=FixtureChips.look(style,i+variation,burnt);
        const geo=FixtureChips.geometry(look.surface);
        if(!geo.boundingBox)geo.computeBoundingBox();
        const s=len/look.scale[0];
        const thickness=look.scale[1]*s,depth=look.scale[2]*s;
        let color=look.color[(variation+3*i)%look.color.length];
        if(burnt&&i===2)color=0x342c28;
        addPart(parts,geo,color,x,.012-geo.boundingBox.min.y*thickness,z,
          0,angle,0,len,thickness,depth);
        parts.at(-1).finish=SURFACE3.codes[look.surface];
      };
      const sign=variation===1?-1:1;
      chip(0,-.11,-.07,1.08-variation*.14,sign*.12);
      chip(1,.23,.44,.54+variation*.052,-.72*sign);
      chip(2,.38,-.49,.34+variation*.046,1.27+variation*.55);
      if(variation!==1)chip(3,-.62,.35,.31,-.46);
      const near=RIG.bake(parts),far=RIG.bake(parts.slice(0,1));
      near.__keep=far.__keep=near.__shared=far.__shared=true;
      near.lods=[{pixels:24,geometry:near},{pixels:0,geometry:far}];
      chipGroups.set(key,near);
    }
    if(!chipFinish){
      chipFinish=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87}),
        'mixedProp',true);
      chipFinish.__keep=true;
    }
    const root=new THREE.Group(),m=new THREE.Mesh(chipGroups.get(key),chipFinish);
    m.name='oldtown:chips:'+style;m.receiveShadow=true;
    m.rotation.y=seed;
    m.scale.setScalar(R*(.74+.045*(p.r||6)));
    root.add(m);
    return makeModel(root,()=>{});
  }

  function createPoop(p){
    const poo = p || {};
    const type = poo.type || poo.kind || (poo.debris ? 'debris' : 'normal');
    const def = POO[type] || POO.normal;
    const rainbow=type==='rainbow',band=poo.band||0;
    const darkC = poo.pigeon?'#75644c':rainbow?rainbowBands[band]:def.dark;
    const lightC = poo.pigeon?'#fffbe8':rainbow?rainbowBands[(band+1)%7]:def.light;
    const runny = clamp(num(poo.runny, 0), 0, 1);
    const smear = clamp(num(poo.smear, 0), 0, 1);
    const R = poopRadius3(poo);
    const flat = !!poo.flat || smear > .7;
    const debris = !!poo.debris || type === 'debris';

    if(debris)return chipModel(poo,R);
    const root = new THREE.Group();
    const parts = [];

    // 滴漏：有机不规则的湿润粘稠液滴 + 立体饱满滴丘 + 周围飞溅微滴 + 湿亮高光。
    if(poo.drip){
      const seed=poo.seed||0;
      const move=!!poo.moving;
      const sx=move?1.22:1.06, sz=move?.84:.96;
      const rimC=shadeHex(darkC,.70);
      const midC=shadeHex(darkC,1.16);
      const topC=shadeHex(lightC,.92);
      const sheenC=shadeHex(lightC,1.32);

      // 不规则贴地湿边，避免僵硬圆饼感
      addPart(parts,cylG(R*.82,R*.92,.007,11),rimC,0,.0035,0,0,0,0,sx,1,sz);
      for(let i=0;i<3;i++){
        const a=seed*1.3+i*(TAU3/3)+.4;
        const rad=R*(.44+.12*Math.sin(seed*3+i*2.1));
        const ox=Math.cos(a)*R*.36*sx, oz=Math.sin(a)*R*.32*sz;
        addPart(parts,sphG(1,7,4),shadeHex(darkC,.82),ox,.012,oz,0,a,0,rad*1.08,.010,rad*.80);
      }

      // 饱满粘稠的液滴主体 + 偏心小软尖
      const h1=R*.34, h2=R*.20;
      addPart(parts,sphG(1,10,6),darkC,0,h1*.90+.004,0,0,seed*.5,0,R*.78*sx,h1,R*.72*sz);
      const dx=Math.cos(seed)*R*.10, dz=Math.sin(seed)*R*.08;
      addPart(parts,sphG(1,8,5),midC,dx,h1*1.48+h2*.38,dz,0,seed+1.1,0,R*.46*sx,h2,R*.42*sz);
      addPart(parts,sphG(1,7,4),topC,dx*.5-R*.035,h1*1.72+h2*.88,dz*.5+R*.025,0,seed+2,0,R*.23,R*.115,R*.20);

      // 周围飞溅的 3~4 颗微小液滴（行进时偏向身后拖曳）
      const drops=3+(Math.abs(Math.floor(seed*10))%2);
      const sheenParts=[];
      addPart(sheenParts,sphG(1,7,4),sheenC,dx-R*.16,h1*1.65+h2*.68,dz+R*.12,0,seed*.4,0,R*.22,R*.05,R*.12);
      for(let i=0;i<drops;i++){
        const ang=move
          ? Math.PI+(i-(drops-1)*.5)*.58+Math.sin(seed*4+i*1.9)*.20
          : seed+i*(TAU3/drops)+.6+Math.sin(seed*2+i)*.26;
        const dist=R*(.96+.28*((Math.sin(seed*5+i*2.7)+1)*.5));
        const dr=R*(.15+.11*((Math.cos(seed*3+i*1.7)+1)*.5));
        const dh=dr*(.34+.10*(i%2));
        const px=Math.cos(ang)*dist, pz=Math.sin(ang)*dist;
        const dc=rainbow?rainbowBands[(band+i+1)%7]:(i%2?midC:darkC);
        addPart(parts,sphG(1,7,4),rimC,px,.006,pz,0,ang,0,dr*1.12,.005,dr*.92);
        addPart(parts,sphG(1,7,4),dc,px,dh*.90+.004,pz,0,ang,0,dr*(move?1.15:1),dh,dr*.92);
        if(i===0){
          addPart(sheenParts,sphG(1,6,3),sheenC,px-dr*.18,dh*1.58+.004,pz+dr*.14,0,ang,0,dr*.34,dh*.22,dr*.20);
        }
      }

      const m=meshOf(parts,stainFinish(0));
      m.castShadow=true;
      m.rotation.y=-(poo.dripAngle??poo.seed??0);
      root.add(m);
      const sheen=meshOf(sheenParts,matGloss());
      sheen.castShadow=false;
      sheen.rotation.y=m.rotation.y;
      root.add(sheen);
      let beacon;
      if(def.glow){
        const beads=[];
        for(const side of [-1,1])
          addPart(beads,sphG(.03,6,4),lightC,0,.034,side*R*.52);
        beacon=meshOf(beads,matGlow());beacon.rotation.y=m.rotation.y;
        beacon.castShadow=false;root.add(beacon);
      }
      return makeModel(root,function(o){
        const cur=o||poo;
        const fresh=updateStain(m,cur,R);
        const life=num(cur.life,1);
        if(life<.20){
          const u=life/.20;
          const plop=Math.cos(u*Math.PI*1.5)*(1-u)*.24;
          m.scale.x*=1+plop;
          m.scale.z*=1+plop;
          m.scale.y*=Math.max(.55,1-plop*1.3);
        }
        sheen.scale.copy(m.scale);
        sheen.visible=fresh>.35;
        if(beacon){
          beacon.scale.setScalar(poopRadius3(cur)/R);
          beacon.visible=fresh>0 && (rainbow || DAY3.view.night>.15);
        }
      });
    }

    // 连喷沿行进方向铺成窄条，金丝熊留下独立小球。每个点只用一个轻量网格。
    if(poo.trail||poo.pellet){
      const pellet=!!poo.pellet;
      const h=R*(pellet?.58:.115);
      addPart(parts,sphG(1,9,5),darkC,0,h+.004,0,0,0,0,R,h,R*(pellet?.88:1));
      addPart(parts,sphG(1,6,4),lightC,-R*.22,h*1.89,R*.16,0,0,0,R*.3,h*.16,R*.15);
      const m=meshOf(parts,stainFinish(0));
      m.castShadow=pellet;
      m.rotation.y=-(poo.trailAngle??poo.seed??0);
      root.add(m);
      let beacon;
      if(def.glow){
        const beads=[];
        for(const side of [-1,1])
          addPart(beads,sphG(.032,6,4),lightC,0,.036,side*R*.54);
        beacon=meshOf(beads,matGlow());beacon.rotation.y=m.rotation.y;
        beacon.castShadow=false;root.add(beacon);
      }
      return makeModel(root,function(o){
        const fresh=updateStain(m,o||poo,R);
        if(beacon)beacon.visible=fresh>0 && (rainbow || DAY3.view.night>.15);
      });
    }

    /* 贴地污渍：不规则的几块扁球，别做成一块圆盘 */
    addPart(parts, cylG(R * 0.82, R * 0.88, 0.008, 12), shadeHex(darkC, 0.60), 0, 0.004, 0);
    const lobes = flat ? 6 : 4;
    for (let i = 0; i < lobes; i++){
      const a = (poo.seed || 0) + i * (TAU3 / lobes) + 0.35;
      const rad = R * (0.72 + 0.18 * Math.sin((poo.seed || 0) * 2 + i * 1.7));
      addPart(parts, sphG(1, 7, 4), shadeHex(darkC, 0.80),
        Math.cos(a) * rad * 0.58, 0.012,
        Math.sin(a) * rad * 0.42,
        0, a, 0,
        rad * 0.62, 0.012, rad * 0.46);
    }

    /* 主体：宽高与体积随力度成正比增长；稀奶类偏摊开，常规与蓄力保留饱满立体堆叠 */
    const liquidType = type === 'milk' || type === 'chilmilk' || type === 'glowmilk' || type === 'latte';
    const hMul = (flat ? 0.34 : 1) * (0.82 + runny * 0.28 - smear * 0.24);
    const wK = 1 + runny * 0.18 + smear * 0.15;
    if (flat || (liquidType && runny > 0.65)){
      /* 踩扁或极稀奶类：宽摊基底 + 中央隆起 */
      const r1 = R * 0.17 * hMul, r2 = R * 0.14 * hMul, r3 = R * 0.10 * hMul;
      addPart(parts, sphG(1, 10, 6), darkC, 0, r1 + 0.004, 0, 0, (poo.seed || 0), 0, R * 0.88, r1, R * 0.72);
      addPart(parts, sphG(1, 9, 6), shadeHex(darkC, 1.14), R * 0.14, r1 * 1.85 + r2 * 0.45, -R * 0.09, 0, (poo.seed || 0) + 1, 0, R * 0.56, r2, R * 0.48);
      addPart(parts, sphG(1, 8, 5), shadeHex(lightC, 0.90), -R * 0.08, r1 * 1.85 + r2 * 1.15 + r3 * 0.4, R * 0.07, 0, (poo.seed || 0) + 2, 0, R * 0.32, r3, R * 0.28);
    } else {
      const tiers = [
        { r: 0.64, sy: 0.50, dx: 0.00, dz: 0.00, c: darkC },
        { r: 0.50, sy: 0.48, dx: 0.12, dz: -0.05, c: shadeHex(darkC, 1.16) },
        { r: 0.36, sy: 0.52, dx: -0.03, dz: 0.08, c: shadeHex(lightC, 0.82) },
        { r: 0.22, sy: 0.58, dx: 0.10, dz: 0.00, c: shadeHex(lightC, 0.94) },
        { r: 0.11, sy: 0.62, dx: -0.02, dz: -0.04, c: lightC }
      ];
      let base = 0.004;
      for (let i = 0; i < tiers.length; i++){
        const tr = tiers[i];
        const ry = R * tr.sy * 0.24 * hMul + 0.0015;
        const cy = base + ry;
        addPart(parts, sphG(1, 10, 6), rainbow?rainbowBands[i]:tr.c,
          tr.dx * R, cy, (tr.dz + Math.sin((poo.seed || 0) + i) * 0.06) * R,
          0, (poo.seed || 0) * 0.7 + i * 0.8, 0,
          R * tr.r * wK, ry, R * tr.r * 0.84 * wK);
        base = cy + ry * 0.30;
      }
    }
    if (!flat && runny > 0.55){
      const spCount = runny >= 0.9 ? 5 : 3;
      for (let i = 0; i < spCount; i++){
        const a = (poo.seed || 0) * 1.7 + i * (TAU3 / spCount) + 0.25;
        const dist = R * (0.98 + 0.26 * ((Math.sin((poo.seed || 0) * 3 + i * 2.3) + 1) * 0.5));
        const sr = R * (0.10 + 0.06 * runny) * (0.8 + 0.35 * (i % 2));
        const sh = sr * 0.30;
        addPart(parts, sphG(1, 6, 4), i % 2 ? shadeHex(darkC, 1.12) : darkC,
          Math.cos(a) * dist, sh * 0.8 + 0.004, Math.sin(a) * dist,
          0, a, 0, sr * 1.12, sh, sr * 0.9);
      }
    }
    const m = meshOf(parts, stainFinish(0));
    root.add(m);
    const bubbles=[];
    if(type==='soda'||type==='durian'){
      const fizz=type==='soda';
      for(let i=0;i<(fizz?6:3);i++){
        const bits=[];
        if(fizz){
          addPart(bits,sphG(.034,9,6),lightC);
          addPart(bits,sphG(.013,6,4),'#ffffff',.012,.022,.015);
        }else{
          const curl=Array.from({length:11},(_,j)=>new V3(.043*Math.sin(j*.67),j*.024,0));
          addPart(bits,FORM3.tube(curl,.011,5),'#a7c646');
        }
        const bubble=meshOf(bits,matGloss());
        bubble.castShadow=false;root.add(bubble);bubbles.push(bubble);
      }
    }

    /* 荧光 / 热气 */
    const isGlow = !!def.glow || type === 'glow' || type === 'glowmilk';
    let glowSp = null, glowCore = null, hotSp = null;
    if (isGlow){
      glowSp = glowSprite(0x59e0c0, R * 3.2, .30);
      glowSp.position.y = R * 0.28;
      root.add(glowSp);
      glowCore = glowSprite(0x9fffd8, R * 1.0, .60);
      glowCore.position.y = R * 0.42;
      root.add(glowCore);
    }

    const steam = [];
    const steamGroup = new THREE.Group();
    for (let i = 0; i < 5; i++){
      const sp = glowSprite(0xfff2da, 0.16 + R * 0.45, .30);
      sp.material.blending = THREE.AdditiveBlending;
      sp.material.color = new THREE.Color(0xffe2c0);
      sp.position.set((i % 2 ? 1 : -1) * R * 0.30, 0.12, (i % 3 - 1) * R * 0.2);
      steamGroup.add(sp);
      steam.push(sp);
    }
    steamGroup.visible = false;
    steamGroup.renderOrder = 3;
    root.add(steamGroup);

    if (num(poo.fresh, 1) > 0.4){
      hotSp = glowSprite(0xffc886, R * 2.2, .30);
      hotSp.position.y = R * 0.30;
      root.add(hotSp);
    }

    let t = Math.random() * 10;

    function update(o, dt){
      dt = Math.min(0.06, num(dt, 0.016));
      t += dt;
      o = o || {};
      const freshness=updateStain(m,o,R);
      for(let i=0;i<bubbles.length;i++){
        const b=bubbles[i],u=(t*(type==='soda'?1.75:.7)+i*.39)%1;
        b.visible=!!freshness && !o.popped;
        const a=i*2.4,spread=type==='soda'?R*.66:R*(.5+u*2);
        b.position.set(Math.cos(a)*spread,.075+.38*u,Math.sin(a)*spread);
        b.scale.setScalar(Math.sin(Math.PI*u)*(type==='soda'?1.5:1));
        b.rotation.y=t+i;
      }
      const hotK = o.hot && freshness ? clamp(1 - num(o.life, 0) / 2.2, 0, 1) : 0;
      steamGroup.visible = hotK > 0.02;
      if (hotK > 0.02){
        for (let i = 0; i < steam.length; i++){
          const sp = steam[i];
          const ph = (t * 0.36 + i * 0.19) % 1;
          sp.position.y = 0.10 + ph * (0.32 + R * 0.42);
          sp.position.x = (i % 2 ? 1 : -1) * R * (0.12 + ph * 0.28) + Math.sin(t * 1.2 + i) * R * 0.08;
          sp.position.z = ((i % 3) - 1) * R * 0.13 + Math.cos(t * 1.1 + i) * R * 0.08;
          sp.material.opacity = hotK * (1 - ph * 0.45) * .60;
          sp.scale.setScalar(0.16 + R * (0.34 + ph * 0.55));
        }
        if (hotSp) hotSp.material.opacity = hotK * .34;
      }
      if (hotSp) hotSp.visible = hotK > 0.02;
      if (glowSp){
        glowSp.visible=glowCore.visible=freshness>0;
        const g = .28 + Math.sin(t * 2.2 + (o.seed || 0)) * .08;
        glowSp.material.opacity = g*freshness;
        glowSp.scale.setScalar(R * 3.2 + Math.sin(t * 2.2) * R * 0.30);
        if (glowCore){
          glowCore.material.opacity = (.46 + Math.sin(t * 3.1 + (o.seed || 0)) * .12)*freshness;
          glowCore.scale.setScalar(R * (1.0 + Math.sin(t * 3.1) * .10));
        }
      }
    }

    return makeModel(root, update);
  }

  return {createPoop};
})();
