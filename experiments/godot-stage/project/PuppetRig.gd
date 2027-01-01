class_name PuppetRig
extends RefCounted

## Positions use the original v3 art's design units. Both actors face the
## centre of the stage. The nearer arm always crosses in front of the torso.
const FITTING_ACTIONS := ["measure", "try_on", "dodge_sleeve", "wrong_card", "quote_price",
	"flap", "wind", "stuck", "inspect_fit"]
const WAKEUP_ACTIONS := ["wake_alarm", "wake_awake", "wake_blink", "wake_throw", "wake_getup",
	"wake_stand", "cat_alarm", "cat_wait", "cat_point_eyes", "cat_catch_quilt", "cat_fold_lie"]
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
var _recline := 0.0
var _stride := 0.0
var _breath := 0.0
var _accent := 0.0
var _pop := 0.0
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

# Stagger the wing strokes. Leave a wide, readable silhouette on landing.
func _stroke(t: float) -> float:
	return (smoothstep(0.24, 0.42, t) - smoothstep(0.47, 0.68, t)
		+ smoothstep(0.68, 0.90, t) - smoothstep(1.00, 1.18, t)
		+ smoothstep(1.18, 1.34, t) - smoothstep(1.40, 1.58, t)
		+ 0.59 * smoothstep(1.58, 1.84, t))

func _gesture(pose: String, speaking: bool, choosing: bool) -> String:
	if pose in WAKEUP_ACTIONS:
		return pose
	if choosing:
		return "listen"
	if pose in FITTING_ACTIONS:
		return pose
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
	if reduced and action in FITTING_ACTIONS:
		_age = 2.15
	_time = 0.0 if reduced else _time + dt
	face.step(dt, speaking and not choosing, reduced)
	var look := 1.0 if duck else -1.0
	_breath = 0.0 if reduced else sin(_time * 2.35 + (0.0 if duck else 1.4))
	var head := _breath * 0.014
	var body := _breath * 0.009
	var lift := 0.0
	var recline := 0.0
	var stride := 0.0
	var rest := Vector3(0.70, 0.10, -0.07)
	var front := rest
	var back := Vector3(0.64, 0.14, -0.06)
	_pop = 0.0
	match action:
		"wake_alarm":
			recline = 1.0
			body = 0.0
			if not reduced and _age < 0.28:
				face.squeeze(1.0)
				head = 0.0
			else:
				face.open_wide()
				head = -0.14 * _beat(0.82, 1.02, 1.18, 1.38) + 0.14 * _beat(1.32, 1.52, 1.72, 1.98)
				front = front.lerp(near.solve(-20, 26, -0.10), smoothstep(0.82, 1.12, _age))
		"wake_awake":
			recline = 1.0
			body = 0.0
			face.open_wide()
		"wake_blink":
			recline = 1.0
			body = 0.0
			face.squeeze(_beat(0.45, 0.56, 0.64, 0.78))
		"wake_throw":
			var sit := 1.0 if reduced else smoothstep(0.48, 0.94, _age)
			recline = lerpf(0.85, 0.0, sit)
			var toss := _beat(0.48, 0.68, 0.86, 1.18)
			body = -0.16 * _beat(0.68, 0.86, 0.96, 1.24)
			front = front.lerp(near.solve(48, 20, 0.10, true), 1.0 - sit)
			front = front.lerp(near.solve(74, -36, 0.15, true), toss)
			back = back.lerp(far.solve(74, -34, 0.15, true), toss)
		"wake_getup":
			if reduced:
				recline = 0.0
				body = 0.0
			elif _age < 0.31:
				body = 0.14
				front = front.lerp(near.solve(44, 24, 0.08, true), 0.7)
			elif _age < 0.46:
				# 150 ms ground-contact hold before moving horizontally.
				lift = -14.0
				body = 0.10
			else:
				var walk_env := _beat(0.56, 0.66, 1.32, 1.50)
				stride = 0.34 * sin((_age - 0.56) * 9.0) * walk_env
				lift = -14.0 * (1.0 - smoothstep(0.46, 0.56, _age)) + absf(stride) * 10.0
				front += Vector3.ONE * stride
				back -= Vector3.ONE * stride
				head = -0.22 * smoothstep(1.58, 1.82, _age)
		"wake_stand":
			recline = 0.0
			body = _breath * 0.008
		"cat_alarm":
			var place := _beat(0.0, 0.12, 0.24, 0.36)
			var press := _beat(0.28, 0.40, 0.54, 0.74)
			var peek_down := smoothstep(0.82, 1.08, _age)
			back = back.lerp(far.solve(58, 18, 0.10, true), place)
			back = back.lerp(far.solve(66, 38, -0.10, true), press)
			head = 0.22 * peek_down
			body = 0.14 * peek_down
		"cat_point_eyes":
			back = far.solve(70, -8, -0.12, true)
			head = -0.06
		"cat_catch_quilt":
			var ready_catch := 1.0 - smoothstep(0.48, 0.66, _age)
			front = front.lerp(near.solve(58, 8, 0.15, true), ready_catch)
			back = back.lerp(far.solve(62, 6, 0.15, true), ready_catch)
			lift = -6.0 * _beat(0.48, 0.60, 0.72, 0.90)
		"cat_fold_lie":
			if not reduced and _age >= 1.58:
				recline = 1.0
				body = 0.0
				face.open_wide()
			elif not reduced and _age >= 0.56:
				var fold_amt := _beat(0.56, 0.74, 1.24, 1.46)
				front = front.lerp(near.solve(48, 22, 0.10, true), fold_amt)
				back = back.lerp(far.solve(52, 20, 0.10, true), fold_amt)
			elif not reduced and _age >= 0.31:
				head = 0.18
		"cat_wait":
			head = -0.08
			body = 0.02
		"measure":
			var spread := _beat(0.22, 0.43, 1.02, 1.35)
			lift = 17 * spread - 9 * _beat(0.0, 0.15, 0.21, 0.34)
			front = front.lerp(near.solve(78, -7, 0.12, true), spread)
			front = front.lerp(near.solve(-42, 31, -0.16), _beat(1.26, 1.50, 1.86, 2.20))
			back = back.lerp(far.solve(78, -7, 0.12, true), spread)
			back = back.lerp(far.solve(69, 22, 0.14, true), smoothstep(1.93, 2.22, _age))
			head = 0.15 * _beat(1.27, 1.53, 1.80, 2.05)
		"try_on":
			var flourish := _beat(0.69, 0.93, 1.27, 1.55)
			front = front.lerp(near.solve(69, -30, 0.08, true), _beat(0.0, 0.16, 0.25, 0.48) + flourish)
			back = back.lerp(far.solve(69, -30, 0.08, true), _beat(0.28, 0.46, 0.54, 0.69) + flourish)
			back = back.lerp(far.solve(66, 9, 0.25, true), smoothstep(1.49, 1.78, _age))
			body = -0.13 * flourish
			head = -0.11 * flourish + 0.14 * smoothstep(1.56, 1.86, _age)
			lift = 23 * flourish
			face.squeeze(flourish)
		"dodge_sleeve":
			var dodge := _beat(0.89, 1.10, 1.32, 1.63)
			head = -0.20 * dodge
			body = -0.14 * dodge
			face.squeeze(dodge)
		"wrong_card":
			var shock := _beat(0.35, 0.45, 0.64, 0.82)
			var pocket := _beat(0.66, 0.94, 1.16, 1.49)
			head = -0.22 * shock + 0.22 * pocket - 0.09 * smoothstep(1.40, 1.68, _age)
			lift = 29 * shock - 18 * pocket + 18 * _beat(1.32, 1.55, 1.64, 1.91)
			front = front.lerp(near.solve(58, -12, 0.1, true), shock)
			back = back.lerp(far.solve(-24, 55, 0.0), pocket)
			back = back.lerp(far.solve(68, 4, 0.0, true), smoothstep(1.26, 1.59, _age))
		"quote_price":
			back = back.lerp(far.solve(61, 6, 0.12, true), _beat(0.0, 0.22, 1.02, 1.30))
			head = 0.19 * _beat(1.78, 2.03, 2.25, 2.54)
			face.squeeze(_beat(2.22, 2.37, 2.46, 2.66))
		"flap":
			var load := _beat(0.0, 0.20, 0.26, 0.41) + _beat(1.45, 1.58, 1.63, 1.82)
			lift = 53 * _beat(0.30, 0.48, 0.54, 0.75) + 86 * _beat(0.74, 0.96, 1.05, 1.33)
			lift += 32 * _beat(1.30, 1.41, 1.44, 1.57) - 16 * load
			head = 0.14 * load - 0.15 * _beat(0.34, 0.54, 1.42, 1.76)
			front = front.lerp(near.solve(60, -48, 0.12, true), _stroke(_age))
			back = back.lerp(far.solve(60, -48, 0.12, true), _stroke(_age - 0.08))
			face.squeeze(_beat(0.48, 0.65, 1.35, 1.56))
		"wind":
			var gust := _beat(0.49, 0.77, 1.43, 1.99)
			head = -0.23 * gust
			body = -0.13 * gust
			front = front.lerp(near.solve(54, -36, 0.12, true), gust)
			back = back.lerp(far.solve(56, -32, 0.12, true), gust)
			face.squeeze(gust)
		"stuck":
			var strain := _beat(0.26, 0.44, 0.66, 0.80) + _beat(0.88, 1.12, 1.42, 1.58)
			front = Vector3(0.42, -0.12, -0.09)
			back = front
			head = -0.13 * strain + 0.20 * smoothstep(1.53, 1.85, _age)
			body = 0.045 * sin(_age * 46.0) * strain
			lift = 7 * strain - 11 * smoothstep(1.46, 1.77, _age)
			_pop = 14 * _beat(0.57, 0.68, 0.70, 0.85) + 40 * _beat(1.31, 1.48, 1.51, 1.78)
			face.squeeze(strain)
		"inspect_fit":
			back = back.lerp(far.solve(60, 24, 0.08, true), _beat(0.71, 1.01, 1.47, 1.82))
			head = 0.23 * smoothstep(1.41, 1.76, _age)
			face.squeeze(_beat(1.63, 1.80, 1.93, 2.11))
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
	var still_bed := action in ["wake_alarm", "wake_awake", "wake_blink"]
	_head = lerpf(_head, head * look, ease)
	_body = lerpf(_body, body * look, ease)
	_lift = 0.0 if still_bed else lerpf(_lift, lift, ease)
	_recline = recline if reduced or still_bed or action in ["wake_stand", "cat_fold_lie"] else lerpf(_recline, recline, ease)
	_stride = 0.0 if still_bed else lerpf(_stride, stride, ease)
	# Different response times let the shoulder lead and the wrist settle last.
	var speed := 23.0 if action in ["shock", "flap"] else 13.0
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
	if _recline > 0.001:
		root = root.rotated_local((-PI * 0.48 if duck else PI * 0.48) * _recline)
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
	if _action == "quote_price" or _action == "wrong_card":
		_draw_checkout(canvas, cam * Transform2D(0.0, grip), u)
	if duck:
		if _action == "flap" or _action == "stuck":
			_draw_tag(canvas, actor, _action == "flap")
		var star := cache.get_cached(_charm)
		if star == null:
			star = cache.get_cached(_parts.star)
		_part(canvas, head, star, Vector2(0, -152 - _pop), _accent + _pop * 0.006, Vector2(0, -26), 0.34)
	canvas.draw_set_transform_matrix(cam)

# Both props follow the solved palm. Clear the price before the card enters.
func _draw_checkout(canvas: CanvasItem, palm: Transform2D, unit: float) -> void:
	var price := _action == "quote_price"
	var reveal := _beat(0.08, 0.29, 1.01, 1.24) if price else smoothstep(1.43, 1.64, _age)
	if reveal < 0.01:
		return
	var turn := 1.0 if price else 1.0 - 2.0 * smoothstep(1.79, 2.05, _age)
	var local := palm.scaled_local(Vector2.ONE * unit * reveal).translated_local(Vector2(0, -29))
	canvas.draw_set_transform_matrix(local.scaled_local(Vector2(maxf(0.035, absf(turn)), 1)))
	var rect := Rect2(-55, -32, 110, 64)
	var ink := Color("5c3923")
	canvas.draw_rect(rect, Color("fff0bf") if price else Color("176763"))
	canvas.draw_rect(rect, ink if price else Color("ffedc6"), false, 4, true)
	if price:
		canvas.draw_string(ThemeDB.fallback_font, Vector2(-55, 15), "$40", HORIZONTAL_ALIGNMENT_CENTER, 110, 43, ink)
	elif turn > 0:
		canvas.draw_rect(Rect2(-53, -19, 106, 13), Color("223b40"))
	else:
		# Open book on the library card.
		for side in [-1, 1]:
			var page := PackedVector2Array([Vector2(side * 2, -12), Vector2(side * 31, -20),
				Vector2(side * 31, 12), Vector2(side * 2, 20)])
			canvas.draw_colored_polygon(page, Color("fff3cb"))

func _draw_tag(canvas: CanvasItem, actor: Transform2D, medium: bool) -> void:
	canvas.draw_set_transform_matrix(actor * Transform2D(-0.14 if medium else 0.09, Vector2(2, 14)))
	var tag := Rect2(-25, -26, 50, 58)
	canvas.draw_rect(tag, Color("12665c") if medium else Color("b74e36"))
	canvas.draw_rect(tag, Color("fff3cb"), false, 3.0, true)
	canvas.draw_circle(Vector2(0, -19), 2.5, Color("fff3cb"))
	canvas.draw_string(ThemeDB.fallback_font, Vector2(-25, 21), "M" if medium else "S",
		HORIZONTAL_ALIGNMENT_CENTER, 50, 38, Color("fff9eb"))

func _part(canvas: CanvasItem, parent: Transform2D, tex: Texture2D, pivot: Vector2,
		angle: float, offset: Vector2, sc: float) -> void:
	if tex == null:
		return
	canvas.draw_set_transform_matrix(parent * Transform2D(angle, pivot))
	var size := tex.get_size() * sc
	canvas.draw_texture_rect(tex, Rect2(offset - size * 0.5, size), false)
