shader_type spatial;
render_mode unshaded, fog_disabled, blend_mix, depth_test_disabled, depth_draw_never, cull_disabled, shadows_disabled;

// The travelling shot and playable observation decks share the sky dome.
uniform sampler2D depth_buffer : hint_depth_texture, repeat_disable, filter_nearest;
global uniform vec3 tide_sky_horizon;
global uniform vec3 tide_sky_zenith;
global uniform vec4 tide_sky_climate;
global uniform vec3 tide_sky_sun;
global uniform vec4 tide_rain;
uniform float far_plane;
uniform float aerial;
uniform bool cinematic;
uniform float mist = 0.;
uniform float sun_haze = 0.;
uniform float weather_range = 0.;

void vertex() {
	POSITION = vec4(VERTEX.xy,1.,1.);
}

// Average an exponential height profile along the visible ray. The short
// clear interval keeps the animal and nearby kerbs readable at street level.
float mist_opacity(vec3 origin, vec3 ray, float dist) {
	float path = min(dist,180.);
	float from_y = max(origin.y,0.) * .085;
	float to_y = max(origin.y + ray.y * path,0.) * .085;
	float delta = abs(to_y - from_y);
	float column = exp(-min(from_y,to_y));
	if (delta > .001) column *= (1.-exp(-delta)) / delta;

	// Slow, world-anchored banks. Their contrast falls as the path length
	// increases, so the horizon has no bands or moving billboard edges.
	vec2 q = origin.xz + ray.xz * (path * .44) - vec2(.15,.024) * tide_rain.z;
	float banks = sin(dot(q,vec2(.23,.089)) + .7*sin(q.y*.21)) * sin(dot(q,vec2(-.06,.32)));
	float density = .043 * column * (1. + .26*banks*exp(-path*.023)) + .0014;
	float optical_depth = max(path - 2.2,0.) * smoothstep(2.2,7.,path) * density;
	return mist * (1. - exp(-optical_depth));
}

void fragment() {
	float depth = textureLod(depth_buffer,SCREEN_UV,0.).r;
	bool sky = depth <= 0.;
	#if CURRENT_RENDERER == RENDERER_COMPATIBILITY
		depth = 2.*depth-1.;
	#endif
	vec4 p = INV_PROJECTION_MATRIX*vec4(SCREEN_UV*2.-1.,depth,1.);
	vec3 ray = mat3(INV_VIEW_MATRIX)*normalize(p.xyz);
	vec3 c = mix(tide_sky_horizon,tide_sky_zenith,pow(max(ray.y,0.),.56));
	vec3 lower = vec3(.086,.095,.112)*(.18+.82*tide_sky_climate.x);
	float fade;
	float dist = length(p.xyz)/max(.000001,p.w);
	if (cinematic) {
		fade = smoothstep(.46,.965,-p.z / (p.w*far_plane));
		c = mix(c,mix(lower,tide_sky_horizon,.22),smoothstep(.01,.32,-ray.y));
	} else {
		// Radial distance keeps the haze on a block constant while panning.
		fade = smoothstep(.60,.96,dist/far_plane);
		fade = mix(fade,1.,.38*aerial*smoothstep(155.,1300.,dist));
		c = mix(c,lower,smoothstep(.0,.27,-ray.y));
		c *= mix(vec3(1.),vec3(.83,1.06,1.12),tide_sky_climate.x*(1.-tide_sky_climate.y));
		c += vec3(.67,.83,1.)*tide_sky_climate.w;
		if (sky) fade = 0.;
	}
	fade *= 1.-smoothstep(.055,.30,ray.y);
	// Match the draw-list horizon, including high roofs and sky. The colour
	// is independent of the last visible surface as it crosses the cutoff.
	if (weather_range > 0.) {
		float veil = smoothstep(.14,.94,dist/weather_range);
		float cover = 1.-smoothstep(320.,far_plane,weather_range);
		fade = sky ? cover : max(fade,veil);
		if (fade > .001 && ray.y > .0) {
			vec2 uv = ray.xz/(.18+ray.y) + vec2(.013,.006)*tide_rain.z;
			float bank = sin(uv.x*3.2+sin(uv.y*4.3))*sin(uv.y*2.8+uv.x);
			vec3 cloud = tide_sky_horizon * (.67+.09*bank) + vec3(.67,.83,1.)*tide_sky_climate.w;
			c = mix(c,cloud,cover*smoothstep(.0,.34,ray.y));
		}
	}
	// Short paths stay clear. In street view the far block is lit by
	// scattered sky light, while a high camera sees much less dense air.
	if (sun_haze > .01 && !sky && !cinematic) {
		float road_dist = dist / (1. + 4.8*aerial);
		float column_air = 1. - exp(-.007*max(0.,road_dist-24.));
		float sun_angle = max(0.,dot(ray,tide_sky_sun));
		float forward_air = pow(sun_angle,6.);
		float sunlight_air = sun_haze*column_air*(.24+.105*forward_air);
		vec3 scatter_air = mix(vec3(.215,.392,.538),vec3(1.05,.646,.293),forward_air);
		scatter_air += vec3(.24,.15,.07)*pow(sun_angle,56.);
		c = mix(c,scatter_air,(1.-fade)*sunlight_air/max(.00001,fade+(1.-fade)*sunlight_air));
		fade += (1.-fade)*sunlight_air;
	}
	if (mist > .001) {
		float path = sky ? 180. : dist;
		if (weather_range > 0.) path = min(path,weather_range*.94);
		float haze = mist_opacity(CAMERA_POSITION_WORLD,ray,path);
		float sunward = max(0.,dot(ray,tide_sky_sun));
		vec3 scatter = tide_sky_horizon * mix(1.23,.82,tide_sky_climate.x);
		scatter += vec3(.11,.10,.075) * tide_sky_climate.x * pow(sunward,6.);
		// Composite the fog over the far cut, including distant ink lines.
		fade += (1.-fade)*haze;
		c = mix(c,scatter,haze/max(fade,.00001));
	}
	ALBEDO = c;
	ALPHA = fade;
}
