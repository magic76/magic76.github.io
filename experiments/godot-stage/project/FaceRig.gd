extends RefCounted
class_name FaceRig

## Facial landmarks in head.webp v3 pixels. Keep the painted head intact at rest.
const DUCK_EYES := [Rect2(123, 145, 38, 43), Rect2(237, 142, 27, 39)]
const CAT_EYES := [Rect2(44, 137, 54, 52), Rect2(155, 138, 62, 54)]
const BEAK := [Vector2(158, 210), Vector2(171, 218), Vector2(186, 222),
	Vector2(201, 221), Vector2(218, 215), Vector2(232, 211), Vector2(246, 211)]
const SMILE := [Vector2(100, 224), Vector2(109, 223), Vector2(115, 219),
	Vector2(119, 215), Vector2(125, 221), Vector2(133, 224), Vector2(140, 225)]
# A short, uneven phrase. The stage provides speech activity, not phoneme timing.
const JAW := [0.0, 0.91, 0.62, 0.18, 0.72, 0.0, 0.29, 1.0, 0.76, 0.12, 0.48, 0.0]
const TONGUE := [Vector2(-10, -1.6), Vector2(-5, -5), Vector2(1, -6), Vector2(7, -4),
	Vector2(10, -2), Vector2(3, -0.3), Vector2(-3, 0)]
const LIFT := [0.0, 0.58, 0.93, 1.0, 0.93, 0.58, 0.0]

var _next_blink: float
var _blink := 0.0
var _speech := 0.0
var _jaw := 0.0

func _init(first_blink: float = 1.85) -> void:
	_next_blink = first_blink

func step(delta: float, speaking: bool, reduced: bool) -> void:
	if reduced:
		_blink = 0.0
		_jaw = 0.0
		_speech = 0.0
		return
	_next_blink -= delta
	if _next_blink < -0.20:
		_next_blink = randf_range(2.55, 5.0)
	_blink = smoothstep(0.0, 0.065, -_next_blink) * smoothstep(-0.20, -0.09, _next_blink)
	if not speaking:
		_speech = 0.0
		_jaw = move_toward(_jaw, 0.0, delta * 12.0)
		return
	_speech = fmod(_speech + delta * 11.0, JAW.size())
	var idx := int(_speech)
	var target := lerpf(JAW[idx], JAW[(idx + 1) % JAW.size()], smoothstep(0.0, 1.0, _speech - idx))
	_jaw = move_toward(_jaw, target, delta * 14.0)

func squeeze(amount: float) -> void:
	_blink = maxf(_blink, amount)

func open_wide() -> void:
	_blink = 0.0

func draw(canvas: CanvasItem, tex: Texture2D, scale_factor: float, is_duck: bool) -> void:
	if tex == null:
		return
	var size := tex.get_size()
	var origin := -size * 0.5
	canvas.draw_texture_rect(tex, Rect2(origin * scale_factor, size * scale_factor), false)
	if size != (Vector2(320, 320) if is_duck else Vector2(299, 282)):
		return
	if _blink > 0.0:
		for eye in (DUCK_EYES if is_duck else CAT_EYES):
			_draw_lid(canvas, tex, origin, scale_factor, eye)
	if _jaw > 0.03:
		_draw_jaw(canvas, tex, origin, scale_factor, is_duck)

func _draw_jaw(canvas: CanvasItem, tex: Texture2D, origin: Vector2, sc: float, duck: bool) -> void:
	var seam := BEAK if duck else SMILE
	var opening := PackedVector2Array()
	var lip := PackedVector2Array()
	var uv := PackedVector2Array()
	for i in seam.size():
		opening.append((origin + seam[i]) * sc)
		var edge: Vector2 = seam[i]
		var open_y: float = edge.y + 14.0 * LIFT[i] if duck else 224.0 + 20.0 * LIFT[i]
		edge.y = lerpf(edge.y, open_y, _jaw)
		lip.append((origin + edge) * sc)
		if duck:
			uv.append(seam[i] / tex.get_size())
	for i in range(lip.size() - 2, 0, -1):
		opening.append(lip[i])
	if duck:
		# Keep the illustrated lower bill under the opening, pinned at both corners.
		for x in [246, 158]:
			lip.append((origin + Vector2(x, 258)) * sc)
			uv.append(Vector2(x, 258) / tex.get_size())
		canvas.draw_colored_polygon(lip, Color.WHITE, uv, tex)
	canvas.draw_colored_polygon(opening, Color("67392f"))
	if _jaw > 0.35:
		var tongue := PackedVector2Array()
		var tip := lip[3] - Vector2(0, (1.5 if duck else 3.0) * sc)
		for point in TONGUE:
			tongue.append(tip + point * sc * _jaw * (1.0 if duck else 0.8))
		canvas.draw_colored_polygon(tongue, Color("d77566"))

# Compress the original iris between moving bands of eyelid paint.
func _draw_lid(canvas: CanvasItem, tex: Texture2D, origin: Vector2, sc: float, eye: Rect2) -> void:
	var y := eye.position.y
	var h := eye.size.y
	var source := [y - 9.0, y, y + h, y + h + 2.5]
	var dest := [source[0], y + h * 0.65 * _blink, y + h * (1.0 - 0.345 * _blink), source[3]]
	for i in 3:
		var strip := Rect2(eye.position.x, source[i], eye.size.x, source[i + 1] - source[i])
		var pos := (origin + Vector2(eye.position.x, dest[i])) * sc
		canvas.draw_texture_rect_region(tex, Rect2(pos, Vector2(eye.size.x, dest[i + 1] - dest[i]) * sc), strip)
	if _blink < 0.88:
		return
	var line := PackedVector2Array()
	var center := origin + Vector2(eye.get_center().x, dest[1])
	for i in [0, 1, 2, 3, 4, 3, 2, 1]:
		var t: float = (i - 2) * 0.5
		var depth := 5.0 if line.size() <= 4 else -0.5
		line.append((center + Vector2(t * eye.size.x * 0.43, depth * (1.0 - t * t))) * sc)
	canvas.draw_colored_polygon(line, Color("473329"))
