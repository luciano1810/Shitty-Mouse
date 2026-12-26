const AU_MAX_VOICES = 96;
const AU_VOL_DEF = { master:0.9, music:0.5, sfx:0.8, amb:0.6, ui:0.7 };
const AU_VOL_KEY = { master:'sm.audio.master', music:'sm.audio.music', sfx:'sm.audio.sfx',
                     amb:'sm.audio.amb', ui:'sm.audio.ui', muted:'sm.audio.muted' };

function auVolGet(kind){
  const value=parseFloat(Preferences.get(AU_VOL_KEY[kind]));
  return Number.isFinite(value)?clamp(value,0,1):AU_VOL_DEF[kind];
}
function auVolSet(kind,v){
  Preferences.set(AU_VOL_KEY[kind],v);
}
function auMuteGet(){
  return Preferences.get(AU_VOL_KEY.muted)==='1';
}

const AU = {
  ctx:null,
  banks:{}, oneshots:{}, listeners:{},
  buses:{},
  counters:{ plays:{}, errors:[], voices:0, peakVoices:0, dropped:0 },
  grid:{ bpm:100, origin:0, stepSec:.15, swing:[0,.175,.35,.475] },
  muted:false
};
class Timbre {
  constructor(value){this.value=value;this.knots=[];}
  setValueAtTime(v,t){this.value=v;this.knots.push([t,v]);return this;}
  linearRampToValueAtTime(v,t){return this.setValueAtTime(v,t);}
  exponentialRampToValueAtTime(v,t){return this.setValueAtTime(v,t);}
  setTargetAtTime(v,t,tc){
    const dt=this.lastTarget==null?1/60:clamp(t-this.lastTarget,0,.1);
    this.lastTarget=t;
    this.value+=(v-this.value)*(-Math.expm1(-dt/Math.max(.001,tc||.02)));
    this.knots.length=0;
    return this;
  }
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
    const endFreq=(this.frequency.value+(this.frequency.modulation||0))*detuneScale;
    const start=sec&&this.frequency.knots.length?this.frequency.knots[0][1]*detuneScale:endFreq;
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
const ac=AU.ctx={
  state:'running',get currentTime(){return Tide.time;},sampleRate:32000,resume(){},
  createGain(){return new TimbreNode('gain');},createStereoPanner(){return new TimbreNode('pan');},
  createBiquadFilter(){return new TimbreNode('filter');},createOscillator(){return new TimbreNode('osc');},
  createBufferSource(){return new TimbreNode('noise');},
  createBuffer(ch,n,hz){const data=Array.from({length:ch},()=>new Float32Array(n));
    return {duration:n/hz,length:n,numberOfChannels:ch,getChannelData(i){return data[i];}};}
};
const noiseBuf=AU.noiseBuf=ac.createBuffer(1,16000,32000);
AU.muted=auMuteGet();
for(let i=0;i<soundNames.length;i++){
  const bus=ac.createGain();bus.bus=i;bus.gain.value=auVolGet(soundNames[i]);
  AU.buses[soundNames[i]]=bus;
}
AU.now=()=>Tide.time;
AU.bus=kind=>AU.buses[kind]||AU.buses.sfx;
AU.vol=kind=>AU.bus(kind).gain.value;
AU.setVol=(kind,v)=>{
  if(!soundNames.includes(kind))return;
  v=clamp(+v||0,0,1);AU.buses[kind].gain.value=v;auVolSet(kind,v);
};
AU.mute=on=>{AU.muted=!!on;auVolSet('muted',on?'1':'0');};
AU.panner=pan=>{const p=ac.createStereoPanner();p.pan.value=pan;return p;};
// 初始化环境声时仍在装载脚本。首帧前由应用接入真实车厢与房间。
AU.isIndoor=()=>AU.scene?.indoor()??false;
AU.spatial=(x,y,maxDist=760)=>{
  if(!rat||x==null||y==null)return {gain:1,pan:0,dist:0};
  const dx=x-rat.x,dz=y-rat.y,d=Math.hypot(dx,dz),v=AU.scene.camera();
  const side=v?dx*v[0]+dz*v[2]:dx;
  const near=56;
  const u=clamp((d-near)/Math.max(40,maxDist-near),0,1);
  const gain=(1-u)*(1-u);
  return {gain,pan:.88*clamp(side/Math.max(140,d),-1,1),dist:d};
};
// 同时发生的事件只取最强的一次压低。较短的提示结束后恢复到仍在生效的电平。
const ducks=[];
AU.clearDucks=()=>{ducks.length=0;};
AU.duck=(sec=.35,level=.45)=>{
  const until=AU.now()+sec, depth=clamp(level,0,1);
  for(let i=ducks.length-1;i>=0;i--){
    const d=ducks[i];
    if(d.depth>=depth&&d.until>=until)return;
    if(d.depth<=depth&&d.until<=until)ducks.splice(i,1);
  }
  ducks.push({until,depth});
};
AU.duckGain=()=>{
  let depth=0;
  for(let i=ducks.length-1;i>=0;i--){
    if(ducks[i].until<=AU.now())ducks.splice(i,1);
    else depth=Math.max(depth,ducks[i].depth);
  }
  return 1-depth;
};
// 宿主传来下一批音效抵达输出时的曲内位置。八分音符按原曲 7:5 摇摆。
AU.syncScore=position=>{AU.grid.origin=AU.now()-position;};
AU.quant=(offset=0,after=AU.now()+.006)=>{
  const {origin,stepSec,swing}=AU.grid, period=4*stepSec;
  const beat=Math.floor((after-origin)/period);
  const t=origin+beat*period;
  let step=0;
  while(step<4&&t+swing[step]<after-1e-7)step++;
  step+=offset;
  return t+period*Math.floor(step/4)+swing[step%4];
};

// 每条分轨各自限流，避免一次连爆占满音乐和界面的预算。
function openVoice(stats){
  if(stats.voices>=AU_MAX_VOICES){stats.dropped++;return false;}
  stats.peakVoices=Math.max(stats.peakVoices,++stats.voices);
  return true;
}

function shortSound(src,node,out,t,dur,gain,attack,tail,offset,budget){
  const env=ac.createGain();
  if(attack>0)env.gain.setValueAtTime(.0001,t);
  env.gain.exponentialRampToValueAtTime(gain,t+attack);
  env.gain.exponentialRampToValueAtTime(.0001,t+dur);
  node.connect(env).connect(out);
  if(budget)src.onended=()=>{budget.voices--;};
  src.start(t,offset);
  src.stop(t+dur+tail);
  return src;
}
function sweepParam(param,lo,hi,t,dur){
  param.setValueAtTime(lo,t);
  if(hi!==lo)param.exponentialRampToValueAtTime(hi,t+dur);
}
function shortTone(out,t,dur,type,lo,hi,gain,attack,tail=.02,budget){
  const o=ac.createOscillator();
  o.type=type||'sine';
  sweepParam(o.frequency,lo,hi,t,dur);
  return shortSound(o,o,out,t,dur,gain,attack,tail,0,budget);
}
function shortNoise(buf,out,t,dur,type,lo,hi,q,gain,attack,offset,budget){
  const src=ac.createBufferSource(),f=ac.createBiquadFilter();
  src.buffer=buf;
  src.loop=dur>buf.duration;
  f.type=type||'bandpass';
  f.Q.value=q;
  sweepParam(f.frequency,lo,hi,t,dur);
  src.connect(f);
  return shortSound(src,f,out,t,dur,gain,attack,.02,offset,budget);
}
AU.tone = function(t,f0,f1,dur,type,gain,out){
  if(!openVoice(AU.counters))return null;
  return shortTone(out||AU.buses.sfx,t,dur,type,Math.max(20,f0),Math.max(20,f1||f0),
    Math.max(.0003,gain||.08),.008,.02,AU.counters);
};
AU.noise = function(t,dur,freq,gain,type,out){
  if(!openVoice(AU.counters))return null;
  const f=Math.max(40,freq||800);
  return shortNoise(noiseBuf,out||AU.buses.sfx,t,dur,type,f,f,!type||type==='bandpass' ? .9 : .7,
    Math.max(.0003,gain||.06),0,0,AU.counters);
};

AU.impulse = function(t, gain, out){
  /* 冲击不要掉进 sub：150→70Hz，短促、结实 */
  AU.tone(t, 150, 70, 0.13, 'sine', gain == null ? 0.12 : gain, out);
};

AU.sfx = function(name, opts){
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
  Object.assign(AU.oneshots,b.oneshots);
  AU.banks[b.id] = b;
  b.init?.(AU.ctx);
  return b;
};

AU.on = function(evt, fn){
  (AU.listeners[evt] || (AU.listeners[evt] = [])).push(fn);
  return fn;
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

/* 每帧：让 bank 做参数平滑（不建节点） */
AU.update = function(dt){
  for(const id in AU.banks)AU.banks[id].update?.(dt);
};

/* 验收/调试用只读快照：天气层与灾难层的实时电平都从各 bank 的 stats 汇总。
   只读、不建节点、不改状态。 */
AU.stats = function(){
  const out = {
    ok: AU.ctx.state==='running',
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
