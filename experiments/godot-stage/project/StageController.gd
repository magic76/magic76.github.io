extends Node2D

## Universal Godot stage controller for both English Tips ("tips") and Theater V2 ("theater").
## React owns audio, subtitles, quizzes, choices and navigation; Godot renders the stage.

const STAGE_SIZE := Vector2(1000.0, 1000.0)
# Exact line IDs keep the same poses from leaking into the evidence replay.
const FITTING_SHOTS := {
	"shopping-clothes_line_0": ["measure", "inspect_fit"],
	"shopping-clothes_line_4": ["try_on", "dodge_sleeve"],
	"shopping-clothes_line_5": ["wrong_card", "quote_price"],
	"shopping-clothes_good_line": ["flap", "wind"],
	"shopping-clothes_oops_mixup": ["stuck", "inspect_fit"],
}
const DUCK_FPS := 6.0
const CAFE_TABLE_URL := "/images/picture-english/duck-props/fg_cafe_table.webp"
const CONFETTI_COLORS := [
	Color("#e69528"),
	Color("#8e2a63"),
	Color("#3e7c59"),
	Color("#f2c14e"),
	Color("#5b8cc4"),
]

var _cache: AssetCache
var _duck_rig: DuckRig
var _cat_rig: CatRig
var _hood_material: ShaderMaterial
var _browser
var _directive_callback

var _mode := "tips"
var _fitting: Array = []
var _coat := "star"
var _outfit := "star"
var _duck_action := "idle"
var _tips_lesson := ""
var _tips_beat := 0
var _tips_beat_id := ""
var _quiz_outcome: Dictionary = {}
const TAKE_CAKE_URL := "/images/duck-theater-v2/prop_cake.webp"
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
var _last_bg_tex: Texture2D = null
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
var _target_cat_x := 0.74
var _cam_zoom := 1.0
var _cam_focus := 0.5
var _target_zoom := 1.0
var _target_focus := 0.5
var _cam_shake := 0.0
var _shake_timer := 0.0
var _speaker := "none"
var _fx := "none"
var _picked_state := "none"
var _theater_scene := "cafe"
var _base_duck_pose := ""
var _base_cat_pose := ""
var _duck_loop_poses: Array = []
var _duck_loop_fps := 4.0
var _theater_props: Dictionary = {}
var _theater_prop_urls: Dictionary = {}
var _cue_sheets: Dictionary = {}
var _cues: Array = []
var _particles: Array = []

var _sample_start := 0
var _frames := 0
var _received_directive := false
var _initial_prepared := false

func _ready() -> void:
	_cache = AssetCache.new()
	add_child(_cache)
	_cache.texture_loaded.connect(_on_texture_loaded)

	_duck_rig = DuckRig.new()
	_duck_rig.prefetch(_cache)
	_cat_rig = CatRig.new()
	_cat_rig.prefetch(_cache)
	_cache.request_texture(CAFE_TABLE_URL)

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
	var next_outfit := str(d.get("outfit", _outfit))
	if next_outfit != _outfit:
		_outfit = next_outfit
		_duck_rig.set_outfit(_outfit, _cache)
		_hood_material.set_shader_parameter("outfit_id", _outfit_to_shader_id(_outfit))
		if not _reduced:
			_hop = maxf(_hop, 0.72)
			_spawn_confetti(Vector2(_duck_x, _duck_y - 0.16), 10)
	else:
		_duck_rig.set_outfit(_outfit, _cache)
		_hood_material.set_shader_parameter("outfit_id", _outfit_to_shader_id(_outfit))
	_reduced = bool(d.get("reducedMotion", _reduced))
	_playing = bool(d.get("playing", true))
	_speaking = bool(d.get("speaking", false))
	_choosing = bool(d.get("choosing", false))
	_bg_url = str(d.get("bgUrl", ""))
	_cache.request_texture(_bg_url)

	var restart := bool(d.get("restart", false))
	if restart:
		_beat_age = 0.0
		_duck_rig.restart_gesture()
		_cat_rig.restart_gesture()
		_hop = 0.75 if not _reduced else 0.0

	var previous_fit := _fitting
	_fitting = []
	if _mode == "tips":
		_apply_tips_directive(d)
	else:
		_apply_theater_directive(d)

	_received_directive = true
	if _reduced or previous_fit != _fitting:
		_step_actors(0.0)
	queue_redraw()

func _outfit_to_shader_id(outfit: String) -> int:
	if outfit == "berry":
		return 1
	if outfit == "matcha":
		return 2
	if outfit == "sunny":
		return 3
	if outfit == "sakura":
		return 4
	return 0

func _apply_tips_directive(d: Dictionary) -> void:
	_guided = bool(d.get("guided", false))
	_tips_lesson = str(d.get("lessonId", ""))
	_tips_beat = int(d.get("beatIndex", 0))
	_tips_beat_id = str(d.get("beatId", ""))
	var raw_outcome = d.get("quizOutcome", {})
	_quiz_outcome = raw_outcome if typeof(raw_outcome) == TYPE_DICTIONARY else {}
	if not _quiz_outcome.is_empty():
		for key in ["prop", "anchor"]:
			var url := QuizOutcomeStage.asset_url(str(_quiz_outcome.get(key,"")))
			if not url.is_empty():
				_cache.request_texture(url)
	if _tips_lesson == "take":
		_cache.request_texture(TAKE_CAKE_URL)
	var story_prop := _tips_story_prop()
	if not story_prop.is_empty():
		_cache.request_texture(QuizOutcomeStage.asset_url(story_prop))
	_speaker = str(d.get("speaker", "none"))
	_classroom_bg_url = str(d.get("classroomBgUrl", ""))
	_cat_student_url = str(d.get("catStudentUrl", ""))
	if not _classroom_bg_url.is_empty():
		_cache.request_texture(_classroom_bg_url)
	if not _cat_student_url.is_empty():
		_cache.request_texture(_cat_student_url)

	_duck_action = str(d.get("duckAction", "idle"))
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
	_theater_scene = str(d.get("scene", "cafe"))
	_base_duck_pose = str(d.get("duckPose", ""))
	_base_cat_pose = str(d.get("catPose", ""))
	var ds = d.get("duckSheet", {})
	var cs = d.get("catSheet", {})
	if typeof(ds) == TYPE_DICTIONARY:
		_duck_sheet = ds
		_cache.request_texture(str(ds.get("url", "")))
	if typeof(cs) == TYPE_DICTIONARY:
		_cat_sheet = cs
		_cache.request_texture(str(cs.get("url", "")))

	var raw_loop = d.get("duckLoopPoses", [])
	_duck_loop_poses = raw_loop if typeof(raw_loop) == TYPE_ARRAY else []
	_duck_loop_fps = float(d.get("duckLoopFps", 4.0))

	# Keep the last two-shot on the quiz, but release both gestures and props.
	var beat_id := str(d.get("beatId", ""))
	var fitting := _coat != "classic" and FITTING_SHOTS.has(beat_id)
	if fitting and not _choosing:
		_fitting = FITTING_SHOTS[beat_id]
	_target_duck_x = 0.32 if fitting else float(d.get("duckX", 0.36))
	_target_cat_x = 0.70 if fitting else float(d.get("catX", 0.74))
	if bool(d.get("restart", false)):
		if _base_cat_pose == "walk_in" and not _reduced:
			_cat_x = 1.14
		else:
			_cat_x = _target_cat_x
		_duck_x = _target_duck_x
		var shake := float(d.get("camShake", 0.0))
		if shake > 0.0 and not _reduced:
			_cam_shake = shake
			_shake_timer = 0.28
	if _reduced:
		_duck_x = _target_duck_x
		_cat_x = _target_cat_x

	_target_zoom = 1.0 if _reduced or fitting else float(d.get("camZoom", 1.0))
	_target_focus = 0.5 if fitting else float(d.get("camX", 0.5))
	_speaker = str(d.get("speaker", "none"))
	_fx = str(d.get("fx", "none"))

	var raw_props = d.get("props", {})
	_theater_props = raw_props if typeof(raw_props) == TYPE_DICTIONARY else {}
	var raw_prop_urls = d.get("propUrls", {})
	_theater_prop_urls = raw_prop_urls if typeof(raw_prop_urls) == TYPE_DICTIONARY else {}
	for k in _theater_prop_urls:
		_cache.request_texture(str(_theater_prop_urls[k]))

	var raw_cue_sheets = d.get("cueSheets", {})
	_cue_sheets = raw_cue_sheets if typeof(raw_cue_sheets) == TYPE_DICTIONARY else {}
	for k in _cue_sheets:
		var spec = _cue_sheets[k]
		if typeof(spec) == TYPE_DICTIONARY:
			_cache.request_texture(str(spec.get("url", "")))

	var raw_cues = d.get("cues", [])
	_cues = raw_cues if typeof(raw_cues) == TYPE_ARRAY else []

func _spawn_confetti(norm_origin: Vector2, count: int) -> void:
	for i in range(count):
		var angle: float = -PI * 0.85 + (float(i) / maxf(1.0, float(count - 1))) * PI * 0.7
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

# The bridge can be ready long before the first visible background and actors are.
# Do not start the parent timeline until the initial directive is actually drawable.
func _initial_scene_ready() -> bool:
	if not _received_directive:
		return false
	var bg_url := _classroom_bg_url if _mode == "tips" and _guided and not _classroom_bg_url.is_empty() else _bg_url
	if not bg_url.is_empty() and _cache.get_cached(bg_url) == null:
		return false
	if _coat == "classic":
		if _cache.get_cached(str(_duck_sheet.get("url", ""))) == null:
			return false
		if _mode == "theater" and _cache.get_cached(str(_cat_sheet.get("url", ""))) == null:
			return false
		if _mode == "tips" and _guided and _cache.get_cached(_cat_student_url) == null:
			return false
	else:
		if not _duck_rig.is_ready(_cache):
			return false
		if (_mode == "theater" or _guided) and not _cat_rig.is_ready(_cache):
			return false
	if _mode == "theater":
		for url in _theater_prop_urls.values():
			if not str(url).is_empty() and _cache.get_cached(str(url)) == null:
				return false
	elif not _guided and _prop_kind != "card":
		for url in _prop_urls.values():
			if not str(url).is_empty() and _cache.get_cached(str(url)) == null:
				return false
	return true

func _notify_initial_prepared() -> void:
	_initial_prepared = true
	_step_actors(0.0)
	queue_redraw()
	if _browser:
		await RenderingServer.frame_post_draw
		_browser.kooloStagePrepared()

func _is_wakeup_stage() -> bool:
	return _mode == "tips" and _tips_lesson == "wake-up" and _coat != "classic" and _tips_beat >= 0 and _tips_beat < 20

func _wakeup_state() -> Dictionary:
	var t := 0.0 if _reduced else _beat_age
	var wide_focus := Vector2(0.50, 0.77)
	# Keep Duck on the left (bed side) and Cat on the right across every beat.
	var state := {
		"duck_action": "wake_awake",
		"cat_action": "cat_wait",
		"duck_pos": Vector2(0.28, 0.79),
		"cat_pos": Vector2(0.72, 0.79),
		"duck_grounded": false,
		"cam_zoom": 1.0,
		"cam_focus": wide_focus,
		"alarm_ring": 0.0,
		"alarm_pos": Vector2(0.56, 0.76),
		"clock_time": "6:00",
		"hide_keywords": _tips_beat in [2, 8, 18] or _choosing,
		"slippers_empty": true,
	}
	match _tips_beat:
		0, 1:
			state["duck_action"] = "wake_alarm"
			state["cat_action"] = "cat_alarm"
			state["alarm_pos"] = Vector2(lerpf(0.70, 0.56, 1.0 if _reduced else smoothstep(0.0, 0.24, t)), 0.76)
			if not _reduced and t >= 0.28 and t < 0.82:
				state["alarm_ring"] = 1.0 - smoothstep(0.46, 0.68, t)
				state["cam_zoom"] = lerpf(1.0, 1.48, smoothstep(0.28, 0.42, t))
				state["cam_focus"] = wide_focus.lerp(Vector2(0.24, 0.77), smoothstep(0.28, 0.42, t))
			elif not _reduced and t >= 0.82:
				var pull := smoothstep(0.82, 1.05, t)
				state["cam_zoom"] = lerpf(1.48, 1.0, pull)
				state["cam_focus"] = Vector2(0.24, 0.77).lerp(wide_focus, pull)
		2, 18:
			state["duck_action"] = "wake_awake"
			state["cat_action"] = "cat_wait"
			state["clock_time"] = "6:00"
		3:
			state["duck_action"] = "wake_blink"
			state["cat_action"] = "cat_point_eyes"
		4:
			state["duck_action"] = "wake_throw"
			state["cat_action"] = "cat_wait"
			state["clock_time"] = "6:05"
			if _reduced or t >= 0.90:
				state["duck_pos"] = Vector2(0.42, 0.72)
			elif t >= 0.48:
				var rise := smoothstep(0.48, 0.90, t)
				state["duck_pos"] = Vector2(0.28, 0.79).lerp(Vector2(0.42, 0.72), rise)
			else:
				state["duck_pos"] = Vector2(0.32, 0.78)
		5:
			state["duck_action"] = "wake_getup"
			state["cat_action"] = "cat_wait"
			state["clock_time"] = "6:10"
			if _reduced:
				state["duck_pos"] = Vector2(0.50, 0.79)
				state["duck_grounded"] = true
			elif t < 0.31:
				state["duck_pos"] = Vector2(0.42, 0.72)
				state["duck_grounded"] = false
				state["cam_zoom"] = 1.45
				state["cam_focus"] = Vector2(0.46, 0.85)
			elif t < 0.46:
				# 150 ms ground-contact hold before moving horizontally.
				state["duck_pos"] = Vector2(0.44, 0.79)
				state["duck_grounded"] = true
				state["cam_zoom"] = 1.45
				state["cam_focus"] = Vector2(0.46, 0.85)
			else:
				var pull := smoothstep(0.46, 0.62, t)
				var walk_x := lerpf(0.44, 0.52, smoothstep(0.56, 1.42, t))
				state["duck_pos"] = Vector2(walk_x, 0.79)
				state["duck_grounded"] = true
				state["cam_zoom"] = lerpf(1.45, 1.0, pull)
				state["cam_focus"] = Vector2(0.46, 0.85).lerp(wide_focus, pull)
		6, 7, 9, 19:
			if _reduced or t >= 1.38:
				state["duck_action"] = "wake_stand"
				state["cat_action"] = "cat_wait"
				state["duck_pos"] = Vector2(0.50, 0.79)
				state["duck_grounded"] = true
				state["clock_time"] = "6:10"
			else:
				state["duck_action"] = "wake_awake"
				state["cat_action"] = "cat_wait"
				state["clock_time"] = "6:00"
		8, 10, 11, 12:
			state["duck_action"] = "wake_stand"
			state["cat_action"] = "cat_wait"
			state["duck_pos"] = Vector2(0.50, 0.79)
			state["duck_grounded"] = true
			state["clock_time"] = "6:10"
		13, 14, 15, 16, 17:
			state["duck_action"] = "wake_awake"
			state["cat_action"] = "cat_alarm"
			state["clock_time"] = "7:00"
			if not _reduced and _tips_beat in [13, 14] and t < 0.65:
				state["alarm_ring"] = 1.0 - smoothstep(0.35, 0.65, t)
	state["slippers_empty"] = (not bool(state["duck_grounded"])) or Vector2(state["duck_pos"]).x > 0.49
	return state

func _step_actors(delta: float) -> void:
	var duck_pose := _duck_action
	var cat_pose := "student"
	var wakeup := _is_wakeup_stage()
	if _mode == "theater":
		var shot := _sample_theater_shot()
		duck_pose = str(shot["duck"])
		cat_pose = str(shot["cat"])
	elif wakeup:
		var ws := _wakeup_state()
		duck_pose = str(ws["duck_action"])
		cat_pose = str(ws["cat_action"])
	elif _picked_state == "correct" and (_hop > 0.0 or not _particles.is_empty()):
		duck_pose = "celebrate"
		cat_pose = "cheer"
	elif _picked_state == "incorrect":
		duck_pose = "shake"
		cat_pose = "shared_think"
	if _mode == "tips" and _tips_lesson == "get" and not _choosing:
		var pizza := _pizza_state()
		duck_pose = str(pizza["duck"])
		cat_pose = str(pizza["cat"])
	if _mode == "tips" and _tips_lesson == "take":
		var take := _take_state()
		duck_pose = str(take["duck"])
		cat_pose = str(take["cat"])
	if _mode == "tips" and not _quiz_outcome.is_empty():
		var outcome := QuizOutcomeStage.sample(_quiz_outcome,2.6 if _reduced else _beat_age,_picked_state=="correct")
		duck_pose = str(outcome["duck_pose"])
		cat_pose = str(outcome["cat_pose"])
	var waiting := _choosing and not wakeup and (_picked_state == "none" or (_hop <= 0.0 and _wobble <= 0.0 and _particles.is_empty()))
	_duck_rig.step(delta, duck_pose, _speaking and _speaker == "duck", waiting, _reduced)
	_cat_rig.step(delta, cat_pose, _speaking and _speaker == "cat", waiting, _reduced)

func _process(delta: float) -> void:
	_frames += 1
	var now := Time.get_ticks_msec()
	if now - _sample_start >= 1000:
		if _browser:
			_browser.kooloStageTelemetry(_frames)
		_frames = 0
		_sample_start = now

	if not _initial_prepared and _initial_scene_ready():
		_notify_initial_prepared()
	if _reduced or not _playing:
		return

	_elapsed += delta
	if not _choosing:
		_beat_age += delta
	if _hop > 0.0:
		_hop = max(0.0, _hop - delta * 2.8)
	if _wobble > 0.0:
		_wobble = max(0.0, _wobble - delta * 3.2)
	if _shake_timer > 0.0:
		_shake_timer = max(0.0, _shake_timer - delta)

	var t: float = min(1.0, delta * 7.5)
	_duck_x = lerpf(_duck_x, _target_duck_x, t)
	_duck_y = lerpf(_duck_y, _target_duck_y, t)
	_cat_x = lerpf(_cat_x, _target_cat_x, t)
	_prop_x = lerpf(_prop_x, _target_prop_x, t)
	_prop_y = lerpf(_prop_y, _target_prop_y, t)
	_cam_zoom = lerpf(_cam_zoom, _target_zoom, min(1.0, delta * 5.0))
	_cam_focus = lerpf(_cam_focus, _target_focus, min(1.0, delta * 5.0))

	_step_actors(delta)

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

func _current_cam_xform(view: Vector2) -> Transform2D:
	var zoom: float = 1.0 if _reduced else _cam_zoom
	var focus_x: float = view.x * _cam_focus
	var origin := Vector2(view.x * 0.5 - focus_x * zoom, view.y * 0.5 - view.y * 0.5 * zoom)
	return Transform2D(0.0, origin).scaled_local(Vector2(zoom, zoom))

func _draw_duck_character(view: Vector2, pos: Vector2, height: float, active: bool, allow_rig: bool) -> void:
	if allow_rig and _coat != "classic" and _duck_rig.is_ready(_cache):
		_duck_rig.draw_puppet(self, _cache, pos, height, _current_cam_xform(view))
	else:
		_draw_sheet(_duck_sheet, pos, height, active)

func _draw_wall_chalkboard(view: Vector2) -> void:
	var bx: float = view.x * 0.03
	var by: float = view.y * 0.04
	var bw: float = view.x * 0.94
	var bh: float = view.y * 0.50
	var frame: float = maxf(6.0, view.x * 0.012)
	# Soft drop shadow on classroom wall
	draw_rect(Rect2(bx + 4.0, by + 7.0, bw, bh), Color(0.18, 0.13, 0.09, 0.18), true)
	# Warm oak wooden frame
	draw_rect(Rect2(bx, by, bw, bh), Color("#9a6b42"), true)
	draw_rect(Rect2(bx, by, bw, bh), Color("#593820"), false, 3.0)
	# Cozy chalkboard green slate
	var slate := Rect2(bx + frame, by + frame, bw - frame * 2.0, bh - frame * 2.0)
	draw_rect(slate, Color("#2c4a3e"), true)
	draw_rect(Rect2(slate.position + Vector2(10.0, 10.0), slate.size - Vector2(20.0, 20.0)), Color(0.24, 0.40, 0.33, 0.45), true)
	# Bottom wooden chalk tray + pastel chalk sticks
	var tray_y: float = by + bh - frame * 0.35
	draw_rect(Rect2(bx + bw * 0.16, tray_y, bw * 0.68, frame * 0.85), Color("#7e5330"), true)
	draw_rect(Rect2(bx + bw * 0.22, tray_y - 4.0, 28.0, 6.0), Color("#fffdf2"), true)
	draw_rect(Rect2(bx + bw * 0.28, tray_y - 4.0, 24.0, 6.0), Color("#ffe7a0"), true)

func _draw_cat_character(view: Vector2, pos: Vector2, height: float, active: bool) -> void:
	if _coat != "classic" and _cat_rig.is_ready(_cache):
		_cat_rig.draw_puppet(self, _cache, pos, height, _current_cam_xform(view))
	else:
		_draw_sheet(_cat_sheet, pos, height, active)

func _tips_story_prop() -> String:
	match _tips_lesson:
		"wake-up": return "bed"
		"put": return "sofa"
		"turn-on": return "tv"
		_: return ""

func _tips_tv_level() -> float:
	# The sound is already loud at the beginning; turning down is not turning off.
	if _tips_beat_id in ["turn-on-scene-quiet"]:
		return lerpf(1.0,0.25,1.0 if _reduced else smoothstep(0.0,0.65,_beat_age))
	if _tips_beat_id in ["turn-on-scene-good-song","turn-on-scene-one-song"]:
		return 0.25
	if _tips_beat_id in ["turn-on-scene-sleep","turn-on-scene-hide-remote","turn-on-scene-repeat","turn-on-scene-recap"]:
		return 0.0
	return 1.0

func _draw_tips_stage(view: Vector2) -> void:
	var bg_tex := _cache.get_cached(_classroom_bg_url if (_guided and not _classroom_bg_url.is_empty()) else _bg_url)
	if bg_tex == null and _guided and not _bg_url.is_empty():
		bg_tex = _cache.get_cached(_bg_url)
	if bg_tex != null:
		_last_bg_tex = bg_tex
	elif _last_bg_tex != null:
		bg_tex = _last_bg_tex
	if _quiz_outcome.is_empty() and _is_wakeup_stage():
		_draw_wakeup_stage(view, bg_tex)
		return
	if bg_tex:
		_draw_cover(bg_tex, view)

	if not _quiz_outcome.is_empty():
		_draw_wall_chalkboard(view)
		_draw_quiz_outcome(view)
		_draw_ambient_light(view)
		return


	var use_wall_board := _guided or _prop_kind == "card"
	if use_wall_board:
		_draw_wall_chalkboard(view)

	var bounce := sin(_hop * PI) * view.y * 0.065 if _hop > 0.0 else 0.0
	var shake := sin(_wobble * PI * 4.0) * view.x * 0.022 if _wobble > 0.0 else 0.0
	var duck_pos := Vector2(view.x * _duck_x + shake, view.y * (0.77 if use_wall_board else _duck_y) - bounce)
	var prop_pos := Vector2(view.x * _prop_x, view.y * _prop_y)
	var duck_h := view.y * (0.39 if use_wall_board else 0.44 * _duck_scale)
	var prop_h := view.y * 0.28 * _prop_scale

	if _tips_lesson == "take":
		_draw_take_stage(view, duck_pos, duck_h)
		_draw_ambient_light(view)
		return

	if use_wall_board:
		if _tips_lesson == "put":
			QuizOutcomeStage.draw_prop(self,_cache,"sofa",view*Vector2(0.53,0.83),view.y*0.23,{})
		elif _tips_lesson == "turn-on":
			QuizOutcomeStage.draw_prop(self,_cache,"tv",view*Vector2(0.53,0.82),view.y*0.21,{"level":_tips_tv_level()})
		_draw_duck_character(view, duck_pos, duck_h, _speaking and _speaker != "cat", true)
	elif _prop_depth == "inside":
		_draw_prop_texture(str(_prop_urls.get("back", "")), prop_pos, prop_h)
		_draw_duck_character(view, duck_pos, duck_h, _speaking, true)
		_draw_prop_texture(str(_prop_urls.get("front", "")), prop_pos, prop_h)
	elif _prop_depth == "behind" or _prop_depth == "under":
		_draw_duck_character(view, duck_pos, duck_h, _speaking, true)
		_draw_prop_texture(str(_prop_urls.get("main", "")), prop_pos, prop_h)
	elif _prop_depth == "between":
		var main_url := str(_prop_urls.get("main", ""))
		_draw_prop_texture(main_url, Vector2(view.x * 0.24, prop_pos.y), prop_h)
		_draw_duck_character(view, duck_pos, duck_h, _speaking, true)
		_draw_prop_texture(main_url, Vector2(view.x * 0.76, prop_pos.y), prop_h)
	else:
		_draw_prop_texture(str(_prop_urls.get("main", "")), prop_pos, prop_h)
		_draw_duck_character(view, duck_pos, duck_h, _speaking, true)

	if _guided:
		var cat_pos := Vector2(view.x * 0.74, view.y * 0.79)
		if _coat != "classic" and _cat_rig.is_ready(_cache):
			_cat_rig.draw_puppet(self, _cache, cat_pos, view.y * 0.35, _current_cam_xform(view))
		elif not _cat_student_url.is_empty():
			var cat_spec := {"url": _cat_student_url, "frame": 0, "cols": 3, "rows": 2, "animateAll": true, "loop": true}
			_draw_sheet(cat_spec, Vector2(view.x * 0.86, view.y * 0.80), view.y * 0.28, _tips_lesson == "get" and _speaker == "cat" and _speaking)

	# One pilot: the pizza changes hands as the words change meaning. Keep the
	# language on the chalkboard and the physical explanation in the lower stage.
	if _tips_lesson == "get":
		_draw_pizza_handoff(view)
	_draw_tips_fx(duck_pos, view)
	_draw_ambient_light(view)

func _draw_quiz_outcome(view: Vector2) -> void:
	var state := QuizOutcomeStage.sample(_quiz_outcome,2.6 if _reduced else _beat_age,_picked_state=="correct")
	var actor_scale := float(state["actor_scale"])
	var duck_scale := actor_scale if state["actor"]=="duck" else 1.0
	var cat_scale := actor_scale if state["actor"]=="cat" else 1.0
	var duck_pos := Vector2(state["duck_pos"])*view
	var cat_pos := Vector2(state["cat_pos"])*view
	var prop_pos := Vector2(state["prop_pos"])*view
	var anchor_pos := Vector2(state["anchor_pos"])*view
	var prop := str(_quiz_outcome.get("prop",""))
	var anchor_prop := str(_quiz_outcome.get("anchor",""))
	var foreground := bool(state["foreground"])
	# A stationary landmark stays behind the actors, except when the explicit
	# destination is inside or behind it.
	if not anchor_prop.is_empty() and not foreground:
		QuizOutcomeStage.draw_prop(self,_cache,anchor_prop,anchor_pos,view.y*0.23,state)
	if not foreground and prop not in ["duck","cat"] and str(_quiz_outcome.get("action","")) in ["walk","jump","turn"]:
		QuizOutcomeStage.draw_prop(self,_cache,prop,prop_pos,view.y*0.25,state)
	var duck_behind_cat := prop=="duck" and foreground
	if duck_scale>0.08 and not duck_behind_cat:
		_draw_duck_character(view,duck_pos,view.y*0.37*duck_scale,_speaking and _speaker=="duck",true)
	if cat_scale>0.08:
		if _coat != "classic" and _cat_rig.is_ready(_cache):
			_cat_rig.draw_puppet(self,_cache,cat_pos,view.y*0.33*cat_scale,_current_cam_xform(view))
		elif not _cat_student_url.is_empty():
			_draw_sheet({"url":_cat_student_url,"frame":0,"cols":3,"rows":2,"animateAll":true,"loop":true},cat_pos,view.y*0.30*cat_scale,_speaking and _speaker=="cat")
	if duck_behind_cat:
		_draw_duck_character(view,duck_pos,view.y*0.37*duck_scale,_speaking and _speaker=="duck",true)
	if foreground and not anchor_prop.is_empty():
		QuizOutcomeStage.draw_prop(self,_cache,anchor_prop,anchor_pos,view.y*0.27,state)
	if prop not in ["duck","cat"] and (foreground or str(_quiz_outcome.get("action","")) not in ["walk","jump","turn"]):
		QuizOutcomeStage.draw_prop(self,_cache,prop,prop_pos,view.y*(0.25 if foreground else 0.19)*float(state["scale"]),state)
	var caption := str(_quiz_outcome.get("caption",""))
	if not caption.is_empty():
		var font := ThemeDB.fallback_font
		var size := 29
		var w := font.get_string_size(caption,HORIZONTAL_ALIGNMENT_LEFT,-1,size).x
		if w > view.x*0.85:
			size = int(size*view.x*0.85/w)
			w = font.get_string_size(caption,HORIZONTAL_ALIGNMENT_LEFT,-1,size).x
		var center := Vector2(view.x*0.5,view.y*0.963)
		draw_rect(Rect2(center-Vector2(w*0.5+18,34),Vector2(w+36,43)),Color("#fff7e4"))
		draw_string(font,center-Vector2(w*0.5,3),caption,HORIZONTAL_ALIGNMENT_LEFT,-1,size,Color("#66493b"))

func _draw_wakeup_stage(view: Vector2, bg_tex: Texture2D) -> void:
	var ws := _wakeup_state()
	var zoom := 1.0 if _reduced else float(ws["cam_zoom"])
	var focus: Vector2 = ws["cam_focus"]
	var anchor := Vector2(view.x * 0.5, view.y * 0.77)
	var cam := Transform2D(0.0, anchor - Vector2(view.x * focus.x, view.y * focus.y) * zoom).scaled_local(Vector2(zoom, zoom))
	draw_set_transform_matrix(cam)

	# The authored room moves with the camera behind the bed and both actors.
	if bg_tex:
		_draw_cover(bg_tex, view)
	else:
		draw_rect(Rect2(0.0, view.y * 0.52, view.x, view.y * 0.37), Color("#f6ebd5"), true)
		draw_rect(Rect2(0.0, view.y * 0.89, view.x, view.y * 0.14), Color("#d7b48a"), true)
		draw_line(Vector2(0.0, view.y * 0.89), Vector2(view.x, view.y * 0.89), Color("#a88259"), 3.0)

	# A watercolor bed uses the existing bed bounds, leaving the wake-up rig unchanged.
	var bed_tex := _cache.get_cached(QuizOutcomeStage.asset_url("bed"))
	if bed_tex:
		draw_texture_rect(bed_tex,Rect2(view.x*0.08,view.y*0.66,view.x*0.41,view.y*0.25),false)
	else:
		# Fixed bed frame, headboard, pillow and mattress (same position across class-1 & class-5).
		var bed_x := view.x * 0.08
		var bed_w := view.x * 0.41
		var mat_y := view.y * 0.81
		draw_rect(Rect2(bed_x, view.y * 0.67, view.x * 0.032, view.y * 0.25), Color("#8c5c38"), true)
		draw_rect(Rect2(bed_x + bed_w - view.x * 0.025, view.y * 0.78, view.x * 0.025, view.y * 0.14), Color("#8c5c38"), true)
		draw_rect(Rect2(bed_x + view.x * 0.025, mat_y, bed_w - view.x * 0.04, view.y * 0.065), Color("#fffaf0"), true)
		draw_rect(Rect2(bed_x + view.x * 0.025, mat_y, bed_w - view.x * 0.04, view.y * 0.065), Color("#c9b08e"), false, 2.5)
		draw_rect(Rect2(bed_x + view.x * 0.02, mat_y + view.y * 0.055, bed_w - view.x * 0.03, view.y * 0.028), Color("#9d6b43"), true)
		# Pillow on the left end of the bed.
		draw_rect(Rect2(bed_x + view.x * 0.04, mat_y - view.y * 0.032, view.x * 0.11, view.y * 0.036), Color("#fff6e3"), true)
		draw_rect(Rect2(bed_x + view.x * 0.04, mat_y - view.y * 0.032, view.x * 0.11, view.y * 0.036), Color("#cbb395"), false, 2.0)

	# Empty slippers on the floor right beside the bed edge.
	if bool(ws["slippers_empty"]):
		var sy := view.y * 0.925
		for sx in [view.x * 0.50, view.x * 0.555]:
			draw_rect(Rect2(sx - 18.0, sy - 8.0, 36.0, 14.0), Color("#d98b6c"), true)
			draw_rect(Rect2(sx - 18.0, sy - 8.0, 36.0, 14.0), Color("#6b3c2c"), false, 2.0)
			draw_rect(Rect2(sx - 10.0, sy - 5.0, 20.0, 6.0), Color("#f5d7c4"), true)

	# Bedside alarm clock (only shows time, never "wake up" / "get up" keywords).
	var alarm_p: Vector2 = ws["alarm_pos"]
	var ring := float(ws["alarm_ring"])
	var clk := Vector2(view.x * alarm_p.x, view.y * alarm_p.y)
	if ring > 0.05 and not _reduced:
		clk += Vector2(sin(_beat_age * 52.0) * 5.0 * ring, -absf(sin(_beat_age * 24.0)) * 9.0 * ring)
	draw_circle(clk, 26.0, Color("#e86c52"), true)
	draw_circle(clk, 20.0, Color("#fff8e7"), true)
	draw_circle(clk, 26.0, Color("#5c3224"), false, 2.5)
	var clock_text := str(ws["clock_time"])
	if not clock_text.is_empty():
		draw_string(ThemeDB.fallback_font, clk + Vector2(-22.0, 5.0), clock_text, HORIZONTAL_ALIGNMENT_CENTER, 44, 13, Color("#4b2e21"))
	if ring > 0.15 and not _reduced:
		for side in [-1.0, 1.0]:
			draw_line(clk + Vector2(side * 28.0, -18.0), clk + Vector2(side * 38.0, -28.0), Color("#e69528"), 3.0, true)

	# Draw Duck on the left and Cat on the right using the existing watercolor rigs.
	var bounce := sin(_hop * PI) * view.y * 0.05 if _hop > 0.0 else 0.0
	var duck_p: Vector2 = ws["duck_pos"]
	var cat_p: Vector2 = ws["cat_pos"]
	var duck_pos := Vector2(view.x * duck_p.x, view.y * duck_p.y - bounce)
	var cat_pos := Vector2(view.x * cat_p.x, view.y * cat_p.y)
	var duck_h := view.y * 0.36
	var cat_h := view.y * 0.33
	_duck_rig.draw_puppet(self, _cache, duck_pos, duck_h, cam)
	_cat_rig.draw_puppet(self, _cache, cat_pos, cat_h, cam)

	# Reset to screen space so the wall chalkboard & React subtitles never shift on close-ups.
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	draw_rect(Rect2(0.0, 0.0, view.x, view.y * 0.545), Color("#fbf5e8"), true)
	_draw_wall_chalkboard(view)
	_draw_tips_fx(duck_pos, view)
	_draw_ambient_light(view)

# The prop and acting cues share authored semantic beat IDs, not lesson
# array positions. Old cached clients retain their previous seven-beat cues.
# The choice's semantic beat ID controls the whole action. The actor does
# exactly what was requested, rather than playing a generic red/green reaction.
func _take_state() -> Dictionary:
	var age := 2.6 if _reduced else _beat_age
	var state := {"duck": _duck_action, "cat": "student", "cat_pos": Vector2(0.74, 0.79), "cake": "duck", "bite": false, "stairs": false}
	match _tips_beat_id:
		"take-scene-offer", "take-scene-quiz":
			state.merge({"duck": "pickup", "cat": "shared_think"}, true)
		"take-scene-hold", "take-scene-stay", "take-scene-repeat", "take-hold":
			state.merge({"duck": "nod", "cat": "pickup", "cake": "handoff"}, true)
		"take-scene-upstairs", "take-carry":
			var climb := smoothstep(0.55, 1.9, age)
			state.merge({"duck": "shared_surprised", "cat": "pickup" if age < 0.55 else "walk", "cat_pos": Vector2(lerpf(0.74, 1.12, climb), lerpf(0.79, 0.65, climb)), "cake": "handoff", "stairs": true}, true)
		"take-scene-take":
			state.merge({"duck": "point", "cat": "pickup", "cake": "cat"}, true)
		"take-scene-bite", "take-scene-too-late", "take-bite":
			state.merge({"duck": "shared_surprised", "cat": "pickup" if age < 1.35 else "cheer", "cake": "mouth", "bite": age >= 1.35}, true)
		"take-scene-lunch":
			state.merge({"duck": "shake", "cat": "shared_think", "cake": "mouth", "bite": true}, true)
	return state

func _draw_take_stage(view: Vector2, duck_pos: Vector2, duck_h: float) -> void:
	var state := _take_state()
	var age := 2.6 if _reduced else _beat_age
	var cat_pos := Vector2(state["cat_pos"]) * view
	if bool(state["stairs"]):
		# Four visible steps make the direction of the mistake unmistakable.
		for i in range(4):
			var x := view.x * (0.82 + i * 0.052)
			var y := view.y * (0.80 - i * 0.037)
			draw_rect(Rect2(x, y, view.x * 0.058, view.y * 0.12 + i * view.y * 0.037), Color("#ba8757"))
			draw_rect(Rect2(x, y, view.x * 0.058, view.y * 0.012), Color("#ecc394"))
	_draw_duck_character(view, duck_pos, duck_h, _speaking and _speaker == "duck", true)
	if _coat != "classic" and _cat_rig.is_ready(_cache):
		_cat_rig.draw_puppet(self, _cache, cat_pos, view.y * 0.35, _current_cam_xform(view))
	elif not _cat_student_url.is_empty():
		var cat_spec := {"url": _cat_student_url, "frame": 0, "cols": 3, "rows": 2, "animateAll": true, "loop": true}
		_draw_sheet(cat_spec, cat_pos, view.y * 0.28, _speaker == "cat" and _speaking)
	var duck_grip := duck_pos + Vector2(view.x * 0.10, -view.y * 0.10)
	var cat_grip := cat_pos + Vector2(-view.x * 0.075, -view.y * 0.10)
	if _coat != "classic" and _duck_rig.is_ready(_cache) and _cat_rig.is_ready(_cache):
		duck_grip = _duck_rig.grip
		cat_grip = _cat_rig.grip
	var cake_pos := duck_grip
	var cake_height := view.y * 0.13
	if state["cake"] == "cat":
		cake_pos = cat_grip
	elif state["cake"] == "handoff":
		cake_pos = duck_grip.lerp(cat_grip, smoothstep(0.0, 0.50, age))
	elif state["cake"] == "mouth":
		var handoff := duck_grip.lerp(cat_grip, smoothstep(0.0, 0.45, age))
		var mouth := cat_pos + Vector2(-view.x * 0.035, -view.y * 0.22)
		cake_pos = handoff.lerp(mouth, smoothstep(0.55, 1.35, age))
		if bool(state["bite"]):
			cake_pos = cat_grip
			cake_height *= 0.48
			# A visible burst of crumbs and a much smaller remaining piece.
			for i in range(7):
				var progress := clampf((age - 1.35) / 0.85, 0.0, 1.0)
				var angle := float(i) * 0.77 + 0.4
				var offset := Vector2(cos(angle), -sin(angle)) * view.y * (0.028 + progress * 0.12)
				draw_circle(mouth + offset, view.y * 0.008, Color("#be8656"))
	_draw_prop_texture(TAKE_CAKE_URL, cake_pos, cake_height)

func _pizza_state() -> Dictionary:
	var beat := _tips_beat_id
	if beat.begins_with("get-") or beat.is_empty():
		beat = str({0: "pizza-last-slice", 1: "pizza-get", 2: "pizza-give", 3: "pizza-return", 4: "pizza-offer-crust", 5: "pizza-return", 6: "pizza-recap"}.get(_tips_beat, "pizza-last-slice"))
	var state := {"from": "table", "to": "table", "crust": false, "duck": "idle", "cat": "student"}
	match beat:
		"pizza-last-slice":
			state.merge({"duck": "shared_surprised", "cat": "point"}, true)
		"pizza-get":
			state.merge({"from": "table", "to": "duck", "duck": "pickup", "cat": "shared_surprised"}, true)
		"pizza-ask":
			state.merge({"from": "duck", "to": "duck", "duck": "pickup", "cat": "wave"}, true)
		"pizza-give":
			state.merge({"from": "duck", "to": "cat", "duck": "point", "cat": "pickup"}, true)
		"pizza-eat":
			state.merge({"from": "cat", "to": "cat", "duck": "idle", "cat": "pickup"}, true)
		"pizza-offer-crust":
			state.merge({"from": "cat", "to": "cat", "crust": true, "duck": "shared_surprised", "cat": "pickup"}, true)
		"pizza-return":
			state.merge({"from": "cat", "to": "duck", "crust": true, "duck": "pickup", "cat": "point"}, true)
		"pizza-contrast", "pizza-meaning", "pizza-quiz", "pizza-repeat", "pizza-recap":
			state.merge({"from": "duck", "to": "duck", "crust": true, "duck": _duck_action, "cat": "student"}, true)
	return state

func _draw_pizza_handoff(view: Vector2) -> void:
	var pizza := _pizza_state()
	var t := 1.0 if _reduced else smoothstep(0.0, 0.85, _beat_age)
	var positions := {
		"table": Vector2(view.x * 0.55, view.y * 0.69),
		"duck": Vector2(view.x * 0.43, view.y * 0.69),
		"cat": Vector2(view.x * 0.67, view.y * 0.69)
	}
	if _guided and _coat != "classic" and _duck_rig.is_ready(_cache) and _cat_rig.is_ready(_cache):
		positions["duck"] = _duck_rig.grip
		positions["cat"] = _cat_rig.grip
	var from: Vector2 = positions[pizza["from"]]
	var to: Vector2 = positions[pizza["to"]]
	var center := from.lerp(to, t)
	if pizza["from"] != pizza["to"] and not _reduced:
		center.y -= sin(t * PI) * view.y * 0.035
	var is_crust: bool = pizza["crust"]
	var r := view.y * 0.045
	# Small, warm illustrated prop, scaled in stage coordinates (not a UI icon).
	var crust := PackedVector2Array([center + Vector2(-r, -r * 0.6), center + Vector2(r, -r * 0.6), center + Vector2(r * 0.82, -r * 0.23), center + Vector2(-r * 0.82, -r * 0.23)])
	draw_colored_polygon(crust, Color("#a76b38"))
	if not is_crust:
		var cheese := PackedVector2Array([center + Vector2(-r * 0.82, -r * 0.26), center + Vector2(r * 0.82, -r * 0.26), center + Vector2(0.0, r * 1.05)])
		draw_colored_polygon(cheese, Color("#edc867"))
		draw_polyline(PackedVector2Array([cheese[0], cheese[2], cheese[1]]), Color("#b8763c"), maxf(1.5, r * 0.05), true)
		for offset in [Vector2(-0.32, -0.05), Vector2(0.31, -0.02), Vector2(0.0, 0.47)]:
			draw_circle(center + offset * r, r * 0.15, Color("#ad563e"))
	draw_line(center + Vector2(-r * 0.85, -r * 0.54), center + Vector2(r * 0.85, -r * 0.54), Color("#e3a65f"), maxf(2.0, r * 0.09), true)

func _sample_theater_shot() -> Dictionary:
	var shot := {
		"duck": _base_duck_pose,
		"cat": _base_cat_pose,
		"zoom": _target_zoom,
		"focus": _target_focus,
		"duckX": _target_duck_x,
		"catX": _target_cat_x,
	}
	# Keep both silhouettes in the frame through the usual mid-line camera cue.
	if not _fitting.is_empty():
		shot["duck"] = _fitting[0]
		shot["cat"] = _fitting[1]
		return shot
	if _reduced:
		return shot
	var ms := _beat_age * 1000.0
	if _duck_loop_poses.size() > 0 and not _choosing:
		var idx := int(floor(ms * _duck_loop_fps / 1000.0)) % _duck_loop_poses.size()
		shot["duck"] = str(_duck_loop_poses[idx])
	for cue in _cues:
		if typeof(cue) != TYPE_DICTIONARY:
			continue
		if float(cue.get("ms", 0.0)) > ms:
			break
		if cue.has("duck"):
			shot["duck"] = str(cue["duck"])
		if cue.has("cat"):
			shot["cat"] = str(cue["cat"])
		if cue.has("zoom"):
			shot["zoom"] = float(cue["zoom"])
		if cue.has("focus"):
			shot["focus"] = float(cue["focus"])
		if cue.has("duckX"):
			shot["duckX"] = float(cue["duckX"])
		if cue.has("catX"):
			shot["catX"] = float(cue["catX"])
	return shot

func _draw_theater_stage(view: Vector2) -> void:
	var shot := _sample_theater_shot()
	_target_zoom = 1.0 if _reduced else clampf(float(shot["zoom"]), 1.0, 1.14)
	_target_focus = clampf(float(shot["focus"]), 0.44, 0.56)
	_target_duck_x = clampf(float(shot["duckX"]), 0.28, 0.44)
	_target_cat_x = clampf(float(shot["catX"]), 0.56, 0.72)

	var shake_vec := Vector2.ZERO
	if _shake_timer > 0.0 and not _reduced:
		shake_vec = Vector2(sin(_elapsed * 55.0), cos(_elapsed * 48.0)) * (_cam_shake * 2.5 * (_shake_timer / 0.28))

	var bg := _cache.get_cached(_bg_url)
	if bg != null:
		_last_bg_tex = bg
	elif _last_bg_tex != null:
		bg = _last_bg_tex
	if bg:
		_draw_cover(bg, view)

	var duck_pose := str(shot["duck"])
	var cat_pose := str(shot["cat"])
	var close_up := duck_pose == "grateful_handshake"
	var duck_spec: Dictionary = _cue_sheets.get("duck:" + duck_pose, _duck_sheet)
	var cat_spec: Dictionary = _cue_sheets.get("cat:" + cat_pose, _cat_sheet)
	var breath := 0.0 if _reduced else sin(_elapsed * 3.2) * view.y * 0.008

	if not close_up:
		var cat_pos := Vector2(view.x * _cat_x, view.y * 0.54 + breath * 0.65) + shake_vec
		if _theater_scene == "dishwash" or _coat == "classic" or not _cat_rig.is_ready(_cache):
			_draw_sheet(cat_spec, cat_pos, view.y * 0.40, _speaker == "cat" and _speaking)
		else:
			_draw_cat_character(view, cat_pos, view.y * 0.40, _speaker == "cat" and _speaking)

	var duck_x := 0.5 if close_up else _duck_x
	var duck_y := 0.44 if close_up else (0.50 if duck_pose == "lunge" else 0.54)
	# Leave room for the resting fingertips at the crest of the breathing cycle.
	if not close_up and _theater_scene != "dishwash" and _coat != "classic" and _duck_rig.is_ready(_cache):
		duck_y -= 0.012
	var duck_h := view.y * (0.60 if close_up else 0.46)
	var duck_pos := Vector2(view.x * duck_x, view.y * duck_y + breath) + shake_vec
	if close_up or _theater_scene == "dishwash" or _coat == "classic" or not _duck_rig.is_ready(_cache):
		_draw_sheet(duck_spec, duck_pos, duck_h, _speaker == "duck" and _speaking)
	else:
		_draw_duck_character(view, duck_pos, duck_h, _speaker == "duck" and _speaking, true)

	# Foreground counter / tabletop occludes feet cleanly
	var table_y := view.y * 0.69
	if _theater_scene == "dishwash":
		draw_rect(Rect2(0.0, table_y, view.x, view.y - table_y), Color("#d8e3e6"), true)
		draw_line(Vector2(0.0, table_y), Vector2(view.x, table_y), Color("#46606b"), 3.0)
		# A drawn sink anchors the action; use authored dish artwork for the growing pile.
		var sink := Rect2(view.x * 0.11, table_y + view.y * 0.018, view.x * 0.48, view.y * 0.095)
		draw_rect(sink, Color("#8ebbc5"), true)
		draw_rect(Rect2(sink.position + Vector2(4.0, 8.0), sink.size - Vector2(8.0, 12.0)), Color("#d9eff0"), true)
		var plates := int(_theater_props.get("dirtyDishesCount", 0))
		var stack_url := str(_theater_prop_urls.get("dishes_stack", ""))
		if plates > 0:
			var stack_h: float = view.y * (0.055 + 0.016 * mini(plates, 7))
			_draw_prop_texture(stack_url, Vector2(view.x * 0.72, table_y + view.y * 0.065 - stack_h * 0.26), stack_h)
	else:
		var table_tex := _cache.get_cached(CAFE_TABLE_URL)
		if table_tex != null:
			# Extend horizontally beyond 0..view.x so camera zoom/shake never exposes an edge
			draw_texture_rect(table_tex, Rect2(-view.x * 0.10, table_y - view.y * 0.015, view.x * 1.20, view.y * 0.34), false)
		else:
			draw_rect(Rect2(-view.x * 0.10, table_y, view.x * 1.20, view.y - table_y + 40.0), Color("#c89a6a"), true)
			draw_line(Vector2(-view.x * 0.10, table_y), Vector2(view.x * 1.10, table_y), Color("#4d3626"), 3.0)
		var center_prop := str(_theater_props.get("centerProp", ""))
		if not center_prop.is_empty() and _theater_prop_urls.has(center_prop):
			var cx := float(_theater_props.get("centerPropX", 0.50))
			var cp := Vector2(view.x * cx, table_y + view.y * 0.07)
			_draw_contact_shadow(cp + Vector2(0.0, view.y * 0.06), view.x * 0.075, view.y * 0.016)
			_draw_prop_texture(str(_theater_prop_urls[center_prop]), cp, view.y * 0.17)
		if _theater_props.has("billOnTable") and not close_up and _theater_prop_urls.has("coffee"):
			var c1 := Vector2(view.x * 0.16, table_y + view.y * 0.07)
			var c2 := Vector2(view.x * 0.25, table_y + view.y * 0.15)
			_draw_contact_shadow(c1 + Vector2(0.0, view.y * 0.042), view.x * 0.045, view.y * 0.012)
			_draw_prop_texture(str(_theater_prop_urls["coffee"]), c1, view.y * 0.10)
			_draw_contact_shadow(c2 + Vector2(0.0, view.y * 0.038), view.x * 0.040, view.y * 0.011)
			_draw_prop_texture(str(_theater_prop_urls["coffee"]), c2, view.y * 0.09)
		var cake_count := int(_theater_props.get("cakeCount", 0))
		if cake_count > 0 and _theater_prop_urls.has("cake"):
			var slide := float(_theater_props.get("cakeSlideOut", 0.0))
			var cake_x := view.x * (0.48 + slide * 0.36)
			_draw_contact_shadow(Vector2(cake_x, table_y + view.y * 0.09), view.x * 0.065, view.y * 0.015)
			for i in range(min(cake_count, 8)):
				_draw_prop_texture(str(_theater_prop_urls["cake"]), Vector2(cake_x + (i % 2) * 14.0, table_y + view.y * 0.04 - float(i) * view.y * 0.028), view.y * 0.11)
		var on_table := bool(_theater_props.get("billOnTable", false)) and not close_up
		var pass_bill := (on_table and _coat != "classic" and _cat_rig.is_ready(_cache)
			and _base_cat_pose == "set_down" and _theater_prop_urls.has("bill") and not _reduced)
		if pass_bill and cat_pose in ["present_bill", "set_down"]:
			var drop := 0.0 if cat_pose == "present_bill" else smoothstep(0.37, 0.74, _beat_age)
			var destination := Vector2(view.x * 0.78, table_y + view.y * 0.08)
			_draw_prop_texture(str(_theater_prop_urls["bill"]), _cat_rig.grip.lerp(destination, drop), view.y * 0.13)
		elif on_table and cat_pose != "present_bill":
			var long_len := float(_theater_props.get("longBillLength", 0.0))
			if long_len > 0.04 and _theater_prop_urls.has("long_bill"):
				_draw_prop_texture(str(_theater_prop_urls["long_bill"]), Vector2(view.x * 0.80, table_y + view.y * (0.08 + long_len * 0.10)), view.y * (0.14 + long_len * 0.22))
			elif _theater_prop_urls.has("bill"):
				var bp := Vector2(view.x * 0.78, table_y + view.y * 0.08)
				_draw_contact_shadow(bp + Vector2(0.0, view.y * 0.048), view.x * 0.055, view.y * 0.013)
				_draw_prop_texture(str(_theater_prop_urls["bill"]), bp, view.y * 0.13)

	_draw_theater_fx(duck_pos, view)
	_draw_ambient_light(view)

func _draw_contact_shadow(center: Vector2, rx: float, ry: float) -> void:
	var pts := PackedVector2Array()
	for i in range(16):
		var a: float = float(i) * TAU / 16.0
		pts.append(center + Vector2(cos(a) * rx, sin(a) * ry))
	draw_colored_polygon(pts, Color(0.24, 0.15, 0.08, 0.22))

func _draw_ambient_light(view: Vector2) -> void:
	# Soft warm diagonal sunlight shaft from top-left window
	var ray1 := PackedVector2Array([
		Vector2(-view.x * 0.05, 0.0),
		Vector2(view.x * 0.28, 0.0),
		Vector2(view.x * 0.62, view.y * 0.85),
		Vector2(view.x * 0.22, view.y * 0.85),
	])
	draw_colored_polygon(ray1, Color(1.0, 0.96, 0.82, 0.085))
	var ray2 := PackedVector2Array([
		Vector2(view.x * 0.10, 0.0),
		Vector2(view.x * 0.22, 0.0),
		Vector2(view.x * 0.48, view.y * 0.75),
		Vector2(view.x * 0.34, view.y * 0.75),
	])
	draw_colored_polygon(ray2, Color(1.0, 0.98, 0.88, 0.06))
	if _reduced:
		return
	# Gentle drifting golden dust motes in the sunbeam
	for i in range(6):
		var phase: float = float(i) * 1.37
		var mx: float = view.x * (0.14 + fmod(float(i) * 0.11 + _elapsed * 0.012, 0.44))
		var my: float = view.y * (0.16 + fmod(float(i) * 0.13 + sin(_elapsed * 0.6 + phase) * 0.04, 0.52))
		var alpha: float = 0.22 + 0.16 * sin(_elapsed * 1.7 + phase)
		draw_circle(Vector2(mx, my), maxf(2.0, view.x * 0.0042), Color(1.0, 0.97, 0.84, alpha))

func _draw_theater_fx(anchor: Vector2, view: Vector2) -> void:
	if _fx == "none":
		return
	var bob := 0.0 if _reduced else sin(_elapsed * 5.0) * view.y * 0.012
	var pos := anchor + Vector2(view.x * 0.16, -view.y * 0.20 + bob)
	var r := view.y * 0.024
	if _fx == "sweat":
		draw_circle(pos, r, Color("#6ec6f5"))
	elif _fx == "sparkle":
		draw_circle(pos, r, Color("#f7d154"))
		draw_circle(pos + Vector2(r * 1.4, -r), r * 0.5, Color("#fff5cc"))
	elif _fx == "shock":
		draw_line(pos + Vector2(-r, -r), pos + Vector2(r, r), Color("#e0533c"), 4.0)
		draw_line(pos + Vector2(r, -r), pos + Vector2(-r, r), Color("#e0533c"), 4.0)
	elif _fx == "bubbles":
		for i in range(4):
			var by := -float(i) * r * 1.8 - (0.0 if _reduced else fmod(_elapsed * 40.0 + i * 18.0, 48.0))
			draw_circle(pos + Vector2((i - 1.5) * r, by), r * 0.65, Color(0.85, 0.96, 1.0, 0.65))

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
		var alpha: float = 1.0 - (float(p["life"]) / maxf(0.01, float(p["max"])))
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
	var dst_size := Vector2(height * (cell.x / maxf(1.0, cell.y)), height) * pulse
	var dst := Rect2(center - dst_size * 0.5, dst_size)
	draw_texture_rect_region(tex, dst, src)
