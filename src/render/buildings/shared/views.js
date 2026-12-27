// 同一户的布帘配色不变，开合随开间略有不同。百叶、帘褶及上轨均以窗心为原点。
function windowDrapes({w,h,lit,pattern,nx,nz,cx,cz,office},draw){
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

// 一排真窗与一层内景分开管理。只换可见面的远景贴图，保留窗扇、窗框、墙洞和实例坐标。
function facadeViews(){
  const homes=new Map(),active=new Map();
  // 展馆的玻璃本身就是透明材质。四层共用街景室内缓存，无需再挖窗或叠加窗帘。
  let hall=null,exposed=null;
  function register(b,source){
    if(b.planningHall){
      hall=source?{b,source}:null;
      return;
    }
    if(source?.windowView)homes.set(b,source);
    else homes.delete(b);
  }
  function unmount(row){
    const {group,mask}=active.get(row);
    BuildingCuts.unpatch(mask);
    group.removeFromParent();
    for(const m of group.children){
      BuildingCuts.detach(m);
      m.geometry.dispose();
    }
    active.delete(row);
  }
  function mount(b,shell,row){
    const {edge:e,base,panes}=row;
    const yaw=Math.atan2(e.nx,e.nz);
    const mask=BuildingCuts.box(e.mx-e.nx*.112,e.mz-e.nz*.112,base+.025,base+FLOOR1_Y-.04,e.len,.088,yaw);
    BuildingCuts.aperture(shell.windowView.pane,mask);
    const group=new THREE.Group(),k=new TIDE_KIT.Kit(group,0);
    group.name='cb3:through-glass:'+b.id+':'+row.level;
    for(const pane of panes){
      const {cx,cy,cz,w,h,lit}=pane;
      k.at(cx,cy,cz,yaw,()=>{
        k.glass(0,0,-.112,w,h,lit?0xbcc8c4:0x789da8);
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
    active.set(row,{b,group,mask});
  }
  function select(camera){
    const next=camera&&hall?.source.visible&&hall.source.parent?.visible&&
      !BuildingDamage.states.get(hall.b.id)?.ruined?hall.b:null;
    const switched=next!==exposed;
    exposed=next;
    if(!camera){
      if(!active.size)return switched;
      for(const row of active.keys())unmount(row);
      return true;
    }
    const p=camera.position,dir=camera.matrixWorld.elements;
    const projection=camera.projectionMatrix.elements;
    const minDot=1/Math.sqrt(1+1/(projection[0]**2)+1/(projection[5]**2));
    const reach=clamp(projection[5]*5.4,6.5,16),choices=[];
    for(const [b,shell] of homes){
      if(!shell.visible||!shell.parent?.visible||!shell.parent.parent?.visible||
          BuildingDamage.states.get(b.id)?.ruined)continue;
      for(const row of shell.windowView.rows){
        const {edge:e}=row,held=active.has(row);
        const depth=(p.x-e.mx)*e.nx+(p.z-e.mz)*e.nz;
        const radius=reach+(held?2.2:0);
        if(depth<.026||depth>radius||Math.abs(p.y-row.base-1.6)>radius)continue;
        let score=Infinity;
        for(const a of row.panes){
          const x=p.x-a.cx,y=p.y-a.cy,z=p.z-a.cz;
          const dist=Math.sqrt(x*x+y*y+z*z);
          if(dist>radius||x*dir[8]+y*dir[9]+z*dir[10]<dist*(minDot-(held?.16:.058))-.86)continue;
          // 斜视时按投影宽度选档。眼睛紧贴墙面仍保留最近的透明开口。
          score=Math.min(score,dist*(1+.52*(1-depth/dist))-(held?1.45:0));
        }
        if(score<Infinity)choices.push({b,shell,row,score});
      }
    }
    choices.sort((a,b)=>a.score-b.score);
    const wanted=new Set(),ids=new Set(),cap=[2,3,4,5][Graphics.level]||3;
    for(const {b,shell,row} of choices){
      const id=b.id+':'+row.level;
      if(!ids.has(id)&&ids.size>=cap)continue;
      ids.add(id);
      wanted.add(row);
    }
    let changed=switched;
    for(const row of active.keys())if(!wanted.has(row)){unmount(row);changed=true;}
    for(const {b,shell,row} of choices)if(wanted.has(row)&&!active.has(row)){
      mount(b,shell,row);changed=true;
    }
    return changed;
  }
  function expose(add){
    if(exposed)for(const {level,y} of exposed.floors)
      add(exposed,level,[{cx:exposed.x0+exposed.w/2,cz:exposed.y1+1,nx:0,nz:1,base:y}]);
    for(const [row,{b}] of active)add(b,row.level,row.panes);
  }
  return {select,register,expose};
}
