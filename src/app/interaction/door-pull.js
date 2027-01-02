// 直接取门扇的活动碰撞盒。没有库存的衣柜、翻空的冰箱也能咬住门沿。
const DoorPull=(()=>{
  function locate(d,k){
    const {leaf:b}=d,{du,dv,joint}=b.hinge;
    const yaw=b.restYaw+joint.angle*k,c=Math.cos(yaw),s=Math.sin(yaw);
    const u=du+Math.sign(du)*(b.hw-.045),v=dv+b.hd;
    d.x=(b.ax+c*u+s*v)*TILE;
    d.y=(b.az-s*u+c*v)*TILE;
  }
  function valid(d){
    const o=d.leaf.owner;
    return d.scope===WorldManager.layer()&&rat.jumpY<.26&&!rat.spray&&!rat.pushed&&
      !o.broken&&!o.thrown&&!o.gone&&!o.toppled&&CONTACT3.active(o)&&OldFixtures.anim(o)===d.anim&&
      dist(rat.x,rat.y,d.x,d.y)<(HERO3.active.body.front+.51)*TILE&&
      CONTACT3.sight(rat.x,rat.y,d.x,d.y,o);
  }
  function find(){
    if(!CONTACT3.ready||rat.jumpY>=.26)return null;
    const reach=HERO3.active.body.front+.39;
    let best=null,nearest=reach*TILE;
    for(const leaf of CONTACT3.doorLeaves(rat.x/TILE,rat.y/TILE,reach)){
      const anim=OldFixtures.anim(leaf.owner);
      // 冰箱的上下门不联动，地面只够到下门。
      if(anim?.kind!=='door'||leaf.low>1)continue;
      const d={leaf,anim,scope:WorldManager.layer()};
      locate(d,anim.state(leaf.hinge.joint.index));
      const dx=rat.x-d.x,dy=rat.y-d.y,r=Math.hypot(dx,dy);
      if(r>=nearest||dx*leaf.s+dy*leaf.c<0||!valid(d))continue;
      best=d;nearest=r;
    }
    return best;
  }
  function face(d){
    rat.ang=Math.atan2(d.y-rat.y,d.x-rat.x);
  }
  // 把前后用力转换为门轴转角。角色也绕同一根轴走弧线，避免直退时嘴与门沿分离。
  function steer(d,m,dt){
    // 先用正常碰撞走完嘴到门沿之间的空隙，不从远处隔空转门。
    const {leaf:b,anim}=d,{angle,index}=b.hinge.joint;
    const k=anim.state(index),rx=rat.x/TILE-b.ax,rz=rat.y/TILE-b.az;
    const yaw=b.restYaw+angle*k,span=HERO3.active.body.front*TILE;
    const dx=d.x+span*Math.sin(yaw)-rat.x,dy=d.y+span*Math.cos(yaw)-rat.y;
    const gap=Math.hypot(dx,dy);
    if(gap>.04*TILE&&dt>0){
      const approach=Math.min(3*TILE/gap,1/dt);
      rat.vx=dx*approach;rat.vy=dy*approach;
      return;
    }
    const front=b.restYaw+angle*k*.5;
    // 输入方向在柜体正面与当前门面之间投影，直退和绕着把手走都能拉到头。
    const direction=(m.x*Math.sin(front)+m.y*Math.cos(front))/(Math.hypot(m.x,m.y)||1);
    const pull=direction*Math.hypot(rat.vx,rat.vy)/TILE;
    const next=clamp(k+pull*dt/(Math.abs(angle)*Math.max(.38,Math.hypot(rx,rz))),0,1);
    rat.vx=rat.vy=0;
    if(next===k||!dt)return;
    const turn=angle*(next-k),c=Math.cos(turn),s=Math.sin(turn);
    const height=(b.low+b.high)*.5;
    locate(d,next);
    if(!CONTACT3.sight(b.ax*TILE,b.az*TILE,d.x,d.y,b.owner,height,height)){
      locate(d,k);return;
    }
    if(!d.sounded){AU.emit('door',auXY());d.sounded=true;}
    rat.vx=((c-1)*rx+s*rz)*TILE/dt;
    rat.vy=((c-1)*rz-s*rx)*TILE/dt;
    anim.set(next,index);
    d.previous=k;
    rat.ang-=turn;
  }
  function follow(d,x,y){
    // 角色被墙或其他实体挡住时，只保留碰撞解算后实际走过的角度。
    const {leaf:b,anim}=d,{index,angle}=b.hinge.joint;
    if(d.previous!=null){
      const u=x/TILE-b.ax,v=y/TILE-b.az,a=rat.x/TILE-b.ax,h=rat.y/TILE-b.az;
      const delta=Math.atan2(v*a-u*h,u*a+v*h)/angle;
      const planned=anim.state(index)-d.previous;
      const fraction=clamp(delta/planned,0,1);
      if(fraction<.999)anim.set(d.previous+planned*fraction,index);
      d.previous=null;
      locate(d,anim.state(index));
    }
    face(d);
  }
  return {find,valid,face,steer,follow};
})();
