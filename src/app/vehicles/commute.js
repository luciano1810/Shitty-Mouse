// 路边互动使用米，停车中的出租车沿用车辆接触体的像素坐标。
const Commute=(()=>{
  'use strict';
  const T=TILE,pi=Math.PI;
  let owner,group,models,bikes,bag,rack,fall,parcel,scan,jam,tune;
  const paved=()=>!G.floor&&!G.inBuilding&&!BAYRAIL.active();
  function init(){
    if(owner===G.pursuit&&group)return;
    if(group)RIG.disposeModel(group);
    owner=G.pursuit;group=new THREE.Group();group.name='路边趣事';
    models=commuteModels(group);
    bikes=bag=rack=parcel=tune=null;
    scan=jam=0;fall=-100;
    if(R3.scene)R3.add(group);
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
    if(!bag)bag=models.parcel();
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
    if(!bikes)bikes=models.rack();
    if(rack!==a){fall=-100;rack=a;}
    bikes.position.set(a.cx+.89*Math.sin(a.rot||0),a.owner?.gy??.025,a.cz+.89*Math.cos(a.rot||0));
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
      const support=bikes.userData.support,u=angle*96/pi,j=Math.floor(u);
      b.position.y=support[j]+(support[j+1]-support[j])*(u-j);
    }
  }
  function update(dt){
    init();
    if(!group.parent&&R3.scene)R3.add(group);
    group.visible=WorldManager.streetVisible();
    if(!paved()){
      parcel=null;
      if(bag)bag.visible=false;
      models.finish(0);
      return;
    }
    toss();domino();
    const x=rat.x/T,z=rat.y/T,h=rat.deck?.y||0;
    let count=0,queued=0,prelude=false;
    for(const c of G.cars){
      if(Math.hypot(c.x/T-x,c.y/T-z)>19)continue;
      if(c.slipT>0)models.wiper(count++,c.x/T,c.deckY||0,c.y/T,carYaw(c),c.w/T,c.h/T,c.kind);
      else if(!c.crashed&&c.speed<12)queued++;
      if(c.crashed&&!c.exploded&&c.burning>0&&c.burning<=.5)prelude=true;
    }
    CL3.impactCars(x,h,z,19,(c,m)=>{
      if(c.effect?.park)models.stripe(c.effect);
      if(c.effect?.slipT>0)models.wiper(count++,c.x,c.y,c.z,c.yaw+(c.effect.skid||0),m.len*(c.scale||1),m.wid*(c.scale||1),c.type);
      else if(!c.effect?.crashed&&!c.effect?.park&&c.speed<.3)queued++;
      if(c.effect?.crashed&&!c.effect.exploded&&c.effect.burning>0&&c.effect.burning<=.5)prelude=true;
    });
    models.finish(count);
    if(prelude)AU.duck(.15,.46);
    if(G.t>=scan){
      scan=G.t+.48;
      if(!rack){
        const candidate=CityFixtures.nearby().find(t=>t.ref.type==='bikeRack');
        if(candidate)stand(candidate.ref);
      }
    }
    if(queued>=3&&G.t>=jam){tune=0;jam=G.t+15;}
    if(tune!=null&&G.t>=jam-15+tune*.215){
      if(lastHorn(tune++))tune=null;
    }
  }
  return {update,delivery,ringRack};
})();
