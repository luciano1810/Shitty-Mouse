/* 楼宇的厅门、轿厢和折返楼梯。几何与接触面共用世界坐标（格），
   与模拟层交换位置时才乘 TILE。楼层编号从 0 开始，标牌从 1 开始。 */
const LANDING3=(function(){
  'use strict';
  function lift(e){
    const compact=e.w===1,half=e.w*.5-.012,deep=e.h*.5-.012;
    const wall=compact?.036:.065,gap=compact?.345:.605;
    const front=e.y+deep,back=e.y-deep,inner=half-wall;
    return {x:e.x,z:e.y,half,deep,wall,gap,inner,front,back,
      left:e.x-inner,right:e.x+inner,rear:back+wall,door:front-.021};
  }
  function flight(s,arrivals=false){
    const compact=s.w===1,half=s.w*.5-.012,side=compact?.031:.049;
    const front=s.y+s.h*.5,back=s.y-s.h*.5+.014;
    const turn=back+(compact?.431:s.h>=4?1.03:s.h>=3?.89:.696),run=front-turn;
    const lane=half-side,center=compact?.017:.033;
    const steps=h=>compact?9:h>4?14:s.h>=3?9:10;
    const rise=s.rise||CITY3D.FLOOR_H;
    const result={x:s.x,half,side,front,back,turn,run,center,lane,depth:front-back-side,rise,
      mid:(lane+center)*.5,width:lane-center,count:steps(rise)};
    if(arrivals)result.arrivals=true;
    if(s.downRise!=null && s.downRise!==rise)
      result.downFlight={...result,rise:s.downRise,count:steps(s.downRise)};
    return result;
  }
  // 同一楼层可同时接两种层高。无论从哪端进入，都使用这段梯子的实际踏步数。
  function segment(plan,s,dir){
    if(!s)return null;
    const spec=s.arrivals?plan.arrivalStairs:plan.stairs;
    const first=spec.first??0,last=spec.last??plan.storeys-1;
    if(dir===1 && plan.level>=first && plan.level<last)return s;
    if(dir===-1 && plan.level>first && plan.level<=last)return s.downFlight||s;
    return null;
  }
  // 两扇门向两侧门袋缩入，门缝从头到尾和碰撞开口一致。
  function panels(g,k){
    const width=g.gap*(1-k);
    return {width,center:g.gap-width*.5};
  }
  // 楼层平面先提供轿厢和楼梯尺寸。直接进楼与门前预览的装配顺序不同。
  function layout(plan){
    plan.lift=plan.elevator&&lift(plan.elevator);
    plan.flight=plan.stairs && flight(plan.stairs);
    if(plan.arrivalStairs)plan.arrivalFlight=flight(plan.arrivalStairs,true);
  }
  function walls(plan,addWall){
    const g=plan.lift;
    plan.aperture=0;
    const wall=(x,z,w,d,h=2.46)=>addWall(plan,x,h*.5,z,w,h,d,0,null);
    if(g){
      wall(g.x,g.back+g.wall*.5,g.half*2,g.wall);
      for(const sign of [-1,1]){
        wall(g.x+sign*(g.half-g.wall*.5),g.z,g.wall,2*g.deep);
        wall(g.x+sign*(g.half+g.gap)*.5,g.front,g.half-g.gap,.105);
      }
    }
    for(const s of [plan.flight,plan.arrivalFlight]){
      if(!s)continue;
      const length=s.front-s.back;
      wall(s.x,s.back+s.side*.5,s.half*2,s.side);
      for(const sign of [-1,1])
        wall(s.x+sign*(s.half-s.side*.5),s.front-length*.5,s.side,length);
      wall(s.x,(s.front+s.turn)*.5,s.center*2,s.run,.89);
      if(!segment(plan,s,-1))wall(s.x+s.mid,s.front-.035,s.width,.066,.88);
      if(!segment(plan,s,1))wall(s.x-s.mid,s.front-.035,s.width,.066,.88);
    }
  }
  // 用四段身体的投影验证门槛。须连后胯也越过门线，尾巴按柔性关节处理。
  function aboard(g,x,z,angle,body){
    if(!g)return false;
    const dx=Math.cos(angle),dz=Math.sin(angle);
    const fits=(off,r)=>x+off*dx-r>=g.left-.004 && x+off*dx+r<=g.right+.004 &&
      z+off*dz-r>=g.rear-.004 && z+off*dz+r<=g.door-.014;
    return fits(0,body.waist) && fits(body.head,body.snout) &&
      fits(body.neck,body.shoulder) && fits(-body.hip,body.rump);
  }
  function atDoor(g,x,z){
    return !!g && Math.abs(x-g.x)<=g.half+.055 && z>=g.front-.065 && z<=g.front+.93;
  }
  function laneAt(s,x,body){
    const d=x-s.x,r=body.waist;
    return Math.abs(d)<s.center+r-.005 || Math.abs(d)>s.lane-r+.005 ? 0 : -Math.sign(d);
  }
  // 踏面高度随纵向路程上升，横穿半层平台不升降。相邻两跑始终相隔一道扶手。
  function height(s,x,z){
    const rise=.5*clamp((s.front-z)/s.run,0,1);
    return x<s.x?rise:1-rise;
  }
  function walk(s,x,z,dx,dz,body){
    const r=body.waist+.003,edge=s.lane-r,bar=s.center+r;
    const cross=s.turn-r;
    let u=clamp(x+dx-s.x,-edge,edge);
    let v=Math.max(s.back+s.side+r,z+dz);
    if(z>cross && v>cross){
      if(x<s.x)u=Math.min(-bar,u);
      else u=Math.max(bar,u);
    }else if(Math.abs(u)<bar && v>cross)v=cross;
    return {x:s.x+u,z:v};
  }
  // 踏步窄于身体长度时，沿梯段行走，到平台再顺着扶手转向。
  // 朝向为模型的局部 +Z。横向顶住扶手时身体仍顺着楼梯，不横穿扶手。
  function heading(s,x,z,yaw,prev,body){
    const dx=Math.sin(yaw),dz=Math.cos(yaw);
    if(z>s.turn && body.front+body.back>s.width){
      if(Math.abs(dz)<.12)return Math.cos(prev)<0?Math.PI:0;
      const allowance=Math.max(.016,s.width*.5-body.waist);
      yaw=Math.atan2(clamp(dx,-allowance/body.head,allowance/body.head),Math.sign(dz));
    }
    if(dz<-.1){
      const a=s.back+s.side+body.front+.022;
      const start=Math.max(a,s.turn)+body.waist*.5;
      const k=clamp((start-z)/Math.max(.08,start-(s.turn-body.waist)),0,1);
      const side=x<s.x?1:-1;
      if(k>0)yaw=Math.atan2(Math.sin(yaw)*(1-k)+side*k,Math.cos(yaw)*(1-k));
    }
    return yaw;
  }
  function fitTurn(s,p,yaw,body){
    // 在真实角度上投影四段轮廓，给背墙和侧板留出鼻尖与后胯的位置。
    // 仅校正转身动作的偏移，移动仍由 walk 控制。
    const extent=d=>Math.max(body.waist,body.head*d+body.snout,body.neck*d+body.shoulder,
      body.rump-body.hip*d)+.006;
    const dx=Math.sin(yaw),dz=Math.cos(yaw);
    p.x=clamp(p.x,s.x-s.lane+extent(-dx),s.x+s.lane-extent(dx));
    if(p.z<=s.turn+body.waist)p.z=Math.max(p.z,s.back+s.side+extent(-dz));
  }
  // 猫在踏步上追赶时同样经过平台。把实际路径长度转成两跑和横向的一段。
  function onPath(s,t){
    const d=s.front-(s.turn+s.back)*.5;
    const m=clamp(t,0,1)*2*(d+s.mid);
    const x=s.x+clamp(m-d-s.mid,-s.mid,s.mid);
    const z=s.front-Math.min(d,m,2*(d+s.mid)-m);
    return {x,z,fraction:height(s,x,z)};
  }
  function progress(s,x,z){
    const d=s.front-(s.turn+s.back)*.5,len=2*(d+s.mid);
    const a=Math.min(d,s.front-z);
    if(z<=s.turn)return (d+clamp(x-s.x+s.mid,0,2*s.mid))/len;
    return x<s.x?a/len:1-a/len;
  }
  return {layout,walls,flight,segment,panels,aboard,atDoor,laneAt,height,walk,heading,fitTurn,onPath,progress};
})();
if(typeof module!=='undefined')module.exports=LANDING3;
