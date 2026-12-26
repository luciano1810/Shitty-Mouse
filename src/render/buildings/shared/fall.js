// 外墙可能是独立网格，也可能分散在多个实例批次。两种表示绕同一栋楼的中心转动。
function fallingShells({buildingAt,falling},{shellFor,moveShell},special){
  const pivot=new THREE.Matrix4(),tilt=new THREE.Matrix4(),axis=new THREE.Vector3(),fall=new THREE.Matrix4();
  function begin(b){
    const model=buildingAt(b.id),rows=shellFor(b.id);
    const group=model?.group||special(b);
    if(!group&&!rows)return null;
    if(model)falling(model,true);
    return {model,rows,group};
  }
  function move(view,x,z,dir,lean,drop,shake=0){
    axis.set(Math.sin(dir),0,-Math.cos(dir));
    tilt.makeRotationAxis(axis,lean);
    fall.makeTranslation(x+Math.cos(dir*3)*shake,-drop,z+Math.sin(dir*3)*shake)
      .multiply(tilt).multiply(pivot.makeTranslation(-x,0,-z));
    const {group,rows}=view;
    if(group){
      group.matrix.copy(fall);
      group.matrixWorldNeedsUpdate=true;
    }
    if(rows)moveShell(rows,fall);
  }
  function restore(view){
    if(!view)return;
    const {group,model,rows}=view;
    if(group){
      group.matrix.identity();
      group.matrixWorldNeedsUpdate=true;
    }
    if(model)falling(model,false);
    if(rows)moveShell(rows,null);
  }
  return {begin,move,restore};
}
