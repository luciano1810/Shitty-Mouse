// 采用室内原有批次和分片索引。家具从所属物件取位，设备随 CITYACT 的枢轴运动。
const PlanningFit=(()=>{
  const ink=0x183944,bronze=0xdda45b,teal=0x177972,light=0xffda8e,steel=0x779297;
  const trunks=new THREE.CylinderGeometry(1,1,1,8),branches=new THREE.CylinderGeometry(1,1,1,7);
  const pot=new THREE.CylinderGeometry(1,1,1,12),crown=new THREE.DodecahedronGeometry(1);
  function segment(a,b,r){
    const v=new THREE.Vector3(...a),u=new THREE.Vector3(...b),dir=u.clone().sub(v);
    const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.clone().normalize());
    return new THREE.Matrix4().compose(v.lerp(u,.5),q,new THREE.Vector3(r,dir.length(),r));
  }
  function beam(batch,c,a,b,r){
    const g=branches.clone().applyMatrix4(segment(a,b,r));
    batch.add(g,c,'gallery',0,0,0,0,0,0,1,1,1,true);
    g.dispose();
  }
  const recipe=draw=>planningDesign({T:THREE,city:CITY3D,planningModel,planningRelief,...draw});
  const detailed=(draw,...origin)=>recipe({...draw,trim:planningDetails(draw,...origin)});
  function text(root,title,x,y,z,w,h,angle){
    return new TIDE_KIT.Kit(root,0).sign(x,y,z,w,h,title,'',angle,null,'#fff1c6',null);
  }
  function label(batch,title,x,y,z,w,h){
    if(batch.contactOnly)return;
    const sign=text(batch.markings??=new THREE.Group(),title,x,y,z,w,h,0);
    // 图集材质可以共享，展签四角必须随自己的柜体消失，不能直接修改公共平面。
    const geo=sign.geometry=sign.geometry.clone().applyMatrix4(sign.matrix);
    sign.matrix.identity();
    const owner=batch.collider||batch.partition;
    if(owner)PartIndex.bind(owner,geo.attributes.position,0,geo.attributes.position.count);
  }
  function furniture(o,batch,g){
    const style=c=>c===light||c===0xffdd95?'emit':'gallery';
    const x=o.x+o.w/2,z=o.y+o.h/2,preview=batch.preview;
    const hall=CITY3D.getBuilding(PlanningHall.id),axis=hall.x0+hall.w/2;
    // 小模型是展品表面的一部分。碰撞只取台座与台板，不为沙盘上的每一栋小楼注册刚体。
    batch.preview=!!o.diorama;
    const draw={
      box(c,u,h,v,w,t,d,angle=0,solid){
        const support=solid??(!o.diorama&&Math.min(w,t,d)>.046&&Math.max(w,t,d)>.32);
        batch.add(g.box,c,style(c),u,h,v,0,angle,0,w,t,d,!support);
      },
      mesh(c,geo,u,h,v){
        batch.add(geo,c,style(c),u,h,v,0,0,0,1,1,1,true);
        geo.dispose();
      },
      land(c,points,y,h){
        this.mesh(c,planningRelief(THREE,points,h,false),x,.055+y,z);
      },
      cyl:(c,u,h,v,r,t,n,detail)=>batch.add(n===8?trunks:pot,c,style(c),u,h,v,0,0,0,r,t,r,detail||r<.1),
      orb:(c,u,h,v,w,t=w,d=w)=>batch.add(crown,c,'gallery',u,h,v,0,(u-axis)*4,0,w,t,d,true),
      rod:(c,a,b,r)=>beam(batch,c,a,b,r),
      sign:(s,u,h,v,w,t)=>label(batch,s,u,h,v+.005,w,t)
    };
    const trim=batch.contactOnly?null:planningDetails(draw,x,.055,z);
    recipe({...draw,trim}).furnish(o,x,.055,z,o.galleryTitle);
    trim?.room(o);
    batch.preview=preview;
  }
  function stairFlight(batch,stair){
    batch.preview=true;
    detailed({
      box:(c,x,y,z,w,h,d)=>batch.box(c,w,h,d,x,y,z,'gallery'),
      rod:(c,a,b,r)=>beam(batch,c,a,b,r)
    }).stairs(stair.x,.055,stair.y);
  }
  function device(rec,P){
    const design=recipe({
      box:(c,x,y,z,w,h,d)=>(c===light?P.glow:P.solid).box(w,h,d,x,y,z,c),
      sign:(s,x,y,z,w,h)=>text(P.pivot,s,x,y,z+.004,w,h,0)
    });
    // 设备组已经按 plan.activities 中的正反朝向旋转。
    design.device(rec.variant.key,0,.055,0,0);
  }
  // 被门廊接管时，BreachTrim 移走此层的隔窗展示。只提交外观，不再注册一套机关和碰撞。
  function windowDisplay(p,batch,g,landing){
    envelope(p,batch,null,g,null,landing?'stairs':'street');
    if(landing!==-1&&p.level+1<p.storeys)stairFlight(batch,p.stairs);
    const room=[p.buildingId,p.level,p.seed,p.w,p.h].join('|');
    for(const d of p.activities){
      if(AssetDamage.destroyed('fixture:'+room+'|'+d.type+'|'+d.x+','+d.y))continue;
      recipe({
        box:(c,x,y,z,w,h,t)=>batch.box(c,w,h,t,x,y,z,c===light?'emit':'gallery'),
        sign:(s,x,y,z,w,h,a)=>text(batch.markings??=new THREE.Group(),s,x,y,z,w,h,a)
      }).device(d.theme,p.x0+d.cx,.055,p.y0+d.cy,d.rot);
    }
  }
  function envelope(p,shell,sideBatch,g,put,windowOnly=false){
    const {w,h,x0,y0,level}=p;
    if(!shell){
      for(const s of [1,-1])put?.(w/2+s*(w/2-.22),h/2,2.716,4.6,.38,null,null,false,0,h-4);
      return;
    }
    const hall=CITY3D.getBuilding(p.buildingId),a=w/2,b=h/2,X=x0+a,Z=y0+b;
    const faces=[[x0,y0,0,1],[x0+w,y0,-1,0],[x0,y0+h,0,-1],[x0,y0,1,0]];
    const sides=faces.map(f=>sideBatch?sideBatch(...f):shell);
    for(const batch of sides)batch.preview=true;
    function panel(side,along){
      const [x,z,nx,nz]=faces[side],i=Math.floor(along);
      const tx=x+(nx?Math.min(nx,0):i),tz=z+(nz?Math.min(nz,0):i);
      if(BuildingDamage.open(p.buildingId,level,tx,tz))return null;
      const batch=sides[side];
      if(!windowOnly)batch.partition=PartIndex.recordPanel(p,tx,tz,true);
      return batch;
    }
    // 沿每一米墙板裁切窗格。完整玻璃会挡住角色，碎掉一格时只留下相邻格的框、灯槽和玻璃。
    let side=0;
    const design=recipe({box(c,u,y,v,width,t,d,yaw){
      const across=side%2?b+v:a+u;
      const l=Math.max(0,across-width/2),r=Math.min(side%2?h:w,across+width/2);
      for(let i=Math.floor(l);i<r;i++){
        const x=Math.max(l,i),z=Math.min(r,i+1),mid=(x+z)/2;
        const batch=panel(side,mid);
        if(!batch||z-x<.0001)continue;
        const finish=c===light?'emit':c===0x27627a||c===0x72b3ba?'glass':'gallery';
        batch.add(g.box,c,finish,side%2?X+u:x0+mid,y,side%2?y0+mid:Z+v,0,yaw,0,z-x,t,d,true);
      }
    }});
    if(windowOnly!=='street')PlanningArchitecture.windows(hall,(k,i,u,width,j)=>{
      if(i!==level||k===0)return;
      side=k;
      design.windowBay(a,b,k,i,u,width,j,0);
    });
    for(side=0;side<4;side++){
      const [x,z,nx,nz]=faces[side],len=nx?h:w;
      for(let i=0;i<len;i++){
        const batch=panel(side,i);
        if(!batch)continue;
        const cx=x+(nx?0:i+.5),cz=z+(nz?0:i+.5);
        // 门扇、侧向碰撞和门框仍归活动门。留出框间实际净宽，门槛处不穿过踢脚线。
        const entry=side===2&&p.exit&&Math.abs(i-p.exit.gx)<=1;
        const trim=entry ? .4 : 0;
        const length=1-(entry&&i===p.exit.gx?1:trim);
        const shift=entry?Math.sign(i-p.exit.gx)*.5*trim:0;
        function piece(c,y,off,l,t,d,mat='gallery',collision=false){
          if(l<=0)return;
          batch.add(g.box,c,mat,cx+nx*off+shift,y,cz+nz*off,0,nx?Math.PI/2:0,0,l,t,d,!collision);
        }
        if(!side){
          piece(0x215057,1.486,.069,1,2.854,.135,'gallery',true);
          piece(0xc68b56,2.92,.081,1,.07,.19);
          // 定稿剖面在铜线处收边。实景天花底标高为 3.049 米，内退封板接入其下皮。
          piece(0x215057,3.004,.063,1,.106,.116);
          piece(ink,.099,.061,1,.09,.116);
          if(i===a)label(batch,'0'+(level+1)+'     '+p.programLabel,X,2.399,y0+.158,5.893,.497);
        }else{
          // 玻璃使用真实街景。隐形接触面与已登记的玻璃格同生共灭。
          if(!windowOnly&&length)batch.wallContact(cx+shift,1.56,cz,nx?.056:length,3.12,nx?length:.056);
          if(nx){
            piece(0xb7b6a7,.215,.062,1,.32,.113);
            piece(steel,.393,.062,1,.034,.136);
          }else piece(ink,.099,.061,length,.09,.116);
        }
        if(nx&&(i===0||i===h-1))
          batch.add(g.box,ink,'gallery',cx+nx*.081,1.496,y0+(i ? h-.081 : .081),0,0,0,.164,2.882,.164,true);
        batch.partition=null;
      }
    }
    if(!level){
      const door=p.exit.x;
      const front=sides[2];
      front.add(g.box,ink,'gallery',door,2.685,y0+h,0,0,0,1.957,.538,.096,true);
      for(const s of [-1,1])front.add(g.box,bronze,'metal',door+s*.914,1.23,y0+h,0,0,0,.081,2.46,.146,true);
    }
    for(const batch of sides){batch.partition=null;batch.preview=!!windowOnly;}
    if(p.lift)label(shell,p.label,p.lift.x,2.685,p.lift.front+.053,1.59,.312);
  }
  function landscape(root,hall,roof,cityPart){
    const group=new THREE.Group(),kit=new TIDE_KIT.Kit(group,0);
    const a=hall.w/2,b=hall.d/2,X=hall.x0+a,Z=hall.y0+b;
    group.name=roof?'gallery:garden':'gallery:street';

    const design=detailed({
      box:(c,x,y,z,w,h,d)=>kit.box(x,y,z,w,h,d,c,'matte'),
      cyl:(c,x,y,z,r,h,n)=>kit.piece(n===8?trunks:pot,TIDE_KIT.frame(x,y,z).scale(new THREE.Vector3(r,h,r)),c,'matte'),
      rod:(c,a,b,r)=>kit.piece(branches,segment(a,b,r),c,'matte'),
      orb(c,x,y,z,w,h=w,d=w){
        const m=TIDE_KIT.frame(x,y,z,x*4).scale(new THREE.Vector3(w,h,d));
        kit.piece(crown,m,c,'matte');
      },
      sign:(s,x,y,z,w,h)=>kit.sign(x,y,z,w,h,s,'',0,null,'#fff1c6',null),
      item(kind,x,z,w,d,h,draw){
        const o=CITYPARTS.asset(kind,'street');
        CITYPARTS.bounds(o,X+x,0,Z+z,w,h,d);
        cityPart(X+x,Z+z,w,d,0,h,0,kind==='tree',o);
        kit.object(o,draw);
      }
    });
    // 设计模型以独立展台为零点，实景需抬到南港大道既有人行道上。
    kit.at(X,roof?0:StreetCapacity.WALK_Y-.027,Z,0,()=>{
      if(roof)design.garden(hall,hall.height);
      else{
        const width=hall.w+3.64;
        kit.box(0,.016,b+1.226,width,.024,2.45,0xf5f1e3,'matte');
        for(let j=0;j<Math.floor(width);j++)
          kit.box(j-width/2+1,.029,b+1.224,.016,.007,2.446,0xcac6b8,'matte');
        for(const z of [.047,.905,1.771,2.443])
          kit.box(0,.029,b+z,width,.007,.015,0xc1beb2,'matte');
        kit.box(hall.entrance.x+.5-X,.052,b+.441,2.16,.02,.85,teal,'matte');
        design.frontage(a,b,hall.entrance.x+.5-X,PlanningHall.halls);
      }
    });
    kit.finish();
    root.add(group);
  }
  function roofPlan(b,topY){
    const {cx,cz,raw}=b,a=raw.w/2,d=raw.d/2;
    b.roofFeature='garden';
    b.hasBillboard=b.hasHelipad=false;
    const r=b.rooftop=RoofPlan.create(raw,topY,(x,z)=>{
      const u=Math.abs(x-cx),v=Math.abs(z-cz);
      if(u>a||v>d)return null;
      return topY+(Math.min(u,v)<.465?.116:.054);
    },.981);
    for(const s of [-1,1]){
      RoofPlan.item(r,'rest',cx+s*3.12,cz-1.19,2.41,.575,topY+.568);
      for(const t of [-1,1]){
        RoofPlan.item(r,null,cx+s*(a-1.03),cz+t*(d-1.11),.73,.73,topY+2.52);
        RoofPlan.item(r,null,cx+s*a*.485,cz+t*d*.48,a*.57,d*.43,topY+.34);
      }
    }
    return r;
  }
  return {furniture,device,stairFlight,windowDisplay,envelope,landscape,roofPlan,recipe};
})();
