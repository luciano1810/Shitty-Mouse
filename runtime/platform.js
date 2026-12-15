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
var localStorage={
  getItem(k){return Object.prototype.hasOwnProperty.call(Tide.prefs,k)?String(Tide.prefs[k]):null;},
  setItem(k,v){if(Tide.prefs[k]!==String(v)){Tide.prefs[k]=String(v);Tide.changed=true;}},
  removeItem(k){delete Tide.prefs[k];Tide.changed=true;}
};
function matchMedia(q){return {matches:Tide.mobile && /coarse|hover: none/.test(q),addEventListener(){},removeEventListener(){}};}
const nativeTimers=new Map();
let timerId=0;
function setTimeout(f,ms=0,...args){nativeTimers.set(++timerId,[Tide.time+ms*.001,f,args]);return timerId;}
function clearTimeout(i){nativeTimers.delete(i);}
function requestAnimationFrame(f){return setTimeout(()=>f(performance.now()),12);}
function cancelAnimationFrame(id){clearTimeout(id);}
Tide.advanceTimers=dt=>{
  Tide.time+=dt;
  if(nativeTimers.size)for(const [k,t] of nativeTimers)if(t[0]<=Tide.time){
    nativeTimers.delete(k);t[1](...t[2]);
  }
};
class EventHub{
  constructor(){this.handlers={};}
  addEventListener(k,f){(this.handlers[k]??=[]).push(f);}
  removeEventListener(k,f){if(this.handlers[k])this.handlers[k]=this.handlers[k].filter(g=>g!==f);}
  send(type,o={}){
    const e=Object.assign({type,isTrusted:true,target:this,currentTarget:this,preventDefault(){},
      stopPropagation(){},stopImmediatePropagation(){this.abort=true;}},o);
    for(const f of this.handlers[type]||[]){f(e);if(e.abort)break;}
    return e;
  }
}
const inputBus=new EventHub();
var addEventListener=inputBus.addEventListener.bind(inputBus), removeEventListener=inputBus.removeEventListener.bind(inputBus);
class UiSignal extends EventHub{
  constructor(id){
    super();this.id=id;this.textContent='';this.style={setProperty(k,v){this[k]=v;}};
    this.dataset={};this.hidden=false;this.children=[];this.named={};
    const tokens=new Set();
    this.classList={add:(...k)=>k.forEach(x=>tokens.add(x)),remove:(...k)=>k.forEach(x=>tokens.delete(x)),
      toggle:(k,on=!tokens.has(k))=>on?tokens.add(k):tokens.delete(k),contains:k=>tokens.has(k)};
  }
  get firstElementChild(){return this.children[0]||this.querySelector('first');}
  get lastElementChild(){return this.children.at(-1)||this.querySelector('last');}
  appendChild(c){this.children.push(c);c.parentNode=this;return c;}
  append(...items){for(const i of items)this.appendChild(i);}
  remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(n=>n!==this);}
  getBoundingClientRect(){return {x:0,y:0,width:innerWidth,height:innerHeight,left:0,top:0,right:innerWidth,bottom:innerHeight};}
  get clientWidth(){return innerWidth;}get clientHeight(){return innerHeight;}
  setAttribute(k,v){this[k]=v;}
  getAttribute(k){return this[k];}
  querySelector(k){return this.named[k]??=new UiSignal(k);}
  querySelectorAll(){return [];}
  blur(){}focus(){}setPointerCapture(){}releasePointerCapture(){}
  requestPointerLock(){document.pointerLockElement=this;document.send('pointerlockchange');}
}
var document=Object.assign(new EventHub(),{
  body:new UiSignal('body'),head:new UiSignal('head'),hidden:false,pointerLockElement:null,
  elements:Object.create(null),
  getElementById(k){return this.elements[k]??=k==='c'||k==='c3'?new InkCanvas(k):new UiSignal(k);},
  createElement(tag){return tag==='canvas'?(typeof __canvas==='function'?__canvas(300,150):new InkCanvas('')):new UiSignal(tag);},
  querySelector(k){return this.getElementById(k.replace(/^#/,''));},
  querySelectorAll(){return [];},
  exitPointerLock(){if(this.pointerLockElement){this.pointerLockElement=null;this.send('pointerlockchange');}}
});
let nextInk=0;
const retiredCanvas=typeof FinalizationRegistry==='function'?new FinalizationRegistry(id=>__ink(-1,id)):null;
class InkCanvas extends UiSignal{
  constructor(id){super(id);this._w=300;this._h=150;this.ink=++nextInk;retiredCanvas?.register(this,this.ink);}
  get width(){return this._w;}set width(v){this._w=Math.max(1,v|0);this.reset();}
  get height(){return this._h;}set height(v){this._h=Math.max(1,v|0);this.reset();}
  reset(){if(this.ctx)this.ctx.reset();}
  getContext(kind){return kind==='2d'?(this.ctx??=new InkPainter(this)):null;}
  toDataURL(){return 'internal:'+this.ink;}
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
    if(!this.canvas.id)__ink(0,this.id,this.canvas.width,this.canvas.height);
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
  setTransform(...p){if(!this.canvas.id)__ink(23,this.id,...p);}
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
