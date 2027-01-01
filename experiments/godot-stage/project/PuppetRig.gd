class_name PuppetRig
extends RefCounted

## Positions use the original v3 art's design units. Both actors face the
## centre of the stage. The nearer arm always crosses in front of the torso.
var duck: bool
var near: ArmRig
var far: ArmRig
var face: FaceRig
var _parts: Dictionary
var _time := 0.0
var _age := 0.0
var _action := ""
var _head := 0.0
var _body := 0.0
var _lift := 0.0
var _stride := 0.0
var _breath := 0.0
var _accent := 0.0
var _velocity := 0.0
var _charm := ""
var grip := Vector2.ZERO

func _init(is_duck: bool, parts: Dictionary) -> void:
	duck = is_duck
	_parts = parts
	near = ArmRig.new(duck, duck)
	far = ArmRig.new(duck, not duck)
	face = FaceRig.new(1.85 if duck else 3.45)

func prefetch(cache: AssetCache) -> void:
	for url in _parts.values():
		cache.request_texture(url)

func is_ready(cache: AssetCache) -> bool:
	for url in _parts.values():
		if cache.get_cached(url) == null:
			return false
	return true

# One-shot keyframes run on local gesture time, independent of the idle clock.
func _beat(start: float, peak: float, hold: float, finish: float) -> float:
	return smoothstep(start, peak, _age) * (1.0 - smoothstep(hold, finish, _age))

func _gesture(pose: String, speaking: bool, choosing: bool) -> String:
	if choosing:
		return "listen"
	match pose.trim_prefix("shared_"):
		"talk", "student", "idle", "blink", "":
			return "talk" if speaking else "idle"
		"greet", "wave", "order_excited": return "wave"
		"point", "point_menu", "two_please", "write", "aha", "accuse": return "point"
		"listen", "look_up", "side_eye": return "listen"
		"think", "check_bill", "peek_wallet", "sneaky_wallet", "squint", "smirk": return "think"
		"shock", "notice", "wallet_shock", "wide_shock", "dishes_shock", "surprised": return "shock"
		"jump", "happy", "dance", "celebrate", "cheer", "proud_plate": return "jump"
		"shrug", "explain", "present_bill", "guilty_grin": return "explain"
		"hold_cup", "sip_coffee", "carry_cakes", "snatch_cakes", "set_down", "add_dishes", "reach_cake", "ready_reach", "lunge", "pickup": return "pickup"
		"walk", "walk_in", "apology_step_back": return "walk"
		"fold", "pocket_left", "pocket_right", "both_pockets", "arms_crossed", "hide_wallet", "belly_rub": return "fold"
		"sulk", "sleep", "sad_slump", "clean_plate_sigh", "shake": return "shake"
		"nod": return "nod"
		_: return "talk" if speaking else "idle"

func restart_gesture() -> void:
	_age = 0.0

func step(delta: float, pose: String, speaking: bool, choosing: bool, reduced: bool) -> void:
	var action := _gesture(pose, speaking, choosing)
	var dt := clampf(delta, 0.0, 0.1)
	if action != _action:
		_age = 0.0
		_action = action
	_age = 0.42 if reduced else _age + dt
	_time = 0.0 if reduced else _time + dt
	face.step(dt, speaking and not choosing, reduced)
	var look := 1.0 if duck else -1.0
	_breath = 0.0 if reduced else sin(_time * 2.35 + (0.0 if duck else 1.4))
	var head := _breath * 0.014
	var body := _breath * 0.009
	var lift := 0.0
	var stride := 0.0
	var rest := Vector3(0.70, 0.10, -0.07)
	var front := rest
	var back := Vector3(0.64, 0.14, -0.06)
	match action:
		"listen":
			head = -0.095 + 0.105 * _beat(0.08, 0.26, 0.30, 0.53)
			body = 0.025
		"talk":
			# Look, extend on the stressed word, hold, then return once.
			var phrase := _beat(0.10, 0.44, 0.88, 1.42)
			var emphasis := _beat(1.52, 1.76, 1.92, 2.34)
			head = -0.07 * phrase + 0.08 * emphasis
			body = 0.055 * _beat(0.0, 0.27, 0.85, 1.50)
			back = back.lerp(far.solve(60, 26, 0.12, true), phrase + emphasis * 0.57)
		"nod":
			head = 0.20 * _beat(0.03, 0.23, 0.26, 0.49) - 0.04 * _beat(0.46, 0.60, 0.62, 0.80)
			lift = -4.0 * _beat(0.08, 0.27, 0.29, 0.48)
		"shake":
			head = -0.16 * _beat(0.0, 0.14, 0.18, 0.34) + 0.19 * _beat(0.21, 0.42, 0.45, 0.68) - 0.08 * _beat(0.52, 0.71, 0.72, 0.94)
			body = 0.05
		"wave":
			var sweep := _beat(0.27, 0.44, 0.47, 0.65) + _beat(0.65, 0.82, 0.85, 1.05)
			back = back.lerp(far.solve(61 - sweep * 10, -21, 0.08 + sweep * 0.4, true), _beat(0.0, 0.26, 1.04, 1.39))
			head = 0.07
			body = -0.04
		"explain":
			front = near.solve(55, 35, 0.20, true)
			back = far.solve(64, 19, 0.19, true)
			head = -0.07
		"point":
			head = -0.085
			body = 0.06
			back = far.solve(72, -10, -0.14, true)
		"think":
			# Fold inwards, then turn the palm up beneath the chin.
			head = -0.11
			body = -0.025
			front = near.solve(-31, 6, -0.45) if duck else near.solve(-29, 13, -0.33)
		"shock":
			front = near.solve(54, -10, 0.12, true)
			back = far.solve(57, -6, 0.15, true)
			head = -0.13
			lift = 10 * _beat(0.0, 0.13, 0.15, 0.39)
		"jump":
			var up := _beat(0.10, 0.31, 0.34, 0.63)
			var load := _beat(0.0, 0.07, 0.09, 0.17) + _beat(0.52, 0.64, 0.66, 0.82)
			lift = 29 * up - 7 * load
			head = -0.1 * up
			front = front.lerp(near.solve(62, -29, 0.08, true), up)
			back = back.lerp(far.solve(56, -35, 0.11, true), up)
		"pickup":
			var reach := _beat(0.0, 0.29, 0.38, 0.77)
			head = 0.12 * reach
			body = 0.10 * reach
			back = far.solve(59, 5, 0.23, true).lerp(far.solve(48, 54, -0.1, true), reach)
		"fold":
			front = near.solve(-32, 42, -0.04)
			back = far.solve(-29, 44, -0.04)
			head = 0.075
		"walk":
			stride = 0.32 * sin(_age * 8.5)
			front += Vector3.ONE * stride
			back -= Vector3.ONE * stride
			body = 0.045
			lift = absf(stride) * 14.0

	var old_head := _head
	var ease := 1.0 if reduced else 1.0 - exp(-dt * 15.0)
	_head = lerpf(_head, head * look, ease)
	_body = lerpf(_body, body * look, ease)
	_lift = lerpf(_lift, lift, ease)
	_stride = lerpf(_stride, stride, ease)
	# Different response times let the shoulder lead and the wrist settle last.
	var speed := 23.0 if action == "shock" else 13.0
	var follow := Vector3.ONE if reduced else Vector3(
		1.0 - exp(-dt * speed), 1.0 - exp(-dt * speed * 0.80), 1.0 - exp(-dt * speed * 0.63))
	near.angles += (front - near.angles) * follow
	far.angles += (back - far.angles) * follow
	if reduced:
		_accent = 0.0
		_velocity = 0.0
	elif duck:
		_velocity -= (_head - old_head) * 0.48
		_velocity += (-48.0 * _accent - 7.5 * _velocity) * dt
		_accent = clampf(_accent + _velocity * dt, -0.42, 0.42)
	else:
		_accent = sin(_time * 2.8) * (0.13 if choosing else 0.25)

func draw_puppet(canvas: CanvasItem, cache: AssetCache, center: Vector2, height: float, cam: Transform2D) -> void:
	var u := height / (460.0 if duck else 420.0)
	var root := Transform2D(0.0, center).scaled_local(Vector2.ONE * u)
	root = root.translated_local(Vector2(0, 12 - _lift))
	var torso := Transform2D(_body, Vector2(0, 52 if duck else 48))
	torso = torso.scaled_local(Vector2(1.0 + 0.009 * _breath, 1.0 - 0.012 * _breath))
	var actor := cam * root * torso
	if not duck:
		_part(canvas, actor, cache.get_cached(_parts.tail), Vector2(64, 34), _accent, Vector2(34, -44), 0.56)
	var feet := 134 if duck else 122
	_part(canvas, cam * root, cache.get_cached(_parts.foot_l), Vector2(-34, feet), _stride, Vector2(0, 26), 0.50)
	_part(canvas, cam * root, cache.get_cached(_parts.foot_r), Vector2(34, feet), -_stride, Vector2(0, 26), 0.50)
	canvas.draw_set_transform_matrix(actor)
	far.draw(canvas, cache.get_cached(_parts.wing_r if duck else _parts.paw_l))
	grip = root * torso * (far.wrist() + far.palm_offset())
	_part(canvas, actor, cache.get_cached(_parts.body), Vector2.ZERO, 0, Vector2.ZERO, 0.58)
	var neck := Vector2(2, -76) if duck else Vector2(-2, -72)
	var head := actor * Transform2D(_head, neck)
	canvas.draw_set_transform_matrix(head.translated_local(Vector2(0, -58 if duck else -52)))
	face.draw(canvas, cache.get_cached(_parts.head), 0.66 if duck else 0.64, duck)
	canvas.draw_set_transform_matrix(actor)
	near.draw(canvas, cache.get_cached(_parts.wing_l if duck else _parts.paw_r))
	if duck:
		var star := cache.get_cached(_charm)
		if star == null:
			star = cache.get_cached(_parts.star)
		_part(canvas, head, star, Vector2(0, -152), _accent, Vector2(0, -26), 0.34)
	canvas.draw_set_transform_matrix(cam)

func _part(canvas: CanvasItem, parent: Transform2D, tex: Texture2D, pivot: Vector2,
		angle: float, offset: Vector2, sc: float) -> void:
	if tex == null:
		return
	canvas.draw_set_transform_matrix(parent * Transform2D(angle, pivot))
	var size := tex.get_size() * sc
	canvas.draw_texture_rect(tex, Rect2(offset - size * 0.5, size), false)
