// 沿用行人的关节、衣物材质与双臂 IK。以床面为局部零点，+Z 指向脚端。
function medicalPose(look,S,rig){
  const {root,pose,legs,upper,headPivot,arms,handPivot,lidPivot,lidMesh,jawPivot,
    EYE_Y,gaze,clothMat,blob,gripRoot,phoneMesh}=rig;
  const {addPart,meshOf,V3}=RIG;
  const {rise}=HumanMotion;
  const {care,duty}=look;
  const op=care==='surgery',scan=care==='scan',er=care==='emergency';
  let sheet,tool;
  if(duty==='patient'&&!scan&&!er){
    // 被沿、折边和足端连续放样。避开枕头、输液侧的床栏与手术台托板。
    const rows=op?[
      [-.558,.243,.097,0,.172],[-.528,.291,.133,0,.158],[-.462,.339,.134,0,.15],
      [-.411,.36,.129,0,.142],[-.25,.397,.135,0,.139],[-.168,.402,.123,0,.14],
      [.054,.402,.134,0,.131],[.191,.399,.139,0,.133],[.322,.379,.115,0,.125],
      [.504,.366,.105,0,.127],[.613,.356,.145,0,.155],[.714,.352,.137,0,.148],
      [.79,.34,.101,0,.115],[.814,.295,.063,0,.076]
    ]:[
      [-.394,.256,.105,0,.162],[-.355,.303,.124,0,.156],[-.286,.345,.135,0,.149],
      [-.249,.362,.117,0,.14],[-.206,.375,.134,0,.143],[-.068,.386,.13,0,.135],
      [.075,.39,.116,0,.135],[.227,.393,.131,0,.131],[.39,.38,.118,0,.129],
      [.574,.369,.107,0,.121],[.737,.351,.143,0,.148],[.831,.334,.142,0,.151],
      [.918,.311,.083,0,.092],[.944,.286,.048,0,.057]
    ];
    const g=FORM3.loft('z',rows,24,.58,(i,x,y,j)=>{
      const light=.98+.055*Math.cos(j*3.2+.61*i)+.046*y-.26*(i===3);
      return i<=2?[light*1.22,light*1.08,light*1.05]:[light,light,light];
    });
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i),side=Math.abs(x);
      // 两侧自然下垂，足背和膝部之间留出衣褶。
      p.setY(i,y-(op?.12:.095)*rise(side,.197,.405)+.011*Math.sin(43*x+7*z)*rise(y,.09,.27));
    }
    g.computeVertexNormals();
    const parts=[];
    addPart(parts,g,op?'#48a5a0':'#96cbd0');
    sheet=meshOf(parts,clothMat);sheet.name=op?'hospital:drape':'hospital:quilt';
    root.add(sheet);
  }
  const instrument=duty==='surgeon';
  if(instrument||duty==='assist'){
    const parts=[];
    if(instrument){
      for(const s of [-1,1]){
        addPart(parts,FORM3.tube([new V3(s*.019,.043,-.021),new V3(s*.014,.011,0),
          new V3(s*.006,-.061,.039),new V3(s*.002,-.093,.052)],.0045,7),'#c1dbdf');
        addPart(parts,RIG.torusG(.013,.003,6,12),'#90aeb8',s*.019,.053,-.024,-.36);
      }
    }else{
      addPart(parts,FORM3.cushion(.109,.029,.085),'#fbfbf0',0,-.025,.021);
      addPart(parts,FORM3.cushion(.103,.018,.07),'#dceeea',.006,-.041,.027,0,.19);
    }
    tool=meshOf(parts,clothMat);tool.name=instrument?'hospital:forceps':'hospital:gauze';
    tool.position.set(0,-.3,.07);arms[1].elbow.add(tool);
  }
  function rest(a,j,time){
    const k=j.leaving||0,breathe=Math.sin(time*1.63)*.006,up=rise(k,0,.55),stand=rise(k,.6,1);
    const pitch=-Math.PI*.5*(1-up),hip=.117+.723*stand;
    pose.rotation.set(pitch,0,0);
    pose.position.set(0,hip-.84*Math.cos(pitch),-.84*Math.sin(pitch)-(op?.145:0)*(1-up));
    pose.scale.y=1;
    upper.position.set(0,.84,0);
    upper.rotation.set(((op?.114:er?.195:scan?0:.026)+breathe)*(1-up)+.16*up*(1-stand),0,0);
    const awake=!j.asleep||up>.25;
    headPivot.rotation.set(.042+.011*Math.sin(time*.83),awake?-.35*(a.gazeOffset||0)+.085*Math.sin(time*.55):0,0);
    if(!awake){
      lidMesh.visible=true;lidMesh.scale.y=1;lidPivot.position.y=EYE_Y;
      jawPivot.rotation.x=0;gaze(0,0,0,0,1);
    }
    for(let i=0;i<2;i++){
      const leg=legs[i],s=arms[i].s;
      leg.pivot.position.set(leg.x,.84,0);
      leg.pivot.rotation.set(-Math.PI*.5*(1-stand)-pitch-.054*(1-stand),0,0);
      leg.knee.rotation.set(.104*(1-stand),0,0);
      leg.ankle.rotation.set(.22*(1-stand),s*.09*(1-stand),0);
      arms[i].pivot.position.y=.502;
      if(op&&up<1)gripRoot(i,s*.706,.018,-.422,1-up,true);
      else if(up<1)gripRoot(i,s*.227,.085,-.014,1-up,true);
      if(up>0)gripRoot(i,s*.273,hip+.021,.154,up,false);
    }
    if(sheet){
      const fold=rise(k,0,.28);
      sheet.visible=fold<1;
      sheet.scale.set(1,1+breathe*2-.91*fold,1-.98*fold);
      sheet.position.z=.79*fold;
    }
    blob.visible=false;
  }
  function work(a,j,time){
    const rounds=j.type==='rounds',cycle=time*(instrument?2.68:1.76);
    const press=.5+.5*Math.sin(cycle),lift=rise(Math.cos(time*1.25),.55,1);
    const bend=(rounds?.33:instrument?.42:.36)+.027*press-.052*lift;
    pose.position.set(0,0,0);pose.rotation.set(0,0,0);
    upper.position.set(0,.836,0);upper.rotation.set(bend,0,0);
    headPivot.rotation.set(.45+.066*press,-.114*lift+.027*Math.cos(cycle),0);
    for(let i=0;i<2;i++){
      const s=arms[i].s;
      let x=s*(.094+.013*Math.sin(cycle+s)),y,z;
      if(rounds){
        y=j.patient.post.height+(i?.313:.27)+.042*press;
        z=i?.664-.076*lift:.54;
      }else if(instrument){
        y=(i?1.45:1.395)+.027*press+.025*lift;
        z=(i?.726:.673)+.018*Math.sin(cycle+.7)-.03*lift;
      }else{
        y=(i?1.411:1.397)+.016*press+.054*lift;
        z=(i?.639:.59)+.041*press-.066*lift;
      }
      gripRoot(i,x/S,y/S,z/S,1,true);
    }
    handPivot.rotation.x=instrument?-.77:-.35;
    if(tool){
      tool.visible=true;
      tool.quaternion.copy(upper.quaternion).multiply(arms[1].pivot.quaternion)
        .multiply(arms[1].elbow.quaternion).invert();
      tool.rotateY(.17*Math.sin(cycle));
    }
  }
  return (a,now)=>{
    const j=a.post;
    if(tool)tool.visible=false;
    if(sheet)sheet.visible=false;
    if(!j?.care||a.dead||a.launched)return;
    const time=now+(a.seed%111)*.17;
    if(j.type==='patient')rest(a,j,time);
    else if(HospitalCare.attending(a))work(a,j,time);
    else if(j.type==='prepare'&&op&&a.state==='walk'&&!a.walkSpeed){
      // 待台时低头整理手套，不对着空床重复操作。
      const check=rise(Math.cos(time*.83),-.45,.51);
      headPivot.rotation.x=.15+.31*check;
      for(let i=0;i<2;i++)gripRoot(i,arms[i].s*(.144-.095*check),
        1.06+.088*check+.024*Math.sin(time*2.74+i),.32+.01*i,1,false);
    }
    else return;
    handPivot.visible=true;phoneMesh.visible=false;
  };
}

