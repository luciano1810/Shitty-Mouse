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
  function signPainter({stripe=16,top=148,header=64,headerY=76,title=84,caption=46,ink='#fff9eb',accent='#ffd858',baseline=418}={}){
    return (bg,topBg,topTxt,mainTxt,subTxt)=>{
      const cv=inkCanvas(1024,512);
      const ctx=cv.getContext('2d');
      ctx.fillStyle=bg;ctx.fillRect(0,0,1024,512);
      ctx.fillStyle=topBg;ctx.fillRect(0,0,1024,top);
      ctx.fillStyle='#ffcb38';ctx.fillRect(0,top,1024,stripe);
      ctx.fillStyle='#ffffff';ctx.font='900 '+header+'px sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(topTxt,512,headerY);
      ctx.fillStyle=ink;ctx.font='900 '+title+'px sans-serif';ctx.fillText(mainTxt,512,286);
      ctx.fillStyle=accent;ctx.font='800 '+caption+'px sans-serif';ctx.fillText(subTxt,512,baseline);
      return placard(cv);
    };
  }
  // 碎屑按舞台局部坐标运动。互动判定、楼层和奖励均由章节持有。
  function fragments(parent,count,w,h,d,tint,Material=THREE.MeshBasicMaterial){
    const group=new THREE.Group();
    group.visible=false;
    const shape=RIG.boxG(w,h,d);
    for(let i=0;i<count;i++)group.add(new THREE.Mesh(shape,new Material({color:tint(i)})));
    parent.add(group);
    return group;
  }
  function scatter(group,age,duration,pose){
    group.visible=age>=0&&age<duration;
    if(!group.visible)return;
    const u=age/duration,lift=Math.sin(Math.min(1,u*1.3)*Math.PI);
    group.children.forEach((p,i)=>pose(p,i,u,lift));
  }
  function papers(group,age,{mainX,mainZ},mirror=false){
    scatter(group,age,3.5,(p,i,u,lift)=>{
      const a=i*(mirror?.34:.32);
      const r=(mirror?.5:.4)+u*((mirror?3.2:3)+(i%4)*.6);
      const h=(mirror?1.2:1.1)+lift*(mirror?1.5:1.6+(i%3)*.3)-u*1.1;
      p.position.set(mainX+Math.cos(a)*r,Math.max(.08,h),mainZ+Math.sin(a)*r);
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
    return (group,x,y,ground,color)=>{
      if(!group){
        group=new THREE.Group();
        group.name=name;
        R3.add(group);
      }
      if(group.children.length<limit){
        const m=new THREE.Mesh(RIG.boxG(w,.005,d),new THREE.MeshLambertMaterial({color}));
        m.position.set(x/TILE+(Math.random()-.5)*spread,ground+offset,y/TILE+(Math.random()-.5)*spread);
        m.rotation.y=Math.random()*Math.PI;
        group.add(m);
      }
      return group;
    };
  }
  const flyer=trail('story:promoter_flyer_trail',16,.24,.17,.35,.015);
  const receipt=trail('story:ch2_breadcrumbs',72,.26,.18,.45,.016);

  function dispose(group){
    if(!group)return;
    group.traverse(child=>CITYPARTS.unregisterGroup(child));
    RIG.disposeModel(group);
  }
  return {dispose, placard, signPainter, fragments, papers, burst, flyer, receipt};
})();
