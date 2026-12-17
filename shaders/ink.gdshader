shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never, depth_test_disabled, cull_disabled, shadows_disabled;

uniform sampler2D depths : hint_depth_texture, repeat_disable, filter_nearest;
uniform sampler2D normal_roughness : hint_normal_roughness_texture, repeat_disable, filter_nearest;
global uniform vec4 tide_climate;

void vertex() {
	POSITION = vec4(VERTEX.xy, 1.0, 1.0);
}

vec3 decode_normal(vec3 raw) {
	vec3 n = raw * 2.0 - 1.0;
	float len2 = dot(n, n);
	return len2 > 0.00001 ? n * inversesqrt(len2) : vec3(0.0, 0.0, 1.0);
}

void fragment() {
	ivec2 d_size = textureSize(depths, 0);
	ivec2 d_lim = max(d_size - ivec2(1), ivec2(0));
	ivec2 tc_d = clamp(ivec2(SCREEN_UV * vec2(d_size)), ivec2(0), d_lim);

	// Fast 5-tap cardinal depth check first: immediately skip empty sky pixels.
	float z = texelFetch(depths, tc_d, 0).r;
	float z_px = texelFetch(depths, min(tc_d + ivec2(1, 0), d_lim), 0).r;
	float z_nx = texelFetch(depths, max(tc_d - ivec2(1, 0), ivec2(0)), 0).r;
	float z_py = texelFetch(depths, min(tc_d + ivec2(0, 1), d_lim), 0).r;
	float z_ny = texelFetch(depths, max(tc_d - ivec2(0, 1), ivec2(0)), 0).r;
	float near_z = max(z, max(max(z_px, z_nx), max(z_py, z_ny)));
	if (near_z < 0.00010) {
		discard;
	}

	// Complete the shared 3x3 depth neighborhood (only 4 extra fetches, zero duplicate reads).
	float z_pp = texelFetch(depths, clamp(tc_d + ivec2(1, 1), ivec2(0), d_lim), 0).r;
	float z_nn = texelFetch(depths, clamp(tc_d - ivec2(1, 1), ivec2(0), d_lim), 0).r;
	float z_pn = texelFetch(depths, clamp(tc_d + ivec2(1, -1), ivec2(0), d_lim), 0).r;
	float z_np = texelFetch(depths, clamp(tc_d + ivec2(-1, 1), ivec2(0), d_lim), 0).r;

	vec2 c_card = vec2(z_px + z_nx, z_py + z_ny) - 2.0 * z;
	vec2 c_diag = (vec2(z_pp + z_nn, z_pn + z_np) - 2.0 * z) * 0.85;
	float outer_d = max(max(c_card.x, c_card.y), max(c_diag.x, c_diag.y));
	float inner_d = max(max(-c_card.x, -c_card.y), max(-c_diag.x, -c_diag.y)) * 0.48;
	float lap_d = max(outer_d, inner_d);

	ivec2 nr_size = textureSize(normal_roughness, 0);
	ivec2 nr_lim = max(nr_size - ivec2(1), ivec2(0));
	ivec2 tc_n = (nr_size == d_size) ? tc_d : clamp(ivec2(SCREEN_UV * vec2(nr_size)), ivec2(0), nr_lim);

	vec3 n_c = decode_normal(texelFetch(normal_roughness, tc_n, 0).xyz);
	float grazing = clamp(1.0 / max(0.14, abs(n_c.z)), 1.0, 6.2);

	float rel_depth = lap_d / max(0.00001, near_z * grazing);
	float depth_line = smoothstep(0.020, 0.076, rel_depth);

	// 4-neighbour cardinal normal Laplacian draws crisp inner structural creases on Close/Mid
	// objects while skipping normal fetches on distant scenery and outer silhouettes.
	float near_detail = smoothstep(0.0011, 0.0040, near_z);
	float struct_line = 0.0;
	if (near_detail > 0.01 && depth_line < 0.82) {
		vec3 n_px = decode_normal(texelFetch(normal_roughness, min(tc_n + ivec2(1, 0), nr_lim), 0).xyz);
		vec3 n_nx = decode_normal(texelFetch(normal_roughness, max(tc_n - ivec2(1, 0), ivec2(0)), 0).xyz);
		vec3 n_py = decode_normal(texelFetch(normal_roughness, min(tc_n + ivec2(0, 1), nr_lim), 0).xyz);
		vec3 n_ny = decode_normal(texelFetch(normal_roughness, max(tc_n - ivec2(0, 1), ivec2(0)), 0).xyz);
		float crease_n = max(length(n_px + n_nx - 2.0 * n_c), length(n_py + n_ny - 2.0 * n_c));
		struct_line = smoothstep(0.74, 1.08, crease_n) * near_detail * 0.56;
	}

	float horizon_fade = smoothstep(0.00011, 0.00029, near_z);
	float distance_weight = smoothstep(0.00026, 0.0025, near_z);
	float silhouette_alpha = depth_line * horizon_fade * (0.35 + 0.59 * distance_weight);
	float ink_alpha = clamp(max(silhouette_alpha, struct_line), 0.0, 0.93);
	if (ink_alpha < 0.012) {
		discard;
	}

	vec3 night_ink = vec3(0.008, 0.016, 0.042);
	vec3 day_ink = vec3(0.018, 0.032, 0.056);
	vec3 room_ink = vec3(0.042, 0.024, 0.030);
	vec3 ink_col = mix(night_ink, day_ink, tide_climate.y);
	ink_col = mix(ink_col, room_ink, tide_climate.w * 0.65);

	ALBEDO = ink_col;
	ALPHA = ink_alpha;
}
