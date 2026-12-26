// 市政设施负责登记真实破口、跳闸和倒伏，落地后才生成路障。
const StreetDamage=(()=>{
  const {seawallGaps,fallenObstacles}=DamageUtilities.lists;
  const {addElectricZone,addGeyser}=DamageUtilities.api;
  const {hitDirection}=AssetDamage;
  function utility(o,t,p,fromRat,indirect){
    // 市政设施连锁：红绿灯失灵、配电柜/变压器跳闸漏电、消防栓 12 秒高压水柱
    if(/^trafficlight$/i.test(t) && p.scope==='street'){
      if(CL3.breakSignal(p.x,p.z,fromRat,15)>0 && !indirect){
        addText(p.x*TILE,p.z*TILE-36,'红绿灯失灵！路口混乱！','#ffb454',16);
      }
    }
    // 高大物体折断倒伏路障（树/路灯/信号灯/广告牌/龙门架）
    if(p.scope==='street' && /^(tree|streetlamp|lamp|gardenLamp|lotLamp|cornerLamp|trafficlight|billboard|gantry)$/i.test(t)){
      spawnFallenProp(o,t,p,fromRat);
    }
    if(p.scope==='street'&&/^busstop$/i.test(t)&&o.family==='life'){
      // 简式站牌沿用原损毁登记，不引入新的倒伏伤害或阻路规则。
      const {dx,dz}=hitDirection(p);
      const f=WRECK3.toppleProp({...p,base:o.y??p.base},t,dx,dz,{len:2.55,rad:.069,duration:.79,stay:17});
      f.source=o;
    }
    // 滨海海堤栏杆破口：允许失控车辆和被撞飞的行人/猫从缺口落海
    if(p.scope==='street' && /^railing$/i.test(t)){
      let sx=0,sz=0,found=false;
      for(let a=0;a<8;a++){
        const ang=a*Math.PI/4,nx=p.x+Math.cos(ang)*2.2,nz=p.z+Math.sin(ang)*2.2;
        if(CITY3D.isSea(nx,nz)){sx+=Math.cos(ang);sz+=Math.sin(ang);found=true;}
      }
      if(found){
        const l=Math.hypot(sx,sz)||1;
        seawallGaps.push({x:p.x,z:p.z,r:3.2,seaX:sx/l,seaZ:sz/l});
        if(!indirect)addText(p.x*TILE,p.z*TILE-30,'海堤护栏破口！','#8ce0ff',15);
      }
    }
    if(/^(utilityCabinet|transformer|substationTransformer|generator)$/i.test(t)){
      const big=/^(transformer|substationTransformer)$/i.test(t);
      addElectricZone(p,fromRat,{r:big?5.2:3.2,life:big?14:9.5,tripRadius:big?65:26,highVoltage:true});
      WRECK3.scatter(p,'fire',big?22:10,big?1.55:1.15);
      if(!indirect)addText(p.x*TILE,p.z*TILE-36,big?'变电站大跳闸！全区断电！':'跳闸漏电！','#7ee8ff',big?18:16);
    }
  }
  function water(t,p,fromRat,indirect){
    WRECK3.plume(p,'water',2.75,1.1);
    TideFire.douse(p.x,p.base,p.z,/hydrant|sprinkler|fountain/i.test(t)?3.25:1.75,p.scope);
    if(/^hydrant$/i.test(t)){
      addGeyser(p,fromRat,12.0);
      if(!indirect)addText(p.x*TILE,p.z*TILE-36,'消防栓喷水！','#8ce0ff',16);
    }
  }
  function spawnFallenProp(o,t,p,fromRat){
    const box=o?.box;
    const rawH=box?Math.max(2.6,box.y1-box.y0):(/gantry|billboard/i.test(t)?6.2:/tree|streetlamp|trafficlight/i.test(t)?4.8:3.4);
    const len=clamp(rawH,2.6,9.5);
    const {dx,dz}=hitDirection(p);
    const isTree=/^tree$/i.test(t),isSign=/^(billboard|gantry)$/i.test(t),isSig=/^trafficlight$/i.test(t);
    const dims=isTree
      ? {len,rad:.26,topW:2.1,topH:1.8,topD:2.1,color:0x6e4a2f,topColor:0x4b7d3b,duration:.95,stay:24}
      : isSign
        ? {len,rad:.24,topW:isSign&&/gantry/i.test(t)?5.6:3.6,topH:1.5,topD:.35,color:0x59626b,topColor:/gantry/i.test(t)?0x1c694a:0xd98a36,duration:1.08,stay:26}
        : isSig
          ? {len,rad:.16,topW:.45,topH:1.1,topD:.45,color:0x4a525a,topColor:0x2a2f36,duration:.88,stay:22}
          : {len,rad:.14,topW:.55,topH:.28,topD:.9,color:0x4f5862,topColor:0xffe5a0,duration:.82,stay:22};
    const cause=Evidence.active;
    const fallen=WRECK3.toppleProp(p,t,dx,dz,dims,(tipX,tipZ,midX,midZ)=>{
      const heavy=/^(gantry|billboard|tree)$/i.test(t);
      const ob={x:midX,z:midZ,tipX,tipZ,scope:p.scope,base:p.base??0,r:clamp(len*.38,1.5,3.8),life:dims.stay,fromRat:!!fromRat,cause,type:t,heavy};
      fallenObstacles.push(ob);
      if(fallenObstacles.length>28)fallenObstacles.shift();
      CL3.markHazard(midX,midZ,Math.max(2.8,len*.44),ob.base,ob);
      const landP={x:tipX,z:tipZ,base:ob.base,y:ob.base+.35,scope:'street'};
      WRECK3.plume(landP,'dust',1.15,heavy?1.45:1.0);
      WRECK3.scatter(landP,isTree?'green':'metal',heavy?16:9,heavy?1.35:.95);
      if(Math.hypot(tipX-rat.x/TILE,tipZ-rat.y/TILE)<24){
        G.shake=Math.max(G.shake,heavy?.62:.34);G.shakeT=.14;
      }
      // 倒伏砸到路面车辆和行人
      const rHit=heavy?2.4:1.65;
      if(WorldManager.layer()==='street'){
        for(const n of G.npcs){
          if(n.dead||n.rail||n.vehicleSeat||n.launched||!NpcSafety.sameLevel(n,ob))continue;
          if(Math.hypot(n.x/TILE-tipX,n.y/TILE-tipZ)<rHit || Math.hypot(n.x/TILE-midX,n.y/TILE-midZ)<rHit*.8){
            beginHumanSlip(n,1.4);
          }
        }
        CL3.impactCars(tipX,ob.base,tipZ,rHit+1.2,(car,mesh)=>{
          if(car.effect?.crashed)return;
          if(Math.hypot(car.x-tipX,car.z-tipZ)<=rHit+.8){
            Evidence.within(cause,heavy?TrafficContact.crashTraffic:TrafficContact.skidTraffic,car,mesh,fromRat,heavy?'impact':'被倒伏物砸中！');
          }
        });
      }
    });
    fallen.source=o;
  }
  return {utility,water};
})();
