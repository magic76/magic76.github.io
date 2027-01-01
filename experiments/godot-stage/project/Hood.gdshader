shader_type canvas_item;

// 1) Legacy sprite sheets (960x640, 1024x768, 1280x640): tint berry raincoat into starry navy.
// 2) Cute DuckRig parts (head 325x316, body 336x327, wing_l 204x242, wing_r 201x241):
//    re-tint starry-navy hoodie fabric into the selected wardrobe outfit while preserving
//    feathers, blush, beak, buttons, drawstrings and sepia ink outlines.
uniform bool original = false;
uniform int outfit_id = 0; // 0=star, 1=berry, 2=matcha, 3=sunny, 4=sakura

bool is_size(vec2 px, float w, float h) {
	return abs(px.x * w - 1.0) < 0.001 && abs(px.y * h - 1.0) < 0.001;
}

vec3 outfit_color(int id, float light) {
	float shade = smoothstep(0.08, 0.55, light);
	if (id == 1) {
		// Berry / dusty plum raincoat
		return vec3(0.92, 0.48, 0.65) * light + vec3(0.14, 0.05, 0.09) * shade;
	}
	if (id == 2) {
		// Matcha sage hoodie
		return vec3(0.50, 0.78, 0.54) * light + vec3(0.05, 0.11, 0.06) * shade;
	}
	if (id == 3) {
		// Warm honey apricot hoodie
		return vec3(1.00, 0.68, 0.30) * light + vec3(0.16, 0.08, 0.02) * shade;
	}
	if (id == 4) {
		// Soft sakura pink hoodie
		return vec3(1.00, 0.64, 0.76) * light + vec3(0.18, 0.08, 0.12) * shade;
	}
	return vec3(0.37, 0.59, 0.99) * light + vec3(0.04, 0.055, 0.12) * shade;
}

void fragment() {
	vec3 c = COLOR.rgb;
	bool is_rig_hoodie =
		is_size(TEXTURE_PIXEL_SIZE, 270.0, 230.0) ||
		is_size(TEXTURE_PIXEL_SIZE, 336.0, 327.0) ||
		is_size(TEXTURE_PIXEL_SIZE, 325.0, 316.0) ||
		is_size(TEXTURE_PIXEL_SIZE, 204.0, 242.0) ||
		is_size(TEXTURE_PIXEL_SIZE, 201.0, 241.0);
	if (is_rig_hoodie && outfit_id > 0) {
		float navy_cloth = smoothstep(0.04, 0.14, c.b - c.r) * smoothstep(0.0, 0.06, c.b - c.g * 0.88);
		float light = dot(c, vec3(0.28, 0.52, 0.20));
		COLOR.rgb = mix(c, clamp(outfit_color(outfit_id, light * 1.45), 0.0, 1.0), navy_cloth);
	} else {
		bool is_legacy_duck =
			is_size(TEXTURE_PIXEL_SIZE, 960.0, 640.0) ||
			is_size(TEXTURE_PIXEL_SIZE, 1024.0, 768.0) ||
			is_size(TEXTURE_PIXEL_SIZE, 1280.0, 640.0);
		if (!original && is_legacy_duck) {
			float cloth = smoothstep(0.015, 0.085, c.r - c.g) * smoothstep(-0.025, 0.035, c.b - c.g);
			float light = dot(c, vec3(0.30, 0.56, 0.14));
			vec3 navy = vec3(0.37, 0.59, 0.99) * light + vec3(0.04, 0.055, 0.12) * smoothstep(0.08, 0.48, light);
			COLOR.rgb = mix(c, navy, cloth);
		}
	}
}
