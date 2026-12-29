// 每类设施单独记录已选布局。只比较地块间距，不消耗城市或玩法的随机序列。
function plotSpacing(){
  const groups=new Map();
  function add(bb,design){
    if(!groups.has(design))groups.set(design,[]);
    groups.get(design).push(bb);
  }
  function distance(bb,o){
    const dx=Math.abs(bb.x0-o.x0+(bb.w-o.w)*.5),dz=Math.abs(bb.z0-o.z0+(bb.d-o.d)*.5);
    if(dx>88||dz>88)return 88;
    const gap=Math.hypot(Math.max(0,dx-(bb.w+o.w)*.5),Math.max(0,dz-(bb.d+o.d)*.5));
    return gap<=15?gap-16:Math.hypot(dx,dz);
  }
  // 先排除地块边缘相距 15 米以内已有的主布局，再尽量拉开更远处同类布局的中心距离。
  // 无法放下第一选择时，依次尝试后续候选。尺寸和色调不计作另一种布局。
  function rank(bb,options,start){
    const candidates=options.map((_,i)=>{
      const design=options[(start+i)%options.length];
      let score=88;
      for(const o of groups.get(design)||[])score=Math.min(score,distance(bb,o));
      return {design,score};
    });
    return candidates.sort((a,b)=>b.score-a.score).map(c=>c.design);
  }
  // 小街屋聚集处可能一栋楼有九个近邻。按剩余可选数减去未安排的近邻数，
  // 先移开余量最大的楼，再逆序装配。每次装配仍取实际放下的设施登记。
  function order(lots){
    for(let i=0;i<lots.length;i++){
      const a=lots[i];
      a.near=[];
      a.free=a.options.filter(k=>!groups.get(k)?.some(o=>distance(a.bb,o)<0)).length;
      for(let j=0;j<i;j++){
        const b=lots[j];
        if(distance(a.bb,b.bb)>=0||!a.options.some(k=>b.options.includes(k)))continue;
        a.near.push(b);
        b.near.push(a);
        a.free--;b.free--;
      }
    }
    const pending=new Set(lots),result=[];
    while(pending.size){
      let next;
      for(const a of pending)if(!next||a.free>next.free)next=a;
      pending.delete(next);
      for(const n of next.near)n.free++;
      result.push(next);
    }
    return result.reverse();
  }
  function choose(bb,options,seed){
    const [design]=rank(bb,options,(seed>>>0)%options.length);
    add(bb,design);
    return design;
  }
  return {add,rank,order,choose};
}
