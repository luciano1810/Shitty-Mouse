// views passage-quay=12 passage-foyer=12 passage-salon=12 passage-jet=12 passage-queue=12 passage-gate=12
// 真实候机层、客船及廊桥。沿米制动线移动观察点，跨门时读取原有乘客状态。
// views flightpath-checkin flightpath-outbound=21 flightpath-security=20 flightpath-wait=30 flightpath-screen=18 flightpath-travel=27 flightpath-slope=24 flightpath-turn=17 flightpath-onboard=26 flightpath-aisle=22 flightpath-seat=23 flightpath-back=20
// views skylink-gate skylink-curtain skylink-smash=44 skylink-room skylink-whole skylink-gone=144 skylink-next
// views joint-end joint-tear=5 joint-clear=75 joint-break=82 joint-column joint-hook joint-flight
// views atriumpier-top atriumpier-lost=126 atriumpier-upper atriumpier-middle atriumpier-street atriumpier-along atriumpier-above
// views crossing-canopy crossing-hall=24 crossing-desk=24 crossing-wait=28 crossing-doors=23 crossing-open=22 crossing-pier=29 crossing-ledge=27 crossing-ramp=28 crossing-board=24 crossing-aisle=28 crossing-leave
// views sails-before sails-double=150 sails-view sails-most sails-eyes sails-down sails-top
// views concourse-lounge concourse-top concourse-split=143 concourse-upper concourse-middle concourse-street concourse-shell
{
  function placeAt(x,z,yaw=Math.PI*.5){
    Object.assign(rat,{x:x*TILE,y:z*TILE,vx:0,vy:0,ang:yaw,inv:180});
  }
  function glide(key,x,z,action){
    const start=storage?.kind===key?storage:{x,z};
    storage={kind:key,x,z};
    drive=t=>action(start.x+(x-start.x)*t,start.z+(z-start.z)*t);
  }
  routes.passage=angle=>{
    const m=TIDE_MARINA_FORM,p=TIDE_SITE.ports[0],t=TIDE_SITE.terminal;
    const shots={
      quay:[p.x+.96,686.5,-1.87,8.43,.57,1.6],
      foyer:[m.axis-.77,643.9,-8.3,8.9,.61,1.4],
      salon:[m.axis+.57,661.4,8.58,-3.3,.69,1.14],
      jet:[18.23,10.9,-8.67,-2.7,.65,1.35],
      queue:[18.98,21.7,-4.2,6.9,.42,1.14],
      gate:[TIDE_T1.gates[0].x+.44,32.4,6.57,4.62,.78,1.04]
    };
    let [x,z,dx,dz,h,aim]=shots[angle],y=0;
    if(z<42){
      if(G.inBuilding?.id!==t.id&&!CITYGAME.enterBuilding(t.id,1))throw Error('terminal');
      x+=t.x0;z+=t.y0;y=t.storey;
    }else if(angle==='quay')CITYGAME.goto(x,z);
    placeAt(x,z,Math.atan2(dz,dx));
    if(y)TIDE_AIRPORT.step(1/60);else TIDE_MARINA.step(1/30);
    look([x+.16,y+h,z-.23],[x+dx,y+aim,z+dz],67);
    note('passage',{angle,x,y,z});
  };
  routes.flightpath=(angle,key)=>{
    const t=TIDE_SITE.terminal,g=TIDE_T1.gates[0];
    if(!G.inBuilding&&!CITYGAME.enterBuilding(t.id,1))throw Error('no T1');
    const site=TIDE_AIRPORT.state(),cx=t.x0,cz=t.y0;
    const [u,v,dx,dz,height,ty=1.16,side=.184,fov=70]=({
      checkin:[18.56,9.1,-5.14,-2.23,1.48],
      outbound:[18.56,16.14,.01,6.57,1.44],
      security:[18.56,23.7,-.29,5.39,.69,.86],
      wait:[g.x,27.43,.27,10.31,1.76,1.39],
      screen:[g.x,37.24,.19,6.38,1.25,1.68],
      travel:[g.x,42.72,.11,6.94,1.33,1.24],
      slope:[g.x,52.9,.16,7.4,.91,.79],
      turn:[g.x,60.42,5.43,.21,1.37,1.15],
      onboard:[g.axis-.98,60.48,2.11,.347,1.12,.96],
      aisle:[g.axis,64.57,.043,7.88,1.5,1.21],
      seat:[g.axis,72.64,1.48,2.57,1.37,1.02],
      back:[g.axis,78.4,-.177,-8.36,1.41,1.29]
    })[angle];
    const p=(x,y,z)=>[cx+x,t.storey+y+TIDE_T1.deck(z,x),cz+z];
    glide(key,u,v,(x,z)=>{
      placeAt(cx+x,cz+z,Math.atan2(dz,dx));
      TIDE_AIRPORT.step(1/60);
      const w=Math.hypot(dx,dz),a=x-dz/w*side,b=z+dx/w*side;
      look(p(a,height,b),p(x+dx,ty,z+dz),fov);
    });
    report=()=>{
      note('travel',{u,v,walk:site.walkGate,cabin:site.inCabin,flyers:site.flyers});
      if(v>42)check(site.walkGate===g.id,'lost bridge');
      if(u>g.axis-1.52&&v>60)check(site.inCabin===g.id,'missing cabin');
    };
  };
  routes.skylink=angle=>{
    const t=TIDE_SITE.terminal,b=CITY3D.getBuilding(t.id),g=TIDE_T1.gates[0];
    const at=([u,y,v])=>{const [x,z]=TIDE_SITE.world(u,v);return [x,y,z];};
    const [x,,z]=at([g.x,0,49.33]);CITYGAME.goto(x,z);placeAt(x,z);
    if(angle==='smash'){
      let opening;
      for(let i=20;i<37&&!opening;i++)if(TIDE_STRUCTURE.hasPane(1,t.x0+i,t.y0+41)){
        for(let j=0;j<5&&!opening;j++)opening=CITYBREACH.hit(b,t.x0+i,t.y0+41,56,false,true,1,true);
        note('panel',{i,opening:!!opening});
      }
      check(opening,'no pane removed');
      CITYBREACH.update();
    }
    if(angle==='gone'){
      const [u,w]=TIDE_SITE.world(g.x,TIDE_T1.pier.z);
      const bridge=CITYPARTS.query(u,.25,w,.085,1).find(o=>o.type==='jetbridge');
      check(bridge&&CITYDAMAGE.damage(bridge,1e4,false,true),'no bridge');
    }
    const [a,d,f]=({
      gate:[[5.52,4.04,48.6],[12.5,6.21,43.61],60],
      curtain:[[22.4,6.34,47.7],[20.53,6.8,41.85],57],
      smash:[[22.4,6.34,47.7],[20.53,6.8,41.85],57],
      room:[[20.18,5.84,44.24],[20.45,6.5,40.56],62],
      whole:[[26.31,9.08,48.13],[11.55,5.43,50.46],67],
      gone:[[26.31,9.08,48.13],[11.55,5.43,50.46],67],
      next:[[31.26,6.04,52.44],[43.99,4.4,52.71],66]
    })[angle];
    look(at(a),at(d),f);
    report=()=>note('bridge',{missing:TIDE_STRUCTURE.missingBridges(),available:TIDE_T1.gates.map(o=>TIDE_STRUCTURE.available(o.id))});
  };
  routes.joint=angle=>{
    const t=TIDE_SITE.terminal,b=CITY3D.getBuilding(t.id),g=TIDE_T1.gates[0];
    const at=([u,y,v])=>{const [x,z]=TIDE_SITE.world(u,v);return [x,y,z];};
    const u=20.5;
    const [x,,z]=at([angle==='column'?g.x:u,0,45.11]);CITYGAME.goto(x,z);placeAt(x,z);
    if(angle==='tear'){
      const i=Math.floor(u);let hit=0;
      for(let n=i-1;n<i+2;n++){
        if(!TIDE_STRUCTURE.hasPane(1,t.x0+n,t.y0+41))continue;
        for(let j=0;j<5;j++)if(CITYBREACH.hit(b,t.x0+n,t.y0+41,55,false,true,1,true)){hit++;break;}
      }
      CITYBREACH.update();check(hit===3,'pane count '+hit);
    }
    if(angle==='break')routes.skylink('gone');
    const [a,d,f]=({
      end:[[u+1.32,6.72,46.81],[u-.124,6.34,41.7],59],
      tear:[[u+1.32,6.72,46.81],[u-.124,6.34,41.7],59],
      clear:[[u+.41,6.84,43.69],[u+.04,6.33,39.68],63],
      break:[[g.x+4.76,6.78,48.22],[g.x-.5,6.53,42.02],56],
      column:[[g.x+.96,.67,TIDE_T1.pier.z+1.05],[g.x,.195,TIDE_T1.pier.z],57],
      hook:[[g.x+1.48,6.42,45.22],[g.x-.516,6.21,42.31],67],
      flight:[[g.x+8.13,8.59,38.5],[g.x+4.36,3.24,57.36],64]
    })[angle];
    look(at(a),at(d),f);
    report=()=>note('damage',{panes:BuildingDamage.states.get(t.id)?.holes.size,
      bridge:TIDE_STRUCTURE.missingBridges(),jet:TIDE_STRUCTURE.emptyStands()});
  };
  routes.crossing=(angle,key)=>{
    const m=TIDE_MARINA_FORM,p=TIDE_SITE.ports[0],ship=TIDE_FERRY;
    if(angle==='canopy'){
      CITYGAME.goto(m.axis,634.46);G.t=6;ship.reset();ship.tick(.033);placeAt(m.axis,634);
      storage={kind:key,x:m.axis,z:634};
      return look([m.axis+38.56,33.7,693.64],[m.axis,8.73,651.67],53);
    }
    if(angle==='leave'){
      ship.reset();
      return look([p.x+8.36,3.64,p.z-4.84],[p.x,.916,p.z+.35],58);
    }
    if(['ramp','board','aisle'].includes(angle)){
      if(!ship.riding()){
        placeAt(p.x,p.z);G.t=10;ship.tick(.033);
        rat.vy=4*TILE;ship.move(rat,.033);
      }
      const a=ship.passenger(),v0=a?.v;
      const target=angle==='ramp'?ship.deck.edge+.6:angle==='board'?ship.deck.edge-.81:.01;
      drive=t=>{
        const o=ship.passenger();
        if(!o)return;
        const step=(v0+t*(target-v0)-o.v)*60;
        const b=ship.boat(),c=Math.cos(b.yaw),s=Math.sin(b.yaw);
        rat.vx=s*step*TILE;rat.vy=c*step*TILE;ship.move(rat,1/60);
        const at=(u,y,v)=>[b.x+c*u+s*v,b.y+y,b.z-s*u+c*v];
        if(angle==='aisle')look(at(.34,2.31,o.v),at(5.83,2.01,.015),65);
        else look(at(.126,angle==='ramp'?1.63:2.18,o.v+.16),at(.16,1.61,o.v-4.22),68);
      };
      report=()=>{
        note('embarked',{v0,v:ship.passenger()?.v,target,u:ship.passenger()?.u,deck:ship.deck.edge,cross:ship.status().gangway});
        check(ship.riding(),'no ferry');
      };
      return;
    }
    const [x,z,dx,dz,h,ty=1.16]=({
      hall:[m.axis,637.61,1.31,8,1.47],
      desk:[m.axis,647.14,-5.3,3.16,1.73],
      wait:[m.axis,659.44,5.15,3.46,1.71],
      doors:[m.axis,671.43,.23,5.5,1.44],
      open:[m.axis,675.37,-.34,4.9,.83],
      pier:[p.x,682.21,-.31,9.61,1.46,1.44],
      ledge:[p.x,p.z-.479,-.17,5.72,1.05,1.32]
    })[angle];
    glide(key,x,z,(u,v)=>{
      placeAt(u,v);TIDE_MARINA.step(1/30);
      look([u-.16,h,v-.46],[u+dx,ty,v+dz],68);
    });
    report=()=>{
      note('transfer',{x,z,inside:G.inBuilding?.id,d:TIDE_MARINA.stats().doors,p:[p.x,p.z]});
      check(!!G.inBuilding===(z<675),'hall crossing');
    };
  };
  routes.atriumpier=(angle,key)=>{
    const m=TIDE_MARINA_FORM,x=m.axis+1.5,z=m.y0+24.47;
    storage={kind:key};
    const level=angle==='street'||angle==='along'?0:angle==='middle'?1:2;
    if(G.inBuilding?.level!==level){
      if(G.inBuilding)CITYGAME.leaveBuilding();
      if(!CITYGAME.enterBuilding(m.id,level))throw Error('pier '+level);
    }
    placeAt(x+4.8,z-2.56);
    if(angle==='lost'){
      for(const i of [1,2]){
        const lost=StructuralDamage.addFloorBreach(m.id,i,x,z,4.05,false,true);
        check(lost&&BuildingDamage.floor(m.id,i).removed,'no slab failure '+i);
      }
      CITYBREACH.update();
    }
    const h=CITYGAME.floorBaseY()+(CITYGAME.current().plan.surfaceY||0);
    if(angle==='upper')look([x-1.25,h+1.29,z+1.46],[x+.67,h-4.07,z-.04],73);
    else if(angle==='middle')look([x+.13,h+1.69,z-4.16],[x,h+.39,z+.55],69);
    else if(angle==='street')look([x+.42,h+.67,z+.32],[x-.32,h+6.4,z-.89],79);
    else if(angle==='along')look([x-.33,h+.76,z-6.16],[x-.84,h+3.54,z+.89],77);
    else if(angle==='above')look([x+.68,h+1.86,z-1.08],[x-.06,h-5.32,z-.136],77);
    else look([x+1.9,h+1.97,z-4.77],[x-.56,h+.31,z+.24],69);
    report=()=>note('lost',[1,2].map(i=>[BuildingDamage.floor(m.id,i)?.removed,BuildingDamage.missing(m.id,i,x,z)]));
  };
  routes.sails=(angle,key)=>{
    const m=TIDE_MARINA_FORM,x=m.axis+1.5,z=m.y0+24.47;
    routes.atriumpier(({before:'top',double:'lost',view:'upper',most:'middle',eyes:'street',down:'along',top:'above'})[angle],key);
    const h=CITYGAME.floorBaseY()+(CITYGAME.current().plan.surfaceY||0);
    if(angle==='top'||angle==='view')look([x+.46,h+1.96,z-3.4],[x-.67,1.56,z+.59],69);
    if(angle==='eyes')look([x+.83,h+.69,z+.91],[x-.38,h+6.44,z-.74],72);
    report=()=>{
      const gone=[1,2].map(i=>BuildingDamage.missing(m.id,i,x,z));
      const along=angle==='eyes'||angle==='top';
      if(along){
        const ray=new THREE.Raycaster(new THREE.Vector3(x,8.78,z),new THREE.Vector3(0,-1,0),0,9);
        const mats=[];
        R3.scene.traverseVisible(o=>{if(o.isMesh&&!o.isInstancedMesh)mats.push(o);});
        note('deck',ray.intersectObjects(mats,false).slice(0,17).map(({object:m,point:p})=>
          [m.parent?.name,m.name,Math.round(p.y*100)/100,!!m.material?.tidePortal]));
      }
      check(gone.every(g=>g===(angle!=='before')),'slab not removed');
    };
  };
  routes.concourse=(angle,key)=>{
    const m=TIDE_MARINA_FORM,x=m.x0+24.48,z=m.y0+13.22;
    storage={kind:key};
    const level=['lounge','street'].includes(angle)?0:angle==='middle'?1:2;
    if(angle==='shell'){
      if(G.inBuilding)CITYGAME.leaveBuilding();
      CITYGAME.goto(m.axis,678);return look([m.axis-26,21.76,702.12],[m.axis,10.13,659.55],59);
    }
    if(G.inBuilding?.level!==level){
      if(G.inBuilding)CITYGAME.leaveBuilding();
      if(!CITYGAME.enterBuilding(m.id,level))throw Error('marina '+level);
    }
    placeAt(x+4.45,z-2.78);
    if(angle==='split'){
      for(let i=2;i>0;i--){
        const removed=StructuralDamage.addFloorBreach(m.id,i,x,z,4.21,false,true);
        check(removed,'no floor '+i);
      }
    }
    const y=CITYGAME.floorBaseY(),h=y+(CITYGAME.current().plan.surfaceY||0);
    if(angle==='upper')look([x-1.25,h+1.29,z+1.46],[x+.67,h-4.07,z-.04],73);
    else if(angle==='middle')look([x+.13,h+1.69,z-4.16],[x,h+.39,z+.55],69);
    else if(angle==='street')look([x+.42,h+.67,z+.32],[x-.32,h+6.4,z-.89],79);
    else look([x+2.26,h+1.89,z-3.61],[x-.566,h+.442,z+.78],69);
    report=()=>note('removed',[1,2].map(i=>BuildingDamage.floor(m.id,i)?.removed));
  };
}
