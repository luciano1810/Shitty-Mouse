// 路段切换只允许发生在坡脚、合流口及接缝。碰到断口立即交还坠落控制。
function deckMotion({surface,bankLimit,gap},{tile,street,streetClear=()=>true,fall}){
  function dropFromGap(r,x,z,y){
    r.deck=null;
    r.x=x*tile;r.y=z*tile;
    if(y>.45)fall(r,y);
    return true;
  }
  function move(r,dt){
    let x=r.x/tile,z=r.y/tile,p=r.deck;
    // 重生、切场景和调试定位都不能继承原桥面。
    if(p && Math.hypot(x-p.x,z-p.z)>.52)r.deck=p=null;
    if(p&&gap(x,z,p.y)){dropFromGap(r,x,z,p.y);return false;}
    const distance=Math.hypot(r.vx,r.vy)*dt/tile;
    if(distance<1e-7)return !!p;
    const n=Math.ceil(distance/.16),dx=r.vx*dt/tile/n,dz=r.vy*dt/tile/n;
    let used=!!p;
    for(let i=0;i<n;i++){
      let q=surface(x+dx,z+dz,p,dx,dz);
      if(!q && p){
        if(gap(x+dx,z+dz,p.y)){
          return dropFromGap(r,x+dx,z+dz,p.y);
        }
        if(p.y<=bankLimit && (p.h.access || p.h.landing) && streetClear(x+dx,z+dz)){
          // 坡脚与挡墙、桥墩重叠时保留桥面支撑，不能把角色交到街面障碍物内部。
          r.deck=null;
          r.x=(x+dx*(n-i))*tile;r.y=(z+dz*(n-i))*tile;
          street(r,x*tile,z*tile);
          return true;
        }
        // 接触护栏后仅消去法向速度，仍能沿着弯曲的路肩跑。
        const along=dx*p.tx+dz*p.tz;
        const inward=Math.sign(p.lateral)*Math.abs(along)*.046;
        q=surface(x+p.tx*along+p.tz*inward,z+p.tz*along-p.tx*inward,p,dx,dz);
        if(!q){
          // 在弯道外侧或匝道末端受阻时仍允许退向车道内侧。
          const across=dz*p.tx-dx*p.tz;
          if(across*p.lateral<0)q=surface(x-p.tz*across,z+p.tx*across,p,dx,dz);
          if(!q)break;
        }
      }
      if(!q)return false;
      x=q.x;z=q.z;used=true;p=q;
    }
    if(used){r.x=x*tile;r.y=z*tile;r.deck=p;}
    return used;
  }
  return move;
}
if(typeof module!=='undefined')module.exports=deckMotion;
