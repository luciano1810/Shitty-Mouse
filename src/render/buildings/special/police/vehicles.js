function policeVehicles(api){
  const {T,colors,mesh,rod,box,sides,sign}=api
  const {navy,white,silver,ink,azure}=colors
  function launch(x,z){
    const orange='#ef6632',w='#e4ece8',float='#253c4c'
    // Rescue boat on a trailer. The bow faces the road.
    const rings=[[.63, .62,2.11],[1.11,1.12,2.99],[1.22,1.12,2.98]]
    function contour([h,r,L]){
      return [[-r,h,-2.51],[r,h,-2.51],[r,h,1.12],[r*.80,h,1.99],[r*.42,h,L-.26],[0,h+.11,L],[-r*.42,h,L-.26],[-r*.8,h,1.99],[-r,h,1.12]].map(([u,v,q])=>[x+u,v,z+q])
    }
    for(let j=1;j<3;j++){
      const A=contour(rings[j-1]),B=contour(rings[j]),points=[]
      for(let i=0;i<A.length;i++){
        const n=(i+1)%A.length
        points.push(...A[i],...A[n],...B[n],...B[n],...B[i],...A[i])
        if(j===2)rod(orange,B[i],B[n],.18,10)
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));mesh(g,j===1?navy:orange)
    }
    box(w,x,1.08,z-.447,2.06,.1,4.25)
    for(const s of sides){
      box(silver,x+s*.6,.64,z,.106,.126,5.14)
      rod(float,[x+s*.85,.414,z],[x+s*1.13,.414,z],.32,14)
      rod(silver,[x+s*1.13,.414,z],[x+s*1.15,.414,z],.184,10)
      rod(ink,[x+s*.69,1.22,z-.78],[x+s*.69,2.59,z-.78],.044)
    }
    box(w,x,1.596,z+.2,1.02,1,.8)
    box('#6c9ba7',x,2.21,z+.45,1.02,.434,.11)
    box(white,x,2.589,z-.78,1.72,.098,.329)
    box(azure,x,2.723,z-.78,.32,.18,.189)
    box(ink,x,1.293,z-2.761,.502,.941,.515)
    rod(ink,[x,.79,z-2.78],[x,.414,z-2.78],.116)
    box(white,x,1.29,z+1.799,1.242,.28,.49)
    sign('海 上 救 援',x,1.747,z+.604,.893,.218,0,navy,white)
  }
  return {launch}
}
if(typeof module!=='undefined')module.exports=policeVehicles;

// 两辆车共用几何、漆面与灯罩，警号、轮组和闪灯状态分别归属各自的车辆。
function policeCruiser(){
  const {len,wid}=RoadFleet.patrol;
  const geo=RoadModels.carGeometry('patrol',len,wid,true);
  const {R,tire,track,axles}=geo.wheel;
  const rim=RoadModels.rimGeometry('steel',0),trim=RoadModels.vehicleFinish();
  function finish(kind,props){
    const m=new THREE.MeshStandardMaterial({vertexColors:true,...props});
    SURFACE3.apply(m,kind,true);
    m.tideSurface.vehicle=true;
    return m;
  }
  const paint=finish('gloss',{roughness:.29,metalness:.15});
  const glass=finish('glass',{roughness:.18,metalness:.12,transparent:true,depthWrite:false,opacity:.52});
  const lamps=new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const hardware=[],strobes=[[],[]],reverse=[];
  const dark='#172737',steel='#8797a2',h=geo.roof,z=-.246;
  const pad=(set,c,x,y,z,w,d,l,r)=>RIG.addPart(set,FORM3.bevel(w,d,l,r),c,x,y,z);
  // 灯桥两端由短脚跨接弧顶，中央是前后双面的扬声器格栅。
  pad(hardware,dark,0,h+.054,z,1.349,.039,.294,.016);
  pad(hardware,steel,0,h+.16,z,1.301,.018,.249,.008);
  pad(hardware,dark,0,h+.111,z,.305,.088,.254,.015);
  for(const s of [-1,1]){
    const active=strobes[s<0?0:1],lens=s<0?'#b61221':'#0953b5',hot=s<0?'#ff342a':'#3aaaff';
    pad(hardware,dark,s*.477,h+.003,z,.111,.081,.197,.017);
    for(let i=0;i<4;i++){
      const x=s*(.214+.126*i);
      pad(hardware,lens,x,h+.112,z,.122,.088,.253,.018);
      for(const dir of [-1,1]){
        pad(hardware,s<0?'#f43a39':'#238de6',x,h+.112,z+dir*.127,.094,.047,.008,.003);
        pad(active,hot,x,h+.112,z+dir*.132,.102,.052,.006,.002);
        pad(active,'#ffeede',x,h+.113,z+dir*.136,.072,.014,.004,.001);
      }
    }
    for(const y of [.089,.109,.129])pad(hardware,steel,0,h+y,z+s*.128,.221,.007,.008,.003);
    RIG.addPart(active,FORM3.bevel(.092,.026,.008,.003),hot,s*.22,.751,2.289,0,s*.084);
    // 后灯内的白色倒车区沿尾厢转角向外包覆。
    RIG.addPart(reverse,FORM3.bevel(.083,.033,.01,.004),'#fff9e5',s*.607,.717,-2.238,0,-s*.314);
  }
  // 前后车牌框与凹槽底面相接，后窗上方留出天线座。
  pad(hardware,dark,0,.451,2.297,.463,.139,.041,.012);
  pad(hardware,dark,0,.459,-2.284,.456,.132,.054,.012);
  pad(hardware,dark,0,h-.007,-.806,.084,.043,.126,.018);
  RIG.addSeg(hardware,new THREE.Vector3(0,h+.008,-.806),new THREE.Vector3(0,h+.172,-.864),.011,.005,dark,7);
  const fittings=RoadModels.bakeTrim(hardware),blink=strobes.map(parts=>RIG.bake(parts)),back=RIG.bake(reverse);
  return owner=>{
    const root=owner.group,kit=new TIDE_KIT.Kit(root),{number}=owner.vehiclePose;
    function add(name,g,m,shadow=true){
      const obj=new THREE.Mesh(g,m);
      obj.name=name;obj.castShadow=shadow;obj.receiveShadow=true;
      root.add(obj);
      return obj;
    }
    owner.mount=geo.mount;
    add('巡逻车身',geo.paint,paint);
    add('车舱与外饰',geo.trim,trim);
    add('车窗',geo.windshield,glass,false);
    add('组合灯',geo.lights,lamps,false);
    add('警灯桥与牌照框',fittings,trim);
    const flash=blink.map(g=>add('出警闪灯',g,lamps,false)),backup=add('倒车灯',back,lamps,false);
    for(const light of [...flash,backup]){light.userData.effect=true;light.visible=false;}
    const tires=[];
    for(const s of [-1,1]){
      for(const axle of axles){
        const wheel=add('车轮',rim,trim);
        wheel.position.set(s*track,R,axle);
        wheel.scale.set(tire,R,R);
        tires.push(wheel);
      }
      const yaw=s*Math.PI/2;
      kit.sign(s*.934,.767,.36,.746,.253,'警 察','',yaw,null,'#092b4c',null);
      kit.sign(s*.935,.457,.36,.698,.165,'POLICE','',yaw,null,'#ecf3f4',null);
      kit.sign(s*.935,.459,-.655,.384,.165,number,'',yaw,null,'#ecf3f4',null);
      kit.sign(0,s>0?.451:.459,s>0?2.32:-2.313,.427,.112,'海·'+number+'警','',s>0?0:Math.PI,'#d6e0dc','#12334a',null);
    }
    owner.animate=(c,time)=>{
      for(const tire of tires)tire.rotation.set((c?.wheelRoll||0)%(2*Math.PI),tire.position.z>0?c?.steer||0:0,0,'YXZ');
      for(let i=0;i<2;i++)flash[i].visible=!!c?.responding&&Math.floor(time*5)%2===i;
      backup.visible=c?.phase==='park';
    };
  };
}
