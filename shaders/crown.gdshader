shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never, depth_test_disabled, cull_front, shadows_disabled;

// One world-space volume. March from the front of the plume to the first
// opaque roof, wall, street or sea surface. Never paint over nearby geometry.
uniform sampler2D depth_buffer : hint_depth_texture, repeat_disable, filter_nearest;
uniform sampler3D field : repeat_enable, filter_linear;
uniform float age = 0.0;
uniform float samples = 52.0;
uniform vec3 center;
varying vec3 world_point;

void vertex() {
	world_point = (MODEL_MATRIX * vec4(VERTEX, 1.)).xyz;
}

float cloud_noise(vec3 p) {
	return textureLod(field, p / 64.0, 0.0).r - 0.5;
}

// The larger billows carry the small ones. A second sampling direction
// breaks up the grid in the crest and the narrow vertical neck.
float curls(vec3 p) {
	float n = cloud_noise(p);
	p = vec3(p.zy, -p.x) * 2.21 + vec3(13.91, 4.07, 18.32);
	n += .5 * cloud_noise(p);
	p = vec3(p.y, -p.x, p.z) * 2.19 + vec3(7.6, 21.1, 8.6);
	n += .26 * cloud_noise(p) + .122 * cloud_noise(p * 2.28);
	return n;
}

float smooth_union(float a, float b, float k) {
	float h = max(k - abs(a - b), 0.);
	return min(a, b) - h * h * .25 / k;
}

vec3 fire(float v) {
	vec3 c = mix(vec3(.17,.016,.004), vec3(1.68,.114,.006), smoothstep(.0,.34,v));
	c = mix(c, vec3(3.85,.58,.012), smoothstep(.30,.63,v));
	c = mix(c, vec3(5.3,1.91,.135), smoothstep(.6,.88,v));
	return mix(c, vec3(7.5,4.7,1.65), smoothstep(.82,1.16,v));
}

void fragment() {
	vec3 eye = CAMERA_POSITION_WORLD - center;
	vec3 dir = normalize(world_point - CAMERA_POSITION_WORLD);
	float raw_depth = textureLod(depth_buffer, SCREEN_UV, 0.).r;
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
		raw_depth = raw_depth * 2. - 1.;
	#endif
	vec4 surface = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2. - 1., raw_depth, 1.);
	float visible_depth = length(surface.xyz) / max(.000001, abs(surface.w));

	float t = max(age, .001);
	float rise = 1. - exp(-.49*t);
	float roll = smoothstep(.54, 3.06, t);
	float slow = min(1., max(0., (t-4.)*.13));
	float expansion = 1. - exp(-5.9*t);
	float height = 6. + 79.*rise*rise + 12.*slow;
	float radius = expansion*(22.5 + 34.*rise + 5.*slow);
	float skirt = (32. + 21.*rise) * (1. - exp(-1.86*t));
	float width = max(skirt+17.,radius+14.);
	float roof = min(139.,height+radius*.66+12.);
	vec3 inv_dir = 1. / (dir + vec3(.000001));
	vec3 a = (vec3(-width,0.,-width) - eye) * inv_dir;
	vec3 b = (vec3(width,roof,width) - eye) * inv_dir;
	vec3 near_p = min(a,b), far_p = max(a,b);
	float start = max(0.,max(max(near_p.x,near_p.y),near_p.z));
	float end = min(visible_depth,min(min(far_p.x,far_p.y),far_p.z));
	if (end <= start) { discard; }
	float step_len = max(.55, (end-start) / samples);
	float hash = fract(52.982 * fract(dot(FRAGCOORD.xy, vec2(.06711,.00584))));
	float dist = start + hash*step_len;
	vec3 radiance = vec3(0.);
	float transmit = 1.;
	float flash = exp(-t*5.6);
	float cool = smoothstep(2.7, 7.8, t);
	float neck_radius = radius * mix(.28,.18,roll);
	vec3 light_dir = normalize(vec3(-.68,.84,.36));
	for (int i = 0; i < 76; i++) {
		if (dist >= end || transmit < .012) { break; }
		vec3 p = eye + dir*dist;
		dist += step_len;
		float f = clamp(p.y / height, 0., 1.);
		p.x -= f*f*(2.7*sin(t*.46) + 10.*slow);
		float r = length(p.xz);
		float dy = p.y - height;
		float rr = max(.01,radius);
		vec2 unit = p.xz / max(.01,r);
		// The rolling lip curls down around a high central dome. It
		// separates visibly from the skirt as the stem lengthens.
		float dome = length(vec2(r, (dy - rr*.061*roll)*mix(1.03,1.79,roll))) - rr*(1.-.235*roll);
		float lip = length(vec2(r - rr*.681, dy + rr*.097)) - rr*.303;
		float top = smooth_union(dome,lip+rr*(1.-roll),rr*.20);
		float throat = neck_radius*(.74+1.36*f*f*f*f+1.67*pow(1.-f,4.));
		float column = max(r-throat,p.y-height);
		float foot = length(vec2(r-skirt*.51,(p.y-1.6)*2.45))-skirt*.48;
		float shape = smooth_union(top,column,5.);
		shape = smooth_union(shape,foot,6.);
		if (shape>13.) { continue; }
		// Advection follows the rise, turns over the cap and then drops
		// down its rim. Drift in real time is deliberately never sampled.
		float in_cap = smoothstep(-.54*rr,-.26*rr,dy);
		vec3 q = p;
		q.y -= mix(t*8.,height, in_cap);
		float rot = (t*1.63+f)*roll;
		vec2 curl = vec2(r-rr*.68,dy)*.067;
		q.xz -= unit * (in_cap*4.3*sin(rot+curl.y)+min(1.,p.y*.07)*1.9);
		q.y += in_cap*5.8*cos(rot-curl.x);
		float warp = cloud_noise(q*.046 + vec3(11.,2.,t*.087));
		float noise = curls(q*.094 + warp*.68);
		float turbulent = noise+warp*.64;
		float sd = shape - turbulent*(11.6+5.2*roll);
		if (sd>2.8) { continue; }
		float density = (1.-smoothstep(-4.5,2.8,sd))*(.86+.46*turbulent);
		float tau = 1.-exp(-density*step_len*.56);
		// Smoke has warm self-lighting underneath and cool, sunlit tops.
		// The ember seams share the same flow field as the density.
		float shell = smoothstep(-6.,1.6,sd);
		float crown_light = clamp(.52 + .83*dy/rr + .24*dot(unit,light_dir.xz)
			+ .56*turbulent + .19*shell,0.,1.);
		vec3 ash = mix(vec3(.023,.012,.018),vec3(.41,.29,.225),crown_light*crown_light);
		ash += vec3(.38,.29,.25)*smoothstep(.70,1.,crown_light)*shell;
		ash = mix(ash,vec3(.101,.071,.058)+.42*ash,cool*.4);
		float belt = 1.-smoothstep(.075,.427,abs(dy/rr+.179));
		float ember = mix(.57,.077+.61*belt-.28*smoothstep(-.12,.41,dy/rr),roll);
		float throat_heat = .51 + .16*(1.-f) - .36*smoothstep(.10,.38,r/rr);
		float burn = mix(throat_heat,ember,in_cap);
		burn += .98*flash + .135*(1.-roll) - .50*cool;
		burn -= .32*smoothstep(.07,.38,r/rr)*(1.-in_cap)*roll;
		burn += 1.04*noise-.31*warp-.22*shell;
		vec3 color = mix(ash,fire(burn),smoothstep(-.075,.23,burn));
		color += vec3(.67,.112,.012)*belt*(1.-cool)*in_cap*(1.-shell);
		radiance += transmit*tau*color;
		transmit *= 1.-tau;
	}
	ALBEDO = radiance / max(1.-transmit,.001);
	ALPHA = (1.-transmit)*expansion;
}
