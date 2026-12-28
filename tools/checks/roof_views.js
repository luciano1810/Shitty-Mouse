// python3 tools/checks/check_roof_views.py --capture verification/roof-views
// 只在临时工程中加载。取景走实际游戏的可见性、天气、阴影和楼体分档。
(()=>{
  'use strict';
  const V=THREE.Vector3,errors=[];
  let it,shot,finished=false,count=0;
  function requireView(ok,label){
    if(!ok)throw Error(label);
    count++;
  }
  function* photograph(name,ids,eye,target,fov,detail=null){
    const cam=Tide.inspectionCamera=new THREE.PerspectiveCamera(fov,1.6,.052,1500);
    Tide.editorPreview=true;
    cam.position.copy(eye);cam.lookAt(target);cam.updateMatrixWorld(true);
    for(let i=0;i<10;i++)yield;
    if(detail){
      requireView(detail.lod===0&&detail.roof.visible&&detail.group.visible&&detail.chunk.visible,
        name+' 未显示近景屋面 '+detail.id+' LOD '+detail.lod);
    }
    const xyz=p=>p.toArray().map(v=>+v.toFixed(3));
    yield {name,ids,eye:xyz(eye),target:xyz(target),fov,hour:CityTime.hour,
      design:detail?.roofPreview?.design||detail?.gardenDesign,roof:detail?.style.roof,lod:detail?.lod};
  }

  // 限定有完整主设施的候选楼。优先选择有副区和水塔、邻楼不遮阳的宽阔屋面。
  function subjects(models,design){
    const list=[];
    for(const b of models){
      const plan=b.roofPreview;
      if(!b.generatedRoof||plan?.design!==design||!ROOFS3.available(b.raw))continue;
      const zone=plan.zones.find(z=>z.kind===design);
      if(!zone)continue;
      const top=b.tiers.at(-1),bb=FacadeShape.polyBBox(top.poly);
      const shade=models.some(n=>n!==b&&n.height>b.height+4&&
        Math.hypot(n.cx-b.cx,n.cz-b.cz)<Math.max(n.w,n.d)*.5+22);
      const score=zone.w*zone.d+Math.sqrt(bb.w*bb.d)+plan.zones.length*5+
        (plan.tank?7:0)+Math.min(b.height,24)*.42-(shade?26:0)-(zone.q===0?5:0);
      list.push({b,zone,bb,score});
    }
    requireView(list.length,design+' 缺少主设施');
    return list.sort((a,b)=>b.score-a.score);
  }
  // 相机立在设施朝向屋内的一侧。不同大小的楼按屋面四角的透视投影计算取景距离。
  function* overview(name,{b,zone,bb},tilt,offset){
    const roof=CB3.rooftop(b.id);
    const angle=zone.q*Math.PI/2+Math.PI+offset;
    const fov=51,tan=Math.tan(fov*Math.PI/360);
    const center=new V(bb.x0+bb.w/2,roof.base+.35,bb.z0+bb.d/2);
    const back=new V(Math.sin(angle)*Math.cos(tilt),Math.sin(tilt),Math.cos(angle)*Math.cos(tilt));
    const side=new V(Math.cos(angle),0,-Math.sin(angle)),up=new V().crossVectors(back,side);
    let distance=0;
    function fit(x,y,z){
      const v=new V(x,y,z).sub(center);
      distance=Math.max(distance,v.dot(back)+Math.max(Math.abs(v.dot(side))/1.6,Math.abs(v.dot(up)))/(.89*tan));
    }
    for(const x of [bb.x0,bb.x1])for(const z of [bb.z0,bb.z1]){
      fit(x,roof.base-.72,z);fit(x,roof.base+1.55,z);
    }
    for(const o of roof.items)fit(o.x,o.top+.28,o.z);
    VisualSettings.setHour(back.x<0?14.15:9.85);
    yield* photograph(name,[b.id],center.clone().addScaledVector(back,distance),center,fov,b);
  }
  // 以屋面实际设备和检修通道筛选前景。检验鼠能落在拍摄位置，避免把它放进模型里。
  function* closeup(name,list,hero){
    for(const {b,zone} of list){
      const r=CB3.rooftop(b.id),a=zone.q*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
      const at=(u,h,v)=>new V(zone.x+c*u+s*v,r.base+h,zone.z-s*u+c*v);
      const clear=p=>r.shape(p.x,p.z)!=null&&!r.items.some(o=>
        Math.abs(p.x-o.x)<o.w/2+.32&&Math.abs(p.z-o.z)<o.d/2+.32);
      for(const u of [.57,-.57,1.21,-1.21,0]){
        const foot=at(u,0,-zone.d/2-.72),eye=at(u*1.45,hero?.63:4.38,-zone.d/2-(hero?2.15:3.65));
        if(![foot,eye,eye.clone().lerp(foot,.5)].every(clear))continue;
        if(hero){
          if(!ROOFS3.land(foot.x,foot.z,r.base+.14,r.base-.04))continue;
          rat.ang=Math.atan2(c,s);C3.snap();
        }
        VisualSettings.setHour(s>.5?14.8:9.7);
        yield* photograph(name,[b.id],eye,at(0,hero?.43:.84,-.45),hero?60:52,b);
        if(hero)requireView(rat.deck?.roof===r&&ActorModels.player.group.visible,'主角在屋面上可见');
        return;
      }
    }
    throw Error(name+' 未找到可站立的近景机位');
  }

  function* route(blocks){
    PlayInput.clear();G.evt=null;G.evtNext=999;
    VisualSettings.configure({level:3,dynamic:false,cycle:0});
    CITYGAME.goto(184,457);
    WX.set('clear',{instant:true});
    const models=CITY3D.buildings.map(b=>CB3.buildingAt(b.id)).filter(Boolean);
    const orchard=subjects(models,'orchard'),terrace=subjects(models,'terrace');
    if(!blocks){
      yield* overview('01-orchard',orchard[0],.92,.38);
      yield* overview('02-solar',subjects(models,'solar')[0],1.11,-.27);
      yield* overview('03-terrace',terrace[0],.84,-.46);
      yield* overview('04-utility',subjects(models,'utility')[0],1.04,.32);
    }

    // 固定三片连续街区，便于之后对照同一组厂房、街屋和不同尺度下的屋面。
    VisualSettings.setHour(10.25);
    const plant=CB3.buildingAt('bld-industrial-134');
    CB3.rooftop(plant.id);
    yield* photograph('05-factory',[plant.id],new V(186,36,612),new V(174,10,583),49,plant);
    VisualSettings.setHour(14.4);
    const row=['infill-0469','infill-0592','infill-0415','infill-0273'];
    yield* photograph('06-row',row,new V(172,37,478),new V(184,9,448),51);
    for(const id of row)requireView(CBAY.shellFor(id)?.some(({mesh,index})=>
      mesh.userData.buildingShell&&mesh.visible&&index<mesh.count),'街屋未显示 '+id);
    for(const [name,x,z,r] of [['17-street',175.5,416,36],['18-gables',398.5,843,41],['19-warehouses',944,407.5,37]]){
      const ids=CITY3D.infill.filter(b=>Math.hypot(b.x0+b.w*.5-x,b.y0+b.d*.5-z)<r&&
        RoofPlan.small(b)?.streetDesign).map(b=>b.id);
      requireView(ids.length>=5,name+' 街区取景范围过小');
      yield* photograph(name,ids,new V(x+13,74,z+27),new V(x,9,z),53);
    }
    for(const [name,ids,x,z] of [['20-quay',['0428','0251'],914,387],['21-homes',['0572','0429'],168,291]]){
      const lots=ids.map(n=>CITY3D.infill.find(b=>b.id==='infill-'+n));
      const designs=lots.map(b=>RoofPlan.small(b).streetDesign);
      requireView(designs[0]!==designs[1],name+' 同街重复 '+designs);
      yield* photograph(name,lots.map(b=>b.id),new V(x+6,75,z+18),new V(x,8,z),51);
    }
    VisualSettings.setHour(10.7);
    const block=['097','098','094','110'].map(id=>'bld-residential-mid-'+id);
    yield* photograph('07-district',block,new V(528,93,462),new V(519,10,442),54);
    const layouts=block.map(id=>{
      const b=CB3.buildingAt(id);
      return b.gardenDesign||b.roofPreview.zones[0]?.kind;
    });
    requireView(layouts.every(Boolean)&&new Set(layouts).size===4,'两组相邻屋顶重复 '+layouts);
    yield* photograph('district-detail',block,new V(548,82,441),new V(535,10,422),42);
    if(blocks)return;
    function* gardenView(name,style){
      const garden=models.filter(b=>b.gardenDesign===style&&ROOFS3.available(b.raw))
        .sort((a,b)=>b.w*b.d-a.w*a.d)[0];
      requireView(garden,'未找到花园 '+style);
      yield* overview(name,{b:garden,bb:FacadeShape.polyBBox(garden.tiers.at(-1).poly),zone:{q:2}},.98,.35);
    }
    yield* gardenView('08-garden','cross');
    yield* gardenView('11-allotment','allotment');
    yield* gardenView('12-grove','grove');
    yield* gardenView('13-circle','circle');
    yield* overview('14-court',subjects(models,'court')[0],1.05,.34);
    yield* overview('15-laundry',subjects(models,'laundry')[0],.89,-.22);
    yield* overview('16-conservatory',subjects(models,'conservatory')[0],.94,-.34);
    yield* closeup('09-terrace-detail',terrace,false);
    yield* closeup('10-orchard-rat',orchard,true);
  }
  Tide.inspect=(_,blocks)=>{
    rat.inv=60;
    try{
      it??=route(blocks);
      const result=it.next();
      shot=result.value||null;finished=result.done;
    }catch(e){
      errors.push(e.message+' '+String(e.stack).slice(0,500));finished=true;shot=null;
    }
  };
  Tide.readback=()=>({shot,finished,count,errors:errors.splice(0)});
})();
