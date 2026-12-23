// 地勤在机位、航站楼门口和跑道两侧值守。每个岗位和所在街区或楼层一起休眠。
function airportStaffPosts({world,runway,axis}){
  const posts=[[18,-4],[49,-5],[-3,12],[5,57],[33,53],[55,52],[3,79],[34,83],[66,76],
    [92,60],[117,36],[137,77],[-23,82]].map(([u,v])=>world(u,v));
  for(let s=12;s<runway.length;s+=34)posts.push(axis(s,17));
  for(let s=18;s<225;s+=36)posts.push(axis(s,78));
  for(const s of runway.links)posts.push(axis(s+9,54));

  function uniform(n,indoor){
    n.airportStaff=true;n.kindName=indoor?'机场安保':'机场地勤';
    const hat=indoor?'#173a51':'#ffd349';
    Object.assign(n.look,{top:indoor?'uniform':'reflective',shirt:indoor?'#28637c':'#f2b538',
      pants:'#21394d',hatKind:indoor?'guardcap':'helmet',hat,hatColor:hat,
      hasUmb:false,prop:'none',pattern:'solid',phone:false});
    n.look.sig=npcLookKey(n.look);
  }
  function inside(plan,post){
    const points=plan.level?[[8,17],[33,15],[56,14],[15,33],[47,33]]:
      [[13,17],[28,8],[26,28],[43,21],[61,20]];
    points.forEach(([x,z],i)=>post(plan.x0+x,plan.y0+z,plan.level+'-'+i,true));
  }
  return {posts,uniform,inside};
}
