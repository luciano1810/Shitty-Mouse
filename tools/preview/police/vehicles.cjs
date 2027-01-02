// 离线建筑沙盘只导出静态体块，不依赖游戏车流、表面和动画系统。
const api=require('./kit.cjs')
const {T,mesh,frame,round,pi,sides,sign}=api
const {blue,white,silver,ink,glow,azure,ruby,coal,navy}=api.colors
function car(x,z,a,id,y=.11){
  const {p,b,r,t}=frame(x,y,z,a)
  const shell=(c,h,v,w,l,d,s)=>round(c,...p(0,h,v),w,l,d,s,a)
  const tire='#1b2632',window='#294759'
  shell(tire,.411,0,1.84,.28,4.62,.28)
  shell(white,.734,0,1.92,.549,4.66,.31)
  shell(blue,.606,0,1.947,.212,4.64,.288)
  shell(white,.998,-.07,1.865,.148,4.29,.296)
  // Continuous sloping windscreen, wrapped roof and quarter lights.
  const profile=[[-1.74,1.03],[-1.35,1.635],[.52,1.635],[1.28,1.03]]
  const g=new T.ExtrudeGeometry(new T.Shape(profile.map(([v,h])=>new T.Vector2(-v,h))),{depth:1.71,bevelEnabled:false})
  mesh(g.translate(0,0,-.855).rotateY(pi/2),window,x,y,z,a)
  shell(white,1.654,-.424,1.758,.096,2.01,.16)
  for(const s of sides){
    for(const v of [-1.43,1.408]){
      r(tire,[s*.76,.385,v],[s*1.015,.385,v],.382,16)
      r(silver,[s*1.018,.385,v],[s*1.034,.385,v],.246,14)
      r(coal,[s*1.036,.385,v],[s*1.05,.385,v],.129,9)
    }
    for(const i of [0,1,2]){
      const [v,h]=profile[i],u=i===1?-.32:v
      r(white,[s*.862,1.038,i===1?u:i===0?-1.73:1.266],[s*.862,1.64,i===1?u:i===0?-1.33:.52],.045)
    }
    b(ink,.971*s,1.16,.838,.26,.106,.185)
    b(ink,.968*s,.916,-.01,.03,.048,.216)
    b(glow,s*.626,.857,2.311,.379,.145,.04)
    b(ruby,s*.625,.871,-2.309,.382,.17,.042)
    b(s===1?azure:ruby,s*.378,1.804,-.264,.512,.134,.266)
    sign('警 察',...p(.984*s,.864,.416),.789,.259,a+s*pi/2,white,ink)
  }
  b(ink,0,.8,2.336,.82,.251,.035)
  b(silver,0,.806,2.36,.732,.04,.02)
  b(ink,0,1.733,-.264,1.336,.069,.321)
  b(white,0,1.796,-.264,.238,.134,.27)
  t('海 · '+id+' 警',0,.529,2.349,.522,.137,white,navy)
  sign('POLICE',...p(0,.824,-2.345),.67,.145,a+pi,navy,white)
}
module.exports={...require('../../../src/render/buildings/special/police/vehicles.js')(api),car}
