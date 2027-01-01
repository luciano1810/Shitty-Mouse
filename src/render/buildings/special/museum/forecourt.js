function museumForecourt(api,design){
 const {T,P,cos,layer,box,cyl,rod,slab,ball,disk,gem,plant,figure,sign,rand}=api
 const footprint=design.boundary.map(([x,z])=>[x-design.cx,z-design.cz]),relocatedArt=design.art
 layer('forecourt')
 slab('#e1d8c7',footprint,.095,.095)
 for(let j=-25;j<=26;j++){
  const z2=j<=-10?7.49:j>=10?4.49:10.49
  box('#c0b7a6',j,.097,(z2-7.48)/2,.016,.005,z2+7.48)
 }
 for(let j=-7;j<=10;j++){
  const x1=j<=7?-25.99:-9.99,x2=j<=4?26.99:9.99
  box('#c0b7a6',(x1+x2)/2,.098,j,x2-x1,.005,.017)
 }
 // A small sculpture at each corner replaces the four narrow art strips between the old shops.
 for(const [i,[x,z]] of relocatedArt.entries()){
  disk(P.sand,x,.391,z,.64,.64,.292)
  for(let k=0;k<3;k++){
   meshRing(x+.083*k,.833+.235*k,z,.386-.036*k,i*.93+.38*k,k===1?P.copper:P.sea)
  }
 }
 function meshRing(x,y,z,r,a,c){api.mesh(new T.TorusGeometry(r,.072,7,21).rotateX(.27),c,x,y,z,a)}
 // Recessed northern display removes the original road conflict at the entrance.
 const fx=design.pedestal[0]-design.cx,fz=design.pedestal[1]-design.cz
 if(!api.playable)museumPedestal(api,fx,fz)
 for(const [x,z,span] of design.beds){
  disk(P.wood,x,.48,z,span,.78,.39);disk(P.sand,x,.523,z,span+.07,.84,.063)
  disk(P.pine,x,.534,z,span-.43,.64,.044)
  for(let i=-1;i<=1;i++)plant(x+i*span*.57,.5,z,.71+rand()*.6)
 }
 for(const [i,[x,z,a]] of [[-.9,-6.56,.24],[.61,-5.73,2.7],[-8.64,-6.69,1.27],[-8.84,-5.92,1.92],[6.98,-6.15,-1.76],[7.99,-6.4,-.65],[20,-6.72,1.4],[-12.99,-6.24,1.4]].entries())figure(x,.1,z,a,[P.sea,P.chalk,P.rust,P.gold,P.ink][i%5],i===3?.66:1)
 for(const [x,z] of design.lamps){
  cyl(P.bronze,x,.444,z,.087,.694);cyl(P.light,x,.77,z,.089,.083)
  cyl(P.ink,x,.124,z,.118,.054);cyl(P.copper,x,.716,z,.094,.027)
  cyl(P.bronze,x,.815,z,.098,.019)
 }
}
function museumPedestal({playable,P,cos,disk,ball,rod,cyl,gem,sign},fx,fz){
 disk(P.wood,fx,.41,fz,1.47,.73,.32);disk(P.ink,fx,.51,fz,1.48,.733,.11)
 disk(P.stone,fx,.57,fz,1.37,.67,.063)
 for(let j=-5;j<=4;j++){
  const x=fx+j*.151,y=1.12+.126*cos(j*.43)
  ball(P.ivory,x,y,fz,.083,.073,.079)
  for(const a of [-1,1])if(Math.abs(j)<4)rod(P.sand,[x,y,fz],[x-.082,y-.34,fz+a*.19],.029)
 }
 for(const a of [-1,1])cyl(P.bronze,fx+a*.48,.855,fz,.024,.6)
 gem(P.ivory,fx+.89,1.17,fz,.238,.192,.17)
 sign(playable?'脊椎动物 · 骨架复原模型':'白垩纪 · 巨鼠化石',fx,.346,fz-.745,1.59,.252)
}
// 奇遇系统挂载的实物持有碰撞、破坏和限时标牌。前庭没有第二份静态副本。
function fossilPlinth(){
 const group=new THREE.Group(),{Kit,frame}=TIDE_KIT,kit=new Kit(group,0);
 kit.matrix.makeTranslation(0,-.1,0);
 const api=museumTools(THREE,{
  mesh:(g,c,x,y,z,yaw)=>kit.piece(g,frame(x,y,z,yaw),parseInt(c.slice(1),16),'matte'),
  sign:(text,x,y,z,w,h,yaw,bg,fg)=>kit.sign(x,y,z,w,h,text,'',yaw,bg,fg,null)
 });
 museumPedestal(api,0,0);
 return kit.finish();
}
if(typeof module!=='undefined')module.exports=museumForecourt;
