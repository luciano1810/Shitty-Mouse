// Deterministic probes for the road and NPC queries used by the blast route.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const load=file=>fs.readFileSync(path.resolve(__dirname,'../..',file),'utf8');

function checkTraffic(){
  const trafficCells=vm.runInNewContext(load('src/sim/roads/cells.js')+'\ntrafficCells');
  for(const side of [20,24]){
    const grid=trafficCells(side);
    const nearby=(x,z)=>Array.from(grid.around(x,z),group=>Array.from(group));
    assert.deepEqual(nearby(0,0),[]);
    for(let frame=0;frame<12;frame++){
      grid.clear();
      assert.deepEqual(nearby(-.1,0),[]);
      assert.deepEqual(nearby(0,0),[]);
      const entries=[];
      for(let i=0;i<150;i++){
        const x=((i*23+frame*13)%19-9)*side/3;
        const z=((i*59+frame*11)%23-11)*side/3;
        grid.add(x,z,i);
        entries.push([Math.floor(x/side),Math.floor(z/side),i]);
      }
      for(const x of [-side,-.1,0,side,5*side])for(const z of [-side,0,.1,side,5*side]){
        const expected=[];
        for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
          const group=entries.filter(([u,v])=>u===Math.floor(x/side)+a&&v===Math.floor(z/side)+b);
          if(group.length)expected.push(group.map(e=>e[2]));
        }
        assert.deepEqual(nearby(x,z),expected);
      }
    }
  }
  const state={cars:[]};
  const populate=vm.runInNewContext(load('src/sim/vehicles/population.js')+'\ntrafficPopulation',{
    StreetCapacity:{STREET_CARS:3,HIGHWAY_CARS:2},CityMath:{},RoadFlow:{STREET_Y:.16}
  });
  populate(state,{lanes:{}});
  assert.equal(state.cars.length,5);
  for(const [i,car] of state.cars.entries()){
    const highway=i>=3;
    assert.equal(car.id,i);
    assert.equal(car.highway,highway);
    assert.equal(car.y,highway?6:.16);
    assert.equal(car.cruise,highway?20:8);
    assert.equal(car.lineId,highway?undefined:null);
    assert.equal(car.loopId,highway?null:undefined);
    assert.equal(car._nearBodies,undefined);
  }
}

function checkRoads(){
  const lanes=vm.runInNewContext([load('src/core/math.js'),load('src/worldgen/roads/lanes.js'),'LaneGraph'].join('\n'));
  const points=[{x:0,z:0,y:2},{x:4,z:0,y:4},{x:4,z:0,y:4},{x:4,z:.25},
    {x:4.15,z:.25,y:0},{x:5,z:1},{x:8,z:0,y:-1},{x:8,z:8,y:1}];
  const routes=[true,false].map(open=>({open,points}));
  const [open,closed]=lanes.buildHighwayLoops({highwayRoutes:routes});
  for(const route of [open,closed]){
    // Keep the binary search as a reference for clamped and wrapped mileage.
    const direct={...route,segments:null};
    const distances=route.cum.flatMap(s=>[s-1e-10,s,s+1e-10]);
    for(let i=-5000;i<=5000;i++)distances.push(i*.013);
    for(const s of distances){
      const p=lanes.highwayAt(direct,s);
      assert.deepEqual(lanes.highwayAt(route,s),p);
      const heading=lanes.highwayHeading(route,s);
      for(const k of ['dx','dz','yaw'])assert.equal(heading[k],p[k]);
    }
  }
  // At a join regular streets retain the incoming segment. Expressways
  // take the outgoing one, skipping the duplicate mileage at the join.
  assert.equal(lanes.polyAt(points,open.cum,4).dx,1);
  assert.equal(lanes.highwayAt(open,4).seg,2);
  assert.equal(lanes.highwayAt(closed,closed.total).seg,0);
}

function checkPaths(){
  const props=new Set(),roads=new Set();
  const grid=Array.from({length:16},()=>Array(16).fill('.'));
  const context=vm.createContext({TILE:1,COLS:16,ROWS:16,coastBounds:{left:-3,top:-4,cell:()=>'.'},
    G:{floor:0},MAP:[{grid}],BLOCK:new Set(['#']),
    contactWorld:{ready:true,aiBlocked:(x,y)=>props.has(x+','+y)},isRoadCell:(x,y)=>roads.has(x+','+y)});
  const find=vm.runInContext(load('src/sim/navigation/path.js')+'\nfindPath',context);
  function walk(sx,sy,tx,ty,...more){
    const route=find(sx+.5,sy+.5,tx+.5,ty+.5,0,...more);
    return route&&Array.from(route,p=>[p.x-.5,p.y-.5]);
  }
  assert.deepEqual(walk(0,0,0,0),[]);
  assert.deepEqual(walk(0,0,1,1),[[1,1]]);
  props.add('1,0');
  assert.deepEqual(walk(0,0,1,1),[[0,1],[1,1]]);
  props.add('0,0');
  assert.deepEqual(walk(0,0,2,0),[[0,1],[2,1],[2,0]]);
  props.clear();
  grid[4][4]='#';
  assert.deepEqual(walk(2,4,4,4),[[3,3],[4,3]]);
  assert.deepEqual(walk(-1,1,-2,-2),[[-2,-2]]);
  roads.add('1,1');
  assert.deepEqual(walk(0,1,2,1,false),[[1,1],[2,1]]);
  assert.deepEqual(walk(0,1,2,1,true),[[1,2],[2,1]]);
  assert.equal(walk(0,1,2,1,false,null,1),null);
  assert.deepEqual(walk(0,1,2,1,false,(x,y)=>x===1.5&&y===1.5),[[1,2],[2,1]]);
  vm.runInContext('pathGeneration=0xfffffffe',context);
  assert.deepEqual(walk(0,0,1,1),[[1,1]]);
}

function checkEscape(){
  let seed=0,calls=0;
  const blocked=(x,y)=>seed%19===1||(seed%3===0&&(Math.floor(x/17)*7+Math.floor(y/11)+seed)%5===0);
  const hot=(n,x,y)=>seed%17===3||(seed%4===0&&(Math.floor(x/19)+Math.floor(y/12)+seed)%7===0);
  const probe=(x,y)=>{calls++;return blocked(x,y);};
  const cfg={CFG:{ratSpeed:141,runSpeed:215},TILE:32,rat:{x:6,y:20},isRoadPoint:()=>seed%2===0,
    isBlockedAt:probe,npcPassable:(x,y)=>!probe(x,y),safety:{fireNear:hot},npcSteer(){}};
  const flee=vm.runInNewContext(load('src/sim/npc/escape.js')+
    '\npedestrianEscape({safety,npcPassable,npcSteer}).npcFlee',cfg);
  for(;seed<2400;seed++){
    const stalled=seed%5<2;
    const n={seed,x:seed%47-28,y:seed%67-40,ang:Math.sin(seed)*Math.PI,t:1,
      walkSpeed:stalled?8:23,fleeStall:stalled?.35:0,def:{speed:82},persona:{speedK:.9},
      escapeAngle:NaN,seenT:true,lastX:21,lastY:33};
    // Score every direction to the first obstruction, including fire behind
    // the first open step and the extra side bias after a stall.
    const away=Math.atan2(n.y-n.lastY,n.x-n.lastX);
    let best=-Infinity,angle=NaN,room=0;
    for(const turn of [0,.52,-.52,1.05,-1.05,1.57,-1.57,2.2,-2.2,Math.PI]){
      const a=away+turn;
      let free=0,penalty=0;
      for(let d=12;d<=144;d+=12){
        const x=n.x+Math.cos(a)*d,y=n.y+Math.sin(a)*d;
        if(blocked(x,y))break;
        if(hot(n,x,y))penalty=170;
        free=d;
      }
      if(!free)continue;
      let score=free+34*Math.cos(turn)+13*Math.cos(a-n.ang)-penalty;
      if(stalled)score+=44*Math.abs(Math.sin(turn))+(Math.sign(turn)===(seed&1?1:-1)?14:0);
      if(score>best){best=score;angle=a;room=free;}
    }
    flee(n,1/60);
    assert.equal(n.escapeAngle,angle);
    assert.equal(n.escapeFree,room);
  }
  assert(calls<seed*120);
}

function checkOutings(){
  let stop=null,draws=0,checks=0;
  const ctx=vm.createContext({
    TILE:40,DIRV:[[1,0],[0,1],[-1,0],[0,-1]],G:{inBuilding:false},BLOCK:new Set(['#']),
    tileFloorKindStatic:()=>'.',contactWorld:{ready:false},isRoadCell:()=>false,
    lineOfSight:()=>true,npcClearPath:()=>true,CityFixtures:{landmark:()=>({x:420,y:20,id:123})},
    npcPassable:x=>{checks++;return !stop||stop==='one'&&x!==460;},
    toss:()=>{draws++;return .5;}
  });
  const find=vm.runInContext('Math.random=toss;\n'+load('src/app/npc/outings.js')+'\nnpcDestination',ctx);
  function walk(kind,rule,expectedDraws,expected){
    stop=rule;checks=draws=0;
    const n={x:20,y:20,kind,seed:1,ang:0};
    const route=find(n);
    assert.deepEqual(Array.from(route,q=>[q.x,q.y]),expected);
    assert.equal(n.interest?.id,kind==='commuter'?123:undefined);
    assert.equal(draws,expectedDraws);
    if(!stop)assert.equal(checks,1);
    return route;
  }
  const first=walk('commuter',null,241,[[220,20],[420,20],[460,20]]);
  walk('commuter','one',241,[[220,20],[420,20],[420,60]]);
  walk('kid',null,112,[[220,20],[300,20]]);
  walk('guard','all',180,[]);
  walk('guard',null,180,[[220,20],[380,20]]);
  assert.equal(first.at(-1).x,460);
}

checkTraffic();
checkRoads();
checkPaths();
checkEscape();
checkOutings();
console.log('Highway mileage, path search, pedestrian escape and outing probes passed.');
