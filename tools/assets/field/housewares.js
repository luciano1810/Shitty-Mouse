// 用实际载物台与动画实例检查陈列、原件散开和手持工具。仅在临时测试副本中加载。
// views conserve-can=43
// views sorting-can=66 sorting-toy=48 sorting-fan=66
// views broom-curb=21 broom-approach=9 broom-floor=19 broom-stroke=27 broom-rise=22
// views debris-can=73 debris-can2=85 debris-pot=93 debris-bucket=68 debris-toy=58 debris-fan=82
// views atticface-spot=56 atticface-side atticface-ramp atticface-after=75 reborn-attic
// views fitting-key=17 fitting-sweeper=27 fitting-glass=22 fitting-pot=32
// views tipped-fan=72 tipped-can=63 tipped-toy=55 tipped-yarn=53 tipped-box=71 tipped-slipper=58 tipped-boots=62 tipped-remote=72 tipped-bucket=63 tipped-pot=63 tipped-pfan=106
// views tipped-lamp2=66 tipped-can2=52 tipped-fan2=92 tipped-bell=85 tipped-box2=67 tipped-clock=66
// views tasting-sweets tasting-garnish
// views worktop-lay worktop-low worktop-plates worktop-edge
// views scuff-box scuff-pot scuff-lamp2 scuff-clock scuff-fan scuff-remote
// views spares-fan=64 spares-can=42 spares-toy=40 spares-yarn=45 spares-box=54 spares-slipper=51 spares-boots=58 spares-remote=49 spares-bucket=54 spares-pot=54 spares-pfan=95
// views spares-lamp2=47 spares-can2=42 spares-fan2=85 spares-bell=81 spares-box2=52 spares-clock=48
// views grasp-phone=23 grasp-sidearm=12 grasp-case=33 grasp-tote=26 grasp-paper=28 grasp-cane=30 grasp-jar=24 grasp-sweep=27 grasp-walk=22 grasp-damp=30 grasp-lamp-night=28 grasp-flash-night=22
{
  const gear=id=>G.items.find(o=>o.id===id&&!o.city);
  const pos=v=>Object.assign(rat,{x:(v[0]+1.51)*TILE,y:(v[1]+1.17)*TILE,inv:70,vx:0,vy:0});
  const centre=m=>m.getWorldPosition(new THREE.Vector3());
  let foods=[];
  routes.tasting=routes.worktop=a=>{
    const o=gear('pot'),x=o.x/TILE,z=o.y/TILE,top=ActorModels.itemLift.get(o);
    switchFloor(0);pos([x,z]);
    for(const f of foods)ItemStore.take(f);
    const sweet=['sweets','garnish'].includes(a);
    foods=(sweet?['ice','durian','glow','rainbow']:a==='edge'||a==='plates'?['milk','cheese','soda','chili']:['coffee','rice','fish','banana']).map((type,i)=>{
      const f=ItemStore.dropFood({type,x:(x-.273+.307*i)*TILE,y:(z+(sweet?.236:.311))*TILE,floor:0,deckY:top});
      f.pop=1;f.born=6;
      return f;
    });
    const at=[x+.17,top+.092,z+.264];
    look(a==='garnish'||a==='edge'||a==='low'?[x+.629,top+.212,z+1.151]:[x+.22,top+.922,z+.907],at,53);
    report=()=>{
      const heights=foods.map(f=>new THREE.Box3().setFromObject(ActorModels.tracked.foods.get(f).group.children[0],true).min.y);
      note('clearance',heights.map(h=>h-top));
      check(heights.every(h=>Math.abs(h-top)<.012),'food support');
    };
  };
  function parts(id,subject){
    const o=gear(id);
    switchFloor(o.floor);
    const x=o.x/TILE,z=o.y/TILE,h=ActorModels.itemLift.get(o),base=o.floor?FLOOR1_Y:0;
    pos([x,z]);
    if(subject==='conserve'){
      for(const c of G.cats){
        Object.assign(c,{x:HX(4)*TILE,y:HY(10)*TILE,floor:0,vx:0,vy:0});
      }
      rat.hidden=8;
    }
    if(subject==='sorting'){
      rat.hidden=60;
      for(const q of [...G.cats,...G.owners]){
        if(q.floor!==o.floor||Math.hypot(q.x-x*TILE,q.y-z*TILE)>6*TILE)continue;
        Object.assign(q,{x:HX(19)*TILE,y:HY(10)*TILE,vx:0,vy:0});
      }
    }
    if(subject==='debris'&&id==='toy')for(const c of G.cats.filter(q=>q.floor===o.floor))c.x-=4*TILE;
    const split=!['scuff','fitting'].includes(subject);
    const [cx,y,cz]=({box:[-.12,.216,.196],pot:[.051,.081,.116],lamp2:[-.008,.146,.049],
      clock:[.074,.285,.077],fan:[-.042,.012,.117],remote:[0,.023,.033]})[id]||[0,.068,0];
    const b=new THREE.Box3(),v=new THREE.Vector3(),d=new THREE.Vector3();
    let done=false,found;
    look([x+.48,h+.77,z+.715],[x,h+.165,z],58);
    post=()=>{
      const m=ActorModels.tracked.items.get(o);
      if(!done&&m&&frames>=1){
        const hit={x:x+cx,y:h+y,z:z+cz,base,scope:WorldManager.layer(),dx:0,dz:-1};
        const removed=CITYDAMAGE.damage(o,split?1000:1,false,true,hit);
        check(split===removed,'gear hit');
        done=true;
      }
    };
    const bits=()=>R3.scene.children.filter(m=>m.name.startsWith('broken:'+id+':')&&m.visible);
    drive=()=>{
      if(!split){
        const dist={box:.463,pot:.292,lamp2:.293,clock:.34,fan:.361,remote:.19}[id];
        const up=id==='fan'||id==='remote';
        look([x+cx+.35*dist,h+y+dist*(up?.96:.38),z+cz+dist*(up?.43:.91)],[x+cx,h+y,z+cz],48);
        return;
      }
      found=bits();
      if(!found.length)return;
      b.makeEmpty();
      for(const m of found)b.expandByObject(m,true);
      b.getCenter(v);b.getSize(d);
      const r=Math.max(.27,d.x*.73,d.z*1.03,d.y*1.24);
      const sign=id==='pot'||id==='fan'?-1:1;
      if(subject==='conserve')return look([v.x-.13*r,v.y+.722*r,v.z+.865*r],v.toArray(),55);
      if(subject==='sorting'){
        const v1={can:[-.2,.05],toy:[.19,-.24],fan:[-.31,.14]}[id];
        return look([v.x+v1[0]*r,v.y+.937*r,v.z+v1[1]*r],v.toArray(),62);
      }
      if(subject==='debris'){
        const [u,w,l]=({fan:[-.21,1.068,.132],toy:[.13,.91,.64],can:[-.16,.803,.73],can2:[.34,.79,.78],
          pot:[.042,1.012,-.51],bucket:[-.09,.956,.63]})[id];
        return look([v.x+u*r,v.y+w*r,v.z+l*r],v.toArray(),56);
      }
      if(subject==='tipped'){
        const xx=id==='fan'?.34:-.09;
        return look([v.x+xx*r,v.y+1.033*r,v.z+.48*r*sign],v.toArray(),59);
      }
      look([v.x-.22*r,v.y+.905*r,v.z+.54*r*sign],v.toArray(),57);
    };
    report=()=>{
      if(split){
        note('parts',{id,base,top:h,count:found.length,span:d.toArray(),min:b.min.y});
        check(!G.items.includes(o)&&found.length>1&&b.min.y>base-.018,'unseated parts');
      }else{
        const m=ActorModels.tracked.items.get(o),mask=m.group.children.find(c=>c.material?.tidePortal)?.material.tidePortal;
        check(mask&&BuildingCuts.data(mask)[3]<-6.5,'lost local wound');
      }
    };
  }
  routes.spares=routes.scuff=routes.tipped=routes.debris=routes.sorting=routes.conserve=parts;
  routes.fitting=a=>parts(({key:'remote',sweeper:'fan',glass:'lamp2'})[a]||a,'fitting');
  function loft(a){
    switchFloor(1);
    const grid=MAP[1].grid;
    let tx=HX(12),tz;
    for(let i=3;i<14;i++){
      if(grid[HY(i)][tx]==='#'&&grid[HY(i)][tx-1]!=='#'&&grid[HY(i)][tx+1]!=='#'){tz=HY(i);break;}
    }
    if(tz==null)throw Error('attic divider missing');
    const x=tx+.5+CONTACT3.partition(tx,tz).w*.5,z=tz+.193,y=FLOOR1_Y+CONTACT3.mouse.height*.62;
    Object.assign(rat,{x:(x+1.23)*TILE,y:z*TILE,vx:0,vy:0,inv:80,ang:Math.PI});
    const hit={x,z,y:FLOOR1_Y,dx:-1,dz:0,base:FLOOR1_Y,directAnimal:true};
    if(a==='spot')damageWall(tx,tz,2,false,true,hit);
    if(a==='after')damageWall(tx,tz,100,false,true,hit);
    const edge=a==='side'||a==='ramp';
    look(edge?[x+.273,y+.174,z+(a==='side'?.78:-.89)]:[x+.818,y+.198,z+.146],[x,y,z],53);
    report=()=>{
      const spots=marks.filter(m=>m.tile?.x===tx&&m.tile?.y===tz&&m.meshes.size);
      note('loft',{tx,tz,x,y,z,spots:spots.map(m=>[m.x,m.y,m.z]),tile:grid[tz][tx]});
      if(a==='after'||a==='attic')check(!spots.length&&grid[tz][tx]===(a==='after'?'x':'#'),'lingering scar');
      else check(spots.length===1&&Math.hypot(spots[0].x-x,spots[0].z-z,spots[0].y-y)<.005,'divider offset');
    };
  }
  routes.atticface=loft;
  const rebornRoute=routes.reborn;
  routes.reborn=(a,k,s)=>a==='attic'?loft(a):rebornRoute(a,k,s);
  let n,mess;
  routes.broom=routes.grasp=phase=>{
    const a=({curb:'sweep',approach:'walk',floor:'damp',stroke:'damp',rise:'sweep'})[phase]||phase;
    if(mess&&G.poops.includes(mess))G.poops.splice(G.poops.indexOf(mess),1);
    switchFloor(0);
    const home=['damp','lamp','flash'].includes(a),tool=a==='damp'||a==='walk'||a==='sweep';
    if(n&&!n.homeLandlord&&G.npcs.includes(n))G.npcs.splice(G.npcs.indexOf(n),1);
    const x=home?HX(19):1468,z=home?HY(15.5):149;
    if(!home)CITYGAME.goto(x,z);
    pos([x,z]);
    n=home?G.owners.find(o=>o.homeLandlord):spawnNPC('staff',x,z,{seed:347});
    const held=({case:'briefcase',tote:'bag',paper:'shopping',cane:'cane',jar:'bottle'})[a];
    if(!home){
      n.look={...n.look,prop:held||'none',bag:false,hasUmb:false,hand:'right'};
      G.npcs.push(n);
    }
    Object.assign(n,{x:x*TILE,y:z*TILE,ang:Math.PI/2,floor:0,serviceCrew:tool&&!home,
      cameraman:a==='phone'||a==='sidearm',backUntil:G.t+10,torch:home&&!tool?1:0,state:tool?'mop':held?'walk':'watch',vx:0,vy:a==='walk'?63:0});
    if(tool){
      n.t=n.mopT=0;
      if(home){
        Object.assign(rat,{x:(x-5.5)*TILE,y:(z-2.4)*TILE,hidden:90});
        n.caughtCd=60;n.path=[];n.pathT=0;
      }
      mess=n.mopTarget=Stains.add({x:x*TILE,y:(z+(a==='walk'?2:.56))*TILE,floor:0,type:'banana',r:12,life:0,seed:3.1,
        runny:.74,smear:.04,fresh:1,washed:0,grip:1,hot:1});
      note('stage',{tool,a,clean:cleanable(n,n.mopTarget)});
    }
    const tracked=ActorModels.tracked[home?'owners':'npcs'];
    const name=held?'hand:'+held:tool?home?'human:mop':'crew:broom':home?'hand:torch':'witness:phone';
    const live=()=>{let m;tracked.get(n)?.group.traverse(q=>{if(q.name.startsWith(name))m=q;});return m;};
    look([x-.88,1.34,z+1.74],[x,.89,z],58);
    drive=()=>{
      const m=live();
      if(!m)return;
      const p=centre(m);
      if(a==='lamp'||a==='walk'||phase==='stroke'||phase==='rise'){
        const foot=centre(tracked.get(n).group);
        return look([foot.x-1.14,1.275,foot.z+1.83],[foot.x,.821,foot.z+.22],53);
      }
      if(a==='sidearm')return look([p.x+.472,p.y+.063,p.z-.177],p.toArray(),46);
      const r=tool?.83:held?a==='cane'?1.24:.535:home?.59:.353;
      if(a==='cane')p.y-=.32;
      if(tool)p.y+=.123;
      if(held&&a!=='cane')p.y-=.076;
      look([p.x+r*.485,p.y+r*(tool?.38:.21),p.z+r*.899],p.toArray(),52);
    };
    report=()=>{
      let m=live(),show=!!m;
      note('joint',{name,state:n.state,at:m?centre(m).toArray():null});
      while(m){show&&=m.visible;m=m.parent;}
      check(show,'missing hand model '+name);
    };
  };
}
