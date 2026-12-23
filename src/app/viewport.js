function resizeListeningArea(){
  CrowdArea.resize(innerWidth,innerHeight);
}
function resizeViewport(width,height){
  innerWidth=width;
  innerHeight=height;
  resizeListeningArea();
  if(R3.renderer)R3.resize();
}
