// 旧城物件常驻。其他楼层的模型可以重建，只保留本局关过的电视的稳定键。
const Televisions=(()=>{
  const off=new Set();
  const key=o=>o.wreckKey??o;
  // 混音台、档案屏和调度屏也用 tv 的材质和破坏属性，各自有独立的内容和交互。
  const available=o=>o?.kind==='tv'&&!o.bayKey&&!o.programDisplay&&!o.broken&&!o.thrown&&!o._hidden;
  const on=o=>available(o)&&!off.has(key(o));
  function receiver(it){
    const o=MAP[it.floor]?.objs[it.tvSlot];
    return available(o)&&o.wreckKey===it.tvKey?o:null;
  }
  function toggle(o){
    const id=key(o);
    if(off.delete(id))return true;
    off.add(id);
    return false;
  }
  return {available,on,receiver,toggle,reset:()=>off.clear()};
})();

// 室内摆放按同一份道具定义生成，损毁和剩余次数归各自的实例。
const Equipment=(()=>{
  const templates = [
    // 一层
    { id:'fan',     name:'落地扇',   verb:'打开落地扇', floor:0, tx:HX(24), ty:HY(12), hint:'吹一阵，把猫推远' },
    { id:'toy',     name:'玩具鼠',   verb:'按响玩具鼠', floor:0, tx:HX(5),  ty:HY(6),  hint:'吱吱叫，把猫引过去' },
    { id:'can',     name:'猫罐头',   verb:'打开猫罐头', floor:0, tx:HX(20), ty:HY(3),  hint:'开一罐，掉出吃的' },
    { id:'box',     name:'纸箱',     verb:'钻进纸箱',   floor:0, tx:HX(2),  ty:HY(17), hint:'钻进去，猫看不见你' },
    { id:'yarn',    name:'毛线球',   verb:'拨动毛线球', floor:0, tx:HX(16), ty:HY(13), hint:'猫会盯着它发呆' },
    { id:'slipper', name:'拖鞋',     verb:'踢飞拖鞋',   floor:0, tx:HX(5),  ty:HY(2),  hint:'踢出去，声音很大' },
    { id:'remote',  name:'遥控器',   verb:'用遥控器关电视', hint:'按一下关机，再按一下开机' },
    { id:'bucket',  name:'水桶',     verb:'踢翻水桶',   floor:0, tx:HX(10), ty:HY(11), insetZ:.39, hint:'踢翻，冲淡地上的味道' },
    { id:'pot',     name:'汤锅',     verb:'敲响汤锅',   floor:0, tx:HX(17), ty:HY(5),  hint:'锅盖一响，猫先愣一下' },
    { id:'boots',   name:'雨靴',     verb:'钻进雨靴',   floor:0, tx:HX(8),  ty:HY(13), hint:'踩进去，动静小一半' },
    { id:'pfan',    name:'遮阳伞',   verb:'撑开遮阳伞', floor:0, tx:HX(14), ty:HY(16), hint:'支起来挡一段视线' },
    // 二层
    { id:'fan2',    support:'ceiling', name:'老吊扇',   verb:'打开老吊扇', floor:1, tx:HX(6),  ty:HY(6),  hint:'转起来，灰都飞了' },
    { id:'box2',    name:'旧木箱',   verb:'钻进旧木箱', floor:1, tx:HX(10), ty:HY(5),  hint:'钻进去，猫看不见你' },
    { id:'can2',    name:'饼干盒',   verb:'打开饼干盒', floor:1, tx:HX(8),  ty:HY(13),  hint:'开一盒，掉出吃的' },
    { id:'lamp2',   name:'煤油灯',   verb:'点亮煤油灯', floor:1, tx:HX(3),  ty:HY(9), hint:'点亮，猫怕光' },
    { id:'clock',   name:'老座钟',   verb:'敲响老座钟', floor:1, tx:HX(6),  ty:HY(1),  hint:'敲一声，把猫引过来' },
    { id:'bell',    support:'ceiling', name:'风铃',     verb:'摇响风铃',   floor:1, tx:HX(21), ty:HY(3),  hint:'响一下，猫会竖起耳朵' }
  ];
  const byId=new Map(templates.map(d=>[d.id,d]));
  function place(id,p,city=!!p){
    const def=byId.get(id),tx=p?p.x:def.tx,ty=p?p.y:def.ty;
    const obj={...def,tx,ty,x:(tx+.5)*TILE,y:(ty+.5+(city?0:def.insetZ||0))*TILE,cd:0,flash:0,state:0};
    if(city){obj.city=true;obj.floor=0;}
    G.items.push(obj);
    return obj;
  }
  function remotes(objs,floor=0){
    // 电视柜左前角，按柜子的长边和朝向摆放，避开屏幕底座。
    for(let slot=objs.length-1;slot>=0;slot--){
      const tv=objs[slot];
      if(!Televisions.available(tv))continue;
      const {x,z,w,h}=fixtureCenter(tv),alongX=w>=h,sign=tv.flip?-1:1;
      const side=-Math.min(.724,Math.max(w,h)/2-.18);
      const px=(tv.centerX??x)+sign*(alongX?side:.096);
      const pz=(tv.centerZ??z)+sign*(alongX?.096:side);
      const it=place('remote',{x:Math.floor(px),y:Math.floor(pz)},!!tv.wreckKey);
      Object.assign(it,{floor,x:px*TILE,y:pz*TILE,tvSlot:slot,tvKey:tv.wreckKey});
    }
  }
  function reset(){
    Televisions.reset();
    G.items.length=0;
    for(const def of templates)if(def.id!=='remote')place(def.id);
    remotes(MAP.ground.objs);
    remotes(MAP.attic.objs,1);
  }
  return {place,remotes,reset};
})();
