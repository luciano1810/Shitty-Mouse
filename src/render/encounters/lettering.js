const EncounterPrint=(()=>{
  // 同一奇遇重复刷出时共享平面和纹理，姿态、翻倒及显隐随当前活动。
  const prints=new Map();
  function print(parent,w,h,x,y,z,bg,ink,text,yaw=0){
    const key=[w,h,bg,ink,...[].concat(text)].join('|');
    if(!prints.has(key)){
      let material;
      if(Array.isArray(text)){
        const paint=StoryProps.signPainter({width:512,title:102,header:66,caption:56});
        material=paint(bg,ink,...text)(w,h);
      }
      else{
        const width=w<1?256:512,height=Math.round(width*h/w);
        const cv=inkCanvas(width,height),c=cv.getContext('2d');
        c.fillStyle=bg;c.fillRect(0,0,width,height);
        c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
        c.font='900 100px sans-serif';
        const size=Math.floor(Math.min(height*.71,width*89/c.measureText(text).width));
        c.font='900 '+size+'px sans-serif';
        c.fillText(text,width/2,height*.5);
        for(const u of [.025,.966])c.fillRect(width*u,height*.15,width*.009,height*.7);
        material=StoryProps.placard(cv);
      }
      prints.set(key,new THREE.Mesh(new THREE.PlaneGeometry(w,h),material));
    }
    const face=prints.get(key).clone();
    face.name='奇遇牌面 · '+(Array.isArray(text)?text[1]:text);
    face.position.set(x,y,z);face.rotation.y=yaw;
    parent.add(face);
    return face;
  }

  return print;
})();
