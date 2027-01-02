function playerGroundContact(world,body){
  const unit=TILE,{skin}=ContactMath;
  const {min,max,abs}=Math;
  const {hit,terrain,probe,near,inCover}=world;
  const point={x:0,z:0};
  // 把交互动作叠加的探身、起跳、转头限制在当前可用空间里。
  // 只修正模型根节点，不把演出时的偏移写回游戏坐标。
  function fitPose(root){
    if(!world.ready() || G.inHole || G.inBuilding?.riding || rat.stairway || rat.deck || rat.ride?.cabin ||
       inCover() || world.railActive() ||
       world.sewer())return;
    const mouse=world.body();
    const p=root.position,ox=rat.x/unit,oz=rat.y/unit;
    const dx=p.x-ox,dz=p.z-oz,len=Math.hypot(dx,dz);
    if(len>1.25)return;
    const pitch=root.rotation.x;
    if(len<1e-5 && abs(pitch)<=.07)return;
    const f=G.floor,base=G.inBuilding?world.floorY():f===1?FLOOR1_Y:0;
    const lift=terrain(ox,oz,f);
    p.y=max(p.y,base+lift+max(0,abs(pitch)-.07)*mouse.reach*.46);
    const y=p.y-base,low=y+mouse.step,high=y+mouse.height;
    near(min(ox,p.x)-.53,min(oz,p.z)-.53,max(ox,p.x)+.53,max(oz,p.z)+.53,low,high,f);
    const a=root.rotation.y,ux=Math.sin(a),uz=Math.cos(a),n=max(1,Math.ceil(len/min(.075,mouse.snout*.87)));
    let x=ox,z=oz;
    for(let i=0;i<n;i++){
      const px=x,pz=z;
      x+=dx/n;z+=dz/n;
      for(let j=0;j<5;j++){
        hit.depth=0;body(x,z,ux,uz,f,low,high);
        if(!hit.depth)break;
        if(hit.depth>.18 || j===4){x=px;z=pz;break;}
        x+=hit.x*(hit.depth+skin);z+=hit.z*(hit.depth+skin);
      }
    }
    p.x=x;p.z=z;
  }

  // 跳跃控制器也用 onPlatform 表示脚下有家具、摊位或废墟。只读取当前
  // 落脚物在碰撞网格里的截面，不把更高的桌沿、断梁当成额外踏板。
  const supportParts=[];
  let supportBase=0,supportPeak=-Infinity;
  function platform(root,base){
    supportParts.length=0;
    supportPeak=-Infinity;
    if(!rat.onPlatform||!root.userData.hero)return;
    const {x,y,z}=root.position;
    let best=Infinity,anchor=null;
    for(const b of world.candidates){
      if(!b.owner||b.owner.cameraOnly||b.owner.broken)continue;
      const dy=abs(base+ContactMath.upperSide(b,x,z)-y);
      if(dy>.065)continue;
      const d=ContactMath.distanceSq(b,x,z);
      if(d>.15*.15||d+dy*dy>=best)continue;
      best=d+dy*dy;anchor=b;
    }
    if(!anchor)return;
    supportBase=base;
    for(const b of world.candidates){
      if(b.owner!==anchor.owner||(!b.section&&abs(b.high-anchor.high)>.034))continue;
      supportParts.push(b);
      supportPeak=max(supportPeak,b.high+base);
    }
  }
  function platformHeight(x,z,h){
    for(let i=0;i<supportParts.length;i++){
      const b=supportParts[i];
      if(x<b.x0||x>b.x1||z<b.z0||z>b.z1||ContactMath.distanceSq(b,x,z)>0)continue;
      h=max(h,supportBase+ContactMath.upperSide(b,x,z));
    }
    return h;
  }
  // 只沿角色正在走的那一层取高。高架跨越地面道路时不允许两层互吸。
  function streetSupport(x,z,deck){
    const ride=rat.ride;
    if(ride?.cabin)return RigidSupport.top(VehicleSupport.road(ride.car),x,z,ride.h);
    if(G.inBuilding)return platformHeight(x,z,world.floorY()+terrain(x,z,0));
    if(G.floor)return platformHeight(x,z,FLOOR1_Y+terrain(x,z,G.floor));
    if(!deck){
      const y=world.shipFloor(x,z);
      if(y!=null)return y;
    }
    if(!deck)return platformHeight(x,z,terrain(x,z,0));
    if(deck.roof)return deck.y;
    const top=world.deckY(deck.h,x,z);
    if(top!=null)return top;
    if(deck.y<=world.bankLimit())return terrain(x,z,0);
    return deck.y;
  }
  // 从脚掌网格取最低点、趾尖、足跟及两侧的支撑点。缓存局部空间的顶点，
  // 动画、角色切换、缩放与转向后再投影到世界，抬起的爪子不被拉回地面。
  const solesCache=new WeakMap(),sample=new THREE.Vector3();
  function solePoints(mesh){
    let points=solesCache.get(mesh);
    if(points)return points;
    const vertices=mesh.geometry.attributes.position.array,ids=new Set();
    for(let j=-1;j<8;j++){
      const u=j<0?0:Math.cos(j*Math.PI/4),v=j<0?0:Math.sin(j*Math.PI/4);
      let low=Infinity,index=0;
      for(let i=0;i<vertices.length;i+=3){
        const d=vertices[i+1]-u*vertices[i]-v*vertices[i+2];
        if(d<low){low=d;index=i;}
      }
      ids.add(index);
    }
    points=Array.from(ids,i=>new THREE.Vector3().fromArray(vertices,i));
    solesCache.set(mesh,points);
    return points;
  }
  // 同一套约束处理侧身、抬头、俯冲和站立。先按世界 Y 剔除足够高的顶点，
  // 对台阶旁的趾尖、腹部与吻部再用其实际 XZ 查高。翻身时不能只取局部底面。
  // Per-call 4mm height cache on gently cambered roads (disabled on soles and
  // ramps/curbs where edge-low>=1.2cm so steep ramp clearance stays exact).
  const liftHeightCache=new Map();
  function cachedSupport(x,z,deck){
    const key=(Math.round(x*250)+524288)*1048576+(Math.round(z*250)+524288);
    let h=liftHeightCache.get(key);
    if(h===undefined){h=streetSupport(x,z,deck);liftHeightCache.set(key,h);}
    return h;
  }
  function requiredLift(mesh,center,deck,ceiling,pad,minimum,flat,useCache,tread){
    mesh.updateWorldMatrix(true,false);
    const e=mesh.matrixWorld.elements,g=mesh.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    const box=g.boundingBox;
    if(box){
      const cx=(box.min.x+box.max.x)*.5,cy=(box.min.y+box.max.y)*.5,cz=(box.min.z+box.max.z)*.5;
      const hx=(box.max.x-box.min.x)*.5,hy=(box.max.y-box.min.y)*.5,hz=(box.max.z-box.min.z)*.5;
      const minY=e[1]*cx+e[5]*cy+e[9]*cz+e[13]-(abs(e[1])*hx+abs(e[5])*hy+abs(e[9])*hz);
      if(minY+minimum>=ceiling+pad)return minimum;
    }
    const a=g.attributes.position.array;
    let lift=minimum;
    if(flat){
      const limit=center+pad;
      for(let i=0;i<a.length;i+=3){
        const y=e[1]*a[i]+e[5]*a[i+1]+e[9]*a[i+2]+e[13];
        if(y+lift<limit)lift=limit-y;
      }
      return lift;
    }
    for(let i=0;i<a.length;i+=3){
      const u=a[i],v=a[i+1],w=a[i+2];
      const y=e[1]*u+e[5]*v+e[9]*w+e[13];
      if(y+lift>=ceiling+pad)continue;
      const x=e[0]*u+e[4]*v+e[8]*w+e[12];
      const z=e[2]*u+e[6]*v+e[10]*w+e[14];
      const h=tread?tread(x,z):useCache?cachedSupport(x,z,deck):streetSupport(x,z,deck);
      if(tread||abs(h-center)<=.4)lift=max(lift,h+pad-y);
    }
    return lift;
  }
  const footRest=new Float64Array(4),correction=new Float64Array(4);
  const footInverse=new THREE.Matrix4();
  const supportFeet=Array.from({length:4},()=>new THREE.Vector3());
  // 踏步边缘可能只碰到脚掌后方的腕、踝或腋下。先解脚掌，再按绘制用的
  // 四骨骼权重投影外皮。只提高受阻的腿，躯干碰到踏面才抬高整只动物。
  const skinFrames=new WeakMap(),limbLift=new Float64Array(4);
  function fitCoat(root,coat,anchors,center,deck,ceiling,tread){
    if(!coat)return;
    const {bones,boneInverses}=coat.skeleton;
    let frames=skinFrames.get(coat);
    if(!frames){
      frames=bones.map(bone=>{
        let part=bone.parent,index=-1;
        while(part&&part!==root){
          index=anchors.indexOf(part);
          if(index>=0)break;
          part=part.parent;
        }
        return {index,matrix:new THREE.Matrix4()};
      });
      skinFrames.set(coat,frames);
    }
    for(let j=0;j<bones.length;j++){
      bones[j].updateWorldMatrix(true,false);
      frames[j].matrix.multiplyMatrices(bones[j].matrixWorld,boneInverses[j]);
    }
    const attr=coat.geometry.attributes;
    const pos=attr.position.array,idx=attr.skinIndex.array,weights=attr.skinWeight.array;
    limbLift.fill(0);
    let bodyLift=0;
    for(let i=0,k=0;i<pos.length;i+=3,k+=4){
      const u=pos[i],v=pos[i+1],w=pos[i+2];
      let y=0;
      for(let j=k;j<k+4;j++){
        if(!weights[j])continue;
        const m=frames[idx[j]].matrix.elements;
        y+=(m[1]*u+m[5]*v+m[9]*w+m[13])*weights[j];
      }
      y/=255;
      if(y>=ceiling+bodyLift)continue;
      let x=0,z=0,influence=0;
      const limb=frames[idx[k]].index;
      for(let j=k;j<k+4;j++){
        if(!weights[j])continue;
        const frame=frames[idx[j]],m=frame.matrix.elements;
        x+=(m[0]*u+m[4]*v+m[8]*w+m[12])*weights[j];
        z+=(m[2]*u+m[6]*v+m[10]*w+m[14])*weights[j];
        if(frame.index===limb)influence+=weights[j];
      }
      x/=255;z/=255;
      const h=tread?tread(x,z):streetSupport(x,z,deck);
      if(!tread&&abs(h-center)>.4)continue;
      const gap=h+.0008-y;
      if(gap<=bodyLift)continue;
      if(limb>=0&&influence>=146)limbLift[limb]=max(limbLift[limb],gap*255/influence);
      else bodyLift=gap;
    }
    root.position.y+=bodyLift;
    footInverse.copy(anchors[0].parent.matrixWorld).invert();
    const e=footInverse.elements;
    sample.set(e[4],e[5],e[6]);
    for(let i=0;i<4;i++)if(limbLift[i]>bodyLift)
      anchors[i].position.addScaledVector(sample,limbLift[i]-bodyLift);
  }
  function aboveYard(){
    return rat.siteY!=null&&world.siteRaised();
  }
  // 楼梯上已由朝向和坡度摆正躯干。沿四爪实际投影取高，避免在台阶边二次旋转身体。
  function fitFlight(root,{soles,anchors,shell,coat},plan){
    const to=world.stairPlan(),b=world.body();
    const f=plan.skyline&&plan.arrivalFlight&&rat.y/unit>plan.site.z?plan.arrivalFlight:
      plan.hospital&&plan.arrivalFlight&&(!plan.flight||rat.x/unit<725)?plan.arrivalFlight:plan.museum&&rat.x/unit<plan.flight.origin?plan.arrivalFlight:plan.flight;
    const {x,z}=LANDING3.local(f,rat.x/unit,rat.y/unit);
    if(!to&&(z<f.front||z>f.front+b.reach+.1||abs(x-f.x)>f.lane||
      abs(x-f.x)<f.center||rat.jumpY>0))return false;
    const s=LANDING3.segment(plan,f,to?to.level-plan.level:x<f.x?1:-1);
    if(!s)return false;
    const base=world.floorY(),runY=LANDING3.height(s,x,z)*(s.landings||1)*s.rise;
    function surface(u,v){
      if(s.frame)({x:u,z:v}=LANDING3.local(s,u,v));
      if(s.mirror)v=s.mirror-v;
      if(s.axis)[u,v]=[v,(s.origin-u)*s.axis];
      if(v>=s.front&&!to)return base;
      const h=LANDING3.tread(s,u,v);
      // 前端平台横跨相邻两个折返段，越过中线仍取与脚下相连的那一跑。
      return base+h-runY+Math.round((runY-h)/s.rise)*s.rise;
    }
    const ceiling=base+(b.reach/s.run+1/s.count)*s.rise*.5+.06;
    let lift=-.32;
    for(let i=0;i<4;i++){
      correction[i]=requiredLift(soles[i],base,null,ceiling,.0015,-.32,false,false,surface);
      lift=max(lift,correction[i]-b.step*.32);
    }
    lift=max(lift,(correction[0]+correction[1]+correction[2]+correction[3])*.25);
    for(const part of shell){
      const pad=max(.003,(part.userData.furLength||0)*1.08);
      lift=requiredLift(part,base,null,ceiling,pad,lift,false,false,surface);
    }
    root.position.y+=lift;
    footInverse.copy(anchors[0].parent.matrixWorld).invert();
    const e=footInverse.elements;
    for(let i=0;i<4;i++){
      const d=clamp(correction[i]-lift,-b.step*.69,b.step*.32);
      anchors[i].position.addScaledVector(sample.set(e[4],e[5],e[6]),d);
    }
    fitCoat(root,coat,anchors,base,null,ceiling,surface);
    return true;
  }
  function fitStreet(root,feet){
    const activePlan=world.plan();
    const floating=world.riding();
    if(feet&&G.inBuilding&&(activePlan?.skyline||activePlan?.hospital||activePlan?.tvTower||activePlan?.policeStation||activePlan?.museum)&&(!G.inBuilding.riding||world.stairs())&&
      !G.fall&&!rat.jetLift&&!rat.hidden&&fitFlight(root,feet,activePlan))return;
    if(!world.ready() || !feet || (G.inBuilding&&(G.inBuilding.riding||world.stairs())) ||
       G.inHole ||
       G.fall || rat.stairway || rat.jetLift || aboveYard() || rat.hidden>0 || inCover() ||
       (floating&&world.capsizing()) || world.railActive() ||
       world.sewer())return;
    const p=root.position,deck=rat.deck,body=world.body();
    const {soles,anchors,shell}=feet;
    const base=G.inBuilding?world.floorY():G.floor?FLOOR1_Y:0;
    if(rat.onPlatform)near(p.x-.77,p.z-.77,p.x+.77,p.z+.77,p.y-base-.48,p.y-base+.47);
    platform(root,base);
    if(!deck&&!G.inBuilding&&!G.floor&&!floating)world.beginHeight(p.x,p.z,1.35);
    const center=streetSupport(p.x,p.z,deck);
    if(abs(center-p.y)>.4)return;
    root.updateMatrix();
    const m=root.matrix.elements,yaw=Math.atan2(m[8],m[10]),sx=Math.sin(yaw),cz=Math.cos(yaw);
    let low=center,high=center;
    // 足底接触面高度由整只脚最高的实铺点决定，而非角色中心所在的一米格。
    for(let i=0;i<4;i++){
      const mesh=soles[i],points=solePoints(mesh);
      mesh.updateWorldMatrix(true,false);
      let y=-Infinity,u=0,v=0;
      footRest[i]=Infinity;
      for(const q of points){
        sample.copy(q).applyMatrix4(mesh.matrixWorld);
        footRest[i]=min(footRest[i],sample.y-p.y);
        const x=sample.x-p.x,z=sample.z-p.z;
        u+=x*cz-z*sx;v+=x*sx+z*cz;
        const h=streetSupport(sample.x,sample.z,deck);
        if(abs(h-center)>.4)continue;
        low=min(low,h);high=max(high,h);y=max(y,h);
      }
      supportFeet[i].set(u/points.length,Number.isFinite(y)?y:center,v/points.length);
    }
    const front=body.front*.92,back=body.back*.86;
    const nose=streetSupport(p.x+front*sx,p.z+front*cz,deck);
    const rump=streetSupport(p.x-back*sx,p.z-back*cz,deck);
    const side=body.waist*.84;
    const left=streetSupport(p.x-side*cz,p.z+side*sx,deck);
    const right=streetSupport(p.x+side*cz,p.z-side*sx,deck);
    let edge=max(nose,rump,left,right,high,supportPeak);
    // 跑动时头、臀可能越出静态轮廓。额外探查外圈，只用于决定是否精查，
    // 不用外圈高度直接抬高身体，避免还没靠近台阶就悬空。
    const pose=anchors[0].parent;
    const action=abs(pose.rotation.x)>.10||abs(pose.rotation.z)>.10||
      abs(root.rotation.z)>.10||abs(root.rotation.x)>.10;
    const extra=action?.115:.067;
    for(let i=-1;i<=1;i++){
      const u=i*(body.waist+extra);
      for(let j=-1;j<=1;j++){
        if(!i&&!j)continue;
        const v=j<0?-body.back-extra:j>0?body.front+extra:0;
        const h=streetSupport(p.x+u*cz+v*sx,p.z-u*sx+v*cz,deck);
        if(abs(h-center)<=.4)edge=max(edge,h);
      }
    }
    const radius=body.reach+extra;
    if(G.inBuilding){
      if(activePlan?.airport)edge=max(edge,world.floorY()+world.roomPeak(p.x,p.z,radius));
    }
    else if(floating)edge=max(edge,world.shipCeiling(p.x,p.z,radius));
    else if(!G.floor){
      edge=max(edge,world.walkCeiling(p.x,p.z,radius,deck)??-Infinity);
      if(!deck){
        edge=max(edge,world.sitePeak(p.x,p.z,radius));
        edge=max(edge,world.islandPeak(p.x,p.z,radius));
      }
    }
    const flat=high-low<.0005&&edge<center+.0005&&low>center-.0005;
    const lowest=min(...footRest);
    if(flat&&!action&&lowest+p.y>=center+.001)return;
    if(!flat){
      const [fl,fr,bl,br]=supportFeet;
      const along=max(.14*body.scale,fl.z+fr.z-bl.z-br.z);
      const across=max(.1*body.scale,fr.x+br.x-fl.x-bl.x);
      let rise=(fl.y+fr.y-bl.y-br.y)/along;
      if(nose>center+body.step*.7 && nose-center<.4)rise=max(rise,(nose-center-body.step*.7)/front);
      if(rump>center+body.step*.45 && rump-center<.4)rise=min(rise,-(rump-center-body.step*.45)/back);
      const pitch=-Math.atan(clamp(rise,-.56,.56));
      let cross=(fr.y+br.y-fl.y-bl.y)/across;
      if(left>center+body.step*.45 && left-center<.4)cross=min(cross,-(left-center-body.step*.45)/side);
      if(right>center+body.step*.45 && right-center<.4)cross=max(cross,(right-center-body.step*.45)/side);
      const roll=Math.atan(clamp(cross,-.36,.36));
      root.rotateX(pitch);root.rotateZ(roll);
    }
    // 旋转会移动脚掌在坡道上的投影。再取一次高度，只补实际不足的间隙。
    const useCache=!flat && (edge-low)<.012;
    if(useCache)liftHeightCache.clear();
    // 直立、躬身时仍有承重爪。腾空或翻身时不向下伸腿。
    const planted=abs(p.y-center)<.004&&pose.matrixWorld.elements[5]>.5;
    // 静止跨路沿时，允许高侧先屈腿，低侧伸腿。不要让单只爪决定全身高度。
    const brace=planted&&!flat&&!action&&feet.braced;
    const bend=brace?body.step*.32:0;
    let lift=brace?-body.step*.8:planted&&!action?-body.step*.28:0;
    const ceiling=max(high,edge)+.006;
    for(let i=0;i<4;i++){
      // 同一缓存格可能跨过标线边缘，趾尖按真实投影单独取高。
      correction[i]=requiredLift(soles[i],center,deck,ceiling,.0015,brace?-body.step*1.5:-.055,flat,false);
      lift=max(lift,correction[i]-bend);
    }
    if(brace)lift=max(lift,(correction[0]+correction[1]+correction[2]+correction[3])*.25);
    for(const part of shell){
      const clearance=max(.003,(part.userData.furLength||0)*1.08);
      lift=requiredLift(part,center,deck,ceiling,clearance,lift,flat,useCache);
    }
    p.y+=lift;
    if(!planted){
      if(!flat)fitCoat(root,feet.coat,anchors,center,deck,ceiling);
      return;
    }
    // 肩和髋可在毛皮内小幅滑动。沿世界竖直方向伸腿，让低侧的着地爪也能
    // 落在真实踏面上。保留奔跑、进食等动作中原本抬起的脚掌。
    footInverse.copy(anchors[0].parent.matrixWorld).invert();
    const e=footInverse.elements;
    // 躯干转动会同时抬高四个关节。以当前姿态最低的爪为参照，保留其他爪主动抬起的高度。
    const soleY=action?max(.0015,lowest):.0015;
    for(let i=0;i<4;i++){
      const raised=brace?0:max(0,footRest[i]-soleY);
      if(raised>.0165||!Number.isFinite(correction[i]))continue;
      const reach=clamp(lift-correction[i]-raised,-bend,body.step*(brace?.69:.44));
      anchors[i].position.addScaledVector(sample.set(e[4],e[5],e[6]),-reach);
    }
    if(!flat)fitCoat(root,feet.coat,anchors,center,deck,ceiling);
  }
  // 尾巴在碰墙和桌腿时沿表面弯折。一次查询给整条尾巴复用。
  function tailSpace(root){
    if(!world.ready()||rat.deck||world.railActive())return false;
    const {x,z}=root.position;
    const base=terrain(x,z,G.floor);
    const floor=G.inBuilding?world.floorY():G.floor?FLOOR1_Y:0;
    near(x-1,z-1,x+1,z+1,base+.001,max(base,root.position.y-floor)+.66);
    platform(root,floor);
    return true;
  }
  function bend(x,z,r,y){
    hit.depth=0;probe(x,z,r,G.floor,y-r,y+r);
    point.x=x+hit.x*hit.depth;point.z=z+hit.z*hit.depth;
    return point;
  }
  // 同一个尾链约束用于鼠、猫。先把关节转换到世界坐标，约束长度，
  // 再将余量转给表面切线。求解完回写局部坐标，绝不拉动躯干。
  const step=new THREE.Vector3(),origin=new THREE.Vector3(),last=new THREE.Vector3(),inverse=new THREE.Matrix4();
  // 沿尾链预读路缘，最后几节先抬起，避免台阶的高度差全压到一段尾骨上。
  // 路缘可以斜穿格子，也可能正好落在格子中部。
  const tailSupport=new Float32Array(64);
  function tailFloor(x,z,r,deck){
    // 相邻关节的间隙、斜穿尾管的路缘都要覆盖。四个偏移点的凸包包含尾管截面。
    const d=r*Math.SQRT2;
    let h=max(streetSupport(x,z,deck),streetSupport(x-d,z,deck),streetSupport(x+d,z,deck),
      streetSupport(x,z-d,deck),streetSupport(x,z+d,deck));
    if(rat.onCar&&!rat.onPlatform&&rat.carTopY>0&&!deck){
      const sup=world.carTop(x,z,h,rat.jumpY||0,0,rat.ride?.car);
      if(sup && sup.absTop>h)h=sup.absTop;
    }
    return h+r;
  }
  function supportChain(nodes,matrix,radii,size,thickness,spacing,deck){
    let above=-Infinity;
    for(let i=nodes.length-1;i>=0;i--){
      sample.copy(nodes[i]).applyMatrix4(matrix);
      const x=sample.x,z=sample.z,r=radii[i]*thickness*size+.004;
      above=tailSupport[i]=max(tailFloor(x,z,r,deck),above-spacing*.73);
    }
  }
  const pawMatrix=new THREE.Matrix4(),pawDelta=new Float32Array(4),pawRest=new Float32Array(4);
  const pawInverse=new THREE.Matrix4();
  // 猫的四条腿共用实例。始终从本次步态的原矩阵开始，避免动作降频时二次累积抬爪。
  function fitPaws(root,support){
    const {legs,base,grounded}=support;
    if(!grounded||!legs.visible)return;
    const {x,y,z}=root.position;
    const floor=G.inBuilding?world.floorY():G.floor?FLOOR1_Y:0;
    if(!G.inBuilding&&!G.floor)world.beginHeight(x,z,1.04);
    const anchor=floor+terrain(x,z,G.floor);
    if(abs(y-anchor)>.18)return;
    legs.updateWorldMatrix(true,false);
    const a=legs.instanceMatrix.array,points=solePoints(legs),positions=legs.geometry.attributes.position.array;
    a.set(base);
    const size=root.scale.x;
    // 路缘正好切到两个脚趾中间时，九个脚底采样点可能全在台阶下。仅在坡面或
    // 台阶附近细查足尖与腕节，绕开角色脚下的支承台阶通常只需一组快速采样。
    let ceiling=anchor;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      if(!i&&!j)continue;
      const h=floor+terrain(x+i*.294*size,z+j*.294*size,G.floor);
      if(abs(h-anchor)<.195)ceiling=max(ceiling,h);
    }
    let lower=0,higher=0;
    for(let i=0;i<4;i++){
      pawMatrix.fromArray(base,i*16).premultiply(legs.matrixWorld);
      let push=-Infinity,low=Infinity,lip=ceiling;
      for(const v of points){
        sample.copy(v).applyMatrix4(pawMatrix);
        const ground=floor+terrain(sample.x,sample.z,G.floor);
        if(abs(ground-anchor)>.195)continue;
        push=max(push,ground+.0024-sample.y);
        low=min(low,sample.y);
        lip=max(lip,ground);
      }
      const e=pawMatrix.elements;
      for(let j=0;j<positions.length;j+=3){
        const v=positions[j],w=positions[j+1],u=positions[j+2];
        const py=e[1]*v+e[5]*w+e[9]*u+e[13];
        if(py+push>=lip+.0024)continue;
        low=min(low,py);
        const px=e[0]*v+e[4]*w+e[8]*u+e[12],pz=e[2]*v+e[6]*w+e[10]*u+e[14];
        const ground=floor+terrain(px,pz,G.floor);
        if(abs(ground-anchor)<.195)push=max(push,ground+.0024-py);
      }
      // 飞扑与舔爪保留腾空量。支承腿够不到台阶时抬肩，反向跨下时伸腿。
      const d=Number.isFinite(push)?clamp(push,low-y>.014?0:-.141,.212):0;
      pawDelta[i]=d;pawRest[i]=Number.isFinite(low)?low-y:0;
      lower=min(lower,d);higher=max(higher,d);
    }
    const shift=clamp((lower+higher)*.5,-.038*size,.119*size);
    pawInverse.copy(legs.matrixWorld).invert();
    for(let i=0;i<4;i++){
      // 沿世界竖直方向伸缩，变换后不让足尖再次横向穿回踏面。
      const offset=i*16,d=pawDelta[i]-shift;
      pawMatrix.fromArray(base,offset).premultiply(legs.matrixWorld);
      const e=pawMatrix.elements,pivot=e[13],sole=y+pawRest[i];
      const k=clamp(1-d/max(.06*size,pivot-sole),.48,1.49);
      e[1]*=k;e[5]*=k;e[9]*=k;
      e[13]=pivot+d+(pivot-sole)*(k-1);
      if(k<1&&ceiling>anchor+.005){
        let extra=0;
        for(let j=0;j<positions.length;j+=3){
          const v=positions[j],w=positions[j+1],u=positions[j+2];
          const py=e[1]*v+e[5]*w+e[9]*u+e[13]+shift;
          if(py+extra>=ceiling+.0024)continue;
          const px=e[0]*v+e[4]*w+e[8]*u+e[12],pz=e[2]*v+e[6]*w+e[10]*u+e[14];
          const h=floor+terrain(px,pz,G.floor);
          if(abs(h-anchor)<.195)extra=max(extra,h+.0024-py);
        }
        e[13]+=extra;
      }
      pawMatrix.premultiply(pawInverse).toArray(a,offset);
    }
    root.position.y+=shift;
    legs.instanceMatrix.needsUpdate=true;
  }
  function fitTail(root,parent,nodes,radii,skin,thickness,spacing,paws){
    const frame=world.railFrame(root.position);
    const stairs=(rat.stairway || G.inBuilding && world.stairs()) &&
      Math.hypot(root.position.x-rat.x/unit,root.position.z-rat.y/unit)<.24;
    const hero=!!root.userData.hero,deck=hero&&rat.deck;
    const floating=hero&&world.riding();
    if(floating&&world.capsizing())return;
    supportParts.length=0;
    if(!stairs&&!frame&&!deck&&!floating&&!tailSpace(root))return;
    const outdoor=hero&&!frame&&!stairs&&!G.inBuilding?.riding&&!G.fall&&!rat.jetLift&&!aboveYard()&&
      !G.inHole&&nodes.length<=tailSupport.length;
    if(paws&&!stairs&&!frame)fitPaws(root,paws);
    parent.updateWorldMatrix(true,false);
    inverse.copy(parent.matrixWorld).invert();
    const base=G.inBuilding?world.floorY():G.floor===1?FLOOR1_Y:0;
    const size=root.scale.x,maxStep=spacing*size;
    if(outdoor){
      if(!deck&&!G.inBuilding&&!G.floor&&!floating)world.beginHeight(root.position.x,root.position.z,1.35);
      supportChain(nodes,parent.matrixWorld,radii,size,thickness,maxStep,deck);
    }
    let changed=false;
    for(let i=0;i<nodes.length;i++){
      origin.copy(nodes[i]).applyMatrix4(parent.matrixWorld);
      const rawX=origin.x,rawZ=origin.z;
      if(i){
        step.subVectors(origin,last);
        const d=step.length();
        if(d>maxStep){
          origin.copy(last).addScaledVector(step,maxStep/d);changed=true;
        }
      }
      const r=radii[i]*thickness*size+.002;
      // 尾尖比关节间距细，先从上一节做短步扫掠，以免落到薄栏另一侧。
      const dist=i ? Math.hypot(origin.x-last.x,origin.z-last.z) : 0;
      const n=max(1,Math.ceil(dist/max(.009,r+.004)));
      if(n>1){step.subVectors(origin,last).multiplyScalar(1/n);origin.copy(last);}
      for(let k1=1;k1<=n;k1++){
        if(n>1)origin.add(step);
        if(stairs){
          if(rat.stairway)world.stairTail(origin,r);
          else world.roomTail(origin,r);
          changed=true;
          continue;
        }
        let floor=frame?frame.y+.003+r:outdoor?tailSupport[i]:base+terrain(origin.x,origin.z,G.floor)+r+.002;
        if(outdoor&&(abs(origin.x-rawX)+abs(origin.z-rawZ)>.001))
          floor=max(floor,tailFloor(origin.x,origin.z,r+.002,deck));
        if(origin.y<floor){origin.y=floor;changed=true;}
        if(deck||floating)continue;
        const bx=origin.x,bz=origin.z;
        for(let pass=0;pass<3;pass++){
          let dx,dz;
          if(frame){
            const {u,v,c,s,space}=frame;
            const a=origin.x-root.position.x,b=origin.z-root.position.z;
            const x=u+a*c+b*s,z=v+b*c-a*s;
            const q=space.bend(x,z,r,origin.y-frame.y+(frame.lift||0));
            dx=(q.x-x)*c-(q.z-z)*s;dz=(q.x-x)*s+(q.z-z)*c;
          }else{
            const q=bend(origin.x,origin.z,r,origin.y-base);
            dx=q.x-origin.x;dz=q.z-origin.z;
          }
          if(!dx && !dz)break;
          origin.x+=dx;origin.z+=dz;
          if(!pass && i && k1===n && last.distanceToSquared(origin)<maxStep*maxStep*.28){
            const k=.68*maxStep/max(.00001,Math.hypot(dx,dz));
            origin.x+=dz*k;origin.z-=dx*k;
          }
          changed=true;
        }
        if(outdoor&&(abs(origin.x-bx)+abs(origin.z-bz)>.001))
          origin.y=max(origin.y,tailFloor(origin.x,origin.z,r+.002,deck));
      }
      last.copy(origin);nodes[i].copy(origin).applyMatrix4(inverse);
    }
    if(changed)skin.reshape(nodes,thickness);
  }
  return {fitPose, fitStreet, fitTail};
}
