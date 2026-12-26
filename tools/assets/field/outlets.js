// views papers-rack=21 papers-face=21 papers-rear=18 papers-rain=29 papers-late=28 papers-strike=17 papers-shut=153
// views gazette-front=18 gazette-back=15 gazette-lamp=16 gazette-storm=26 gazette-other=23 gazette-first-torn=69 gazette-next-torn=109 gazette-last-torn=167
// views counter-0=159 counter-1=159 counter-2=159 counter-3=159 counter-4=159 counter-5=159 counter-6=159
// views merchant-0=160 merchant-1=160 merchant-2=160 merchant-3=160 merchant-4=160 merchant-5=160 merchant-6=160
{
  let pitches;
  routes.gazette=(a,key,sky)=>{
    if(!pitches){
      const all=PartIndex.query(518,0,286,493,4).filter(o=>o.type==='kiosk'&&o.family==='park'&&o.standView);
      const dist=(u,v)=>Math.hypot(u.standView.x-v.standView.x,u.standView.z-v.standView.z);
      const pigment=o=>o.panelPaint.map(x=>Math.round(x*255)).join('.');
      let best=Infinity;
      for(const o of all){
        const {x,z,nx,nz}=o.standView;
        const list=all.filter(p=>p!==o).sort((p,q)=>dist(o,p)-dist(o,q));
        const b=list.find(p=>pigment(o)!==pigment(p))||list[0];
        const c=list.find(p=>p!==b&&pigment(o)!==pigment(p)&&pigment(b)!==pigment(p))||list.find(p=>p!==b);
        if(!b||!c)continue;
        let score=dist(o,b)+.35*dist(o,c);
        for(const d of [-3.36,3.36])if(CONTACT3.blocked((x+d*nx)*TILE,(z+d*nz)*TILE,17,0,2.15))score+=180;
        if(score<best){best=score;pitches=[o,b,c];}
      }
      if(!pitches)throw Error('missing newsstands '+all.length);
      note('pitches',pitches.map(o=>[o.standView,pigment(o)]));
    }
    const index=a==='other'||a==='next'?1:a==='last'?2:0;
    const o=pitches[index],{x,z,nx,nz}=o.standView;
    const origin=(u,h,d)=>[x+nx*d+nz*u,h,z+nz*d-nx*u];
    CITYGAME.goto(x+2*nx,z+2*nz);rat.inv=90;
    if(['lamp','storm','other'].includes(a)){
      VisualSettings.setHour(21.1);
      if(a!=='lamp')WX.set('rain',{instant:true});
    }
    if(sky==='torn'){
      const parts=extractShards(o);
      note('paint',parts.map(p=>p.slice(-2)));
      check(CITYDAMAGE.damage(o,1000,false,true),'newsstand failed to detach');
      look(origin(1.85,5.08,4.21),[x,.56,z],63);
    }else if(a==='back'||a==='lamp')look(origin(.83,1.64,-3.72),[x,1.27,z],52);
    else look(origin(-.98,1.46,3.78),[x,1.38,z],52);
    report=()=>{
      note('kiosk',{x,z,broken:pitches.map(o=>o.broken)});
      check(pitches.filter(q=>q.broken).length===(sky==='torn'?index+1:0),'kiosk neighbour damage');
    };
  };
  routes.counter=routes.merchant=(a,key)=>{
    marketShot('fresh');
    const v=kiosk,root=v.group,part=v.partRef,mesh=v.counter.geometry,k=v.key;
    const eco=TideStreetEcology,at=(u,h,w)=>[v.wx+u*Math.cos(v.yaw)+w*Math.sin(v.yaw),v.baseY+h,v.wz-u*Math.sin(v.yaw)+w*Math.cos(v.yaw)];
    let held=0,spilt=false,broken=false,attached=true;
    rat.inv=90;
    drive=()=>{
      const d=Math.min(1,Math.max(0,(frames-71)/29));
      if(key==='counter'){
        const p=[[-.093,1.029,1.576,.91],[.073,1.185,1.65,.829],[-.18,1.047,1.852,.591],
          [-.743,1.41,1.83,.849],[.193,1.235,1.546,.904],[-.093,1.273,1.54,1.088],[.27,1.266,1.692,.851]][Number(a)];
        const side=a==='1'?-.2:a==='5'?.19:.514;
        look(at(p[0]+d*side,p[1]+d*1.41,p[2]+d*.946),at(p[0]*(.63-d*.43),p[3]-.451*d,0),55+d*22);
      }else look(at(.71+1.13*d,1.14+2.81*d,3.32+1.63*d),at(0,.92-.59*d,0),52+5*d);
    };
    post=()=>{
      if(frames===30){
        spilt=eco.use({ref:v})&&v.disturbed&&v.counter.geometry!==mesh;
        check(v.platforms.length>0&&v.counter.geometry.lods.length===3,'damaged stall shape lost');
      }
      if(frames===85)broken=CITYDAMAGE.damage(part,1000,false,true);
      if(eco.activeVignettes().get(k)!==v||v.group!==root||v.partRef!==part)attached=false;
      if(attached)held++;
    };
    report=()=>{
      note('seller',{name:v.def.name,kind:v.kind,k,site:[v.wx,v.wz],attached,held,spilt,broken,hidden:!root.visible,anchor:v.platforms.length});
      check(attached&&held===frames,'different stall took over');
      check(spilt&&broken&&v.broken&&eco.destroyed(k)&&!v.platforms.length&&!root.visible,'merchant transition failed');
    };
  };
}
{
  let rackSite;
  routes.papers=a=>{
    if(!rackSite){
      const all=PartIndex.query(518,0,286,727,4).filter(o=>o.type==='kiosk'&&o.family==='park'&&o.standView?.racks);
      let best=-1;
      for(const o of all){
        const {x,z,nx,nz}=o.standView;
        let score=0;
        for(const s of [-1,1])for(const t of [-1,0,1]){
          const u=x+s*nx*3.21+t*nz*.57,v=z+s*nz*3.21-t*nx*.57;
          if(!CONTACT3.blocked(u*TILE,v*TILE,13,0,1.93)&&
            CONTACT3.sight((x+s*nx*.6)*TILE,(z+s*nz*.6)*TILE,u*TILE,v*TILE,o))score+=10;
        }
        score+=o.standView.racks;
        if(score>best){best=score;rackSite=o;}
      }
      if(!rackSite)throw Error('no magazine rack');
      note('stand',{at:rackSite.standView,score:best,n:all.length});
    }
    const o=rackSite,{x,z,nx,nz}=o.standView;
    const at=(u,h,d)=>[x+nx*d+nz*u,h,z+nz*d-nx*u];
    CITYGAME.goto(x+nx*2.38+nz*.87-.5,z+nz*2.38-nx*.87-.5);rat.inv=90;
    if(a==='late'){VisualSettings.setHour(21.01);WX.set('rain',{instant:true});}
    if(a==='strike')check(CITYDAMAGE.damage(o,1000,false,true),'not detached');
    if(['strike','shut'].includes(a))look(at(.75,2.18,3.24),at(0,.79,0),66);
    else if(a==='rack')look(at(.438,1.29,2.05),at(.03,1.25,.53),48);
    else if(a==='rear'||a==='late')look(at(-.528,1.24,-3.18),at(0,1.343,0),63);
    else look(at(.51,1.336,3.23),at(0,1.365,0),62);
    report=()=>{
      const visible=o.fragments.filter(r=>r.attr.array.subarray(r.first,r.end).some(v=>v!==0)).length;
      note('stand state',{total:o.fragments.length,visible,broken:o.broken});
      check(o.broken?visible===0:visible>0,'paper trim visible after destruction');
    };
  };
}
