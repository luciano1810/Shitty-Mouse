// 摆放键贯穿一局，运行编号与物理宿主共享。暂时卸载和真实破坏分开处理。
function looseItems(current,nextId,invalidate){
  const objects=new Map(),byScope=new Map(),keys=new Set();
  const conf={
    can:     [.074,.144,.074,.062,'踢开汽水罐','junk'],
    ball:    [.166,.166,.166,.095,'拨动弹力球','junk'],
    apple:   [.088,.088,.088,.142,'拨动苹果','junk'],
    orange:  [.084,.084,.084,.106,'拨动橘子','junk'],
    carton:  [.374,.316,.302,.74,'推开纸箱','boxes'],
    bottle:  [.083,.253,.083,.32,'推倒玻璃瓶','glass'],
    bucket:  [.244,.257,.244,.41,'碰倒水桶','bin'],
    crate:   [.57,.39,.421,1.42,'推开木箱','crate'],
    drum:    [.404,.62,.404,1.92,'滚动油桶','barrel'],
    cone:    [.29,.452,.29,.46,'推倒路锥','fixture'],
    trolley: [.62,.69,.412,2.43,'推行手推车','boxes'],
    shopping:[.62,.69,.412,1.86,'推行购物车','boxes']
  };
  const wheeled=o=>o.kind==='trolley'||o.kind==='shopping';
  function spawn(key,kind,x,y,z,scope=current(),base=y){
    if(keys.has(key)||!Number.isFinite(x+y+z))return;
    const [w,h,d,mass,action,type]=conf[kind];
    const o={id:nextId(),kind,action,type,family:'loose',jolt:true,wreckKey:'loose/'+key,_spawnKey:key,
      scope,x,y:y+h/2+.004,z,base,size:[w,h,d],mass,rotation:[0,0,0,1],
      velocity:[0,0,0],spin:[0,0,0],awake:false,charged:0,hit:-10};
    keys.add(key);objects.set(o.id,o);
    if(!byScope.has(scope))byScope.set(scope,new Set());
    byScope.get(scope).add(o);
    invalidate();
    return o;
  }
  function nearProps(x,base,z,radius,scope=current()){
    const result=[];
    for(const o of byScope.get(scope)||[]){
      if(o.broken||Math.abs(o.base-base)>1.08||o.y-base>1.38)continue;
      const dx=o.x-x,dz=o.z-z,r=radius+Math.max(o.size[0],o.size[2])*.5;
      if(dx*dx+dz*dz<=r*r)result.push(o);
    }
    return result;
  }

  function forget(o){
    objects.delete(o.id);
    byScope.get(o.scope).delete(o);
    invalidate(o.id);
  }
  function release(o){
    if(!objects.has(o.id))return; // 重开时宿主已清空上一局的编号
    forget(o);
    keys.delete(o._spawnKey);
    o.gone=true;
  }
  function destroy(o){
    forget(o);
    if(o._spawnKey.startsWith('ws/'))keys.delete(o._spawnKey);
    o.broken=true;
  }
  function reset(){objects.clear();byScope.clear();keys.clear();}
  return {objects,byScope,keys,conf,wheeled,spawn,nearProps,release,destroy,reset};
}
