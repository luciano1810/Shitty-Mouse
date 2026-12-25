// Replay the real classic-script VM, including the host's post-bootstrap preference injection.
// Only this test VM fixes wall time, seeds Math.random and records calls.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

function open(root, seed = 73591, prefs = {}, trace = false, isolateGraphics = false) {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  const files = read('runtime/scripts.lst').trim().split(/\r?\n/);
  let calls = [], draws = 0;
  const diagnostics = [];
  const ctx = vm.createContext({
    assert,
    __bridge(op, msg) {
      if (op === 9 && /^(warn|error)/.test(msg)) diagnostics.push(msg);
      if (op === 5) draws++;
      return 0;
    },
    __ink: () => 0,
    __trace(key, dt) { calls.push(typeof dt === 'number' ? [key,dt] : key); }
  });
  const run = (src, filename = 'replay') => vm.runInContext(src, ctx, {filename});
  run(`var __seed=${seed>>>0}; Math.random=()=>((__seed=(Math.imul(1664525,__seed)+1013904223)>>>0)/4294967296);
       Date.now=()=>1798032000000;`);
  // THREE 的 UUID 与粒子池的大小取决于模型结构。美术改动前后分别在两份
  // 原始代码中给它们单独的可复现序列，继续逐帧比较完整的玩法随机状态。
  if (isolateGraphics) run(`let __artSeed=${seed>>>0};
    const __artRandom=()=>((__artSeed=(Math.imul(1664525,__artSeed)+1013904223)>>>0)/4294967296);`);
  for (const [index, file] of files.entries()) {
    let code = read(file);
    if (isolateGraphics && /\/(three\.min|fx3d|fx|effects\/(?:particles|fire|hits|beams|labels))\.js$/.test(file))
      code = code.replace(/\bMath\.random\b/g,'__artRandom');
    if (trace && !file.endsWith('three.min.js')) {
      // 旧轨迹包含模拟、户外声场和厂区三次 update。按文件和入口定位，避免缩进或同名方法干扰。
      const step=/^(?:game\/(?:update|audio-world|cityworks3d)|src\/(?:app\/update|audio\/world|render\/works))\.js$/.test(file);
      const record=m=>m+'__trace("'+m.match(/function (\w+)/)[1]+'",arguments[0]);';
      if(step)code=code.replace(/^[ \t]*function update\([^)]*\)\s*\{/m,record);
      code=code.replace(/^(?:function (?:draw|hud)|[ \t]*function (?:updateNPCs|updateOwner|moveRat|updateFall|ratSmashCheck|updateCat|updateGut|updateEvents|checkCatch|updatePoops))\([^)]*\)\s*\{/gm,record);
    }
    run(code, file);
    if (!index) {
      ctx.Tide.prefs = {...prefs};
      ctx.innerWidth = 1352;
      ctx.innerHeight = 806;
    }
  }
  return {run, ctx, diagnostics, snapshot() {
    const out = {calls, draws};
    calls = [];
    draws = 0;
    return out;
  }};
}

function inventory({run}) {
  return run(`JSON.stringify({
    city: CITY3D.allBuildings.map(b => [b.id,b.name,b.address,b.x0,b.y0,b.x1,b.y1,b.kind,b.use,
      b.floorCount,b.streetLevel,b.entrance,b.floors.map(f=>[f.program,f.enterable]),b.airport?'T1':b.newBay?'newbay':b.marina?'marina':'standard']),
    legacy: LOT_PLAN.map((row,j)=>row.map((kind,i)=>[kind,CITY.blocksX[i],CITY.blocksY[j]]))
  })`);
}

function replay(root, out, isolateGraphics = false) {
  fs.mkdirSync(out, {recursive:true});
  const prefs = {'shittyMouse.hero.v1':'hamster','sm3.cam':'{"sens":1.5}', 'sm.audio.music':'0.3','sm3.visual.v1':'{"level":0,"start":13.75,"cycle":24}'};
  const host = open(root, 73591, prefs, true, isolateGraphics);
  const {run,ctx} = host;
  const boot = JSON.parse(run('tideBoot()'));
  assert.equal(boot.hero,'hamster');
  assert.equal(boot.settings.audio.music,0.3);
  assert.equal(boot.settings.camera.sens,1.5);
  assert.equal(boot.settings.visual.start,13.75);
  assert.equal(run('innerWidth'),1352);
  fs.writeFileSync(path.join(out,'buildings.json'), inventory(host));
  fs.writeFileSync(path.join(out,'boot.json'), JSON.stringify(boot,null,2));
  console.log('Catalogued',run('CITY3D.allBuildings.length'),'city buildings');
  const seq = [[0,['start','home']],[1/60,['key','KeyW',true]],[1/60],[.12,['key','KeyW',false]],
    [.016,['pad_poop',true]],[.016],[.016,['pad_poop',false]],[.016,['map']],[.016,['map']],
    [.016,['pause',true]],[.016],[.016,['pause',false]],[0],[.016],[.016],[.016]];
  const log = [];
  for (const [i,[dt,...commands]] of seq.entries()) {
    if(i===13)run('G.hitStop=.075');
    const snapshot=JSON.parse(ctx.tideTick(dt,JSON.stringify(commands)));
    const {mode, hero, clock, time, weather, hud, city} = snapshot;
    const state=run(`({seed:__seed,player:[rat.x,rat.y,rat.vx,rat.vy,rat.ang,rat.gut,rat.stamina,rat.cd,rat.dashCd,rat.inv],
      floor:G.floor,space:G.inBuilding?.id,actors:[G.npcs.length,G.cats.length,G.items.length,G.poops.length],
      money:G.pursuit.loss,level:G.pursuit.level,hitStop:G.hitStop,chapter:TideStory.state?.chapter})`);
    log.push({i,dt,commands,mode,hero,clock,time,weather,focus:hud?.focus,prompt:hud?.prompt,notice:hud?.notice,
      slackLabel:hud?.slackLabel,noise:hud?.noise,type:hud?.type,map:city?.map,down:city?.down,state,...host.snapshot()});
    fs.writeFileSync(path.join(out,isolateGraphics?'trace-game.json':'trace.json'),JSON.stringify(log,null,2));
  }
  assert.deepEqual(log.slice(9,12).map(f=>f.mode),['pause','pause','play']);
  assert.ok(log.some(f=>f.calls.some(c=>c[0]==='update')));
  run('gameOver("cat")');
  const restart=JSON.parse(ctx.tideTick(0,JSON.stringify([['again',false]])));
  assert.equal(restart.mode,'play');
  assert.equal(restart.hud.loss,0);
  assert.equal(restart.hero,boot.hero);
  fs.writeFileSync(path.join(out,'diagnostics.json'),JSON.stringify(host.diagnostics,null,2));
  console.log('Recorded',log.length,'frames and verified restart.',host.diagnostics.length,'diagnostics.');
}

if (require.main === module) {
  const root=path.resolve(process.argv[2] || path.join(__dirname,'../..'));
  replay(root, path.resolve(process.argv[3] || path.join(root,'verification/replay')), process.argv.includes('--game-rng'));
}
module.exports={open,inventory,replay};
