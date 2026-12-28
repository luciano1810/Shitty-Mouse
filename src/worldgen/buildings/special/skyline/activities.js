// 交互挂在设计稿生成的家具槽上。库存只记录按钮和动作，不给房间叠放另一套模型和碰撞。
function skylineActivities(p,b,rec){
  const {site,design}=p;
  p.shopDevices=[];
  p.activities=[];
  const pieces=design.items.map(()=>[]);
  for(const o of p.objs)if(o.fixtureName&&o.skyItem!=null)pieces[o.skyItem].push(o);

  if(design.story){
    const posts={
      iron:[[-.39,-5.59],[2.18,-5.45]],
      bay:[[-1.72,-5.15],[1.55,-5.13]],
      gate:[[-1.46,-1.47],[0,-1.54],[-2.18,1.65],[.44,1.62]]
    };
    p.skyStoryPosts=posts[b.skyline].map(([x,z])=>({x:site.x+x,z:site.z+z}));
    p.stageCenter={};
    for(const [i,m] of design.items.entries()){
      if(!['stage','seal','cake','glasses','copier'].includes(m.type))continue;
      const o=pieces[i].find(o=>o.kind===m.type);
      const name=m.type==='glasses'||m.type==='copier'?m.type:'main';
      o.skyStory=name;
      o.programFixture=true;
      // 路演主目标是讲台前沿。展台中央距台下过道太远，玩家无需穿过讲台或爬上背景板。
      if(name==='main'){
        p.stageCenter.x=site.x+m.x-(m.type==='stage'?.12:0);
        p.stageCenter.z=site.z+m.z+(m.type==='stage'?.79:0);
      }else if(name==='copier'){
        p.stageCenter.subX=site.x+m.x;
        p.stageCenter.subZ=site.z+m.z;
      }
    }
  }

  // 按房间用途选用既有的掉落、声响、喷洒、散页和供电规则。保留台面，避开配套的椅子。
  const actions={
    counter:[rec.program==='hotel'?'key':'checkin','乱按登记键'],
    bar:['coffee','撞翻吧台饮品'],chart:['catalog','扯飞海图'],model:['measure','碰响展示台'],
    bridgeDesk:['reboot','乱按调度键'],console:['reboot','切换调度信号'],watch:['test','拨乱值班仪表'],
    booth:['bell','乱按呼叫铃'],salon:['brew','打翻茶水'],lab:['sample','撞倒样品瓶'],
    chief:['stamp','乱盖公章'],studio:['report','撕碎研究报告'],review:['project','乱按投影开关'],
    work:['print','撕碎工作报表'],board:['report','扯乱会议材料'],vault:['catalog','扒乱档案'],
    files:['catalog','扯飞文件'],supply:['bag','咬破补给袋'],kitchen:['chop','踩翻备菜盆'],
    suite:['key','扒飞房卡'],lounge:['brew','撞翻茶水'],dine:['boil','扒翻辣椒碟'],
    gym:['sport','乱按计时器'],climb:['sport','扰乱攀岩计时'],yoga:['pulse','乱调运动监测器'],
    hvac:['fan','塞住送风口'],server:['reboot','乱按服务器开关'],switchgear:['test','拨乱配电仪表'],
    scope:['view','撞歪观景镜'],credenza:['catalog','扒飞抽屉里的单据'],endTable:['brew','掀翻饮料'],
    bench:['brew','撞洒饮品'],plant:['spray','咬破喷雾管']
  };
  const plans=[];
  for(const [i,m] of design.items.entries()){
    const action=actions[m.type];
    if(!action)continue;
    const hosts=pieces[i].filter(o=>!o.seat&&!o.core&&!o.skyStory&&
      !['chair','barstool','sofa','wall','door','glass','partition','screen'].includes(o.kind));
    const o=hosts.find(o=>['desk','counter','workstation','reception','coffee','table','meeting','minibar','treadmill'].includes(o.kind))||hosts[0];
    if(!o)continue;
    const [theme,label]=action,cx=o.centerX-p.x0,cy=o.centerZ-p.y0;
    const caption={name:m.name||rec.theme||design.name,label};
    plans.push({type:'activity',theme,caption,x:Math.floor(cx),y:Math.floor(cy),cx,cy,rot:-m.a*Math.PI/180,
      w:1,fixtureName:o.fixtureName});
  }
  // 避免一排相同工位提供十几个重叠提示。双塔客房各保留一处房卡机。
  for(const a of plans){
    const secondWing=b.skyline==='gate'&&a.theme==='key';
    if(p.activities.some(t=>Math.hypot(a.cx-t.cx,a.cy-t.cy)<2.2||
      t.theme===a.theme&&(!secondWing||(a.cy+p.y0-site.z)*(t.cy+p.y0-site.z)>=0)))continue;
    p.activities.push(a);
    if(p.activities.length>=4)break;
  }

  // 散件属于楼层库存，初次从梯口看到时即登记。只在通道外、脚下有支撑的净空摆放。
  if(rec.loose)return;
  rec.loose=[];
  const kinds=({
    hotel:['bottle','carton'],restaurant:['orange','bottle'],gym:['ball','bottle'],
    mechanical:['bucket','carton'],data:['carton','can'],office:['can','carton']
  })[rec.program]||['bottle','can'];
  function open(x,z){
    const i=x-p.x0-.5,j=z-p.y0-.5;
    if(p.grid[j]?.[i]!==RoomLayout.PROGRAMS[p.program].floor||!p.lanes[j*p.w+i])return false;
    if(!design.parts.some(part=>[-.43,.43].every(a=>[-.43,.43].every(c=>
      SkylinePlan.contains(part.loop,x+a-site.x,z+c-site.z)))))return false;
    if(p.exit&&Math.hypot(x-p.exit.x,z-p.exit.y)<2.5)return false;
    function near(m){
      const dx=x-site.x-m.x,dz=z-site.z-m.z;
      return Math.abs(m.c*dx+m.s*dz)<m.w/2+.38&&Math.abs(m.c*dz-m.s*dx)<m.d/2+.38;
    }
    if(design.access.some(near)||design.cores.some(near))return false;
    if(p.skyStoryPosts?.some(t=>Math.hypot(x-t.x,z-t.z)<1.2))return false;
    if(rec.loose.some(t=>Math.hypot(x-t.x,z-t.z)<3))return false;
    return !p.fittings.some(a=>{
      if(a.low>.66)return false;
      const c=Math.cos(a.yaw||0),s=Math.sin(a.yaw||0),dx=x-a.x,dz=z-a.z;
      return Math.abs(dx*c-dz*s)<a.w/2+.37&&Math.abs(dx*s+dz*c)<a.d/2+.37;
    });
  }
  for(let j=1;j<p.h-1&&rec.loose.length<kinds.length;j++){
    const z=p.y0+j+.5;
    for(let i=1;i<p.w-1;i++){
      const x=p.x0+((j+rec.level)%2?i:p.w-1-i)+.5;
      if(open(x,z)){
        rec.loose.push({kind:kinds[rec.loose.length],x,z});
        break;
      }
    }
  }
}
if(typeof module!=='undefined')module.exports=skylineActivities;
