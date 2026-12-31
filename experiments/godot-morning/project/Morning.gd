extends Node2D

const HEAD = preload("res://head.svg")
const BODY = preload("res://body.svg")
const WING = preload("res://wing.svg")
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

func _ready():
	var room := $"../Room"
	room.scale = Vector2(1000, 1000) / room.texture.get_size()
	if OS.has_feature("web"):
		browser = JavaScriptBridge.get_interface("window")
		reduced = browser.lessMotion
		advance_callback = JavaScriptBridge.create_callback(advance)
		browser.nextBeat = advance_callback
		await RenderingServer.frame_post_draw
		browser.morningReady()
	sample_start = Time.get_ticks_msec()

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
	if reduced:
		return
	age += delta
	time += delta
	if beat == Beat.RING and age >= 1.65:
		change(Beat.AWAKE)
	elif beat == Beat.JUMP and age >= 1.48:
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

func face(p, angle, open, smile, look, stretch):
	var scale_xy := Vector2(1.0 / stretch, stretch)
	draw_set_transform(p, angle, scale_xy)
	draw_texture_rect(HEAD, Rect2(-150,-150,300,300), false)
	var tr := Transform2D(angle, scale_xy, 0, p)
	for side in [-1, 1]:
		var cheek = tr * Vector2(look + side * 73,32)
		oval(cheek, 22, 12, Color("#ffa35b"), angle)
		var eye = tr * Vector2(look + side * 48,5)
		if open < 0.17:
			draw_set_transform(eye, angle)
			draw_arc(Vector2(0,-10 if not smile else 12), 18, 0.62 if not smile else 3.76,
				2.52 if not smile else 5.66, 16, INK, 7, true)
		else:
			oval(eye, 12, 17 * open, Color("#442419"), angle)
			oval(eye + Vector2(3,-6)*open,4.6,4.6*open,Color.WHITE)
			oval(eye + Vector2(-4,6)*open,2,2*open,Color("#eeae6e"))
	var bill = tr * Vector2(look,26)
	var gap = 12 if smile else 1
	oval(bill + Vector2(0,7), 25, 12+gap, INK, angle)
	oval(bill + Vector2(0,7), 21, 8+gap, Color("#a13823"), angle)
	oval(bill + Vector2(0,11+gap), 14, 5, Color("#ff9170"), angle)
	oval(bill, 34, 15, INK, angle)
	oval(bill, 30, 11, Color("#ff9325"), angle)
	oval(bill + Vector2(4,-5), 12, 3, Color("#ffdb77"), angle)

func alarm(ring, up):
	var p = Vector2(875,488)
	var shake = sin(age*58) * ring
	p += Vector2(5 * shake, -absf(sin(age*21)) * ring * 20)
	oval(Vector2(875,554),72,9,Color("#7a382753"))
	art(CLOCK,p,Vector2(160,160),shake*0.19)
	draw_set_transform(p,shake*0.19)
	draw_line(Vector2.ZERO, Vector2(0,-32).rotated(PI/3 if up else 0.0),INK,6,true)
	if ring > 0.15:
		draw_set_transform(p)
		for side in [-1,1]:
			for i in 2:
				var a: float = side * (1.0 + i*0.39)
				draw_line(Vector2.UP.rotated(a)*87, Vector2.UP.rotated(a)*(101+9*shake), Color("#fffddd"), 9, true)


func _draw():
	var jumping := beat == Beat.JUMP
	var up := beat == Beat.UP
	var wake := 0.0
	var ring := 0.0
	if beat == Beat.RING:
		ring = 1.0-smoothstep(0.85,1.25,age)
		wake = smoothstep(0.34,0.66,age)
	elif beat >= Beat.AWAKE:
		wake = 1
	var launch := clampf((age-0.28)/0.88,0,1) if jumping else float(up)
	var lift := 4 * launch * (1-launch)
	var stand := smoothstep(0.0,0.46,age) if jumping else float(up)
	var tuck := smoothstep(0.0,0.16,age)-smoothstep(0.16,0.32,age) if jumping else 0.0
	var land := sin(PI * clampf((age-1.16)/0.27,0,1)) if jumping else 0.0
	var breath := sin(time*2.65)
	var blink := 1.0-smoothstep(0.0,0.09,absf(fmod(time,3.4)-2.7))
	var shift := smoothstep(0.06,0.61,age) if jumping else float(up)
	var quilt_size := Vector2(407-90*shift,258+6*breath-87*shift+48*lift)
	var quilt_pos := Vector2(742-quilt_size.x/2,666-quilt_size.y/2-36*lift)
	if (jumping and launch > 0) or up:
		art(QUILT,quilt_pos,quilt_size,-0.08*lift)
	var body := Vector2(382,508-4*breath).lerp(Vector2(395,501),stand)
	body += Vector2(208*launch,301*launch-326*lift+35*land)
	var head_pos := Vector2(261+13*wake,459-18*wake-4*breath+30*tuck)
	head_pos = head_pos.lerp(body+Vector2(-10*lift,-128+24*land),stand)
	var pose := lerpf(-1.23,0,stand) + 0.20*lift
	var scale_y := 1.0 + 0.09*lift-0.15*land-0.11*tuck
	var wave := sin(time*6)*0.37 if up else 0.0
	var happy := (up and (reduced or age < 1.0)) or (jumping and launch>0.88)
	alarm(ring,up)
	oval(Vector2(603,889),120-48*lift,19-10*lift,Color(0.36,0.13,0.08,launch*0.36))
	oval(Vector2(355,570),167,21,Color(0.45,0.25,0.1,(1-stand)*0.32))
	for side in [-1,1]:
		var foot = body + Vector2(side*43,77+side*lift*15).rotated(pose)
		oval(foot,38,16,INK,side*lift*0.45)
		oval(foot,33,12,Color("#ff9227"),side*lift*0.45)
	art(BODY,body,Vector2(250/scale_y,200*scale_y),pose)
	for side in [-1,1]:
		var pin = body + Vector2(side*69,-25).rotated(pose)
		if side == -1:
			pin = Vector2(313,538).lerp(pin,stand)
		if side == 1 and stand < 0.25:
			continue
		var flap = 0.45+lift*(1.6+sin(age*24)*0.48)
		if up and side==1:
			flap = 2.15+wave
		var rot = pose-side*flap
		if side == -1:
			rot = lerpf(-1.4+0.16*wake,rot,stand)
		art(WING,pin+Vector2(0,35).rotated(rot),Vector2(120,150),rot)
	var angle := lerpf(-0.21+0.15*wake,0.07,stand)+lift*0.18
	if up:
		angle += wave*0.18
	var eyes := wake*(1-blink)*(1-tuck)
	if happy:
		eyes = 0
	face(head_pos,angle,eyes, happy or lift>0.15, (1-stand)*16,scale_y)
	if launch == 0:
		art(QUILT,quilt_pos,quilt_size)
	if beat == Beat.SLEEP:
		for i in 3:
			var t = fmod(time*0.32+i/3.0,1.0)
			draw_set_transform(Vector2(355+95*t,359-130*t),-0.14)
			var font = ThemeDB.fallback_font
			var size := int(28+32*t)
			draw_string_outline(font,Vector2.ZERO,"Z",HORIZONTAL_ALIGNMENT_LEFT,-1,size,8,Color("#553e42"))
			draw_string(font,Vector2.ZERO,"Z",HORIZONTAL_ALIGNMENT_LEFT,-1,size,Color.WHITE)
	if jumping and age>1.16:
		for i in 8:
			var t = (age-1.16)/0.32
			oval(Vector2(603+(-1 if i%2 else 1)*(79+t*(78+i*8)),883-45*sin(t*PI)-i*4),21*(1-t),16*(1-t),Color("#fff5db"))
	if up:
		for i in 5:
			var r = 15+9*sin(time*5+i*8)
			sparkle(Vector2(603,687)+Vector2.from_angle(PI+i*PI/4)*192,r,Color("#fffce3"))
	draw_set_transform(Vector2.ZERO)
	draw_rect(Rect2(0,0,1000,1000),Color(0.14,0.17,0.42,0.21*(1-wake)))
