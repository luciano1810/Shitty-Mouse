// 每站一套墙板、护墙、压条和嵌饰。镜湖的两条场馆通道沿用主站的水纹。
const StationInterior=(()=>{
  const finishes={
    //              墙面       护墙       线脚       面板底色     嵌饰
    market:      ['#f3e4c6','#296155','#c69854','#144b45','flower'],
    docks:       ['#dce6e4','#44606b','#ce8951','#294955','skylight'],
    'sail-west': ['#f4f5ed','#36658c','#93dbea','#214e75','sails'],
    sail:        ['#f0ddc4','#753342','#dbac63','#572737','fan'],
    banyan:      ['#e7e2ca','#486342','#c79859','#264d43','tree'],
    harbor:      ['#d9e1e1','#455765','#edae3c','#2a4052','saw'],
    village:     ['#f3e4c9','#366158','#c8754c','#184943','arches'],
    tide:        ['#daede8','#345668','#59b8ad','#203b58','tides'],
    old:         ['#f6e9cf','#376959','#c89455','#153f39','breeze'],
    north:       ['#e5edf4','#345776','#8cd3ec','#254366','prism'],
    mirror:      ['#e5f2ea','#347973','#9adbc9','#164d57','ripple'],
    bay:         ['#f3e4cc','#2c625c','#d5a95e','#214b47','dial'],
    cape:        ['#f1efe5','#2a5766','#ba8a53','#133f58','cape'],
    central:     ['#efe6d7','#37585d','#d2a56a','#1e4049','port'],
    west:        ['#f1e0c4','#714b39','#cba363','#47332e','lattice'],
    marina:      ['#edece1','#2e6172','#cfa96c','#114958','wake'],
    airport:     ['#e8edf2','#36536b','#80ccdf','#223b56','wing']
  };
  function theme(hub){
    const id=hub.id==='central-transfer'?'central':hub.hubId||hub.id;
    const [wall,base,trim,ink,motif]=finishes[id];
    return {id,wall,base,trim,ink,motif};
  }
  // 单位面板使用局部坐标，两面都有压边。靠墙安装，不增设包围盒或门洞碰撞。
  function frieze({id,wall,base,trim,ink,motif}){
    const position=[],color=[],normal=[],index=[],tones=new Map();
    const {PI,sin,cos}=Math;
    function face(c,z,points){
      if(!tones.has(c))tones.set(c,new THREE.Color(c).convertSRGBToLinear().toArray());
      for(const d of [-1,1]){
        const start=position.length/3;
        for(const [x,y] of points){
          position.push(x/4,y,z*d);color.push(...tones.get(c));normal.push(0,0,d);
        }
        for(let j=1;j<points.length-1;j++)index.push(start,start+(d>0?j:j+1),start+(d>0?j+1:j));
      }
    }
    const rect=(c,z,x,y,w,h)=>face(c,z,[[x-w/2,y-h/2],[x+w/2,y-h/2],[x+w/2,y+h/2],[x-w/2,y+h/2]]);
    function line(c,p,w=.035,z=.31){
      for(let i=1;i<p.length;i++){
        const [a,b]=p[i-1],[x,y]=p[i],l=Math.hypot(x-a,y-b);
        if(l<.0001)continue;
        const u=(b-y)*w*.5/l,v=(x-a)*w*.5/l;
        face(c,z,[[a-u,b-v],[x-u,y-v],[x+u,y+v],[a+u,b+v]]);
      }
    }
    const series=(n,f)=>Array.from({length:n+1},(_,j)=>f(j/n));
    const arc=(x,y,r,a=0,b=2*PI)=>series(24,t=>[x+r*cos(a+t*(b-a)),y+r*sin(a+t*(b-a))]);
    const diamond=(x,y,r,c)=>face(c,.42-r*.46,[[x-r,y],[x,y-r],[x+r,y],[x,y+r]]);
    rect(ink,.03,0,0,4,1);
    for(const k of [-1,1]){
      rect(base,.09,0,k*.442,4,.105);
      rect(trim,.16,0,k*.438,4,.029);
      rect(wall,.19,k*1.952,0,.013,.74);
    }
    if(['tides','ripple','wake','cape'].includes(motif)){
      const count={tides:3,ripple:4,wake:2,cape:1}[motif];
      for(let i=0;i<count;i++){
        const wave=series(42,t=>[3.8*t-1.9,(i-(count-1)/2)*.125+.12*sin(t*PI*(count===4?5:3)+.53*i)]);
        line(i%2?wall:trim,wave,.045);
      }
      if(motif==='cape')face(wall,.25,arc(.41,.196,.107).slice(1));
      if(motif==='wake')face(wall,.25,[[-.42,.23],[.48,.23],[.32,.07],[-.28,.07]]);
    }else if(motif==='sails'||motif==='wing'){
      for(const k of [-1,1]){
        const l=motif==='wing'?1.76:1.27;
        face(k>0?wall:trim,.29,[[k*.037,-.264],[k*l,-.196],[k*(l-.23),-.112],[k*.12,.377]]);
        line(trim,[[k*.085,-.36],[k*1.77,-.32]]);
      }
    }else if(motif==='tree'){
      for(const x of [-1.28,0,1.28]){
        line(trim,[[x,-.35],[x,.23]],.052);
        for(const k of [-1,1]){
          line(trim,[[x,-.2],[x+k*.332,.135]]);
          for(const b of [-.055,.145])face(wall,.36,[[x+k*.105,b],[x+k*.294,b+.025],[x+k*.419,b+.19],[x+k*.21,b+.14]]);
        }
      }
    }else if(motif==='fan'||motif==='dial'||motif==='arches'){
      for(const x of [-1.24,0,1.24]){
        if(motif==='dial'){
          line(trim,arc(x,0,.32));
          for(let i=0;i<12;i++)line(wall,[.208,.29].map(r=>[x+r*cos(i*PI/6),r*sin(i*PI/6)]),.029);
        }else{
          line(trim,arc(x,-.237,.538,0,PI),.048);
          if(motif==='fan')for(const pt of arc(x,-.237,.48,0,PI).filter((_,i)=>!(i%3)))line(wall,[[x,-.241],pt]);
          else for(const k of [-1,0,1])line(wall,[[x+k*.256,-.314],[x+k*.256,.113-.069*Math.abs(k)]]);
        }
      }
    }else if(motif==='flower'||motif==='lattice'||motif==='breeze'){
      for(let i=-2;i<=2;i++){
        const x=i*.75;
        if(motif==='breeze'){
          rect(wall,.22,x,0,.683,.675);
          face(base,.301,arc(x,0,.276).slice(1));
          line(trim,arc(x,0,.283),.035,.36);
          for(const k of [-1,1])line(wall,[[x-.23,k*.173],[x+.23,-k*.173]],.058,.428);
        }else if(motif==='flower'){
          diamond(x,0,.351,trim);
          diamond(x,0,.302,wall);
          for(const k of [-1,1]){
            diamond(x+k*.133,0,.1,ink);diamond(x,k*.133,.1,ink);
          }
        }else{
          diamond(x,0,.351,trim);
          rect(ink,.399,x,0,.31,.31);rect(trim,.44,x,0,.177,.177);
        }
      }
    }else{
      const step=motif==='port'?.61:.92;
      for(let i=0;i<Math.floor(3.8/step);i++){
        const x=-1.839+i*step;
        const peak=motif==='saw'?.91:motif==='skylight'?.7:.5;
        line(trim,[[x,-.286],[x+step*peak,.323],[x+step,-.286]],.054);
        if(motif==='port')line(wall,[[x,.32],[x+step,-.27]]);
        if(motif==='prism'||motif==='skylight')line(wall,[[x,.23],[x+step*(1-peak),-.32],[x+step,.23]]);
      }
    }
    const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.43,metalness:.14,side:THREE.DoubleSide});
    SURFACE3.apply(material,'ceramic',true);
    return {name:'stationInlay-'+id,geometry:MeshKit.geometry({position,color,normal,index,box:true}),material};
  }
  function kit(env,hub){
    const t=theme(hub),templates=env.stationInlays??=new Map();
    if(!templates.has(t.id))templates.set(t.id,frieze(t));
    const draw=(a,b,height)=>env.segment(a,b,.029,height,'#ffffff',false,false,templates.get(t.id));
    return {...t,draw};
  }
  // 显示屏跟闸机同轴。旁边有出站绕行道时，缩短屏幕并避开连廊顶灯。
  function display(gate){
    const {side,posts,aisle}=gate;
    const width=aisle?2.57:2.9;
    const d=(posts[0]+posts.at(-1))*.5-side*(aisle?.19:.043);
    return {u:gate.u-.393,d,y:aisle?2.472:2.643,width,height:width*152/640};
  }
  return {kit,theme,display};
})();
