// Secret ending. Recruit the island's actual residents as soon as the
// passenger reaches dry sand. No new actors, markers or combat prompts.
const TIDE_SWARM=(()=>{
  'use strict';
  let scene=null;
  const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v);
  const tau=2*Math.PI;
  function begin(){
    if(scene||G.over)return;
    CITYCATS.ensureArea();
    const x=rat.x/TILE,z=rat.y/TILE;
    const locals=[];
    for(const c of G.cats){
      if(c.dead||c.floor!==0||!TIDE_SITE.sanctuary(c.x/TILE,c.y/TILE))continue;
      const dx=c.x/TILE-x,dz=c.y/TILE-z;
      if(Math.abs(dx)>16||Math.abs(dz)>23||!CITYCATS.direct(c,rat.x,rat.y))continue;
      locals.push({c,dx,dz,angle:Math.atan2(dz,dx),distance:Math.hypot(dx,dz)});
    }
    // Match each cat to a nearby arc so the first wave stays in front
    // of the second. Stagger the pounce and preserve the cat's own gait.
    if(locals.length<3)return;
    locals.sort((a,b)=>a.distance-b.distance);
    const pack=[];
    for(const [count,radius] of [[9,1.68],[14,2.86],[15,4.15]]){
      const group=locals.splice(0,count).sort((a,b)=>a.angle-b.angle);
      for(const [i,o] of group.entries()){
        const a=tau*(i+.57)/group.length-Math.PI;
        o.a=a+.077*Math.sin(i*3.68+radius);
        o.r=radius+.15*Math.sin(i*2.71);
        o.start=.25+(pack.length%5)*.079;
        o.duration=.95+Math.min(1.22,o.distance*.088);
        o.c.state='chase';o.c.hunt=true;
        o.c.ang=o.angle+Math.PI;
        o.c.path=[];o.c.vx=o.c.vy=0;
        pack.push(o);
      }
    }
    scene={t:0,x,z,pack,y:TIDE_SITE.hillY(x,z)};
    rat.vx=rat.vy=rat.dashT=rat.charge=0;
    rat.charging=rat.sprinting=false;
    rat.ang=-Math.PI/2;
    for(let j=0;j<pack.length;j+=5)G3.catAction(pack[j].c,'hiss',.56);
    if(AU.ok)AU.sfx('a_cat_hiss',{x:rat.x,y:rat.y,gain:.88});
  }
  function tick(dt){
    if(!scene||dt<=0||G.over)return;
    const s=scene,t=s.t+=dt;
    const big=rat.hero==='capybara';
    rat.ang=-Math.PI/2+Math.sin(t*3.17)*.64*ease(t/.84);
    let close=0;
    for(const [i,o] of s.pack.entries()){
      const c=o.c,v=ease((t-o.start)/o.duration);
      const attack=Math.min(1,Math.max(0,(t-3.04-.066*(i%5)-.014*i)/.47));
      const r=o.r-ease(attack)*(i<9?(big?.91:1.22):i<23?1.32:1.73);
      const a=o.a+.13*Math.sin(i*1.92+t*1.54)*v;
      let x=s.x+o.dx*(1-v)+Math.cos(a)*r*v;
      let z=s.z+o.dz*(1-v)+Math.sin(a)*r*v;
      if(z>TIDE_SITE.offshore.land-.16&&Math.abs(x-TIDE_SITE.offshore.x)>3.16){
        x=clamp(x,TIDE_SITE.offshore.x-3.16,TIDE_SITE.offshore.x+3.16);
      }
      c.vx=(x*TILE-c.x)/dt;c.vy=(z*TILE-c.y)/dt;
      c.ang=Math.atan2(s.z-z,s.x-x);
      c.x=x*TILE;c.y=z*TILE;
      c.deckY=TIDE_SITE.hillY(x,z)+4*attack*(1-attack)*(i<9?.56:.26);
      if(attack>0&&!o.pouncing){
        o.pouncing=true;
        G3.catAction(c,'bite',.82);
      }
      // Some cats start on the sand beside the landing. Only a pounce
      // that actually reaches the player can count towards the catch.
      if(attack>.5&&Math.hypot(c.x-rat.x,c.y-rat.y)<TILE*(big?1.12:.7))close++;
    }
    if(t>=2.32&&!s.hiss){
      s.hiss=true;
      if(AU.ok)AU.sfx('a_cat_hiss',{x:rat.x,y:rat.y,gain:1.18});
    }
    if(close>=3&&!s.caught){
      s.caught=t;sfx.caught();C3.kick(.94,.24);UI3.pulse('bad');
    }
    if(s.caught&&t-s.caught>=.68){
      G.lives=0;
      gameOver(false,'swarm');
    }
  }
  function camera(cam){
    if(!scene)return;
    const {t,x,z,y}=scene;
    const pan=ease(t/3.3),lunge=ease((t-3.1)/.63);
    const a=pan*.82,r=6-pan*1.52-lunge*2.25,shake=lunge*(1-ease((t-3.63)/.45));
    const old=cam.position.clone(),q=cam.quaternion.clone();
    cam.position.set(x+Math.sin(a)*r+shake*Math.sin(45*t)*.04,y+2.88+pan*1.38-lunge*2.75,z+Math.cos(a)*r);
    cam.lookAt(x,y+.29,z-2*(1-ease(t/2)));
    const blend=ease(t/.82);
    cam.position.lerp(old,1-blend);cam.quaternion.slerp(q,1-blend);
    cam.updateMatrixWorld(true);
  }
  return {begin,tick,camera,active:()=>scene!==null,reset(){scene=null;}};
})();
