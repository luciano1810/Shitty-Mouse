// The wheelhouse, crew and cargo all share the moving deck's frame.
const ShipwreckView=(()=>{
  const {Kit,branch,PI}=TIDE_KIT;
  const {crate:u,cabin,y:floor}=TIDE_VESSEL.deck;
  const {Vector3:V,Euler:E,Quaternion:Q}=THREE;
  const ease=CityMath.smooth01;
  const up=new V(0,1,0),rot=new E(),q=new Q(),forward=new Q();
  function hero(group,b){
    rot.set(b.roll||0,b.yaw,b.pitch||0,'YXZ');
    group.quaternion.premultiply(q.setFromEuler(rot).multiply(forward.setFromAxisAngle(up,-b.yaw)));
  }
  const eye=new V(),look=new V(),saved=new Q();
  function camera(cam,b,view,wreck){
    if(!wreck)return;
    const t=wreck.t,mix=ease(t/1.58),sink=ease((t-2.1)/3.91);
    const yaw=view.yaw+.83*ease((t-.36)/3.2);
    const dist=(view.dist+19.8-2.75*sink)*.61/Math.tan(cam.fov*PI/360);
    const a=view.pitch*.73+.078;
    look.set(b.x,1.91-1.66*sink,b.z);
    eye.set(Math.sin(yaw)*Math.cos(a)*dist,Math.sin(a)*dist,Math.cos(yaw)*Math.cos(a)*dist).add(look);
    saved.copy(cam.quaternion);
    cam.position.lerp(eye,mix);
    cam.lookAt(look);cam.quaternion.slerp(saved,1-mix);cam.updateMatrixWorld(true);
  }
  function build(parent,g,ferry,incident){
    const {sailor:makeSailor,duty,guard,v,delay,walk,tidy,back}=incident.crew;
    const worker=makeSailor(ferry);
    const yellow=0xffb821,cream=0xfff3d5,red=0xed5b2d,blue=0x0c3d51;
    const sailor=RIGHUMAN.create(worker.look);
    const stance=branch(g,'潮声号 · 值班船员');
    stance.add(sailor.group);
    const shadow=new Kit(stance,0);
    shadow.ellipse(0,.005,0,.54,.009,.49,0x273441,'shadow');shadow.finish();
    const door=branch(g,'驾驶室舱门',cabin[1],floor+.003,0);
    // The two halves slide into the side jambs.
    const halves=[];
    for(const side of [-1,1]){
      const part=branch(door,'移门'),leaf=new Kit(part,0);
      leaf.box(0,.502,0,.069,1,.839,0xebe9da,'metal');
      leaf.box(0,1.43,0,.041,.89,.839,0x85b4b9,'tint');
      leaf.box(.041,.816,-.297*side,.056,.213,.038,blue);
      for(const s of [-1,1])leaf.box(0,1.007,.407*s,.058,1.98,.033,blue);
      leaf.box(0,.317,0,.077,.093,.839,0x128585);leaf.finish();halves.push(part);
    }
    const crate=branch(g,'水果箱',u,floor+.003,v),box=new Kit(crate,0);
    for(const s of [-1,1]){
      box.box(s*.341,.249,0,.065,.48,1.012,0xbd7943,'wood');
      for(let j=0;j<3;j++)box.box(0,.092+j*.157,s*.489,.66,.128,.056,j===1?0xe0a463:0xb76e39,'wood');
      for(const e of [-1,1])box.box(s*.292,.264,e*.439,.066,.536,.069,0xe0aa60,'wood');
    }
    box.box(0,.034,0,.667,.064,.94,0xa26842,'wood');
    box.box(-.379,.263,0,.012,.284,.432,cream);
    box.ellipse(-.398,.255,0,.026,.18,.178,red,'gloss');
    box.ellipse(-.401,.348,-.043,.03,.043,.108,0x448644,'gloss',0,0,.2);box.finish();
    const fruit=[];
    for(let i=0;i<14;i++){
      const item=branch(g,'橘子'),k=new Kit(item,0);
      const r=.081+(i%4)*.006;
      k.ellipse(0,0,0,2*r,1.91*r,r*2,i%3?0xff9522:yellow,'gloss');
      k.ellipse(.035,r*.88,.018,.096,.027,.042,0x479248,'gloss',.2,0,.21);
      k.finish();fruit.push({item,r});
    }
    let prev=0;
    const surface=branch(parent,'潮声号 · 水花与漂浮物');
    const floating=[],spray=[];
    for(let i=0;i<3;i++){
      const f=branch(surface,'漂浮物'),k=new Kit(f,0);
      if(!i){
        // 四片反光套与抓绳环绕救生圈。漂浮时与浪面一起起伏。
        for(let j=0;j<8;j++){
          const tape=j%2===0,angle=j*PI/4;
          const start=angle-(tape?.17:PI/4-.17),end=angle+(tape?.17:PI/4-.17);
          const points=[],rope=[];
          for(let l=0;l<=6;l++){
            const a=start+(end-start)*l/6,r=.501+.117*Math.sin(l*PI/6);
            points.push(new V(.45*Math.cos(a),0,.45*Math.sin(a)));
            rope.push(new V(r*Math.cos(a),.01,r*Math.sin(a)));
          }
          k.piece(FORM3.tube(points,tape?.093:.09,8),new THREE.Matrix4(),tape?cream:red,'rubber');
          if(!tape)k.piece(FORM3.tube(rope,.013,5),new THREE.Matrix4(),cream,'rubber');
        }
      }else{
        for(let j=-1;j<=1;j++){
          const end=.58+.13*Math.sin(j*7+i),tint=j?0x996849:0xc59964;
          k.panel([[-.63,0,j*.155-.071],[-.63,0,j*.155+.071],[end,0,j*.155+.071],
            [end+.078,0,j*.155-.071]],[0,1,0],.064,tint,'wood');
          for(const s of [-1,1])k.cyl(s*.32,.034,j*.155,.016,.009,blue);
        }
        for(const s of [-1,1])k.box(s*.32,-.059,0,.1,.062,.458,0x734728,'wood');
      }
      k.finish();floating.push(f);
    }
    for(let i=0;i<13;i++){
      const f=branch(surface,'气泡'),k=new Kit(f,0);
      // 断续泡沫沿涌浪铺开，使用双面薄片，避免成圈的球体漂在浪顶。
      const position=[],index=[];
      for(let j=0;j<24;j++){
        const a=j*2.39996+i*2,shift=Math.sin(i*8.4+j*.73);
        const x=.53*Math.cos(a)+.11*shift,z=.21*Math.sin(a)*Math.cos(i+j*.36);
        const r=(.027+.046*(1+Math.sin(j*4.74+i)))*(1-.57*Math.abs(Math.cos(a)));
        const base=position.length/3;
        position.push(x,.002*j/24,z);
        for(let n=0;n<7;n++){
          const phase=n*PI*2/7;
          position.push(x+1.6*r*Math.cos(phase),0,z+.74*r*Math.sin(phase));
          index.push(base,base+1+(n+1)%7,base+n+1);
        }
      }
      const patches=MeshKit.geometry({position,index,sphere:false});
      patches.computeVertexNormals();
      k.piece(patches,new THREE.Matrix4(),i%2?0xd8fafb:0xaddde5,'tint');
      k.finish();spray.push(f);
    }
    const waterline=new V();
    return (b,visible,eye,water)=>{
      const wreck=incident.accident();
      surface.visible=visible&&!!wreck;
      if(!visible)return;
      const t=wreck?.t??0,dt=clamp(G.t-prev,0,.05),h=guard;
      prev=G.t;
      const open=incident.open();
      for(const [i,leaf] of halves.entries()){
        leaf.position.z=(i?1:-1)*(.421+.425*open);
        leaf.scale.z=1-.95*open;
        leaf.visible=open<1;
      }
      // As the crate rolls over, keep its low corner on deck and the
      // leading rim behind the original contact face, clear of the mouse.
      const tilt=incident.crateAngle();
      crate.rotation.z=tilt;
      crate.position.set(u+.54*Math.sin(tilt)-.37*(1-Math.cos(tilt)),floor+.005+.374*Math.sin(tilt),v);
      for(const [i,{item,r}] of fruit.entries()){
        const angle=1.93*i,shift=.18+.72*(i%5)/4;
        const a=ease((h.age-i*.017)/(.53+.19*(i%4)))*(1-ease((h.age-delay-walk-tidy+1.65-(i%4)*.1)/1.28));
        const x=u+((i%3)-1)*.188,z=v+((i%5)-2)*.174;
        item.position.set(x-a*(.97+shift*1.31),floor+.005+r+(.37+(i%2)*.091)*(1-a)+.28*Math.abs(Math.sin(5.7*a)),
          z*(1-a)+a*Math.sin(angle)*1.32);
        item.rotation.z=a*(4+i*.629);
      }
      duty(worker,wreck);
      const jump=ease((t-.51)/1.61);
      stance.position.set(h.u,floor+.005+Math.sin(jump*PI)*1.29,h.v-jump*5.14);
      stance.rotation.y=PI*.5-PI*ease((h.age-delay-walk-tidy+.19)/.53)*(1-ease((h.age-delay-walk-tidy-back+.45)/.43))
        +.13*Math.sin(G.t*2.1);
      sailor.update(worker,dt);
      stance.visible=!wreck||jump<1;
      if(!wreck)return;
      surface.position.set(b.x,0,b.z);surface.rotation.y=b.yaw;
      const c=Math.cos(b.yaw),s=Math.sin(b.yaw);
      function floatAt(f,x,z,yaw,offset){
        const w=water.drift(waterline,b.x+c*x+s*z,b.z-s*x+c*z,G.t,eye);
        const u=Math.cos(b.yaw+yaw),v=Math.sin(b.yaw+yaw);
        f.position.set(x,w.y+offset,z);
        f.rotation.set(-Math.atan(w.x*v+w.z*u),yaw,Math.atan(w.x*u-w.z*v),'YXZ');
      }
      for(const [i,f] of floating.entries()){
        const age=t-2.67-.47*i;f.visible=age>0;
        if(!f.visible)continue;
        const a=3.82+i*2.63,d=1.57+age*1.28;
        floatAt(f,d*Math.cos(a),d*Math.sin(a),i+age*.53,
          (i?.013:.031)+.009*Math.sin(3.68*t+i)-.128*(1-ease(age/.54)));
      }
      for(const [i,f] of spray.entries()){
        const age=t-1.31-i*.115;
        f.visible=age>0;
        if(!f.visible)continue;
        const a=i*2.4,d=(1.35+.65*Math.sin(i*12.3))*(.2+ease(age/1.6))+.16*age;
        floatAt(f,Math.cos(a)*d*4.1,Math.sin(a)*d,a+t*.58,.013);
        f.scale.setScalar((.81+.5*Math.sin(6*t+i))*ease(age/.3)*(1-.85*ease((age-2.12)/3.91)));
      }
    };
  }
  return {build,hero,camera};
})();
