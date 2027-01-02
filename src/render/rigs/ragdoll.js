// 绑定坐标与蒙皮共用米制尺寸。每个条目是一个独立的 Jolt 刚体。
// 锚点相对父骨原点，质心相对本骨原点。关节轴 0 为屈伸，1/2 为纵向/前后向球窝。
function dollSkeleton(j,hero,scale){
  const bones=[],parts=[],ankles=[];
  const zero=[0,0,0];
  const at=node=>node.position.toArray();
  function bone(node,parent,anchor,center,size,mass,axis=1,low=.7,high=.45){
    const id=bones.length;
    parts.push([parent,...anchor.map(v=>v*scale),...center.map(v=>v*scale),
      ...size.map(v=>v*scale),mass*scale**3,axis,low,high]);
    bones.push({node,parent,anchor:new THREE.Vector3(...anchor),p:new THREE.Vector3(),q:new THREE.Quaternion()});
    return id;
  }
  function instance(mesh,index){
    return {mesh,index,position:new THREE.Vector3(),quaternion:new THREE.Quaternion(),scale:new THREE.Vector3()};
  }
  function tail(start,length,radius,count){
    const span=length/count;
    let prev=0;
    for(let i=0;i<count;i++){
      const d=2*radius*(1-.57*i/count);
      prev=bone(null,prev,i?[0,0,-span]:start,[0,0,-span/2],[d,d,span],.018,2,.62,.32);
      bones[prev].tail=i;
    }
    bones[prev].end=span;
  }
  if(hero){
    const big=hero==='capybara',ratBody=hero==='rat';
    const k=big?9:ratBody?1:.68;
    const mid=big?.255:ratBody?.131:.098;
    bone(j.pose,-1,zero,[0,mid,big?-.05:-.021],big?[.32,.31,.57]:ratBody?[.192,.184,.369]:[.161,.166,.222],.59*k);
    const head=bone(j.head,0,[0,big?.324:ratBody?.122:.088,j.head.position.z],
      [0,0,big?.11:ratBody?.086:.05],big?[.211,.232,.305]:ratBody?[.155,.141,.216]:[.115,.112,.141],.17*k,2,.54,.43);
    bone(j.jaw,head,at(j.jaw),[0,-.006,big?.055:ratBody?.04:.028],
      big?[.124,.044,.119]:[.049,.018,ratBody?.082:.054],.023*k,0,-.04,.48);
    for(const ear of j.ears)bone(ear,head,at(ear),[0,.022,0],[.036,.055,.016],.017*k,1,.72,.28);
    for(const l of j.legs){
      const r=big?.042:ratBody?.015:.013;
      const hip=bone(l.hip,0,[l.x!=null?l.s*l.x:l.s*(l.front?.048:.058),l.y??.09,l.z??(l.front?.104:-.122)],
        [0,-l.a/2,0],[r*2,l.a,r*2],.076*k,1,1.16,.45);
      const knee=bone(l.knee,hip,at(l.knee),[0,-l.b/2,0],[r*1.43,l.b,r*1.43],.042*k,0,
        l.front?-1.88:-.11,l.front?.11:1.88);
      bone(l.foot,knee,at(l.foot),[0,-.003,ratBody?.017:.006],
        big?[.052,.037,.085]:ratBody?[.029,.017,.065]:[.022,.012,.042],.024*k,0,-.87,.84);
    }
    if(j.tail)tail([0,.101,-.199],.435,.015,8);
  }else if(j.cat){
    bone(j.pose,-1,zero,[0,.147,-.016],[.18,.18,.414],1.55);
    const head=bone(j.head,0,[0,.198,.168],[0,.023,.038],[.17,.166,.176],.51,2,.77,.46);
    bone(j.jawPivot,head,at(j.jawPivot),[0,-.01,.03],[.059,.025,.055],.052,0,0,.55);
    for(let i=0;i<2;i++)bone(instance(j.earMesh,i),head,[i?-.046:.046,.078,.037],[0,.025,0],
      [.047,.065,.025],.048,1,.7,.3);
    j.legs.forEach((l,i)=>bone(instance(j.legMesh,i),0,[l.x,.137,l.z],[0,-.061,.007],
      [.048,.14,.058],.17,1,1.29,.55));
    tail([0,.18,-.214],.31,.024,5);
  }else if(j.dog){
    bone(j.pose,-1,[0,.47,0],zero,[.3,.31,.578],9);
    const neck=bone(j.neck,0,at(j.neck),[0,.068,.068],[.177,.21,.193],2,2,.73,.55);
    const head=bone(j.head,neck,at(j.head),[0,.01,.057],[.23,.247,.329],2.32,2,.79,.52);
    for(const {ear} of j.ears)bone(ear,head,at(ear),[0,.067,0],[.062,.142,.046],.19);
    bone(j.tail,0,at(j.tail),[0,-.098,-.19],[.09,.16,.381],.75,2,1.15,.54);
    for(const l of j.legs){
      const hip=bone(l.hip,0,l.anchor.toArray(),[0,-.103,0],[.104,.218,.108],1.05,1,1.33,.46);
      const shin=bone(l.bend,hip,[0,-.207,0],[0,-.103,0],[.064,.218,.064],.62,0,l.front?-1.95:-.1,l.front?.1:1.95);
      bone(l.foot,shin,[0,-.21,0],[0,-.067,l.front?.042:.087],[.085,.097,.146],.32,0,-.96,.86);
    }
  }else{
    bone(j.pose,-1,zero,[0,.84,0],[.325,.205,.208],10);
    const spine=bone(j.upper,0,[0,.84,0],[0,.304,0],[.33,.53,.211],20,1,.68,.57);
    const head=bone(j.head,spine,at(j.head),[0,.112,.013],[.205,.273,.225],4.6,1,.72,.88);
    bone(j.jaw,head,at(j.jaw),[0,-.043,.073],[.116,.062,.08],.58,0,-.04,.4);
    for(const l of j.arms){
      const arm=bone(l.pivot,spine,[l.pivot.position.x,.502,0],[0,-.127,0],[.108,.285,.108],2.1,1,1.98,1.02);
      const elbow=bone(l.elbow,arm,at(l.elbow),[0,-.112,.027],[.084,.246,.088],1.39,0,-2.45,.025);
      bone(l.wrist,elbow,at(l.wrist),[0,-.049,.014],[.081,.119,.058],.52,1,.72,.52);
    }
    for(const l of j.legs){
      const thigh=bone(l.pivot,0,[l.x,.84,0],[0,-.184,0],[.155,.398,.155],6.65,1,1.43,.64);
      const calf=bone(l.knee,thigh,at(l.knee),[0,-.184,0],[.116,.374,.116],3.55,0,-.015,2.38);
      ankles.push(bone(l.ankle,calf,at(l.ankle),[0,-.029,.049],[.128,.113,.248],1.21,0,-.7,.88));
    }
  }
  return {bones,parts,ankles};
}

// 宿主只在创建时接收骨长和约束。后续传回质心及世界旋转，按固定骨长还原各关节，
// 避免求解器的微小连接误差把蒙皮拉长。人物起身期间逐渐交还给动作系统。
const Ragdoll=(()=>{
  const V=THREE.Vector3,Q=THREE.Quaternion;
  const rot=new Q(),inv=new Q(),v=new V(),tip=new V(),from=new V(),matrix=new THREE.Matrix4();
  const maxDrift=2.6;
  let serial=0,stamp=0;
  const visible=new Map();
  function restore(model){
    const s=model.doll;
    if(!s)return;
    for(let i=0;i<s.savedCount;i++){
      const b=s.saved[i];
      b.node.position.copy(b.pos);b.node.quaternion.copy(b.q);b.node.scale.copy(b.scale);
    }
    s.savedCount=0;
  }
  function save(s,node){
    const b=s.saved[s.savedCount++]??={pos:new V(),q:new Q(),scale:new V()};
    b.node=node;
    b.pos.copy(node.position);b.q.copy(node.quaternion);b.scale.copy(node.scale);
  }
  function create(model,a,hero){
    const j=model.joints,root=model.group;
    const scale=root.scale.x*(j.pose.parent===root?1:j.pose.parent.scale.x);
    const skeleton=dollSkeleton(j,hero?a.hero:null,scale);
    const grip=rat.bite;
    let trip=null;
    // 只在刚被拽倒时交接当前姿势。事后再咬住一个倒地者，不能重播失衡。
    if(skeleton.ankles.length&&grip?.n===a&&a.state==='slip'&&G.t<grip.tripUntil){
      trip=j.pose.position.toArray().map(x=>x*scale);
      for(const b of skeleton.bones)trip.push(...b.node.quaternion.toArray());
    }
    return {...skeleton,scale,a,hero,root,id:++serial,trip,
      weight:0,saved:[],savedCount:0,flight:null,frame:null,version:0,active:true,dragged:false,
      elapsed:0,retired:false};
  }
  function apply(s,j){
    const {frame,bones,root,scale,weight:k}=s;
    if(j.body||j.spine){
      const body=j.body||j.spine;
      save(s,body);
      body.position.multiplyScalar(1-k);
      body.quaternion.slerp(rot.identity(),k);
      body.scale.lerp(v.set(1,1,1),k);
    }
    inv.copy(root.quaternion).invert();
    const first=s.parts[0];
    for(let i=0;i<bones.length;i++){
      const b=bones[i],p=bones[b.parent],node=b.node;
      b.q.fromArray(frame,3+i*4).premultiply(inv).normalize();
      if(p)b.p.copy(b.anchor).applyQuaternion(p.q).add(p.p);
      else{
        b.p.fromArray(frame).sub(root.position).applyQuaternion(inv);
        b.p.sub(v.fromArray(first,4).applyQuaternion(b.q)).divideScalar(scale);
      }
      if(!node)continue;
      // 警犬的腿和脚掌由步态解算器挂在模型根下，不在脊柱下。
      const absolute=j.dog&&node.parent===root;
      if(node.mesh){
        node.mesh.getMatrixAt(node.index,matrix);
        matrix.decompose(node.position,node.quaternion,node.scale);
      }else save(s,node);
      if(!p){
        // pose 在脚底，物理旋转绕质心。直接插值脚底会让翻身途中的髋部绕大圈，甚至钻地。
        const center=v.fromArray(first,4).divideScalar(scale);
        from.copy(center).multiply(node.scale).applyQuaternion(node.quaternion).add(node.position);
        tip.copy(center).applyQuaternion(b.q).add(b.p);
        node.quaternion.slerp(b.q,k);
        node.position.copy(from.lerp(tip,k)).sub(center.multiply(node.scale).applyQuaternion(node.quaternion));
      }else{
        node.position.lerp(absolute?b.p:b.anchor,k);
        node.quaternion.slerp(absolute?b.q:rot.copy(p.q).invert().multiply(b.q),k);
      }
      if(node.mesh){
        node.mesh.setMatrixAt(node.index,matrix.compose(node.position,node.quaternion,node.scale));
        node.mesh.instanceMatrix.needsUpdate=true;
      }
    }
    if(j.tail?.points){
      const points=j.tail.points,base=bones[0];
      inv.copy(base.q).invert();
      for(const [i,b] of bones.entries())if(b.tail!=null){
        from.subVectors(b.p,base.p).applyQuaternion(inv);
        const next=bones[i+1];
        if(b.end)tip.set(0,0,-b.end).applyQuaternion(b.q).add(b.p);
        else tip.copy(next.p);
        tip.sub(base.p).applyQuaternion(inv);
        for(let i=b.tail?1:0;i<=4;i++)points[b.tail*4+i].lerp(v.copy(from).lerp(tip,i/4),k);
      }
      j.tail.refresh();
    }
  }
  function update(model,a,dt,hero=false){
    const j=model.joints;
    if(!j?.pose)return;
    const flight=hero?a.carFling:a.launched;
    const active=hero?!!flight&&!G.inHole&&!a.stairway&&!a.ride&&!model.group.userData.held:
      !a.railFall&&!a.vehicleSeat&&!a.seatMix&&!a.rail&&!a.jetLift&&
      !!(flight||a.state==='slip'||a.state==='downed'||j.cat&&a.slideT>0||a.dead&&['car','blast'].includes(a.deathKind));
    let s=model.doll;
    if(s&&s.a!==a)s=model.doll=null;
    const rising=!flight&&!a.dead&&(a.getUp||0);
    const strength=active?1-clamp(rising*2,0,1):0;
    if(!s&&!strength)return;
    if(!s||active&&!s.active||s.retired&&flight&&flight!==s.flight)s=model.doll=create(model,a,hero);
    // 失去求解器后沿用最后一帧淡出。同一次倒地不能因为镜头或距离变化重新从站姿弹起。
    if(s.stamp<stamp-1||s.elapsed>.2)s.retired=true;
    if(s.frame){
      const p=s.root.position;
      const ground=p.y-(hero?a.jumpY||0:0);
      if(Math.hypot(p.x-s.frame[0],p.z-s.frame[2])>maxDrift||
         s.frame[1]<ground-.25||s.frame[1]>p.y+(hero?0:flight?.z||0)+maxDrift){
        s.retired=true;
        s.frame=null;
        s.weight=0;
      }
    }
    s.stamp=stamp;
    if(flight&&flight!==s.flight)s.version++;
    s.flight=flight;
    s.dragged=rat.bite?.n===a&&rat.bite.down;
    s.active=active;
    const solving=strength>0&&!s.retired;
    if(solving){
      visible.set(s.id,s);
      s.elapsed+=dt;
    }
    // 首包可能在顿帧期间延迟，收到有效姿态后才开始混合。
    s.weight=clamp(solving&&s.frame?strength:0,s.weight-dt*6,s.weight+dt*15);
    if(s.weight>0)apply(s,j);
    else if(!strength)model.doll=null;
    else if(s.retired)s.frame=null;
  }
  function requests(x,z,base){
    const rows=[];
    for(const s of visible.values()){
      const {root,a,flight:f,hero}=s;
      const p=root.position,lift=(hero?a.jumpY:f?.z)||0;
      const ground=p.y-(hero?lift:0);
      if(!hero&&(Math.abs(ground-base)>.64||Math.hypot(p.x-x,p.z-z)>14||
          (a.floor??0)!==G.floor)){s.retired=true;continue;}
      const vel=f||a,slide=!f&&a.state==='slip',cat=!f&&a.slideT>0;
      const vx=(slide?a.slipVx:cat?a.slideVX:vel.vx)||0,vz=(slide?a.slipVy:cat?a.slideVY:vel.vy)||0;
      const packet={id:s.id,hero,version:s.version,origin:[p.x,ground+lift,p.z],yaw:root.rotation.y,
        velocity:[vx/TILE,(hero?a.jumpVy:f?.vz)||0,vz/TILE],spin:Math.abs(f?.spin||0)};
      if(!s.frame||s.lastPacket!==stamp-1){
        packet.parts=s.parts;
        if(s.trip)packet.trip=s.trip;
      }
      s.lastPacket=stamp;
      s.origin=packet.origin;
      s.ground=ground;
      if(s.dragged&&rat.bite?.n===a&&s.ankles.length){
        const h=HERO3.active.body;
        packet.grab=[s.ankles[rat.bite.leg],x+h.front*Math.cos(rat.ang),base+h.height*.55,
          z+h.front*Math.sin(rat.ang),rat.vx/TILE,rat.vy/TILE];
      }
      rows.push(packet);
    }
    return rows;
  }
  function valid(s,frame){
    if(!Array.isArray(frame)||frame.length!==3+s.parts.length*4||!frame.every(Number.isFinite))return false;
    const [x,y,z]=frame,prev=s.frame;
    // 对照发包时的楼层和腾空高度。有限坐标也可能来自跌出地面或失控的约束。
    if(y<s.ground-.12||y>s.origin[1]+maxDrift||Math.hypot(x-s.origin[0],z-s.origin[2])>maxDrift)return false;
    if(prev&&Math.hypot(x-prev[0],y-prev[1],z-prev[2])>.2+30*Math.max(1/60,s.elapsed))return false;
    for(let i=3;i<frame.length;i+=4){
      const lengthSq=rot.fromArray(frame,i).lengthSq();
      if(lengthSq<.9||lengthSq>1.1)return false;
    }
    return true;
  }
  function receive(rows,correct){
    for(const [id,frame] of rows){
      const s=visible.get(id);
      if(!s?.origin||s.retired)continue;
      if(!valid(s,frame)){s.retired=true;continue;}
      s.frame=frame;
      if(s.active&&correct)correct(s.a,frame[0],frame[2],s.elapsed);
      s.elapsed=0;
    }
  }
  return {update,restore,requests,receive,begin(){stamp++;visible.clear();}};
})();
