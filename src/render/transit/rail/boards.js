// 站台到站牌共用班次查询。只在文字改变时重画纹理。
function stationBoards({session,service,number,routeTitle,ink,arrival,visibleFromStreet}){
  const {countdown}=RailService;
  const boards=[];
  function board(st,dir,p,dx,dz,width,owner=null){
    const cv=inkCanvas(640,128);
    const texture=new THREE.CanvasTexture(cv);texture.encoding=THREE.sRGBEncoding;
    const mat=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
    const surface=new THREE.PlaneGeometry(width,width*.2);
    const faces=[];
    for(const side of [-1,1]){
      const mesh=new THREE.Mesh(surface,mat);faces.push(mesh);
      mesh.position.set(p.x+dx*.049*side,p.y,p.z+dz*.049*side);
      mesh.rotation.y=Math.atan2(dx*side,dz*side);session.env.root.add(mesh);
    }
    if(owner)owner.beforeBreak=()=>{
      for(const face of faces)face.visible=false;
      return ()=>{session.lastBoard=-1;};
    };
    boards.push({st,dir,texture,faces,owner,g:cv.getContext('2d'),text:''});
  }
  let boardCursor=0,boardPending=false,boardKey='',boardX=NaN,boardZ=NaN;
  function updateBoards(){
    const n=boards.length;
    if(!n)return;
    const rx=rat.x/TILE,rz=rat.y/TILE;
    const under=(session.active?.y??0)<-.1;
    const key=(session.active?session.active.st?.id||1:0)+':'+(under?1:0);
    const moved=!(Math.hypot(rx-boardX,rz-boardZ)<=3);
    const tick=Math.floor(session.time*4);
    if(session.lastBoard===tick && !boardPending && key===boardKey && !moved)return;
    session.lastBoard=tick;boardKey=key;
    if(moved){boardX=rx;boardZ=rz;}
    const strict=!!(Tide.strictVerify);
    const limit=strict?n:(session.active?4:2);
    let redrawn=0,pending=false,nextCursor=boardCursor%n;
    for(let i=0;i<n;i++){
      const idx=(boardCursor+i)%n,b=boards[idx];
      const dist=Math.hypot(b.st.x-rx,b.st.z-rz);
      const visible=!b.owner?.broken && !b.st._ruined && dist<49 &&
        (!b.st.underground || under);
      if(!visible){
        for(const mesh of b.faces)mesh.visible=false;
        continue;
      }
      const fp=b.faces[0].position;
      const live=!b.text || session.active || (dist<=28 && (dist<=20 || visibleFromStreet(fp.x,fp.z,fp.y,4.5)));
      if(live){
        const info=arrival(b.st,b.dir),str=countdown(info);
        if(b.text!==str){
          if(redrawn<limit){
            redrawn++;
            nextCursor=(idx+1)%n;
            b.text=str;
            const g=b.g,accent=ink(b.st,b.dir),svc=service(b.st,b.dir);
            g.fillStyle='#0c1b24';g.fillRect(0,0,640,128);
            g.fillStyle=accent;g.fillRect(0,0,9,128);
            g.font='bold 44px "PingFang SC", sans-serif';g.textBaseline='middle';
            g.fillText(svc?svc.line.code+'  '+routeTitle(svc):'请到 '+number(-b.dir)+' 站台乘车',25,65,397);
            g.textAlign='right';g.fillStyle='#ffda93';g.font='bold 46px "PingFang SC",monospace';
            g.fillText(str,613,65,170);g.textAlign='left';
            b.texture.needsUpdate=true;
          }else{
            pending=true;
          }
        }
      }
      const show=!!b.text;
      for(const mesh of b.faces)mesh.visible=show;
    }
    boardCursor=nextCursor;
    boardPending=pending;
  }
  return {board,updateBoards};
}
