// 各层门扇与本层的墙共用门洞表。玩家按 E、房东沿路径开门，切镜头、上下楼、路过均不改变目标。
const HomeDoors=(()=>{
  const levels=[[],[]],moving=new Set();
  function reset(){
    moving.clear();
    for(const [floor,list] of levels.entries()){
      list.length=0;
      for(const door of floor?LOFT_DOORS:HOUSE_DOORS){
        const [i,j,w,d]=door;
        list.push({floor,x:HX(i)+w/2,z:HY(j)+d/2,across:w===2,k:0,target:0,boxes:[]});
      }
    }
  }
  function supported({floor,x,z,across}){
    const grid=MAP[floor].grid;
    for(const s of [-1.5,1.5]){
      const ch=grid[Math.floor(z+(across?0:s))]?.[Math.floor(x+(across?s:0))];
      if(ch!=='#'&&ch!=='V')return false;
    }
    return true;
  }
  function occupied(d){
    function inside(a,r){
      const x=Math.abs(a.x/TILE-d.x),z=Math.abs(a.y/TILE-d.z);
      return (d.across?x:z)<1+r&&(d.across?z:x)<r;
    }
    if(!G.inBuilding&&G.floor===d.floor&&!rat.deck){
      if(inside(rat,.68))return true;
      for(const a of G.cats)if(!a.dead&&inside(a,.45))return true;
    }
    for(const a of G.owners||[])if((a.floor||0)===d.floor&&inside(a,.46))return true;
    return false;
  }
  function offer(){
    if(G.inBuilding||G.inHole||rat.deck||rat.stairway||G.fall||BAYRAIL.active())return;
    for(const d of levels[G.floor]||[]){
      const dx=rat.x/TILE-d.x,dz=rat.y/TILE-d.z;
      const gap=d.across?dz:dx,side=d.across?dx:dz;
      if(Math.abs(side)>1.04||Math.hypot(dx,dz)>1.82||!supported(d)||moving.has(d))continue;
      if(d.target&&occupied(d))continue;
      const handle=clamp(gap,-.25,.25),u=clamp(side,-.78,.78);
      const facing=(d.across?Math.sin(rat.ang):Math.cos(rat.ang))*Math.sign(gap);
      return {kind:'homeDoor',ref:d,x:(d.x+(d.across?u:handle))*TILE,y:(d.z+(d.across?handle:u))*TILE,
        label:d.target?'关木格门':'开木格门',doorFocus:facing<-.42,r:1.83*TILE,
        anchor:{x:d.x,z:d.z,base:d.floor*FLOOR1_Y,r:.6,h:1.22}};
    }
  }
  function command(d,target){
    if(d.target===target)return;
    d.target=target;
    moving.add(d);
    AU.emit('door',{x:d.x*TILE,y:d.z*TILE,style:'qilou_lattice',open:!!target});
  }
  function use(t){
    const d=t.ref;
    if(offer()?.ref!==d)return false;
    command(d,1-d.target);
    return true;
  }
  // 只在房东的这段行走路径穿过门洞时操作。寻路点可能正好就在门线上。
  function ownerPass(o,gx,gy){
    if(!o.homeLandlord||G.inBuilding)return true;
    const x=o.x/TILE,z=o.y/TILE,dx=(gx-o.x)/TILE,dz=(gy-o.y)/TILE;
    for(const d of levels[o.floor]||[]){
      const a=d.across,normal=a?dz:dx,gap=a?d.z-z:d.x-x;
      if(d.k===1&&d.target||Math.abs(gap)>1.45||normal*gap<=0)continue;
      const t=gap/normal;
      if(t>1.001)continue;
      const u=a?x+dx*t-d.x:z+dz*t-d.z;
      if(Math.abs(u)>.91||!supported(d))continue;
      command(d,1);
      // 避免身体被未收完的门扇挤向墙端。通过后保留开启状态。
      if(Math.abs(gap)<.58&&d.k<Math.min(1,Math.abs(u)+.36))return false;
    }
    return true;
  }
  function advance(dt){
    for(const d of moving){
      if(!d.target&&occupied(d))continue;
      d.k=clamp(d.k+dt*(d.target?3.35:-2.62),0,1);
      if(d.k===d.target)moving.delete(d);
    }
  }
  // 只登记门洞内的活动部分，入墙后的部分不扩大原隔断。
  function collect(out,x0,z0,x1,z1,low,high,floor){
    if(x0>HX(HOUSE.iw+1)||x1<HX(4)||z0>HY(16)||z1<HY(3)||high<=.02)return;
    const top=(floor?2.45:2.7)-.165;
    if(low>=top)return;
    const list=levels[floor];
    if(!list)return;
    for(const d of list){
      if(d.k===1||d.x<x0-1||d.x>x1+1||d.z<z0-1||d.z>z1+1||!supported(d))continue;
      const w=1-d.k;
      for(let i=0;i<2;i++){
        const a=(2*i-1)*(1-w*.5);
        out.push(ContactMath.updateBox(d.boxes,i,d.x+(d.across?a:0),d.z+(d.across?0:a),
          d.across?w:.065,d.across ? .065 : w,0,.02,top));
      }
    }
  }
  return {levels,reset,supported,offer,use,ownerPass,advance,collect};
})();

const W3=oldTownScene(OldFixtures,CONTACT3.partition,CITY3D.getBuilding,HomeDoors);
