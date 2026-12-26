// One perimeter, cut twice by the same curved public street.
// Ground and upper fins are set out on the bowl's 208-bay perimeter.
module.exports=({city,layer,box,cyl,rod,patch,sign,outline,person})=>{
 const pine='#143d42',teal='#266269',glass='#427780',gold='#c79254',flame='#f18945',ivory='#efe8d6',light='#ffdd97',metal='#527573'
 const rd=city.roads.find(r=>r.id==='st-m5').points
 const centre=z=>{
  const t=z+437.5
  for(let i=1;i<rd.length;i++){
   const a=rd[i-1],b=rd[i]
   if((t-a.z)*(t-b.z)<=0&&a.z!==b.z)return a.x+(b.x-a.x)*(t-a.z)/(b.z-a.z)-623
  }
  throw Error('Road chainage not found at '+z)
 }
 // At the oblique north portal 4.70 m measured perpendicular to the road
 // projects to a larger half-width on the elevation.
 const width=z=>4.7*Math.hypot(1,(centre(z+.06)-centre(z-.06))/.12)
 const at=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f),N=outline.length
 const signs=[[-21,16.97,0,10.3,'西  ·  主场入口'],[-35.93,0,-Math.PI/2,8.3,'训练馆'],[35.93,-3,Math.PI/2,9.3,'东  ·  镜湖站  B04']]
 // Interior finishes follow both kerbs. The station stair and lift remain open.
 layer('floor')
 for(let i=0;i<168;i++){
  const a=i*.2-16.8,b=a+.2,z=a+.1,R=6.54,d=Math.max(0,Math.abs(z)-10.21)
  const w=29.25+Math.sqrt(Math.max(0,R*R-d*d))
  function run(u,v,c){if(v-u>.01)box(c,(u+v)*.5,.11,z,v-u,.04,.201)}
  run(-w,centre(z)-width(z),'#d9d1b8')
  run(centre(z)+width(z),z>-.9&&z<5.7?27.49:w,'#e5dac3')
  if(z>-.9&&z<5.7)run(32.51,w,'#e5dac3')
 }
 for(let j=0;j<N;j++){
  const a=outline[j].side,b=outline[(j+1)%N].side
  const [x,_,z]=at(a(-.30,0),b(-.30,0),.5)
  if(Math.abs(z)>16&&Math.abs(x-centre(z))<width(z)+.39)continue
  if(z>16&&Math.abs(x+21)<3.7||x<-35&&Math.abs(z)<2.1||x>35&&(Math.abs(z+3)<2.6||Math.abs(z-9.5)<1.2)||z< -16&&Math.abs(x+21)<2.5)continue
  rod(pine,a(-.28,.24),b(-.28,.24),.155,5)
 }
 layer('facade')
 for(let j=0;j<N;j++){
  const a=outline[j].side,b=outline[(j+1)%N].side,[x,_,z]=at(a(-.3,0),b(-.3,0),.5)
  const pass=Math.abs(z)>16&&Math.abs(x-centre(z))<width(z)+.39
  if(pass)continue
  const entrance=z>16&&Math.abs(x+21)<3.7||x<-35&&Math.abs(z)<2.1||x>35&&(Math.abs(z+3)<2.6||Math.abs(z-9.5)<1.2)||z< -16&&Math.abs(x+21)<2.5
  const pane=(d,y,Y,c)=>patch(c,a(d,y),b(d,y),b(d,Y),a(d,Y))
  const sill=entrance?3.26:.12
  if(!entrance){
   pane(-.50,.03,.57,pine)
   pane(-.51,.57,3.25,j%5===1?'#5c9196':glass)
   pane(-.44,.54,.62,gold)
  }else pane(-.47,3.16,3.51,pine)
  pane(-.5,3.25,5.89,j%5===1?'#386575':teal)
  pane(-.4,3.17,3.3,pine);pane(-.36,5.6,6.41,pine)
  rod(pine,a(-.43,sill),a(-.43,5.92),.062,5)
  rod(ivory,a(-.34,5.88),b(-.34,5.88),.082,7)
  if(j%3===0&&!entrance){
   const A=a(-.18,.12),B=a(.08,6.14)
   rod(ivory,A,B,.175,8);rod(gold,a(-.01,.14),a(.25,6.13),.045,5)
  }
 }
 for(const [x,z,angle,w,text] of signs){
  const out=Math.sin(angle),front=Math.cos(angle)
  box(pine,x,3.83,z,w,.98,.43,angle)
  sign(text,x+.227*out,3.83,z+.227*front,w-.22,.84,angle,pine,ivory)
  box(gold,x+.13*out,3.29,z+.13*front,w+.55,.13,.89,angle)
 }
 // The road-facing lobby walls follow the street. Open each side behind the bus stops.
 layer('streetwalls')
 const sides=[-1,1],L=16.74
 for(const s of sides){
  const pt=(z,y,d=4.7)=>[centre(z)+s*d*width(z)/4.7,y,z]
  for(let i=0;i<34;i++){
   const a=-L+i*2*L/34,b=a+2*L/34
   const band=(y,h,d,c)=>patch(c,pt(a,y,d),pt(b,y,d),pt(b,h,d),pt(a,h,d))
   const door=s<0?a>=-1.03&&a<2.94:a>=-4.99&&a<-.01
   if(!door){band(.06,.54,4.75,pine);band(.54,3.3,4.75,i%3?'#427682':'#598e92')}
   band(3.3,5.54,4.75,teal);band(3.3,3.51,4.68,ivory)
   rod(pine,pt(a,door?3.3:.09),pt(a,5.45),.071)
   if(i%3===0)rod(light,pt(a,5.33,2.72),pt(b,5.33,2.72),.064)
  }
  // Return one flared pier at both mouths. The opening grows to 5.46 m above the lanes.
  for(const z of [-L,L])for(let i=0;i<16;i++){
   const q=j=>{const t=j/16*Math.PI/2;return pt(z,3.58+1.87*Math.sin(t),2.65+2.05*Math.cos(t))}
   const a=q(i),b=q(i+1)
   patch(teal,a,b,[b[0],6.26,z],[a[0],6.26,z])
   rod(ivory,a,b,.127);rod(flame,[a[0],a[1]+.18,z+Math.sign(z)*.12],[b[0],b[1]+.18,z+Math.sign(z)*.12],.07)
  }
 }
 for(const z of [-L,L]){
  const x=centre(z),s=Math.sign(z)
  box(teal,x,5.86,z,5.35*width(z)/4.7,.81,.22)
  box(ivory,x,5.45,z,5.3*width(z)/4.7,.16,.34);box(flame,x,5.63,z+s*.13,5.3*width(z)/4.7,.14,.12)
  for(let k of sides)box(ivory,x+(width(z)+.18)*k,1.86,z,.26,3.6,.3)
 }

 layer('gallery')
 for(let j=0;j<N;j++){
  const a=outline[j].side,b=outline[(j+1)%N].side
  const panel=(c,d,y,t)=>patch(c,a(d,y),b(d,y),b(d,t),a(d,t))
  panel(pine,-.05,5.95,6.43);panel(gold,.01,6.34,6.47)
  panel(j%5===0?'#497579':'#315961',-.56,6.41,9.71)
  panel(teal,-.22,6.44,6.87);panel(pine,-.26,9.37,9.8)
  rod(metal,a(-.45,6.4),a(-.45,9.55),.061)
  if(j%3===0){
   const u=a(.08,6.15),v=a(.19,10.57)
   rod(ivory,u,v,.17,7)
   rod(gold,a(.25,6.19),a(.36,10.57),.046,5)
  }
 }

 // Public viewing bench and club exhibition wall inside the lake hall.
 layer('lobby')
 box(pine,29.65,1.71,-13.56,6.43,3.25,.46)
 sign('镜湖主场   /   赛季展廊',29.65,2.71,-13.315,5.92,.85,0,pine,ivory)
 for(let i=0;i<5;i++){
  box(i%2?gold:ivory,27.25+i*1.2,1.32,-13.30,.88,1.43,.14)
  box(i%2?teal:flame,27.25+i*1.2,1.43,-13.20,.66,.75,.09)
 }
 for(let i=0;i<4;i++)person(25.7+i*.69,.14,-9.55,3.03,i%2?flame:teal)
 for(let i=0;i<2;i++){
  const x=21.28+i*2.52
  box(gold,x,.55,12.41,2.21,.14,.59);for(const k of sides)box(metal,x+k*.81,.35,12.41,.075,.49,.54)
 }
}
