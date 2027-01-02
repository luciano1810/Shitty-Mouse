shader_type sky;

// The visible dome reads the live per-frame values from global uniforms.
// The radiance cubemap reads the material copies, which the stage refreshes
// only when the sky has changed perceptibly. Godot rebuilds the reflection
// cubemap whenever a material uniform changes, so this keeps the per-pixel
// background exact while skipping redundant cubemap rebuilds.
uniform vec3 horizon;
uniform vec3 zenith;
uniform vec3 sun_dir;
uniform vec4 climate;
uniform float phase;
global uniform vec3 tide_sky_horizon;
global uniform vec3 tide_sky_zenith;
global uniform vec3 tide_sky_sun;
global uniform vec4 tide_sky_climate;
global uniform float tide_sky_phase;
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
    vec3 horizon_c=AT_CUBEMAP_PASS?horizon:tide_sky_horizon;
    vec3 zenith_c=AT_CUBEMAP_PASS?zenith:tide_sky_zenith;
    vec3 sun_c=AT_CUBEMAP_PASS?sun_dir:tide_sky_sun;
    vec4 climate_c=AT_CUBEMAP_PASS?climate:tide_sky_climate;
    float phase_c=AT_CUBEMAP_PASS?phase:tide_sky_phase;
    vec3 dir=EYEDIR;
    float altitude=max(.0,dir.y);
    vec3 c=mix(horizon_c,zenith_c,pow(altitude,.44));
    if(dir.y<0.)c=mix(horizon_c,vec3(.086,.095,.112)*(.18+.82*climate_c.x),smoothstep(.0,.27,-dir.y));
    // Keep the large cloud shapes and solar aureole in specular reflections.
    // Only the visible sky needs the fine cirrus, discs and stars.
    vec2 uv=dir.xz/(.09+altitude)*2.12+phase_c*vec2(.006,.002);
    float layer=clouds(uv);
    float cover=.57*layer+.27*clouds(uv*2.23+.1);
    if(!AT_CUBEMAP_PASS){
        cover+=.11*clouds(uv*5.28)+.05*clouds(uv*12.7);
    }else{
        cover+=.08;
    }
    // Soft-edged masses with a bright lip and a blue-grey underside.
    // Denser blue at low elevations in clear air, fading to the existing
    // horizon colour at the sea line and to the weather palette under cloud.
    float air=climate_c.x*(1.-climate_c.y)*smoothstep(.01,.33,altitude);
    c*=mix(vec3(1.),vec3(.14,.55,.96),air);
    // A lower bank of cumulus faces the observer instead of stretching into
    // a flat ceiling. Its volume is shaded across the projected light axis.
    vec2 billow=dir.xz*vec2(7.2,6.3)+dir.y*vec2(-6.8,5.2)+phase_c*vec2(.005,.001);
    float bank=clouds(billow)+.24*clouds(billow*2.91+7.31);
    float height_gate=smoothstep(.002,.052,altitude)*(1.-smoothstep(.085,.36,altitude));
    float sides=clouds(billow*5.4+bank*.89);
    float mound=(bank*.68+.193+.129*(sides-.5))*height_gate;
    float lift=max(cover-.019+.067*(sides-.5),mound)+climate_c.y*.43;
    // Break the rims with smaller billows while keeping a broad, shaded base.
    float detail_cloud=(sides-.5)*.065;
    lift+=detail_cloud*smoothstep(.04,.27,altitude);
    // Broad silhouettes with a denser shadow shelf and two quieter
    // cel bands. Reuse the same billow samples in reflections.
    float k=smoothstep(.511,.565,lift)*smoothstep(.034,.17,altitude);
    float solar=max(0.,dot(dir,sun_c));
    float lunar=max(0.,dot(dir,-sun_c));
    float low=1.-smoothstep(.02,.43,sun_c.y);
    vec3 sunlight=mix(vec3(1.,.91,.77),vec3(1.,.47,.16),low);
    float forward_glow=pow(solar,6.)*.35+pow(solar,57.)*.74+pow(solar,256.)*1.33;
    c*=mix(vec3(1.),vec3(.75,1.01,1.19),climate_c.x*(1.-climate_c.y));
    float city_air=climate_c.z*(1.-smoothstep(.012,.29,altitude))*(.48+.58*bank);
    vec3 glow=vec3(.066,.025,.014)*city_air;
    c+=glow;
    // Zero cloud coverage leaves only the sky, city air and solar halo.
    if(k>0.){
        vec3 vapour=mix(horizon_c*1.25+vec3(.035),horizon_c*.61,climate_c.y);
        // Sample towards the sun on the same cloud layer for a directional silver
        // lining. The sky and reflection cubemap share the large light/shade break.
        float upsun=clouds(uv+sun_c.xz*.28);
        float face_sun=layer-upsun;
        if(mound>cover-.027){
            face_sun=bank-.115-clouds(billow+sun_c.xz*.37);
        }
        float lip=smoothstep(-.04,.22,face_sun)*(1.-smoothstep(.62,.79,lift));
        float underside=smoothstep(.573,.714,lift+.12*(upsun-.5));
        float side_light=smoothstep(.01,.32,face_sun+.14*(sides-.5));
        vapour*=mix(vec3(1.08,1.13,1.17),vec3(.228,.458,.764),max(underside,.56*(1.-side_light)));
        vapour+=sunlight*side_light*climate_c.x*(1.-climate_c.y)*vec3(.23,.16,.076);
        float lining=(1.-smoothstep(.546,.604,lift))*smoothstep(.49,.55,lift)*side_light;
        vapour*=mix(vec3(.81,.91,1.06),vec3(1.18,1.10,.997),smoothstep(.43,.54,side_light));
        vapour+=sunlight*climate_c.x*(.024+1.26*lip+.63*lining)*(1.-.79*climate_c.y);
        vapour+=sunlight*forward_glow*climate_c.x*(1.-.74*climate_c.y);
        // Warm spill below low cloud at night, fading to a cooler upper sky.
        vapour+=glow*(.61+.53*underside);
        vapour+=sunlight*lining*low*climate_c.x*(1.-climate_c.y)*.63;
        c=mix(c,vapour,k*.95);
    }
    c+=sunlight*forward_glow*climate_c.x*(1.-k);
    if(!AT_CUBEMAP_PASS){
        c+=sunlight*4.4*smoothstep(.99963,.99972,solar)*(1.-.99*k)*climate_c.x;
        if(climate_c.z>0. && k<1.){
            c+=vec3(.66,.79,1.)*(pow(lunar,102.)*.065+1.55*smoothstep(.99988,.99994,lunar))*(1.-k)*climate_c.z;
            vec2 coord=vec2(atan(dir.z,dir.x),asin(dir.y))*277.;
            float magnitude=smoothstep(.995,1.,hash(floor(coord)));
            float stars=magnitude*(1.-smoothstep(.036,.17+.21*magnitude,length(fract(coord)-.5)));
            c+=vec3(.92,.96,1.)*stars*climate_c.z*(1.-k)*smoothstep(.01,.25,altitude);
        }
    }
    COLOR=c+vec3(.67,.83,1.)*climate_c.w;
}
