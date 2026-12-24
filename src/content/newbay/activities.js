// 新湾城 — the public concourse and the paid rail area have separate lifts.
function newBayActivities({ruined,onStairs,times,toast,addNoise,eatIngredient}){
  const id='xinwancheng';
  const actions={
    cold:'领取冰鲜虾',weigh:'称配菜',spice:'取海苔碎',
    map:'查找旧版地图',ticket:'查看寄存凭条',bind:'装订旅行手册',bag:'开启寄存柜',
    lost:'领取寻物委托',water:'给花盆浇水',departures:'查两线到站时间',guide:'查询委托进度',
    sound:'录制钟声',listen:'试听海浪',sample:'切换音色并试听',mix:'合成进站曲',
    prep:'清洗食材',cook:'烤制焗饭',snack:'尝一块奶酪',meal:'领取焗饭',
    brew:'喝手冲咖啡',draft:'绘制疏导图',pause:'歇脚恢复体力',print:'打印校样',
    sync:'同步客流数据',dispatch:'发布疏导图',review:'校对站台方向'
  };
  function nearby(p){
    if(G.floor||G.inPipe||rat.deck||ruined(id)||onStairs())return [];
    const out=[];
    function add(key,label,x,z,r,fixture){
      const dist=Math.hypot(rat.x-TILE*x,rat.y-TILE*z);
      if(dist<=r*TILE)out.push({kind:'street',ref:{newBay:key,fixture},label,verb:label,x:x*TILE,y:z*TILE,r:r*TILE,dist,
        anchor:{x,z,base:p?.floorY||0,h:1.55,hx:.42,hz:.35}});
    }
    if(p)for(const b of newBayShops.bays)if(b.level===p.level){
      if(b.pages)add(b.key,'翻阅《'+b.title+'》',b.x,b.z-.92,1.34);
      else add('pause','歇脚恢复体力',b.x,b.z-.92,1.34);
    }
    if(p?.level>=2&&p.level<=4)for(const i of [0,2,3,5]){
      const {x,z,s}=newBayShops.store(p.level-2,i);
      if((rat.x/TILE-x)*s> -5.24)continue;
      const l=p.level-2;
      add(['pickup','audition','tray'][l],['查看自提单','试听进站曲','敲响餐盘'][l],x-s*5.43,z,1.74);
    }
    if(p?.level===6&&rat.y/TILE>225.03){
      add('departures',actions.departures,newBayTree.x+3.02,225.19,1.18);
      add('pause','候车区歇脚',newBayTree.x-3.14,225.27,1.1);
    }
    if(p)for(const a of p.bayPoints){
      const x=p.x0+a.gx,z=p.y0+a.gz;
      const fixture=p.objs[a.slot];
      if(fixture.broken||(rat.y/TILE-z)*a.front<.3)continue;
      const label=a.key==='dispatch'&&G.newBay?.steps?.[3]===5?'查两线到站时间':
        a.key==='mix'&&G.newBay?.steps?.[2]===3?'回放进站曲':actions[a.key];
      add(a.key,label||a.label,x,z+a.front*.68,1.18,fixture);
    }
    return out;
  }
  // Each errand has its own cursor so a transfer or a second errand never
  // overwrites a delivery. Rewards are once per run, including after re-entry.
  const jobs=[
    [['cold','B2 冷链取货','领到一盒冰鲜虾'],['weigh','B2 蔬果称重','配好两份蔬菜'],['prep','3F 备餐台','洗净食材'],['cook','3F 焗饭厨房','焗饭出炉'],['meal','3F 取餐窗口','分到一份芝士焗饭']],
    [['lost','1F 失物招领','接到寻找旅行手册的委托'],['bag','B1 行李寄存','凭寄存条取回散页'],['map','B1 旧版地图','找到缺失的海湾折页'],['bind','B1 装帧工作室','修好手册，已送回招领处']],
    [['sound','2F 录音间','录下到站钟声'],['listen','2F 唱片试听','选好海浪底音'],['mix','2F 混音台','完成新湾城进站曲']],
    [['draft','4F 共享工位','绘好换乘疏导图'],['print','4F 图纸室','取到校样'],['review','5F 评审室','通过双线换乘评审'],['sync','5F 设备间','同步两线数据'],['dispatch','5F 调度席','疏导图已发布']]
  ];
  function use(key){
    const state=G.newBay||(G.newBay={steps:[0,0,0,0]});
    const tell=t=>{toast(t,'info',4);return true;};
    const preview=()=>{
      const notes=state.chime?[392,494,587,784]:[523,659,784];
      notes.forEach((hz,i)=>AU.tone(AU.now()+i*.18,hz,hz,.31,'sine',.06));
    };
    if(key?.startsWith('read')){
      const book=newBayShops.bays.find(b=>b.key===key);
      if(!book)return false;
      const page=state[key]||0;
      state[key]=(page+1)%book.pages.length;
      return tell('《'+book.title+'》 '+(page+1)+'/'+book.pages.length+'  '+book.pages[page]);
    }
    if(key==='pickup')return tell(state.steps[1]>=4?'旅行手册已送回招领处。':'07 号柜 · 取件凭条请到 1F 失物招领处领取。');
    if(key==='audition'){preview();return tell(state.chime?'试听四音和弦':'试听三音钟声');}
    if(key==='tray'){
      if(state.tray>G.t)return true;
      state.tray=G.t+2;
      AU.tone(AU.now(),1270,690,.24,'triangle',.11);
      addNoise(15,rat.x,rat.y);return tell('餐盘叮当作响');
    }
    if(key==='departures')return tell(times());
    if(key==='ticket')return tell(['先到 1F 失物招领取凭条','凭条 07  ·  去本层东侧行李寄存柜','已取散页  ·  西侧书架找旧版地图','去本层装帧工作室合订','旅行手册已送回 1F'][state.steps[1]]);
    if(key==='spice'){
      if(state.steps[0]>=4)return tell('本次焗饭已出炉');
      if(state.seaweed)return tell('已装好一包海苔碎');
      state.seaweed=true;sfx.click();return tell('带上了海苔碎，3F 焗饭可以加料');
    }
    if(key==='sample'){
      state.chime=!state.chime;preview();
      return tell(state.chime?'已切换为四音和弦  ·  可在混音台回放':'已切换为三音钟声  ·  可在混音台回放');
    }
    if(key==='mix'&&state.steps[2]===3){preview();return tell('回放新湾城进站曲');}
    if(key==='snack'||key==='pause'){
      if(state[key]>G.t)return tell('稍后再来 · '+Math.ceil(state[key]-G.t)+' 秒');
      state[key]=G.t+60;
      if(key==='snack'){eatIngredient('cheese',CFG.eatGain*.4);sfx.eat();return tell('试吃了一小块奶酪');}
      rat.stamina=Math.min(CFG.staminaMax,rat.stamina+CFG.staminaMax*.42);
      rat.tired=Math.max(0,rat.tired-.3);
      return tell(G.inBuilding?.level===6?'候车区歇脚 · 疲劳减轻':'休息了一会儿，疲劳减轻');
    }
    if(key==='guide')return tell(jobs.map((j,i)=>j[state.steps[i]]?.[1]||'已办结').join('  ·  '));
    if(key==='brew'||key==='water'){
      if(state[key]>G.t)return tell('稍后再来 · '+Math.ceil(state[key]-G.t)+' 秒');
      state[key]=G.t+45;
      if(key==='brew'){rat.stamina=CFG.staminaMax;return tell('手冲咖啡 · 体力已恢复');}
      rat.tired=Math.max(0,rat.tired-.55);return tell('浇灌花园 · 疲劳降低');
    }
    const i=jobs.findIndex(j=>j.some(a=>a[0]===key));
    if(i<0)return false;
    const j=jobs[i],n=state.steps[i],step=j[n];
    if(!step)return tell(key==='dispatch'?times():'这项委托已经完成');
    if(step[0]!==key)return tell('下一站 · '+step[1]);
    state.steps[i]++;
    if(key==='mix')preview();
    else if(key==='sound')AU.tone(AU.now(),880,880,.53,'sine',.055);
    else if(key==='listen')for(const dt of [0,.34,.72])AU.tone(AU.now()+dt,350,110,.62,'sine',.033);
    else sfx.click();
    if(j[n+1])return tell(step[2]+'  →  '+j[n+1][1]);
    if(key==='meal'){
      eatIngredient('cheese',CFG.eatGain*(state.seaweed?1.35:1));sfx.eat();
      if(state.seaweed)rat.tired=Math.max(0,rat.tired-.4);
    }
    rat.stamina=CFG.staminaMax;
    return tell((key==='meal'&&state.seaweed?'海苔鲜虾焗饭 · 加料恢复':step[2])+(G.pursuit?' · 体力已恢复':' · +100 分'));
  }
  return {actions,jobs,nearby,use};
}
