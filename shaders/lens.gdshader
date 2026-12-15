shader_type canvas_item;
render_mode unshaded;
uniform sampler2D scene_tex : hint_screen_texture, repeat_disable, filter_linear;
uniform vec4 heat;
uniform float speed;
uniform float opacity;
void fragment(){
    vec2 uv=SCREEN_UV;
    vec2 d=uv-heat.xy;
    float k=(1.-smoothstep(.01,max(.03,heat.z),length(d)))*heat.w;
    uv.x+=.003*k*sin(uv.y*275.+TIME*16.)+.001*k*sin(uv.y*127.+TIME*23.);
    uv.y+=.0016*k*sin(uv.x*170.-TIME*19.);
    vec2 v=uv-vec2(.5,.55);
    vec2 drag=v*speed*smoothstep(.17,.62,length(v))*.014;
    vec3 c=texture(scene_tex,uv).rgb*.45+texture(scene_tex,uv-drag).rgb*.35+texture(scene_tex,uv-2.*drag).rgb*.2;
    COLOR=vec4(c,opacity);
}
