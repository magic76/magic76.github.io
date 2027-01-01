extends RefCounted
class_name DuckRig

## 60 FPS hierarchical 2D cutout puppet rig for Cute Koolo Duck.
## Fetches modular WebP parts dynamically from /images/duck-rig/*.webp via AssetCache.

const PART_URLS := {
	"head": "/images/duck-rig/head.webp?v=2",
	"body": "/images/duck-rig/body.webp?v=2",
	"scarf": "/images/duck-rig/scarf.webp?v=2",
	"star": "/images/duck-rig/star.webp?v=2",
	"wing_l": "/images/duck-rig/wing_l.webp?v=2",
	"wing_r": "/images/duck-rig/wing_r.webp?v=2",
	"foot_l": "/images/duck-rig/foot_l.webp?v=2",
	"foot_r": "/images/duck-rig/foot_r.webp?v=2",
}

const CHARM_URLS := {
	"star": "/images/duck-rig/star.webp",
	"berry": "/images/duck-rig/charm_berry.webp",
	"matcha": "/images/duck-rig/charm_leaf.webp",
	"sunny": "/images/duck-rig/charm_crown.webp",
	"sakura": "/images/duck-rig/charm_sakura.webp",
}

var _outfit: String = "star"

var _time: float = 0.0
var _blink_timer: float = 2.8
var _blink_amt: float = 0.0
var _star_angle: float = 0.0
var _star_vel: float = 0.0
var _prev_head_rot: float = 0.0

var _cur_head_rot: float = 0.0
var _cur_body_rot: float = 0.0
var _cur_wing_l: float = 0.0
var _cur_wing_r: float = 0.0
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
		_cur_foot_l = float(target["fl"])
		_cur_foot_r = float(target["fr"])
		_cur_squash_x = 1.0
		_cur_squash_y = 1.0
		_star_angle = 0.0
		_blink_amt = 0.0
		return

	_time += delta
	var smooth: float = minf(1.0, delta * 11.0)
	_cur_head_rot = lerpf(_cur_head_rot, float(target["head"]), smooth)
	_cur_body_rot = lerpf(_cur_body_rot, float(target["body"]), smooth)
	_cur_wing_l = lerpf(_cur_wing_l, float(target["wl"]), smooth)
	_cur_wing_r = lerpf(_cur_wing_r, float(target["wr"]), smooth)
	_cur_foot_l = lerpf(_cur_foot_l, float(target["fl"]), smooth)
	_cur_foot_r = lerpf(_cur_foot_r, float(target["fr"]), smooth)
	_cur_squash_x = lerpf(_cur_squash_x, float(target["sx"]), smooth)
	_cur_squash_y = lerpf(_cur_squash_y, float(target["sy"]), smooth)

	# Damped spring-pendulum physics for the hood star charm
	var head_delta: float = (_cur_head_rot - _prev_head_rot) / maxf(0.004, delta)
	_prev_head_rot = _cur_head_rot
	var spring_acc: float = -48.0 * _star_angle - 7.5 * _star_vel - clampf(head_delta * 0.45, -18.0, 18.0)
	_star_vel += spring_acc * delta
	_star_angle = clampf(_star_angle + _star_vel * delta, -0.42, 0.42)

	# Natural periodic blink
	_blink_timer -= delta
	if _blink_timer <= 0.0:
		_blink_timer = 3.2 + fmod(_time * 1.37, 2.4)
	if action == "sleep" or action == "deadpan_blink":
		_blink_amt = 1.0
	elif _blink_timer > 3.05:
		_blink_amt = 1.0
	else:
		_blink_amt = 0.0

func _pose_targets(action: String, speaking: bool, choosing: bool, reduced: bool) -> Dictionary:
	var t: float = 0.0 if reduced else _time
	var breath: float = 0.0 if reduced else sin(t * 2.8)
	var head: float = breath * 0.035
	var body: float = breath * 0.018
	var wl: float = breath * 0.06
	var wr: float = -breath * 0.06
	var fl: float = 0.0
	var fr: float = 0.0
	var sx: float = 1.0 + breath * 0.018
	var sy: float = 1.0 - breath * 0.018

	if choosing:
		return {"head": 0.04, "body": 0.0, "wl": 0.12, "wr": -0.10, "fl": 0.0, "fr": 0.0, "sx": 1.0, "sy": 1.0}

	var a := action.to_lower()
	if a in ["wave", "shared_wave", "greet", "cheer", "order_excited"]:
		wl = -1.65 + sin(t * 10.0) * 0.32
		wr = -0.25 + sin(t * 4.0) * 0.08
		head = 0.08 + sin(t * 5.0) * 0.05
		body = -0.04
	elif a in ["celebrate", "shared_celebrate", "dance", "shared_dance", "proud_plate"]:
		wl = -1.85 + sin(t * 12.0) * 0.28
		wr = 1.85 - sin(t * 12.0) * 0.28
		head = sin(t * 6.0) * 0.10
		body = sin(t * 6.0) * 0.06
		sx = 1.0 + sin(t * 12.0) * 0.045
		sy = 1.0 - sin(t * 12.0) * 0.045
	elif a in ["walk", "lunge", "reach_cake", "ready_reach", "apology_step_back"]:
		var stride: float = sin(t * 9.5)
		fl = stride * 0.38
		fr = -stride * 0.38
		wl = -stride * 0.48
		wr = stride * 0.48
		body = 0.06 + absf(stride) * 0.03
		head = -0.04 + stride * 0.04
	elif a in ["point", "shared_point", "point_menu", "two_please", "write", "aha", "shared_aha"]:
		wr = 1.35 + sin(t * 5.0) * 0.10
		wl = 0.15
		head = -0.08
		body = 0.04
	elif a in ["think", "shared_think", "check_bill", "peek_wallet", "sneaky_wallet", "side_eye"]:
		wl = -0.95
		wr = -0.20
		head = -0.14 + sin(t * 2.0) * 0.03
		body = -0.03
	elif a in ["surprised", "shared_surprised", "wallet_shock", "wide_shock", "dishes_shock"]:
		wl = -1.35 + sin(t * 18.0) * 0.08
		wr = 1.35 - sin(t * 18.0) * 0.08
		head = -0.10
		sx = 0.94
		sy = 1.07
	elif a in ["shrug", "shared_shrug", "both_pockets", "pocket_left", "pocket_right", "guilty_grin"]:
		wl = -0.85 + sin(t * 7.0) * 0.18
		wr = 0.85 - sin(t * 7.0) * 0.18
		head = 0.12
	elif a in ["scrub_left", "scrub_right", "soap_left", "soap_right"]:
		var scrub: float = sin(t * 11.0)
		wl = -0.65 + scrub * 0.35
		wr = 0.65 + scrub * 0.35
		body = scrub * 0.06
	elif a in ["sulk", "sad_slump", "sleep", "clean_plate_sigh"]:
		head = 0.18
		body = 0.05
		wl = 0.20
		wr = -0.20
		sx = 1.04
		sy = 0.95

	if speaking and not reduced:
		head += sin(t * 11.0) * 0.045
		sy += absf(sin(t * 11.0)) * 0.025
		sx -= absf(sin(t * 11.0)) * 0.015
		if a in ["idle", "talk", "shared_talk", "blink"]:
			wl += -0.45 + sin(t * 8.0) * 0.20
			wr += 0.35 - sin(t * 8.0) * 0.15

	return {"head": head, "body": body, "wl": wl, "wr": wr, "fl": fl, "fr": fr, "sx": sx, "sy": sy}

func draw_puppet(canvas: CanvasItem, cache: AssetCache, center: Vector2, height: float, cam_xform: Transform2D) -> void:
	var tex_head := cache.get_cached(str(PART_URLS["head"]))
	var tex_body := cache.get_cached(str(PART_URLS["body"]))
	var tex_scarf := cache.get_cached(str(PART_URLS["scarf"]))
	var tex_star := cache.get_cached(str(PART_URLS["star"]))
	var tex_wl := cache.get_cached(str(PART_URLS["wing_l"]))
	var tex_wr := cache.get_cached(str(PART_URLS["wing_r"]))
	var tex_fl := cache.get_cached(str(PART_URLS["foot_l"]))
	var tex_fr := cache.get_cached(str(PART_URLS["foot_r"]))
	if tex_head == null or tex_body == null:
		return

	# Reference unit matches our 440px fluffy duo QA assembly height
	var u: float = height / 440.0
	var root_pos := center + Vector2(0.0, 12.0 * u)

	# 1. Cute webbed orange feet
	_draw_part(canvas, cam_xform, tex_fl, root_pos + Vector2(-34.0 * u, 130.0 * u), _cur_foot_l, Vector2(0.0, 26.0 * u), 0.50 * u)
	_draw_part(canvas, cam_xform, tex_fr, root_pos + Vector2(36.0 * u, 130.0 * u), _cur_foot_r, Vector2(0.0, 26.0 * u), 0.50 * u)

	# Body pivot transform
	var body_origin := root_pos + Vector2(0.0, 56.0 * u)
	var body_xform := Transform2D(_cur_body_rot, body_origin).scaled_local(Vector2(_cur_squash_x, _cur_squash_y))

	# 2. Right wing positioned cleanly outward so BOTH wings stay clearly visible
	var wr_pivot := body_xform * Vector2(64.0 * u, -12.0 * u)
	_draw_part(canvas, cam_xform, tex_wr, wr_pivot, _cur_body_rot + _cur_wing_r, Vector2(28.0 * u, 18.0 * u), 0.52 * u)

	# 3. Fluffy chubby pear-shaped duck body
	_draw_part_xform(canvas, cam_xform, tex_body, body_xform, Vector2.ZERO, 0.58 * u)

	# 4. Left wing positioned cleanly outward
	var wl_pivot := body_xform * Vector2(-60.0 * u, -10.0 * u)
	_draw_part(canvas, cam_xform, tex_wl, wl_pivot, _cur_body_rot + _cur_wing_l, Vector2(-28.0 * u, 18.0 * u), 0.52 * u)

	# 5. Round fluffy duck head (child of body)
	var head_pivot := body_xform * Vector2(4.0 * u, -72.0 * u)
	var head_rot: float = _cur_body_rot + _cur_head_rot
	var head_xform := Transform2D(head_rot, head_pivot)
	_draw_part_xform(canvas, cam_xform, tex_head, head_xform, Vector2(0.0, -56.0 * u), 0.64 * u)

	# 6. Cozy knitted neck scarf (re-tinted live by Hood.gdshader for all 5 outfits)
	if tex_scarf != null:
		_draw_part_xform(canvas, cam_xform, tex_scarf, body_xform, Vector2(8.0 * u, -42.0 * u), 0.56 * u)

	# Subtle soft blink eyelids when blinking or sleeping
	if _blink_amt > 0.5:
		canvas.draw_set_transform_matrix(cam_xform)
		var eye_l := head_xform * Vector2(-22.0 * u, -52.0 * u)
		var eye_r := head_xform * Vector2(30.0 * u, -54.0 * u)
		canvas.draw_circle(eye_l, 11.0 * u, Color("#f4dc84"))
		canvas.draw_circle(eye_r, 10.5 * u, Color("#f4dc84"))
		canvas.draw_line(eye_l + Vector2(-9.0 * u, 2.0 * u), eye_l + Vector2(9.0 * u, 2.0 * u), Color("#3a281d"), maxf(2.0, 3.0 * u))
		canvas.draw_line(eye_r + Vector2(-8.0 * u, 2.0 * u), eye_r + Vector2(8.0 * u, 2.0 * u), Color("#3a281d"), maxf(2.0, 3.0 * u))

	# 7. Head charm with spring-pendulum physics (switches per outfit, falls back to star while loading)
	var charm_url := str(CHARM_URLS.get(_outfit, PART_URLS["star"]))
	var tex_charm := cache.get_cached(charm_url)
	if tex_charm == null:
		tex_charm = tex_star
	if tex_charm != null:
		var star_pivot := head_xform * Vector2(0.0, -142.0 * u)
		_draw_part(canvas, cam_xform, tex_charm, star_pivot, head_rot + _star_angle, Vector2(0.0, -24.0 * u), 0.32 * u)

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
