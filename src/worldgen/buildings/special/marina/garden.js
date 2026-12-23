// 帆影汇 · 海风花园。全楼只有一套露台模型，留在裙楼的共同外壳上。
// 平面占位、近身接触、损坏和外景使用同一份米制布置。y 从四楼踏面开始。
const MarinaGardenPlan = (() => {
  'use strict';
  const form=TIDE_MARINA_FORM,PI=Math.PI,layouts=[];
  function add(role,kind,x,z,w=1,d=1,yaw=0,style=0){
    for(const u of [x+.06,x+w-.06])for(const v of [z+.06,z+d-.06])
      if(!form.inside(2,u,v,.25))return;
    layouts.push({role,kind,x,z,w,d,yaw,style,cx:x+w/2,cz:z+d/2});
  }
  // 南北两片木甲板留出贯穿东西门的五米观景轴。海侧的桌组错开一米，
  // 中间是面向海峡的步道。北侧轨道观景廊和通向站厅屋顶的开口完全留空。
  add('bar','minibar',64,2,5,2);
  for(const [x,z,i] of [[64,6,0],[69,7,1],[64,11,3],[69,12,2],
    [64,23,1],[69,24,0],[64,27,2],[69,28,3],[3,8,1],[3,26,4],
    [10,34,2],[60,34,1]])add('cafe','diningtable',x,z,3,3,(i-1)*.11,i);
  for(const [i,[x,z]] of [[61,2],[70,4],[62,14],[67,14],[62,21],[69,21],[62,31],[68,32],
    [58,1],[3,4],[4,13],[3,22],[4,31],[14,35],[30,35],[42,35],[55,35]].entries())
    add('tree','planter',x,z,2,2,0,i);
  for(const [x,z,dir] of [[17,35,0],[21,35,0],[26,35,0],[46,35,0],[50,35,0],
    [65,32,0]])add('seat','bench',x,z,3,1,dir);
  for(const [x,z] of [[64,15],[64,21],[6,15],[6,21],[33,36],[41,36],[66,33]])
    add('light','lampitem',x,z);
  for(const z of [15,21])add('scope','telescope',72,z);
  // 花池在直线段连续布置。弧段按幕墙在花池中心的切向旋转。
  for(const x of [1,73])for(const z of (x===1?[6,9,12,22,25,28]:[8,11,14,22,25,28]))
    add('border','planter',x,z,1,z===14?2:3,PI/2);
  for(const x of [18,21,24,27,30,42,45,48,51,54])add('border','planter',x,37,3,1);
  for(const x of [6,9])add('border','planter',x,1,3,1);
  const rim=form.contour(2);
  function tangent(x,z){
    let dist=Infinity,yaw=0,last=rim.at(-1);
    for(const next of rim){
      const dx=next[0]-last[0],dz=next[1]-last[1],u=x-last[0],v=z-last[1];
      const f=Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz)));
      const r=Math.hypot(u-dx*f,v-dz*f);
      if(r<dist){dist=r;yaw=Math.atan2(-dz,dx)}
      last=next;
    }
    return yaw;
  }
  for(const [x,z] of [[2,3],[4,2],[69,2],[72,5],[73,32],[71,34],[68,35],
    [65,36],[58,37],[15,37],[8,35],[6,34],[2,32]])
    add('curve','planter',x,z,1,1,tangent(x+.5,z+.5));

  function plan({put,zone,plaque}){
    zone('海风花园 · 咖啡吧',61,0,14,16,',');
    zone('临海观景台',61,16,14,5,',');
    zone('海峡露天茶座',61,21,14,18,',');
    zone('南岸木栈廊',8,33,53,6,',');
    zone('西翼树荫庭',0,2,8,33,'c');
    for(const [i,a] of layouts.entries()){
      const obj=put(a.kind,a.x,a.z,a.w,a.d,{fixture:true,gardenIndex:i,gardenRole:a.role,flip:a.yaw===PI});
      if(a.role==='bar')obj.store='海风咖啡吧';
    }
    plaque(59.92,18.5,-1,0,'海风花园　·　观海咖啡','ROOF GARDEN    /    CAFÉ',0x255351);
    plaque(8.08,18.5,1,0,'树荫庭','WEST GARDEN',0x255351,2.64);
    plaque(37.5,32.91,0,-1,'南岸木栈廊','SOUTH PROMENADE',0x255351,2.76);
  }

  return {plan, layouts};
})();
if (typeof module !== 'undefined') module.exports = MarinaGardenPlan;
