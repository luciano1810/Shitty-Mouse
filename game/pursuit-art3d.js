/* 追兵共用行人骨架。所有预警和道具在追兵局部坐标动画，+Z 是正前方。
   攻击范围、落点、动作进度都读模拟层，不另起计时器。 */
const PURSUIT_ART = (function(){
  'use strict';
  const { addPart, addSeg, boxG, cylG, sphG, torusG, meshOf, matBody, matGlow,
          V3, clamp, num, TAU3 } = RIG;
  const PI = Math.PI;
  const looks = {
    broom: { top:'shirt', apron:true, shirt:'#ff9244', pants:'#6d465b', shoe:'#e54a39',
             hairStyle:'bun', hair:'#663832', skin:'#f3b287', girth:1.16 },
    vacuum: { top:'reflective', shirt:'#12c8cb', pants:'#27658a', mask:true,
              hatKind:'cap', hat:'#29ebe1', hairStyle:'ponytail', scale:.97 },
    thrower: { top:'floral', shirt:'#f95681', pants:'#724676', hatKind:'beanie', hat:'#ffb855',
               hairStyle:'buzz', beard:'full', skin:'#c98868', girth:1.33, scale:1.04 },
    agent: { top:'suit', shirt:'#4164b2', pants:'#203867', glasses:true, hair:'#2a2127',
             prop:'briefcase', hand:'left', bagColor:'#e9963e', scale:1.04 },
    army: { top:'uniform', shirt:'#859557', pants:'#455f42', hatKind:'helmet', hat:'#a4b670',
            hairStyle:'buzz', glasses:true, glassesKind:'sun', girth:1.24, scale:1.08 }
  };

  function ease(v){
    const t = clamp(v, 0, 1);
    return t*t*(3 - 2*t);
  }

  /* 单张贴地平面。虚线以内为作用范围，细线由中心扫向边界，到边即生效。
     扇形夹角和半径随当次攻击变化；吸尘器启动后改成向内流动的弧线。 */
  function warning(role){
    const uniforms = {
      phase: {value:0}, progress: {value:0}, halfArc: {value:PI},
      suction: {value:role === 'vacuum' ? 1 : 0}
    };
    const material = new THREE.ShaderMaterial({
      uniforms, transparent:true, depthWrite:false,
      vertexShader:`
        varying vec2 p;
        void main(){
          p = vec2(position.x, -position.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }
      `,
      fragmentShader:`
        varying vec2 p;
        uniform float phase, progress, halfArc, suction;
        void main(){
          float r = length(p);
          float angle = atan(p.x, p.y + .000001);
          float side = halfArc - abs(angle);
          if (r > 1. || side < 0.) discard;
          float arc = smoothstep(.945, .975, r);
          float tics = step(.44, fract(16. * angle / 6.283185));
          float rim = max(arc, tics * smoothstep(.86, .89, r) * .7);
          if (halfArc < 3.14){
            rim = max(rim, 1. - smoothstep(.006, .018, side * r));
          } else {
            rim = max(rim, (1. - smoothstep(.01, .04, abs(abs(p.x) - abs(p.y)))) *
                      (1. - smoothstep(.16, .22, r)));
          }
          float band = 1. - smoothstep(.018, .052, abs(progress - r));
          if (phase > .5 && suction > .5){
            band = 1. - smoothstep(.02, .14, abs(fract(r * 3. + progress * 5.) - .5));
          }
          vec3 col = mix(vec3(1., .52, .12), vec3(1., .15, .18), max(progress, phase));
          if (suction > .5) col = vec3(.1, .85, 1.);
          float alpha = .12 + .12 * progress + .5 * band + .7 * rim;
          if (phase > .5) alpha *= 1. - progress * .75;
          gl_FragColor = vec4(mix(col, vec3(1., .97, .84), band * .7), min(.94, alpha));
        }
      `
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2,2), material);
    mesh.name = 'pursuit-warning';
    mesh.rotation.x = -PI/2;
    mesh.renderOrder = 6;
    mesh.visible = false;
    return mesh;
  }

  /* 右手掌到工具端头的伸缩杆。按 -Y 轴建模，手掌处为 0，端头为 -1。 */
  function pole(role){
    const p = [], vac = role === 'vacuum';
    const width = vac ? .038 : .022;
    addPart(p, cylG(width,width,1.23,8),role === 'broom' ? '#f6bc75' : '#c6e2ed',0,-.385,0);
    addPart(p, cylG(width*1.3,width*1.3,.23,8),'#423541',0,.036,0);
    if (vac){
      // 立式吸尘器的集尘筒、蓝色滤芯和侧面提手。
      addPart(p,cylG(.119,.093,.28,10),'#35d9db',0,-.25,0);
      addPart(p,cylG(.132,.127,.085,10),'#276285',0,-.13,0);
      addPart(p,cylG(.082,.05,.1,10),'#253c57',0,-.44,0);
      for (const y of [-.16,-.37]) addPart(p,cylG(.125,.121,.025,10),'#ffdf68',0,y,0);
      addPart(p,boxG(.055,.26,.065),'#1c4564',.144,-.025,0);
      for (const y of [.09,-.13]) addPart(p,boxG(.145,.044,.064),'#1c4564',.075,y,0);
    } else {
      addPart(p,cylG(.033,.033,.054,8),'#ff6752',0,.18,0);
      addPart(p,cylG(.032,.032,.065,8),'#445264',0,-.9,0);
    }
    return meshOf(p,matBody());
  }

  function brush(){
    const p = [];
    for (let i=-5; i<=5; i++){
      // 扇形稻草束，头部聚拢，末端留参差的刷毛。
      addSeg(p,new V3(.012*i,.06,0),new V3(.047*i,-.216+.025*(i%2),.04),
             .025,.038,i%2 ? '#ffbd38' : '#ffe380',5);
    }
    addPart(p,boxG(.247,.06,.112),'#b83d36',0,-.008,.008);
    addPart(p,boxG(.27,.026,.117),'#ff7045',0,-.05,.015);
    addPart(p,cylG(.048,.067,.09,8),'#c44932',0,.085,0);
    return meshOf(p,matBody());
  }

  function nozzle(){
    const p = [];
    addPart(p,boxG(.52,.08,.18),'#263e58',0,-.027,0);
    addPart(p,boxG(.44,.062,.142),'#2bdfd5',0,.025,-.014);
    addPart(p,boxG(.43,.035,.036),'#efefcb',0,-.024,.092);
    addPart(p,cylG(.064,.064,.16,8),'#62a9c6',0,.08,-.04,-.62);
    for (const s of [-1,1]) addPart(p,cylG(.048,.048,.042,8),'#304661',s*.222,-.032,-.06,0,0,PI/2);
    return meshOf(p,matBody());
  }

  function flowerPot(){
    const p = [];
    addPart(p,cylG(.217,.156,.26,12),'#dd5634',0,0,0);
    addPart(p,cylG(.238,.238,.067,12),'#ff9360',0,.116,0);
    addPart(p,cylG(.205,.196,.02,12),'#fff8ba',0,.052,0);
    addPart(p,cylG(.2,.2,.015,12),'#73412b',0,.15,0);
    addPart(p,cylG(.015,.018,.26,6),'#84c352',0,.274,0);
    for (const s of [-1,1]){
      addPart(p,sphG(1,6,4),'#8ece60',s*.084,.252,.01,0,0,s*.47,.114,.046,.049);
    }
    for (let i=0; i<6; i++){
      const a = TAU3*i/6;
      addPart(p,sphG(1,6,4),'#fff6bc',Math.cos(a)*.085,.43+Math.sin(a)*.085,0,0,0,a,.067,.045,.035);
    }
    addPart(p,sphG(.064,8,5),'#ffc635',0,.43,.026);
    return meshOf(p,matBody());
  }

  function shards(){
    const p = [];
    for (let i=0; i<12; i++){
      const a = i*TAU3/12, r = .38 + .42*(i%3)/2;
      addPart(p,boxG(.09,.058,.14),['#fff5ba','#dc5832','#ff8d44','#96c55b'][i%4],
              Math.sin(a)*r,0,Math.cos(a)*r,i,a,i*.37);
    }
    return meshOf(p,matBody());
  }

  function net(){
    const p = [];
    addPart(p,torusG(1,.044,6,32),'#ffbb3c',0,0,0,PI/2);
    // 两组反向缠绕的网绳形成菱形网眼，能透过网看见里面的老鼠。
    for (let i=0; i<12; i++){
      const a = TAU3*i/12;
      for (const s of [-1,1]){
        let last = new V3(Math.sin(a),0,Math.cos(a));
        for (let j=1; j<=4; j++){
          const th = a+j*s*PI/12, r = 1-j*j*.053;
          const next = new V3(r*Math.sin(th),j*.25,r*Math.cos(th));
          addSeg(p,last,next,.011,.011,'#cdf2ff',4);
          last = next;
        }
      }
    }
    addPart(p,cylG(.15,.185,.07,10),'#ef9844',0,1,0);
    return meshOf(p,matBody());
  }

  function cage(){
    const p = [];
    for (const y of [.04,.73]){
      addPart(p,torusG(.953,.049,6,32),'#ff9d30',0,y,0,PI/2);
      addPart(p,torusG(.953,.025,5,32),'#394c3b',0,y+.045,0,PI/2);
    }
    for (let i=0; i<20; i++){
      const a = TAU3*i/20;
      const x=.946*Math.sin(a), z=.946*Math.cos(a);
      addPart(p,cylG(.015,.015,.68,5),'#cad6d2',x,.39,z);
      if (i%2 === 0) addSeg(p,new V3(x,.73,z),new V3(0,.8,0),.026,.026,'#9aa98c',5);
    }
    addPart(p,cylG(.18,.232,.094,10),'#889451',0,.805,0);
    addPart(p,torusG(.105,.022,5,10),'#ffad47',0,.9,0);
    return meshOf(p,matBody());
  }

  /* 小队的肩带、背包和手台；手台随抬手动作举到嘴边。 */
  function uniform(joints){
    const p = [];
    for (const s of [-1,1]){
      addPart(p,boxG(.05,.48,.04),'#405131',s*.13,.31,.126,0,0,s*.12);
      addPart(p,boxG(.10,.10,.053),'#637343',s*.11,.115,.138);
      addPart(p,boxG(.115,.035,.061),'#abb378',s*.11,.165,.138);
    }
    addPart(p,boxG(.358,.38,.196),'#4b5d3b',0,.313,-.20);
    addPart(p,boxG(.38,.094,.22),'#a2ab72',0,.467,-.21);
    addPart(p,boxG(.38,.042,.23),'#f5a038',0,.412,-.21);
    joints.upper.add(meshOf(p,matBody()));
    const radio = [];
    addPart(radio,boxG(.102,.18,.074),'#283331',0,-.56,.10);
    addPart(radio,boxG(.067,.037,.014),'#7ee3b9',0,-.543,.14);
    addPart(radio,cylG(.009,.012,.14,5),'#151d23',.033,-.724,.1);
    const device=meshOf(radio,matBody());
    device.position.y=.266;
    joints.rightElbow.add(device);
  }

  /* 在人物根组内取握点，不依赖上一帧渲染时的位置和朝向。 */
  function palm(out, arm, root){
    out.set(0,-.294,.073);
    for (let node=arm; node!==root; node=node.parent){
      out.multiply(node.scale).applyQuaternion(node.quaternion).add(node.position);
    }
    return out;
  }

  const down = new V3(0,-1,0);
  function orientPole(shaft, hand, tip){
    shaft.position.copy(hand);
    tip.sub(hand);
    shaft.scale.y = tip.length();
    shaft.quaternion.setFromUnitVectors(down,tip.normalize());
  }

  // Evidence kit. Reach targets are in the inspector's local frame. The tape
  // ends at the observed stain and the pincers lift only a visual sample.
  function evidenceKit(group,human){
    const {leftElbow,rightElbow,gear,gripAt,upper}=human.joints;
    const objects=[];
    function attach(name,parts,parent=group){
      const body=meshOf(parts,matBody());body.name='claims:'+name;
      body.visible=false;parent.add(body);objects.push(body);return body;
    }
    const parts=[];
    addPart(parts,boxG(.047,1,.012),'#ffe747',0,-.5,0);
    for(let i=0;i<22;i++)addPart(parts,boxG(i%5?.019:.04,.01,.018),'#211d1e',.006,-i/22,0);
    const tape=attach('tape',parts);
    parts.length=0;
    addPart(parts,boxG(.125,.12,.083),'#f7a62e',0,0,0);
    addPart(parts,cylG(.042,.042,.088,14),'#242c35',0,0,0,PI/2);
    const caseBody=attach('measure',parts);
    parts.length=0;
    for(const sign of [-1,1])addSeg(parts,new V3(sign*.008,0,0),new V3(sign*.029,-1,0),.011,.006,'#cbd7e1',7);
    const tongs=attach('tweezers',parts);
    parts.length=0;
    addPart(parts,sphG(.044,9,6),'#794629',0,0,0);
    const sample=attach('sample',parts);
    parts.length=0;
    addPart(parts,sphG(1,10,8),'#fffdf1',0,-.29,.071,0,0,0,.055,.084,.052);
    addPart(parts,cylG(.056,.054,.044,9),'#fffdf1',0,-.242,.058,-.16);
    const gloves=[attach('glove-L',parts,leftElbow),attach('glove-R',parts,rightElbow)];
    parts.length=0;
    addPart(parts,boxG(.32,.022,.384),'#763d25',0,0,0);
    addPart(parts,boxG(.29,.009,.35),'#fffbed',0,.017,0);
    addPart(parts,boxG(.116,.027,.038),'#969eac',0,.023,.16);
    for(let i=0;i<6;i++)addPart(parts,boxG(.218,.004,.009),'#546b7d',0,.024,.106-.039*i);
    const form=attach('form',parts,upper);
    parts.length=0;
    addPart(parts,cylG(.011,.008,.178,7),'#34384a',0,.034,0,-.48);
    const pen=attach('pen',parts);
    parts.length=0;
    for(let i=0;i<16;i++){
      const a=i*2.4,r=.28+.13*(i%3);
      addPart(parts,boxG(.37,.22,.29),['#78695d','#ae9380','#cbc4a6'][i%3],r*Math.sin(a),.11+.051*(i%4),r*Math.cos(a),a,a*.3,a*.4);
    }
    const rubble=attach('rubble',parts);
    const hand=new V3(),tip=new V3();
    let flash=null;
    function draw(actor){
      for(const o of objects)o.visible=false;
      if(flash)flash.visible=false;
      const elapsed=G.t-(actor.flop?.time??-99);
      if(actor.state==='slip'&&actor.flop?.phone&&elapsed>.65&&elapsed<1.75){
        if(!flash){
          const p=[];addPart(p,sphG(.092,8,6),'#fcffff',0,-.34,.16);
          flash=meshOf(p,matGlow());rightElbow.add(flash);
        }
        flash.visible=elapsed<.74||elapsed>1.33&&elapsed<1.42;
        return false;
      }
      const action=actor.inquest;
      if(!action||actor.attack||actor.state==='slip'||G.t>=action.until)return false;
      const age=G.t-action.at;
      if(action.type==='protect'){
        for(const i of [0,1])gripAt(i,i?.078:-.09,.548,.207,1,false);
        gear.visible=true;gear.rotation.x=.54;gear.rotation.z=0;
        return true;
      }
      gear.visible=false;
      if(action.type==='report'){
        rubble.visible=age<1.24;rubble.scale.y=.12+.88*(1-ease((age-.54)/.7));
        form.visible=pen.visible=age>.42;
        form.position.set(-.04,.232,.331);form.rotation.x=.34;
        gripAt(0,-.174,.22,.312,1,false);
        gripAt(1,-.019+.082*Math.sin(age*17),.307,.36+.037*Math.sin(age*5),1,false);
        palm(pen.position,rightElbow,group);
        return true;
      }
      const reach=Math.hypot(action.p.x-actor.x,action.p.y-actor.y)/TILE;
      const lift=ease((age-1.47)/.42);
      const measure=age<1;
      for(const g of gloves)g.visible=!measure;
      const x=measure?.15:.086;
      gripAt(1,x,.449-(measure?.03:.19)-.26*lift,.47-.24*lift,1,false);
      gripAt(0,-.229,.11,.298,1,false);
      palm(hand,rightElbow,group);
      if(measure){
        caseBody.visible=tape.visible=true;
        caseBody.position.copy(hand);
        tip.set(0,.045,reach).lerp(hand,1-ease(age/.51));
        orientPole(tape,hand,tip);
      }else{
        tongs.visible=true;
        tip.set(.028,.062,reach).lerp(hand,.15+.66*lift);
        sample.visible=age>1.4;
        sample.position.copy(tip);
        orientPole(tongs,hand,tip);
      }
      return true;
    }
    return draw;
  }

  function create(u){
    const role = u.role;
    if(PATROL3.roles[role])return PATROL_ART.create(u);
    const group = new THREE.Group();
    const human = A3.createHuman(looks[role]);
    u.scale=human.group.scale.x;
    const { left, right, upper, leftElbow, rightElbow } = human.joints;
    const still = Object.create(u);
    still.state = 'idle';
    const kit=role==='agent'?evidenceKit(group,human):null;
    const fan = role==='broom' || role==='vacuum';
    const gear = {broom:brush, vacuum:nozzle, thrower:flowerPot, agent:net, army:cage}[role]();
    const shaft = fan || role==='agent' ? pole(role) : null;
    const debris = role==='thrower' ? shards() : null;
    const mark = warning(role);
    group.name = 'pursuit-' + role;
    gear.name = role;
    group.add(human.group,gear,mark);
    if (shaft) group.add(shaft);
    if (debris) group.add(debris);
    if (role==='army') uniform(human.joints);
    // 红色箭头只标出追兵，以免与街道上的普通行人弄混。
    const marker = [];
    addPart(marker,cylG(.098,0,.127,4),'#ff5542',0,0,0,0,PI/4);
    addPart(marker,cylG(.096,.096,.022,4),'#ffe1a8',0,.072,0,0,PI/4);
    const beacon = meshOf(marker,matGlow());
    beacon.castShadow = false;
    group.add(beacon);

    const hand = new V3(), tip = new V3(), target = new V3();
    function update(actor,dt){
      const slip = actor.state==='slip';
      const a = slip ? null : actor.attack;
      const active = !!a && a.phase==='active';
      const p = a ? clamp(num(a.progress,0),0,1) : 0;
      const wind = active ? 1 : p;
      const strike = active ? p : 0;
      const k = ease(wind) * (1 - ease((strike-.64)/.36));
      const step = Math.sin(num(actor.bob,0));
      const stopped = actor.state==='chase' && !actor.vx && !actor.vy;
      human.update(stopped ? still : actor, dt);
      gear.visible = !slip;
      if (debris) debris.visible = active;
      if (shaft) shaft.visible = !slip;
      mark.visible = !!a;
      beacon.visible = !slip;
      if(kit?.(actor)){
        beacon.position.y=human.group.scale.y*1.9;
        gear.visible=shaft.visible=false;
        return;
      }
      if (slip) return;
      // 道具跟随手掌。跑动中两手分工，抬手准备动作时再伸直。
      const running=actor.runMix||0;
      leftElbow.rotation.x=-(.21+.75*running)*(1-k);
      rightElbow.rotation.x=-(.20+.12*running)*(1-k);
      beacon.position.y = human.group.scale.y*1.9 + step*.027 + .08*wind;
      beacon.scale.setScalar(1 + wind*.58);

      const radius = a ? num(a.radius,0)/TILE : 0;
      if (a){
        const dx = (a.x-actor.x)/TILE, dz = (a.y-actor.y)/TILE;
        const c = Math.cos(actor.ang), s = Math.sin(actor.ang);
        target.set(dx*s - dz*c, 0, dx*c + dz*s);
        mark.position.set(fan ? 0 : target.x, .05, fan ? 0 : target.z);
        mark.scale.setScalar(fan ? a.range/TILE : radius);
        const uniforms = mark.material.uniforms;
        uniforms.progress.value = p;
        uniforms.phase.value = active ? 1 : 0;
        uniforms.halfArc.value = fan ? a.halfAngle : PI;
      }

      if (role==='broom'){
        // 先往右蓄力，生效帧横扫正前方，再从左侧收回。
        const t = wind+strike;
        const arc = (ease(t/.72) - 2*ease((t-.77)/.46))*(1-ease((t-1.42)/.58));
        if (a) upper.rotation.y = .48*arc;
        right.rotation.set(-.82-.32*k,0,.18+.36*arc);
        palm(hand,rightElbow,group);
        const reach = .94 + k*.84;
        const yaw = arc*1.06;
        gear.position.set(.46*(1-k)+reach*Math.sin(yaw),.29+.34*ease(wind/.6)*(1-ease((t-.68)/.32)),
                          reach*Math.cos(yaw));
        gear.rotation.y = yaw;
        orientPole(shaft,hand,tip.copy(gear.position));
      } else if (role==='vacuum'){
        right.rotation.set(-.73-.25*k,0,.18-.4*k);
        palm(hand,rightElbow,group);
        gear.position.set(.34*(1-k),.085,.94+.23*k+.04*step);
        orientPole(shaft,hand,tip.copy(gear.position));
      } else if (role==='thrower'){
        // 双手举盆、脱手、沿抛物线飞向预警圆心，落地时碎片散开。
        const lift = ease(wind/.28), release = ease((wind-.28)/.17);
        const pitch = -.92 - 1.69*lift + 1.38*release + .31*strike;
        left.rotation.set(pitch,0,.025);
        right.rotation.set(pitch,0,-.025);
        if (a) upper.rotation.x = -.16*lift + .33*release;
        gear.visible = !active;
        if (active){
          debris.position.set(target.x,.048+.28*Math.sin(PI*strike),target.z);
          debris.scale.setScalar(.32+radius*strike);
          debris.rotation.y = .65*strike;
        } else {
          const fly = clamp((wind-.45)/.55,0,1);
          palm(hand,rightElbow,group).add(palm(tip,leftElbow,group)).multiplyScalar(.5);
          hand.y += .055;
          gear.position.copy(hand).lerp(target,fly);
          gear.position.y += 3.4*fly*(1-fly) + .13*fly;
          gear.rotation.x = TAU3*fly;
        }
      } else if (role==='agent'){
        const open = ease((wind-.35)/.65)*(1-ease((strike-.65)/.35));
        right.rotation.set(-.95-.86*ease(wind/.33)+1.05*open+.86*ease(strike),0,.27-.46*open);
        left.rotation.x = -.13+.11*step;
        palm(hand,rightElbow,group);
        const r = .38 + (radius-.38)*open;
        gear.position.set(.65,1.03+.34*k,.99).lerp(target,open);
        gear.position.y += .06*open;
        gear.rotation.x = -1.06*(1-open);
        gear.scale.set(r,.44+.28*open,r);
        tip.set(0,0,-r).applyQuaternion(gear.quaternion).add(gear.position);
        orientPole(shaft,hand,tip);
      } else if (role==='army'){
        right.rotation.set(-.65-1.78*k,0,.16-.48*k);
        left.rotation.set(-.54-.9*k,0,-.21);
        gear.visible = wind>.45;
        if (gear.visible){
          const fall = (wind-.45)/.55;
          gear.position.copy(target);
          gear.position.y = 2.6*(1-fall*fall) + .11*Math.sin(PI*strike*2)*(1-strike);
          gear.rotation.y = .44*(1-fall);
          gear.scale.set(radius,1,radius);
        }
      }
    }
    return RIG.makeModel(group,update);
  }
  return {create,warning};
})();
window.PURSUIT_ART = PURSUIT_ART;
