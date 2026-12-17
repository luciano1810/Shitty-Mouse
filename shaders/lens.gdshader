shader_type canvas_item;
render_mode unshaded;
uniform sampler2D scene_tex : hint_screen_texture, repeat_disable, filter_linear;
uniform vec4 heat;
uniform float speed;
uniform vec2 drift = vec2(0.0);
uniform vec3 camera_up = vec3(0.0, 1.0, 0.0);
uniform float half_height = 0.5;
uniform float opacity;
uniform vec4 climate = vec4(0.0, 1.0, 0.0, 0.0);
uniform float stylize = 1.0;

float paper_hash(vec2 p){
    vec3 k = fract(vec3(p.xyx) * vec3(0.1031, 0.11369, 0.13787));
    k += dot(k, k.yzx + 19.17);
    return fract((k.x + k.y) * k.z);
}

void fragment(){
    vec2 uv = SCREEN_UV;
    if (heat.w > 0.001) {
        vec2 d = uv - heat.xy;
        float k = (1.0 - smoothstep(0.01, max(0.03, heat.z), length(d))) * heat.w;
        uv.x += 0.003 * k * sin(uv.y * 275.0 + TIME * 16.0) + 0.001 * k * sin(uv.y * 127.0 + TIME * 23.0);
        uv.y += 0.0016 * k * sin(uv.x * 170.0 - TIME * 19.0);
    }
    vec3 c = texture(scene_tex, uv).rgb;
    // Fade all four corners out near the actual horizon.
    vec2 v = SCREEN_UV - vec2(0.5);
    float aspect = SCREEN_PIXEL_SIZE.y / SCREEN_PIXEL_SIZE.x;
    vec3 ray = vec3(v * vec2(aspect, -1.0) * (2.0 * half_height), -1.0);
    float horizon_distance = abs(dot(normalize(ray), camera_up));
    float edge = smoothstep(0.30, 0.51, abs(v.x)) * smoothstep(0.0, 0.25, abs(v.y));
    edge *= smoothstep(0.15, 0.35, horizon_distance);
    if (edge > 0.0 && (speed > 0.002 || dot(drift, drift) > 0.0)) {
        vec2 drag = drift * vec2(SCREEN_PIXEL_SIZE.x / SCREEN_PIXEL_SIZE.y, 1.0);
        drag -= v * speed * 0.009;
        // Limit combined sprint and turn streaks to eight pixels.
        drag *= edge * min(1.0, 8.0 / max(length(drag / SCREEN_PIXEL_SIZE), 0.001));
        vec3 trail = vec3(0.0);
        for (int i = 1; i <= 4; i++) {
            trail += texture(scene_tex, uv + drag * (float(i) / 4.0)).rgb * float(5 - i);
        }
        c = mix(c, trail * 0.1, 0.55 * edge);
    }

    if (stylize > 0.01) {
        // Style A Editorial Print Finish: warm newsprint cream highlights + vintage petrol-teal shadows
        // + delicate static paper-fiber grain + soft edge vignette.
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        float day_k = mix(0.45, 1.0, climate.y);
        float sh_k = (1.0 - smoothstep(0.04, 0.52, lum)) * stylize * day_k;
        float hi_k = smoothstep(0.42, 0.92, lum) * stylize * mix(0.55, 1.0, climate.y);
        vec3 graded = c;
        graded *= mix(vec3(1.0), vec3(0.952, 1.006, 1.032), sh_k * (1.0 - 0.35 * climate.w));
        graded *= mix(vec3(1.0), vec3(1.032, 1.008, 0.948), hi_k);

        // Subtle warm paper grain (fine fiber + micro tooth, static on screen like printed paper).
        vec2 px = floor(FRAGCOORD.xy);
        float n_fine = paper_hash(px) - 0.5;
        float n_fiber = (paper_hash(vec2(px.x * 0.25, px.y)) + paper_hash(vec2(px.x, px.y * 0.25))) * 0.5 - 0.5;
        float grain_v = (n_fine * 0.68 + n_fiber * 0.32) * 0.026 * stylize;
        graded += vec3(grain_v * 1.05, grain_v * 1.0, grain_v * 0.88);

        // Soft editorial print frame vignette at extreme corners.
        float vig = smoothstep(0.52, 0.98, length(uv - vec2(0.5, 0.5)));
        graded *= mix(vec3(1.0), vec3(0.935, 0.945, 0.952), vig * 0.72 * stylize);
        c = clamp(graded, vec3(0.0), vec3(1.0));
    }
    COLOR = vec4(c, opacity);
}
