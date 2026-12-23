// Local street gags. Positions in this file are metres except the legacy
// taxi controller, which works in the same absolute pixels as updateCars.
const Commute=(()=>{
  'use strict';
  const {addPart,meshOf,boxG,torusG,matBody,matGlow}=RIG;
  const T=TILE,pi=Math.PI;
  let owner,group,bikes,bag,slots,glass,rack,fall,parcel,scan,jam,tune;
  const paved=()=>!G.floor&&!G.inBuilding&&!G.inPipe&&!BAYRAIL.active();
  function init(){
    if(owner===G.pursuit&&group)return;
    if(group)RIG.disposeModel(group);
    owner=G.pursuit;group=new THREE.Group();group.name='路边趣事';
    bikes=bag=rack=parcel=tune=null;slots=new Map();glass=[];
    scan=jam=0;fall=-100;
    if(R3.scene)R3.add(group);
  }
  // Temporary taxi bay. Reject walls, entrances, parked cars and anyone
  // already in the way. Sample the entire lateral sweep before taking it.
  function clearBay(c,q,x,y){
    const {ux,uy}=q;
    const blocks=(o,r)=>Math.abs((o.x-x)*ux+(o.y-y)*uy)<c.w*.51+r&&
      Math.abs((o.x-x)*uy-(o.y-y)*ux)<c.h*.5+r;
    if(blocks(rat,14)||G.cars.some(o=>o!==c&&blocks(o,o.w*.45)))return false;
    if(G.npcs.some(n=>!n.dead&&!n.floor&&!n.rail&&blocks(n,16))||
       G.cats.some(n=>!n.dead&&!n.floor&&blocks(n,12))||
       G.owners.some(n=>!n.dead&&!n.floor&&blocks(n,15)))return false;
    for(let j=-2;j<=2;j++)for(const side of [-1,1]){
      const px=x+j*ux*c.w*.2-uy*c.h*.25*side,py=y+j*uy*c.w*.2+ux*c.h*.25*side;
      if(CONTACT3.ready?CONTACT3.blocked(px,py,c.h*.24,0,1.35):isBlockedAt(px,py,c.h*.24))return false;
    }
    return true;
  }
  function tryBay(c){
    if(!paved()||c.kind!=='taxi'||c.turn||c.park||!G.cars.includes(c)||!c.w||!c.h)return false;
    const [ux,uy]=DIRV[c.dir],side=c.h*1.35,along=Math.min(.68*c.w,c.speed*.49);
    const q={ux,uy,x:c.x,y:c.y,dx:ux*along-uy*side,dy:uy*along+ux*side,t:0};
    for(let i=1;i<=6;i++){
      const x=q.x+q.dx*i/6,y=q.y+q.dy*i/6;
      if(i===6 && (isRoadPoint(x,y)||!['c','y','a','z','t'].includes(tileFloorKind(Math.floor(x/T),Math.floor(y/T)))))return false;
      if(!clearBay(c,q,x,y))return false;
    }
    c.park=q;
    return true;
  }
  function park(c,dt){
    const q=c.park;
    if(q.t>=.92){
      // A stopped taxi can still be hit. Remove only once out of sight.
      return G.t-q.arrived>7&&!carSpawnVisible(c.x,c.y)&&dist(c.x,c.y,rat.x,rat.y)>14*T;
    }
    q.t+=dt;
    const u=Math.min(1,q.t/.92),k=1-(1-u)**2;
    const x=q.x+q.dx*k,y=q.y+q.dy*k;
    if(!clearBay(c,q,x,y)){
      c.park=null;c.turnYaw=null;
      if(!isRoadPoint(c.x,c.y))crashCar(c,'offroad');
      return false;
    }
    c.x=x;c.y=y;c.speed=Math.hypot(q.dx,q.dy)*2*(1-u)/.92;
    c.slipSpin=1.97*u;c.slipT=.92-q.t;
    if(u===1){
      c.slipT=0;c.speed=0;c.brake=1;c.ratIncidentUntil=G.t;
      q.arrived=G.t;
      CITY_NEWS.special('taxiPark',c);
      addText(x,y-38,'一次入库！','#fff1b1',19);
      AU.tone(AU.now(),590,590,.12,'sine',.055);
      AU.tone(AU.now()+.13,890,890,.2,'sine',.049);
    }
    return false;
  }
  function stripe(c){
    if(slots.has(c))return;
    const q=c.park,bits=[],w=c.h/T+.33,l=c.w/T+.52;
    for(const sign of [-1,1]){
      addPart(bits,boxG(.057,.008,l),'#f9e59c',sign*w/2,0,0);
      addPart(bits,boxG(w,.008,.061),'#f9e59c',0,0,sign*l/2);
    }
    const lines=meshOf(bits,matBody());
    lines.position.set((q.x+q.dx)/T,.026,(q.y+q.dy)/T);
    lines.rotation.y=Math.atan2(q.ux,q.uy);lines.castShadow=false;
    group.add(lines);slots.set(c,lines);
  }
  function delivery(n){
    if(n?.kind!=='courier'||n.rail||!paved()||n.floor||n.dead)return;
    init();
    if(parcel)return;
    let guest=null,d=5*T;
    for(const b of G.npcs){
      if(b===n||b.dead||b.rail||b.floor||b.airportStaff||b.state!=='walk')continue;
      const gap=dist(b.x,b.y,n.x,n.y);
      if(gap<.8*T||gap>=d||!lineOfSight(n.x,n.y,b.x,b.y))continue;
      guest=b;d=gap;
    }
    if(!guest)return;
    // The parcel is the courier's order, separate from their pocket food.
    parcel={at:G.t,x:n.x/T,z:n.y/T,to:guest,landed:false};
  }
  function toss(){
    const a=parcel;
    if(!a)return;
    const u=Math.min(1,(G.t-a.at)/.78),b=a.to;
    if(b.dead||!G.npcs.includes(b)||G.t-a.at>1.82){parcel=null;if(bag)bag.visible=false;return;}
    if(!bag){
      const bits=[];
      addPart(bits,boxG(.31,.33,.18),'#eba54f',0,.17,0);
      for(const side of [-1,1]){
        addPart(bits,torusG(.074,.012,5,12),'#9e4c27',0,.337,side*.066);
        addPart(bits,boxG(.13,.122,.006),'#fff0c9',0,.18,side*.091);
        addPart(bits,boxG(.095,.022,.007),'#aa3933',0,.18,side*.095);
      }
      bag=meshOf(bits,matBody());group.add(bag);
    }
    bag.visible=true;
    if(!a.landed){
      const x=b.x/T,z=b.y/T,d=Math.hypot(a.x-x,a.z-z)||1;
      bag.position.set(a.x+(x-a.x)*u*(1-.39/d),1.17*(1-u)+.02+4*1.44*u*(1-u),
        a.z+(z-a.z)*u*(1-.39/d));
      bag.rotation.set(.24*Math.sin(pi*u),2*pi*u,.27*Math.sin(2*pi*u));
      if(u===1){
        a.landed=true;
        CITY_NEWS.special('order',b);
        b.bubble={txt:'我的外卖？',max:1.6,life:1.6};npcLook(b,bag.position.x*T,bag.position.z*T,.93,.85);
        AU.impulse(AU.now(),.064);
      }
    }
  }
  // Bikes use the normal city geometry, without registering duplicate solids.
  function stand(a){
    if(!bikes){
      bikes=new THREE.Group();group.add(bikes);
      for(let i=0;i<5;i++){
        const mesh=new THREE.Mesh(A3.bicycle(i%2?'#19ada8':'#ffc233',null,0,0),RIG.matMetal());
        mesh.position.x=(i-2)*.39;mesh.castShadow=mesh.receiveShadow=true;bikes.add(mesh);
      }
    }
    if(rack!==a){fall=-100;rack=a;}
    bikes.position.set(a.cx+.82*Math.sin(a.rot||0),.025,a.cz+.82*Math.cos(a.rot||0));
    bikes.rotation.y=a.rot||0;
    bikes.visible=!a.destroyed;
  }
  function ringRack(a){
    if(!paved()||!a||a.destroyed)return;
    init();stand(a);fall=G.t;
    CITY_NEWS.special('bikeRack');
  }
  function domino(){
    if(!bikes||!rack)return;
    if(rack.destroyed||Math.hypot(rack.cx-rat.x/T,rack.cz-rat.y/T)>14){
      bikes.visible=false;rack=null;return;
    }
    for(let i=0;i<5;i++){
      const b=bikes.children[i],age=G.t-fall-.136*i;
      const k=clamp(age/.37,0,1),reset=clamp((age-7)/1.3,0,1);
      const angle=k*k*(i===4?1.49:.99)*(1-reset);
      if(age>0&&age<.37&&b.rotation.z===0){
        AU.noise(AU.now(),.14,1650,.039);AU.tone(AU.now(),1180+i*110,720,.21,'sine',.027);
      }
      b.rotation.z=-angle;
      b.position.y=.13*Math.sin(angle);
    }
  }
  function wiper(index,x,y,z,yaw,L,W,kind){
    if(index>=6)return;
    let rig=glass[index];
    if(!rig){
      const mount=new THREE.Group(),arms=[];
      for(const sign of [-1,1]){
        const arm=new THREE.Group(),bits=[];
        addPart(bits,boxG(.017,.21,.023),'#151e29',0,.106,0);
        addPart(bits,boxG(.024,.215,.021),'#31373b',0,.205,0);
        arm.add(meshOf(bits,matBody()));arm.position.x=sign*.185;
        mount.add(arm);arms.push(arm);
      }
      const lights=[];
      for(const sign of [-1,1])addPart(lights,boxG(.115,.063,.04),'#ffb638',sign*.375,.34,.499);
      const flash=meshOf(lights,matGlow());flash.castShadow=false;
      const root=new THREE.Group();group.add(root);root.add(mount,flash);
      rig={root,mount,arms,flash};glass.push(rig);
    }
    const truck=kind==='truck'||kind==='container',van=kind==='van',pickup=kind==='pickup';
    const bottom=truck?.62:van?.57:pickup?.564:.518;
    const dy=truck?.46:van?.41:pickup?.31:.238;
    const dz=(truck?.037:van?.089:.128)*L;
    rig.root.visible=true;rig.root.position.set(x,y,z);rig.root.rotation.y=yaw;
    rig.mount.position.set(0,(bottom+.027)*W,L*(truck?.458:van?.355:pickup?.312:.273)+.018);
    rig.mount.rotation.x=-Math.atan2(dz,dy*W);
    rig.mount.scale.setScalar(Math.min(W,Math.hypot(dz,dy*W)*2.8));
    for(const arm of rig.arms)arm.rotation.z=Math.sin(G.t*17)*.89;
    rig.flash.scale.set(W,W,L);rig.flash.visible=Math.sin(G.t*21)>0;
  }
  function update(dt){
    init();
    if(!group.parent&&R3.scene)R3.add(group);
    group.visible=paved();
    if(!group.visible){parcel=null;if(bag)bag.visible=false;return;}
    toss();domino();
    const x=rat.x/T,z=rat.y/T,h=rat.deck?.y||0;
    let count=0,queued=0,prelude=false;
    for(const c of G.cars){
      if(Math.hypot(c.x/T-x,c.y/T-z)>19)continue;
      if(c.park&&!c.crashed)stripe(c);
      if(c.slipT>0)wiper(count++,c.x/T,c.deckY||0,c.y/T,CONTACT3.carYaw(c),c.w/T,c.h/T,c.kind);
      else if(!c.crashed&&!c.park&&c.speed<12)queued++;
      if(c.crashed&&!c.exploded&&c.burning>0&&c.burning<=.5)prelude=true;
    }
    for(const [c,lines] of slots)if(!c.park||!G.cars.includes(c)){
      slots.delete(c);RIG.disposeModel(lines);
    }
    CL3.impactCars(x,h,z,19,(c,m)=>{
      if(c.effect?.slipT>0)wiper(count++,c.x,c.y,c.z,c.yaw+(c.effect.skid||0),m.len*(c.scale||1),m.wid*(c.scale||1),c.type);
      else if(!c.effect?.crashed&&c.speed<.3)queued++;
      if(c.effect?.crashed&&!c.effect.exploded&&c.effect.burning>0&&c.effect.burning<=.5)prelude=true;
    });
    for(let i=count;i<glass.length;i++)glass[i].root.visible=false;
    if(prelude)AU.duck(.1,.98);
    if(G.t>=scan){
      scan=G.t+.48;
      if(!rack){
        const candidate=CityFixtures.nearby().find(t=>t.ref.type==='bikeRack');
        if(candidate)stand(candidate.ref);
      }
    }
    if(queued>=3&&G.t>=jam){tune=0;jam=G.t+15;}
    if(tune!=null&&G.t>=jam-15+tune*.215){
      const note=[330,330,392,440,0,392,330,294][tune++];
      if(note){
        AU.tone(AU.now(),note,note*.99,.17,'sawtooth',.036);
        AU.tone(AU.now(),note*1.493,note*1.47,.165,'triangle',.033);
      }
      if(tune===8)tune=null;
    }
  }
  return {update,delivery,ringRack,tryBay,park};
})();
