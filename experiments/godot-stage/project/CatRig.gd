extends RefCounted
class_name CatRig

## 60 FPS hierarchical 2D cutout puppet rig for Cute Boy Tabby Cat.
## Features soft-mesh bendable elbows, spring-damper arm physics, relaxed asymmetric poses,
## and natural wagging tabby tail.

const PART_URLS := {
	"head": "/images/cat-rig/head.webp?v=3",
	"body": "/images/cat-rig/body.webp?v=3",
	"tail": "/images/cat-rig/tail.webp?v=3",
	"paw_l": "/images/cat-rig/paw_l.webp?v=3",
	"paw_r": "/images/cat-rig/paw_r.webp?v=3",
	"foot_l": "/images/cat-rig/foot_l.webp?v=3",
	"foot_r": "/images/cat-rig/foot_r.webp?v=3",
}

const WHITE_4 := PackedColorArray([Color.WHITE, Color.WHITE, Color.WHITE, Color.WHITE])

var _time: float = 0.0
var _cur_head_rot: float = 0.0
var _cur_body_rot: float = 0.0
var _cur_paw_l: float = 0.18
var _cur_paw_r: float = -0.18
var _pl_vel: float = 0.0
var _pr_vel: float = 0.0
var _cur_elbow_l: float = -0.24
var _cur_elbow_r: float = 0.24
var _cur_foot_l: float = 0.0
var _cur_foot_r: float = 0.0
var _cur_tail: float = 0.0
var _cur_sx: float = 1.0
var _cur_sy: float = 1.0

func prefetch(cache: AssetCache) -> void:
	for key in PART_URLS:
		cache.request_texture(str(PART_URLS[key]))

func is_ready(cache: AssetCache) -> bool:
	for key in PART_URLS:
		if cache.get_cached(str(PART_URLS[key])) == null:
			return false
	return true

func step(delta: float, pose: String, speaking: bool, choosing: bool, reduced: bool) -> void:
	var target := _pose_targets(pose, speaking, choosing, reduced)
	if reduced:
		_cur_head_rot = float(target["head"])
		_cur_body_rot = float(target["body"])
		_cur_paw_l = float(target["pl"])
		_cur_paw_r = float(target["pr"])
		_cur_elbow_l = float(target["el"])
		_cur_elbow_r = float(target["er"])
		_pl_vel = 0.0
		_pr_vel = 0.0
		_cur_foot_l = float(target["fl"])
		_cur_foot_r = float(target["fr"])
		_cur_tail = 0.0
		_cur_sx = 1.0
		_cur_sy = 1.0
		return

	var dt: float = minf(delta, 0.05)
	_time += dt
	var smooth: float = minf(1.0, dt * 10.0)
	_cur_head_rot = lerpf(_cur_head_rot, float(target["head"]), smooth)
	_cur_body_rot = lerpf(_cur_body_rot, float(target["body"]), smooth)
	_cur_foot_l = lerpf(_cur_foot_l, float(target["fl"]), smooth)
	_cur_foot_r = lerpf(_cur_foot_r, float(target["fr"]), smooth)
	_cur_tail = lerpf(_cur_tail, float(target["tail"]), smooth)
	_cur_sx = lerpf(_cur_sx, float(target["sx"]), smooth)
	_cur_sy = lerpf(_cur_sy, float(target["sy"]), smooth)

	# Spring-damper arm physics for natural elasticity and soft settle
	var k: float = 110.0
	var damp: float = 14.5
	_pl_vel += (k * (float(target["pl"]) - _cur_paw_l) - damp * _pl_vel) * dt
	_cur_paw_l += _pl_vel * dt
	_pr_vel += (k * (float(target["pr"]) - _cur_paw_r) - damp * _pr_vel) * dt
	_cur_paw_r += _pr_vel * dt

	var el_target: float = float(target["el"]) - clampf(_pl_vel * 0.06, -0.35, 0.35)
	var er_target: float = float(target["er"]) - clampf(_pr_vel * 0.06, -0.35, 0.35)
	_cur_elbow_l = lerpf(_cur_elbow_l, el_target, minf(1.0, dt * 12.0))
	_cur_elbow_r = lerpf(_cur_elbow_r, er_target, minf(1.0, dt * 12.0))

func _pose_targets(pose: String, speaking: bool, choosing: bool, reduced: bool) -> Dictionary:
	var t: float = 0.0 if reduced else _time
	var breath: float = 0.0 if reduced else sin(t * 2.4 + 0.8)
	# Relaxed resting posture: arms naturally hanging beside T-shirt with soft inward bend
	var head: float = breath * 0.03
	var body: float = breath * 0.015
	var pl: float = 0.22 + breath * 0.04
	var pr: float = -0.22 - breath * 0.035
	var el: float = -0.28 - breath * 0.04
	var er: float = 0.28 + breath * 0.04
	var fl: float = 0.0
	var fr: float = 0.0
	var tail: float = sin(t * 2.8) * 0.22
	var sx: float = 1.0 + breath * 0.015
	var sy: float = 1.0 - breath * 0.015

	if choosing:
		return {"head": -0.04, "body": 0.0, "pl": 0.24, "pr": -0.24, "el": -0.30, "er": 0.30, "fl": 0.0, "fr": 0.0, "tail": sin(t * 1.8) * 0.12, "sx": 1.0, "sy": 1.0}

	var p := pose.to_lower()
	if p in ["walk_in", "walk"]:
		var stride: float = sin(t * 8.5)
		fl = stride * 0.34
		fr = -stride * 0.34
		pl = 0.12 - stride * 0.36
		pr = -0.12 + stride * 0.36
		el = -0.34 - stride * 0.18
		er = 0.34 + stride * 0.18
		body = -0.04
		tail = sin(t * 6.0) * 0.30
	elif p in ["greet", "shared_happy", "cheer", "nod"]:
		# Friendly asymmetric wave with left paw facing Koolo Duck
		pl = 1.12 + sin(t * 8.0) * 0.22
		el = 0.52 + sin(t * 8.0 - 0.5) * 0.30
		pr = -0.24
		er = 0.30
		head = -0.07 + sin(t * 4.2) * 0.05
		tail = sin(t * 5.6) * 0.32
	elif p in ["present_bill", "set_down", "carry_cakes", "snatch_cakes", "add_dishes", "hold_cup", "sip_coffee"]:
		pl = 0.65
		el = 0.42
		pr = -0.45
		er = 0.48
		body = -0.035
	elif p in ["accuse", "notice", "shared_shock"]:
		pl = 1.05
		el = 0.32
		pr = -0.62
		er = 0.55
		head = 0.07
		sx = 0.95
		sy = 1.05
		tail = sin(t * 11.0) * 0.34
	elif p in ["arms_crossed", "smirk", "squint", "shared_think"]:
		pl = 0.38
		pr = -0.38
		el = -0.82
		er = 0.82
		head = 0.08
		tail = sin(t * 2.0) * 0.16

	if speaking and not reduced:
		var talk_wave: float = sin(t * 8.0)
		head += talk_wave * 0.04
		sy += absf(talk_wave) * 0.02
		sx -= absf(talk_wave) * 0.012
		if p in ["shared_talk", "student", "nod", ""]:
			# Natural asymmetric speaking gesture: left paw gestures toward Duck, right stays relaxed
			pl = 0.62 + sin(t * 5.4) * 0.22
			el = 0.44 + sin(t * 5.4 - 0.6) * 0.24
			pr = -0.24 - sin(t * 2.7) * 0.06
			er = 0.32

	return {"head": head, "body": body, "pl": pl, "pr": pr, "el": el, "er": er, "fl": fl, "fr": fr, "tail": tail, "sx": sx, "sy": sy}

func draw_puppet(canvas: CanvasItem, cache: AssetCache, center: Vector2, height: float, cam_xform: Transform2D) -> void:
	var tex_head := cache.get_cached(str(PART_URLS["head"]))
	var tex_body := cache.get_cached(str(PART_URLS["body"]))
	var tex_tail := cache.get_cached(str(PART_URLS["tail"]))
	var tex_pl := cache.get_cached(str(PART_URLS["paw_l"]))
	var tex_pr := cache.get_cached(str(PART_URLS["paw_r"]))
	var tex_fl := cache.get_cached(str(PART_URLS["foot_l"]))
	var tex_fr := cache.get_cached(str(PART_URLS["foot_r"]))
	if tex_head == null or tex_body == null:
		return

	var u: float = height / 420.0
	var root_pos := center + Vector2(0.0, 12.0 * u)
	var body_origin := root_pos + Vector2(0.0, 48.0 * u)
	var body_xform := Transform2D(_cur_body_rot, body_origin).scaled_local(Vector2(_cur_sx, _cur_sy))

	# 1. Wagging fluffy tabby tail behind body
	if tex_tail != null:
		var tail_pivot := body_xform * Vector2(64.0 * u, 34.0 * u)
		_draw_part(canvas, cam_xform, tex_tail, tail_pivot, _cur_body_rot + _cur_tail, Vector2(34.0 * u, -44.0 * u), 0.56 * u)

	# 2. Cute stubby white-tipped cat feet
	_draw_part(canvas, cam_xform, tex_fl, root_pos + Vector2(-34.0 * u, 122.0 * u), _cur_foot_l, Vector2(0.0, 26.0 * u), 0.50 * u)
	_draw_part(canvas, cam_xform, tex_fr, root_pos + Vector2(34.0 * u, 122.0 * u), _cur_foot_r, Vector2(0.0, 26.0 * u), 0.50 * u)

	# 3. Left tabby paw (tucked into T-shirt shoulder, soft-mesh bendable elbow!)
	var pl_lift: float = clampf(_cur_paw_l * 6.0, -4.0, 10.0) * u
	var pl_pivot := body_xform * Vector2(-46.0 * u, -18.0 * u - pl_lift)
	var pl_stretch: float = 1.0 + clampf(absf(_pl_vel) * 0.015, 0.0, 0.08)
	_draw_bent_arm(canvas, cam_xform, tex_pl, pl_pivot, _cur_body_rot + _cur_paw_l, _cur_elbow_l, 0.52 * u, pl_stretch, -1.0)

	# 4. Casual boyish striped T-shirt torso
	_draw_part_xform(canvas, cam_xform, tex_body, body_xform, Vector2.ZERO, 0.58 * u)

	# 5. Right tabby paw (tucked into T-shirt shoulder, soft-mesh bendable elbow!)
	var pr_lift: float = clampf(-_cur_paw_r * 6.0, -4.0, 10.0) * u
	var pr_pivot := body_xform * Vector2(46.0 * u, -18.0 * u - pr_lift)
	var pr_stretch: float = 1.0 + clampf(absf(_pr_vel) * 0.015, 0.0, 0.08)
	_draw_bent_arm(canvas, cam_xform, tex_pr, pr_pivot, _cur_body_rot + _cur_paw_r, _cur_elbow_r, 0.52 * u, pr_stretch, 1.0)

	# 6. Round tabby kitten head
	var head_pivot := body_xform * Vector2(-2.0 * u, -72.0 * u)
	var head_rot: float = _cur_body_rot + _cur_head_rot
	var head_xform := Transform2D(head_rot, head_pivot)
	_draw_part_xform(canvas, cam_xform, tex_head, head_xform, Vector2(0.0, -52.0 * u), 0.64 * u)

	canvas.draw_set_transform_matrix(cam_xform)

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

	var left_off: float = -w * 0.24 if side_sign > 0.0 else -w * 0.76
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
