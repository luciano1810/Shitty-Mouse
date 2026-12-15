shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never, depth_test_disabled, cull_disabled, shadows_disabled;

uniform sampler2D depths : hint_depth_texture, repeat_disable, filter_nearest;
global uniform vec4 tide_climate;

void vertex() {
	POSITION=vec4(VERTEX.xy,1.,1.);
}

void fragment() {
	// On Forward+ the closest object has the largest reverse-Z value.
	// Draw just outside it. Opposite samples reject slopes on tiled floors.
	vec2 dx=vec2(1./VIEWPORT_SIZE.x,0.);
	vec2 dy=vec2(0.,1./VIEWPORT_SIZE.y);
	float z=texture(depths,SCREEN_UV).r;
	vec2 a=vec2(texture(depths,SCREEN_UV+dx).r,texture(depths,SCREEN_UV+dy).r);
	vec2 b=vec2(texture(depths,SCREEN_UV-dx).r,texture(depths,SCREEN_UV-dy).r);
	vec2 crease=a+b-2.*z;
	float near_z=max(max(a.x,b.x),max(a.y,b.y));
	float line=smoothstep(.024,.12,max(crease.x,crease.y)/max(.00001,near_z));
	float distance_weight=smoothstep(.0004,.0028,near_z);
	ALBEDO=mix(vec3(.007,.011,.031),vec3(.012,.039,.036),tide_climate.y);
	ALPHA=line*(.15+.43*distance_weight);
}
