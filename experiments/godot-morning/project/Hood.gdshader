shader_type canvas_item;

// Only tint the berry fabric on the three 960 x 640 character sheets.
// Preserve ink, feather tones, boots and the watercolor shading.
uniform bool original = false;
void fragment() {
	vec3 c = COLOR.rgb;
	if (!original && abs(TEXTURE_PIXEL_SIZE.x * 960.0 - 1.0) < 0.001 && abs(TEXTURE_PIXEL_SIZE.y * 640.0 - 1.0) < 0.001) {
		float cloth = smoothstep(0.015,0.085,c.r-c.g) * smoothstep(-0.025,0.035,c.b-c.g);
		float light = dot(c,vec3(.30,.56,.14));
		vec3 navy = vec3(.37,.59,.99)*light + vec3(.04,.055,.12)*smoothstep(.08,.48,light);
		COLOR.rgb = mix(c,navy,cloth);
	}
}
