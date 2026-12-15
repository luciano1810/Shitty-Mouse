shader_type spatial;
render_mode unshaded, fog_disabled, blend_mix, depth_test_disabled, depth_draw_never, cull_disabled, shadows_disabled;

// The travelling camera is high enough for the far plane to cut through
// towers and viaducts. Fade only the distant end of the real depth range.
// Continue the bay sky down to the horizon, keeping nearby streets clear.
uniform sampler2D depth_buffer : hint_depth_texture, repeat_disable, filter_nearest;
uniform vec3 horizon;
uniform vec3 zenith;
uniform float daylight;
uniform float far_plane;

void vertex() {
	POSITION = vec4(VERTEX.xy,1.,1.);
}
void fragment() {
	float depth = textureLod(depth_buffer,SCREEN_UV,0.).r;
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
		depth = 2.*depth-1.;
	#endif
	vec4 p = INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,depth,1.);
	vec3 ray = mat3(INV_VIEW_MATRIX)*normalize(p.xyz);
	float dist = -p.z / max(.000001,p.w);
	float fade = smoothstep(.46,.965,dist/far_plane);
	vec3 c = mix(horizon,zenith,pow(max(ray.y,0.),.56));
	vec3 lower = mix(vec3(.086,.095,.112)*(.18+.82*daylight),horizon,.22);
	c = mix(c,lower,smoothstep(.01,.32,-ray.y));
	ALBEDO = c;
	ALPHA = fade*(1.-smoothstep(.055,.30,ray.y));
}
