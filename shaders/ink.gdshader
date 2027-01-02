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
	if (near_z < 0.00010) {
		discard;
	}

	vec2 c_card = vec2(z_px + z_nx, z_py + z_ny) - 2.0 * z;
	// Keep the stroke on one contour. The diagonal ring doubled thin
	// mullions and caught distant wires twice at oblique camera angles.
	float outer_d = max(c_card.x, c_card.y);
	float inner_d = max(-c_card.x, -c_card.y) * .22;
	float lap_d = max(outer_d, inner_d);

	// Since grazing >= 1.0, rel_depth <= lap_d / near_z. If both depth_line and near_detail are 0,
	// skip normal_roughness G-buffer fetches completely.
	float near_detail = smoothstep(0.0012, 0.0044, near_z);
	bool may_have_depth = lap_d >= near_z * 0.017;
	if (!may_have_depth && near_detail <= 0.01) {
		discard;
	}

	ivec2 nr_size = textureSize(normal_roughness, 0);
	ivec2 nr_lim = max(nr_size - ivec2(1), ivec2(0));
	ivec2 tc_n = (nr_size == d_size) ? tc_d : clamp(ivec2(SCREEN_UV * vec2(nr_size)), ivec2(0), nr_lim);

	vec3 n_c = decode_normal(texelFetch(normal_roughness, tc_n, 0).xyz);
	float depth_line = 0.0;
	if (may_have_depth) {
		float grazing = clamp(1.0 / max(0.16, abs(n_c.z)), 1.0, 6.2);
		float rel_depth = lap_d / max(0.00001, near_z * grazing);
		depth_line = smoothstep(0.017, 0.064, rel_depth);
	}

	// 4-neighbour cardinal normal Laplacian draws clean 90-degree architectural corners
	// without slicing rounded procedural characters/clothes along internal part seams.
	float struct_line = 0.0;
	float bevel = 0.0;
	if (near_detail > 0.01 && depth_line < 0.88) {
		vec3 n_px = decode_normal(texelFetch(normal_roughness, min(tc_n + ivec2(1, 0), nr_lim), 0).xyz);
		vec3 n_nx = decode_normal(texelFetch(normal_roughness, max(tc_n - ivec2(1, 0), ivec2(0)), 0).xyz);
		vec3 n_py = decode_normal(texelFetch(normal_roughness, min(tc_n + ivec2(0, 1), nr_lim), 0).xyz);
		vec3 n_ny = decode_normal(texelFetch(normal_roughness, max(tc_n - ivec2(0, 1), ivec2(0)), 0).xyz);
		vec3 crease_x = n_px + n_nx - 2.0 * n_c;
		vec3 crease_y = n_py + n_ny - 2.0 * n_c;
		float crease2 = max(dot(crease_x, crease_x), dot(crease_y, crease_y));
		// Both line terms vanish below their lower smoothstep thresholds.
		if (crease2 <= .78 * .78 && depth_line < .012) discard;
		float crease_n = sqrt(crease2);
		// Screen Y points down. Outward-facing normals mark a raised edge.
		float bend = n_px.x - n_nx.x + n_ny.y - n_py.y;
		bevel = smoothstep(0.38, 1.12, bend) * (1.0 - smoothstep(0.0, 0.44, depth_line));
		struct_line = smoothstep(0.78, 1.30, crease_n) * near_detail * mix(0.59, 0.32, bevel);
	}

	float horizon_fade = smoothstep(0.00012, 0.00032, near_z);
	float distance_weight = smoothstep(0.00028, 0.0026, near_z);
	float silhouette_alpha = depth_line * horizon_fade * (0.32 + 0.58 * distance_weight);
	float ink_alpha = clamp(max(silhouette_alpha, struct_line), 0.0, 0.94);
	if (ink_alpha < 0.012) {
		discard;
	}

	// Style A: deep vintage Tide Bay petrol-teal ink matching the editorial UI palette.
	vec3 night_ink = vec3(0.012, 0.026, 0.048);
	vec3 day_ink = vec3(0.012, 0.042, 0.063);
	vec3 room_ink = vec3(0.052, 0.034, 0.032);
	vec3 ink_col = mix(night_ink, day_ink, tide_climate.y);
	ink_col = mix(ink_col, room_ink, tide_climate.w * 0.65);

	vec3 edge_light = mix(vec3(.066,.12,.17), vec3(.54,.434,.29), tide_climate.y);
	ALBEDO = mix(ink_col, edge_light, bevel * .69);
	ALPHA = ink_alpha;
}
