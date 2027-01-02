shader_type spatial;
render_mode unshaded, fog_disabled, blend_mix, depth_draw_never, cull_disabled, shadows_disabled;

global uniform vec4 tide_climate;
global uniform vec4 tide_rain;
global uniform sampler2D tide_rain_cover : filter_nearest, repeat_disable;
global uniform vec3 tide_rain_area;
uniform vec3 travel;
uniform vec3 velocity = vec3(0.,1.,0.);
uniform bool in_cabin = false;
uniform vec3 cabin_center;
uniform vec4 cabin_x;
uniform vec4 cabin_y;
uniform vec4 cabin_z;
varying float strength;

// Test the whole streak against each local slab, including on banked roads.
bool overlaps_slab(vec3 mid, vec3 extent, vec4 axis) {
	return abs(dot(mid,axis.xyz)) <= axis.w + .045 + abs(dot(extent,axis.xyz));
}

bool below_cover(vec3 p) {
	vec2 uv = (p.xz - tide_rain_area.xy) * tide_rain_area.z;
	float height = textureLod(tide_rain_cover,uv,0.).r;
	return height > 0. && p.y <= height + .035;
}

void vertex() {
	// Interleave a denser near volume so low detail levels still see both.
	// Moving the camera only changes which copy of a drop is in range.
	float span = (INSTANCE_ID % 4 == 0) ? .45 : 1.;
	vec3 box_size = vec3(19.,12.,19.) * span;
	vec3 ahead = -INV_VIEW_MATRIX[2].xyz * (6.6 * span);
	float fall = 13. + 8. * INSTANCE_CUSTOM.w;
	vec3 advance = travel * vec3(1.,-fall,1.);
	vec3 cell = fract(INSTANCE_CUSTOM.xyz + (advance - CAMERA_POSITION_WORLD - ahead) / box_size + .5) - .5;
	vec3 point = ahead + cell * box_size;
	vec3 eye = mat3(VIEW_MATRIX) * point;
	float distance_z = -eye.z;
	vec3 stroke = velocity * vec3(-1.,fall,-1.) * (.018 + .016 * INSTANCE_CUSTOM.y);
	stroke *= min(1.,.16 * max(0.,distance_z));
	float edge = max(max(abs(cell.x),abs(cell.y)),abs(cell.z));
	strength = smoothstep(.85,2.1,distance_z) * (1.-smoothstep(.42,.5,edge));
	strength *= (.32 + .34 * INSTANCE_CUSTOM.w) * (.72 + .28 * tide_rain.x);
	// Test both ends of the wind-slanted streak, including the end nearest the ground.
	vec3 world_point = CAMERA_POSITION_WORLD + point;
	if (strength > .001 && tide_rain_area.z > 0. &&
			(below_cover(world_point) || below_cover(world_point + stroke * .5) || below_cover(world_point + stroke))) {
		strength = 0.;
	}
	if (in_cabin) {
		vec3 half_stroke = stroke * .5;
		vec3 mid = (CAMERA_POSITION_WORLD - cabin_center) + point + half_stroke;
		if (overlaps_slab(mid,half_stroke,cabin_x) && overlaps_slab(mid,half_stroke,cabin_y)
				&& overlaps_slab(mid,half_stroke,cabin_z)) {
			strength = 0.;
		}
	}
	// Extrude perpendicular to the projected fall direction. Depth testing
	// hides drops behind scenery without a second screen-space rain layer.
	vec3 tail = mat3(VIEW_MATRIX) * stroke;
	vec2 tangent = tail.xy * distance_z + eye.xy * tail.z;
	vec2 side = vec2(-tangent.y,tangent.x) * inversesqrt(max(.00001,dot(tangent,tangent)));
	float width = (1.6 + .85 * INSTANCE_CUSTOM.x) * distance_z / (VIEWPORT_SIZE.y * PROJECTION_MATRIX[1][1]);
	eye += tail * UV.y;
	eye.xy += side * (UV.x * 2.-1.) * width;
	POSITION = strength > .001 ? PROJECTION_MATRIX * vec4(eye,1.) : vec4(2.,2.,1.,1.);
}

void fragment() {
	float across = 1. - abs(UV.x * 2. - 1.);
	float along = smoothstep(0.,.09,UV.y) * (1. - UV.y);
	ALBEDO = mix(vec3(.35,.52,.78),vec3(.70,.84,.96),tide_climate.y);
	ALPHA = strength * across * along;
}
