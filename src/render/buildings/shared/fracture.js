// 断墙和楼板共用近处断面实例。尺寸取自结构边界，随机外观只依赖坐标与层号。
const BreachTrim=(()=>{
  let trim,glass,dirty=false,lastLayer='',trimX=0,trimZ=0,eyeX=0,eyeZ=0;
  const shells=new WeakMap(),scars=new Map(),windows=facadeViews();
  let lastDamage=0,lastOpenings=[],otherFloor=null;
  // 门扇单独受损不会创建墙洞或可通行格。只让观察点参与可见楼层选择。
  const brokenDoors=new Map();
  function shatter(b){
    if(!b.floors?.length||b.production!=='standard')return;
    const h={...BuildingDoors.threshold(b),base:0,lv:0};
    brokenDoors.set(b,h);
    windows.damage(b);
    dirty=true;
  }
  function resetOpenings(){brokenDoors.clear();windows.reset();dirty=true;}
  function shell(b,near,source){
    windows.register(b,near?source:null);
    if(near)shells.set(b,source);else shells.delete(b);
    if(BuildingDamage.states.has(b.id)||brokenDoors.has(b))dirty=true;
  }
  // The street camera only needs the closest exposed rooms. Read a private
  // damage snapshot, never mount an interactive floor or allocate its contacts.
  // 只缓存已脱离场景的窗景，沿用楼层、破坏版本、开口与梯段组成的键。
  const glimpses=new Map(),recentRooms=new Map();
  function releaseOldest(){
    const [key,group]=recentRooms.entries().next().value;
    recentRooms.delete(key);
    group.userData.release();
  }
  let dress;
  function furnish(paint){dress=paint;}
  // 地面软影、踢脚线和灯槽是共享网格。仅收短越界的实例，保留室内一端和原模板。
  const localBox=new THREE.Box3(),worldBox=new THREE.Box3(),instance=new THREE.Matrix4();
  function fitInstances(mesh,{x0,x1,z0,z1}){
    const g=mesh.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    localBox.copy(g.boundingBox);
    for(const {geometry} of g.lods||[]){
      if(!geometry.boundingBox)geometry.computeBoundingBox();
      localBox.union(geometry.boundingBox);
    }
    const e=instance.elements;
    function fit(axis,a,b,lo,hi){
      if(a>=lo&&b<=hi)return;
      const start=Math.max(a,lo),end=Math.min(b,hi);
      const scale=(end-start)/(b-a);
      for(let i=axis;i<12;i+=4)e[i]*=scale;
      e[12+axis]=start+(e[12+axis]-a)*scale;
    }
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,instance);
      const {min,max}=worldBox.copy(localBox).applyMatrix4(instance);
      if(min.x>=x0&&max.x<=x1&&min.z>=z0&&max.z<=z1)continue;
      if(max.x<=x0||min.x>=x1||max.z<=z0||min.z>=z1)instance.makeScale(0,0,0);
      else{
        fit(0,min.x,max.x,x0,x1);
        fit(2,min.z,max.z,z0,z1);
      }
      mesh.setMatrixAt(i,instance);
    }
  }
  function reveal({rec,level,openings,landing,street}){
    const b=rec.b;
    const plan=AssetDamage.roomPlan(FloorPlans.generate(b,level),()=>{});
    const root=new THREE.Group(),k=street||plan.skyline?null:new TIDE_KIT.Kit(root,0);
    root.name='wreck:room:'+b.id+':'+level;
    root.position.y=openings[0].base;
    const floor=rec.structure?.floors[level];
    const {grid,x0,y0,w}=plan;
    // 中庭上空的不可走格是挑空，退台之外也没有本层的地板或陈设。
    const atrium=plan.atrium;
    const solid=(x,z)=>grid[z]?.[x]==='#'&&!(atrium&&x>=atrium.x&&x<atrium.x+atrium.w&&
      z>=atrium.y&&z<atrium.y+atrium.h);
    const f=level-(b.streetLevel||0);
    const shell=shells.get(b);
    const tier=shell?.windowView?.tiers?.find(t=>f>=t.floor0&&f<t.floor1);
    // 只限定街景副本。按本层外墙留出 5 毫米，避免背板与墙面共面。
    const walls=shell?.wallBounds||(tier&&FacadeShape.polyBBox(tier.poly));
    if(walls)plan.previewBounds={x0:walls.x0+.005,x1:walls.x1-.005,z0:walls.z0+.005,z1:walls.z1-.005};
    // Never truncate continuous flooring at the furniture draw distance.
    // Small plans also keep their far partitions so the next room cannot
    // appear empty behind a doorway. Loss of the underlying slab wins.
    const supported=(x,z)=>!floor?.lost(x,z)&&!floor?.cleared(x,z)&&
      (!tier||FacadeShape.pointInPoly(x,z,tier.poly));
    // 整层保留连续楼板与隔墙。大平层沿窗和缺口通视到下一道实墙，
    // 不把同一条室内走廊在任意距离截断。近处留出视差和家具宽度。
    const within=(x,z)=>supported(x,z)&&!floor?.gap(x,z);
    const furnished=(x,z)=>within(x,z)&&(w*plan.h<=256||openings.some(q=>{
      const dx=x-q.cx,dz=z-q.cz;
      if(dx*dx+dz*dz<8*8)return true;
      const depth=-dx*q.nx-dz*q.nz;
      if(depth<0||Math.abs(dx*q.nz-dz*q.nx)>5+depth*1.25)return false;
      const steps=Math.ceil(Math.hypot(dx,dz)*2);
      for(let j=1;j<steps-1;j++){
        const i=Math.floor(q.cx-x0+dx*j/steps),k=Math.floor(q.cz-y0+dz*j/steps);
        if(i>0&&i<w-1&&k>0&&k<plan.h-1&&solid(i,k))return false;
      }
      return true;
    }));
    const pal=FloorPlans.PROGRAMS[plan.program];
    // 上层隔墙由单独的模型批次生成，端部与压条同样止于退台墙面。
    function partition(x,y,z,w,h,d,col,kind){
      const r=plan.previewBounds;
      if(!r)return k.box(x,y,z,w,h,d,col,kind);
      const l=Math.max(x-w/2,r.x0),t=Math.max(z-d/2,r.z0);
      const u=Math.min(x+w/2,r.x1),v=Math.min(z+d/2,r.z1);
      k.box((l+u)/2,y,(t+v)/2,u-l,h,v-t,col,kind);
    }
    if(k)for(let j=1;j<plan.h-1;j++)for(let i=1;i<w-1;i++){
      const x=x0+i+.5,z=y0+j+.5;
      if(!within(x,z))continue;
      if(solid(i,j)){
        const side=solid(i+1,j)||solid(i-1,j),end=solid(i,j+1)||solid(i,j-1);
        for(const across of [true,false]){
          if(across?!side&&end:!end)continue;
          const a=across?1:.2,c=across?.2:1;
          partition(x,1.5,z,a,3,c,pal.wall,'plaster');
          if(side!==end)partitionDecor(plan,x,z,across,partition);
          partition(x,.092,z,a+.023,.184,c+.023,0x674737,'wood');
          partition(x,2.83,z,a+.069,.125,c+.069,0xe2c69c);
        }
      }
    }
    k?.finish();
    const partitions=root.children.map(m=>m.geometry);
    // 上层跨脱落时，本层仍可留住工位，但失去吊点的灯具和天花不能留在空中。
    const above=rec.structure?.floors[level+1];
    const ceiling=(x,z)=>within(x,z)&&!above?.gap(x,z)&&!above?.cleared(x,z);
    const release=dress?.(root,plan,ceiling,within,furnished,landing,openings,street);
    root.userData.release=()=>{
      release?.();
      for(const g of partitions)g.dispose();
    };
    root.traverse(m=>{
      m.castShadow=false;m.raycast=()=>{};
      if(plan.previewBounds&&m.isInstancedMesh)fitInstances(m,plan.previewBounds);
    });
    return root;
  }
  // 普通门厅在街上只接管交互。透过窗、碎门和墙洞始终看同一份街景。
  const sharedStreet=b=>b.production==='standard'&&!b.liveInterior&&!b.planningHall&&!b.complex&&b.kind!=='parking';
  let streetLobby=null;
  function rooms(nearby,inside,portal){
    streetLobby=null;
    const keep=new Set(),floors=new Map();
    if(!inside)for(const row of nearby){
      const {h,rec,d}=row,b=rec.b;
      if(d>19**2)break;
      if(h.hp||!shells.has(b)||h.slab&&!h.bay)continue;
      // 整跨脱落会注销原墙洞。楼板断边朝向缺口，仍可用同一视线规则装配保留下来的房间。
      const street=b.streetLevel||0,level=h.slab?h.level:h.lv+street;
      if(level<street||level===street&&portal?.id===b.id&&!sharedStreet(b)||!b.floors[level]||b.floors[level].mezzanine)continue;
      const id=b.id+':'+level;
      // 不能因相邻楼层更近而删掉仍可见的第四个破口。
      if(!floors.has(id))floors.set(id,{rec,level,openings:[]});
      const openings=floors.get(id).openings;
      // 连续断面每四格保留一个观察点，避免整排边缘对每件家具反复做视线检查。
      if(h.slab&&openings.some(q=>q.slab&&q.nx===h.nx&&q.nz===h.nz&&
         Math.abs(q.cx-h.cx)+Math.abs(q.cz-h.cz)<4))continue;
      openings.push(h);
    }
    function expose(b,level,panes){
      if(level===(b.streetLevel||0)&&portal?.id===b.id&&!sharedStreet(b))return;
      const id=b.id+':'+level;
      if(!floors.has(id))floors.set(id,{rec:states.get(b.id)||{b,revision:0},level,openings:[]});
      floors.get(id).openings.push(...panes);
    }
    if(!inside){
      windows.expose(expose);
      for(const [b,h] of brokenDoors)if(h.shown)expose(b,b.streetLevel||0,[h]);
      // 完好门也可能打开。没有窗的楼同样需要室内，避免跨门时出现空帧。
      const b=portal?.building;
      if(b&&sharedStreet(b)&&shells.has(b)){
        const level=b.streetLevel||0;
        if(!brokenDoors.has(b))expose(b,level,[portal]);
        streetLobby=b;
      }
    }
    // 开敞楼梯可直接望到下一层。梯段启用前借用窗景缓存，接管后同一层只显示一次。
    if(inside?.building?.planningHall){
      const b=inside.building,rec=states.get(b.id)||{b,revision:0};
      for(const landing of [-1,1]){
        const level=inside.level+landing,stop=b.floors[level];
        if(!stop||level===otherFloor||rec.ruined)continue;
        const openings=[{cx:b.x1,cz:b.y0+4,nx:0,nz:1,base:stop.y}];
        floors.set(b.id+':'+level,{rec,level,openings,landing});
      }
    }
    for(const [id,row] of floors){
      const b=row.rec.b;
      const street=sharedStreet(b)&&row.level===(b.streetLevel||0);
      // 小户型一次画全层，视线从一扇窗移至另一扇时不用重建家具或灯具。
      row.street=street;
      const holes=street&&b.w*b.d<=256?'':row.openings.map(h=>[h.cx,h.cz,h.nx,h.nz].join(',')).sort().join('/');
      const key=[id,row.rec.revision,AssetDamage.roomVersion(id),holes,row.landing].join(':');
      keep.add(key);
      if(!glimpses.has(key)){
        const group=recentRooms.get(key)??reveal(row);
        recentRooms.delete(key);
        trim.parent.add(group);
        glimpses.set(key,group);
      }
    }
    for(const [key,group] of glimpses)if(!keep.has(key)){
      group.removeFromParent();
      glimpses.delete(key);
      recentRooms.set(key,group);
      if(recentRooms.size>12)releaseOldest();
    }
  }
  // A breach can cross the sill and a pane at once. Do not invent a
  // masonry column in the glass. Both paths read actual generated openings.
  function paneSpans(b,h,street){
    const {cx,cz,nx,nz,base}=h,spans=[];
    function span(x,y,z,w,t){
      const u=(x-cx)*nz+(z-cz)*nx;
      if(Math.abs(u)>w*.5+.83||Math.abs((x-cx)*nx+(z-cz)*nz)>.27||Math.abs(y-base-1.4)>1.6)return;
      spans.push({u,y:y-base,r:w*.5,h:t*.5});
    }
    if(street){
      for(const {mesh,m} of shells.get(b)){
        if(mesh?.name.startsWith('bay:street-pane:')&&m[8]*nx+m[10]*nz>0)
          span(m[12],m[13],m[14],Math.hypot(m[0],m[2]),m[5]);
      }
    }else{
      const g=shells.get(b)?.getObjectByName('cb3-windows:'+b.id)?.geometry;
      if(g){
        const {position:p,normal:n}=g.attributes;
        for(let i=0;i<p.count;i+=4){
          if(n.getX(i)*nx+n.getZ(i)*nz<.98)continue;
          const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
          const dx=p.getX(i+2)-x,dy=p.getY(i+2)-y,dz=p.getZ(i+2)-z;
          span(x+dx*.5,y+dy*.5,z+dz*.5,Math.hypot(dx,dz),Math.abs(dy));
        }
      }
    }
    return (u,y)=>spans.some(p=>Math.abs(p.u-u)<p.r-.014&&Math.abs(p.y-y)<p.h-.014);
  }
  // Use the as-built path of the curved lining instead of the rectangular
  // plot. A portal may meet another opening, a porch or an unsupported bay.
  function bayFracture(h,part,rec,close){
    const {cx,cz,nx,nz,base}=h;
    const depth=u=>{
      let v=null;
      for(const edge of newBayShell.edges){
        const dx=Math.cos(edge.yaw),dz=-Math.sin(edge.yaw),du=dx*nz+dz*nx;
        if(Math.abs(du)<.04)continue;
        const t=(u-(edge.x-cx)*nz-(edge.z-cz)*nx)/du;
        if(Math.abs(t)>edge.w*.5)continue;
        const x=edge.x+t*dx,z=edge.z+t*dz;
        const a=(x-cx)*nx+(z-cz)*nz;
        if(Math.abs(a)>5.17||v!==null&&Math.abs(a)>Math.abs(v))continue;
        if(!h.lv&&Math.abs(edge.x-newBayTree.x)<(edge.z<221?8:6)&&Math.abs(edge.z-221)>15)continue;
        v=a;
      }
      return v;
    };
    const open=(u,v)=>{
      const x=cx+nz*u+nx*v,z=cz+nx*u+nz*v;
      if(rec.structure?.floors[h.lv+2]?.cleared(x,z))return true;
      for(const o of rec.holes.values())if(o!==h&&h.lv===o.lv&&
        Math.abs((x-o.cx)*o.nz+(z-o.cz)*o.nx)<1.17&&Math.abs((x-o.cx)*o.nx+(z-o.cz)*o.nz)<5.2)return true;
      return false;
    };
    for(const s of [-1,1]){
      const u=1.156*s,v=depth(u);
      if(v===null||open(u,v))continue;
      const n=close?15:8;
      for(let j=0;j<n;j++){
        const f=hash(cx+j*7,cz+base+s*3),y=(j+.5)*3.25/n;
        part(u+s*(f-.53)*.105,y,v,.114+.116*f,3.45/n,.165+.066*f,
          f<.27?0x86695c:f<.61?0xae9682:0x71635d,s*(f-.5)*.33);
        if(close&&f>.82)part(u-s*.124,y,v,.275,.019,.019,0x5d4538,s*.31);
      }
    }
    for(let j=-4;j<=4;j++){
      const u=.25*j,v=depth(u);
      if(v===null||open(u,v))continue;
      const f=hash(cx+j,cz+base);
      part(u,3.267-f*.074,v,.262,.128+.124*f,.206,f>.5?0x948375:0x635450,f-.55);
    }
  }
  function fracture(h,part,rec,inside,close){
    const {cx,cz,level}=h;
    const a=cx*2,b=cz*2+level*457;
    const drift=hash(a,b),rust=drift>.35?0x653a26:0x47372f;
    // 剖开整跨后，非当前楼层没有室内模型。把保留一侧的楼板接到本层顶，露出梁底和柱缝。
    if(h.bay&&rec.b.production==='standard'&&!(inside&&rec.b.complex)&&!shells.has(rec.b)&&level>(inside?.level??0)){
      const top=rec.structure.floors[level+1]?.base??rec.b.height;
      const height=top-h.base;
      part(0,height*.5,-.072,1.004,height,.13,drift<.32?0x423c39:0x393533);
      part(0,height-.188,-.355,1.008,.37,.805,0x726860);
      if(close&&Math.floor(cx+cz)%4===0)part(0,height*.49,-.148,.235,height*.98,.353,0x81796d);
    }
    if(h.suspended){
      part(0,-.132,-.035,1.009,.215,.09,0x615750);
      if(!close)return;
      for(let i=-1;i<=1;i++){
        const grain=hash(a+i,b+81),height=.113+.103*grain;
        part(.337*i,-.022-height*.51,.009,.355,height,.12+grain*.19,
          i?0x918678:0xb1a897,(grain-.5)*.24);
        part(.322*i,-.12,.08+.075*grain,.157,.063,.061,0x756959,(grain-.5)*.55);
      }
      const tilt=.26+drift*.77;
      part(.25-drift*.54,-.097,.129,.032,.034,.32,rust);
      part(.25-drift*.54,-.097-.12*Math.sin(tilt),.28+.12*Math.cos(tilt),.032,.034,.24,rust,0,tilt);
    }else if(close){
      for(let i=0;i<4;i++){
        const k=hash(a+i+13,b+153),size=.072+.216*k*drift;
        const q=hash(a+i+76,b+311);
        part((i-1.5)*.26+q*.14,.18*size,.072+q*q*1.85,size,.58*size,.1+k*.15,
          i%2?0x766557:0xa29786,q-.5);
      }
    }
  }
  // 暗色凹槽放在外表面之后，断面和窗台留在原墙位。窗台只保留在非首层。
  function build(scene){
    if(trim){
      if(scene && trim.parent!==scene)scene.add(trim);
      return;
    }
    const stone=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93}),'stone',true);
    // 仅给断面批次分档，不更改其他系统使用的共享碎石原件。
    const edge=FORM3.fracture().clone();
    edge.computeBoundingSphere();
    const chip=new THREE.IcosahedronGeometry(.62,0);
    chip.scale(1,.91,1);
    edge.lods=[{geometry:edge,pixels:12},{geometry:chip,pixels:0}];
    trim=new THREE.InstancedMesh(edge,stone,3072);
    trim.name='wreck:wall-sections';trim.frustumCulled=false;trim.count=0;trim.visible=false;
    trim.castShadow=trim.receiveShadow=true;
    scene.add(trim);
  }
  // 同一面墙上相邻破口合并成连续断面。门洞中间不保留悬空门柱。
  const {states,beside}=BuildingDamage;
  function update(scope,portal,wallMeshes,camera,transfer=null){
    if(!trim)return;
    const inside=G.inBuilding;
    const showing=inside?.building?.planningHall?transfer?.level??null:null;
    const outside=!inside&&scope==='street';
    let visible=windows.select(outside?camera:null)||showing!==otherFloor;
    // 只遍历本局碎门。以镜头而非鼠的位置判断，进出范围留出余量。
    for(const [b,h] of brokenDoors){
      const shell=shells.get(b);
      const eye=outside&&camera.position;
      const shown=outside&&!!shell&&!shell.ruined&&!shell.replaced&&!states.get(b.id)?.ruined&&
        (portal?.id===b.id||((eye.x-h.cx)*h.nx+(eye.z-h.cz)*h.nz>-.6&&
          (eye.x-h.cx)**2+(eye.z-h.cz)**2+(eye.y-1.2)**2<(h.shown?23:21)**2));
      if(shown!==h.shown){h.shown=shown;visible=true;}
    }
    otherFloor=showing;
    const damage=AssetDamage.roomDamage(),roomChanged=lastDamage!==damage;
    lastDamage=damage;
    // 命中处的裂纹和断面仍跟随角色。街景镜头独立移动时也要保留镜头附近的破口。
    const px=rat.x/TILE,pz=rat.y/TILE;
    const cx=outside?camera.position.x:px,cz=outside?camera.position.z:pz;
    if(!dirty && scope===lastLayer && (!states.size ||
        Math.abs(px-trimX)+Math.abs(pz-trimZ)<2&&Math.abs(cx-eyeX)+Math.abs(cz-eyeZ)<2)){
      if(visible||roomChanged)rooms(lastOpenings,inside,portal);
      return;
    }
    trimX=px;trimZ=pz;eyeX=cx;eyeZ=cz;
    dirty=false;lastLayer=scope;trim.count=0;
    glass?.clear();
    const mat=new THREE.Matrix4(),scale=new THREE.Vector3(),c=new THREE.Color();
    const nearby=[];
    if(scope==='street'||scope==='attic'||inside)for(const rec of states.values()){
      if(rec.ruined||inside&&inside.id!==rec.b.id||scope==='attic'&&!rec.b.legacy)continue;
      function collect(h,limit){
        const [x,z]=rec.b.airport&&!inside?TerminalFrame.at(h.cx,h.cz):[h.cx,h.cz];
        const dy=h.base-(inside?rec.structure?.floors[inside.level]?.base??h.base:0);
        const d=Math.min((px-x)**2+(pz-z)**2,(cx-x)**2+(cz-z)**2)+dy*dy;
        if(d<limit*limit)nearby.push({rec,h,d});
      }
      if(rec.structure)for(const floor of rec.structure.floors){
        const gallery=inside&&rec.b.complex&&!rec.b.marina;
        if(!floor.removed||inside&&!gallery&&floor.level<inside.level)continue;
        for(const h of floor.outline)if(h.bay||rec.b.legacy||gallery||inside&&floor.level<=inside.level+1)collect(h,36);
      }
      if(rec.b.legacy)continue;
      for(const entries of [rec.holes,rec.wounds])for(const h of entries.values()){
        const level=h.lv+(rec.b.streetLevel||0);
        if(inside&&level!==inside.level||rec.structure?.floors[level]?.cleared(h.x,h.z))continue;
        collect(h,h.hp?22:48);
      }
    }
    // 大火留下的远处裂纹不能把近处的破洞挤出实例预算。
    nearby.sort((a,b)=>a.d-b.d);
    lastOpenings=nearby;
    rooms(nearby,inside,portal);
    const active=new Set();
    for(const {rec,h,d} of nearby){
        if(h.glassTop){
          if(h.hp){
            const old=scars.get(h);
            if(!old||old.stage!==h.stage||!old.meshes.size){
              if(old)BuildingCuts.unpatch(old);
              const mark=BuildingCuts.paneMark(wallMeshes(rec.b.id,inside,h.facets?null:h),h);
              if(mark)scars.set(h,mark);
            }
            if(scars.get(h)?.meshes.size)active.add(h);
            continue;
          }
          glass??=glassFractures(trim.parent);
          for(const q of h.facets||[h])glass.pane(q,inside,rec.b.airport&&!inside?TerminalView.fwd:null,d<14*14);
          continue;
        }
        if(trim.count>=trim.instanceMatrix.count)continue;
        const {cx,cz,nx,nz,base}=h;
        const part=(u,y,v,w,t,d,color,angle=0,pitch=0)=>{
          if(trim.count===trim.instanceMatrix.count)return;
          if(pitch){
            if(nx)mat.makeRotationZ(-nx*pitch);
            else mat.makeRotationX(nz*pitch);
            mat.scale(scale.set(nx?d:w,t,nx?w:d));
          }else if(angle){
            if(nx)mat.makeRotationX(nx*angle);
            else mat.makeRotationZ(-nz*angle);
            mat.scale(scale.set(nx?d:w,t,nx?w:d));
          }else mat.makeScale(nx?d:w,t,nx?w:d);
          mat.setPosition(cx+nx*v+nz*u,base+y,cz+nz*v+nx*u);
          if(rec.b.airport&&!inside)mat.premultiply(TerminalView.fwd);
          trim.setMatrixAt(trim.count,mat);
          trim.setColorAt(trim.count++,c.setHex(color));
        };
        if(h.slab){
          fracture(h,part,rec,inside,d<14*14);
          continue;
        }
        if(h.hp){
          // Use the existing damage buffer only on the host mesh. No
          // freestanding strips protruding over windows, furniture or holes.
          const hosts=wallMeshes(rec.b.id,inside);
          if(hosts.length){
            active.add(h);
            const old=scars.get(h);
            if(!old||old.stage!==h.stage||!old.meshes?.has(hosts[0])){
              if(old)BuildingCuts.unpatch(old);
              const {u,y}=h.impact;
              const inset=inside?(rec.b.thin ? .046 : .65):Array.isArray(shells.get(rec.b)) ? .05 : 0;
              const mark=BuildingCuts.scar(hosts[0],cx+nz*u-nx*inset,base+y,cz+nx*u-nz*inset,!!nx,.29+.15*h.stage);
              for(let j=1;j<hosts.length;j++)BuildingCuts.aperture(hosts[j],mark);
              mark.stage=h.stage;scars.set(h,mark);
            }
          }
          continue;
        }
        if(rec.b.newBay){
          if(h.lv<3)bayFracture(h,part,rec,d<16*16);
          continue;
        }
        // Module-built shells have a real soffit, lining and interior posts.
        // Keep the dark backing only on impostors and special buildings.
        const street=Array.isArray(shells.get(rec.b)),framed=street||rec.b.production==='standard'&&shells.has(rec.b);
        if(!framed&&!inside && (portal?.id!==rec.b.id || h.lv))part(0,1.21,-.76,1.56,2.62,.052,0x141518);
        // 严格按建筑实际墙厚与层高生成撕裂断面：薄墙紧贴 0.135m 墙面，绝不往室内凸出成门框隧道；
        // 顶部残墙严密封到天花板（wallH），消除门框上方漏蓝天缝与漂浮小积木块。
        const thin=!!rec.b.thin;
        const wallH=thin?3.12:2.95;
        const wallD=thin?.135:street?.18:framed?.24:.67;
        const wallV=thin?-.006:street?-.14:framed?-.115:-.33;
        const seed=cx*7.13+cz*12.9+h.lv*3.7;
        const rnd=idx=>.5+.5*Math.sin(seed+idx*4.37+Math.cos(seed*.7+idx*2.13));
        const plaster=[0x925d42,0x674536,0xb2845f];
        const masonry=[0x50362a,0x624234,0x473938];

        // The shader removes material only to the lintel. Anchor chips in
        // that cut, never tile a second wall from the lintel to the roof.
        const pane=framed?paneSpans(rec.b,h,street):()=>false;
        const close=d<14*14, rim=close?6:3;
        const leftOpen=rec.holes.has(beside(h,-1)),rightOpen=rec.holes.has(beside(h,1));
        const top=i=>Math.min(wallH,2.47-.075*Math.abs(i/rim-.5)+.105*rnd(i+53));
        for(let i=0;i<rim;i++){
          const u=(i+.5)/rim-.5,r=rnd(i+82),t=.105+r*.144;
          if(pane(u,top(i)))continue;
          part(u,top(i)-t*.41,wallV,1.27/rim,t,wallD*.91,masonry[i%3],(r-.5)*.66);
          if(close&&r>.37)part(u-.035,top(i)-t*.81,wallV+.012,.135,t*.52,wallD*.77,plaster[2],r-.7);
        }
        if(close&&!pane(0,2.48)){
          const u=(rnd(12)-.5)*.65;
          const bend=(rnd(11)-.5)*1.45,drop=.137+.154*rnd(21);
          part(u,2.375,wallV,.018,.323,.018,0x342523);
          part(u+Math.sin(bend)*drop*.49,2.22-Math.cos(bend)*drop*.48,wallV,.018,drop,.018,0x583627,bend);
        }
        for(const k of [-1,1]){
          if(k<0?leftOpen:rightOpen)continue;
          const steps=close?9:4;
          let y0=0;
          for(let i=0;i<steps;i++){
            const r=rnd(i*3+k*7+50);
            const y1=i===steps-1?2.43:2.4*(i+.6+.75*r)/steps;
            const t=y1-y0,yc=(y0+y1)*.5;
            if(pane(.595*k,yc)){y0=y1;continue;}
            const size=.104+.106*r+.076*Math.abs(yc-1.25);
            const rise=(rnd(i+k*11+72)-.5)*.69;
            // Set the core back inside the missing edge. Separate small
            // flakes follow half the courses, leaving the soot visible.
            part((.611-.035*r)*k,yc,wallV-.012,size,t*1.29,wallD*.91,masonry[i%3],rise);
            if(close&&r>.42)part((.603-size*.37)*k,yc-.025,wallV+wallD*.17,
              size*.63,.064+.06*r,wallD*.54,plaster[(i+1)%3],-rise*.93);
            y0=y1;
          }
          if(close&&!pane(.58*k,1.36+.33*k))part(.494*k,1.36+.33*k,wallV,.221,.017,.017,0x413430,.41*k);
        }

        // 3. 底部处理：1F 在两侧墙脚堆放自然碎石瓦砾（去掉生硬的扁平灰门槛板）；高楼层保留锯齿残窗台
        if(h.lv){
          for(let i=0;i<3;i++){
            const u=(i-1)*.34,sillH=.30+.14*rnd(i+90);
            if(pane(u,sillH*.5))continue;
            part(u,sillH*.5,wallV,.38,sillH,wallD,i===1?masonry[0]:plaster[i%3]);
          }
        }else{
          for(const k of [-1,1]){
            if(rec.holes.has(beside(h,k)))continue;
            for(let j=0;j<3;j++){
              const f=rnd(j*5+k*13+110);
              const rw=.09+.11*f,rh=.045+.055*rnd(j+120),rd=.08+.10*rnd(j+130);
              const ru=(.36+.16*rnd(j+140))*k;
              const rv=wallV+(j===0?-.14:j===1?.12:-.05)+(f-.5)*.12;
              part(ru,rh*.45,rv,rw,rh,rd,j===1?masonry[j%3]:plaster[j%3],(f-.5)*.65*k);
            }
          }
        }
    }
    for(const [h,mark] of scars)if(!active.has(h)){
      BuildingCuts.unpatch(mark);scars.delete(h);
    }
    glass?.finish();
    trim.visible=trim.count>0;
    trim.instanceMatrix.needsUpdate=true;
    if(trim.instanceColor)trim.instanceColor.needsUpdate=true;
  }
  function invalidate(){dirty=true;}
  function hide(){
    for(const mark of scars.values())BuildingCuts.unpatch(mark);
    scars.clear();
    if(trim)trim.visible=false;
    glass?.clear();windows.select(null);
    lastOpenings=[];
    rooms([],true);
    while(recentRooms.size)releaseOldest();
    dirty=true;
  }
  return {build,update,invalidate,hide,shell,furnish,shatter,resetOpenings,sharedStreet,exposeGround:windows.damage,groundOpen:windows.isDamaged,
    showsLobby:b=>streetLobby===b};
})();
