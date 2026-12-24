// 与暂时的碎屑分开存储。街区第一次进入镜头时合批，二次破坏只重建当前街区。
const RubbleView=(()=>{
  const cells=new Map();
  function key(x,z){return Math.floor(x/72)+':'+Math.floor(z/72);}
  function add(site){
    const {x,z}=site,id=key(x,z);
    let cell=cells.get(id);
    if(!cell){
      cell={x:(Math.floor(x/72)+.5)*72,z:(Math.floor(z/72)+.5)*72,sites:[],mesh:null};
      cells.set(id,cell);
    }
    cell.sites.push(site);
    cell.dirty=true;
  }
  function damage(site){cells.get(key(site.x,site.z)).dirty=true;}
  function remains(site,parts){
    const {w,d,high,base,point,yaw}=site;
    const tint=high>26?0x64636a:site.old?0x885740:0x756962;
    const concrete=[0x554d48,0x474143,tint,0x938a79,0x87817b];
    const seed=Math.floor(313*site.x+127*site.z);
    const rand=i=>hash(seed,Math.floor(i*257+2337));
    function put(x,y,z,a,h,c,tone,turn=0,roll=0,pitch=0){
      const [u,v]=point(x,z);
      parts.push([u,base+y,v,a,h,c,tone,yaw+turn,roll,pitch]);
    }
    put(0,-.026,0,w*.975,.067,d*.98,0x29272a);
    // 地面只撒低于最小步高的砖屑。较大的钢筋、碎柱和墙体都跟着各自的支撑物移除。
    for(let i=0;i<19;i++){
      const r=.063+.19*rand(i+16);
      put((rand(i)-.5)*w*.97,.008,(rand(132+i)-.5)*d*.97,r,.036,r*.64,
        concrete[i%5],i*.86,.18*rand(i+9),.13*rand(i+48));
    }
    for(const o of site.parts){
      if(o.broken)continue;
      const {x,z,low,top}=o,a=o.w,c=o.d,h=top-low;
      const local=(u,y,v,width,depth,length,color,turn=0,roll=0,pitch=0)=>{
        const p=o.solidShape;
        parts.push([x+u*p.c+v*p.s,low+y,z-u*p.s+v*p.c,width,depth,length,color,yaw+turn,roll,pitch]);
      };
      if(o.fracture){
        const {severity,u,v,y}=o.fracture;
        const n=Math.ceil(severity*5);
        for(let i=0;i<n;i++){
          const k=i-(n-1)*.5;
          const a0=clamp(u+.071*k,-a*.46,a*.46);
          if(o.run){
            const t=clamp(v+.18*k,-c*.49,c*.49);
            local(a0,.035+(h-.035)*(.5-t/c)+.003,t,.035,.015,.235,0x45352d,k*.26,0,Math.atan((h-.035)/c));
          }else{
            const z0=(v>0?1:-1)*(c*.5+.006);
            local(a0,clamp(y+.135*k,.11,h-.09),z0,.048,.223,.016,0x362921,0,i%2?.42:-.73);
          }
        }
      }
      if(o.run){
        const rise=h-.035,pitch=Math.atan2(rise,o.run),len=Math.hypot(o.run,rise);
        local(0,h-rise*.5-.09/Math.cos(pitch),0,a,.18,len,0x938a79,0,0,pitch);
        // 斜板边缘露出层间钢筋，支承碎块全部收在坡面下方。
        for(let i=0;i<4;i++){
          const depth=c/4,block=Math.max(.025,rise*(.725-i*.25)-.105);
          local(0,block*.46,c*(-.375+i*.25),a*.962,block,depth+.015,concrete[i%3]);
        }
        for(const sign of [-1,1])local(sign*(a*.5-.026),h-rise*.5-.088,0,.082,.075,len,0x635246,0,0,pitch);
        continue;
      }
      const wall=o.name==='wall',pile=o.name==='east',landing=o.name==='landing';
      const tones=wall?[0x82604b,0x6e5447,tint]:concrete;
      if(!pile&&!wall&&!landing){
        local(0,h*.5,0,a,h,c,tint);
        if(o.name==='lintel'){
          local(0,h-.067,0,a+.013,.132,c+.016,0x9f9385);
          for(let i=-2;i<=2;i++)local(i*a*.165,.102,c*.5+.04,.034,.042,.21,0x643c2e,i*.16,.13*i);
        }
        continue;
      }
      // 保留断面与原大楼的层板节奏。边缘错台朝向实体，不挤占可走通道。
      const cap=Math.min(.26,h*.28),levels=pile?Math.min(6,Math.ceil(h/.84)):1;
      const dy=(h-cap)/levels;
      for(let j=0;j<levels;j++){
        const r=rand(151+j);
        local((r-.5)*.062,dy*(j+.5),0,a-.028,dy,c-.021,tones[j%tones.length]);
        if(j)local(0,dy*j,0,a,.136,c,0x897e75,0,(r-.5)*.095/Math.max(1,a));
      }
      local(0,h-cap*.5,0,a,cap,c,0x968b7e);
      const n=Math.min(16,Math.max(3,Math.ceil(a/.63)));
      for(let i=0;i<n;i++){
        const u=((i+.5)/n-.5)*a,g=rand(i+72);
        if(wall||pile){
          const edge=Math.min(.37,.21*h)*g;
          local(u,h+edge*.39,c*.04,a/n,edge+.044,c*(.42+.42*g),tones[i%tones.length],0,(g-.5)*.18);
        }
        local(u,h-cap-.039,c*.5-.05,a/n*.94,.058+.095*g,.135,tones[(i+2)%tones.length],0,(g-.5)*.18);
      }
      if(landing)continue;
      for(let i=0;i<5;i++){
        const g=rand(i+321),u=(g-.5)*a*.88,v=(rand(i+287)-.5)*c*.58;
        const length=.39+g*(pile?.91:.52);
        local(u,h+length*.35,v,.035,length,.035,i%2?0x3a3230:0x634b3d,
          rand(i+14)*3.14,(rand(i+277)-.5)*.74,(rand(i+78)-.5)*.81);
      }
    }
  }
  function draw(show,eye,range,opaque,append){
    for(const cell of cells.values()){
      let m=cell.mesh;
      if(!show||!eye||Math.hypot(cell.x-eye.x,cell.z-eye.z)>range){
        if(m)m.visible=false;
        continue;
      }
      if(cell.dirty){
        const parts=[];
        for(const site of cell.sites)remains(site,parts);
        if(!m||parts.length>m.instanceMatrix.count){
          if(m){m.removeFromParent();m.dispose();}
          m=cell.mesh=new THREE.InstancedMesh(opaque.geometry,opaque.material,Math.max(192,parts.length*2));
          m.name='wreck:street';m.userData.rubble=true;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;
          opaque.parent.add(m);
        }
        m.count=0;
        for(const part of parts)append(m,...part);
        m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
        cell.dirty=false;
      }
      m.visible=true;
    }
  }
  function attach(scene){for(const {mesh} of cells.values())if(mesh)scene.add(mesh);}
  function reset(){
    for(const {mesh} of cells.values())if(mesh){mesh.removeFromParent();mesh.dispose();}
    cells.clear();
  }
  return {add,damage,attach,draw,reset};
})();
