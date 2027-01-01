extends RefCounted
class_name CatRig

## 60 FPS hierarchical 2D cutout puppet rig for Cute Koolo Cat (Classroom Student & Theater Friend).
## Fetches modular WebP parts dynamically from /images/cat-rig/*.webp via AssetCache.

const PART_URLS := {
	"head": "/images/cat-rig/head.webp?v=3",
	"body": "/images/cat-rig/body.webp?v=3",
	"tail": "/images/cat-rig/tail.webp?v=3",
	"paw_l": "/images/cat-rig/paw_l.webp?v=3",
	"paw_r": "/images/cat-rig/paw_r.webp?v=3",
	"foot_l": "/images/cat-rig/foot_l.webp?v=3",
	"foot_r": "/images/cat-rig/foot_r.webp?v=3",
}

var _time: float = 0.0
var _blink_timer: float = 3.6
var _blink_amt: float = 0.0
var _cur_head_rot: float = 0.0
var _cur_body_rot: float = 0.0
var _cur_paw_l: float = 0.0
var _cur_paw_r: float = 0.0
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
		_cur_foot_l = float(target["fl"])
		_cur_foot_r = float(target["fr"])
		_cur_tail = 0.0
		_cur_sx = 1.0
		_cur_sy = 1.0
		_blink_amt = 0.0
		return

	_time += delta
	var smooth: float = minf(1.0, delta * 10.5)
	_cur_head_rot = lerpf(_cur_head_rot, float(target["head"]), smooth)
	_cur_body_rot = lerpf(_cur_body_rot, float(target["body"]), smooth)
	_cur_paw_l = lerpf(_cur_paw_l, float(target["pl"]), smooth)
	_cur_paw_r = lerpf(_cur_paw_r, float(target["pr"]), smooth)
	_cur_foot_l = lerpf(_cur_foot_l, float(target["fl"]), smooth)
	_cur_foot_r = lerpf(_cur_foot_r, float(target["fr"]), smooth)
	_cur_tail = lerpf(_cur_tail, float(target["tail"]), smooth)
	_cur_sx = lerpf(_cur_sx, float(target["sx"]), smooth)
	_cur_sy = lerpf(_cur_sy, float(target["sy"]), smooth)

	_blink_timer -= delta
	if _blink_timer <= 0.0:
		_blink_timer = 3.5 + fmod(_time * 1.19, 2.5)
	_blink_amt = 1.0 if _blink_timer > 3.35 else 0.0

func _pose_targets(pose: String, speaking: bool, choosing: bool, reduced: bool) -> Dictionary:
	var t: float = 0.0 if reduced else _time
	var breath: float = 0.0 if reduced else sin(t * 2.5 + 0.8)
	var head: float = breath * 0.035
	var body: float = breath * 0.015
	var pl: float = breath * 0.05
	var pr: float = -breath * 0.05
	var fl: float = 0.0
	var fr: float = 0.0
	var tail: float = sin(t * 3.1) * 0.24
	var sx: float = 1.0 + breath * 0.016
	var sy: float = 1.0 - breath * 0.016

	if choosing:
		return {"head": -0.04, "body": 0.0, "pl": 0.08, "pr": -0.08, "fl": 0.0, "fr": 0.0, "tail": sin(t * 1.8) * 0.12, "sx": 1.0, "sy": 1.0}

	var p := pose.to_lower()
	if p in ["walk_in", "walk"]:
		var stride: float = sin(t * 9.0)
		fl = stride * 0.36
		fr = -stride * 0.36
		pl = -stride * 0.42
		pr = stride * 0.42
		body = -0.05
		tail = sin(t * 6.5) * 0.32
	elif p in ["greet", "shared_happy", "cheer", "nod"]:
		pl = 1.35 + sin(t * 8.5) * 0.26
		pr = -0.25
		head = -0.08 + sin(t * 4.5) * 0.06
		tail = sin(t * 6.0) * 0.34
	elif p in ["present_bill", "set_down", "carry_cakes", "snatch_cakes", "add_dishes", "hold_cup", "sip_coffee"]:
		pl = 0.95
		pr = -0.65
		body = -0.04
	elif p in ["accuse", "notice", "shared_shock"]:
		pl = 1.45
		pr = -0.95
		head = 0.08
		sx = 0.95
		sy = 1.06
		tail = sin(t * 12.0) * 0.36
	elif p in ["arms_crossed", "smirk", "squint", "shared_think"]:
		pl = 0.55
		pr = -0.55
		head = 0.10
		tail = sin(t * 2.2) * 0.18

	if speaking and not reduced:
		head += sin(t * 10.5) * 0.045
		sy += absf(sin(t * 10.5)) * 0.022
		sx -= absf(sin(t * 10.5)) * 0.012
		if p in ["shared_talk", "student", "nod", ""]:
			pl += 0.45 + sin(t * 7.5) * 0.18

	return {"head": head, "body": body, "pl": pl, "pr": pr, "fl": fl, "fr": fr, "tail": tail, "sx": sx, "sy": sy}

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

	# 3. Left tabby paw (clearly visible outside body)
	var pl_pivot := body_xform * Vector2(-58.0 * u, -14.0 * u)
	_draw_part(canvas, cam_xform, tex_pl, pl_pivot, _cur_body_rot + _cur_paw_l, Vector2(-22.0 * u, 30.0 * u), 0.52 * u)

	# 4. Fluffy cream-bellied tabby torso (no clothes)
	_draw_part_xform(canvas, cam_xform, tex_body, body_xform, Vector2.ZERO, 0.58 * u)

	# 5. Right tabby paw (clearly visible outside body)
	var pr_pivot := body_xform * Vector2(58.0 * u, -14.0 * u)
	_draw_part(canvas, cam_xform, tex_pr, pr_pivot, _cur_body_rot + _cur_paw_r, Vector2(22.0 * u, 30.0 * u), 0.52 * u)

	# 6. Round tabby kitten head
	var head_pivot := body_xform * Vector2(-2.0 * u, -72.0 * u)
	var head_rot: float = _cur_body_rot + _cur_head_rot
	var head_xform := Transform2D(head_rot, head_pivot)
	_draw_part_xform(canvas, cam_xform, tex_head, head_xform, Vector2(0.0, -52.0 * u), 0.64 * u)

	if _blink_amt > 0.5:
		canvas.draw_set_transform_matrix(cam_xform)
		var eye_l := head_xform * Vector2(-34.0 * u, -46.0 * u)
		var eye_r := head_xform * Vector2(20.0 * u, -46.0 * u)
		canvas.draw_circle(eye_l, 12.0 * u, Color("#d4cabd"))
		canvas.draw_circle(eye_r, 12.0 * u, Color("#d4cabd"))
		canvas.draw_line(eye_l + Vector2(-9.0 * u, 2.0 * u), eye_l + Vector2(9.0 * u, 2.0 * u), Color("#3b2b22"), maxf(2.0, 3.0 * u))
		canvas.draw_line(eye_r + Vector2(-9.0 * u, 2.0 * u), eye_r + Vector2(9.0 * u, 2.0 * u), Color("#3b2b22"), maxf(2.0, 3.0 * u))

	canvas.draw_set_transform_matrix(cam_xform)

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
