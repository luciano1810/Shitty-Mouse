// 站台到站牌共用班次查询。只在文字改变时重画纹理。
function stationBoards({session,service,number,routeTitle,ink,arrival,visibleFromStreet}){
  const {countdown}=RailService;
  const boards=[];
  function board(st,dir,p,dx,dz,width,owner=null,hall=false){
    const height=hall?152:128;
    const cv=inkCanvas(640,height);
    const texture=new THREE.CanvasTexture(cv);texture.encoding=THREE.sRGBEncoding;
    const mat=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
    const surface=new THREE.PlaneGeometry(width,width*height/640);
    const faces=[];
    for(const side of hall?[-1]:[-1,1]){
      const mesh=new THREE.Mesh(surface,mat);faces.push(mesh);
      mesh.name='station:'+st.id+':'+(hall?'departure':'arrival')+':'+dir;
      mesh.visible=false;
      mesh.position.set(p.x+dx*.049*side,p.y,p.z+dz*.049*side);
      mesh.rotation.y=Math.atan2(dx*side,dz*side);session.env.root.add(mesh);
    }
    if(owner)owner.beforeBreak=()=>{
      for(const face of faces)face.visible=false;
      return ()=>{session.lastBoard=-1;};
    };
    boards.push({st,dir,texture,faces,owner,hall,height,g:cv.getContext('2d'),text:''});
  }
  let boardCursor=0,boardPending=false,boardKey='',boardX=NaN,boardZ=NaN;
  function updateBoards(){
    const n=boards.length;
    if(!n)return;
    const eye=Tide.inspectionCamera?.position;
    const rx=eye?.x??rat.x/TILE,rz=eye?.z??rat.y/TILE;
    const under=(eye?.y??session.active?.y??0)<-.1;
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
            g.fillStyle='#0c1b24';g.fillRect(0,0,640,b.height);
            g.fillStyle=accent;g.fillRect(0,0,9,b.height);
            g.textBaseline='middle';g.textAlign='left';
            if(b.hall&&svc){
              g.fillRect(28,17,67,54);
              g.fillStyle='#102832';g.font='bold 44px sans-serif';g.textAlign='center';
              g.fillText(svc.line.code,61,44,61);
              g.fillStyle='#fff7de';g.font='bold 46px "PingFang SC",sans-serif';g.textAlign='left';
              g.fillText(number(b.dir)+' 站台  ↓',118,44,290);
              g.font='bold 39px "PingFang SC",sans-serif';
              g.fillText(routeTitle(svc),29,111,391);
            }else{
              g.font='bold 44px "PingFang SC",sans-serif';
              g.fillText(svc?svc.line.code+'  '+routeTitle(svc):'请到 '+number(-b.dir)+' 站台乘车',25,65,svc?397:582);
            }
            if(svc){
              g.textAlign='right';g.fillStyle='#ffda93';g.font='bold 46px "PingFang SC",monospace';
              g.fillText(str,613,b.height/2,170);
            }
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
