let ac = null, noiseBuf = null, pinkBuf = null, auFailed = false;

const AU_MAX_VOICES = 96;
const AU_VOL_DEF = { master:0.9, music:0.5, sfx:0.8, amb:0.6, ui:0.7 };
const AU_VOL_KEY = { master:'sm.audio.master', music:'sm.audio.music', sfx:'sm.audio.sfx',
                     amb:'sm.audio.amb', ui:'sm.audio.ui', muted:'sm.audio.muted' };

function auVolGet(kind){
  try{
    const v = localStorage.getItem(AU_VOL_KEY[kind]);
    if (v == null) return AU_VOL_DEF[kind];
    const n = parseFloat(v);
    return isFinite(n) ? clamp(n, 0, 1) : AU_VOL_DEF[kind];
  }catch(e){ return AU_VOL_DEF[kind]; }
}
function auVolSet(kind, v){
  try{ localStorage.setItem(AU_VOL_KEY[kind], String(v)); }catch(e){}
}
function auMuteGet(){
  try{ return localStorage.getItem(AU_VOL_KEY.muted) === '1'; }catch(e){ return false; }
}

const AU = {
  ctx:null, ok:false,
  banks:{}, oneshots:{}, listeners:{},
  buses:{}, master:null,
  revShort:null, revLong:null, revSend:null,
  counters:{ nodes:0, plays:{}, errors:[], voices:0, peakVoices:0, dropped:0 },
  grid:{ bpm:112, origin:0, stepSec:0 },
  muted:false,
  started:false
};

// The original banks compose score, footsteps and effects. This converts
// their scheduling graph into short commands for the native PCM mixer.
function setInterval(fn,ms){
  const handle={alive:true};
  function step(){if(handle.alive){fn();handle.id=setTimeout(step,ms);}}
  handle.id=setTimeout(step,ms);return handle;
}
function clearInterval(handle){if(handle){handle.alive=false;clearTimeout(handle.id);}}
class Timbre {
  constructor(value){this.value=value;this.knots=[];}
  setValueAtTime(v,t){this.value=v;this.knots.push([t,v]);return this;}
  linearRampToValueAtTime(v,t){return this.setValueAtTime(v,t);}
  exponentialRampToValueAtTime(v,t){return this.setValueAtTime(v,t);}
  setTargetAtTime(v,t,tc){this.value+=clamp(.085/(tc||.02),.04,1)*(v-this.value);this.knots=[];return this;}
  cancelScheduledValues(){this.knots=[];return this;}
}
const ongoingSound=new Set(),soundNames=['master','music','sfx','amb','ui'];
let sndId=0;
class TimbreNode {
  constructor(kind){
    this.kind=kind;
    this.to=[];this.type='sine';this.id=++sndId;
    this.gain=new Timbre(1);this.frequency=new Timbre(440);this.detune=new Timbre(0);
    this.Q=new Timbre(.7);this.pan=new Timbre(0);this.playbackRate=new Timbre(1);
  }
  connect(other){if(other)this.to.push(other);return other;}
  disconnect(){this.to.length=0;}
  start(t=Tide.time){this.at=t;ongoingSound.add(this);}
  stop(t=Tide.time){
    ongoingSound.delete(this);
    if(this.running)__bridge(6,this.id*8,-1);
    const seconds=t-this.at;
    if(seconds>0)this.issue(seconds);
    setTimeout(()=>this.onended?.(),Math.max(0,(t-Tide.time)*1000));
  }
  issue(sec){
    const shape=this.kind==='noise'?(this.buffer?.pink?5:4):({triangle:1,square:2,sawtooth:3}[this.type]||0);
    const detuneScale=this.detune.value?Math.pow(2,this.detune.value/1200):1;
    const start=(this.frequency.knots[0]?.[1]??this.frequency.value)*detuneScale;
    const endFreq=this.frequency.value*detuneScale;
    const at=this.at;
    const walk=(node,gain,pan,attack,release,lp,hp,path,depth)=>{
      if(depth>16)return;
      if(node instanceof Timbre){
        node.modulation=Math.sin((Tide.time-at)*Math.PI*2*start)*gain;
        return;
      }
      if(node.bus){
        if(gain>.00001||!sec)__bridge(6,this.id*8+path,shape,node.bus,
          Math.max(0,at-Tide.time),sec,start,endFreq,
          gain,pan,attack,release,lp,hp);
        return;
      }
      if(node.kind==='gain'){
        const steps=node.gain.knots;
        if(steps.length>1&&sec&&steps[steps.length-1][1]<.0002){
          let peak=steps[0],end=steps[0];
          for(const k of steps){
            if(k[1]>peak[1])peak=k;
            if(k[1]>=peak[1])end=k;
          }
          gain*=peak[1];
          attack=clamp(peak[0]-at,.001,sec);
          release=clamp(sec-(end[0]-at),.001,sec);
        }else gain*=Math.max(0,node.gain.value+(node.gain.modulation||0));
      }
      if(node.kind==='pan')pan=node.pan.value;
      if(node.kind==='filter'){
        const fk=node.frequency.knots;
        let f0=fk[0]?.[1]??node.frequency.value;
        let f1=fk.length>1?fk[fk.length-1][1]:node.frequency.value;
        let f=(f0>1&&f1>1&&Math.abs(f1-f0)>f0*.25?Math.sqrt(f0*f1):f0)+(node.frequency.modulation||0);
        f=clamp(f,40,16000);
        const q=Math.max(.5,node.Q?.value||.7);
        if(node.type==='bandpass'){
          const spread=clamp(1.16+.45/q,1.14,2.1);
          lp=Math.min(lp||18000,f*spread);
          hp=Math.max(hp,f/spread);
        }
        if(node.type==='highpass')hp=Math.max(hp,f);
        if(node.type==='lowpass')lp=Math.min(lp||18000,f);
      }
      for(let i=0;i<node.to.length&&path+i<8;i++)walk(node.to[i],gain,pan,attack,release,lp,hp,path+i,depth+1);
    };
    walk(this,1,0,.003,sec,0,0,0,0);
    if(!sec)this.running=true;
  }
}
ac=AU.ctx={
  state:'running',get currentTime(){return Tide.time;},sampleRate:32000,resume(){},
  createGain(){return new TimbreNode('gain');},createStereoPanner(){return new TimbreNode('pan');},
  createBiquadFilter(){return new TimbreNode('filter');},createOscillator(){return new TimbreNode('osc');},
  createBufferSource(){return new TimbreNode('noise');},
  createBuffer(ch,n,hz){const data=Array.from({length:ch},()=>new Float32Array(n));
    return {duration:n/hz,length:n,numberOfChannels:ch,getChannelData(i){return data[i];}};}
};
noiseBuf=AU.noiseBuf=ac.createBuffer(1,16000,32000);
pinkBuf=AU.pinkBuf=ac.createBuffer(2,32000,32000);pinkBuf.pink=true;
AU.ok=true;AU.muted=auMuteGet();AU.grid.stepSec=60/118/4;
for(let i=0;i<soundNames.length;i++){
  const bus=ac.createGain();bus.bus=i;bus.gain.value=auVolGet(soundNames[i]);
  AU.buses[soundNames[i]]=bus;
}
AU.master=AU.buses.master;
function audio(){return ac;}
AU.now=()=>Tide.time;
AU.bus=kind=>AU.buses[kind]||AU.buses.sfx;
AU.vol=kind=>AU.bus(kind).gain.value;
AU.setVol=(kind,v)=>{
  if(!soundNames.includes(kind))return;
  v=clamp(+v||0,0,1);AU.buses[kind].gain.value=v;auVolSet(kind,v);
};
AU.mute=on=>{AU.muted=!!on;auVolSet('muted',on?'1':'0');};
AU.panner=pan=>{const p=ac.createStereoPanner();p.pan.value=pan;return p;};
AU.reverb=()=>null;
AU.isIndoor=()=>{
  if(typeof G!=='undefined'&&G?.inBuilding)return true;
  if(typeof BAYRAIL!=='undefined'&&BAYRAIL.active?.())return true;
  if(typeof DAY3!=='undefined'&&DAY3?.view)return DAY3.view.indoor>.5;
  if(Tide.view&&typeof Tide.view.room==='number')return Tide.view.room>.5;
  return !!(typeof G!=='undefined'&&G?.weather?.indoor);
};
AU.spatial=(x,y,maxDist=760)=>{
  if(!rat||x==null||y==null)return {gain:1,pan:0,dist:0};
  const dx=x-rat.x,dz=y-rat.y,d=Math.hypot(dx,dz),v=(Tide.lighting||Tide.view)?.matrix;
  const side=v?dx*v[0]+dz*v[2]:dx;
  const near=56;
  const u=clamp((d-near)/Math.max(40,maxDist-near),0,1);
  const gain=(1-u)*(1-u);
  return {gain,pan:.88*clamp(side/Math.max(140,d),-1,1),dist:d};
};
AU.duck=(sec=.35,level=.45)=>{Tide.duckUntil=Tide.time+sec;Tide.duck=level;};
// Use two persistent mixer voices. Their pitch follows the moving hull or
// wheels, and their gain follows the ambient slider, pause and the actual ride.
let rideNoise=false;
function transportSound(live){
  let pitch=0,hum=0,rush=0,cutoff=300;
  if(live&&TIDE_FERRY.riding()){
    const b=TIDE_FERRY.boat(),speed=b.berth<0?Math.sin(Math.PI*b.f)*(b.throttle??1):0;
    const afloat=clamp(1+b.y*.5,0,1);
    pitch=43+26*speed+Math.sin(G.t*11)*1.4;
    hum=(.029+.042*speed)*afloat;
    rush=(.048+.119*speed)*afloat;cutoff=1320+speed*580;
  }else if(live&&TIDE_RUNAWAY.active()){
    const a=TIDE_RUNAWAY.state();
    if((a.lights&8)&&!a.hit&&a.stage!=='docking'){
      const speed=clamp(Math.abs(a.v)/26,0,1);
      const start=a.stage==='power'?clamp((a.time-a.since)/1.52,0,1):1;
      pitch=42+37*start+speed*60;
      hum=start*(.027+.036*speed);
      rush=(.087+speed*.18)*start;cutoff=710+speed*1550;
    }
  }
  if(hum||rush){
    __bridge(6,-301,0,3,0,0,pitch,pitch,hum,0,0,0,0,0);
    __bridge(6,-302,5,3,0,0,85,85,rush,0,0,0,cutoff,62);
    rideNoise=true;
  }else if(rideNoise){
    __bridge(6,-301,-1);__bridge(6,-302,-1);rideNoise=false;
  }
}
// 路人卡通乱语语音（3D 空间实时按距离淡出）+ 室内电视真实 3D 淡入淡出新闻播报。
const TideSpeech=(()=>{
  let tvState=null;
  let lastNpcAt=-10, lastUrgentAt=-10, lastTvAt=-20, lastTvCheck=-10, lastTvSeen=-20, lastTvKey='', lastChimeKey='', lastChimeAt=-20;
  let tvHumActive=false;
  const urgentKeys=new Set(['panic','slip','burn','rage','again','flee','gross','caught']);
  const babbleQueue=[];
  function cleanText(s){
    return String(s||'').replace(/[（(][^）)]*[）)]/g,'').replace(/\n+/g,'，').replace(/[…]+/g,'，').trim();
  }
  // 路人语音：不用中文朗读，改用富有喜感的卡通音节乱语（随玩家离开路人实时按 3D 距离淡出）。
  function npc(n,rawText,key='chat'){
    if(!n||!rat||!AU.ok||!Tide.playing||G.over||G.paused||AU.muted||Tide.quiet)return false;
    const text=cleanText(rawText);
    if(!text||text.length<1)return false;
    if(!G.inBuilding && (n.floor||0)!==G.floor)return false;
    const isTalk=key==='talk';
    const urgent=urgentKeys.has(key);
    const maxDistPx=(isTalk?9.5:urgent?13:9)*TILE;
    const d=Math.hypot(n.x-rat.x,n.y-rat.y);
    if(d>maxDistPx)return false;
    const now=G.t||0;
    if(!isTalk && n._spokeAt!=null && now-n._spokeAt<3.8)return false;
    if(isTalk){
      if(now-lastUrgentAt<0.22)return false;
    }else if(urgent){
      if(now-lastUrgentAt<1.1)return false;
    }else{
      if(now-lastNpcAt<2.8 || now-lastUrgentAt<1.6)return false;
    }
    n._spokeAt=now;
    if(urgent||isTalk)lastUrgentAt=now;
    lastNpcAt=now;

    const seed=(n.seed||Math.floor(n.x+n.y*7))>>>0;
    let baseF=175+(seed%6)*34; // 175..345Hz 覆盖男低/中/女高音色
    let step=0.078, wave='triangle';
    if(n.kind==='kid'){baseF=395+(seed%4)*28;step=0.060;}
    else if(n.kind==='elder'){baseF=138+(seed%4)*16;step=0.095;}
    else if(n.kind==='drunk'){baseF=152+(seed%4)*18;step=0.105;}
    else if(n.kind==='courier'||n.kind==='jogger'){step=0.066;}
    if(urgent){baseF*=1.22;step*=0.82;}
    const ask=/[?？]/.test(text), exclaim=/[!！]/.test(text);
    const count=clamp(Math.round(text.length/2.3),2,urgent?4:5);
    let h=seed^text.length*2654435761;
    for(let i=0;i<count;i++){
      h=(Math.imul(h^i,1664525)+1013904223)>>>0;
      const r1=(h&255)/255, r2=((h>>8)&255)/255;
      const last=i===count-1;
      let f0=baseF*(0.84+r1*0.36);
      let f1=f0*(0.88+r2*0.26);
      if(n.kind==='drunk')f1=f0*(0.72+r2*0.18);
      if(last&&ask){f1=f0*1.32;}
      else if(last&&exclaim){f0*=1.16;f1=f0*0.82;}
      else if(last){f1=f0*0.80;}
      babbleQueue.push({
        n,floor:n.floor||0,inBuilding:!!G.inBuilding,
        at:Tide.time+i*(step*(0.88+r2*0.26)),
        f0,f1,dur:step*(0.76+r1*0.24),
        wave,maxDistPx,urgent,
        formant:850+r2*1450
      });
    }
    if(babbleQueue.length>40)babbleQueue.splice(0,babbleQueue.length-40);
    return true;
  }
  function tickBabble(){
    if(!babbleQueue.length)return;
    const now=Tide.time;
    for(let i=babbleQueue.length-1;i>=0;i--){
      const b=babbleQueue[i];
      if(now<b.at)continue;
      babbleQueue.splice(i,1);
      if(!b.n||b.n.dead||b.inBuilding!==!!G.inBuilding||(!G.inBuilding&&(b.n.floor||0)!==G.floor))continue;
      const sp=AU.spatial(b.n.x,b.n.y,b.maxDistPx);
      if(sp.gain<=0.02)continue;
      const out=AU.ctx.createGain();
      out.gain.value=sp.gain*(b.urgent?0.95:0.74);
      const pan=AU.panner(sp.pan);
      out.connect(pan).connect(AU.bus('sfx'));
      const t=now+0.004;
      AU.tone(t,b.f0,b.f1,b.dur,b.wave,0.062,out);
      AU.tone(t,b.f0*1.98,b.f1*1.98,b.dur*0.72,'sine',0.022,out);
      AU.noise(t,b.dur*0.36,b.formant,0.018,'bandpass',out);
      setTimeout(()=>{try{out.disconnect();pan.disconnect();}catch(e){}},Math.round((b.dur+0.25)*1000));
    }
  }
  function tvChime(breaking,px,py,maxDistPx){
    if(!AU.ok)return;
    const sp=AU.spatial(px,py,maxDistPx);
    if(sp.gain<=0.03)return;
    const out=AU.ctx.createGain();
    out.gain.value=clamp(sp.gain*(breaking?0.72:0.38),0.04,0.78);
    const pan=AU.panner(sp.pan);
    out.connect(pan).connect(AU.bus('sfx'));
    const t=AU.now()+0.01;
    const notes=breaking?[659.25,830.61,987.77]:[523.25,783.99];
    for(let i=0;i<notes.length;i++){
      AU.tone(t+i*0.095,notes[i],notes[i],0.15,'triangle',0.038,out);
      AU.tone(t+i*0.095,notes[i]*2,notes[i]*2,0.09,'sine',0.012,out);
    }
    setTimeout(()=>{try{out.disconnect();pan.disconnect();}catch(e){}},900);
  }
  // 只检索当前所在室内的实体电视机（平时走在大街上绝不触发电视播报！）
  function nearestTv(){
    if(!rat||!AU.isIndoor())return null;
    const rx=rat.x/TILE, rz=rat.y/TILE;
    const objs=(typeof CITYGAME!=='undefined'&&CITYGAME.current?.()?.plan?.objs)||MAP[G.floor]?.objs||[];
    let best=null, bestD=9.5;
    for(const o of objs){
      if(!o||o.kind!=='tv'||o.broken||o.thrown)continue;
      const tx=o.x+(o.w||1)*0.5, tz=o.y+(o.h||1)*0.5;
      const d=Math.hypot(tx-rx,tz-rz);
      if(d<bestD){bestD=d;best={d,maxD:9.5,x:tx*TILE,y:tz*TILE};}
    }
    return best;
  }
  function tickTv(live){
    const tv=live?nearestTv():null;
    const now=G.t||0;
    if(!tv){
      if(tvHumActive){__bridge(6,-303,-1);tvHumActive=false;}
      // 离开客厅/电视一段时间后再走回来时，清掉旧键以便立刻无缝续播
      if(now-lastTvSeen>1.0){lastTvKey='';}
      tvState={gain:0,pan:0};
      return;
    }
    lastTvSeen=now;
    const sp=AU.spatial(tv.x,tv.y,tv.maxD*TILE);
    const busVol=AU.muted||Tide.quiet?0:AU.vol('master')*AU.vol('sfx');
    const gain=clamp(sp.gain*busVol*0.92,0,0.92);
    const hum=gain*0.015;
    if(hum>0.0005){
      __bridge(6,-303,5,3,0,0,520,520,hum,sp.pan,0,0,1500,260);
      tvHumActive=true;
    }else if(tvHumActive){
      __bridge(6,-303,-1);tvHumActive=false;
    }
    const frame={gain,pan:sp.pan};
    if(now>=1.0 && gain>0.025 && now-lastTvCheck>=0.30){
      lastTvCheck=now;
      if(typeof TideChannel!=='undefined' && TideChannel.now){
        const story=TideChannel.now();
        if(story && story.headline){
          const key=(story.tag||'')+'|'+story.headline;
          // 每次切到新条目、突发快讯、或刚走回电视旁都把文本交给 tv_player 排队；同一条在屏期间不重复播报
          const due = key!==lastTvKey;
          if(due){
            const head=cleanText(story.headline);
            const detail=cleanText(story.detail);
            if(head){
              const line=story.breaking
                ? '潮湾突发快讯：'+head+(detail&&detail!=='潮湾新闻台持续追踪现场进展'?'。'+detail:'')
                : (story.tag?story.tag+'：':'')+head+(detail?'。'+detail:'');
              frame.text=line;
              frame.breaking=!!story.breaking;
              if((story.breaking || key!==lastChimeKey) && now-lastChimeAt>=5.5){
                tvChime(!!story.breaking,tv.x,tv.y,tv.maxD*TILE);
                lastChimeKey=key;
                lastChimeAt=now;
              }
              lastTvKey=key;
              lastTvAt=now;
              if(typeof addText==='function' && gain>0.12){
                addText(tv.x,tv.y-20,'📺 '+head,'#9fe6ff',12);
              }
            }
          }
        }
      }
    }
    tvState=frame;
  }
  function reset(){
    tvState={gain:0,pan:0};
    babbleQueue.length=0;
    if(tvHumActive){__bridge(6,-303,-1);tvHumActive=false;}
    lastNpcAt=-10;lastUrgentAt=-10;lastTvAt=-20;lastTvCheck=-10;lastTvSeen=-20;lastTvKey='';lastChimeKey='';lastChimeAt=-20;
  }
  return {
    get tv(){return tvState;},
    npc,tickTv,tickBabble,reset
  };
})();
Tide.audioTick=dt=>{
  if(Tide.playing)AU.update(dt);
  for(const src of ongoingSound)src.issue(0);
  const live=Tide.playing&&!G.over&&!G.paused;
  transportSound(live);
  if(live)TideSpeech.tickBabble();
  TideSpeech.tickTv(live);
  const v=AU.vol;
  const sceneGain=live&&(TIDE_DISTRICT.active()||TIDE_CAPSIZE.active()||TIDE_RUNAWAY.fatal())?.12:1;
  __bridge(7,Tide.quiet||AU.muted?0:v('master'),v('music')*(Tide.time<Tide.duckUntil?1-Tide.duck:1)*(G.paused?.28:sceneGain),
    v('sfx'),Tide.playing?v('amb')*(G.paused?.25:1):0,v('ui'),+AU.isIndoor());
};

AU.quant = function(step){
  if (!AU.ok) return AU.now();
  const a = AU.ctx, g = AU.grid;
  const st = g.stepSec * (step || 1);
  const dt = a.currentTime - g.origin;
  const k = Math.ceil(dt / st) * st + g.origin;
  return Math.max(a.currentTime + 0.012, k);
};

/* ---------- 声音构造：自动限流 + 计数 ---------- */
function auVoiceOpen(){
  if (AU.counters.voices >= AU_MAX_VOICES){ AU.counters.dropped++; return false; }
  AU.counters.voices++;
  if (AU.counters.voices > AU.counters.peakVoices) AU.counters.peakVoices = AU.counters.voices;
  return true;
}

AU.tone = function(t, f0, f1, dur, type, gain, out){
  if (!AU.ok) return null;
  if (!auVoiceOpen()) return null;
  const a = AU.ctx;
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(Math.max(20, f0), t);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0003, gain || 0.08), t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out || AU.buses.sfx || AU.master);
  o.start(t); o.stop(t + dur + 0.02);
  AU.counters.nodes += 2;
  o.onended = () => { AU.counters.voices = Math.max(0, AU.counters.voices - 1); };
  return o;
};

AU.noise = function(t, dur, freq, gain, type, out){
  if (!AU.ok || !noiseBuf) return null;
  if (!auVoiceOpen()) return null;
  const a = AU.ctx;
  const s = a.createBufferSource(); s.buffer = noiseBuf;
  const f = a.createBiquadFilter();
  f.type = type || 'bandpass';
  f.frequency.value = Math.max(40, freq || 800);
  f.Q.value = (f.type === 'bandpass') ? 0.9 : 0.7;
  const g = a.createGain();
  g.gain.setValueAtTime(Math.max(0.0003, gain || 0.06), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(out || AU.buses.sfx || AU.master);
  s.start(t); s.stop(t + dur + 0.02);
  AU.counters.nodes += 3;
  s.onended = () => { AU.counters.voices = Math.max(0, AU.counters.voices - 1); };
  return s;
};

AU.impulse = function(t, gain, out){
  /* 冲击不要掉进 sub：150→70Hz，短促、结实 */
  AU.tone(t, 150, 70, 0.13, 'sine', gain == null ? 0.12 : gain, out);
};

AU.kick = function(t, gain, out){
  AU.tone(t, 176, 78, 0.10, 'sine', gain == null ? 0.14 : gain, out);
  AU.noise(t, 0.028, 3200, (gain || 0.14) * 0.40, 'highpass', out);
};

/* ---------- 注册 ---------- */
AU.reg = function(name, fn){ if (name && fn) AU.oneshots[name] = fn; };

AU.sfx = function(name, opts){
  if (!AU.ok) return false;
  const fn = AU.oneshots[name];
  if (!fn){ AU.counters.errors.push('missing:' + name); return false; }
  const o = opts || {};
  const a = AU.ctx;
  let sp = { pan: (o.pan || 0), gain: 1, dist: 0 };
  if (o.x != null && o.y != null) sp = AU.spatial(o.x, o.y);
  let vol = o.gain == null ? 1 : o.gain;
  vol *= sp.gain;
  if (vol <= 0.015) return false;

  const out = a.createGain();
  out.gain.value = vol;
  let tail = out;
  if (sp.pan && Math.abs(sp.pan) > 0.02){
    const p = AU.panner(sp.pan);
    if (p){ out.connect(p); tail = p; }
  }
  tail.connect(AU.bus(o.bus || 'sfx'));

  const rate = (o.rate || 1) * (o.noJitter ? 1 : (0.94 + Math.random() * 0.12));
  try{
    fn({ t: a.currentTime + (o.delay || 0.004), a, out, gain: vol, rate,
         x: o.x, y: o.y, data: o.data });
  }catch(e){
    AU.counters.errors.push(name + ':' + (e && e.message));
    return false;
  }
  AU.counters.plays[name] = (AU.counters.plays[name] || 0) + 1;
  /* 延迟音（雷声 0.2–2.5s）与长尾爆炸不能被提前掐断：
     连接的生命周期 = 基础 2.6s + delay + hold。 */
  const holdMs = 2600 + Math.max(0, o.delay || 0) * 1000 + Math.max(0, o.hold || 0) * 1000;
  setTimeout(() => { try{ out.disconnect(); }catch(e){} }, holdMs);
  return true;
};

AU.bank = function(b){
  if (!b || !b.id) return null;
  if (b.oneshots) for (const k in b.oneshots) AU.reg(k, b.oneshots[k]);
  AU.banks[b.id] = b;
  if (AU.ok && !b._inited){
    b._inited = true;
    try{ if (b.init) b.init(AU.ctx); }
    catch(e){ AU.counters.errors.push('bank:'+b.id+':'+e.message); }
  }
  return b;
};

AU.on = function(evt, fn){
  (AU.listeners[evt] || (AU.listeners[evt] = [])).push(fn);
  return fn;
};
AU.off = function(evt, fn){
  const l = AU.listeners[evt]; if (!l) return;
  const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1);
};
AU.emit = function(evt, data){
  const l = AU.listeners[evt];
  if (!l || !l.length) return 0;
  for (let i=0;i<l.length;i++){
    try{ l[i](data || {}); }
    catch(e){ AU.counters.errors.push('evt:'+evt+':'+e.message); }
  }
  return l.length;
};
AU.hasHandler = function(evt){ return !!(AU.listeners[evt] && AU.listeners[evt].length); };

/* 每帧：让 bank 做参数平滑（不建节点） */
AU.update = function(dt){
  if (!AU.ok) return;
  for (const id in AU.banks){
    const b = AU.banks[id];
    if (b && b.update){ try{ b.update(dt); }catch(e){} }
  }
};

/* 验收/调试用只读快照：天气层与灾难层的实时电平都从各 bank 的 stats 汇总。
   只读、不建节点、不改状态。 */
AU.stats = function(){
  const out = {
    ok: !!AU.ok,
    state: AU.ctx ? AU.ctx.state : 'none',
    muted: !!AU.muted,
    voices: AU.counters.voices,
    peakVoices: AU.counters.peakVoices,
    dropped: AU.counters.dropped,
    errors: AU.counters.errors.slice(-12),
    plays: Object.assign({}, AU.counters.plays),
    buses: {},
    banks: {}
  };
  try{ out.grid = { bpm: AU.grid.bpm, stepSec: +AU.grid.stepSec.toFixed(4) }; }catch(e){}
  for (const k of ['master','music','sfx','amb','ui']){
    try{ out.buses[k] = +(AU.bus(k).gain.value.toFixed(4)); }catch(e){ out.buses[k] = null; }
  }
  for (const id in AU.banks){
    const b = AU.banks[id];
    if (b && typeof b.stats === 'function'){
      try{ out.banks[id] = b.stats(); }catch(e){ out.banks[id] = { error: String(e && e.message || e) }; }
    }
  }
  return out;
};

/* =========================================================
   兜底音色：bank 没注册时的最小可听版本
   （bank 注册后自动让位，不会叠音）
   ========================================================= */
const AU_FALLBACK = {
  poop(d){
    const t = AU.now();
    const base = d.kind === 'chili' ? 210 : (d.kind === 'glow' ? 300 : 170);
    AU.tone(t, base, base*0.45, 0.13, 'sine', 0.10);
    AU.noise(t, 0.14, d.kind === 'milk' ? 1400 : 820, 0.10 + (d.runny||0)*0.05);
    if (d.kind === 'chili') AU.tone(t+0.02, 150, 90, 0.22, 'sawtooth', 0.05);
  },
  combo(d){
    const t = AU.quant(2), base = 520 + Math.min(d.n||1, 8) * 70;
    AU.tone(t, base, base*1.5, 0.07, 'triangle', 0.055);
    AU.tone(t+0.05, base*1.5, base*2, 0.06, 'triangle', 0.04);
  },
  eat(){ AU.tone(AU.now(), 420, 620, 0.08, 'triangle', 0.07); },
  search(){ AU.noise(AU.now(), 0.12, 1400, 0.04); },
  pickup(){ const t = AU.now(); AU.tone(t, 660, 880, 0.07, 'triangle', 0.05); },
  crash(){ const t = AU.now(); AU.noise(t, 0.4, 1400, 0.13); AU.tone(t, 240, 90, 0.28, 'sawtooth', 0.085); },
  explode(){ const t = AU.now(); AU.noise(t, 0.55, 1100, 0.19); AU.tone(t, 200, 74, 0.42, 'sawtooth', 0.12); },
  hit(d){
    const t = AU.now();
    AU.noise(t, 0.26, d.what === 'cat' ? 1200 : 800, 0.10);
    AU.tone(t, 300, 96, 0.24, 'square', 0.085);
    if (d.what === 'cat') AU.tone(t+0.02, 880, 1500, 0.10, 'sawtooth', 0.06);
    if (d.what === 'owner') AU.noise(t, 0.3, 260, 0.09);
  },
  slip(d){
    const t = AU.now();
    AU.tone(t, 420, 190, 0.20, 'triangle', 0.085);
    AU.noise(t, 0.2, 2600, 0.06);
    if (d.who && d.who !== 'rat') AU.tone(t+0.09, 340, 120, 0.26, 'sine', 0.05);
  },
  caught(){ const t = AU.now(); AU.tone(t, 240, 90, 0.3, 'square', 0.09); AU.noise(t, 0.2, 700, 0.05); },
  door(){ AU.tone(AU.now(), 220, 120, 0.18, 'triangle', 0.05); },
  stairs(){ const t = AU.now(); AU.tone(t, 300, 500, 0.1, 'triangle', 0.06); AU.tone(t+0.08, 500, 760, 0.1, 'triangle', 0.05); },
  pipe(){ AU.noise(AU.now(), 0.24, 300, 0.05); },
  quest(){ const t = AU.now(); AU.tone(t, 660, 990, 0.1, 'triangle', 0.08); AU.tone(t+0.1, 990, 1320, 0.14, 'triangle', 0.06); },
  ui(d){
    const t = AU.now();
    if (d.name === 'confirm') AU.tone(t, 760, 1140, 0.06, 'triangle', 0.05);
    else if (d.name === 'back') AU.tone(t, 520, 360, 0.06, 'triangle', 0.04);
    else if (d.name === 'hover') AU.tone(t, 900, 900, 0.02, 'sine', 0.02);
    else AU.tone(t, 700, 700, 0.03, 'square', 0.04);
  },
  footstep(d){
    const t = AU.now();
    const g = 0.05 + (d.speed || 0) * 0.02;
    if (d.surface === 'tile') AU.noise(t, 0.05, 3200, g, 'highpass');
    else if (d.surface === 'grass') AU.noise(t, 0.09, 1500, g*0.8);
    else if (d.surface === 'carpet') AU.tone(t, 90, 60, 0.06, 'sine', g*0.7);
    else if (d.surface === 'water') AU.noise(t, 0.12, 2200, g*1.2);
    else { AU.tone(t, 130, 70, 0.07, 'sine', g); AU.noise(t, 0.04, 700, g*0.5); }
  },
  jump(){ AU.tone(AU.now(), 260, 420, 0.09, 'triangle', 0.045); },
  land(){ const t = AU.now(); AU.tone(t, 150, 70, 0.1, 'sine', 0.07); AU.noise(t, 0.06, 900, 0.03); },
  dash(){ AU.noise(AU.now(), 0.16, 500, 0.06); },
  floor(){ AU.tone(AU.now(), 300, 500, 0.1, 'triangle', 0.05); },
  weather(d){
    if (d.rain) AU.noise(AU.now(), 1.4, 3000, 0.05, 'highpass');
  },
  chaos(){ const t = AU.now(); AU.tone(t, 500, 120, 0.4, 'sawtooth', 0.07); AU.noise(t, 0.3, 1600, 0.05); },
  warn(){ AU.tone(AU.now(), 400, 300, 0.16, 'square', 0.05); },
  lamp(){ AU.tone(AU.now(), 120, 60, 0.4, 'sine', 0.06); },
  drip(){ const t = AU.now(), f = 420 + Math.random()*260; AU.tone(t, f, f*0.55, 0.07, 'sine', 0.045); AU.noise(t, 0.06, 2600, 0.02); },
  skid(){ const t = AU.now(); AU.noise(t, 0.34, 2400, 0.07); AU.tone(t, 520, 180, 0.30, 'sawtooth', 0.04); },
  horn(){ const t = AU.now(); AU.tone(t, 392, 392, 0.16, 'square', 0.035); AU.tone(t, 494, 494, 0.16, 'square', 0.028); },
  'break'(d){ const t = AU.now(); AU.noise(t, d && d.small ? 0.08 : 0.26, d && d.small ? 1600 : 1200, d && d.small ? 0.045 : 0.1); AU.tone(t, 320, 200, 0.07, 'square', 0.03); },
  turn(){ AU.noise(AU.now(), 0.06, 900, 0.02); },
  fire(){ AU.noise(AU.now(), 0.30, 700, 0.03); },
  startle(){ const t = AU.now(); AU.tone(t, 520, 760, 0.10, 'triangle', 0.05); AU.tone(t+0.09, 760, 460, 0.12, 'triangle', 0.04); },
  scream(){ const t = AU.now(); AU.noise(t, 0.30, 1200, 0.05); AU.tone(t, 620, 900, 0.16, 'sawtooth', 0.028); },
  /* 灾难兜底：bank 未注册时也能听见“发生了什么” */
  thunder(){ const t = AU.now(); AU.noise(t, 0.9, 150, 0.12, 'lowpass'); AU.noise(t, 0.06, 2400, 0.08, 'highpass'); AU.tone(t, 92, 48, 0.8, 'sine', 0.03); },
  ignite(){ const t = AU.now(); AU.noise(t, 0.28, 700, 0.06); AU.tone(t, 120, 70, 0.2, 'sine', 0.03); },
  burn(){ AU.noise(AU.now(), 0.035, 2200, 0.02, 'bandpass'); },
  blast(){ const t = AU.now(); AU.noise(t, 0.7, 500, 0.16, 'lowpass'); AU.noise(t, 0.18, 1800, 0.10); AU.tone(t, 100, 48, 0.7, 'sine', 0.04); },
  debris(){ const t = AU.now(); for (let i = 0; i < 4; i++) AU.noise(t + Math.random()*0.3, 0.03, 2600 + Math.random()*3000, 0.02); },
  glass(){ const t = AU.now(); AU.noise(t, 0.08, 5000, 0.05, 'highpass'); for (let i = 0; i < 3; i++) AU.noise(t + 0.03 + i*0.04, 0.02, 6000, 0.015, 'highpass'); },
  siren(){ const t = AU.now(); AU.tone(t, 620, 860, 0.55, 'triangle', 0.025); AU.tone(t + 0.55, 860, 620, 0.55, 'triangle', 0.02); },
  steam(){ const t = AU.now(); AU.noise(t, 0.5, 4200, 0.04, 'highpass'); AU.noise(t, 0.3, 300, 0.02, 'lowpass'); },
  camera(){ AU.tone(AU.now(), 1800, 1800, 0.02, 'square', 0.025); },
  mop(){ const t = AU.now(); AU.noise(t, 0.12, 1400, 0.03); AU.tone(t, 520, 320, 0.10, 'triangle', 0.03); },
  'owner:wake'(){ const t = AU.now(); AU.tone(t, 150, 78, 0.34, 'sine', 0.075); AU.noise(t, 0.30, 260, 0.04); },
  'owner:spot'(){ const t = AU.now(); AU.tone(t, 420, 700, 0.11, 'square', 0.055); AU.tone(t+0.10, 700, 980, 0.10, 'square', 0.04); },
  'npc:kick'(){ const t = AU.now(); AU.noise(t, 0.12, 420, 0.10); AU.tone(t, 180, 60, 0.20, 'square', 0.07); },
  'npc:steal'(){ const t = AU.now(); AU.tone(t, 680, 1040, 0.06, 'triangle', 0.05); AU.tone(t+0.05, 1040, 620, 0.09, 'triangle', 0.04); },
  'npc:swat'(d){
    const t = AU.now();
    if (d.kind === 'stomp'){ AU.noise(t, 0.10, 300, 0.09); AU.tone(t, 120, 48, 0.16, 'square', 0.07); }
    else if (d.kind === 'sweep'){ AU.noise(t, 0.16, 1500, 0.05); AU.tone(t, 500, 220, 0.12, 'triangle', 0.035); }
    else { AU.noise(t, 0.08, 900, 0.045); AU.tone(t, 340, 260, 0.10, 'triangle', 0.035); }
  },
  'npc:miss'(){ const t = AU.now(); AU.noise(t, 0.14, 1100, 0.032); AU.tone(t, 300, 180, 0.10, 'sine', 0.022); }
};

/* 顶层 const 不会挂到 window 上；验收脚本与设置面板都要按名字访问 */
window.AU = AU;

/* 事件 → 兜底音色。bank 有监听时就不放兜底，避免双重声音。 */
AU.playEvent = function(evt, data){
  const n = AU.emit(evt, data || {});
  if (n === 0 && AU_FALLBACK[evt] && AU.ok){
    try{ AU_FALLBACK[evt](data || {}); }catch(e){}
  }
  return n;
};

/* =========================================================
   兼容层：旧的 sfx.xxx() 调用点
   签名保持不变；内部转成事件，由各 bank 接管。
   ========================================================= */
function auXY(){ return (typeof rat !== 'undefined' && rat) ? { x: rat.x, y: rat.y } : {}; }

const sfx = {
  poop(kind, runny){ AU.playEvent('poop', Object.assign({ kind, runny: runny || 0 }, auXY())); },
  slip(){ AU.playEvent('slip', Object.assign({ who:'rat' }, auXY())); },
  chaos(){ AU.playEvent('chaos', auXY()); },
  caught(){ AU.playEvent('caught', auXY()); },
  eat(){ AU.playEvent('eat', Object.assign({ kind:'?' }, auXY())); },
  dash(){ AU.playEvent('dash', auXY()); },
  stairs(){ AU.playEvent('stairs', auXY()); },
  pipeIn(){ AU.playEvent('pipe', Object.assign({ dir:'in' }, auXY())); },
  pipeOut(){ AU.playEvent('pipe', Object.assign({ dir:'out' }, auXY())); },
  click(){ AU.playEvent('ui', { name:'click' }); },
  quest(){ AU.playEvent('quest', { done:true }); },
  warn(){ AU.playEvent('warn', {}); },
  lamp(){ AU.playEvent('lamp', auXY()); },
  drip(){ AU.playEvent('drip', auXY()); },
  chain(n){ AU.playEvent('combo', Object.assign({ n: n || 1 }, auXY())); },

  ownerWake(){ AU.playEvent('owner:wake', {}); },
  ownerSpot(){ AU.playEvent('owner:spot', {}); },
  ownerSlip(){ AU.playEvent('slip', { who:'owner' }); },
  ownerCatch(){ AU.playEvent('caught', auXY()); },
  mop(){ AU.playEvent('mop', {}); },

  carSkid(){ AU.playEvent('skid', {}); },
  carCrash(){ AU.playEvent('crash', {}); },
  carHit(){ AU.playEvent('hit', { what:'car' }); },
  catHit(){ AU.playEvent('hit', { what:'cat' }); },
  ownerHit(){ AU.playEvent('hit', { what:'owner' }); },
  hitBreak(){ AU.playEvent('break', { small:true }); },
  crashBreak(){ AU.playEvent('break', {}); },
  turn(){ AU.playEvent('turn', {}); },
  fire(){ AU.playEvent('fire', {}); },
  carExplode(){ AU.playEvent('explode', {}); },
  tankFire(x, y){ AU.playEvent('tankFire', x != null ? { x, y } : auXY()); },
  startle(){ AU.playEvent('startle', {}); },
  horn(){ AU.playEvent('horn', {}); },

  npcSlip(){ AU.playEvent('slip', { who:'npc' }); },
  npcKick(){ AU.playEvent('npc:kick', {}); },
  npcSteal(){ AU.playEvent('npc:steal', {}); },
  npcHit(){ AU.playEvent('hit', { what:'npc' }); },
  camera(){ AU.playEvent('camera', {}); },
  npcSwat(kind){ AU.playEvent('npc:swat', { kind }); },
  npcHitRat(){ AU.playEvent('hit', { what:'rat' }); },
  npcMiss(){ AU.playEvent('npc:miss', {}); },
  scream(){ AU.playEvent('scream', {}); },

  /* 灾难层的新入口（旧调用点仍可继续用；没有 bank 时走 AU_FALLBACK） */
  thunder(data){ AU.playEvent('thunder', data || auXY()); },
  ignite(data){ AU.playEvent('ignite', data || auXY()); },
  burn(data){ AU.playEvent('burn', data || auXY()); },
  blast(data){ AU.playEvent('blast', data || auXY()); },
  debris(data){ AU.playEvent('debris', data || auXY()); },
  glass(data){ AU.playEvent('glass', data || auXY()); },
  siren(data){ AU.playEvent('siren', data || {}); },
  steam(data){ AU.playEvent('steam', data || auXY()); }
};

const BGM = { on:false };
let auLoopTick = 0, auLoopT = 0, auLoopStep = 0;

function bgmStart(){
  if (BGM.on) return;
  BGM.on = true;
  const a = audio(); if (!a) return;
  if (window.musicBank && musicBank.start){
    try{ musicBank.start(); return; }catch(e){ AU.counters.errors.push('music:start:'+e.message); }
  }
  auLegacyLoopStart();
}

function bgmStop(){
  BGM.on = false;
  if (window.musicBank && musicBank.stop){
    try{ musicBank.stop(); }catch(e){}
  }
  auLegacyLoopStop();
}

function bgmSpike(level){
  if (window.musicBank && musicBank.spike){
    try{ musicBank.spike(level); return; }catch(e){}
  }
  if (!AU.ok) return;
  const t = AU.quant(2), base = 660 * Math.pow(1.06, Math.min(12, level || 1));
  AU.tone(t, base, base, 0.12, 'square', 0.030, AU.bus('music'));
  AU.tone(t + 0.055, base*1.5, base*1.5, 0.14, 'square', 0.024, AU.bus('music'));
}

function auLegacyLoopStart(){
  auLegacyLoopStop();
  auLoopT = AU.now() + 0.08; auLoopStep = 0;
  const tick = () => {
    if (!BGM.on || !AU.ok) return;
    const spb = 60/112/2;
    while (auLoopT < AU.now() + 0.3){
      const beat = auLoopStep % 8;
      const bar = Math.floor(auLoopStep/8) % 4;
      const bass = [110, 87.31, 130.81, 98.0][bar];
      const ch = [[220,261.63,329.63],[174.61,220,261.63],[261.63,329.63,392],[196,246.94,293.66]][bar];
      if (beat % 2 === 0) AU.tone(auLoopT, bass, bass, spb*1.5, 'triangle', 0.07, AU.bus('music'));
      if (beat === 2 || beat === 3 || beat === 6 || beat === 7){
        AU.tone(auLoopT, ch[beat % 3] * 2, ch[beat % 3] * 2, spb*0.8, 'sine', 0.026, AU.bus('music'));
      }
      auLoopStep = (auLoopStep + 1) % 32;
      auLoopT += spb;
    }
  };
  auLoopTick = setInterval(tick, 90);
  tick();
}
function auLegacyLoopStop(){
  if (auLoopTick){ clearInterval(auLoopTick); auLoopTick = 0; }
}

sfx.gameOver=()=>{AU.emit("gameover",{});bgmStop();};
