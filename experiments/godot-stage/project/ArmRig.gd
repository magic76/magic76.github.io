class_name ArmRig
extends RefCounted

## Bind each illustration along its painted shoulder-to-cuff diagonal. Distances
## are in character units, with +X outward on either side and +Y down.
var side: float
var shoulder: Vector2
var length: float
var angles := Vector3(0.60, 0.10, -0.06)
var _target_y_offset := 0.0
var _origin: Vector2
var _along: Vector2
var _across: Vector2
var _width: float
var _cuff: float
var _end: float
var _hand_scale: float

func _init(duck: bool, left: bool) -> void:
	side = -1.0 if left else 1.0
	if duck:
		shoulder = Vector2(side * 54, -31)
		length = 40.0
		_origin = Vector2(204, 55) if left else Vector2(28, 55)
		_along = Vector2(side * 0.67, 0.74).normalized()
		_width = 73.0
		_cuff = 151.0
		_end = 246.0
		_hand_scale = 0.49
	else:
		# Lower the cat sleeves away from its cheek and onto the painted shirt.
		# Keep existing gesture targets in torso-space while the joint moves down.
		_target_y_offset = 10.0
		shoulder = Vector2(side * 53, -41 + _target_y_offset)
		length = 36.0
		_origin = Vector2(124, 50) if left else Vector2(37, 50)
		_along = Vector2(side * 0.47, 0.88).normalized()
		_width = 62.0
		_cuff = 132.0
		_end = 220.0
		_hand_scale = 0.50
	_across = Vector2(_along.y, -_along.x)

## Equal-length two-link IK. Solve before blending so opposite elbow branches
## never flip on crossing a target, and no bone changes length in transition.
func solve(x: float, y: float, roll: float, raised := false) -> Vector3:
	y -= _target_y_offset
	var direction := atan2(x, y)
	var bend := acos(clampf(Vector2(x, y).length() / (2.0 * length), 0.34, 1.0))
	if raised:
		bend = -bend
	return Vector3(direction + bend, direction - bend, direction - bend + roll)

func _axis(angle: float) -> Vector2:
	return Vector2(side * sin(angle), cos(angle))

func palm_offset() -> Vector2:
	return _axis(angles.z) * 22.0

func wrist() -> Vector2:
	return shoulder + (_axis(angles.x) + _axis(angles.y)) * length

## A rounded overlap at each joint covers the outside of a fold without
## stretching the artwork across the inside. Paw and fingers stay rigid.
func draw(canvas: CanvasItem, texture: Texture2D) -> void:
	if texture == null:
		return
	var upper := _axis(angles.x)
	var lower := _axis(angles.y)
	var hand := _axis(angles.z)
	var elbow := shoulder + upper * length
	var cuff := elbow + lower * length
	var mid := _cuff * 0.5
	_piece(canvas, texture, shoulder, upper, 0.0, -52.0, mid + 1.0, length / mid)
	_joint(canvas, texture, elbow, upper, lower, mid)
	_piece(canvas, texture, elbow, lower, mid, mid - 1.0, _cuff + 1.0, length / mid)
	_joint(canvas, texture, cuff, lower, hand, _cuff)
	_piece(canvas, texture, cuff, hand, _cuff, _cuff - 1.0, _end, _hand_scale)

func _piece(canvas: CanvasItem, tex: Texture2D, pivot: Vector2, axis: Vector2,
		bind: float, start: float, end: float, factor: float) -> void:
	var offset := Vector2(axis.y, -axis.x) * _width * _hand_scale
	var a := pivot + axis * ((start - bind) * factor)
	var b := pivot + axis * ((end - bind) * factor)
	var u := _across * _width
	var v := _origin + _along * start
	var w := _origin + _along * end
	var size := tex.get_size()
	canvas.draw_colored_polygon(PackedVector2Array([a-offset, a+offset, b+offset, b-offset]), Color.WHITE,
		PackedVector2Array([(v-u)/size, (v+u)/size, (w+u)/size, (w-u)/size]), tex)

func _joint(canvas: CanvasItem, tex: Texture2D, pivot: Vector2, a: Vector2, b: Vector2, bind: float) -> void:
	var turn := a.angle_to(b)
	if absf(turn) < 0.025:
		return
	var radius := signf(turn) * _width
	var normal := Vector2(a.y, -a.x) * radius * _hand_scale
	var center := _origin + _along * bind
	var size := tex.get_size()
	# Keep the radial texture mapping even when the elbow is tightly folded.
	var count := ceili(absf(turn) / 0.48)
	var start := pivot + normal - a * 0.6
	var edge := (center + _across * radius) / size
	var uv := PackedVector2Array([center / size, edge, edge])
	for i in range(1, count + 1):
		var end := pivot + normal.rotated(turn * i / count)
		if i == count:
			end += b * 0.6
		canvas.draw_colored_polygon(PackedVector2Array([pivot, start, end]), Color.WHITE, uv, tex)
		start = end
