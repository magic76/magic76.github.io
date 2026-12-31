shader_type canvas_item;

// Tint the berry raincoat fabric on Koolo duck sprite sheets (960x640, 1024x768, 1280x640)
// into starry navy, preserving ink outlines, feather tones, boots and watercolor shading.
uniform bool original = false;

bool is_size(vec2 px, float w, float h) {
	return abs(px.x * w - 1.0) < 0.001 && abs(px.y * h - 1.0) < 0.001;
}

void fragment() {
	vec3 c = COLOR.rgb;
	bool is_duck_sheet =
		is_size(TEXTURE_PIXEL_SIZE, 960.0, 640.0) ||
		is_size(TEXTURE_PIXEL_SIZE, 1024.0, 768.0) ||
		is_size(TEXTURE_PIXEL_SIZE, 1280.0, 640.0);
	if (!original && is_duck_sheet) {
		float cloth = smoothstep(0.015, 0.085, c.r - c.g) * smoothstep(-0.025, 0.035, c.b - c.g);
		float light = dot(c, vec3(0.30, 0.56, 0.14));
		vec3 navy = vec3(0.37, 0.59, 0.99) * light + vec3(0.04, 0.055, 0.12) * smoothstep(0.08, 0.48, light);
		COLOR.rgb = mix(c, navy, cloth);
	}
}
