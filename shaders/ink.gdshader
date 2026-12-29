shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never, depth_test_disabled, cull_disabled, shadows_disabled;

uniform sampler2D depths : hint_depth_texture, repeat_disable, filter_nearest;
uniform sampler2D normal_roughness : hint_normal_roughness_texture, repeat_disable, filter_nearest;
global uniform vec4 tide_climate;

void vertex() {
	POSITION = vec4(VERTEX.xy, 1.0, 1.0);
}

vec3 decode_normal(vec3 raw) {
	return raw * 2.0 - 1.0;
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
	if (near_z <= 0.00012) {
		discard;
	}

	vec2 c_card = vec2(z_px + z_nx, z_py + z_ny) - 2.0 * z;
	float card_span = max(max(abs(z_px - z), abs(z_nx - z)), max(abs(z_py - z), abs(z_ny - z)));
	// A diagonal can only increase the maximum. When the cardinal
	// samples already saturate the silhouette, all four taps are redundant.
	float lap_d = max(max(c_card.x, c_card.y), max(-c_card.x, -c_card.y) * 0.26);
	if (card_span > near_z * 0.0018 && lap_d < near_z * 0.40) {
		float z_pp = texelFetch(depths, clamp(tc_d + ivec2(1, 1), ivec2(0), d_lim), 0).r;
		float z_nn = texelFetch(depths, clamp(tc_d - ivec2(1, 1), ivec2(0), d_lim), 0).r;
		float z_pn = texelFetch(depths, clamp(tc_d + ivec2(1, -1), ivec2(0), d_lim), 0).r;
		float z_np = texelFetch(depths, clamp(tc_d + ivec2(-1, 1), ivec2(0), d_lim), 0).r;
		vec2 c_diag = (vec2(z_pp + z_nn, z_pn + z_np) - 2.0 * z) * 0.85;
		lap_d = max(lap_d, max(max(c_diag.x, c_diag.y), max(-c_diag.x, -c_diag.y) * 0.26));
	}

	// Below this cutoff even the strongest crease contributes less than
	// .027 * .44 = .01188, below the final .012 alpha discard.
	float near_detail = smoothstep(0.0012, 0.0044, near_z);
	bool may_have_depth = lap_d >= near_z * 0.017;
	if (!may_have_depth && near_detail <= 0.027) {
		discard;
	}

	ivec2 nr_size = textureSize(normal_roughness, 0);
	ivec2 nr_lim = max(nr_size - ivec2(1), ivec2(0));
	ivec2 tc_n = (nr_size == d_size) ? tc_d : clamp(ivec2(SCREEN_UV * vec2(nr_size)), ivec2(0), nr_lim);

	// .40 exceeds .064 * 6.2 even at maximum grazing. The silhouette is
	// fully saturated and the structure pass cannot use the normal here.
	bool saturated = lap_d >= near_z * 0.40;
	vec3 n_c = vec3(0.0);
	float depth_line = 0.0;
	if (saturated) {
		depth_line = 1.0;
	} else {
		n_c = decode_normal(texelFetch(normal_roughness, tc_n, 0).xyz);
		if (may_have_depth) {
			float grazing = clamp(1.0 / max(0.16, abs(n_c.z)), 1.0, 6.2);
			float rel_depth = lap_d / max(0.00001, near_z * grazing);
			depth_line = smoothstep(0.017, 0.064, rel_depth);
		}
	}

	float horizon_fade = smoothstep(0.00012, 0.00032, near_z);
	float distance_weight = smoothstep(0.00028, 0.0026, near_z);
	float silhouette_alpha = depth_line * horizon_fade * (0.42 + 0.54 * distance_weight);
	// 4-neighbour cardinal normal Laplacian draws clean 90-degree architectural corners
	// without slicing rounded procedural characters/clothes along internal part seams.
	float struct_line = 0.0;
	// A stronger silhouette already wins the final max even for a full crease.
	if (near_detail > 0.027 && depth_line < 0.88 && silhouette_alpha < near_detail * 0.44 + 0.00001) {
		vec3 n_px = decode_normal(texelFetch(normal_roughness, min(tc_n + ivec2(1, 0), nr_lim), 0).xyz);
		vec3 n_nx = decode_normal(texelFetch(normal_roughness, max(tc_n - ivec2(1, 0), ivec2(0)), 0).xyz);
		vec3 n_py = decode_normal(texelFetch(normal_roughness, min(tc_n + ivec2(0, 1), nr_lim), 0).xyz);
		vec3 n_ny = decode_normal(texelFetch(normal_roughness, max(tc_n - ivec2(0, 1), ivec2(0)), 0).xyz);
		float crease_n = max(length(n_px + n_nx - 2.0 * n_c), length(n_py + n_ny - 2.0 * n_c));
		struct_line = smoothstep(0.84, 1.26, crease_n) * near_detail * 0.44;
	}

	float ink_alpha = clamp(max(silhouette_alpha, struct_line), 0.0, 0.94);
	if (ink_alpha < 0.012) {
		discard;
	}

	// Style A: deep vintage Tide Bay petrol-teal ink matching the editorial UI palette.
	vec3 night_ink = vec3(0.012, 0.026, 0.048);
	vec3 day_ink = vec3(0.028, 0.064, 0.078);
	vec3 room_ink = vec3(0.052, 0.034, 0.032);
	vec3 ink_col = mix(night_ink, day_ink, tide_climate.y);
	ink_col = mix(ink_col, room_ink, tide_climate.w * 0.65);

	ALBEDO = ink_col;
	ALPHA = ink_alpha;
}
