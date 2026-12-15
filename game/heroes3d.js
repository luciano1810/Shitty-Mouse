/* 主角尺寸以格为单位。四个相交的圆分别近似吻部、前肩、腰和后胯。
   各自的体长与抬头高度也用来确定镜头、尾部和抓取点。 */
const HERO3 = (function(){
  'use strict';
  const key='shittyMouse.hero.v1';
  function hero(id,name,trait,stepRate,eye,shape){
    const {scale}=shape;
    const body={scale};
    for(const k in shape)if(k!=='scale')body[k]=shape[k]*scale;
    body.front=body.head+body.snout;
    body.back=body.hip+body.rump;
    body.reach=Math.max(body.front,body.back,body.shoulder+body.neck);
    return Object.freeze({id,name,trait,stepRate,eye,body:Object.freeze(body)});
  }
  const roster=Object.freeze([
    hero('rat','花枝鼠','长尾轻步',1,.30,{
      scale:.94,head:.248,snout:.091,neck:.125,shoulder:.106,
      waist:.11,hip:.126,rump:.106,height:.249,step:.088
    }),
    hero('capybara','卡皮巴拉','重物推撞',.79,.453,{
      scale:1,head:.32,snout:.125,neck:.169,shoulder:.155,
      waist:.167,hip:.199,rump:.165,height:.448,step:.102
    }),
    hero('hamster','金丝熊','颊囊存粮',1.29,.254,{
      scale:1,head:.112,snout:.077,neck:.068,shoulder:.086,
      waist:.089,hip:.067,rump:.091,height:.192,step:.065
    })
  ]);
  const byId=new Map(roster.map(h=>[h.id,h]));
  // 追击者仍有同样的伸爪距离。用迎向对方的身体边缘换算中心距离，保留原老鼠手感。
  function catchRange(actor,original){
    const hero=byId.get(rat.hero);
    if(!hero || hero===roster[0])return original;
    const x=actor.x-rat.x,z=actor.y-rat.y,d=Math.hypot(x,z);
    if(d===0)return original;
    const k=(Math.cos(rat.ang)*x+Math.sin(rat.ang)*z)/d;
    const span=b=>Math.max(b.snout+k*b.head,b.shoulder+k*b.neck,b.waist,b.rump-k*b.hip);
    return original+(span(hero.body)-span(roster[0].body))*TILE;
  }
  function load(){
    try{return byId.get(localStorage.getItem(key))||roster[0];}
    catch(e){return roster[0];}
  }
  function save(id){
    if(!byId.has(id))return;
    try{localStorage.setItem(key,id);}catch(e){/* 本地存储不可用时仍可在本页换角。 */}
  }
  return Object.freeze({
    roster,load,save,catchRange,get:id=>byId.get(id),
    get active(){return byId.get(rat.hero)||roster[0];}
  });
})();

