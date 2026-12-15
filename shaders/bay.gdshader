shader_type sky;

uniform vec3 horizon;
uniform vec3 zenith;
uniform vec3 sun_dir;
uniform vec4 climate;
uniform float phase;
float hash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
}
float clouds(vec2 p){
    vec2 a=floor(p),v=fract(p);
    v=v*v*(3.-2.*v);
    return mix(mix(hash(a),hash(a+vec2(1.,0.)),v.x),mix(hash(a+vec2(0.,1.)),hash(a+1.),v.x),v.y);
}
void sky(){
    vec3 dir=EYEDIR;
    float altitude=max(.0,dir.y);
    vec3 c=mix(horizon,zenith,pow(altitude,.56));
    if(dir.y<0.)c=mix(horizon,vec3(.086,.095,.112)*(.18+.82*climate.x),smoothstep(.0,.27,-dir.y));
    // Keep the large cloud shapes and solar aureole in specular reflections.
    // Only the visible sky needs the fine cirrus, discs and stars.
    vec2 uv=dir.xz/(.09+altitude)*2.12+phase*vec2(.006,.002);
    float layer=clouds(uv);
    float cover=.57*layer+.27*clouds(uv*2.23+.1);
    if(!AT_CUBEMAP_PASS){
        cover+=.11*clouds(uv*5.28)+.05*clouds(uv*12.7);
    }else{
        cover+=.08;
    }
    // Soft-edged masses with a bright lip and a blue-grey underside.
    float lift=cover+climate.y*.43;
    float k=smoothstep(.565,.63,lift)*smoothstep(.02,.18,altitude);
    float solar=max(0.,dot(dir,sun_dir));
    float lunar=max(0.,dot(dir,-sun_dir));
    float low=1.-smoothstep(.02,.43,sun_dir.y);
    vec3 sunlight=mix(vec3(1.,.91,.77),vec3(1.,.47,.16),low);
    float forward_glow=pow(solar,10.)*.17+pow(solar,106.)*.68;
    vec3 vapour=mix(horizon*1.25+vec3(.035),horizon*.61,climate.y);
    vapour*=mix(1.21,.78,smoothstep(.675,.73,lift));
    vapour+=vec3(.12,.078,.043)*climate.x*(1.-smoothstep(.625,.68,lift));
    c*=mix(vec3(1.),vec3(.83,1.06,1.12),climate.x*(1.-climate.y));
    vapour+=sunlight*forward_glow*climate.x*(1.-.74*climate.y);
    c=mix(c,vapour,k*.95);
    c+=sunlight*forward_glow*climate.x*(1.-k);
    if(!AT_CUBEMAP_PASS){
        c+=sunlight*4.4*smoothstep(.99963,.99972,solar)*(1.-.99*k)*climate.x;
        c+=vec3(.66,.79,1.)*(pow(lunar,102.)*.065+1.55*smoothstep(.99988,.99994,lunar))*(1.-k)*climate.z;
        vec2 coord=vec2(atan(dir.z,dir.x),asin(dir.y))*277.;
        float stars=step(.997,hash(floor(coord)))*(1.-smoothstep(.07,.33,length(fract(coord)-.5)));
        c+=vec3(.92,.96,1.)*stars*climate.z*(1.-k)*smoothstep(.01,.25,altitude);
    }
    COLOR=c+vec3(.67,.83,1.)*climate.w;
}
