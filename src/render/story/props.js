const StoryProps = (() => {
  'use strict';
  // 剧情看板两面共享材质。未出现在镜头里的看板也在拆台时归还画布。
  function placard(cv){
    const map=new THREE.CanvasTexture(cv);
    map.encoding=THREE.sRGBEncoding;
    map.generateMipmaps=true;
    map._releaseCanvas=true;
    const material=new THREE.MeshBasicMaterial({map});
    function release(){
      material.removeEventListener('dispose',release);
      releaseInk(cv);
      map.dispose();
    }
    material.addEventListener('dispose',release);
    return material;
  }
  function signPainter({stripe=16,top=148,header=64,headerY=76,title=84,caption=46,ink='#fff9eb',accent='#ffd858',baseline=418,width=1024}={}){
    // 横幅、展牌、舞台背板各自按安装尺寸排字，保持方形像素和字形比例。
    return (bg,topBg,topTxt,mainTxt,subTxt)=>(w,h)=>{
      const height=Math.round(width*h/w),unit=height/512;
      const cv=inkCanvas(width,height),ctx=cv.getContext('2d');
      ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);
      ctx.fillStyle=topBg;ctx.fillRect(0,0,width,top*unit);
      ctx.fillStyle='#ffcb38';ctx.fillRect(0,top*unit,width,stripe*unit);
      ctx.textAlign='center';ctx.textBaseline='middle';
      function line(text,y,base,weight,color){
        const max=width*.915;
        let size=Math.round(base*Math.pow(unit*1024/width,.68)*width/1024);
        const font=()=>weight+' '+size+'px sans-serif';
        ctx.font=font();
        const measured=ctx.measureText(text).width;
        if(measured>max){
          size=Math.max(1,Math.floor(size*max/measured));
          ctx.font=font();
        }
        ctx.fillStyle=color;
        ctx.fillText(text,width/2,y*unit);
      }
      line(topTxt,headerY,header,900,'#fff');
      line(mainTxt,286,title,900,ink);
      line(subTxt,baseline,caption,800,accent);
      return placard(cv);
    };
  }
  // 厚边不再重复采样广告贴图，正背面分别朝外，背面文字正常阅读。
  function board(w,h,d,paint){
    const m=paint(w,h);
    const frame=new THREE.Mesh(RIG.boxG(w+.034,h+.034,d),new THREE.MeshLambertMaterial({color:0x263d49}));
    printFace(frame,w,h,0,0,d/2+.003,m,0,0);
    printFace(frame,w,h,0,0,-d/2-.003,m);
    return frame;
  }
  // 碎屑按舞台局部坐标运动。互动判定、楼层和奖励均由章节持有。
  function fragments(parent,count,w,h,d,tint,Material=THREE.MeshBasicMaterial){
    const shape=RIG.boxG(w,h,d);
    return scatterGroup(parent,count,i=>new THREE.Mesh(shape,new Material({color:tint(i)})));
  }
  function scatterGroup(parent,count,create){
    const group=new THREE.Group();
    group.visible=false;
    for(let i=0;i<count;i++)group.add(create(i));
    parent.add(group);
    return group;
  }
  function scatter(group,age,duration,pose){
    group.visible=age>=0&&age<duration;
    if(age>=0)group.play?.(age);
    if(!group.visible)return;
    const u=age/duration,lift=Math.sin(Math.min(1,u*1.3)*Math.PI);
    group.children.forEach((p,i)=>{if(p!==group.performer)pose(p,i,u,lift);});
  }
  function papers(group,age,mirror=false){
    scatter(group,age,3.5,(p,i,u,lift)=>{
      const a=i*(mirror?.34:.32);
      const r=(mirror?.5:.4)+u*((mirror?3.2:3)+(i%4)*.6);
      const h=(mirror?1.2:1.1)+lift*(mirror?1.5:1.6+(i%3)*.3)-u*1.1;
      p.position.set(Math.cos(a)*r,Math.max(.08,h),Math.sin(a)*r);
      p.rotation.set(age*4+i,age*3,age*5);
    });
  }
  function burst(group,age,step,offset,radius){
    scatter(group,age,3.4,(p,i,u,lift)=>{
      const a=i*step+offset,r=.45+u*(radius+(i%3)*.45);
      const h=1.05+lift*1.1-u*.9;
      p.position.set(Math.cos(a)*r,Math.max(.15,h),Math.sin(a)*r);
      p.rotation.set(age*3+i,age*2.2,age*3.5);
    });
  }
  // 每条线索保留原有数量、落点偏移和随机调用次序。
  function trail(name,limit,w,d,spread,offset){
    let paper;
    return (group,x,y,ground,color)=>{
      if(!group){
        group=new THREE.Group();
        group.name=name;
        R3.add(group);
      }
      if(group.children.length<limit){
        if(!paper){
          const parts=[];
          RIG.addPart(parts,RIG.boxG(w,.005,d),0xffffff);
          for(let i=0;i<5;i++){
            const len=w*(i===4?.38:.78);
            RIG.addPart(parts,RIG.boxG(len,.001,i===0?.16*d:.044*d),i?0x747e80:0xba4f3e,
              (len-.78*w)/2,.0028,(i-2)*d*.158);
          }
          paper=RIG.bake(parts);
        }
        const m=new THREE.Mesh(paper,new THREE.MeshLambertMaterial({color,vertexColors:true}));
        m.position.set(x/TILE+(Math.random()-.5)*spread,ground+offset,y/TILE+(Math.random()-.5)*spread);
        m.rotation.y=Math.random()*Math.PI;
        group.add(m);
      }
      return group;
    };
  }
  const flyer=trail('story:promoter_flyer_trail',16,.24,.17,.35,.015);
  const receipt=trail('story:ch2_breadcrumbs',72,.26,.18,.45,.016);

  // One breakable root. A moving piece gets its own pivot and baked LODs.
  // Collision and fragment sampling still use the chapter's original part list.
  let finish;
  function fixture(build,extent=1){
    finish??=SURFACE3.apply(new THREE.MeshStandardMaterial({vertexColors:true}),'mixedProp',true);
    finish.__keep=true;
    const batches=new Map();
    [206,59,0].forEach((px,lod)=>{
      let parts;
      const sheets=new Map();
      function joint(id='',x=0,y=0,z=0){
        if(!batches.has(id))batches.set(id,{pivot:new THREE.Vector3(x,y,z),levels:[]});
        if(!sheets.has(id))sheets.set(id,[]);
        parts=sheets.get(id);
      }
      joint();
      const part=(geo,c,x,y,z,kind='matte',rx=0,ry=0,rz=0)=>{
        RIG.addPart(parts,geo,c,x,y,z,rx,ry,rz);
        parts.at(-1).finish=SURFACE3.codes[kind];
      };
      const box=(c,x,y,z,w,h,d,kind,rx,ry,rz)=>part(lod?new THREE.BoxGeometry(w,h,d):
        RIG.boxG(w,h,d),c,x,y,z,kind,rx,ry,rz);
      const rod=(color,r,a,b,kind='metal')=>{
        RIG.addSeg(parts,new THREE.Vector3(...a),new THREE.Vector3(...b),r,r,color,lod?5:9);
        parts.at(-1).finish=SURFACE3.codes[kind];
      };
      build({part,box,rod,lod,joint});
      for(const [id,list] of sheets){
        if(!list.length)continue;
        const {pivot,levels}=batches.get(id);
        const geometry=RIG.bake(list);
        if(id)geometry.translate(-pivot.x,-pivot.y,-pivot.z);
        levels.push({pixels:px*(id?1:extent),geometry});
      }
    });
    let root;
    for(const [id,{pivot,levels}] of batches){
      if(!levels.length)continue;
      levels.at(-1).pixels=0;
      const g=levels[0].geometry;
      g.lods=levels;
      const mesh=new THREE.Mesh(g,finish);
      mesh.castShadow=mesh.receiveShadow=true;
      if(!id){root=mesh;continue;}
      mesh.name='stage:'+id;
      mesh.position.copy(pivot);
      mesh.rest=pivot;
      root.add(mesh);
      (root.joints??={})[id]=mesh;
    }
    return root;
  }
  function printFace(parent,w,h,x,y,z,material,pitch=0,yaw=Math.PI){
    const paper=new THREE.Mesh(new THREE.PlaneGeometry(w,h),material);
    paper.rotation.set(pitch,yaw,0);
    paper.position.set(x,y,z);
    parent.add(paper);
    return paper;
  }
  // 户内展牌按净高收口。牌面、背框、立柱和脚座都跟随所属展品隐藏。
  function stand(parent,paint,width,z){
    const top=2.73,height=.98,y=top-height/2;
    printFace(parent,width,height,0,y,z,paint(width,height),0,0);
    const frame=fixture(({box,lod})=>{
      box(0x263c44,0,y,z-.044,width+.074,height+.072,.065,'metal');
      for(const s of [-1,1]){
        const x=s*(width/2-.154);
        box(0x395363,x,.91,z-.087,.068,1.82,.069,'metal');
        if(lod<2){
          box(0x1e3035,x,.028,z-.117,.31,.056,.51,'metal');
          box(0x93a49d,x,.15,z-.115,.096,.21,.096,'metal');
          for(const dy of [-.39,.39])box(0xcdac64,s*(width/2+.019),y+dy,z-.044,.029,.043,.126,'metal');
        }
      }
    },1.56);
    frame.name='story:board-stand';
    parent.add(frame);
  }
  function dispose(group){
    if(!group)return;
    group.traverse(child=>CITYPARTS.unregisterGroup(child));
    RIG.disposeModel(group);
  }
  return {fixture,printFace,board,stand,dispose, placard, signPainter, fragments, scatterGroup, papers, burst, flyer, receipt};
})();
