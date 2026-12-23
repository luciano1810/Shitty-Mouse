function applyReplacements(){
  CB3.setReplaced(Tide.replacedBuildings);
  CBAY.setReplaced(Tide.replacedBuildings);
}

// 编辑器镜头沿屏幕中心射线查询建筑和街区。退出时不留检查相机。
function editorCamera(pose){
  if(!pose){
    Tide.editorPreview=false;
    Tide.inspectionCamera=null;
    Tide.editorHover=null;
    return;
  }
  if(!G3.booted)Tide.resetRound();
  if(!G3.started){G3.start();Tide.beginRun();}
  if(G.inBuilding)CITYGAME.leaveBuilding();
  G3.paused=true;
  Tide.editorPreview=true;
  const cam=Tide.inspectionCamera||new THREE.PerspectiveCamera(60,16/9,.1,2000);
  cam.position.set(pose[0],pose[1],pose[2]);
  cam.quaternion.set(pose[3],pose[4],pose[5],pose[6]);
  cam.fov=pose[7]||65;
  cam.aspect=pose[8]||16/9;
  cam.near=Math.max(.05,pose[9]||.1);
  cam.far=Math.max(1200,pose[10]||1600);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  Tide.inspectionCamera=cam;
  const fwd=new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion);
  let gx=cam.position.x,gz=cam.position.z;
  if(fwd.y<-.02&&cam.position.y>0){
    const tHit=Math.min(1800,cam.position.y/-fwd.y);
    gx=cam.position.x+fwd.x*tHit;
    gz=cam.position.z+fwd.z*tHit;
  }
  const b=CITY3D.buildingAt(gx,gz);
  const dist=CITY3D.districtAt(gx,gz);
  Tide.editorHover={
    ground:[Math.round(gx*10)/10,Math.round(gz*10)/10],
    building_id:b?b.id:'',
    building_name:b?(b.name||b.kind||''):'',
    building_box:b?[b.x0,b.y0,b.w??(b.x1-b.x0+1),b.d??(b.y1-b.y0+1),b.floors?b.floors.length:1]:null,
    district:dist?(dist.name||dist.id||''):''
  };
  Tide.redraw=true;
}
