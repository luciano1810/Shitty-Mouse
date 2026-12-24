// 机械、塔吊与在建楼共用原工地资产。移动部件由场景提供接触面，作业和损失只在游戏步进时结算。
const SITE3=(()=>{
  const layout=yardLayout(CITY3D.worksite);
  const {plan,grade,gradeAt,inFrame}=layout;
  const vehicles=[],assets=[],columns=[],frameParts=[];
  const state={vehicles,assets,columns,frameParts,grade,time:0,slew:0,collapsed:false};
  let view;
  const {clear,move,elevated}=worksiteMovement(layout,state,CONTACT3.move);
  function stairView(x,z){
    return state.collapsed||rat.siteFall?null:layout.stairView(x,z);
  }
  function build(parent){
    view=worksiteModel(parent,layout,state,CONTACT3);
    view.pose(0,machines.pulse);
    return view.stats;
  }
  function released(o,mix){
    Evidence.hop(o,mix?'混凝土溢出':'碎石滚落');
    return Evidence.of(o);
  }
  function contact(load,x,z){
    const {y,r,cause,source}=load;
    for(const a of CITYPARTS.query(x,y-r,z,r,r*2,'street')){
      if(a===source||a.family!=='site'||a.chassis||a===state.mast)continue;
      Evidence.within(cause,CITYDAMAGE.damage,a,2,true,true,{x,z,base:grade,y,scope:'street'});
      return true;
    }
    return false;
  }
  function retire(load,x,z){
    if(WorldManager.layer()==='street')WRECK3.scatter({x,y:load.y,z,base:grade,scope:'street'},'stone',4,.58);
    view.remove(load);
  }
  const machines=worksiteMachines(layout,state,{released,contact,retire,spawn:l=>view.spawn(l)});
  function advance(dt){
    if(!view||dt<=0)return;
    machines.advance(dt);
    view.pose(dt,machines.pulse);
  }
  function pavingPeak(x,z,r){
    if(!view||!plan.contains(x,z,2.1+r))return -Infinity;
    return view.paving.peak(...plan.local(x,z),r);
  }
  function ground(px,pz){
    if(!view)return null;
    const x=px/TILE,z=pz/TILE,y=gradeAt(x,z);
    if(y==null)return null;
    if(px===rat.x&&pz===rat.y&&elevated())return rat.siteY;
    return Math.max(y,view.paving.at(...plan.local(x,z))??y);
  }
  // 交互点投影到车身近侧，避免必须走到不可穿过的底盘中心才能操作。
  const actions={dumpTruck:'升起货斗',concreteMixer:'加速搅拌',pumpTruck:'启动泵送',
    excavator:'操纵挖斗',roadRoller:'转动钢轮',wheelLoader:'升起铲斗'};
  function nearby(){
    const x=rat.x/TILE,z=rat.y/TILE;
    if(!plan.contains(x,z,3)||rat.siteY>grade+.5)return [];
    const hits=[];
    function add(o,b,kind,range,limit,label,verb){
      const cx=clamp(x,b.x0-.25,b.x1+.25),cz=clamp(z,b.z0-.25,b.z1+.25);
      if(Math.hypot(cx-x,cz-z)>limit)return;
      hits.push({kind:'street',ref:{[kind]:o,cx,cz},x:cx*TILE,y:cz*TILE,r:range*TILE,label,verb,hint:''});
    }
    for(const o of vehicles)if(!o.broken&&!o.run)add(o,o.chassis,'machine',2.6,3.2,o.name,actions[o.type]);
    if(!state.collapsed)for(const col of columns)if(!col.broken)
      add(col,col.box,'column',2,2.2,'底层承重柱','啃松钢筋拆柱');
    return hits;
  }
  function operate(o){
    if(o.broken || !nearby().some(a=>a.ref.machine===o &&
       Math.hypot(a.x-rat.x,a.y-rat.y)<=a.r))return false;
    machines.operate(o);
    Evidence.begin('machine',o.name+' · '+actions[o.type],o,{x:o.x0,z:o.z0});
    Assignments.tick('machine');
    UI3.toast(o.name+' · '+actions[o.type],'info');
    sfx.click();addNoise(11,o.x0*TILE,o.z0*TILE);
    return true;
  }
  function smashColumn(col){
    if(state.collapsed||col.broken||!columns.includes(col))return false;
    const b=col.box;
    return CITYDAMAGE.damage(col,2,false,true,{x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2,base:grade,y:grade+.4,scope:'street'});
  }
  function broken(o,fromRat){
    if(o===state.mast){
      toppleCrane(fromRat);
      return;
    }
    if(state.collapsed || o.type!=='concretePost' || !columns.includes(o))return;
    const down=columns.filter(c=>c.broken).length;
    if(down<4){
      if(fromRat){
        CITY_NEWS.breaking('南港二期底层承重柱受损（'+down+' / 4）',
          '在建工地主体结构出现明显晃动',{topic:'broken',where:'南港工地'});
      }
      return;
    }
    collapseFrame(fromRat,false);
  }
  function toppleCrane(fromRat){
    const wx=plan.tower.x,wz=plan.tower.z;
    const ang=state.slew+plan.yaw;
    const dirX=Math.sin(ang),dirZ=Math.cos(ang);
    const cause=Evidence.active;
    if(fromRat){
      CITY_NEWS.breaking('南港二期 24 米塔吊轰然倾倒！',
        '工地吊臂砸向地面，周边人员紧急避险',{topic:'broken',where:'南港工地'});
    }
    sfx.carExplode();
    G.shake=Math.max(G.shake,1.15);G.shakeT=.38;
    WRECK3.plume({x:wx,z:wz,base:grade,y:grade+1.5,scope:'street'},'dust',2.4,2.6);
    WRECK3.toppleProp({x:wx,z:wz,base:grade,scope:'street'},'towerCrane',dirX,dirZ,{
      len:22.5,rad:.72,topW:1.5,topH:1.3,topD:18.0,color:0xf5ae29,topColor:0xe17c26,duration:1.75,stay:28
    },(tipX,tipZ,midX,midZ)=>{
      const impact=()=>{
        for(const [ix,iz,r] of [[midX,midZ,4.8],[tipX,tipZ,5.6]]){
          const p={x:ix,z:iz,base:grade,y:grade+.6,scope:'street',fromRat};
          WRECK3.plume(p,'dust',3.2,3.1);
          WRECK3.scatter(p,'metal',24,2.1);
          WRECK3.scatter(p,'stone',18,1.85);
          WRECK3.scar(p,'blast');
          RoadDamage.blast(p,r,2.2);
          CL3.markHazard(ix,iz,r+1.5,grade);
          CITYDAMAGE.area(p,r,fromRat,{blast:2.2,facades:3,guards:true});
          // 玩家如果在砸落线上被气浪安全掀飞，不直接秒杀
          const rdx=rat.x/TILE-ix,rdz=rat.y/TILE-iz,rd=Math.hypot(rdx,rdz);
          if(!G.inHole&&!G.inPipe&&rd<r+2.2&&sameSurface(p,WorldManager.layer(),WorldManager.playerBase(),1.3)){
            const a=rd>.1?Math.atan2(rdz,rdx):ang+Math.PI/2;
            rat.vx=Math.cos(a)*340;rat.vy=Math.sin(a)*340;
            rat.dazed=Math.max(rat.dazed||0,.75);
            rat.inv=Math.max(rat.inv||0,1.0);
            addText(rat.x,rat.y-42,'被塔吊气浪掀飞！','#ffd98a',17);
          }
        }
        G.shake=Math.max(G.shake,1.45);G.shakeT=.45;
        C3.kick(1.35,.4);
        if(!state.collapsed && (inFrame(midX,midZ) || inFrame(tipX,tipZ)))collapseFrame(fromRat,false);
      };
      Evidence.within(cause,impact);
    });
  }
  function collapseFrame(fromRat,wave){
    if(!view||state.collapsed)return;
    state.collapsed=true;
    view.collapse();
    for(const piece of frameParts)if(!piece.broken)CITYPARTS.remove(piece);
    const f=plan.frame;
    const rubble={id:plan.id+'-frame',x0:f.x0,y0:f.z0,x1:f.x1-1,y1:f.z1-1,
      height:plan.floors*plan.storey,w:f.x1-f.x0,d:f.z1-f.z0};
    Ruins.collapse(rubble,wave);
    CITYDAMAGE.record('building',{x:(f.x0+f.x1)/2,z:(f.z0+f.z1)/2},true,fromRat,rubble);
    if(fromRat&&!wave){
      CITY_NEWS.breaking('南港二期主体结构全面坍塌！',
        '在建工程化作废墟，查勘员紧急奔赴现场',{topic:'building',where:'南港工地'});
    }
  }
  function reset(){
    if(!view)return;
    clear(rat);
    state.collapsed=false;
    machines.reset();
    view.reset();
    view.pose(0,machines.pulse);
  }
  return {build,advance,visible:eye=>view.visible(eye),move,ground,elevated,pavingPeak,stairView,clear,
    nearby,operate,smashColumn,broken,reset,sweep:()=>collapseFrame(true,true),
    state:()=>({...state,root:view?.root})};
})();
