// views convoy-curb-rain=153
// views convoy-pass-rain=203 convoy-panic-rain=72 convoy-escape-rain=117
{
  let was;
  routes.convoy=(a,key,sky)=>{
    const arc=Chapter2Arcade;
    if(!arc.van){
      CITYGAME.goto(arc.TEA.x,arc.TEA.z);
      arc.startFromEastPlaza(null);arc.use({kind:'ch2Tea'});
      Stains.add({x:arc.TEA.x*TILE,y:arc.TEA.z*TILE,r:26,type:'banana',slipLife:18,runny:0,smear:0,
        fromRat:true,floor:0,seed:1});
      arc.update(1/60);
    }
    const c=arc.van;
    if(!c)throw Error('no story vehicle');
    const n=EventNPCs.actors(c)[0],r=n.eventNpc,root=R3.scene.getObjectByName('story:ch2_propaganda_van');
    const enter=a==='pass',on=enter;
    const dest=()=>Math.hypot(c.x/TILE-179,c.y/TILE-35);
    if(a==='curb'){
      CITYGAME.goto(175.5,31.5);rat.inv=90;
      for(let i=0;i<1100&&!c.crashed&&!c.greeted;i++)arc.update(1/60);
      was={x:n.x/TILE,y:n.deckY,z:n.y/TILE};
      n.state='flee';n.fear=1.8;n.stun=0;
    }else if(enter){
      for(let i=0;i<850&&!c.crashed&&!c.greeted&&dest()>7.05;i++)arc.update(1/60);
      CITYGAME.goto(175.5,31.5);
      rat.inv=90;
      note('start',[c.x/TILE,c.y/TILE,c.ang,c.speed,rat.x/TILE,rat.y/TILE]);
    }else if(a==='panic'){
      was={x:n.x/TILE,y:n.deckY,z:n.y/TILE};
      // 用真实的离车条件触发恐慌，保留后续移动、转向、避让和落地的正常执行顺序。
      n.state='flee';n.fear=1.8;n.stun=0;
    }else if(a==='escape'){
      n.fear=0;n.state='walk';n.fleeGoal=null;
    }
    let miss=0,offset=0,rig=0,cars=0,checked=0,climb=0,low=1e5,high=-1e5;
    const local=(x,y,z)=>root.localToWorld(new THREE.Vector3(x,y,z)).toArray();
    drive=()=>{
      root.updateMatrixWorld(true);
      if(enter)look(local(3.88,.27,-2.56),local(0,1.365,-.042),53);
      else if(a==='curb'){
        const x=n.x/TILE,z=n.y/TILE,side=x>c.x/TILE?1:-1;
        look([x+side*1.23,.66,z-3.1],[x,.892,z],55);
      }
      else look(local(3.48,.73,-2.6),[n.x/TILE,.91,n.y/TILE+.14],61);
    };
    function visible(m){
      if(!m)return false;
      while(m&&m!==R3.scene){if(!m.visible)return false;m=m.parent;}
      return m===R3.scene;
    }
    post=()=>{
      const actor=ActorModels.tracked.npcs.get(n)?.group;
      if(!frames||frames%45===0)note('pose',[frames,c.x/TILE,c.y/TILE,c.speed,c.ang,c.greeted,c.holdT,
        n.x/TILE,n.y/TILE,n.deckY,n.state,r.ai,visible(root),visible(actor)]);
      const distance=Math.hypot(n.x-rat.x,n.y-rat.y)/TILE;
      let near=0;CL3.nearCars(c.x/TILE,c.y/TILE,15,o=>{if(o!==c.lane)near++;});
      cars=Math.max(cars,near);
      if(frames<2||distance>17.5)return;
      if(!visible(actor)||!visible(root))miss++;
      if(on){
        const p=root.worldToLocal(new THREE.Vector3(n.x/TILE,n.deckY,n.y/TILE));
        offset=Math.max(offset,Math.hypot(p.x,p.y-c.h/TILE*(.5955+.031/1.66),p.z+c.w/TILE*.275));
        if(actor)rig=Math.max(rig,actor.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(n.x/TILE,n.deckY,n.y/TILE)));
      }else if(actor){
        const ground=WorldManager.standingHeight(n);
        climb=Math.max(climb,Math.abs(actor.position.y-ground));
        low=Math.min(ground,low);high=Math.max(ground,high);
      }
      checked++;
    };
    report=()=>{
      note('broadcast',{checked,miss,offset,rig,cars,climb,low,high,stage:arc.stage,attached:r.platformY,departed:r.disrupted,
        c:[c.x/TILE,c.y/TILE,c.ang,c.crashed],speaker:[n.x/TILE,n.deckY,n.y/TILE,n.state],was});
      check(checked>3&&miss===0,'missing vehicle or presenter');
      check(!c.crashed&&arc.stage===3,'unscheduled crash');
      if(on)check(r.platformY!=null&&offset<.002&&rig<.002,'driver detached');
      else check(r.disrupted&&n.deckY==null&&climb<.025,'presenter still suspended');
    };
  };
}
// views pavement-ledge=33
// views pavement-road=13 pavement-step=14 pavement-pass=13
// views spread-retained=608
// views spread-court=841
// views mazehedge-inside=31 mazehedge-notch-rain=81 mazehedge-exposed=142 mazehedge-after=212
// views hedgecut-slot=38 hedgecut-end=121 hedgecut-clipped=147
// views hedgecut-joint-night=12
// views hedgebend-face=18 hedgebend-crown-night=12 hedgebend-trim-rain=24 hedgebend-open-rain=99 hedgebend-turn=12
// views borders-planks=25 borders-storm-rain=59 borders-crews-rain=166
// views setbackrow-planks=19
// views setbackrow-aisle=24 setbackrow-rim setbackrow-cut=12 setbackrow-finish=117
{
  let trail;
  routes.pavement=a=>{
    if(!trail){
      CITYGAME.goto(174.5,36.5);
      const n=spawnNPC('commuter',174,37,{seed:2250});
      n.floor=0;n.stun=9;G.npcs.push(n);rat.inv=60;
      const y=(x,z)=>CONTACT3.heightAt(x,z,0);
      let chosen;
      for(let z=35.15;z<39.6&&!chosen;z+=.11)for(let x=173.2;x<177.3;x+=.04){
        const lo=y(x,z),hi=y(x-.16,z);
        if(hi-lo>.072&&hi-lo<.21&&!CONTACT3.blocked((x-.1)*TILE,z*TILE,11,0,1.8)){
          chosen={x,z,n};break;
        }
      }
      if(!chosen)throw Error('missing sidewalk seam');
      trail=chosen;
    }
    const {x,z,n}=trail;
    let max=0,low=10,high=-10;
    const walk=t=>{
      const offset=a==='road'?.38-.32*t:a==='step'?.06-.22*t:a==='ledge'?.18-.51*t:-.16-.31*t;
      Object.assign(n,{x:(x+offset)*TILE,y:z*TILE,vx:0,vy:0,ang:Math.PI,stun:9});
      look([x-.36,.318,z+1.61],[x,.41,z],55);
    };
    walk(0);
    post=()=>{
      const h=WorldManager.standingHeight(n),m=ActorModels.tracked.npcs.get(n)?.group;
      if(m&&frames>0){
        max=Math.max(max,Math.abs(h-m.position.y));low=Math.min(h,low);high=Math.max(h,high);
      }
      walk((frames+1)/(Tide.fieldFrames-1));
    };
    report=()=>{
      note('step',{x,z,low,high,max});
      check(low<1&&max<.003&&(!['ledge','step'].includes(a)||high-low>.07),'road support stale');
    };
  };
  let cut,cluster;
  const middle=o=>[(o.box.x0+o.box.x1)*.5,(o.box.z0+o.box.z1)*.5];
  const parkAssets=()=>PartIndex.query(295,0,195,343,4).filter(o=>o.family==='park'&&!o.broken&&o.fragments?.length);
  const dist=(a,b)=>{const [u,v]=middle(a),[x,z]=middle(b);return Math.hypot(u-x,v-z);};
  routes.spread=a=>{
    const items=parkAssets(),bikes=items.filter(o=>o.type==='bike');
    const scores=bikes.map(o=>{
      const [x,z]=middle(o);
      let score=0;
      for(let i=0;i<12;i++){
        const u=x+5.7*Math.cos(TAU*i/12),v=z+5.7*Math.sin(TAU*i/12);
        if(CONTACT3.sight(x*TILE,z*TILE,u*TILE,v*TILE))score+=1;
        if(!CONTACT3.blocked(u*TILE,v*TILE,12,0,1.55))score+=.6;
      }
      const nearby=PartIndex.query(x,.8,z,9,3);
      score-=nearby.filter(p=>p.box.y1>1.65&&p.box.y0<10).length*.35;
      return {o,score};
    }).sort((a,b)=>b.score-a.score);
    const p=scores[0];
    const [x,z]=middle(p.o);
    CITYGAME.goto(x-1.9,z+1.75);rat.inv=80;
    note('bike',{x,z,paint:p.o.framePaint,total:scores.length,score:p.score});
    check(CITYDAMAGE.damage(p.o,1000,false,true),'failed to detach bicycle');
    look([x+.71,8.56,z+1.15],[x,.2,z],61);
  };
  function segments(o){
    const b=o.box,[x,z]=middle(o),w=(b.x1-b.x0)*.5,d=(b.z1-b.z0)*.5;
    return [-1,1].map(sign=>({x:w>d?x+sign*(w-.25):x,z:d>w?z+sign*(d-.25):z,
      dx:w>d?-sign:0,dz:w>d?0:-sign,o,len:2*Math.max(w,d)-.5}));
  }
  routes.mazehedge=routes.hedgecut=routes.hedgebend=a=>{
    const slot=a;
    a=({inside:'crown',notch:'trim',exposed:'open',after:'turn',slot:'trim',end:'open',clipped:'turn',joint:'crown'})[a]||a;
    if(!cut){
      const edges=parkAssets().filter(o=>o.type==='hedgeSeg'&&o.box.y1>1.5&&o.box.y1<2.3).flatMap(segments);
      const left=edges.filter(s=>s.dx&&s.len>1.34),right=edges.filter(s=>s.dz&&s.len>1.34);
      let best=-Infinity;
      for(const h of left)for(const q of right){
        if(Math.hypot(h.x-q.x,h.z-q.z)>.38)continue;
        const x=h.x+h.dx*1.81,z=h.z+q.dz*1.81;
        const score=(CONTACT3.blocked(x*TILE,z*TILE,11,0,2)?0:40)+Math.min(8,h.len)+Math.min(8,q.len)-
          PartIndex.query(x,1,z,2.24,2).filter(o=>o.box.y1>.6).length-.1*Math.abs(h.len-q.len);
        if(score>best){best=score;cut={h,q,x:h.x,z:h.z};}
      }
      if(!cut)throw Error('no hinge '+edges.length+JSON.stringify(edges.slice(0,7).map(q=>q.o.box)));
      CITYGAME.goto(cut.x+cut.h.dx*1.44-.5,cut.z+cut.q.dz*1.44-.5);
      rat.inv=100;
    }
    const {x,z,h,q}=cut,at=(u,v,y)=>[x+h.dx*u,y,z+q.dz*v],p=h.o.box.y1;
    if(a==='trim')CITYDAMAGE.damage(h.o,.5,false,true,{x:x+h.dx*.43,y:p-.19,z});
    if(a==='open')CITYDAMAGE.damage(h.o,1000,false,true);
    if(a==='turn')CITYDAMAGE.damage(q.o,1000,false,true);
    const near=a==='crown'||a==='trim';
    if(['inside','notch','exposed','after'].includes(slot))look(at(1.35,1.6,2.79),at(.817,.733,.9),68);
    else if(slot!==a)look(at(1.29,1.45,2.36),at(.64,.48,1.147),69);
    else
    look(near?at(1.28,1.22,p+.5):at(1.535,1.661,2.53),near?at(.21,.18,p-.135):at(.487,.49,.93),near?39:52);
    report=()=>{
      note('hedge',{x,z,len:[h.len,q.len],top:p,hp:h.o.hp,cut:[h.o.broken,q.o.broken]});
      check(h.o.broken===['open','turn'].includes(a)&&q.o.broken===(a==='turn'),'hedge trim state');
    };
  };
  routes.borders=routes.setbackrow=a=>{
    const slot=a;
    a=({storm:'cut',crews:'finish'})[a]||a;
    if(!cluster){
      const all=parkAssets(),boxes=all.filter(o=>o.flowerBox),cycles=all.filter(o=>o.type==='bike');
      let best=Infinity;
      for(const o of boxes){
        const next=boxes.filter(q=>q!==o).sort((p,q)=>dist(o,p)-dist(o,q))[0];
        const bikes=cycles.slice().sort((p,q)=>dist(o,p)-dist(o,q)).slice(0,2);
        if(!next||bikes.length<2)continue;
        const list=[o,next,...bikes];
        const [x,z]=middle(o),u=list.map(q=>middle(q)[0]),v=list.map(q=>middle(q)[1]);
        const width=Math.max(...u)-Math.min(...u),depth=Math.max(...v)-Math.min(...v);
        const span=Math.max(width/1.5,depth);
        const score=span+Math.max(0,2.55-Math.max(o.box.x1-o.box.x0,o.box.z1-o.box.z0))+
          PartIndex.query(x,1,z,span*.46,1.65).filter(p=>p.box.y1>2.47).length*.24;
        if(score<best){best=score;cluster={list,x:(Math.max(...u)+Math.min(...u))*.5,z:(Math.max(...v)+Math.min(...v))*.5,span};}
      }
      if(!cluster)throw Error('no planters '+[boxes.length,cycles.length]);
      note('row',{targets:cluster.list.map(q=>[q.type,q.box]),boxCount:boxes.length});
    }
    const {x,z,list,span}=cluster;
    CITYGAME.goto(x-.5,z+1);rat.inv=80;
    if(a==='cut')for(const o of list)CITYDAMAGE.damage(o,1000,false,true);
    if(a==='planks'){
      const b=list[0].box,[u,v]=middle(list[0]);
      look([u+.953,.245,v+.495],[u,.127,v],44);
    }else if(a==='rim'){
      const b=list[0].box,[u,v]=middle(list[0]),east=(b.x1-b.x0)<(b.z1-b.z0);
      look([u+(east?.93:.26),b.y1+.21,v+(east?.29:.96)],[u,b.y1-.059,v],47);
    }else look([x+1.08,span*1.24+4.15,z+1.7],[x,.23,z],54);
    report=()=>{
      note('combined',{x,z,span,cut:list.map(p=>p.broken)});
      check(list.every(o=>o.broken===['cut','finish'].includes(a)),'street debris');
    };
  };
}
