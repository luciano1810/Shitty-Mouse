// 步行寻路和实体接触使用同一个身形比例。窄通道贴边时也要能找回中心线。
function pedestrianScale(o){return clamp(o.look?.scale||1,.7,1.25);}
function actorContacts(world){
  const {min,max,abs}=Math;
  const {skin,probeBody,updateBox}=ContactMath;
  const unit=TILE;
  const {hit,probe,near,candidates,terrain,restrictedFootway,inCover}=world;
  let visibleYaw=null;
  function facing(yaw){visibleYaw=Number.isFinite(yaw)?Math.PI/2-yaw:null;}
  function body(x,z,dx,dz,f,low,high,mouse=world.body(),mantle=0){
    probeBody(mouse,x,z,dx,dz,probe,f,low,high,mantle);
  }
  // 碰撞层内部用相对高度。街面的承载面使用绝对高度，人物和探针随同一载具移动。
  function feet(o,x,z,f){
    const fixed=o===rat?o.siteY:!f&&!G.inBuilding?o.deckY:null;
    return (fixed??terrain(x,z,f))+(o===rat?o.jumpY||0:0);
  }
  // 只对实际在场的角色做接触。行人按双脚站距留出空间，躲藏和扑抓演出除外。
  const actors=[];
  function tank(o,index,x,z,f){
    const base=feet(o,x,z,f);
    const b=updateBox(actors,index,x,z,3.3,4.9,Math.PI/2-(o.ang||0),base,base+2.25);
    b.disc=false;b.owner=o;candidates.push(b);
  }
  function actorBodies(x,z,dx,dz,f){
    if(rat.hidden>0 || G.inHole || rat.deck)return;
    const x0=x+min(dx,0)-1,x1=x+max(dx,0)+1,z0=z+min(dz,0)-1,z1=z+max(dz,0)+1;
    let n=0;
    for(const list of [world.contactNpcs(),G.owners,G.cats,G.pursuit?.units]){
      if(!list || (list===G.cats && rat.dashT>0 && G.pursuit))continue;
      if(list===G.pursuit?.units && G.pursuit.map!==MAP[f])continue;
      for(const o of list){
        if(o.altitude || (o.engaged && o.duty && (rat.inv>0 || rat.dashT>0)))continue;
        if(o.dead||o.launched||o.rail||o.state==='sleep'||o.state==='downed'||
          o.state==='slip'||(o.floor||0)!==f)continue;
        const u=o.x/unit,v=o.y/unit;
        if(o.role==='tank'){
          if(u<x0-3.5||u>x1+3.5||v<z0-3.5||v>z1+3.5)continue;
          tank(o,n++,u,v,f);
          continue;
        }
        const job=o.post;
        if(job?.type==='patient'){
          // 接触面与卧姿共用床面标高和离床进度。铺巾在床上，床下没有直立的人墙。
          if(u<x0-.8||u>x1+.8||v<z0-.8||v>z1+.8)continue;
          const lift=HospitalCare.height(job),k=job.leaving||0,op=job.care==='surgery';
          const yaw=Math.PI/2-o.ang,s=pedestrianScale(o);
          const offset=(op?-.12:.033)*s*(1-k);
          const b=updateBox(actors,n++,u+offset*Math.cos(o.ang),v+offset*Math.sin(o.ang),
            (op?.81:job.care==='scan'||job.care==='emergency'?.56:.78)*(1-k)+.42*k,
            (1.86-1.42*k)*s,yaw,lift,lift+.35+1.34*k);
          b.disc=false;b.owner=o;candidates.push(b);
          if(op&&k<.35){
            const arms=updateBox(actors,n++,u,v-.39,1.55,.28,0,lift-.05,lift+.14);
            arms.disc=false;arms.owner=o;candidates.push(arms);
          }
          continue;
        }
        if(u<x0||u>x1||v<z0||v>z1)continue;
        if(job?.patient&&HospitalCare.attending(o)){
          // 俯身时，手臂和随手器械只占床沿以上的空间。
          const a=o.ang,reach=job.type==='rounds'?.6:.73;
          const b=updateBox(actors,n++,u+.44*reach*Math.cos(a),v+.44*reach*Math.sin(a),
            .48,reach+.16,Math.PI/2-a,.94,1.64);
          b.disc=false;b.owner=o;candidates.push(b);
        }
        const cat=list===G.cats;
        // 只有正在追击的猫会拦路，巡逻、打滑和眩晕的猫都让玩家通过。
        if(cat && G.pursuit && (rat.inv>0 || !world.chasing(o)))continue;
        const r=cat?.116:clamp(.19*(o.look?.scale||1),.14,.215);
        const base=feet(o,u,v,f);
        const b=updateBox(actors,n++,u,v,2*r,2*r,0,base,base+(cat?.38:o.role==='dog'?.66:1.64));
        b.disc=true;b.owner=o;
        candidates.push(b);
      }
    }
  }
  // 暂停时只探测候选轮廓。即使换角失败也不移动角色、不挤开路人或门扇。
  function canFit(mouse){
    if(G.inHole || G.inBuilding?.riding || rat.stairway || inCover())return false;
    const a=rat.ang||0;
    if(world.railActive()){
      const frame=world.railFrame();
      if(!frame)return false;
      const {space,u,v,c,s}=frame;
      const bearing=Math.atan2(s,c);
      return space.fits(u,v,a-bearing,mouse) &&
        (visibleYaw==null || space.fits(u,v,visibleYaw-bearing,mouse));
    }
    // CITYDECK 在道路两边各留了 .56 格护栏净距，足够放下三只角色。
    if(rat.deck)return mouse.reach<=world.deckMargin();
    const x=rat.x/unit,z=rat.y/unit,f=G.inBuilding?0:G.floor;
    const y=feet(rat,x,z,f),low=y+mouse.step,high=y+mouse.height,r=mouse.reach+.015;
    near(x-r,z-r,x+r,z+r,low,high,f);
    actorBodies(x,z,0,0,f);
    hit.depth=0;
    body(x,z,Math.cos(a),Math.sin(a),f,low,high,mouse);
    if(visibleYaw!=null)body(x,z,Math.cos(visibleYaw),Math.sin(visibleYaw),f,low,high,mouse);
    return hit.depth===0;
  }
  function resolve(o,r,fromX=o.x,fromZ=o.y,entering=null){
    const player=o===rat,mouse=world.body();
    const f=G.inBuilding?0:(player?G.floor:(o.floor===1?1:0));
    const dx=(o.x-fromX)/unit,dz=(o.y-fromZ)/unit;
    let x=fromX/unit,z=fromZ/unit;
    if(player&&!f&&!G.inBuilding&&!o.deck&&!world.railActive()&&
       world.driveway(o,x,z,dx,dz))return;
    if(!player&&restrictedFootway(x+dx,z+dz,f)&&!restrictedFootway(x,z,f)){
      o.x=fromX;o.y=fromZ;o.vx=o.vy=0;
      if(o.path)o.path.length=0;
      return;
    }
    const scale=player?1:pedestrianScale(o);
    const cat=!player && (o.role==='dog' || o.def?.eye!=null || o.stray!=null);
    const catSize=o.role==='dog'?1.46:(o.id||o.idx)==='fat'?1.14:(o.id||o.idx)==='kitten'?.82:1;
    const radius=player ? mouse.waist : cat ? .153*catSize : Math.max(.256,r/unit)*scale;
    const height=player ? mouse.height : cat ? .441*catSize : 1.69*scale;
    const trackVelocity=player ? !rat.bite?.n&&!rat.bite?.door&&Math.hypot(o.vx,o.vy)>18 :
      cat && !o.slideT && !o.stun && Math.hypot(o.vx,o.vy)>14;
    const a=trackVelocity?Math.atan2(o.vy,o.vx):(o.ang||0);
    const ux=Math.cos(a),uz=Math.sin(a);
    const vis=player && visibleYaw!=null && Math.cos(a-visibleYaw)<.99;
    const vx=vis?Math.cos(visibleYaw):0,vz=vis?Math.sin(visibleYaw):0;
    // 最大步长小于最小圆半径。每一步只沿法向退出，保留切向位移。
    const steps=max(1,Math.ceil(Math.hypot(dx,dz)/(player ? min(.078,mouse.snout*.87):radius*.62)));
    const pad=max(.56,player?mouse.reach+.13:radius+.22);
    const y0=feet(o,x,z,f);
    const street=player&&!G.inBuilding&&!f&&!o.deck&&o.siteY==null&&!o.bayTunnel&&!o.stairway;
    // 室外滑板场的单级踏步高 .16 米。坡道按小步取高，不把整座坡的高度当成一步。
    const stepLimit=street ? .17 : G.inBuilding&&!G.inBuilding.riding&&world.plan()?.stepLimit;
    let tread=street ? y0-(o.jumpY||0) : stepLimit?terrain(x,z,f):0;
    near(x+min(dx,0)-pad,z+min(dz,0)-pad,x+max(dx,0)+pad,z+max(dz,0)+pad,
      min(-1,y0-1),max(12,y0+height+1),f);
    if(player)actorBodies(x,z,dx,dz,f);
    else if(!f && !G.inBuilding && G.pursuit?.units?.length && o.role!=='tank'){
      let tn=0;
      for(const u of G.pursuit.units){
        if(u.role!=='tank' || u.dead)continue;
        const ux=u.x/unit,uz=u.y/unit;
        if(abs(ux-x)>5 || abs(uz-z)>5)continue;
        tank(u,tn++,ux,uz,0);
      }
    }
    if(entering)for(let i=candidates.length-1;i>=0;i--){
      if(candidates[i].owner===entering)candidates.splice(i,1);
    }
    // 坐下和起身时只有本人能进入自己的座椅，其他人和玩家仍碰撞。
    const seat=o.post?.seat;
    if(seat && G.inBuilding){
      for(let i=candidates.length-1;i>=0;i--){
        const owner=candidates[i].owner;
        if(owner&&(owner===seat.obj||seat.seed!=null&&owner.seed===seat.seed&&
            (owner.kind==='chair'||seat.publicSeat&&(owner.marinaService==='wait'||owner.kind==='diningtable'))))candidates.splice(i,1);
      }
    }
    for(let i=0;i<steps;i++){
      const prevX=x,prevZ=z;
      x+=dx/steps;z+=dz/steps;
      const targetX=x,targetZ=z;
      const airborne=stepLimit&&player&&o.jumpY>0;
      const y=airborne?tread+o.jumpY:dx===0&&dz===0?y0:feet(o,x,z,f);
      const low=y+(player?mouse.step:.098),high=y+height;
      const mantle=(player && (o.jumpY||0)>.14) ? .14 : 0;
      for(let pass=0;pass<8;pass++){
        hit.depth=0;
        if(player){
          body(x,z,ux,uz,f,low,high,mouse,mantle);
          if(vis)body(x,z,vx,vz,f,low,high,mouse,mantle);
        }else if(cat){
          probe(x+ux*.27*catSize,z+uz*.27*catSize,radius*.88,f,low,high);
          probe(x+ux*.13*catSize,z+uz*.13*catSize,radius,f,low,high);
          probe(x,z,radius,f,low,high);
          probe(x-ux*.16*catSize,z-uz*.16*catSize,radius,f,low,high);
        }else probe(x,z,radius,f,low,high);
        if(!hit.depth)break;
        if(pass===7){x=prevX;z=prevZ;break;}
        x+=hit.x*(hit.depth+skin);z+=hit.z*(hit.depth+skin);
      }
      if(stepLimit){
        // 实体碰撞可能把中心推出踏步。用修正后的落点逐段比较，不能从侧面直接吸上高台。
        const next=street&&!airborne&&x===targetX&&z===targetZ?y:terrain(x,z,f);
        const rise=next-tread;
        // 只约束园林和厂区登记的高面，街道、码头等保留各自的通行规则。
        if(rise && (airborne || abs(rise)>stepLimit+1e-6) &&
           (!street || (rise>0?world.raisedPlot(x,z):world.raisedPlot(prevX,prevZ)))){
          const reach=airborne?o.jumpY+(street?0:mouse.step):0;
          if(rise>stepLimit+1e-6 && rise>reach){
            x=prevX;z=prevZ;continue;
          }
          // 腾空时保持绝对标高，离开高台边缘后由跳跃控制器处理下落。
          if(player){
            o.jumpY=max(0,(o.jumpY||0)-rise);
            if(!o.jumpY && o.jumpVy<0)o.jumpVy=0;
          }
        }
        tread=next;
      }
    }
    if(!f&&!G.inBuilding&&!o.deck&&world.bridgeGap(x,z)){x=fromX/unit;z=fromZ/unit;}
    o.x=x*unit;o.y=z*unit;
  }
  function move(o,dx,dz,r,entering){
    const x=o.x,z=o.y;o.x+=dx;o.y+=dz;resolve(o,r,x,z,entering);
  }
  return {body, canFit, resolve, move, facing, feet};
}
