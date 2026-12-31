extends Node2D

## Universal Godot stage controller for both English Tips ("tips") and Theater V2 ("theater").
## React owns audio, subtitles, quizzes, choices and navigation; Godot renders the stage.

const STAGE_SIZE := Vector2(1000.0, 1000.0)
const DUCK_FPS := 6.0
const CONFETTI_COLORS := [
	Color("#e69528"),
	Color("#8e2a63"),
	Color("#3e7c59"),
	Color("#f2c14e"),
	Color("#5b8cc4"),
]

var _cache: AssetCache
var _hood_material: ShaderMaterial
var _browser
var _directive_callback

var _mode := "tips"
var _coat := "star"
var _reduced := false
var _playing := true
var _speaking := false
var _choosing := false
var _guided := false
var _elapsed := 0.0
var _beat_age := 0.0
var _hop := 0.0
var _wobble := 0.0

var _bg_url := ""
var _classroom_bg_url := ""
var _cat_student_url := ""
var _prop_kind := "card"
var _prop_urls := {"main": "", "back": "", "front": ""}
var _prop_depth := "front"
var _duck_scale := 1.0
var _prop_scale := 1.0

var _duck_sheet := {"url": "", "frame": 0, "cols": 3, "rows": 2, "animateAll": true, "loop": true}
var _cat_sheet := {"url": "", "frame": 0, "cols": 3, "rows": 2, "animateAll": false, "loop": false}
var _duck_x := 0.42
var _duck_y := 0.70
var _target_duck_x := 0.42
var _target_duck_y := 0.70
var _prop_x := 0.64
var _prop_y := 0.74
var _target_prop_x := 0.64
var _target_prop_y := 0.74
var _cat_x := 0.74
var _cam_zoom := 1.0
var _cam_focus := 0.5
var _target_zoom := 1.0
var _target_focus := 0.5
var _speaker := "none"
var _fx := "none"
var _picked_state := "none"
var _cues: Array = []
var _particles: Array = []

var _sample_start := 0
var _frames := 0

func _ready() -> void:
	_cache = AssetCache.new()
	add_child(_cache)
	_cache.texture_loaded.connect(_on_texture_loaded)

	_hood_material = ShaderMaterial.new()
	_hood_material.shader = preload("res://Hood.gdshader")
	material = _hood_material

	if OS.has_feature("web"):
		_browser = JavaScriptBridge.get_interface("window")
		if _browser and _browser.kooloStageConfig:
			_mode = str(_browser.kooloStageConfig.mode)
			_coat = str(_browser.kooloStageConfig.coat)
			_reduced = bool(_browser.kooloStageConfig.reducedMotion)
		_hood_material.set_shader_parameter("original", _coat == "classic")
		_directive_callback = JavaScriptBridge.create_callback(_on_js_directive)
		_browser.applyStageDirective = _directive_callback
		await RenderingServer.frame_post_draw
		_browser.kooloStageReady()

	_sample_start = Time.get_ticks_msec()
	queue_redraw()

func _on_texture_loaded(_url: String, _tex: Texture2D) -> void:
	queue_redraw()

func _on_js_directive(args) -> void:
	if args.size() == 0:
		return
	var parsed = JSON.parse_string(str(args[0]))
	if typeof(parsed) != TYPE_DICTIONARY:
		return
	apply_directive(parsed)

func apply_directive(d: Dictionary) -> void:
	_mode = str(d.get("mode", _mode))
	_coat = str(d.get("coat", _coat))
	_hood_material.set_shader_parameter("original", _coat == "classic")
	_reduced = bool(d.get("reducedMotion", _reduced))
	_playing = bool(d.get("playing", true))
	_speaking = bool(d.get("speaking", false))
	_choosing = bool(d.get("choosing", false))
	_bg_url = str(d.get("bgUrl", ""))
	_cache.request_texture(_bg_url)

	var restart := bool(d.get("restart", false))
	if restart:
		_beat_age = 0.0
		_hop = 0.75 if not _reduced else 0.0

	if _mode == "tips":
		_apply_tips_directive(d)
	else:
		_apply_theater_directive(d)

	queue_redraw()

func _apply_tips_directive(d: Dictionary) -> void:
	_guided = bool(d.get("guided", false))
	_classroom_bg_url = str(d.get("classroomBgUrl", ""))
	_cat_student_url = str(d.get("catStudentUrl", ""))
	if not _classroom_bg_url.is_empty():
		_cache.request_texture(_classroom_bg_url)
	if not _cat_student_url.is_empty():
		_cache.request_texture(_cat_student_url)

	_duck_sheet = {
		"url": str(d.get("duckSpriteUrl", "")),
		"frame": 0,
		"cols": 3,
		"rows": 2,
		"animateAll": true,
		"loop": true,
	}
	_cache.request_texture(_duck_sheet["url"])

	_prop_kind = str(d.get("prop", "card"))
	var raw_props = d.get("propUrls", {})
	if typeof(raw_props) == TYPE_DICTIONARY:
		_prop_urls = {
			"main": str(raw_props.get("main", "")),
			"back": str(raw_props.get("back", "")),
			"front": str(raw_props.get("front", "")),
		}
		for k in ["main", "back", "front"]:
			if not str(_prop_urls[k]).is_empty():
				_cache.request_texture(_prop_urls[k])

	var layout = d.get("layout", {})
	if typeof(layout) == TYPE_DICTIONARY:
		_target_duck_x = float(layout.get("duckX", 0.38))
		_target_duck_y = float(layout.get("duckY", 0.70))
		_target_prop_x = float(layout.get("propX", 0.64))
		_target_prop_y = float(layout.get("propY", 0.74))
		_prop_depth = str(layout.get("depth", "front"))
		_duck_scale = float(layout.get("duckScale", 1.0))
		_prop_scale = float(layout.get("propScale", 1.0))
	else:
		_target_duck_x = 0.42
		_target_duck_y = 0.70
		_target_prop_x = 0.64
		_target_prop_y = 0.74
		_prop_depth = "front"
		_duck_scale = 1.0
		_prop_scale = 1.0

	if _reduced:
		_duck_x = _target_duck_x
		_duck_y = _target_duck_y
		_prop_x = _target_prop_x
		_prop_y = _target_prop_y

	_target_zoom = 1.0
	_target_focus = 0.5
	_fx = str(d.get("fx", "none"))
	var prev_pick := _picked_state
	_picked_state = str(d.get("pickedState", "none"))
	if _picked_state == "correct" and prev_pick != "correct" and not _reduced:
		_hop = 1.0
		_spawn_confetti(Vector2(_target_duck_x, _target_duck_y - 0.14), 16)
	elif _picked_state == "incorrect" and prev_pick != "incorrect" and not _reduced:
		_wobble = 1.0
	_cues = []

func _apply_theater_directive(d: Dictionary) -> void:
	var ds = d.get("duckSheet", {})
	var cs = d.get("catSheet", {})
	if typeof(ds) == TYPE_DICTIONARY:
		_duck_sheet = ds
		_cache.request_texture(str(ds.get("url", "")))
	if typeof(cs) == TYPE_DICTIONARY:
		_cat_sheet = cs
		_cache.request_texture(str(cs.get("url", "")))
	_duck_x = float(d.get("duckX", 0.36))
	_cat_x = float(d.get("catX", 0.74))
	_target_zoom = 1.0 if _reduced else float(d.get("camZoom", 1.0))
	_target_focus = float(d.get("camX", 0.5))
	_speaker = str(d.get("speaker", "none"))
	_fx = str(d.get("fx", "none"))
	var raw_cues = d.get("cues", [])
	_cues = raw_cues if typeof(raw_cues) == TYPE_ARRAY else []

func _spawn_confetti(norm_origin: Vector2, count: int) -> void:
	for i in range(count):
		var angle := -PI * 0.85 + (float(i) / max(1.0, float(count - 1))) * PI * 0.7
		var speed := 0.18 + fmod(float(i) * 0.037, 0.22)
		_particles.append({
			"x": norm_origin.x,
			"y": norm_origin.y,
			"vx": cos(angle) * speed,
			"vy": sin(angle) * speed - 0.06,
			"life": 0.0,
			"max": 1.05,
			"r": 7.0 + fmod(float(i) * 1.9, 5.0),
			"color": CONFETTI_COLORS[i % CONFETTI_COLORS.size()],
		})

func _process(delta: float) -> void:
	_frames += 1
	var now := Time.get_ticks_msec()
	if now - _sample_start >= 1000:
		if _browser:
			_browser.kooloStageTelemetry(_frames)
		_frames = 0
		_sample_start = now

	if _reduced or not _playing:
		return

	_elapsed += delta
	_beat_age += delta
	if _hop > 0.0:
		_hop = max(0.0, _hop - delta * 2.8)
	if _wobble > 0.0:
		_wobble = max(0.0, _wobble - delta * 3.2)

	var t: float = min(1.0, delta * 7.5)
	_duck_x = lerpf(_duck_x, _target_duck_x, t)
	_duck_y = lerpf(_duck_y, _target_duck_y, t)
	_prop_x = lerpf(_prop_x, _target_prop_x, t)
	_prop_y = lerpf(_prop_y, _target_prop_y, t)
	_cam_zoom = lerpf(_cam_zoom, _target_zoom, min(1.0, delta * 5.0))
	_cam_focus = lerpf(_cam_focus, _target_focus, min(1.0, delta * 5.0))

	if _particles.size() > 0:
		var next_particles: Array = []
		for p in _particles:
			p["life"] = float(p["life"]) + delta
			if float(p["life"]) < float(p["max"]):
				p["x"] = float(p["x"]) + float(p["vx"]) * delta
				p["y"] = float(p["y"]) + float(p["vy"]) * delta
				p["vy"] = float(p["vy"]) + 0.42 * delta
				next_particles.append(p)
		_particles = next_particles

	queue_redraw()

func _draw() -> void:
	var view := get_viewport_rect().size
	if view.x <= 0.0 or view.y <= 0.0:
		view = STAGE_SIZE

	draw_rect(Rect2(Vector2.ZERO, view), Color("#fbf5e8"), true)

	var zoom := 1.0 if _reduced else _cam_zoom
	var focus_x := view.x * _cam_focus
	draw_set_transform(Vector2(view.x * 0.5 - focus_x * zoom, view.y * 0.5 - view.y * 0.5 * zoom), 0.0, Vector2(zoom, zoom))

	if _mode == "theater":
		_draw_theater_stage(view)
	else:
		_draw_tips_stage(view)

	_draw_particles(view)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

func _draw_tips_stage(view: Vector2) -> void:
	var bg_tex := _cache.get_cached(_classroom_bg_url if (_guided and not _classroom_bg_url.is_empty()) else _bg_url)
	if bg_tex:
		_draw_cover(bg_tex, view)
	elif _guided and not _bg_url.is_empty():
		var fallback_bg := _cache.get_cached(_bg_url)
		if fallback_bg:
			_draw_cover(fallback_bg, view)

	var bounce := sin(_hop * PI) * view.y * 0.065 if _hop > 0.0 else 0.0
	var shake := sin(_wobble * PI * 4.0) * view.x * 0.022 if _wobble > 0.0 else 0.0
	var duck_pos := Vector2(view.x * _duck_x + shake, view.y * _duck_y - bounce)
	var prop_pos := Vector2(view.x * _prop_x, view.y * _prop_y)
	var duck_h := view.y * 0.44 * _duck_scale
	var prop_h := view.y * 0.28 * _prop_scale

	if _prop_depth == "inside":
		_draw_prop_texture(str(_prop_urls.get("back", "")), prop_pos, prop_h)
		_draw_sheet(_duck_sheet, duck_pos, duck_h, _speaking)
		_draw_prop_texture(str(_prop_urls.get("front", "")), prop_pos, prop_h)
	elif _prop_depth == "behind" or _prop_depth == "under":
		_draw_sheet(_duck_sheet, duck_pos, duck_h, _speaking)
		_draw_prop_texture(str(_prop_urls.get("main", "")), prop_pos, prop_h)
	elif _prop_depth == "between":
		var main_url := str(_prop_urls.get("main", ""))
		_draw_prop_texture(main_url, Vector2(view.x * 0.24, prop_pos.y), prop_h)
		_draw_sheet(_duck_sheet, duck_pos, duck_h, _speaking)
		_draw_prop_texture(main_url, Vector2(view.x * 0.76, prop_pos.y), prop_h)
	else:
		_draw_prop_texture(str(_prop_urls.get("main", "")), prop_pos, prop_h)
		_draw_sheet(_duck_sheet, duck_pos, duck_h, _speaking)

	if _guided and not _cat_student_url.is_empty():
		var cat_spec := {"url": _cat_student_url, "frame": 0, "cols": 3, "rows": 2, "animateAll": true, "loop": true}
		_draw_sheet(cat_spec, Vector2(view.x * 0.86, view.y * 0.80), view.y * 0.28, false)

	_draw_tips_fx(duck_pos, view)

func _draw_theater_stage(view: Vector2) -> void:
	var bg := _cache.get_cached(_bg_url)
	if bg:
		_draw_cover(bg, view)
	_draw_sheet(_cat_sheet, Vector2(view.x * _cat_x, view.y * 0.56), view.y * 0.42, _speaker == "cat")
	_draw_sheet(_duck_sheet, Vector2(view.x * _duck_x, view.y * 0.60), view.y * 0.46, _speaker == "duck")

func _draw_prop_texture(url: String, center: Vector2, height: float) -> void:
	if url.is_empty():
		return
	var tex := _cache.get_cached(url)
	if tex == null:
		return
	var sz := tex.get_size()
	if sz.x <= 0.0 or sz.y <= 0.0:
		return
	var dst_size := Vector2(height * (sz.x / sz.y), height)
	draw_texture_rect(tex, Rect2(center - dst_size * 0.5, dst_size), false)

func _draw_tips_fx(anchor: Vector2, view: Vector2) -> void:
	if _fx == "none":
		return
	var float_y := 0.0 if _reduced else sin(_elapsed * 4.5) * view.y * 0.015
	var pos := anchor + Vector2(view.x * 0.14, -view.y * 0.20 + float_y)
	var radius := view.y * 0.032
	if _fx == "star" or _fx == "aha":
		draw_circle(pos, radius, Color("#f7d154"))
		draw_circle(pos + Vector2(radius * 0.9, -radius * 0.8), radius * 0.45, Color("#fff3c4"))
	elif _fx == "question":
		draw_circle(pos, radius, Color("#5b8cc4"))
		draw_circle(pos, radius * 0.5, Color("#fbf5e8"))
	elif _fx == "steam":
		for i in range(3):
			var puff_y := -float(i) * radius * 1.15 - (0.0 if _reduced else fmod(_elapsed * 32.0 + i * 10.0, 24.0))
			draw_circle(pos + Vector2((i - 1) * radius * 0.5, puff_y), radius * 0.55, Color(1.0, 1.0, 1.0, 0.55))

func _draw_particles(view: Vector2) -> void:
	for p in _particles:
		var alpha := 1.0 - (float(p["life"]) / max(0.01, float(p["max"])))
		var c: Color = p["color"]
		c.a = clamp(alpha, 0.0, 1.0)
		draw_circle(Vector2(float(p["x"]) * view.x, float(p["y"]) * view.y), float(p["r"]), c)

func _draw_cover(tex: Texture2D, view: Vector2) -> void:
	var sz := tex.get_size()
	if sz.x <= 0.0 or sz.y <= 0.0:
		return
	var scale_factor: float = max(view.x / sz.x, view.y / sz.y)
	var dst_size := sz * scale_factor
	var pos := (view - dst_size) * 0.5
	draw_texture_rect(tex, Rect2(pos, dst_size), false)

func _draw_sheet(spec: Dictionary, center: Vector2, height: float, active: bool) -> void:
	var url := str(spec.get("url", ""))
	var tex := _cache.get_cached(url)
	if tex == null:
		return
	var cols: int = max(1, int(spec.get("cols", 3)))
	var rows: int = max(1, int(spec.get("rows", 2)))
	var total := cols * rows
	var frame: int = int(spec.get("frame", 0))
	if bool(spec.get("animateAll", false)) and not _reduced and not _choosing:
		var raw := int(floor(_beat_age * DUCK_FPS))
		frame = (raw % total) if bool(spec.get("loop", true)) else min(raw, total - 1)

	var sz := tex.get_size()
	var cell := Vector2(sz.x / cols, sz.y / rows)
	var col := frame % cols
	var row := int(floor(float(frame) / float(cols)))
	var src := Rect2(Vector2(col * cell.x, row * cell.y), cell)

	var pulse := 1.0 + (0.025 * sin(_elapsed * 10.0) if (active and not _reduced) else 0.0)
	var dst_size := Vector2(height * (cell.x / max(1.0, cell.y)), height) * pulse
	var dst := Rect2(center - dst_size * 0.5, dst_size)
	draw_texture_rect_region(tex, dst, src)
