shader_type canvas_item;

// Tint the berry raincoat fabric on 960x640 Koolo duck sprite sheets into starry navy.
// Preserves ink outlines, feather tones, boots and watercolor shading.
uniform bool original = false;

void fragment() {
	vec3 c = COLOR.rgb;
	if (!original && abs(TEXTURE_PIXEL_SIZE.x * 960.0 - 1.0) < 0.001 && abs(TEXTURE_PIXEL_SIZE.y * 640.0 - 1.0) < 0.001) {
		float cloth = smoothstep(0.015, 0.085, c.r - c.g) * smoothstep(-0.025, 0.035, c.b - c.g);
		float light = dot(c, vec3(0.30, 0.56, 0.14));
		vec3 navy = vec3(0.37, 0.59, 0.99) * light + vec3(0.04, 0.055, 0.12) * smoothstep(0.08, 0.48, light);
		COLOR.rgb = mix(c, navy, cloth);
	}
}
