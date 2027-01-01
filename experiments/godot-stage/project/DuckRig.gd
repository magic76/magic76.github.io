extends RefCounted
class_name DuckRig

## 60 FPS hierarchical 2D puppet rig for Cute Hoodie Koolo Duck.
## Features soft-mesh bendable elbows (5-slice curved ribbon), spring-damper arm physics,
## relaxed asymmetric gestures, and spring-pendulum hood charm physics.

const PART_URLS := {
	"head": "/images/duck-rig/head.webp?v=3",
	"body": "/images/duck-rig/body.webp?v=3",
	"star": "/images/duck-rig/star.webp?v=3",
	"wing_l": "/images/duck-rig/wing_l.webp?v=3",
	"wing_r": "/images/duck-rig/wing_r.webp?v=3",
	"foot_l": "/images/duck-rig/foot_l.webp?v=3",
	"foot_r": "/images/duck-rig/foot_r.webp?v=3",
}

const CHARM_URLS := {
	"star": "/images/duck-rig/star.webp",
	"berry": "/images/duck-rig/charm_berry.webp",
	"matcha": "/images/duck-rig/charm_leaf.webp",
	"sunny": "/images/duck-rig/charm_crown.webp",
	"sakura": "/images/duck-rig/charm_sakura.webp",
}

const WHITE_4 := PackedColorArray([Color.WHITE, Color.WHITE, Color.WHITE, Color.WHITE])

var _outfit: String = "star"
var _time: float = 0.0
var _star_angle: float = 0.0
var _star_vel: float = 0.0
var _prev_head_rot: float = 0.0

var _cur_head_rot: float = 0.0
var _cur_body_rot: float = 0.0
var _cur_wing_l: float = 0.16
var _cur_wing_r: float = -0.16
var _wl_vel: float = 0.0
var _wr_vel: float = 0.0
var _cur_elbow_l: float = -0.22
var _cur_elbow_r: float = 0.22
var _cur_foot_l: float = 0.0
var _cur_foot_r: float = 0.0
var _cur_squash_x: float = 1.0
var _cur_squash_y: float = 1.0

func prefetch(cache: AssetCache) -> void:
	for key in PART_URLS:
		cache.request_texture(str(PART_URLS[key]))

func set_outfit(outfit: String, cache: AssetCache) -> void:
	_outfit = outfit if CHARM_URLS.has(outfit) else "star"
	cache.request_texture(str(CHARM_URLS[_outfit]))

func is_ready(cache: AssetCache) -> bool:
	for key in PART_URLS:
		if cache.get_cached(str(PART_URLS[key])) == null:
			return false
	return true

func step(delta: float, action: String, speaking: bool, choosing: bool, reduced: bool) -> void:
	var target := _pose_targets(action, speaking, choosing, reduced)
	if reduced:
		_cur_head_rot = float(target["head"])
		_cur_body_rot = float(target["body"])
		_cur_wing_l = float(target["wl"])
		_cur_wing_r = float(target["wr"])
		_cur_elbow_l = float(target["el"])
		_cur_elbow_r = float(target["er"])
		_wl_vel = 0.0
		_wr_vel = 0.0
		_cur_foot_l = float(target["fl"])
		_cur_foot_r = float(target["fr"])
		_cur_squash_x = 1.0
		_cur_squash_y = 1.0
		_star_angle = 0.0
		return

	var dt: float = minf(delta, 0.05)
	_time += dt
	var smooth: float = minf(1.0, dt * 10.5)
	_cur_head_rot = lerpf(_cur_head_rot, float(target["head"]), smooth)
	_cur_body_rot = lerpf(_cur_body_rot, float(target["body"]), smooth)
	_cur_foot_l = lerpf(_cur_foot_l, float(target["fl"]), smooth)
	_cur_foot_r = lerpf(_cur_foot_r, float(target["fr"]), smooth)
	_cur_squash_x = lerpf(_cur_squash_x, float(target["sx"]), smooth)
	_cur_squash_y = lerpf(_cur_squash_y, float(target["sy"]), smooth)

	# Spring-damper arm physics (gives natural acceleration, slight overshoot, soft settle)
	var k: float = 115.0
	var damp: float = 15.0
	_wl_vel += (k * (float(target["wl"]) - _cur_wing_l) - damp * _wl_vel) * dt
	_cur_wing_l += _wl_vel * dt
	_wr_vel += (k * (float(target["wr"]) - _cur_wing_r) - damp * _wr_vel) * dt
	_cur_wing_r += _wr_vel * dt

	# Elbow follows arm velocity slightly for organic follow-through
	var el_target: float = float(target["el"]) - clampf(_wl_vel * 0.06, -0.35, 0.35)
	var er_target: float = float(target["er"]) - clampf(_wr_vel * 0.06, -0.35, 0.35)
	_cur_elbow_l = lerpf(_cur_elbow_l, el_target, minf(1.0, dt * 12.0))
	_cur_elbow_r = lerpf(_cur_elbow_r, er_target, minf(1.0, dt * 12.0))

	# Damped spring-pendulum physics for the hood star charm
	var head_delta: float = (_cur_head_rot - _prev_head_rot) / maxf(0.004, dt)
	_prev_head_rot = _cur_head_rot
	var spring_acc: float = -48.0 * _star_angle - 7.5 * _star_vel - clampf(head_delta * 0.45, -18.0, 18.0)
	_star_vel += spring_acc * dt
	_star_angle = clampf(_star_angle + _star_vel * dt, -0.42, 0.42)

func _pose_targets(action: String, speaking: bool, choosing: bool, reduced: bool) -> Dictionary:
	var t: float = 0.0 if reduced else _time
	var breath: float = 0.0 if reduced else sin(t * 2.5)
	# Relaxed resting posture: arms tucked gently beside body with soft inward elbow curve (no A-pose!)
	var head: float = breath * 0.03
	var body: float = breath * 0.015
	var wl: float = 0.24 + breath * 0.04
	var wr: float = -0.24 - breath * 0.035
	var el: float = -0.26 - breath * 0.05
	var er: float = 0.26 + breath * 0.05
	var fl: float = 0.0
	var fr: float = 0.0
	var sx: float = 1.0 + breath * 0.016
	var sy: float = 1.0 - breath * 0.016

	if choosing:
		return {"head": 0.03, "body": 0.0, "wl": 0.26, "wr": -0.26, "el": -0.32, "er": 0.32, "fl": 0.0, "fr": 0.0, "sx": 1.0, "sy": 1.0}

	var a := action.to_lower()
	if a in ["wave", "shared_wave", "greet", "cheer", "order_excited"]:
		# Asymmetric cheerful wave: right hand lifts with curved elbow & wagging forearm, left stays relaxed
		wr = -1.18 + sin(t * 8.5) * 0.22
		er = -0.58 + sin(t * 8.5 - 0.5) * 0.34
		wl = 0.26 + sin(t * 3.0) * 0.05
		el = -0.30
		head = 0.07 + sin(t * 4.2) * 0.045
		body = -0.035
	elif a in ["celebrate", "shared_celebrate", "dance", "shared_dance", "proud_plate"]:
		wl = -1.25 + sin(t * 9.5) * 0.24
		wr = 1.25 - sin(t * 9.5 + 0.6) * 0.24
		el = 0.45 + sin(t * 9.5 - 0.4) * 0.22
		er = -0.45 - sin(t * 9.5 + 0.2) * 0.22
		head = sin(t * 5.2) * 0.09
		body = sin(t * 5.2) * 0.05
		sx = 1.0 + sin(t * 9.5) * 0.04
		sy = 1.0 - sin(t * 9.5) * 0.04
	elif a in ["walk", "lunge", "reach_cake", "ready_reach", "apology_step_back"]:
		var stride: float = sin(t * 8.5)
		fl = stride * 0.34
		fr = -stride * 0.34
		wl = 0.12 - stride * 0.36
		wr = -0.12 + stride * 0.36
		el = -0.35 - stride * 0.20
		er = 0.35 + stride * 0.20
		body = 0.05 + absf(stride) * 0.025
		head = -0.03 + stride * 0.035
	elif a in ["point", "shared_point", "point_menu", "two_please", "write", "aha", "shared_aha"]:
		# Expressive single-hand point with graceful curved elbow; other hand relaxed
		wr = -0.78 + sin(t * 4.5) * 0.09
		er = -0.32 + sin(t * 4.5 - 0.4) * 0.14
		wl = 0.28
		el = -0.34
		head = -0.07
		body = 0.035
	elif a in ["think", "shared_think", "check_bill", "peek_wallet", "sneaky_wallet", "side_eye"]:
		# Left hand curves up toward chin with strong inward elbow bend
		wl = -0.45
		el = -0.95 + sin(t * 2.4) * 0.08
		wr = -0.26
		er = 0.34
		head = -0.12 + sin(t * 2.0) * 0.03
		body = -0.025
	elif a in ["surprised", "shared_surprised", "wallet_shock", "wide_shock", "dishes_shock"]:
		wl = -0.82 + sin(t * 14.0) * 0.06
		wr = 0.82 - sin(t * 14.0) * 0.06
		el = -0.62
		er = 0.62
		head = -0.09
		sx = 0.94
		sy = 1.06
	elif a in ["shrug", "shared_shrug", "both_pockets", "pocket_left", "pocket_right", "guilty_grin"]:
		wl = -0.35 + sin(t * 5.0) * 0.10
		wr = 0.35 - sin(t * 5.0) * 0.10
		el = -0.68
		er = 0.68
		head = 0.10
	elif a in ["scrub_left", "scrub_right", "soap_left", "soap_right"]:
		var scrub: float = sin(t * 10.0)
		wl = -0.25 + scrub * 0.24
		wr = 0.25 + scrub * 0.24
		el = -0.65 - scrub * 0.22
		er = 0.65 - scrub * 0.22
		body = scrub * 0.05
	elif a in ["sulk", "sad_slump", "sleep", "clean_plate_sigh"]:
		head = 0.16
		body = 0.04
		wl = 0.30
		wr = -0.30
		el = -0.22
		er = 0.22
		sx = 1.03
		sy = 0.96

	if speaking and not reduced:
		var talk_wave: float = sin(t * 8.2)
		head += talk_wave * 0.04
		sy += absf(talk_wave) * 0.02
		sx -= absf(talk_wave) * 0.012
		if a in ["idle", "talk", "shared_talk", "blink"]:
			# Natural asymmetric speaking gesture: right hand gestures with curved elbow, left relaxed
			wr = -0.62 + sin(t * 5.6) * 0.22
			er = -0.46 + sin(t * 5.6 - 0.6) * 0.26
			wl = 0.24 + sin(t * 2.8) * 0.07
			el = -0.34

	return {"head": head, "body": body, "wl": wl, "wr": wr, "el": el, "er": er, "fl": fl, "fr": fr, "sx": sx, "sy": sy}

func draw_puppet(canvas: CanvasItem, cache: AssetCache, center: Vector2, height: float, cam_xform: Transform2D) -> void:
	var tex_head := cache.get_cached(str(PART_URLS["head"]))
	var tex_body := cache.get_cached(str(PART_URLS["body"]))
	var tex_star := cache.get_cached(str(PART_URLS["star"]))
	var tex_wl := cache.get_cached(str(PART_URLS["wing_l"]))
	var tex_wr := cache.get_cached(str(PART_URLS["wing_r"]))
	var tex_fl := cache.get_cached(str(PART_URLS["foot_l"]))
	var tex_fr := cache.get_cached(str(PART_URLS["foot_r"]))
	if tex_head == null or tex_body == null:
		return

	var u: float = height / 460.0
	var root_pos := center + Vector2(0.0, 12.0 * u)

	# 1. Bare cute orange webbed feet
	_draw_part(canvas, cam_xform, tex_fl, root_pos + Vector2(-34.0 * u, 134.0 * u), _cur_foot_l, Vector2(0.0, 28.0 * u), 0.50 * u)
	_draw_part(canvas, cam_xform, tex_fr, root_pos + Vector2(36.0 * u, 134.0 * u), _cur_foot_r, Vector2(0.0, 28.0 * u), 0.50 * u)

	# Body pivot transform
	var body_origin := root_pos + Vector2(0.0, 52.0 * u)
	var body_xform := Transform2D(_cur_body_rot, body_origin).scaled_local(Vector2(_cur_squash_x, _cur_squash_y))

	# 2. Right hoodie sleeve (tucked cleanly into shoulder, soft-mesh bendable elbow!)
	var wr_lift: float = clampf(-_cur_wing_r * 6.0, -4.0, 10.0) * u
	var wr_pivot := body_xform * Vector2(48.0 * u, -22.0 * u - wr_lift)
	var wr_stretch: float = 1.0 + clampf(absf(_wr_vel) * 0.015, 0.0, 0.08)
	_draw_bent_arm(canvas, cam_xform, tex_wr, wr_pivot, _cur_body_rot + _cur_wing_r, _cur_elbow_r, 0.54 * u, wr_stretch, 1.0)

	# 3. Cozy pullover hoodie torso with kangaroo pocket
	_draw_part_xform(canvas, cam_xform, tex_body, body_xform, Vector2.ZERO, 0.58 * u)

	# 4. Left hoodie sleeve (tucked cleanly into shoulder, soft-mesh bendable elbow!)
	var wl_lift: float = clampf(-_cur_wing_l * 6.0, -4.0, 10.0) * u
	var wl_pivot := body_xform * Vector2(-46.0 * u, -20.0 * u - wl_lift)
	var wl_stretch: float = 1.0 + clampf(absf(_wl_vel) * 0.015, 0.0, 0.08)
	_draw_bent_arm(canvas, cam_xform, tex_wl, wl_pivot, _cur_body_rot + _cur_wing_l, _cur_elbow_l, 0.54 * u, wl_stretch, -1.0)

	# 5. Hooded duck head (child of body)
	var head_pivot := body_xform * Vector2(2.0 * u, -76.0 * u)
	var head_rot: float = _cur_body_rot + _cur_head_rot
	var head_xform := Transform2D(head_rot, head_pivot)
	_draw_part_xform(canvas, cam_xform, tex_head, head_xform, Vector2(0.0, -58.0 * u), 0.66 * u)

	# 6. Hood charm with spring-pendulum physics
	var charm_url := str(CHARM_URLS.get(_outfit, PART_URLS["star"]))
	var tex_charm := cache.get_cached(charm_url)
	if tex_charm == null:
		tex_charm = tex_star
	if tex_charm != null:
		var star_pivot := head_xform * Vector2(0.0, -152.0 * u)
		_draw_part(canvas, cam_xform, tex_charm, star_pivot, head_rot + _star_angle, Vector2(0.0, -26.0 * u), 0.34 * u)

	canvas.draw_set_transform_matrix(cam_xform)

## Draws an arm texture as a smooth 5-slice curved ribbon so the elbow bends organically.
func _draw_bent_arm(
	canvas: CanvasItem,
	cam_xform: Transform2D,
	tex: Texture2D,
	shoulder: Vector2,
	base_rot: float,
	elbow_bend: float,
	sc: float,
	stretch: float,
	side_sign: float
) -> void:
	if tex == null:
		return
	var sz := tex.get_size() * sc
	var w: float = sz.x / sqrt(stretch)
	var h: float = sz.y * stretch
	var segs: int = 5
	var step_h: float = h / float(segs)

	# Shoulder anchor inside texture: top-left for right arm (side_sign > 0), top-right for left arm
	var left_off: float = -w * 0.22 if side_sign > 0.0 else -w * 0.78
	var right_off: float = left_off + w

	var left_pts: Array[Vector2] = []
	var right_pts: Array[Vector2] = []
	var pos := Vector2.ZERO
	var cur_ang: float = 0.0
	for i in range(segs + 1):
		var t: float = float(i) / float(segs)
		cur_ang = elbow_bend * t * t
		var perp := Vector2(cos(cur_ang), sin(cur_ang))
		left_pts.append(pos + perp * left_off)
		right_pts.append(pos + perp * right_off)
		if i < segs:
			var next_t: float = float(i + 1) / float(segs)
			var mid_ang: float = elbow_bend * ((t + next_t) * 0.5) * ((t + next_t) * 0.5)
			pos += Vector2(-sin(mid_ang), cos(mid_ang)) * step_h

	var local := Transform2D(base_rot, shoulder)
	canvas.draw_set_transform_matrix(cam_xform * local)
	for i in range(segs):
		var v0: float = float(i) / float(segs)
		var v1: float = float(i + 1) / float(segs)
		var quad := PackedVector2Array([left_pts[i], right_pts[i], right_pts[i + 1], left_pts[i + 1]])
		var uvs := PackedVector2Array([Vector2(0.0, v0), Vector2(1.0, v0), Vector2(1.0, v1), Vector2(0.0, v1)])
		canvas.draw_polygon(quad, WHITE_4, uvs, tex)

func _draw_part(canvas: CanvasItem, cam_xform: Transform2D, tex: Texture2D, pivot: Vector2, rot: float, offset: Vector2, sc: float) -> void:
	if tex == null:
		return
	var xform := Transform2D(rot, pivot)
	_draw_part_xform(canvas, cam_xform, tex, xform, offset, sc)

func _draw_part_xform(canvas: CanvasItem, cam_xform: Transform2D, tex: Texture2D, xform: Transform2D, offset: Vector2, sc: float) -> void:
	if tex == null:
		return
	var sz := tex.get_size() * sc
	var center := xform * offset
	var local := Transform2D(xform.get_rotation(), center).scaled_local(xform.get_scale())
	canvas.draw_set_transform_matrix(cam_xform * local)
	canvas.draw_texture_rect(tex, Rect2(-sz * 0.5, sz), false)
