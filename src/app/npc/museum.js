// 访客的落点和座位随展陈布置。导览员随首层预览生成，剧情接管其台词，不另生成重叠的人。
function museumPeople(plan,place,seatGuest){
  const {cx,cz,stalls}=MuseumPlan,half=Math.PI/2;
  function post(x,z,yaw,kind,title,line,role=kind){
    const n=place(cx+x-plan.x0,cz+z-plan.y0,half-yaw,kind,title,line,role,0,true);
    if(!n)return;
    n.dutyHours=plan.hours;
    return n;
  }
  function visitor([x,z,yaw]){
    return post(x,z,yaw,'tourist','参观者',null,'passenger');
  }
  function seated(name,dx,dz,sip=false){
    const obj=plan.objs.find(o=>o.fixtureName===name);
    if(!obj||obj.broken||obj.thrown||obj._hidden)return;
    const table=plan.slots[obj.tableSlot];
    if(table?.broken)return;
    const x=obj.centerX,z=obj.centerZ;
    const n=visitor([x+dx-cx,z+dz-cz,half-obj.ang]);
    if(!n)return;
    seatGuest(n,{obj,wreckKey:obj.wreckKey,x:x*TILE,y:z*TILE,sip});
    if(table)n.post.table=table;
    if(sip)n.post.task='tea';
  }
  if(plan.level===0){
    for(const [x,z] of [[-5.73,-1.66],[5.41,-1.55]])for(const side of [-1,1]){
      const staff=post(x+side*.88,z+1.09,Math.PI,'staff',x<0?'咨询员':'售票员',
        x<0?(side===1?'想看完整的恐龙骨架，去二楼。想和它对视，就上三楼回廊。':'两边都有楼梯。要坐电梯，请往西走。'):
          (side===1?'三楼东边的玻璃柜里有只小家鼠。看看它的尾巴有多少节。':'四楼是海岸温室，南窗边有看海的长椅。'),'host');
      if(staff)staff.post.fixture=plan.objs.find(o=>o.fixtureName==='desk'+x);
    }
    const guide=post(-4.83,-3.1,.27,'staff','导览员','跟着地上的铜线，从鲸鱼下方穿过南门，就到海滨步道了。','host');
    if(guide)guide.museumGuide=true;
    const greetings={
      flowers:'喜欢海边的植物？四楼温室里还能看到幼苗。',market:'买点零食带去海边吧，南门出去就是步道。',
      pizza:'披萨刚出炉，旁边有空位，坐下慢慢吃。',music:'听听这张唱片，开头的海浪声是在馆后录的。',
      food:'小心锅沿烫。看完展再回来吃，汤底正好入味。'
    };
    for(const [x,z,,label,,key] of stalls){
      const clerk=post(x,z-.82,Math.PI,['pizza','food'].includes(key)?'chef':'staff',label+'店员',
        greetings[key]);
      if(clerk)clerk.post.fixture=plan.objs.find(o=>o.fixtureName===key);
    }
    for(const p of [[4.22,-3.15,-.65],[-1.87,2.4,1.33],[7.69,.12,2.4],[-8.89,-2.04,-.69],
      [1.92,4.89,3.14],[-16.89,-3.49,1.03],[12.65,-2.55,.2],[2.47,.64,1.11]])visitor(p);
  }else if(plan.level===1){
    visitor([-17.51,-2.03,-1]);visitor([17.51,-2.03,1]);
  }else if(plan.level===2){
    for(const s of [-1,1]){
      visitor([10.69*s,-2.78,-s*1.1]);visitor([4.38*s,3.86,Math.PI]);
      seated('stool'+(18.53*s),0,-.92);
    }
  }else{
    for(const p of [[-8.66,-1.19,1.24],[8.66,-1.19,-1.24],[1.59,4.68,-.51],[-2.14,-.11,-1.64],
      [-5.86,-1.66,1.94],[6.5,-2.32,.32],[-3.98,4.1,.13],[-11.81,-3.94,-1.72]])visitor(p);
    seated('table-18.64:-1',.9,0,true);seated('table21.1:1',-.89,0,true);
    seated('bench0',0,-.86);seated('bench-2',0,-.9);
  }
}
