// 老宅、街屋与塔楼都以米登记真实表面及每个设备的顶面。房号决定位置，开关近景不重抽。
const RoofPlan=(()=>{
  const small=new WeakMap();
  function create(b,base,shape,lip){
    return {b,base,shape,lip,items:[]};
  }
  function item(r,kind,x,z,w,d,top){
    const o={kind,x,z,w,d,top,key:r.b.id+'/'+r.items.length};
    r.items.push(o);
    return o;
  }
  const fittings={hatch:[.68,.74,.11],food:[.55,.45,.39],bell:[.27,.27,1.06],fan:[.56,.56,.5]};
  function furnish(r,bb,types){
    const rand=CityMath.lcg(CityMath.hashStr(r.b.id));
    const added=[];
    const w=bb.x1-bb.x0,d=bb.z1-bb.z0;
    function place(kind){
      for(let i=0;i<80;i++){
        const x=bb.x0+.57+rand()*(w-1.14),z=bb.z0+.57+rand()*(d-1.14);
        const y=r.shape(x,z);
        if(y==null || r.items.some(o=>Math.abs(o.x-x)<o.w/2+.57 && Math.abs(o.z-z)<o.d/2+.57))continue;
        // 斜面上把底座垫到最高角，避免检修盖一半埋在瓦片里。
        const corners=[r.shape(x-.34,z-.37),r.shape(x-.34,z+.37),r.shape(x+.34,z-.37),r.shape(x+.34,z+.37)];
        if(corners.some(t=>t==null||Math.abs(t-y)>.44))continue;
        const base=Math.max(y,...corners),bottom=Math.min(y,...corners);
        const [width,depth,h]=fittings[kind];
        const part=item(r,kind,x,z,width,depth,base+h);
        added.push({part,base,bottom});
        return;
      }
    }
    if(!r.b.legacy&&!r.items.some(o=>o.kind==='hatch'))place('hatch');
    place(types[Math.floor(rand()*types.length)]);
    return added;
  }
  function house(b,red,dock,ns,sign,w,d,generated){
    const x=(b.x0+b.x1+1)/2,z=(b.y0+b.y1+1)/2;
    const h=b.height+.32;
    let slopes;
    const r=create(b,h,(u,v)=>{
      if(u<b.x0 || u>=b.x1+1 || v<b.y0 || v>=b.y1+1)return null;
      if(slopes)for(const s of slopes){
        const along=ns?u-x:v-z,across=(ns?v-z:u-x)*sign;
        if(Math.abs(along-s.u)<=s.w/2&&Math.abs(across-s.v)<=s.d/2)
          return s.low+s.rise*(.5+(s.v-across)/s.d);
      }
      if(!red)return h;
      const t=Math.abs(ns?v-z:u-x);
      return t<.125?b.height+1.265:b.height+1.18-.84*t/(d/2+.1);
    },0);
    small.set(b,r);
    const add=(kind,u,v,a,c,top)=>item(r,kind,x+(ns?u:v*sign),z+(ns?v*sign:u),ns?a:c,ns?c:a,b.height+top);
    if(!red&&!dock){
      add('fan',-w*.17,-d*.19,w*.33,d*.26,.895);
      add('tank',w*.24,-d*.21,.63,.8,.72);
    }
    // 先抽出原来的检修盖和交互件，再给街屋新增的实体选位。留出屋沿、落脚区与检修通道。
    if(generated)r.fit=(u,v,a,c,top,rise=0)=>{
      if(Math.abs(u)+a*.5>w*.5-.42||Math.abs(v)+c*.5>d*.5-.42)return false;
      const px=x+(ns?u:v*sign),pz=z+(ns?v*sign:u);
      for(const o of r.items){
        const gap=o.kind==='hatch'?.95:.34;
        if(Math.abs(o.x-px)<(o.w+(ns?a:c))*.5+gap&&Math.abs(o.z-pz)<(o.d+(ns?c:a))*.5+gap)return false;
      }
      add(null,u,v,a,c,top);
      if(rise)(slopes??=[]).push({u,v,w:a,d:c,low:b.height+top,rise});
      return true;
    };
    return r;
  }
  // 从楼内挑选与顶层检修盖最近的可站立格。入口、梯井和折返梯前的过道留空。
  function access(p,gate,blocked){
    let best=null,distance=Infinity;
    const {stairs,exit}=p;
    for(let j=0;j<p.h;j++)for(let i=0;i<p.w;i++){
      if('#XV~'.includes(p.grid[j][i])||exit?.gx===i&&exit.gy===j)continue;
      if(stairs&&i>=stairs.gx&&i<stairs.gx+stairs.w&&j>=stairs.gy&&j<=stairs.gy+stairs.h)continue;
      const x=p.x0+i+.5,z=p.y0+j+.5,d=(x-gate.x)**2+(z-gate.z)**2;
      if(d>=distance||p.loss?.gap(x,z)||blocked(p,x,z,.35))continue;
      best={x,z};distance=d;
    }
    return best;
  }
  return {create,item,house,furnish,access,small:b=>small.get(b)};
})();
