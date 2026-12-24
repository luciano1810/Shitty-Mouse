// 外墙可能是独立网格，也可能分散在多个实例批次。两种表示绕同一栋楼的中心转动。
function fallingShells({buildingAt},{shellFor,moveShell}){
  const pivot=new THREE.Matrix4(),tilt=new THREE.Matrix4(),axis=new THREE.Vector3(),fall=new THREE.Matrix4();
  function begin(id){
    const model=buildingAt(id),rows=shellFor(id);
    if(!model&&!rows)return null;
    if(model)model.collapsing=true;
    return {model,rows};
  }
  function move(view,x,z,dir,lean,drop,shake=0){
    axis.set(Math.sin(dir),0,-Math.cos(dir));
    tilt.makeRotationAxis(axis,lean);
    fall.makeTranslation(x+Math.cos(dir*3)*shake,-drop,z+Math.sin(dir*3)*shake)
      .multiply(tilt).multiply(pivot.makeTranslation(-x,0,-z));
    const {model,rows}=view;
    if(model){
      model.group.matrix.copy(fall);
      model.group.matrixWorldNeedsUpdate=true;
    }
    if(rows)moveShell(rows,fall);
  }
  function restore(view){
    if(!view)return;
    const {model,rows}=view;
    if(model){
      model.group.matrix.identity();
      model.group.matrixWorldNeedsUpdate=true;
      model.collapsing=false;
    }
    if(rows)moveShell(rows,null);
  }
  return {begin,move,restore};
}
