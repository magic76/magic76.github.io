extends Node2D

## Universal Godot stage controller for both English Tips ("tips") and Theater V2 ("theater").
## React owns audio, subtitles, quizzes, choices and navigation; Godot renders the stage.

const STAGE_SIZE := Vector2(1000.0, 1000.0)
const DUCK_FPS := 6.0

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
var _elapsed := 0.0
var _beat_age := 0.0
var _hop := 0.0

var _bg_url := ""
var _duck_sheet := {"url": "", "frame": 0, "cols": 3, "rows": 2, "animateAll": true, "loop": true}
var _cat_sheet := {"url": "", "frame": 0, "cols": 3, "rows": 2, "animateAll": false, "loop": false}
var _duck_x := 0.5
var _cat_x := 0.74
var _cam_zoom := 1.0
var _cam_focus := 0.5
var _target_zoom := 1.0
var _target_focus := 0.5
var _speaker := "none"
var _fx := "none"
var _picked_state := "none"
var _cues: Array = []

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
		_hop = 0.85 if not _reduced else 0.0

	if _mode == "tips":
		_duck_sheet = {
			"url": str(d.get("duckSpriteUrl", "")),
			"frame": 0,
			"cols": 3,
			"rows": 2,
			"animateAll": true,
			"loop": true,
		}
		_cache.request_texture(_duck_sheet["url"])
		_duck_x = 0.42
		_target_zoom = 1.0
		_target_focus = 0.5
		_fx = str(d.get("fx", "none"))
		_picked_state = str(d.get("pickedState", "none"))
		if _picked_state == "correct" and not _reduced:
			_hop = 1.0
		_cues = []
	else:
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

	queue_redraw()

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

	_cam_zoom = lerpf(_cam_zoom, _target_zoom, min(1.0, delta * 5.0))
	_cam_focus = lerpf(_cam_focus, _target_focus, min(1.0, delta * 5.0))
	queue_redraw()

func _draw() -> void:
	var view := get_viewport_rect().size
	if view.x <= 0.0 or view.y <= 0.0:
		view = STAGE_SIZE

	# Warm paper fallback background
	draw_rect(Rect2(Vector2.ZERO, view), Color("#fbf5e8"), true)

	var zoom := 1.0 if _reduced else _cam_zoom
	var focus_x := view.x * _cam_focus
	draw_set_transform(Vector2(view.x * 0.5 - focus_x * zoom, view.y * 0.5 - view.y * 0.5 * zoom), 0.0, Vector2(zoom, zoom))

	var bg := _cache.get_cached(_bg_url)
	if bg:
		_draw_cover(bg, view)

	if _mode == "theater":
		_draw_sheet(_cat_sheet, Vector2(view.x * _cat_x, view.y * 0.56), view.y * 0.42, _speaker == "cat")
		_draw_sheet(_duck_sheet, Vector2(view.x * _duck_x, view.y * 0.60), view.y * 0.46, _speaker == "duck")
	else:
		var bounce := sin(_hop * PI) * view.y * 0.06 if _hop > 0.0 else 0.0
		_draw_sheet(_duck_sheet, Vector2(view.x * _duck_x, view.y * 0.68 - bounce), view.y * 0.48, _speaking)

	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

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
