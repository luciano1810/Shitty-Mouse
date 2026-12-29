/* 楼宇的厅门、轿厢和折返楼梯。几何与接触面共用世界坐标（格），
   与模拟层交换位置时才乘 TILE。楼层编号从 0 开始，标牌从 1 开始。 */
const LANDING3=(function(){
  'use strict';
  function lift(e){
    const w=e.shaftWidth??e.w,d=e.shaftDepth??e.h,face=e.front==='N'?-1:1;
    const compact=e.w===1,half=w*.5-.012,deep=d*.5-.012;
    const wall=compact?.036:.065,gap=e.doorHalf??(compact?.345:.605);
    const front=e.y+face*deep,back=e.y-face*deep,inner=half-wall;
    // 楼板按整座井道开孔，轿厢外皮四周留 12 毫米，内壁只用于通行和碰撞。
    const shaft=[e.x-w/2,e.y-d/2,e.x+w/2,e.y+d/2];
    return {x:e.x,z:e.y,face,shaft,half,deep,wall,gap,inner,front,back,
      ...(e.skyFrame?{frame:e.skyFrame,wing:e.wing,fixedLanding:true,shell:e.wing?'ci3:lift-shell:south':'ci3:lift-shell'}:null),
      left:e.x-inner,right:e.x+inner,rear:back+face*wall,door:front-face*.021};
  }
  // 直跑楼梯从低端量里程，横向偏距向行进方向的右侧取正。
  function straight([x,z],[u,v],rail,steps){
    const run=Math.hypot(u-x,v-z),dx=(u-x)/run,dz=(v-z)/run;
    const point=(s,t=0)=>[x+dx*s+dz*t,z+dz*s-dx*t];
    const along=(a,b)=>(a-x)*dx+(b-z)*dz;
    const cross=(a,b)=>(a-x)*dz-(b-z)*dx;
    const ends=[point(0,-rail),point(0,rail),point(run,rail),point(run,-rail)];
    const inside=(a,b,pad=0)=>along(a,b)>=-pad&&along(a,b)<=run+pad&&Math.abs(cross(a,b))<=rail+pad;
    return {point,along,cross,run,dx,dz,yaw:Math.atan2(dx,dz),rail,steps,ends,inside,
      entry:point(-.55),door:point(run+.55)};
  }
  function flight(s,arrivals=false){
    if(s.shaftWidth)s={...s,w:s.shaftWidth,h:s.shaftDepth};
    if(s.axis!=null&&s.origin!=null){
      // 将东西两翼镜像到同一个梯段坐标系。局部 X 横穿平台，-Z 沿上行踏步。
      const f={x:s.axis,axis:s.side,origin:s.origin,arrivals,half:1.26,side:.086,front:-11.96,
        back:-16.665,board:-16.583,turn:-15.47,run:3.51,center:.096,lane:1.128,depth:4.62,mid:.612,width:1.032,
        rise:s.rise,count:13};
      f.downFlight={...f,rise:s.downRise};
      return f;
    }
    const compact=s.w===1,half=s.w*.5-.012,side=compact?.031:.049;
    const front=s.y+s.h*.5,back=s.y-s.h*.5+.014;
    const turn=back+(s.turnDepth??(compact?.431:s.h>=4?1.03:s.h>=3?.89:.696)),run=front-turn;
    const lane=half-side,center=compact?.017:.033;
    const steps=h=>s.steps??(compact?9:h>4?14:s.h>=3?9:10);
    const rise=s.rise||CITY3D.FLOOR_H;
    const result={x:s.x,half,side,front,back,turn,run,center,lane,depth:front-back-side,rise,
      mid:(lane+center)*.5,width:lane-center,count:steps(rise)};
    if(s.skyFrame)Object.assign(result,{frame:s.skyFrame,landing:s.landing});
    if(s.front==='N')result.mirror=2*s.y;
    if(arrivals)result.arrivals=true;
    const down=s.downRise??rise;
    if(down!==rise||s.downLandings>1||s.upLandings>1)
      result.downFlight={...result,rise:down,count:steps(down)};
    // 跨设备井的长梯，回到前端后在井内折返，不增加可停靠的楼层。
    function repeat(f,n){
      if(!(n>1))return;
      f.landings=n;
      f.toe=front-1.06;
      f.run=f.toe-turn;
    }
    repeat(result,s.upLandings);
    repeat(result.downFlight,s.downLandings);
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
  function selectLift(plan,wing){
    if(!plan.skyElevators?.[wing])return false;
    plan.elevator=plan.skyElevators[wing];
    plan.lift=plan.skyLifts[wing];
    return true;
  }
  function layout(plan){
    if(plan.skyElevators){
      plan.skyLifts=plan.skyElevators.map(lift);
      selectLift(plan,0);
    }else plan.lift=plan.elevator&&lift(plan.elevator);
    // 贯通井道的层门固定在各层，只有轿厢和轿门随标高移动。
    if(plan.lift&&(plan.liveInterior||plan.stadium||plan.production==='standard'&&plan.atrium))plan.lift.fixedLanding=true;
    if(plan.museum)plan.lift.door=plan.lift.z-1.179;
    if(plan.hospital&&plan.lift)plan.lift.hospital=true;
    if(plan.planningHall&&plan.lift)plan.lift.planningHall=true;
    plan.flight=plan.stairs && flight(plan.stairs);
    if(plan.arrivalStairs)plan.arrivalFlight=flight(plan.arrivalStairs,true);
  }
  function walls(plan,addWall){
    plan.aperture=0;
    const wall=(x,z,w,d,h=2.46)=>addWall(plan,x,h*.5,z,w,h,d,0,null);
    function panel(f,x,z,w,d,h=2.46,y=h/2){
      const p=world(f,x,z),turn=f.frame?.s;
      addWall(plan,p.x,y,p.z,turn?d:w,h,turn?w:d,0,null);
    }
    for(const g of plan.skyLifts||[plan.lift]){
      if(!g)continue;
      panel(g,g.x,g.back+g.face*g.wall*.5,g.half*2,g.wall);
      panel(g,g.x,g.front,g.half*2,.105,.191,plan.museum?2.571:2.355);
      panel(g,g.x,g.z,g.half*2,g.deep*2,.058,plan.museum?2.501:2.421);
      for(const sign of [-1,1]){
        panel(g,g.x+sign*(g.half-g.wall*.5),g.z,g.wall,2*g.deep);
        panel(g,g.x+sign*(g.half+g.gap)*.5,g.front,g.half-g.gap,.105);
      }
    }
    for(const s of [plan.flight,plan.arrivalFlight]){
      if(!s)continue;
      if(s.axis){
        const rail=(u,v,w,d,h)=>wall(s.origin-s.axis*v,u,d,w,h);
        const mid=(s.back+s.front)/2;
        rail(s.x,s.back,s.half*2,.104,plan.ceilY-plan.floorY);
        for(const side of [-1,1])rail(s.x+side*1.26,mid,.113,4.82,1.10);
        rail(s.x,(s.turn+s.front)/2,s.center*2,s.run,1.1);
        if(!segment(plan,s,-1))rail(s.x+s.mid,s.front-.046,1.225,.095,1.10);
        if(!segment(plan,s,1))rail(s.x-s.mid,s.front-.046,1.225,.095,1.10);
        continue;
      }
      const rail=(x,z,w,d,h)=>panel(s,x,z,w,d,h);
      if(s.frame){
        rail(s.x,s.front+s.landing-s.side/2,2*s.half,s.side,1.07);
        rail(s.x+s.half-s.side/2,s.front+s.landing/2,s.side,s.landing);
      }
      const height=plan.hospital&&s.mirror?(segment(plan,s,1)?2.6:1.16):undefined;
      const length=s.front-s.back;
      rail(s.x,s.back+s.side*.5,s.half*2,s.side,height);
      for(const sign of [-1,1])
        rail(s.x+sign*(s.half-s.side*.5),s.front-length*.5,s.side,length,plan.hospital&&s.mirror&&sign<0?1.16:height);
      // 长梯的首层平台只占左跑，入口中隔要一直延伸到门线。
      rail(s.x,(s.front+s.turn)*.5,s.center*2,plan.tvTower?s.front-s.turn:s.run,.89);
      if(!segment(plan,s,-1))rail(s.x+s.mid,s.front-.035,s.width,.066,.88);
      if(!segment(plan,s,1))rail(s.x-s.mid,s.front-.035,s.width,.066,.88);
    }
  }
  // 用四段身体的投影验证门槛。须连后胯也越过门线，尾巴按柔性关节处理。
  function aboard(g,x,z,angle,body){
    if(!g)return false;
    if(g.frame){
      ({x,z}=local(g,x,z));
      angle-=Math.atan2(g.frame.s,g.frame.c);
    }
    const dx=Math.cos(angle),dz=Math.sin(angle);
    const fits=(off,r)=>x+off*dx-r>=g.left-.004 && x+off*dx+r<=g.right+.004 &&
      (z+off*dz-g.rear)*g.face>=r-.004 && (g.door-z-off*dz)*g.face>=r+.014;
    return fits(0,body.waist) && fits(body.head,body.snout) &&
      fits(body.neck,body.shoulder) && fits(-body.hip,body.rump);
  }
  function inCab(g,x,z,front=g?.front){
    if(!g)return false;
    if(g.frame)({x,z}=local(g,x,z));
    return x>g.left&&x<g.right&&(z-g.rear)*g.face>0&&(z-front)*g.face<0;
  }
  function atDoor(g,x,z){
    if(g?.frame)({x,z}=local(g,x,z));
    return !!g && Math.abs(x-g.x)<=g.half+.055 && (z-g.front)*g.face>=-.065 && (z-g.front)*g.face<=.93;
  }
  function laneAt(s,x,body){
    const d=x-s.x,r=body.waist;
    return Math.abs(d)<s.center+r-.005 || Math.abs(d)>s.lane-r+.005 ? 0 : -Math.sign(d);
  }
  // 踏面高度随纵向路程上升，横穿半层平台不升降。相邻两跑始终相隔一道扶手。
  function height(s,x,z,index=0){
    const rise=.5*clamp(((s.toe??s.front)-z)/s.run,0,1);
    return (index+(x<s.x?rise:1-rise))/(s.landings||1);
  }
  // 与梯段剖面和金属防滑条同尺寸。镜头和移动用连续高度，足尖按真实级面落脚。
  function tread(s,x,z){
    const dz=s.run/s.count,dh=s.rise*.5/s.count;
    const k=clamp((x<s.x?(s.toe??s.front)-z:z-s.turn)/dz,0,s.count);
    const strip=Math.abs(k-Math.floor(k)-.14)*dz<Math.min(.016,dz*.15);
    return (x<s.x?0:s.rise*.5)+Math.ceil(k-.000001)*dh+(strip?.013:0);
  }
  function closedFront(s,x,index){
    return !!s.landings&&(x<s.x?index>0:index<s.landings-1);
  }
  function walk(s,x,z,dx,dz,body,index=0){
    const r=body.waist+.003,edge=s.lane-r,bar=s.center+r;
    const cross=s.turn-r;
    let u=clamp(x+dx-s.x,-edge,edge);
    let v=Math.max(s.back+s.side+r,z+dz);
    const landing=closedFront(s,x,index);
    if(landing)v=Math.min(v,s.front-s.side-r);
    if(landing && z>=s.toe+r && (v>=s.toe+r || Math.abs(u)<bar)){
      v=Math.max(v,s.toe+r);
      if(x<s.x && u>=0)index--;
      else if(x>=s.x && u<0)index++;
    }else if(z>cross && v>cross){
      if(x<s.x)u=Math.min(-bar,u);
      else u=Math.max(bar,u);
    }else if(Math.abs(u)<bar && v>cross)v=cross;
    return {x:s.x+u,z:v,index};
  }
  // 踏步窄于身体长度时，沿梯段行走，到平台再顺着扶手转向。
  // 朝向为模型的局部 +Z。横向顶住扶手时身体仍顺着楼梯，不横穿扶手。
  function heading(s,x,z,yaw,prev,body){
    const dx=Math.sin(yaw),dz=Math.cos(yaw);
    if(z>s.turn && (!s.landings||z<s.toe) && body.front+body.back>s.width){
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
  function fitTurn(s,p,yaw,body,index){
    // 在真实角度上投影四段轮廓，给背墙和侧板留出鼻尖与后胯的位置。
    // 仅校正转身动作的偏移，移动仍由 walk 控制。
    const extent=d=>Math.max(body.waist,body.head*d+body.snout,body.neck*d+body.shoulder,
      body.rump-body.hip*d)+.006;
    const dx=Math.sin(yaw),dz=Math.cos(yaw);
    p.x=clamp(p.x,s.x-s.lane+extent(-dx),s.x+s.lane-extent(dx));
    if(p.z<=s.turn+body.waist)p.z=Math.max(p.z,s.back+s.side+extent(-dz));
    if(index!=null){
      // 设备井前端同样有实墙，只有首尾平台可以直行出井。
      const closed=closedFront(s,p.x,index);
      if(closed)p.z=Math.min(p.z,s.front-s.side-extent(dz));
      if(p.z>s.turn&&p.z<(closed?s.toe:s.front)){
        p.x=p.x<s.x?Math.min(p.x,s.x-s.center-extent(dx)):Math.max(p.x,s.x+s.center+extent(-dx));
      }
    }
  }
  // 猫在踏步上追赶时同样经过平台。把实际路径长度转成两跑和横向的一段。
  function pathMetrics(s){
    const total=s.landings||1,inset=s.landings?(s.front-s.toe)*.5:0;
    const d=s.front-inset-(s.turn+s.back)*.5;
    const span=2*(d+s.mid),stride=span+2*s.mid;
    return {total,inset,d,span,stride,length:(total-1)*stride+span+inset*2};
  }
  function onPath(s,t){
    const {total,inset,d,span,stride,length}=pathMetrics(s);
    const full=clamp(t,0,1)*length-inset;
    if(full<0)return {x:s.x-s.mid,z:s.front-inset-full,fraction:0};
    if(full>length-2*inset)return {x:s.x+s.mid,z:s.front+full+inset-length,fraction:1};
    const index=Math.min(total-1,Math.floor(full/stride)),m=full-index*stride;
    if(m>span)return {x:s.x+s.mid-(m-span),z:s.front-inset,fraction:(index+1)/total};
    const x=s.x+clamp(m-d-s.mid,-s.mid,s.mid);
    const z=s.front-inset-Math.min(d,m,span-m);
    return {x,z,fraction:height(s,x,z,index)};
  }
  function progress(s,x,z,index=0){
    const {total,inset,d,span,stride,length}=pathMetrics(s);
    const a=Math.min(d,s.front-inset-z);
    const onFront=z>s.toe&&(x<s.x?index>0:index<total-1);
    const pos=z<=s.turn?d+clamp(x-s.x+s.mid,0,2*s.mid):
      onFront?(x<s.x?-s.mid:span+s.mid)-clamp(x-s.x,-s.mid,s.mid):
      x<s.x?a:span-a;
    return clamp((inset+index*stride+pos)/length,0,1);
  }
  // 图纸的东西南北向梯厅都绕自己的井心旋转。井心本身仍用世界米表示。
  function localDelta(s,x,z){
    const f=s?.frame;
    if(f)return {x:f.c*x+f.s*z,z:f.c*z-f.s*x};
    if(s?.mirror)return {x,z:-z};
    return s?.axis?{x:z,z:-s.axis*x}:{x,z};
  }
  function local(s,x,z){
    const f=s?.frame;
    if(f)return {x:f.x+f.c*(x-f.x)+f.s*(z-f.z),z:f.z+f.c*(z-f.z)-f.s*(x-f.x)};
    if(s?.mirror)return {x,z:s.mirror-z};
    return s?.axis?{x:z,z:(s.origin-x)*s.axis}:{x,z};
  }
  function world(s,x,z){
    const f=s?.frame;
    if(f)return {x:f.x+f.c*(x-f.x)-f.s*(z-f.z),z:f.z+f.c*(z-f.z)+f.s*(x-f.x)};
    if(s?.mirror)return {x,z:s.mirror-z};
    return s?.axis?{x:s.origin-z*s.axis,z:x}:{x,z};
  }
  function localYaw(s,yaw){
    if(s.frame)return yaw+Math.atan2(s.frame.s,s.frame.c);
    if(s.mirror)return Math.PI-yaw;
    return s.axis?Math.atan2(Math.cos(yaw),-s.axis*Math.sin(yaw)):yaw;
  }
  function worldYaw(s,yaw){
    if(s.frame)return yaw-Math.atan2(s.frame.s,s.frame.c);
    if(s.mirror)return Math.PI-yaw;
    return s.axis?Math.atan2(-s.axis*Math.cos(yaw),Math.sin(yaw)):yaw;
  }
  return {local,localDelta,world,inCab,selectLift,localYaw,worldYaw,layout,walls,straight,flight,segment,panels,aboard,atDoor,laneAt,height,tread,closedFront,walk,heading,fitTurn,onPath,progress};
})();
if(typeof module!=='undefined')module.exports=LANDING3;
