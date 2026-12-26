function accessGantries(city,kit,roads,inMerge){
  const {panel,post,pt,segment}=kit;
  function accessSigns(h){
    const dep=h.id==='fy-dep-in',citybound=h.id==='fy-dep-out';
    const info=(dep||citybound)?{exit:dep,number:'06',street:'白帆机场 T1'}:h.access;
    const seq=h.points;
    if(!info||!seq||seq.length<2)return;
    // 门架避开还未完全分离的车道，并往前寻找有竖向净空的断面。
    const target=info.exit?Math.min(18,h.length*.29):Math.min(6.1,h.length*.46);
    let placed=-1;
    for(let i=1;i<seq.length;i++){
      const p=seq[i],q=seq[i-1];
      if(p.s<target||p.s>h.length-2)continue;
      const d=p.s-q.s;
      if(d<.01||roads.overheadBlocked(p.x,p.z,p.y,4.09,p.w*.5))continue;
      const dx=(p.x-q.x)/d,dz=(p.z-q.z)/d,edge=p.w*.5-.18;
      const v=(o,y)=>pt(p.x-dz*o,p.y+y,p.z+dx*o);
      if(h.airport&&p.y<.6&&[-edge,edge].some(o=>{
        const a=v(o,0);return roads.carriageAt(a.x,a.z);
      }))continue;
      if([-edge,0,edge].some(o=>{
        const a=v(o,0);return inMerge(h,a.x,a.y,a.z);
      }))continue;
      const title=h.id==='fy-curb-link'?'公交   到达   1F':dep?'T1   出发   2F':h.id==='fy-arr-in'?'T1   到达   1F':
        citybound?'↑  白帆大桥':h.id==='fy-arr-out'?'↑  双岛大桥':info.exit?h.name:'↑  高速入口';
      const sub=h.id==='fy-curb-link'?'X1   /   10   ARRIVALS':dep?'06   /   DEPARTURES':h.id==='fy-arr-in'?'06   /   ARRIVALS':
        citybound?'白帆岛   /   市区':h.id==='fy-arr-out'?'环湾高速   /   清岬岛':
        info.exit?'出口  '+info.number+'    '+info.street:info.street+'    环湾高速';
      CITYPARTS.group('sign',()=>{
        for(const k of [-1,1])post(v(k*edge,0),p.y,p.y+3.97,.113,'#688694');
        segment(v(-edge-.06,3.97),v(edge+.06,3.97),.14,.14,'#81979c');
        panel(title,sub,v(0,3.54),dx,dz,edge*2,1.05,dep?'#175889':'#116453');
      });
      placed=p.s;break;
    }
    if(placed<0)return;
    for(const j of [0,4,8]){
      const a=seq.findIndex(e=>e.s>=placed+j);
      if(a<=0)continue;
      const b=seq[a],c=seq[a-1],l=b.s-c.s;
      if(l<.001)continue;
      const x=(b.x-c.x)/l,z=(b.z-c.z)/l;
      for(const k of [-1,1])
        segment(pt(c.x-k*z*.44,c.y+.036,c.z+k*x*.44),pt(b.x,b.y+.036,b.z),.116,.028,'#e4e0c9');
    }
  }
  city.highways.forEach(accessSigns);
}
