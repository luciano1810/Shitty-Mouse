// 近景模型与原配方共用关节位置和绒毛。触地点、尾根和五官仍由原骨架控制。
const RatCoat=(()=>{
  const {clamp,rand,addPart,meshOf,matFur}=RIG;
  const {loft}=FORM3,S=Math.sin;
  // 蓝灰头巾花枝鼠：柔润蓝灰头巾披肩 + 奶白圆滚身躯，鼻吻浅银绒毛、粉嫩花瓣耳与小粉爪。
  const hoodHex='#5f6878',deepHex='#485161',whiteHex='#eaecef';
  const rgb=c=>RIG.colorOf(c).toArray();
  const hoodCol=rgb(hoodHex),hoodDeep=rgb(deepHex),light=rgb(whiteHex);
  const bellyTint=rgb('#cfd4dc');
  const sat=v=>clamp(v,0,1);
  const tint=(a,b,w,k=1)=>a.map((v,i)=>(v+(b[i]-v)*sat(w))*k);

  function classic(){
    const muzzleSilver=rgb('#bfc3cb'),head=[];
    const bell=(a,r)=>Math.exp(-((a/r)**2));
    const body=[];
    // 更圆润饱满的梨形身躯：宽臀软腹、厚实肩颈无缝衔接圆润头颅。
    const rows=[
      [-.226,.014,.016,0,.090],[-.220,.045,.048,0,.093],[-.207,.068,.070,0,.100],
      [-.188,.086,.086,0,.107],[-.160,.100,.098,0,.112],[-.124,.106,.102,0,.115],
      [-.088,.105,.100,0,.116],[-.048,.100,.096,0,.114],[-.012,.095,.092,0,.112],
      [.020,.091,.090,0,.112],[.050,.089,.088,0,.113],[.074,.087,.087,0,.115],
      [.094,.086,.086,0,.117],[.114,.084,.085,0,.119],[.134,.081,.083,0,.121],
      [.154,.076,.078,0,.123],[.174,.065,.067,0,.124],[.192,.044,.046,0,.125]
    ];
    addPart(body,RIG.trunk(rows,56,1,(i,x,y,j)=>{
      const grain=(rand(i*73+j*97+1)-.5)*.024;
      // 柔和圆滑的蓝灰头巾披肩（胸前微垂如小斗篷，背脊收出柔顺的蓝灰短背纹）。
      const shoulder=sat((i-10.0-.52*y+.82*bell(y+.18,.58))*1.8);
      const stripe=sat((.40+.05*S(i*1.0)+.14*bell(i-6.4,1.9)-Math.abs(x+.04*S(i*.5)))*2.4)
        *sat(y*2.8)*sat((i-3.2)*1.4);
      const hood=Math.max(stripe,shoulder*sat((y+.72)*4.5));
      const base=tint(light,bellyTint,sat((-y-.18)*1.1));
      const grey=tint(hoodCol,hoodDeep,sat(y*.55+.20));
      return tint(base,grey,hood,.98+grain+y*.028);
    },.42),'#ffffff');
    const bodyMesh=meshOf(body,matFur());
    // 圆润乖巧的花枝鼠脸颊：后颅与脸颊饱满蓬松，吻端柔和收拢出浅银白小胡须垫。
    const mask=loft('z',[
      [-.028,.066,.064,0,.002],[-.002,.079,.075,0,.006],[.026,.087,.081,0,.009],
      [.054,.090,.082,0,.011],[.080,.088,.078,0,.011],[.100,.082,.072,0,.009],
      [.116,.073,.064,0,.007],[.131,.064,.056,0,.004],[.145,.056,.048,0,.001],
      [.158,.049,.042,0,-.002],[.170,.043,.036,0,-.004],[.181,.036,.030,0,-.005],
      [.190,.028,.023,0,-.004],[.196,.019,.016,0,-.003],[.199,.011,.010,0,-.002]
    ],56,1,(i,x,y,j)=>{
      const grain=(rand(j*39+61*i+3)-.5)*.022;
      const crown=tint(hoodCol,hoodDeep,sat(y*.65+.15)*sat((10-i)*.15));
      // 吻端与胡须垫逐渐过渡为浅银白绒毛，衔接粉嫩小鼻尖。
      const snoutMix=sat((i-9.2)/4.5)*sat(.92-y*.55);
      const face=tint(crown,muzzleSilver,.82*snoutMix);
      const chin=sat((-.68-y+.08*S(i*.5))*4.2)+sat((i-11.8)/2.8)*sat((-y+.08)*2.0)*.55;
      return tint(face,light,chin,.98+grain+.035*y);
    });
    const p=mask.attributes.position;
    for(let i=0;i<p.count;i++){
      let x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const cheek=bell(z-.162,.026)*bell(y+.012,.024);
      const jowl=bell(z-.065,.046)*bell(y+.016,.036);
      const socket=bell(z-.115,.020)*bell(y-.028,.018);
      p.setXYZ(i,x*(1+.13*cheek+.07*jowl-.055*socket),y-.0018*cheek,z);
    }
    mask.computeVertexNormals();
    FORM3.spherize(mask,.30,.025);
    addPart(head,mask,'#ffffff');
    const headMesh=meshOf(head,matFur());
    return {bodyMesh,headMesh};
  }
  function mount(pose,headPivot){
    const {bodyMesh,headMesh}=Tide.prefs.classicModels?classic():{
      bodyMesh:FancyRatModels.mesh('hoodedCoat'),headMesh:FancyRatModels.mesh('blueMask')
    };
    bodyMesh.name='rat:coat';
    headMesh.name='rat:face';
    SURFACE3.coat(bodyMesh,.0034,3400);
    SURFACE3.coat(headMesh,.0028,2200);
    pose.add(bodyMesh,headPivot);
    headPivot.add(headMesh);
    return bodyMesh;
  }
  return {mount,sat,tint,rgb,whiteHex,hoodCol,hoodDeep,light,bellyTint};
})();
