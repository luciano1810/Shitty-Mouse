/* 将一次道具生成中的几何区间和碰撞体指向同一个对象。
   完整街区仍按材质合批，损毁前支持半损弯曲凹陷并提取原网格真实子构件抛射。 */
const CITYPARTS = (() => {
  'use strict';
  const {attach,unindex,collect,...parts}=PartIndex;
  const {bind,bounds}=parts;
  const restore=[],repairs=new WeakMap(),registered=new WeakSet();
  const dynamicList=[],dynamicByGroup=new Map();
  function finish(b,attr,colorAttr=null,measure=true){
    if(!b.cuts)return;
    const ar=attr.array;
    for(const cut of b.cuts){
      const {owner:o,start}=cut,end=cut.end??ar.length;
      if(end<=start)continue;
      bind(o,attr,start,end,colorAttr);
      if(!measure)continue;
      // 直接读取所属的连续三元组。subarray 只借用合批缓冲，边界不含相邻物件。
      const {min,max}=partBox.setFromArray(ar.subarray(start,end));
      bounds(o,(min.x+max.x)/2,min.y,(min.z+max.z)/2,max.x-min.x,max.y-min.y,max.z-min.z);
    }
    b.cuts=null;b.writing=null;
  }

  // 在模型自身的水平朝向下取边界，再变回世界坐标。只包含可见实体，
  // 避免细长摊位旋转后把相邻的可行走三角区也堵住。
  const envelope=new THREE.Box3(),toLocal=new THREE.Matrix4();
  const centre=new THREE.Vector3();
  const partBox=new THREE.Box3(),parentMatrix=new THREE.Matrix4();
  // 合批前的实体零件保持分离，避免把地毯、标牌和展示柜之间的空位并成一面墙。
  function pieceShapes(o,yaw){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    parentMatrix.multiplyMatrices(toLocal,o.group.matrixWorld);
    envelope.makeEmpty();
    o.contacts=[];
    for(const {g,m} of o.pieces){
      if(!g.boundingBox)g.computeBoundingBox();
      partBox.copy(g.boundingBox).applyMatrix4(m);
      const {min,max}=partBox;
      // 先排除薄饰面，不能因受击倾斜把整块地毯变成障碍。
      if(max.y-min.y<.055||Math.max(max.x-min.x,max.z-min.z)<.12)continue;
      partBox.applyMatrix4(parentMatrix);
      envelope.union(partBox);
      const w=max.x-min.x,d=max.z-min.z,x=(min.x+max.x)*.5,z=(min.z+max.z)*.5;
      const round=g.type==='CylinderGeometry'&&Math.abs(m.elements[5])>.99;
      o.contacts.push(ContactMath.shape(o,c*x+s*z,c*z-s*x,w,d,
        min.y-o.layerY,max.y-o.layerY,yaw,round));
    }
  }
  function groupShape(o){
    // 触地的实体可以只是模型的一部分。网面、悬空装饰和特效不扩大占地，
    // 场景组仍是唯一的损毁、隐藏、恢复和注销对象。
    const group=o.group.solidRoot||o.group;
    const e=group.matrixWorld.elements;
    const yaw=Math.atan2(e[8],e[10]);
    toLocal.makeRotationY(-yaw);
    if(o.pieces)pieceShapes(o,yaw);
    else MeshKit.bounds(group,envelope,toLocal);
    if(envelope.isEmpty())return null;
    const {min,max}=envelope;
    envelope.getCenter(centre).applyMatrix4(toLocal.transpose());
    return ContactMath.shape(o,centre.x,centre.z,Math.max(.22,max.x-min.x),
      Math.max(.22,max.z-min.z),min.y,max.y,yaw,false);
  }
  function fixedShape(o,b){
    return ContactMath.shape(o,(b.x0+b.x1)/2,(b.z0+b.z1)/2,
      Math.max(.22,b.x1-b.x0),Math.max(.22,b.z1-b.z0),b.y0,b.y1,0,false);
  }
  function indexGroup(o,body){
    // 破坏、碎屑和特效保留世界高度，碰撞只取当前层的相对高度。
    attach(o,body);
    if(!o.pieces)o.contacts=[o.layerY?{...body,low:body.low-o.layerY,high:body.high-o.layerY}:body];
  }
  let nextOrder=0;
  const localSolids=[];
  const solid=o=>o.family==='dynamic'&&o.solid&&o.group.visible&&o.group.parent;
  const byOrder=(a,b)=>a.contactOrder-b.contactOrder;
  // 与损毁查询共用分桶。多格收集后恢复登记顺序，接触深度相同时仍选同一件。
  // 返回的数组只供当前探针使用。
  function solidsAt(scope,x0,z0,x1,z1){
    localSolids.length=0;
    collect(x0,z0,x1,z1,scope,solid,localSolids,true);
    if(localSolids.length>1)localSolids.sort(byOrder);
    return localSolids;
  }
  function registerGroup(group,{type='booth',scope='street',box,solid=true,beforeBreak,layerY=0,pieces,wreckKey}={}){
    if(dynamicByGroup.has(group))return dynamicByGroup.get(group);
    group.updateWorldMatrix(true,true);
    const o={...PartIndex.asset(type,'dynamic'),scope,group,layerY,pieces,wreckKey,breakable:true,solid,beforeBreak,
      rotation:group.rotation.clone(),transform:box?null:group.matrixWorld.clone()};
    const body=box?fixedShape(o,box):groupShape(o);
    if(!body||body.high-body.low<.16||body.hw>7||body.hd>7)return null;
    indexGroup(o,body);
    o.contactOrder=nextOrder++;
    dynamicList.push(o);
    dynamicByGroup.set(group,o);
    return o;
  }
  function unregisterGroup(group){
    const o=dynamicByGroup.get(group);
    if(!o)return false;
    unindex(o);
    dynamicByGroup.delete(group);
    localSolids.length=0;
    dynamicList.splice(dynamicList.indexOf(o),1);
    return true;
  }
  function syncDynamicBox(o){
    const {group,transform}=o;
    if(!transform)return; // 显式指定的街景平台使用作者给出的世界坐标
    group.updateWorldMatrix(true,false);
    if(transform.equals(group.matrixWorld))return;
    group.updateWorldMatrix(false,true);
    const next=groupShape(o);
    if(!next)return;
    transform.copy(group.matrixWorld);
    unindex(o);
    indexGroup(o,next);
  }
  function updateGroups(scene){
    for(let i=dynamicList.length-1;i>=0;i--){
      const o=dynamicList[i];
      let p=o.group,visible=true;
      while(p&&p!==scene){visible=visible&&p.visible;p=p.parent;}
      if(!p){unregisterGroup(o.group);continue;}
      if(o.broken)continue;
      o._hidden=!visible;
      if(visible)syncDynamicBox(o);
    }
  }
  function remember(o,undo){
    // 飞机和廊桥也持有场景组。仅临时注册的街景随组退场，固定资产按局恢复。
    const dynamic=o.family==='dynamic';
    if(o.family!=='props'&&!dynamic&&!o.stationEquipment){restore.push(undo);return;}
    let bag=repairs.get(o);
    if(!bag){
      bag=[];
      repairs.set(o,bag);
      // 同一站务设备可反复报修，每局只保留一个重置入口。
      if(!dynamic&&!registered.has(o)){
        registered.add(o);
        restore.push(()=>{repair(o);registered.delete(o);o.core=false;});
      }
    }
    bag.push(undo);
  }
  // 保留静止姿态供受损形变使用。动画直接移动原来的实例及其阴影。
  function animateInstances(o){
    const instances=o.fragments.filter(a=>a.attr.itemSize===16);
    for(const a of instances)a.held=fragmentBuffer(a).slice();
    const part=new THREE.Matrix4();
    return transform=>{
      for(const a of instances){
        if(!o.broken){
          if(transform)part.fromArray(a.held).premultiply(transform).toArray(a.attr.array,a.first);
          else a.attr.array.set(a.held,a.first);
          a.attr.needsUpdate=true;
        }
        if(!transform)a.held=null;
      }
    };
  }
  // 首次半损变形或移除前只拷贝一次原始几何快照，确保清障车修复与重开局完全无损还原。
  function ensureSaved(o,temporary=false){
    // 房间副本可以释放，常驻合批则由原几何区间记录一次重开局所需的快照。
    if(o?.residentGeometry)return ensureSaved(o.residentGeometry);
    const list=o?.fragments;
    if(!list?.length)return false;
    for(const a of list)if(!a.orig)a.orig=fragmentBuffer(a).slice();
    if(temporary || o._savedOrig)return true;
    o._savedOrig=true;
    const undo=()=>{
      for(const a of list)if(a.orig){
        fragmentBuffer(a).set(a.orig);
        a.attr.needsUpdate=true;
        a.orig=null;
      }
      o._savedOrig=false;
      o._dented=0;
    };
    remember(o,undo);
    return true;
  }
  // 高耐久物件半损态：底座锚定地面，上部随冲击方向发生弯曲、局部瘪陷与微下沉。
  function deform(o,hit,severity,temporary){
    const b=fragmentBounds(o);
    if(!b)return false;
    const {dx,dz}=hit;
    const len=Math.hypot(dx,dz);
    const ux=len>.001?dx/len:1,uz=len>.001?dz/len:0;
    const sev=clamp(severity,.18,.95);
    if(!o.fragments?.length){
      if(o.family==='dynamic'){
        if(!o._dented&&!temporary)remember(o,()=>{
          o.group.rotation.copy(o.rotation);
          o._dented=0;
        });
        o.group.rotation.x=o.rotation.x+uz*sev*.24;
        o.group.rotation.z=o.rotation.z-ux*sev*.24;
        syncDynamicBox(o);
        o._dented=sev;
        return true;
      }
      return false;
    }
    const H=Math.max(.18,b.y1-b.y0);
    if(H<.2 || Math.max(b.x1-b.x0,b.z1-b.z0)>18)return false;
    if(o._dented && sev<=o._dented+.04)return false;
    ensureSaved(o,temporary);
    o._dented=sev;
    const maxBend=sev*Math.min(.36,H*.21);
    const radius=clamp(.4*Math.max(b.x1-b.x0,b.z1-b.z0,H),.18,1.16);
    const local=(x,y,z)=>{
      const q=((x-hit.x)**2+(y-hit.y)**2+(z-hit.z)**2)/(radius*radius);
      return q>=1?0:(1-q)**2;
    };
    const buckle=sev*Math.min(.095,Math.min(b.x1-b.x0,b.z1-b.z0,H)*.16);
    for(const a of o.fragments){
      const src=a.orig,dst=fragmentBuffer(a),itemSize=a.attr.itemSize;
      if(a.geometry){
        // 所有材质批次采用同一个、以底座为轴的剪切。铰链跟着主体走，别的实例保持原样。
        const lean=sev*.11,k=1-sev*.048;
        for(let i=0;i<16;i+=4){
          const h=src[i+1]-(i===12?b.y0:0);
          dst[i]=src[i]+ux*lean*h;
          dst[i+1]=src[i+1]+(k-1)*h;
          dst[i+2]=src[i+2]+uz*lean*h;
        }
      }else if(itemSize===16){
        for(let off=0;off<src.length;off+=16){
          for(let k=0;k<16;k++)dst[off+k]=src[off+k];
          const hy=Math.hypot(src[off+4],src[off+5],src[off+6]);
          const hx=Math.hypot(src[off],src[off+1],src[off+2]);
          const hz=Math.hypot(src[off+8],src[off+9],src[off+10]);
          if(hy<.06 && Math.max(hx,hz)>1.1)continue; // 保留贴地光斑不悬空
          const h=clamp((src[off+13]-b.y0)/H,0,1);
          if(h<.05 && src.length===16){
            // 贴地整件实例（如停放车辆）：底部锚定地面，受击时车身顺冲击方向微倾并略微压塌悬挂。
            const lean=sev*.095;
            dst[off+4]=src[off+4]+ux*hy*lean;
            dst[off+5]=src[off+5]*(1-sev*.065);
            dst[off+6]=src[off+6]+uz*hy*lean;
            dst[off+12]=src[off+12]+ux*sev*.05;
            dst[off+14]=src[off+14]+uz*sev*.05;
            continue;
          }
          const shift=maxBend*h*h+buckle*Math.sin(h*Math.PI)*(.32+local(src[off+12],src[off+13],src[off+14]));
          const tilt=maxBend*1.55*h/H;
          dst[off+4]=src[off+4]+ux*hy*tilt;
          dst[off+6]=src[off+6]+uz*hy*tilt;
          dst[off+12]=src[off+12]+ux*shift;
          dst[off+13]=src[off+13]-.45*shift*shift/H;
          dst[off+14]=src[off+14]+uz*shift;
        }
      }else{
        for(let off=0;off+2<src.length;off+=3){
          const x=src[off],y=src[off+1],z=src[off+2];
          const h=clamp((y-b.y0)/H,0,1);
          const dent=buckle*local(x,y,z)*Math.min(1,h*6);
          const shift=maxBend*h*h+dent;
          dst[off]=x+ux*shift;
          dst[off+1]=y-.45*shift*shift/H;
          dst[off+2]=z+uz*shift;
        }
      }
      if(!a.held)a.attr.needsUpdate=true;
    }
    return true;
  }
  // 撤销以被改写的范围为单位，不替换缓冲。既不丢失相邻物件动画，也不新增绘制。
  function remove(o,temporary=false){
    if(o.broken)return false;
    if(o.residentGeometry){
      remove(o.residentGeometry);
      o.broken=true;
      return true;
    }
    if(!temporary)ensureSaved(o);
    const release=o.beforeBreak?.();
    o.broken=true;
    const group=o.group;
    if(group)group.visible=false;
    if(!temporary)remember(o,()=>{
      o.broken=false;
      release?.();
      if(group&&!o._hidden)group.visible=true;
    });
    clear(o);
    return true;
  }
  function clear(o){
    for(const a of o.fragments||[]){
      a.attr.array.fill(0,a.first,a.end);
      a.attr.needsUpdate=true;
    }
  }
  function repair(o){
    const undo=repairs.get(o);
    if(!undo)return false;
    for(let i=undo.length-1;i>=0;i--)undo[i]();
    repairs.delete(o);
    return true;
  }
  function reset(){
    for(let i=restore.length-1;i>=0;i--)restore[i]();
    restore.length=0;
    for(const o of dynamicList){repair(o);unindex(o);}
    dynamicList.length=localSolids.length=nextOrder=0;
    dynamicByGroup.clear();
  }

  return {...parts, finish, animateInstances, deform, extractShards, clear, remove, repair, reset, registerGroup, unregisterGroup, updateGroups, solidsAt, dynamicSolids:()=>dynamicList};
})();
