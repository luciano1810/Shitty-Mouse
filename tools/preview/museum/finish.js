// Contact shadows for the presentation plates. All distances are in view-space metres.
function contactPass(renderer,THREE){
 if(!renderer.capabilities.isWebGL2)return (scene,camera)=>renderer.render(scene,camera)
 const rt=new THREE.WebGLRenderTarget(2,2,{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter})
 rt.samples=Math.min(4,renderer.capabilities.maxSamples)
 rt.depthTexture=new THREE.DepthTexture(2,2,THREE.UnsignedIntType)
 const size=new THREE.Vector2(),pass=new THREE.Scene(),ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,2)
 const uniforms={
  src:{value:rt.texture},depthMap:{value:rt.depthTexture},inv:{value:new THREE.Matrix4()},
  texel:{value:new THREE.Vector2()},pixelHeight:{value:1},amount:{value:1}
 }
 const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
  depthTest:false,depthWrite:false,uniforms,
  vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
    varying vec2 st;
    uniform sampler2D src,depthMap;
    uniform mat4 inv;
    uniform vec2 texel;
    uniform float pixelHeight,amount;
    vec3 pos(vec2 uv) {
      float d=texture2D(depthMap,uv).r;
      vec4 v=inv*vec4(uv*2.-1.,d*2.-1.,1.);
      return v.xyz/v.w;
    }
    vec3 smaller(vec3 a,vec3 b){return dot(a,a)<dot(b,b)?a:b;}
    void main(){
      vec4 rgba=texture2D(src,st);
      vec3 p=pos(st);
      vec3 dx=smaller(pos(st+vec2(texel.x,0.))-p,p-pos(st-vec2(texel.x,0.)));
      vec3 dy=smaller(pos(st+vec2(0.,texel.y))-p,p-pos(st-vec2(0.,texel.y)));
      vec3 n=normalize(cross(dx,dy));
      float ao=0.;
      float span=clamp(1.09/pixelHeight,7.,72.);
      float phase=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec2 v=vec2(cos(phase),sin(phase));
      mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
      for(int i=0;i<18;i++){
        float t=(float(i)+.5)/18.;
        vec3 d=pos(st+texel*v*(1.55+t*t*span))-p;
        float r=max(.0001,length(d));
        ao+=max(0.,dot(d,n)/r-.075)*(1.-smoothstep(.05,2.1,r));
        v=turn*v;
      }
      vec3 c=rgba.rgb*max(.44,1.-ao*amount/18.);
      c=pow(max(vec3(0.),c),vec3(.454545));
      float vignette=dot(st-.5,st-.5);
      c*=1.023-.168*vignette;
      gl_FragColor=vec4(c,rgba.a);
    }`
 }))
 quad.frustumCulled=false;pass.add(quad)
 return (scene,camera,pixelHeight)=>{
  renderer.getDrawingBufferSize(size)
  if(rt.width!==size.x||rt.height!==size.y)rt.setSize(size.x,size.y)
  uniforms.inv.value.copy(camera.projectionMatrixInverse)
  uniforms.texel.value.set(1/size.x,1/size.y)
  uniforms.pixelHeight.value=pixelHeight/size.y
  uniforms.amount.value=camera.isOrthographicCamera?1.46:1.18
  renderer.setRenderTarget(rt);renderer.render(scene,camera)
  renderer.setRenderTarget(null);renderer.render(pass,ortho)
 }
}
// The sea grades towards the horizon. The surface ripples are procedural and need no images.
function waterFinish(m){
 m.customProgramCacheKey=()=> 'museumSea'
 const level=m.userData.sea={value:1}
 m.onBeforeCompile=shader=>{
  shader.uniforms.day=level
  shader.vertexShader='varying vec3 surface;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsurface=position;')
  shader.fragmentShader='uniform float day; varying vec3 surface;\n'+shader.fragmentShader.replace('#include <output_fragment>',`
   vec2 a=surface.xz;
   float offshore=smoothstep(12.,63.,a.y+.408*a.x);
   float l=sin(a.y*3.4+sin(a.x*.87+a.y*.47))*.26+sin(a.y*8.61+a.x*.41+sin(a.x*1.17))*.21;
   float r=sin(a.y*5.2+sin(a.y*3.3+a.x*1.4)+a.x*.66+l*11.);
   vec3 sea=mix(vec3(.135,.441,.412),vec3(.091,.252,.358),offshore);
   sea*=1.+.085*l+.036*r;
   vec3 moon=mix(vec3(.016,.057,.104),vec3(.009,.026,.063),offshore);
   outgoingLight=mix(moon*(1.+.15*r+.2*l),sea,day)+smoothstep(1.235,1.53,l+r)*.061;
   #include <output_fragment>`)
 }
}
// Side lighting on recessed limestone edges, traced along the actual panel joints.
function limestone(m){
 const level=m.userData.nightLevel={value:0}
 m.customProgramCacheKey=()=> 'naturalStone'
 m.onBeforeCompile=s=>{
  s.uniforms.afterDark=level
  s.vertexShader='varying vec3 localPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPoint=position;')
  s.fragmentShader='varying vec3 localPoint; uniform float afterDark;\n'+s.fragmentShader.replace('#include <output_fragment>',`
   vec3 p=localPoint;
   float speckle=fract(sin(dot(p,vec3(17.236,73.14,25.872)))*4534.84)-.5;
   float r=sin(p.x*.53+p.z*.19+p.y*4.2);
   outgoingLight*=1.+.035*speckle+.014*r;
   float d=p.y-5.24;
   float wash=exp(-.11*d*d)*(.37+.63*pow(abs(cos((p.x+.8)*.34)),6.));
   outgoingLight+=afterDark*(vec3(.204,.107,.033)*wash+vec3(.013,.018,.028));
   #include <output_fragment>`)
 }
}
