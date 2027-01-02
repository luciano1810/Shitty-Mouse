/* 巡逻队。根节点在地面，+Z 为朝向。探照灯和扑击圈只跟随本次预警锁定的地点。 */
const patrolModel=(function(){
  'use strict';
  const {V3,Q4,TAU3,clamp,num,damp,addPart,addSeg,boxG,cylG,torusG,sphG,
    meshOf,skinOf,matBody,matFur,matGlow,matMetal,makeModel}=RIG;
  const {loft,tube}=FORM3;
  const pi=Math.PI,navy='#193454',blue='#236aba',ice='#b2eafd',gold='#ffcc59';
  const sides=[-1,1];
  const {smooth01:smooth}=CityMath;
  function joint(parent,x=0,y=0,z=0){
    const g=new THREE.Group();
    g.position.set(x,y,z);parent.add(g);return g;
  }
  function ball(parts,color,x,y,z,w,h,d){
    addPart(parts,sphG(1,10,7),color,x,y,z,0,0,0,w,h,d);
  }
  function panel(parts,color,x,y,z,w,h,d,angle=0){
    addPart(parts,boxG(w,h,d),color,x,y,z,0,0,angle);
  }

  // 反解两节肢体，肘或膝沿指定的方向弯曲。仅在关节活动范围内接近目标。
  const down=new V3(0,-1,0),wrist=new V3(0,-.294,.07).normalize();
  const axis=new V3(),knee=new V3(),fore=new V3(),q=new Q4();
  function reach(upper,lower,end,a,b,pole,blend=1,tip=down){
    axis.subVectors(end,upper.position);
    const d=clamp(axis.length(),Math.abs(a-b)+.001,a+b-.001);
    axis.normalize();
    const h=(a*a-b*b+d*d)/(2*d);
    knee.copy(pole).addScaledVector(axis,-pole.dot(axis)).normalize()
      .multiplyScalar(Math.sqrt(Math.max(0,a*a-h*h))).addScaledVector(axis,h);
    fore.copy(axis).multiplyScalar(d).sub(knee).normalize();
    upper.quaternion.slerp(q.setFromUnitVectors(down,knee.normalize()),blend);
    fore.applyQuaternion(q.copy(upper.quaternion).invert());
    lower.quaternion.slerp(q.setFromUnitVectors(tip,fore),blend);
    end.copy(upper.position).addScaledVector(axis,d);
  }

  // 与警犬背心、无人机外壳共用配色。盾徽、肩部反光带随原有行人骨架活动。
  function police(root,u){
    const human=RIGHUMAN.create({seed:u.seed,top:'uniform',hatKind:'guardcap',hat:navy,
      shirt:'#315f99',pants:'#20375c',shoe:'#202636',hairStyle:'buzz',hair:'#272334'});
    root.add(human.group);
    const {upper,head,left,right,leftElbow,rightElbow,legs}=human.joints;
    const chest=[],cap=[],parts=[{joint:upper,parts:chest},{joint:head,parts:cap}];
    addPart(chest,loft('y',[[.023,.175,.116],[.081,.172,.115]],16,.68),'#152438');
    panel(chest,gold,0,.052,.119,.063,.037,.012);
    panel(chest,navy,0,.052,.126,.044,.024,.006);
    panel(chest,navy,0,.382,-.115,.31,.108,.022);
    for(let i=-3;i<=3;i++)panel(chest,i%2?ice:blue,i*.04,.386,-.128,.04,.046,.006);
    for(const s of sides){
      const sleeve=[];
      parts.push({joint:s<0?left:right,parts:sleeve});
      addPart(sleeve,cylG(.065,.063,.055,12),navy,0,-.084,0);
      addPart(sleeve,cylG(.063,.063,.019,12),ice,0,-.109,0);
      panel(chest,navy,s*.098,.251,.112,.098,.095,.019);
      panel(chest,'#669ed3',s*.098,.291,.127,.099,.02,.013);
      panel(chest,blue,s*.137,.51,.05,.11,.028,.109);
      panel(chest,gold,s*.137,.525,.055,.018,.007,.093);
    }
    for(const [p,x,y,z,k] of [[chest,.094,.389,.127,1],[cap,0,.24,.133,.68]]){
      addPart(p,loft('y',[[-.044,.004,.004],[-.026,.028,.005],[.033,.037,.006],
        [.041,.011,.005]],8,.65),gold,x,y,z,0,0,0,k,k,k);
      panel(p,navy,x,y+.01*k,z+.008*k,.025*k,.025*k,.006,pi/4);
    }
    // 左肩的手台与胸袋。
    panel(chest,'#182634',-.104,.404,.134,.078,.114,.04);
    panel(chest,'#76f4f1',-.104,.435,.157,.054,.018,.007);
    addPart(chest,cylG(.005,.006,.108,6),navy,-.128,.507,.134);
    for(let i=0;i<3;i++)panel(chest,'#586678',-.104,.375+i*.011,.157,.052,.005,.005);
    const gearMat=matBody();
    const gear=skinOf(parts,gearMat);
    gear.name='patrol:uniform';human.group.add(gear);
    const hands=[[left,leftElbow,-1],[right,rightElbow,1]];
    const end=new V3(),pole=new V3(),inv=new Q4(),palm=new V3();
    let held=0;
    function update(actor,dt,a,wind,active){
      gearMat.color.setHex(actor.charred?0x262220:0xffffff);
      human.update(actor,dt);
      held=a?.hit?Math.min(1,held+dt*4.4):0;
      if(!a)return;
      const grasp=smooth(held),large=HERO3.active.id==='capybara';
      const stretch=smooth(wind)*(!a.hit && active?smooth((1-a.progress)/.42):1);
      // 蹲低时脚掌仍踩在原处。双手先落到主角两侧，抓稳后才随身体起立。
      const squat=stretch*(1-grasp);
      if(squat>0){
        upper.position.y=legs[0].pivot.position.y-.335*squat;
        for(const {pivot,knee,ankle,x} of legs){
          pivot.position.y=upper.position.y;
          end.set(x,.085,0);
          pole.set(x,0,1);
          reach(pivot,knee,end,.384,.37,pole);
          ankle.quaternion.copy(pivot.quaternion).multiply(knee.quaternion).invert();
        }
      }
      const lean=1.26-.88*grasp;
      upper.rotation.x+=(lean-upper.rotation.x)*stretch;
      upper.rotation.y*=1-stretch;
      head.rotation.x+=(.31-head.rotation.x)*stretch;
      inv.copy(upper.quaternion).invert();
      for(const [shoulder,elbow,s] of hands){
        const width=(large?.17:.10)+.075*(1-grasp);
        end.set(s*width,(large?.26:.17)*(1-grasp)+.905*grasp,.60-.15*grasp)
          .sub(upper.position).applyQuaternion(inv);
        pole.set(.67*s,-.72,-1).applyQuaternion(inv);
        reach(shoulder,elbow,end,.266,.302,pole,stretch,wrist);
      }
    }
    function holdPoint(out,id){
      out.set(0,0,0);
      for(const [,elbow] of hands){
        palm.set(0,-.294,.07);
        for(let j=elbow;j!==root;j=j.parent)palm.multiply(j.scale).applyQuaternion(j.quaternion).add(j.position);
        out.addScaledVector(palm,.5);
      }
      out.y-=id==='capybara'?.24:id==='hamster'?.105:.14;
      return out;
    }
    return {update,holdPoint,height:1.97,joints:human.joints};
  }

  // 黑背的颈根、耳、尾、四肢各自运动。所有毛色和警用背带共用一张蒙皮。
  function dog(root){
    const tan='#ce8845',amber='#e9aa61',dark='#302a30',ink='#181825',cream='#f3c991';
    const bones=[];
    function segment(joint){
      const parts=[];bones.push({joint,parts});return parts;
    }
    const spine=joint(root),body=segment(spine);
    const neck=joint(spine,0,.025,.215),ruff=segment(neck);
    const face=joint(neck,0,.132,.13),head=segment(face);
    const tail=joint(spine,0,.075,-.273),brush=segment(tail);
    const ears=[],legs=[];
    addPart(body,RIG.trunk([[-.322,.049,.067,0,.019],[-.26,.119,.125,0,.004],
      [-.18,.128,.132,0,.008],[-.07,.109,.121,0,.026],[.05,.12,.14,0,.009],
      [.168,.144,.165,0,0],[.24,.128,.15,0,-.003],[.291,.085,.099,0,.008]],
      14,.93,(i,x,y)=>y>-.06-Math.abs(x)*.18?[.025,.021,.029]:[.62,.26,.082]),'#ffffff');
    addPart(ruff,tube([new V3(0,-.03,-.062),new V3(0,.062,.039),new V3(0,.136,.123)],
      [.143,.126,.105],12),tan);
    addPart(ruff,cylG(.125,.132,.053,12),navy,0,.087,.068,.87);
    ball(ruff,gold,0,.023,.179,.036,.033,.014);
    ball(ruff,navy,0,.023,.19,.026,.023,.006);
    for(let i=-1;i<=1;i++)ball(ruff,gold,i*.011,.031-.004*Math.abs(i),.195,.004,.005,.002);
    ball(ruff,gold,0,.016,.195,.012,.008,.003);
    addPart(body,loft('z',[[-.113,.13,.145,0,.014],[-.076,.133,.146,0,.017],
      [.05,.145,.166,0,.008],[.129,.155,.18,0,.002]],16,.84),navy);
    for(const z of [-.085,.111]){
      const r=z>0?.161:.137;
      addPart(body,cylG(1,1,.027,16),blue,0,z>0?.002:.015,z,pi/2,0,0,r,1,r+.019);
    }
    addPart(body,tube([new V3(0,.151,-.061),new V3(0,.207,-.049),new V3(0,.213,.043),
      new V3(0,.17,.068)],.014,8),dark);
    for(const s of sides){
      panel(body,blue,s*.143,.031,.007,.032,.129,.179);
      panel(body,ice,s*.16,-.008,.007,.006,.017,.163);
      // 两侧标识给低机位保留明显轮廓。
      const sign=[];
      panel(sign,'#ffffff',-.048,0,0,.009,.056,.006);
      for(const t of sides)panel(sign,'#ffffff',-.032,t*.012,0,.009,.039,.006,-t*.79);
      panel(sign,'#ffffff',.029,0,0,.009,.056,.006);
      panel(sign,'#ffffff',.004,.013,0,.009,.03,.006);
      for(const y of [0,.026])panel(sign,'#ffffff',.016,y,0,.028,.009,.006);
      addPart(body,RIG.bake(sign),'#ffffff',s*.163,.05,0,0,s*pi/2);
    }
    // 楔形口鼻、暖色眉斑、黑色鼻头和分开的立耳。
    addPart(head,loft('z',[[-.113,.068,.082,0,.012],[-.043,.127,.14,0,.028],
      [.048,.114,.112,0,.022],[.095,.089,.074,0,.004],[.12,.077,.05,0,-.013]],14,.9),tan);
    ball(head,dark,0,.087,.02,.091,.077,.091);
    addPart(head,loft('z',[[.047,.077,.062,0,-.039],[.133,.066,.048,0,-.045],
      [.203,.046,.035,0,-.042]],12,.84),dark);
    ball(head,cream,0,-.084,.141,.049,.022,.063);
    ball(head,ink,0,-.024,.21,.044,.032,.03);
    ball(head,'#998d86',-.014,-.009,.233,.011,.005,.004);
    for(const s of sides){
      ball(head,dark,s*.063,.041,.08,.047,.042,.034);
      ball(head,ink,s*.066,.044,.108,.021,.022,.013);
      ball(head,'#fff3c8',s*.065-.005,.051,.12,.006,.006,.003);
      ball(head,amber,s*.069,.081,.093,.032,.014,.013);
      const ear=joint(face,s*.069,.113,-.016),p=segment(ear);
      addPart(p,loft('y',[[0,.054,.036],[.054,.047,.029,s*.006,.011],
        [.14,.012,.009,s*.033,.018],[.151,.005,.004,s*.034,.017]],9,.86),dark);
      addPart(p,loft('y',[[.019,.034,.007,0,-.027],[.058,.03,.007,s*.006,-.015],
        [.124,.003,.003,s*.027,.007]],8),'#b17765');
      ears.push({ear,s});
    }
    addPart(brush,tube([new V3(),new V3(0,-.067,-.137),new V3(0,-.175,-.268),
      new V3(0,-.191,-.353),new V3(0,-.174,-.403)],[.05,.052,.046,.03,.005],10),dark);
    for(const s of sides)for(const front of [true,false]){
      const anchor=new V3(s*(front?.104:.092),.018,front?.204:-.21);
      const hip=joint(root),bend=joint(hip,0,-.207,0),foot=joint(root);
      const thigh=segment(hip),shin=segment(bend),paw=segment(foot);
      const m=front?.061:.077;
      addPart(thigh,loft('y',[[-.231,.025,.026],[-.201,.038,.044],[-.128,m*.91,m*1.13],
        [-.036,m,m*1.25],[.018,m*.85,m],[.06,m*.58,m*.68]],10),tan);
      addPart(shin,loft('y',[[-.22,.022,.024],[-.141,.026,.03],[-.078,.036,.041],
        [-.028,.039,.04],[.018,.036,.034]],10),amber);
      const hock=front?.012:.062;
      addPart(paw,tube([new V3(0,0,0),new V3(0,-.047,hock*.62),new V3(0,-.081,hock)],
        [.026,.024,.025],8),amber);
      ball(paw,amber,0,-.078,hock+.018,.042,.028,.064);
      for(const toe of [-1,0,1])ball(paw,cream,toe*.024,-.088,hock+.063,.014,.016,.023);
      legs.push({hip,bend,foot,anchor,front,s,pole:new V3(.09*s,0,front?-1:1)});
    }
    const fur=skinOf(bones,matFur());
    fur.name='patrol:shepherd';root.add(fur);
    let time=0,phase=0,stride=0,sniff=0,fall=0;
    const point=new V3();
    function update(actor,dt,a,wind,active){
      time+=dt;
      const speed=num(actor.walkSpeed,Math.hypot(actor.vx||0,actor.vy||0))/TILE;
      const held=!!a?.hit,large=held && HERO3.active.id==='capybara';
      const slip=actor.state==='slip';
      const jump=active && !held?Math.sin(pi*a.progress):0;
      const crouch=held?1:active?1-smooth(a.progress/.32):smooth(wind);
      const walk=a||slip?0:clamp(speed/2.2,0,1);
      stride=damp(stride,walk,16,dt);
      sniff=damp(sniff,actor.state==='search' && !a && !slip?1:0,8,dt);
      fall=damp(fall,slip?1:0,12,dt);
      phase=(phase+dt*TAU3*Math.min(4.9,speed/(.74+.11*speed)))%TAU3;
      const step=stride*(1-crouch)*(1-fall);
      const breath=.006*Math.sin(time*3.5);
      spine.position.set(0,.45+breath-.014*step*Math.cos(phase*2)-.113*crouch+.202*jump-.282*fall,
        -.043*crouch+.042*jump);
      spine.rotation.set(.117*crouch-.123*jump+.131*sniff,.029*step*Math.sin(phase),.022*step*Math.cos(phase)+.15*fall);
      neck.rotation.x=.63*sniff-.17*wind-.21*fall+(large?-.26:held?.24:0);
      neck.rotation.y=.19*sniff*Math.sin(time*4.6)+.14*Math.sin(time*1.9)*(actor.engaged?0:1);
      face.rotation.x=.18+.23*sniff+.07*Math.sin(time*13)*sniff+.13*jump-.14*wind;
      face.rotation.z=.05*Math.cos(time*3.1);
      if(!slip && !a && actor.recoilUntil>G.t){
        const t=(actor.recoilUntil-G.t)/.48;
        neck.rotation.x-=.48*Math.sin(pi*t);
        neck.rotation.y+=.53*Math.sin(4*pi*t)*Math.sin(pi*t);
      }
      for(const {ear,s} of ears){
        ear.rotation.x=-.35*wind-.53*jump+.115*Math.sin(time*5+s);
        ear.rotation.z=-s*(.083+.22*fall);
      }
      tail.rotation.y=(.29+.11*step)*Math.sin(time*6.5);
      tail.rotation.x=.21+.17*step+.43*jump+.08*Math.cos(time*4.7);
      for(const {hip,bend,foot,anchor,pole,s,front} of legs){
        hip.position.copy(anchor).applyQuaternion(spine.quaternion).add(spine.position);
        const ph=phase+((s>0)===front?pi:0);
        const lift=step*Math.max(0,Math.sin(ph));
        const run=-.148*step*Math.cos(ph);
        // 对角两爪同拍。肩胛随蓄力下沉，扑落时前爪在主角两侧撑住。
        const dz=front?.20+run+.19*jump+.185*held+.079*large:-.272+run-.14*jump-.035*crouch;
        point.set(s*(.103+.026*held+.061*large+.099*fall),
          .106+.092*lift+.245*jump,dz+(front?.19:-.11)*fall);
        reach(hip,bend,point,.207,.21,pole);
        foot.position.copy(point);
        foot.rotation.x=.28*lift+(front?-.31:.29)*jump;
      }
    }
    return {update,height:1.02,joints:{dog:true,pose:spine,neck,head:face,ears,tail,legs},holdPoint:(out,id)=>out.set(0,.013,id==='capybara'?.54:.39)};
  }

  // 四个护圈固定，桨叶相邻反转。探照灯云台与机身的转弯倾角分离。
  function drone(root){
    const hull=joint(root),parts=[],rotors=[],strobes=[];
    const white='#e1eefa',trim='#243548';
    addPart(parts,loft('z',[[-.26,.106,.051],[-.208,.171,.096],
      [.123,.177,.109],[.215,.132,.079],[.249,.092,.052]],12,.65),white);
    panel(parts,navy,0,.002,.014,.372,.069,.38);
    panel(parts,blue,0,.1,-.011,.124,.033,.31);
    panel(parts,navy,0,.017,.244,.177,.059,.036);
    for(const s of sides){
      panel(parts,trim,s*.125,-.172,0,.03,.027,.38);
      for(const f of sides){
        const x=.332*s,z=.294*f;
        addSeg(parts,new V3(s*.114,-.044,f*.118),new V3(s*.125,-.165,f*.126),.019,.015,trim);
        addSeg(parts,new V3(s*.121,0,f*.12),new V3(x,.034,z),.047,.027,navy);
        addPart(parts,cylG(.054,.043,.093,12),trim,x,.031,z);
        addPart(parts,cylG(.048,.049,.029,12),blue,x,.066,z);
        addPart(parts,torusG(.206,.011,6,24),white,x,.084,z,pi/2);
        for(const dx of [-.2,.2])addSeg(parts,new V3(x,.049,z),new V3(x+dx,.079,z),.011,.007,navy);
        const blades=[];
        for(const side of sides){
          addPart(blades,boxG(.176,.009,.034),trim,side*.091,0,0,side*.19,0,0);
          panel(blades,gold,side*.173,0,0,.017,.011,.031);
        }
        addPart(blades,cylG(.032,.036,.038,10),white,0,.004,0);
        const rotor=meshOf(blades,matBody());
        rotor.position.set(x,.103,z);hull.add(rotor);
        rotors.push({rotor,dir:s*f});
      }
      const lamps=[];
      for(const f of sides)panel(lamps,'#ffffff',s*.112,.012,.221*f,.065,.038,.038);
      const lamp=meshOf(lamps,new THREE.MeshBasicMaterial({color:s>0?0x41adff:0xff4646}));
      lamp.castShadow=false;hull.add(lamp);strobes.push({lamp,s});
    }
    hull.add(meshOf(parts,matBody()));
    const lens=joint(root),glass=[];
    ball(glass,trim,0,0,0,.089,.083,.089);
    addPart(glass,cylG(.079,.074,.045,16),blue,0,-.061,0);
    addPart(glass,cylG(.064,.064,.042,16),ice,0,-.077,0);
    lens.add(meshOf(glass,matMetal()));
    const bulb=new THREE.Mesh(new THREE.CircleGeometry(.057,16),new THREE.MeshBasicMaterial({color:0xfff9ce}));
    bulb.rotation.x=pi/2;bulb.position.y=-.1;lens.add(bulb);
    // 单位锥的尖端在原点、底面 y=-1。用剪切变换使照明边沿始终贴合水平预警圈。
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(0,1,1,32,1,true).translate(0,-.5,0),
      new THREE.MeshBasicMaterial({color:0x80e5ff,transparent:true,opacity:.1,
        blending:THREE.AdditiveBlending,side:THREE.DoubleSide,depthWrite:false}));
    beam.matrixAutoUpdate=false;
    beam.name='patrol:searchlight';beam.visible=false;beam.renderOrder=5;
    root.add(beam);
    const dir=new V3();
    let time=0,bank=0;
    function update(actor,dt,a,wind,active,target){
      time+=dt;
      const altitude=num(actor.altitude,3.15)+.038*Math.sin(time*2.8);
      const speed=num(actor.walkSpeed,Math.hypot(actor.vx||0,actor.vy||0));
      bank=damp(bank,clamp(speed/1750,0,.165),7,dt);
      hull.position.y=altitude;
      hull.rotation.set(bank+.021*Math.sin(time*2.3),0,.034*Math.sin(time*2.9));
      for(const {rotor,dir} of rotors)rotor.rotation.y=dir*time*69;
      for(const {lamp,s} of strobes)lamp.visible=actor.engaged?Math.sin(time*13)*s>-.12:s>0;
      lens.position.set(0,altitude-.106,.07);
      beam.visible=bulb.visible=!!a;
      if(!a){lens.rotation.set(-.53+.31*Math.sin(time*1.83),0,0);return;}
      dir.subVectors(target,lens.position);
      const r=a.radius/TILE;
      beam.matrix.set(r,-dir.x,0,lens.position.x, 0,-dir.y,0,lens.position.y,
        0,-dir.z,r,lens.position.z, 0,0,0,1);
      beam.matrixWorldNeedsUpdate=true;
      beam.material.opacity=active?.135:.044+.048*wind;
      beam.material.color.setHex(a.hit?0xff6552:active?0xffc867:0x83e7ff);
      lens.quaternion.setFromUnitVectors(down,dir.normalize());
    }
    return {update,height:3.5};
  }

  function create(u,warning){
    const group=new THREE.Group(),fan=u.role==='police',air=u.role==='drone';
    group.name='pursuit-'+u.role;
    const model=air?drone(group):fan?police(group,u):dog(group);
    const mark=warning(u.role),target=new V3();
    const arrow=[];
    addPart(arrow,cylG(.097,0,.125,4),'#ff5542',0,0,0,0,pi/4);
    addPart(arrow,cylG(.096,.096,.021,4),'#ffe1a8',0,.071,0,0,pi/4);
    const beacon=meshOf(arrow,matGlow());
    beacon.castShadow=false;
    group.add(mark,beacon);
    function update(actor,dt){
      const disabled=actor.dead || actor.launched || actor.burning || actor.onFire ||
        actor.state==='slip' || actor.state==='downed' || actor.state==='burn' ||
        actor.state==='poopBuried' || actor.state==='poopFaint';
      const alert=actor.engaged && !disabled;
      const a=alert?actor.attack:null;
      const active=a?.phase==='active',progress=a?clamp(a.progress,0,1):0;
      const wind=active?1:progress;
      beacon.visible=!!alert;
      beacon.position.y=air?num(actor.altitude,3.15)+.35:model.height;
      beacon.scale.setScalar(1+.45*wind);
      mark.visible=!!a && !a.hit;
      if(a){
        const c=Math.cos(actor.ang),s=Math.sin(actor.ang);
        const dx=(a.x-actor.x)/TILE,dz=(a.y-actor.y)/TILE;
        target.set(dx*s-dz*c,.052,dx*c+dz*s);
        if(fan)mark.position.set(0,.052,0);
        else mark.position.copy(target);
        mark.scale.setScalar((fan?a.range:a.radius)/TILE);
        const uniforms=mark.material.uniforms;
        uniforms.progress.value=progress;
        uniforms.phase.value=+active;
        uniforms.halfArc.value=fan?a.halfAngle:pi;
      }
      model.update(actor,num(dt,0),a,wind,active,target);
    }
    return makeModel(group,update,{holdPoint:model.holdPoint,joints:model.joints});
  }
  return create;
})();
