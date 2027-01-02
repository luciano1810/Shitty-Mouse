// 相机到窗片的距离（米）。室内预加载和着色器共用同一个遮蔽距离。
const WINDOW_FADE={clear:2.5,opaque:10};
// 破损首层的房间本来就为破口保留。只延长这一层橱窗的通透距离。
const OPEN_ROOM_FADE={clear:14,opaque:18};

// 单层双面窗片，透过它直接看到同一场景的楼板、隔墙和陈设。
function windowGlass(fade=WINDOW_FADE,opaque=false){
  const m=SURFACE3.apply(new THREE.MeshStandardMaterial({
    vertexColors:true,transparent:!opaque,opacity:opaque?1:.21,roughness:.11,metalness:0,
    side:THREE.DoubleSide,depthWrite:opaque,forceSinglePass:true
  }),'glass');
  m.tideSurface.window=fade;
  return m;
}

// 市中心按楼号固定分配，换层、重建和读档时保持同一栋楼的窗色。保留地标和专属设计。
function opaqueDowntownWindows(b){
  return b.district==='downtown'&&b.production==='standard'&&!b.landmark&&!b.planningHall&&
    !b.complex&&!b.liveInterior&&b.kind!=='parking'&&CityMath.hashStr(b.id)%5!==0;
}

// 同一户的布帘配色不变，开合随开间略有不同。百叶、帘褶及上轨均以窗心为原点。
function windowDrapes({w,h,lit,pattern,nx,nz,cx,cz,office},draw){
  if(pattern==null)return; // 橱窗和大堂保持通透。
  const seed=CityMath.hashStr(pattern+':'+Math.round(cx*nz-cz*nx));
  const tone=office?[0x9da5a7,0x939c8e,0xc9c6b6][pattern%3]:
    [0xb6b397,0x72908c,0xb3816e,0xd4b481,0x71829c,0xbec2aa][pattern%6];
  if(office||(pattern>>4&3)===0){
    const n=office?1+(seed>>>5)%12:2+(seed>>>5)%7;
    for(let i=0;i<n;i++)draw(0,h/2-.043-i*.066,-.246,w-.026,.055,.029,tone,'cloth',0,-.41);
    draw(0,h/2-n*.066,-.245,w-.031,.034,.049,0x473e3a,'metal');
    if(n>=5)for(const s of [-1,1])draw(s*w*.34,h/2-n*.033,-.27,.012,n*.066,.012,0x655642,'cloth');
  }else{
    const mid=ColorHex.shade(tone,.84),dark=ColorHex.shade(tone,.67);
    for(const side of [-1,1]){
      const t=w*(.07+((seed>>(side>0?6:10))&7)*.018);
      for(let i=0;i<5;i++){
        const u=(w*.5-.008-t*(i+.5)/5)*side;
        const length=h-.034-(i%2)*.017;
        draw(u,.024,-.246-(i%2)*.021,t*.274,length,.026,
          i%2?mid:i===4?dark:tone,'cloth',i%2?-.42:.42);
        draw(u,.067-length*.5,-.255-(i%2)*.021,t*.246,.028,.032,mid,'cloth');
      }
    }
  }
  draw(0,h*.5-.02,-.26,w*.994,.034,.041,lit?0xffdea0:0x5f5950,lit?'emit':'metal');
}

// 玻璃随楼壳常驻。近处只增减窗帘和真实室内，同楼层的多个朝向共享一套家具。
function facadeViews(){
  const homes=new Map(),active=new Map(),recent=new Map();
  // 展馆的玻璃本身就是透明材质。四层共用街景室内缓存，无需再挖窗或叠加窗帘。
  let hall=null,exposed=null;
  const damaged=new Set();
  function mark(b,source,open){
    if(Array.isArray(source)){
      // 一栋街屋只拥有合批中的几个实例。不可把整条街的玻璃一起改成透明。
      const high=b.height/b.floorCount;
      for(const {mesh,index,m} of source){
        if(!mesh?.name.startsWith('bay:street-pane:')||!mesh.material.transparent||m[13]>=high)continue;
        if(open)(mesh._openPanes??=new Set()).add(index);
        else mesh._openPanes?.delete(index);
      }
    }else if(source?.windowView)source.windowView.pane._openGround=open;
  }
  function damage(b){
    if(damaged.has(b))return;
    damaged.add(b);
    const home=homes.get(b);
    if(home)mark(b,home.street||home.shell,true);
  }
  function reset(){
    for(const b of damaged){
      const home=homes.get(b);
      if(home)mark(b,home.street||home.shell,false);
    }
    damaged.clear();
  }
  function register(b,source){
    if(b.planningHall){
      hall=source?{b,source}:null;
      return;
    }
    // 保留真实窗洞和破坏记录。完好的不透明窗无需挂载窗帘、家具或额外楼板。
    if(opaqueDowntownWindows(b)){homes.delete(b);return;}
    if(damaged.has(b)){
      const old=homes.get(b);
      if(old)mark(b,old.street||old.shell,false);
      if(source)mark(b,source,true);
    }
    if(Array.isArray(source))homes.set(b,{street:source});
    else if(source?.windowView)homes.set(b,{shell:source});
    else homes.delete(b);
  }
  function dispose(group){
    for(const m of group.children){
      BuildingCuts.detach(m);
      m.geometry.dispose();
    }
  }
  function unmount(row,keep=false){
    const entry=active.get(row);
    entry.group.removeFromParent();
    active.delete(row);
    // 窗帘只复用完好版本，带破口的网格必须解除绑定。
    if(!keep||entry.damaged||BuildingDamage.states.has(entry.b.id))return dispose(entry.group);
    recent.set(row,entry);
    if(recent.size>24){
      const first=recent.keys().next().value;
      dispose(recent.get(first).group);
      recent.delete(first);
    }
  }
  function mount(b,shell,row,revision){
    const cached=recent.get(row);
    if(cached){
      recent.delete(row);
      if(!BuildingDamage.states.has(b.id)&&cached.revision===revision){
        shell.add(cached.group);
        active.set(row,cached);
        return;
      }
      dispose(cached.group);
    }
    const {edge:e,panes}=row;
    const yaw=Math.atan2(e.nx,e.nz);
    const group=new THREE.Group(),k=new TIDE_KIT.Kit(group,0);
    group.name='cb3:through-glass:'+b.id+':'+row.level;
    for(const pane of panes){
      const {cx,cy,cz}=pane;
      k.at(cx,cy,cz,yaw,()=>{
        windowDrapes(pane,(...args)=>k.box(...args));
      });
    }
    k.finish();
    const rec=BuildingDamage.states.get(b.id);
    for(const m of group.children){
      m.castShadow=false;
      m.raycast=()=>{};
      if(!rec)continue;
      for(const hole of rec.holes.values())if(hole.lv+(b.streetLevel||0)===row.level)
        BuildingCuts.aperture(m,hole);
      for(const cut of rec.shellCuts||[])BuildingCuts.aperture(m,cut);
    }
    shell.add(group);
    active.set(row,{b,group,revision,damaged:!!rec});
  }
  function select(camera){
    const next=camera&&hall?.source.visible&&hall.source.parent?.visible&&
      !BuildingDamage.states.get(hall.b.id)?.ruined?hall.b:null;
    const switched=next!==exposed;
    exposed=next;
    if(!camera){
      for(const {group} of recent.values())dispose(group);
      recent.clear();
      if(!active.size)return switched;
      for(const row of active.keys())unmount(row);
      return true;
    }
    const p=camera.position,dir=camera.matrixWorld.elements;
    const projection=camera.projectionMatrix.elements;
    const minDot=1/Math.sqrt(1+1/(projection[0]**2)+1/(projection[5]**2));
    const choices=[];
    for(const [b,home] of homes){
      const {shell,street}=home;
      const open=damaged.has(b);
      const margin=(open?OPEN_ROOM_FADE:WINDOW_FADE).opaque+3.2;
      // 街屋共用分块实例。先剔除远地块，再从原始矩阵提取窗位，离开后释放。
      if(p.x<b.x0-margin||p.x>b.x1+1+margin||p.z<b.y0-margin||p.z>b.y1+1+margin||
          p.y>b.height+margin||street?.ruined||street?.replaced){
        if(home.rows)home.rows=null;
        continue;
      }
      if(shell&&(!shell.visible||!shell.parent?.visible||!shell.parent.parent?.visible))continue;
      const rec=BuildingDamage.states.get(b.id);
      if(rec?.ruined)continue;
      const parent=shell||street[0]?.mesh?.parent;
      if(!parent?.visible)continue;
      const rows=shell?shell.windowView.rows:(home.rows??=streetWindowRows(b,street));
      for(const row of rows){
        const {edge:e}=row,held=active.has(row);
        // 普通楼按墙面登记，街屋按内退后的窗片中心登记。
        const center=row.panes[0];
        const depth=(p.x-center.cx)*e.nx+(p.z-center.cz)*e.nz+(row.inset||0);
        const fade=open&&row.level===(b.streetLevel||0)?OPEN_ROOM_FADE:WINDOW_FADE;
        const radius=fade.opaque+1+(held?2.2:0);
        if(depth<0||depth>radius||Math.abs(p.y-row.base-1.6)>radius+1.6)continue;
        let score=Infinity,required=false;
        for(const a of row.panes){
          const x=p.x-a.cx,y=p.y-a.cy,z=p.z-a.cz;
          // 斜看宽橱窗时，先透出的是靠近镜头的一端。按最近点计算，覆盖整片玻璃。
          const u=Math.max(0,Math.abs(x*e.nz-z*e.nx)-a.w*.5);
          const v=Math.max(0,Math.abs(y)-a.h*.5);
          const r2=u*u+v*v+depth*depth;
          if(r2>radius*radius)continue;
          const dist=Math.sqrt(x*x+y*y+z*z);
          const bound=.5*Math.sqrt(a.w*a.w+a.h*a.h);
          if(x*dir[8]+y*dir[9]+z*dir[10]<dist*(minDot-(held?.16:.058))-bound)continue;
          if(r2<=(fade.opaque+.5)**2)required=true;
          score=Math.min(score,Math.sqrt(r2)-(held?1.45:0));
        }
        if(score<Infinity)choices.push({b,shell:parent,row,score,required,revision:street?rec?.revision:undefined});
      }
    }
    // 画质预算只限制尚未透光的预加载楼层，防止转动镜头时把可见家具突然换掉。
    choices.sort((a,b)=>b.required-a.required||a.score-b.score);
    const wanted=new Set(),ids=new Set(),cap=[2,3,4,5][Graphics.level]||3;
    for(const {b,row,required} of choices){
      const id=b.id+':'+row.level;
      if(!required&&!ids.has(id)&&ids.size>=cap)continue;
      ids.add(id);
      wanted.add(row);
    }
    let changed=switched;
    for(const row of active.keys())if(!wanted.has(row)){unmount(row,true);changed=true;}
    for(const {b,shell,row,revision} of choices){
      if(!wanted.has(row))continue;
      if(active.has(row)){
        // 街屋窗帘独立于实例批次，损毁时重新绑定当前墙洞。
        if(active.get(row).revision===revision)continue;
        unmount(row);
      }
      mount(b,shell,row,revision);changed=true;
    }
    return changed;
  }
  function expose(add){
    if(exposed)for(const {level,y} of exposed.floors)
      add(exposed,level,[{cx:exposed.x0+exposed.w/2,cz:exposed.y1+1,nx:0,nz:1,base:y}]);
    for(const [row,{b}] of active)add(b,row.level,row.panes);
  }
  return {select,register,expose,damage,reset,isDamaged:b=>damaged.has(b)};
}
