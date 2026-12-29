shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, shadows_disabled;

// One draw for the nearby fires and blast fronts. All motion is driven by
// simulation time so a pause freezes the turbulence as well as the lights.
uniform sampler2D noise_field : repeat_enable, filter_linear;
varying flat vec4 state;

void vertex() {
	state = INSTANCE_CUSTOM;
	if (state.x < 0.5) {
		VERTEX = vec3(VERTEX.x, 0.0, VERTEX.y);
	} else {
		MODELVIEW_MATRIX = mat4(
			vec4(length(MODEL_MATRIX[0].xyz), 0.0, 0.0, 0.0),
			vec4(0.0, length(MODEL_MATRIX[1].xyz), 0.0, 0.0),
			vec4(0.0, 0.0, 1.0, 0.0), MODELVIEW_MATRIX[3]);
	}
}

float turbulence(vec2 p, float t) {
	vec2 q = p / 64.0;
	// The noise field has one level. Avoid implicit derivatives across
	// the branch between the transparent border and the visible flame.
	return 0.55 * textureLod(noise_field, q, 0.0).r
		+ 0.30 * textureLod(noise_field, q * 2.45 + vec2(0.012, -0.056) * t, 0.0).r
		+ 0.15 * textureLod(noise_field, q * 5.15 - vec2(0.029, 0.081) * t, 0.0).r;
}

vec3 incandescence(float h) {
	vec3 c = mix(vec3(0.46, 0.032, 0.009), vec3(2.25, 0.22, 0.012), smoothstep(0.03, 0.36, h));
	c = mix(c, vec3(3.64, 1.16, 0.06), smoothstep(0.34, 0.67, h));
	return mix(c, vec3(4.6, 3.81, 1.72), smoothstep(0.64, 0.96, h));
}

void fragment() {
	vec2 p = vec2(UV.x, 1.0 - UV.y) * 2.0 - 1.0;
	float t = state.y;
	float seed = state.z;
	float r = length(p);
	vec3 col;
	float a;
	// Turbulence is a convex mix of three normalized samples. Even at
	// maximum displacement these parts of the quads have exactly zero alpha.
	// Keep the blend and depth state, including the near-camera fade.
	bool clear_ring = state.x < 0.5 && t >= 0.0 && t <= 1.0 && (r < 0.45 || r > 1.07);
	bool clear_core = state.x >= 0.5 && state.x < 1.5 && r > 1.18;
	bool clear_soot = state.x >= 2.5 && state.x < 3.5 && r > 1.20;
	bool clear_dust = state.x > 4.5 && r > 1.27;
	if (-VERTEX.z <= 0.14 || clear_ring || clear_core || clear_soot || clear_dust) {
		col = vec3(0.0);
		a = 0.0;
	} else if (state.x < 0.5) {
		// Two sharp pressure fronts give way to a broken, dusty wake.
		float n = turbulence(p * 12.0 + seed, t);
		float d = r + (n - 0.5) * (0.025 + 0.1 * t);
		float edge = 1.0 - smoothstep(0.005, 0.042, abs(d - 0.93));
		float wake = 1.0 - smoothstep(0.06, 0.24, abs(d - 0.76));
		col = mix(vec3(1.27, 0.6, 0.24), vec3(3.82, 2.7, 1.46), edge);
		a = edge + n * wake * 0.68 + 0.32 * (1.0 - smoothstep(0.0, 0.02, abs(d - 0.72)));
	} else if (state.x < 1.5) {
		float n = turbulence(p * 4.7 + vec2(seed, -t * 6.0), t);
		float h = 1.38 - 1.28 * t - 0.74 * r + (n - 0.5) * 1.44;
		col = incandescence(h);
		a = smoothstep(0.0, 0.32, h) * (1.0 - smoothstep(0.49, 0.97, r + (0.5 - n) * 0.41));
	} else if (state.x < 2.5) {
		float y = 0.5 + p.y * 0.5;
		p.x += y * 0.18 * sin(y * 7.0 - t * 8.0 + seed);
		float n = turbulence(p * vec2(3.7, 2.2) + vec2(seed, -t * 5.9), t);
		float h = 0.96 - y * 1.04 - abs(p.x) * 0.97 + (n - 0.5) * 1.42;
		// Keep a ragged, rounded foot when multiple tongues cross the ground.
		float foot = smoothstep(0.0, 0.16, y - 0.11*p.x*p.x - 0.095*(1.0-n));
		col = incandescence(h * 0.86) * 0.79;
		a = smoothstep(-0.12, 0.26, h) * foot * 0.85
			* (1.0 - smoothstep(0.76, 1.0, max(y, abs(UV.x * 2.0 - 1.0))));
	} else if (state.x < 3.5) {
		float n = turbulence(p * 3.5 + vec2(seed, -t * 3.8), t);
		col = mix(vec3(0.026, 0.018, 0.024), vec3(0.20, 0.19, 0.21), n + p.y * 0.15);
		col += vec3(0.46, 0.093, 0.013) * (1.0 - t) * max(0.0, -p.y);
		a = (1.0 - smoothstep(0.27, 0.91, r + (0.5 - n) * 0.57)) * (0.58 + 0.49 * n);
	} else if (state.x > 4.5) {
		float n = turbulence(p*5.4+vec2(seed,-t*2.7),t);
		float body = r + (0.5-n)*0.63;
		col = mix(vec3(.081,.068,.064),vec3(.51,.396,.293),clamp(n+.21*p.y,0.,1.));
		a = (1.-smoothstep(.23,.95,body))*(.64+.36*n);
	} else {
		col = vec3(5.0, 2.45 - 1.94 * t, 0.16);
		a = 1.0 - smoothstep(0.15, 1.0, r);
	}
	ALBEDO = col;
	// Avoid a full-screen flash when a nearby fireball passes the lens.
	ALPHA = clamp(a * state.w, 0.0, 1.0) * smoothstep(0.14, 1.45, -VERTEX.z);
}
