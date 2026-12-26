// node tools/checks/verify_wildlife.cjs tools/checks/check_music.js
(()=>{
  const tick=(...commands)=>JSON.parse(tideTick(0,JSON.stringify(commands)));
  const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' != '+b);
  assert.equal(JSON.parse(tideBoot()).mode,'title');
  const start=tick(['start_world','home']);
  assert.ok(start.music&&start.music.chase===0);
  assert.equal(tick(['start_ai']).mode,'play');
  assert.equal(tick(['volume','music',.35]).settings.audio.music,.35);
  assert.equal(tick(['pause',true]).music.duck,.36);
  assert.equal(tick(['pause',false]).music.duck,1);
  AU.duck(.8,.3);
  AU.duck(.4,.55);
  AU.duck(.2,.16);
  near(tick().music.duck,.45);
  Tide.advanceTimers(.5);
  near(tick().music.duck,.7);
  Tide.advanceTimers(.4);
  assert.equal(tick().music.duck,1);
  assert.equal(tick(['to_title']).music,undefined);
  assert.equal(musicBank.debug().running,false);

  // Isolate the score from the rest of the simulation for short-lived events.
  G.t=10;
  G.inHole=false;
  rat.hidden=0;
  G.cats=[];G.owners=[];G.pursuit.units=[];G.pursuit.level=1;
  AU.scene.indoor=AU.scene.sewer=()=>false;
  CityTime.setHour(12);
  const score=()=>musicBank.mix(1);
  musicBank.start();
  assert.equal(score().sneak,0);
  CityTime.setHour(22);
  assert.ok(score().sneak>0);
  AU.scene.indoor=()=>true;
  assert.ok(score().sneak>.5);
  sfx.blast({x:rat.x+100*TILE,y:rat.y});
  assert.equal(score().drums,0);
  assert.equal(AU.duckGain(),1);

  // Just before bar 2, the first musical note lands on D7, the impact is
  // immediate. A new clock after a stall or wrap starts from the actual cue.
  const notes=[], tone=AU.tone;
  AU.tone=(...args)=>{
    if(args[6]===AU.bus('music')&&args[4]==='triangle')notes.push(args);
    return tone(...args);
  };
  Tide.command(['score_clock',2.29]);
  sfx.chain(4);
  assert.ok(score().drums>.5&&score().chase===0);
  assert.ok(AU.counters.plays.a_combo>0);
  assert.equal(notes.length,2);
  near(notes[0][0]-AU.now(),.11);
  near(notes[0][1],440*Math.pow(2,-3/12));
  near(notes[1][0]-notes[0][0],.175);
  sfx.chain(5);
  assert.equal(notes.length,2);
  Tide.command(['score_clock',76.76]);
  sfx.quest();
  near(notes[2][0]-AU.now(),.04);
  near(notes[2][1],440*Math.pow(2,-4/12));
  near(notes[5][0]-notes[2][0],.475);
  AU.tone=tone;

  G.t+=3;
  const cat={x:rat.x,y:rat.y+TILE,floor:G.floor+1,state:'chase'};
  G.cats.push(cat);
  assert.equal(score().drums,0);
  cat.floor=G.floor;
  cat.stun=.1;
  assert.equal(score().chase,0);
  cat.stun=0;
  assert.equal(score().chase,1);
  cat.state='search';
  G.t+=1;
  assert.equal(score().chase,1);
  G.t+=.3;
  assert.equal(score().chase,0);
  sfx.caught();
  assert.ok(score().duck<1&&score().chase===1);
  G.inHole=true;
  assert.ok(score().sneak===1&&score().drums===0&&score().chase===0);
  G.inHole=false;
  AU.scene.sewer=()=>true;
  assert.equal(score().sneak,1);
  AU.duck(4,.6);
  musicBank.stop();
  AU.scene.sewer=()=>false;
  G.t=0;
  musicBank.start();
  assert.ok(score().drums===0&&score().duck===1&&AU.duckGain()===1);

  // Same elapsed time, different simulation frame rates.
  function glide(fps){
    const param=new Timbre(0);
    param.setTargetAtTime(0,0,.25);
    for(let i=1;i<=fps;i++)param.setTargetAtTime(1,i/fps,.25);
    return param.value;
  }
  near(glide(30),glide(120));
  near(glide(60),1-Math.exp(-4));
  assert.equal(AU.counters.errors.length,0,AU.counters.errors.join(','));
})();
