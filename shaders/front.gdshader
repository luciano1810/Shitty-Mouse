shader_type spatial;
render_mode unshaded, fog_disabled, blend_add, depth_test_disabled, depth_draw_never, cull_disabled, shadows_disabled;

// Reconstruct the visible surface. The edge climbs the actual neighbouring
// facades before they fall, even across a gap between two districts.
// Local tactical blasts pass scale < 1 and strength <= 1 for a tight 3D ring.
uniform sampler2D depth_buffer : hint_depth_texture, repeat_disable, filter_nearest;
uniform vec3 center;
uniform float radius;
uniform float flash;
uniform float scale = 1.0;
uniform float strength = 1.0;

void vertex() {
	POSITION = vec4(VERTEX.xy,1.,1.);
}
vec3 shock_color(vec4 p, vec3 point) {
	float s = max(.18, scale);
	float r = length(point.xz);
	// Local flashes extend at most 17*s. Beyond this bound all three
	// pressure bands are also zero, and the city-wide mix is still off.
	if (scale < .9 && radius >= 0. && radius < 153. && r > radius + 18.*s) {
		return vec3(0.);
	}
	float d = r - radius;
	float city = smoothstep(154.,219.,radius);
	float env = (1. - smoothstep(254.,307.,length(p.xyz/p.w))) * (1.-smoothstep(305.,320.,-p.z/p.w));
	float edge = 1. - smoothstep(.14*s,1.28*s,abs(d));
	float tail = 1. - smoothstep(.0,11.*s,abs(d+3.1*s));
	float trail = 1. - smoothstep(.06*s,.74*s,abs(d+7.3*s));
	float light = env * (1.45*edge + .37*trail + .47*tail) * (1. - smoothstep(2.*s,28.*s,abs(point.y)));
	vec3 original = vec3(3.95,1.03,.075)*light + vec3(2.9,2.43,1.41)*edge*env*(1.-smoothstep(3.*s,24.*s,abs(point.y)));
	// One crest picks out the leading wall of each lot. A softer reflection
	// reaches the upper windows an instant before the whole frame pitches.
	float wake = 1.-smoothstep(0.,18.*s,abs(d+5.*s));
	float glint = 1.-smoothstep(0.,5.*s,abs(d-.10*point.y));
	float street = 1.-smoothstep(1.*s,8.*s,abs(point.y));
	vec3 incident = vec3(1.58,.68,.21)*env*
		(.68*street*edge+.18*wake+.52*glint*(1.-smoothstep(16.*s,107.*s,abs(point.y))));
	// Street blasts illuminate nearby ground and fuselage, leaving sky and
	// distant scenery legible. The city-wide event uses its own exposure.
	float glow = flash;
	if (scale < .9) {
		float falloff = 1. - smoothstep(1.2*s, 17.*s, length(point));
		glow *= env * falloff * .34;
	}
	return (mix(original,incident,city)+vec3(2.64,1.51,.56)*glow)*strength;
}

void fragment() {
	float depth = textureLod(depth_buffer, SCREEN_UV, 0.).r;
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
		depth = 2.*depth-1.;
	#endif
	vec4 p = INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,depth,1.);
	vec3 point = (INV_VIEW_MATRIX*vec4(p.xyz / p.w,1.)).xyz - center;
	ALBEDO = shock_color(p, point);
	ALPHA = 1.;
}
