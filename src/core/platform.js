// The game has no browser or WebView. Godot drives the clock, controls, storage
// and audio. The old scripted material painters target CoreGraphics via __ink or the portable process’s native canvas.
var window=globalThis, self=globalThis;
var innerWidth=1280,innerHeight=800,devicePixelRatio=1;
var Tide={time:0,stamp:0,prefs:{},changed:false,mobile:false,diagnostics:[],quiet:false};
var performance={now:()=>__bridge(0)};
var navigator={userAgent:'TideBay-Godot',platform:'MacIntel',maxTouchPoints:0};
var location={search:'',hash:'',protocol:'file:'};
var console={};
for(const level of ['log','debug','info','warn','error']){
  console[level]=(...args)=>{
    const line=args.map(x=>x?.stack?String(x)+' '+x.stack:String(x)).join(' ');
    if(level==='warn'||level==='error')Tide.diagnostics.push(line);
    __bridge(9,level+' '+line);
  };
}
console.assert=(ok,...args)=>{if(!ok)console.warn(...args);};
// 宿主注入原有的字符串键值。只在值变化时请求 Godot 原子写入。
const Preferences={
  get(key){return Object.hasOwn(Tide.prefs,key)?String(Tide.prefs[key]):null;},
  set(key,value){
    const next=String(value);
    if(Tide.prefs[key]===next)return;
    Tide.prefs[key]=next;
    Tide.changed=true;
  },
  json(key){
    const raw=this.get(key);
    if(raw===null)return null;
    try{return JSON.parse(raw);}catch{return null;}
  },
  save(key,value){this.set(key,JSON.stringify(value));}
};
const nativeTimers=new Map();
let timerId=0;
function setTimeout(f,ms=0,...args){nativeTimers.set(++timerId,[Tide.time+ms*.001,f,args]);return timerId;}
function clearTimeout(i){nativeTimers.delete(i);}
Tide.advanceTimers=dt=>{
  Tide.time+=dt;
  if(nativeTimers.size)for(const [k,t] of nativeTimers)if(t[0]<=Tide.time){
    nativeTimers.delete(k);t[1](...t[2]);
  }
};
// 贴图绘制由桌面原生画布或 Mac 上的 CoreGraphics 处理。只为纹理分配句柄。
const portableInk=typeof __canvas==='function';
function inkCanvas(width=300,height=150){
  return portableInk?__canvas(width,height):new InkCanvas(width,height);
}
let nextInk=0;
const retiredCanvas=typeof FinalizationRegistry==='function'?new FinalizationRegistry(id=>__ink(-1,id)):null;
function releaseInk(canvas){
  if(!canvas.ink)return false;
  retiredCanvas?.unregister(canvas);
  __ink(-1,canvas.ink);
  canvas.ink=0;
  return true;
}
class InkCanvas{
  constructor(w,h){this._w=w;this._h=h;this.ink=++nextInk;retiredCanvas?.register(this,this.ink,this);}
  get width(){return this._w;}set width(v){this._w=Math.max(1,v|0);this.reset();}
  get height(){return this._h;}set height(v){this._h=Math.max(1,v|0);this.reset();}
  reset(){if(this.ctx)this.ctx.reset();}
  getContext(kind){return kind==='2d'?(this.ctx??=new InkPainter(this)):null;}
}
class InkGradient{
  constructor(p){this.p=p;this.stops=[];}
  addColorStop(at,col){this.stops.push([at,col]);}
}
const inkDefaults={fillStyle:'#000',strokeStyle:'#000',globalAlpha:1,lineWidth:1,lineCap:'butt',lineJoin:'miter',
 font:'10px sans-serif',textAlign:'start',textBaseline:'alphabetic',shadowBlur:0,shadowColor:'transparent',
 shadowOffsetX:0,shadowOffsetY:0,globalCompositeOperation:'source-over',lineDashOffset:0};
class InkPainter{
  constructor(canvas){this.canvas=canvas;this.id=canvas.ink;this.reset();}
  reset(){
    this.val={...inkDefaults};this.stack=[];
    __ink(0,this.id,this.canvas.width,this.canvas.height);
  }
  fillRect(x,y,w,h){__ink(1,this.id,x,y,w,h);}
  strokeRect(x,y,w,h){__ink(2,this.id,x,y,w,h);}
  clearRect(x,y,w,h){__ink(3,this.id,x,y,w,h);}
  beginPath(){__ink(4,this.id);}
  moveTo(x,y){__ink(5,this.id,x,y);}
  lineTo(x,y){__ink(6,this.id,x,y);}
  closePath(){__ink(7,this.id);}
  fill(){__ink(8,this.id);}
  stroke(){__ink(9,this.id);}
  arc(x,y,r,a,b,ccw=false){__ink(10,this.id,x,y,r,a,b,+ccw);}
  arcTo(x1,y1,x2,y2,r){__ink(11,this.id,x1,y1,x2,y2,r);}
  rect(x,y,w,h){__ink(12,this.id,x,y,w,h);}
  quadraticCurveTo(...p){__ink(13,this.id,...p);}
  bezierCurveTo(...p){__ink(14,this.id,...p);}
  ellipse(x,y,a,b,rot,t0,t1,ccw=false){__ink(15,this.id,x,y,a,b,rot,t0,t1,+ccw);}
  clip(){__ink(16,this.id);}
  roundRect(x,y,w,h,r){__ink(17,this.id,x,y,w,h,Array.isArray(r)?r[0]:r);}
  save(){this.stack.push({...this.val});__ink(18,this.id);}
  restore(){if(this.stack.length){this.val=this.stack.pop();__ink(19,this.id);}}
  translate(x,y){__ink(20,this.id,x,y);}
  scale(x,y){__ink(21,this.id,x,y);}
  rotate(a){__ink(22,this.id,a);}
  setTransform(...p){__ink(23,this.id,...p);}
  transform(...p){__ink(24,this.id,...p);}
  resetTransform(){this.setTransform(1,0,0,1,0,0);}
  setLineDash(arr){__ink(25,this.id,...arr);}
  createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(w*h*4)};}
  getImageData(x,y,w,h){const i=this.createImageData(w,h);__ink(26,this.id,x,y,w,h,i.data);return i;}
  putImageData(i,x,y){__ink(27,this.id,x,y,i.width,i.height,i.data);}
  createLinearGradient(...p){return new InkGradient(p);}
  createRadialGradient(...p){return new InkGradient(p);}
  measureText(s){return {width:__ink(28,this.id,String(s)),actualBoundingBoxAscent:12,actualBoundingBoxDescent:3};}
  fillText(s,x,y,w){__ink(29,this.id,String(s),x,y,w||0);}
  strokeText(s,x,y,w){__ink(30,this.id,String(s),x,y,w||0);}
}
Object.keys(inkDefaults).forEach((k,i)=>Object.defineProperty(InkPainter.prototype,k,{
  get(){return this.val[k];},
  set(v){
    if(this.val[k]===v)return;this.val[k]=v;
    __ink(32+i,this.id,v instanceof InkGradient?JSON.stringify(v):v);
  }
}));
