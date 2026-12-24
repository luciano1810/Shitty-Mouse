// 先按距离筛选，再查角色所在的空间与支撑高度。车内乘员的运动由载具接管。
function fieldContacts(touches){
  function visit(list,site,radius,apply){
    const x=site.x*TILE,y=site.z*TILE,r=radius*TILE;
    for(const n of list){
      if(n.dead||n.rail||n.vehicleSeat||n.launched)continue;
      const dx=n.x-x,dy=n.y-y;
      if(dx*dx+dy*dy>=r*r||!touches(n,site))continue;
      apply(n,dx,dy);
    }
  }
  const impulse=(dx,dy)=>dx*dx+dy*dy>1?Math.atan2(dy,dx):Math.random()*TAU;
  function oil(p){
    visit(G.npcs,p,p.r,n=>{
      if(n.state==='slip'||n.state==='downed'||Math.hypot(n.vx,n.vy)<=18)return;
      const a=Math.atan2(n.vy,n.vx);
      beginHumanSlip(n,1.55,Math.cos(a)*170,Math.sin(a)*170);
      if(Math.hypot(n.x-rat.x,n.y-rat.y)<18*TILE&&(n._oilMsg||0)<G.t){
        n._oilMsg=G.t+3.5;
        addText(n.x,n.y-28,'好滑！谁泼的油！','#ffce6a',13);
      }
    });
    visit(G.cats,p,p.r,c=>{
      if(c.stun>0||c.slideT>0)return;
      const speed=Math.hypot(c.vx,c.vy);
      if(speed>18)beginCatSlide(c,.4,Math.atan2(c.vy,c.vx),Math.max(speed,110));
      c.stun=1.1;
    });
  }
  function dust(p){
    visit(G.npcs,p,p.r,n=>{
      n.vx*=.65;n.vy*=.65;
      if((n._dustWarn||0)<G.t){
        n._dustWarn=G.t+3.2;
        if(Math.hypot(n.x-rat.x,n.y-rat.y)<18*TILE)addText(n.x,n.y-28,'咳咳！全是粉尘！','#f0e6d2',12);
      }
    });
    visit(G.cats,p,p.r,c=>{c.stun=Math.max(c.stun,.45);});
  }
  function flash(p){
    visit(G.npcs,p,p.r+1.5,(n,dx,dy)=>{
      const a=Math.atan2(dy,dx);
      beginHumanSlip(n,1.5,Math.cos(a)*165,Math.sin(a)*165);
    });
    visit(G.cats,p,p.r+1.5,c=>{c.stun=Math.max(c.stun,1.6);});
  }
  function cement(p,dt){
    const damp=Math.exp(-5.5*dt);
    function slow(n){
      n.vx*=damp;n.vy*=damp;
    }
    visit(G.npcs,p,p.r,n=>{
      slow(n);
      if((n.cementWarn||0)<G.t){
        n.cementWarn=G.t+3.2;
        if(Math.hypot(n.x-rat.x,n.y-rat.y)<22*TILE)addText(n.x,n.y-28,'踩进湿水泥黏住了！','#cfd6da',12);
      }
    });
    visit(G.cats,p,p.r,slow);
    visit(G.owners,p,p.r,slow);
  }
  function geyser(p){
    visit(G.npcs,p,2.8,(n,dx,dy)=>{
      if(n.state==='slip')return;
      const a=impulse(dx,dy);
      beginHumanSlip(n,1.1,Math.cos(a)*160,Math.sin(a)*160);
    });
    visit(G.cats,p,2.8,(c,dx,dy)=>{
      if(c.slideT>0)return;
      beginCatSlide(c,.15,impulse(dx,dy),125);
      c.stun=Math.max(c.stun,.9);
    });
  }
  function shock(p,r){
    visit(G.npcs,p,r,(n,dx,dy)=>{
      if(n.state==='slip'||n.state==='downed')return;
      const a=impulse(dx,dy);
      beginHumanSlip(n,1.35,Math.cos(a)*130,Math.sin(a)*130);
      if(Math.hypot(n.x-rat.x,n.y-rat.y)<22*TILE)addText(n.x,n.y-28,'触电了！','#7ee8ff',13);
    });
    visit(G.cats,p,r,c=>{c.stun=Math.max(c.stun,1.6);});
    visit(G.owners,p,r,o=>{
      if(o.state!=='downed'){o.state='downed';o.downT=Math.max(o.downT||0,1.6);}
    });
  }
  return {visit,oil,dust,flash,cement,geyser,shock};
}
