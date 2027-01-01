// 2×2 米空间索引。一次查询可以跨层收集，形状去重只持续到下一次 begin。
function collisionGrid(active,updateHinge){
  const {distanceSq}=ContactMath;
  const candidates=[];
  const key=(x,z)=>x+z*4096;
  let stamp=0;
  class Grid {
    constructor(trackOwners=false){
      this.trackOwners=trackOwners;
      this.bins=new Map();this.cells=new Map();this.nav=new Set();this.ownedNav=new Map();this.covers=new Map();this.count=0;
    }
    add(b){
      if(!isFinite(b.x+b.z+b.hw+b.hd+b.high+b.low) || b.hw<=0 || b.hd<=0)return;
      // 2×2 格分桶，长围栏也能由中间的桶检出。
      for(let j=Math.floor(b.z0/2);j<=Math.floor(b.z1/2);j++)
        for(let i=Math.floor(b.x0/2);i<=Math.floor(b.x1/2);i++){
          const id=key(i,j);
          let bin=this.bins.get(id);
          if(!bin)this.bins.set(id,bin=[]);
          bin.push(b);
        }
      this.count++;
      // AI 只关心格心能否站住。可破坏物、门和临时道具由实时局部探针处理。
      if(b.low<.53 && b.high>.29 && (!b.owner || this.trackOwners)){
        for(let j=Math.floor(b.z0-.25);j<=Math.floor(b.z1+.25);j++)
          for(let i=Math.floor(b.x0-.25);i<=Math.floor(b.x1+.25);i++)
            if(distanceSq(b,i+.5,j+.5)<.245*.245){
              const id=key(i,j);
              if(!b.owner)this.nav.add(id);
              else{
                const other=this.ownedNav.get(id);
                if(!other)this.ownedNav.set(id,[b.owner]);
                else if(!other.includes(b.owner))other.push(b.owner);
              }
            }
      }
    }
    obstructed(id){
      return this.nav.has(id)||this.ownedNav.get(id)?.some(active);
    }
    // 延迟创建的街头道具有独立生命周期。该方法只移除具名物件，不改静态导航。
    release(b){
      if(!b.owner)return;
      let found=false;
      for(let j=Math.floor(b.z0/2);j<=Math.floor(b.z1/2);j++)
        for(let i=Math.floor(b.x0/2);i<=Math.floor(b.x1/2);i++){
          const id=key(i,j),bin=this.bins.get(id),pos=bin?.indexOf(b)??-1;
          if(pos<0)continue;
          bin.splice(pos,1);found=true;
          if(!bin.length)this.bins.delete(id);
        }
      if(found)this.count--;
    }
    // 结构改变时只重建受影响楼层的静态索引。同步移除墙段、视线遮挡与寻路占位。
    excise(floor){
      const boxes=new Set();
      for(const bin of this.bins.values())for(const b of bin)boxes.add(b);
      this.bins.clear();this.nav.clear();this.ownedNav.clear();this.count=0;
      const gaps=floor.sections.filter(r=>r.bay).map(r=>[r.x0,r.z0,r.x1,r.z1]);
      for(const b of boxes){
        const panel=b.owner;
        if(panel?.broken)continue;
        // 跨越多格的固定隔墙要在断口截断。转动门扇、椅子等随各自物件整体脱离。
        if(gaps.length&&!panel&&!b.disc&&(Math.abs(b.s)<1e-6||Math.abs(b.c)<1e-6)&&Math.max(b.hw,b.hd)>.5){
          slabPanels3(b.x0,b.z0,b.x1,b.z1,gaps,(x,z,u,v)=>{
            if(u-x>.001&&v-z>.001)this.add(ContactMath.shape(null,(x+u)/2,(z+v)/2,u-x,v-z,b.low,b.high,0,false));
          });
        }else if(!floor.exposed(panel?.tx??b.x,panel?.tz??b.z))this.add(b);
      }
    }
    collect(x0,z0,x1,z1,low,high){
      for(let j=Math.floor(z0/2);j<=Math.floor(z1/2);j++)
        for(let i=Math.floor(x0/2);i<=Math.floor(x1/2);i++){
          const bin=this.bins.get(key(i,j));
          if(!bin)continue;
          for(const b of bin){
            if(b.seen===stamp)continue;
            b.seen=stamp;
            if(b.low>=high||b.high<=low||x1<b.x0||x0>b.x1||z1<b.z0||z0>b.z1)continue;
            const o=b.owner;
            if(o && (!active(o)||b.closedLid&&!b.closedLid(o)))continue;
            if(b.hinge)updateHinge(b);
            candidates.push(b);
          }
        }
    }
  }
  function begin(){
    candidates.length=0;
    stamp++;
  }
  return {Grid,candidates,key,begin};
}
