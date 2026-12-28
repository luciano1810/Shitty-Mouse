shader_type spatial;
render_mode unshaded, fog_disabled, blend_mix, depth_test_disabled, depth_draw_never, cull_disabled, shadows_disabled;

// The travelling shot and playable observation decks share the sky dome.
uniform sampler2D depth_buffer : hint_depth_texture, repeat_disable, filter_nearest;
global uniform vec3 tide_sky_horizon;
global uniform vec3 tide_sky_zenith;
global uniform vec4 tide_sky_climate;
uniform float far_plane;
uniform float aerial;
uniform bool cinematic;

void vertex() {
	POSITION = vec4(VERTEX.xy,1.,1.);
}
void fragment() {
	float depth = textureLod(depth_buffer,SCREEN_UV,0.).r;
	bool sky = depth <= 0.;
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
		depth = 2.*depth-1.;
	#endif
	vec4 p = INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,depth,1.);
	vec3 ray = mat3(INV_VIEW_MATRIX)*normalize(p.xyz);
	vec3 c = mix(tide_sky_horizon,tide_sky_zenith,pow(max(ray.y,0.),.56));
	vec3 lower = vec3(.086,.095,.112)*(.18+.82*tide_sky_climate.x);
	float fade;
	if (cinematic) {
		fade = smoothstep(.46,.965,-p.z / (p.w*far_plane));
		c = mix(c,mix(lower,tide_sky_horizon,.22),smoothstep(.01,.32,-ray.y));
	} else {
		// Radial distance keeps the haze on a block constant while panning.
		float dist = length(p.xyz)/max(.000001,p.w);
		fade = smoothstep(.60,.96,dist/far_plane);
		fade = mix(fade,1.,.38*aerial*smoothstep(155.,1300.,dist));
		c = mix(c,lower,smoothstep(.0,.27,-ray.y));
		c *= mix(vec3(1.),vec3(.83,1.06,1.12),tide_sky_climate.x*(1.-tide_sky_climate.y));
		c += vec3(.67,.83,1.)*tide_sky_climate.w;
		if (sky) fade = 0.;
	}
	ALBEDO = c;
	ALPHA = fade*(1.-smoothstep(.055,.30,ray.y));
}
