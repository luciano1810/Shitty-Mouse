// 运营只维护班次与站序。线路停靠点经 physical 映射到实体站台及实际乘降侧。
const RailService=(()=>{
  const headway=30, dwell=10, accel=3.55;
  function schedule(line,physical){
    const chain=line.stations,n=chain.length,legs=[];
    const runLength=2*(chain[n-1].s-chain[0].s);
    const count=Math.ceil((runLength/17.5+2*(n-1)*(dwell+accel))/headway);
    const period=count*headway,running=period-2*(n-1)*(dwell+accel);
    let cursor=0;
    for(let i=0;i<2*n-2;i++){
      const dir=i<n-1?1:-1,j=dir===1?i:2*n-2-i;
      const st=chain[j],dest=chain[j+dir],platform=physical(st);
      const turn=j===0||j===n-1,side=(turn?-dir:dir)*st.orient;
      const distance=Math.abs(dest.s-st.s),seconds=distance/runLength*running+accel;
      const leg={st,dest,turn,platform,line,side,dir,distance,start:cursor,seconds,terminal:chain[dir===1?n-1:0]};
      legs.push(leg);
      cursor+=dwell+seconds;
    }
    return {count,period,legs};
  }
  function arrival(leg,trains,halted){
    if(!leg)return {eta:Infinity,train:null,open:false,remaining:0};
    if(halted(leg.line))return {eta:Infinity,train:null,open:false,remaining:0,blocked:true};
    let eta=Infinity,train=null;
    for(const t of trains){
      if(t.line!==leg.line)continue;
      if(t.leg===leg && t.stop)return {eta:0,train:t,open:t.open,remaining:t.left};
      const d=(leg.start-(t.clock+t.phase)%t.period+t.period)%t.period;
      if(d<eta){train=t;eta=d;}
    }
    return {eta,train,open:false,remaining:0};
  }
  function seconds(n){return String(Math.max(0,Math.ceil(n))).padStart(2,'0')+' 秒';}
  function countdown(info){
    if(info.blocked)return '暂停运营';
    if(!info.train)return '不载客';
    return info.eta>0 ? seconds(info.eta) : info.open ? '开门 '+seconds(info.remaining-.87) :
      info.remaining<2 ? '关门中' : '到站';
  }

  // 保留首次停运时刻供制动和疏散使用。抢修期间再发生结构事故，升级为本局停运。
  function interruptions(){
    const lines=new Map();
    function suspend(line,at,temporary=false){
      const current=lines.get(line.id);
      if(current){
        if(!temporary)current.temporary=false;
        return false;
      }
      lines.set(line.id,{at,temporary});
      return true;
    }
    function resume(line){
      return !!lines.get(line.id)?.temporary&&lines.delete(line.id);
    }
    return {suspend,resume,fault:line=>lines.get(line.id),hold:line=>lines.has(line.id),
      outages:()=>[...lines.keys()],newRun:()=>lines.clear()};
  }
  return {interruptions,headway,dwell,accel,schedule,arrival,seconds,countdown};
})();
