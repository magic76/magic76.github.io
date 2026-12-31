extends Node2D

const STAR = preload("res://Star.svg")
var classic := false
var lesson_callback
var paused := false
var sitting := false
var six := false
var compare := false
const QUILT = preload("res://quilt.svg")
const CLOCK = preload("res://clock.svg")
const INK = Color("#613022")
enum Beat { SLEEP, RING, AWAKE, JUMP, UP }
var beat := Beat.SLEEP
var age := 0.0
var time := 0.0
var reduced := false
var browser
var advance_callback
var sample_start := 0
var frames := 0

# Use the original encoded sheets. Reimporting decoded art into the pack
# would quadruple these assets and discard the shared WebP compression.
var blink_sheet := read_sheet("blink")
var jump_sheet := read_sheet("surprised")
var wave_sheet := read_sheet("wave")

func read_sheet(action: String) -> Texture2D:
	var image := Image.new()
	var bytes := FileAccess.get_file_as_bytes("res://duck/%s.bin" % action)
	if image.load_webp_from_buffer(bytes) != OK or image.get_size() != Vector2i(960,640):
		push_error("Invalid Koolo sprite sheet: " + action)
		return null
	return ImageTexture.create_from_image(image)

func _ready():
	var fabric := ShaderMaterial.new()
	fabric.shader = preload("res://Hood.gdshader")
	material = fabric
	var room := $"../Room"
	room.scale = Vector2(1000, 1000) / room.texture.get_size()
	if OS.has_feature("web"):
		browser = JavaScriptBridge.get_interface("window")
		reduced = browser.lessMotion
		advance_callback = JavaScriptBridge.create_callback(advance)
		browser.nextBeat = advance_callback
		classic = browser.originalCoat
		fabric.set_shader_parameter("original",classic)
		lesson_callback = JavaScriptBridge.create_callback(sync_lesson)
		browser.lessonCue = lesson_callback
		await RenderingServer.frame_post_draw
		browser.morningReady()
	sample_start = Time.get_ticks_msec()

# React owns narration, quizzes and navigation. Seek directly on replay or skip.
func sync_lesson(args):
	paused = not args[1]
	if not args[2]:
		return
	var line := int(args[0])
	sitting = line == 4
	six = line >= 7 and line <= 12
	compare = line in [0,6,7,9,19] and not reduced
	if sitting:
		change(Beat.JUMP)
		age = 0.42
	elif line == 5 and not reduced:
		change(Beat.JUMP)
		age = 0.43
	elif line in [5,8,10,11,12] or (reduced and line in [6,7,9,19]):
		change(Beat.UP)
	elif line in [0,1,13,14] and not reduced:
		change(Beat.RING)
	else:
		change(Beat.AWAKE)

func advance(_args = []):
	match beat:
		Beat.SLEEP: change(Beat.AWAKE if reduced else Beat.RING)
		Beat.AWAKE: change(Beat.UP if reduced else Beat.JUMP)
		Beat.UP: change(Beat.SLEEP)

func change(next: Beat):
	beat = next
	age = 0.0
	queue_redraw()
	if browser:
		browser.showBeat(beat)

func _unhandled_input(event):
	if browser == null and (event.is_action_pressed("ui_accept") or
			(event is InputEventMouseButton and event.pressed)):
		advance()

func _process(delta):
	if reduced or paused or sitting:
		return
	age += delta
	time += delta
	if beat == Beat.RING and age >= 1.65:
		change(Beat.AWAKE)
	elif compare and beat == Beat.AWAKE and age >= 1.15:
		change(Beat.JUMP)
	elif beat == Beat.JUMP and age >= 1.65:
		change(Beat.UP)
	frames += 1
	var now := Time.get_ticks_msec()
	if browser and now - sample_start >= 1000:
		browser.reportFPS(roundi(frames * 1000.0 / (now - sample_start)))
		sample_start = now
		frames = 0
	queue_redraw()

func art(tex, center, size, angle = 0.0):
	draw_set_transform(center, angle)
	draw_texture_rect(tex, Rect2(-size * 0.5, size), false)

func oval(p, w, h, tint, angle = 0.0):
	draw_set_transform(p, angle, Vector2(w, h)/24.0)
	draw_circle(Vector2.ZERO, 24.0, tint, true, -1, true)

func sparkle(p, r, color):
	draw_set_transform(p)
	var points = PackedVector2Array()
	for i in 8:
		points.append(Vector2.from_angle(i * PI / 4) * r * (1 if i % 2 == 0 else 0.33))
	draw_colored_polygon(points, color)

func alarm(ring, up):
	var p = Vector2(875,488)
	var shake = sin(age*58) * ring
	p += Vector2(5 * shake, -absf(sin(age*21)) * ring * 20)
	oval(Vector2(875,554),72,9,Color("#7a382753"))
	art(CLOCK,p,Vector2(160,160),shake*0.19)
	draw_set_transform(p,shake*0.19)
	if six:
		draw_line(Vector2.ZERO,Vector2(-12,20),Color("#fff6d6"),9,true)
		draw_line(Vector2.ZERO,Vector2(0,24),INK,6,true)
		draw_circle(Vector2.ZERO,5,INK)
	draw_line(Vector2.ZERO, Vector2(0,-32).rotated(PI/3 if up else 0.0),INK,6,true)
	if ring > 0.15:
		draw_set_transform(p)
		for side in [-1,1]:
			for i in 2:
				var a: float = side * (1.0 + i*0.39)
				draw_line(Vector2.UP.rotated(a)*87, Vector2.UP.rotated(a)*(101+9*shake), Color("#fffddd"), 9, true)


const CELL := Vector2(320, 320)
const NECK := Vector2(160, 130)
# Follow the inside edge of the hood so the collar overlaps the shoulders.
const HOOD := [Vector2(73,18), Vector2(241,18), Vector2(241,122),
	Vector2(211,132), Vector2(191,141), Vector2(171,160), Vector2(136,143),
	Vector2(103,134), Vector2(73,124)]

func frame_origin(index: int) -> Vector2:
	return Vector2(index % 3, floori(index / 3.0)) * CELL

func signature_star(point: Vector2, rotation: float, zoom: float):
	if classic:
		return
	var spring := sin(5*time)*0.065
	if beat == Beat.JUMP:
		spring += sin(age*14)*0.30
	var tip := point + Vector2(-11,-13).rotated(rotation+spring)*zoom
	draw_set_transform(Vector2.ZERO)
	draw_line(point,tip,Color("#653735"),5.0,true)
	art(STAR,tip,Vector2(42,40)*zoom,rotation-0.26+spring)

func full_pose(sheet: Texture2D, index: int, feet: Vector2, angle: float, zoom: float):
	draw_set_transform(feet, angle, Vector2.ONE * zoom)
	draw_texture_rect_region(sheet, Rect2(-160, -307, 320, 320), Rect2(frame_origin(index), CELL))

	var crown := Vector2(0,-273) if sheet == blink_sheet else Vector2(-4,-288)
	if sheet == jump_sheet and index == 1:
		crown.y += 10
	signature_star(feet+crown.rotated(angle)*zoom,angle,zoom)

func sleepy_eyes() -> int:
	if beat == Beat.SLEEP:
		return 2
	if beat == Beat.RING:
		if age < 0.30: return 2
		if age < 0.44: return 1
		if age < 0.76: return 3
		if age < 1.03: return 2
		return 3
	if beat == Beat.JUMP:
		return 2 if age < 0.15 else 3
	var glance := fmod(age, 4.8)
	if glance < 0.65: return 3
	if glance > 2.7 and glance < 2.84: return 2
	return 0

func in_bed(breath: float, wake: float, rise: float, tuck: float):
	# The coat pivots at the collar. The duck can look at the clock without
	# moving its boots. The quilt hides the legs until the duck sits up.
	var zoom := lerpf(1.61, 1.30, rise)
	var collar := Vector2(273+12*wake,502-19*wake+4*breath+12*tuck)
	collar = collar.lerp(Vector2(369,359), rise)
	var turn := lerpf(-1.54, 0.0, rise)
	var tilt := lerpf(-0.42+0.28*wake+0.022*breath, 0.0, rise)
	collar.y -= 44*sin(PI*rise)
	# Tuck the far sleeve behind the pillow. Lift the coat as the duck
	# rolls forward, so the boots meet the mattress instead of crossing it.
	var shoulder := collar + Vector2(-12,-28) * (1-rise)
	shoulder.y -= 17*sin(PI*rise)
	var scale_coat := lerpf(1.08,1.30,rise)
	var far_side := lerpf(200.0,272.0,smoothstep(0.25,0.85,rise))
	draw_set_transform(shoulder,turn,Vector2.ONE*scale_coat)
	var coat := PackedVector2Array([Vector2(45,156),Vector2(100,137),
		Vector2(162,130),Vector2(far_side,140),Vector2(far_side,317),Vector2(45,317)])
	var outline := PackedVector2Array()
	var tex_coords := PackedVector2Array()
	for pos in coat:
		outline.append(pos - NECK)
		tex_coords.append(pos / blink_sheet.get_size())
	draw_colored_polygon(outline,Color.WHITE,tex_coords,blink_sheet)
	draw_set_transform(collar, tilt, Vector2.ONE*zoom)
	var origin := frame_origin(sleepy_eyes())
	var points := PackedVector2Array()
	var uv := PackedVector2Array()
	for vertex in HOOD:
		points.append(vertex - NECK)
		uv.append((vertex + origin) / blink_sheet.get_size())
	draw_colored_polygon(points, Color.WHITE, uv, blink_sheet)

	signature_star(collar+Vector2(-2,-94).rotated(tilt)*zoom,tilt,zoom)

func out_of_bed(flight: float, lift: float, land: float, breath: float):
	# Anchor boots to the rug. Change cels at anticipation, takeoff, apex and contact.
	var feet := Vector2(369 + 225*flight, 589 + 301*flight - 325*lift)
	var zoom := lerpf(1.30, 1.44, flight)
	if beat == Beat.JUMP:
		var frame := 1
		if flight > 0.02: frame = 2
		if flight > 0.51: frame = 3
		if flight >= 1.0: frame = 4 if land > 0.12 else 5
		full_pose(jump_sheet,frame,feet,0.14*sin(flight*TAU),zoom)
		return
	var index := 0
	if not reduced and age < 1.08:
		var wave := [0, 1, 2, 3, 2, 3, 2, 4, 5]
		index = wave[mini(int(age/0.12), wave.size()-1)]
	if reduced:
		index = 2
	var idle := fmod(age,3.7)
	if age >= 1.17 and not reduced:
		var eyes := 2 if idle > 2.52 and idle < 2.68 else 0
		full_pose(blink_sheet,eyes,feet,0.016*breath,zoom*1.05)
	else:
		full_pose(wave_sheet,index,feet,0.016*breath,zoom)

func _draw():
	var jumping := beat == Beat.JUMP
	var up := beat == Beat.UP
	var ring := 0.0
	var wake := float(beat >= Beat.AWAKE)
	if beat == Beat.RING:
		ring = 1.0-smoothstep(1.09,1.38,age)
		wake = smoothstep(0.26,0.5,age)-smoothstep(0.74,0.93,age)+smoothstep(0.98,1.17,age)
	var flight := clampf((age-0.49)/0.88,0,1) if jumping else float(up)
	var lift := 4 * flight * (1-flight)
	var rise := smoothstep(0.09,0.43,age) if jumping else float(up)
	var tuck := smoothstep(0.0,0.10,age)-smoothstep(0.10,0.26,age) if jumping else 0.0
	var land := sin(PI * clampf((age-1.37)/0.26,0,1)) if jumping else 0.0
	var breath := sin(time*2.65)
	var shift := smoothstep(0.06,0.64,age) if jumping else float(up)
	var quilt_size := Vector2(397-80*shift,264+5*breath-93*shift+40*lift)
	var quilt_pos := Vector2(742-quilt_size.x/2,666-quilt_size.y/2-36*lift)
	alarm(ring,up or jumping)
	oval(Vector2(594,890),123-48*lift,19-10*lift,Color(0.36,0.13,0.08,flight*0.36))
	oval(Vector2(335,564),155,21,Color(0.45,0.25,0.1,(1-rise)*0.32))
	if rise < 1.0:
		in_bed(breath,wake,rise,tuck)
	art(QUILT,quilt_pos,quilt_size,-0.08*lift)
	if rise >= 1.0:
		out_of_bed(flight,lift,land,breath)
	if beat == Beat.SLEEP:
		for i in 3:
			var t = fmod(time*0.32+i/3.0,1.0)
			draw_set_transform(Vector2(355+95*t,359-130*t),-0.14)
			var font = ThemeDB.fallback_font
			var size := int(28+32*t)
			draw_string_outline(font,Vector2.ZERO,"Z",HORIZONTAL_ALIGNMENT_LEFT,-1,size,8,Color("#553e42"))
			draw_string(font,Vector2.ZERO,"Z",HORIZONTAL_ALIGNMENT_LEFT,-1,size,Color.WHITE)
	if jumping and age>1.37:
		for i in 8:
			var t = (age-1.37)/0.28
			oval(Vector2(603+(-1 if i%2 else 1)*(79+t*(78+i*8)),883-45*sin(t*PI)-i*4),21*(1-t),16*(1-t),Color("#fff5db"))
	if up:
		for i in 5:
			var r = 15+9*sin(time*5+i*8)
			sparkle(Vector2(594,665)+Vector2.from_angle(PI+i*PI/4)*213,r,Color("#fffce3"))
	draw_set_transform(Vector2.ZERO)
	var daylight := smoothstep(0.30,1.20,age) if beat == Beat.RING else wake
	if daylight < 1:
		draw_rect(Rect2(0,0,1000,1000), Color(0.14,0.17,0.42,0.21*(1-daylight)))
