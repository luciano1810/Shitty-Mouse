shader_type spatial;
render_mode unshaded, fog_disabled, blend_add, depth_test_disabled, depth_draw_never, cull_disabled, shadows_disabled;

// Reconstruct the visible surface. The edge climbs the actual neighbouring
// facades before they fall, even across a gap between two districts.
uniform sampler2D depth_buffer : hint_depth_texture, repeat_disable, filter_nearest;
uniform vec3 center;
uniform float radius;
uniform float flash;

void vertex() {
	POSITION = vec4(VERTEX.xy,1.,1.);
}
void fragment() {
	float depth = textureLod(depth_buffer, SCREEN_UV, 0.).r;
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
		depth = 2.*depth-1.;
	#endif
	vec4 p = INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,depth,1.);
	vec3 point = (INV_VIEW_MATRIX*vec4(p.xyz / p.w,1.)).xyz - center;
	float r = length(point.xz);
	float d = r - radius;
	float city = smoothstep(154.,219.,radius);
	float env = (1. - smoothstep(254.,307.,length(p.xyz/p.w))) * (1.-smoothstep(305.,320.,-p.z/p.w));
	float edge = 1. - smoothstep(.2,1.28,abs(d));
	float tail = 1. - smoothstep(.0,11.,abs(d+3.1));
	float trail = 1. - smoothstep(.08,.74,abs(d+7.3));
	float light = env * (1.45*edge + .37*trail + .47*tail) * (1. - smoothstep(2.,28.,point.y));
	vec3 original = vec3(3.95,1.03,.075)*light + vec3(2.9,2.43,1.41)*edge*env;
	// One crest picks out the leading wall of each lot. A softer reflection
	// reaches the upper windows an instant before the whole frame pitches.
	float wake = 1.-smoothstep(0.,18.,abs(d+5.));
	float glint = 1.-smoothstep(0.,5.,abs(d-.10*point.y));
	float street = 1.-smoothstep(1.,8.,point.y);
	vec3 incident = vec3(1.58,.68,.21)*env*
		(.68*street*edge+.18*wake+.52*glint*(1.-smoothstep(16.,107.,point.y)));
	ALBEDO = mix(original,incident,city)+vec3(2.64,1.51,.56)*flash;
	ALPHA = 1.;
}
