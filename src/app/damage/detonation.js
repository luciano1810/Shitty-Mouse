// 延时引爆在独立的队列推进。命中时使用当时的层和来源，保留物理物件在引爆前的运动。
const Detonation=(()=>{
  const {addFloorBreach}=StructuralDamage;
  function detonate(p,r,power,source){
    if(p.scope==='street')CL3.markHazard(p.x,p.z,Math.max(4.4,r),p.base??0);
    if(p.scope==='attic'&&G.floor===1)
      addFloorBreach(OldTownBuildings.home.id,1,p.x,p.z,clamp(r*.42,1.35,2.55),false,p.fromRat);
    else if(G.inBuilding && G.inBuilding.level>=1 && p.scope===G.inBuilding.id+':'+G.inBuilding.level){
      addFloorBreach(G.inBuilding.id,G.inBuilding.level,p.x,p.z,clamp(r*.42,1.35,2.55),false,p.fromRat);
    }
    CX.blast(p.x*TILE,p.z*TILE,G.floor,{R:r*TILE,power,from:'car',source:source??{ratCrash:p.fromRat},base:p.base,scope:p.scope});
  }
  function chain(e){
    const {vehicle,fromRat,large}=e,p={...e.p,fromRat};
    const roll=large?blastRoll(6.5,1.98,1.88,2.22):vehicle?blastRoll(5.5,1.68,1.54,1.82):blastRoll(4.35,1.42,1.32,1.49);
    if(vehicle){
      G.carExplodes=(G.carExplodes||0)+1;Assignments.tick('carexplode',1);
    }
    if(e.wreck){
      e.wreck.exploded=true;e.wreck.burning=0;e.wreck.delayEntry=null;
      WRECK3.explodeCarWreck(e.wreck);
    }
    if(e.air)TIDE_WRECKAGE.ignite(e.air);
    else WRECK3.carBlast(p,roll.r*.95,e.wreck??null);
    WRECK3.scatter(p,'metal',Math.round(20*roll.scale),1.82*roll.scale);
    WRECK3.scatter(p,'fire',Math.round(34*roll.scale),2.0*roll.scale);
    WRECK3.plume(p,'wreck',6.2*(.92+Math.random()*.22),(large?2.25:1.58)*roll.scale);
    const dist=Math.hypot(rat.x/TILE-p.x,rat.y/TILE-p.z);
    if(dist<26){
      const prox=1-dist/26;
      sfx.carExplode();addNoise(40,p.x*TILE,p.z*TILE,p);
      G.shake=Math.max(G.shake,1.15+.38*prox);G.shakeT=.28;
      G.hitStop=Math.max(G.hitStop||0,(.026+.028*prox)*(large?1.25:1));
      C3.kick((.82+.95*prox)*(large?1.2:1),.34);
    }
    detonate(p,roll.r,roll.power,{ratCrash:fromRat});
  }
  return {detonate,chain};
})();
