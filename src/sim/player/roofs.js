// 跳越屋沿与落地共用支撑高度。从侧面跨越时检查女儿墙，踩进楼板缺口时直接失去支撑。
function roofMotion({available,at,ground,wallHeight,body}){
  const lostRoof=BuildingDamage.roofMissing;
  function surface(r,x,z,radius=0){
    if(lostRoof(r.b,x,z))return null;
    let y=r.shape(x,z);
    if(y==null)return null;
    for(const o of r.items)if(Math.abs(x-o.x)<o.w/2+radius && Math.abs(z-o.z)<o.d/2+radius && BuildingDamage.roofFixture(r,o))y=Math.max(y,o.top);
    return y;
  }
  function stand(r,x,z,y){
    rat.deck={roof:r,x,z,y};
    rat.x=x*TILE;rat.y=z*TILE;
    playerSupport();rat.siteY=null;
  }
  function land(x,z,before,after){
    const r=at(x,z);
    if(!r)return false;
    const y=surface(r,x,z);
    if(y==null||before<y-.001||after>y)return false;
    stand(r,x,z,y);
    rat.jumpY=rat.jumpVy=rat.glideT=0;rat.landSquash=.55;
    G.fall=null;
    return true;
  }
  // 地面网格把外墙标成整格实体。只有脚底已经越过屋沿才允许从街道或桥面切入。
  function approach(dt){
    if(rat.deck?.roof || !(rat.jumpY>.1) || rat.stairway || rat.siteY!=null || G.fall)return false;
    const x=rat.x/TILE,z=rat.y/TILE,v=Math.hypot(rat.vx,rat.vy);
    if(!v)return false;
    const feet=ground()+rat.jumpY;
    if(feet<wallHeight())return false;
    const ahead=dt/TILE+(body().reach+.04)/v;
    const u=x+rat.vx*ahead,w=z+rat.vy*ahead,r=at(u,w);
    if(!r)return false;
    const h=surface(r,u,w);
    if(h==null||feet<Math.max(h,r.shape(u,w)+r.lip))return false;
    stand(r,x,z,0);rat.deck.air=true;rat.jumpY=feet;
    return move(dt);
  }
  function move(dt){
    const p=rat.deck;
    if(!p?.roof)return false;
    if(Math.hypot(rat.x/TILE-p.x,rat.y/TILE-p.z)>.55){rat.deck=null;return false;}
    if(!p.air && (!available(p.roof.b)||lostRoof(p.roof.b,p.x,p.z))){
      G.fall={height:p.y+rat.jumpY,speed:-rat.jumpVy};
      rat.deck=null;rat.jumpY=rat.jumpVy=0;return true;
    }
    const n=Math.max(1,Math.ceil(Math.hypot(rat.vx,rat.vy)*dt/TILE/.065));
    const dx=rat.vx*dt/TILE/n,dz=rat.vy*dt/TILE/n;
    const radius=body().waist;
    function step(x,z){
      const r=at(x,z),y=r&&surface(r,x,z,radius*.65),feet=p.y+rat.jumpY;
      if(y==null){
        if(!p.air){
          const base=p.roof.shape(p.x,p.z);
          if(!lostRoof(p.roof.b,x,z)&&p.roof.lip&&feet+.09<base+p.roof.lip)return;
          p.air=true;p.y=0;rat.jumpY=feet;
        }
      }else{
        const edge=p.air||p.roof!==r;
        if(!p.air && (edge||p.roof.shape(p.x,p.z)-r.shape(x,z)>2) &&
           feet+.09<p.roof.shape(p.x,p.z)+p.roof.lip)return;
        if(edge && feet+.09<r.shape(x,z)+r.lip)return;
        if(y>feet+.13)return;
        const drop=p.y-y;
        if(rat.jumpY>.01||drop>.14||edge)rat.jumpY=Math.max(0,feet-y);
        p.y=y;p.roof=r;p.air=false;
      }
      p.x=x;p.z=z;
    }
    for(let i=0;i<n;i++){
      if(dx)step(p.x+dx,p.z);
      if(dz)step(p.x,p.z+dz);
    }
    rat.x=p.x*TILE;rat.y=p.z*TILE;
    if(p.air && rat.jumpY<=.01){
      rat.deck=null;
      resolveTile(rat,11,rat.x,rat.y);
    }
    return true;
  }
  return {surface,stand,move,approach,land};
}
