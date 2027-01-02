class_name QuizOutcomeStage
extends RefCounted

## A single timeline for the authored transfer questions. Authored props are
## semantic names; only this class maps them to local textures or drawn props.
const PROP_ROOT := "/images/picture-english/duck-props/"
const THEATER_ROOT := "/images/duck-theater-v2/"
const ASSETS := {
	"apple": PROP_ROOT+"prop_apple.webp", "book": PROP_ROOT+"prop_book.webp",
	"box": PROP_ROOT+"prop_box.webp", "coffee": PROP_ROOT+"prop_coffee.webp",
	"key": PROP_ROOT+"prop_key.webp", "laptop": PROP_ROOT+"prop_laptop.webp",
	"passport": PROP_ROOT+"prop_passport.webp", "suitcase": PROP_ROOT+"prop_suitcase.webp",
	"star": PROP_ROOT+"prop_star.webp", "table": PROP_ROOT+"fg_cafe_table.webp",
	"bed": PROP_ROOT+"prop_bed.webp", "sofa": PROP_ROOT+"prop_sofa.webp",
	"tv": PROP_ROOT+"prop_tv.webp",
	"cake": THEATER_ROOT+"prop_cake.webp", "bill": THEATER_ROOT+"prop_bill.webp",
	"dishes": THEATER_ROOT+"prop_dishes_stack.webp", "wallet": THEATER_ROOT+"prop_wallet.webp",
}
const SLOTS := {
	"duck": Vector2(0.35,0.76), "cat": Vector2(0.74,0.76),
	"left": Vector2(0.14,0.81), "right": Vector2(0.88,0.81),
	"middle": Vector2(0.53,0.80), "top": Vector2(0.55,0.64),
	"bottom": Vector2(0.55,0.92), "inside": Vector2(0.56,0.81),
	"outside": Vector2(0.90,0.82), "near": Vector2(0.70,0.81),
	"behind": Vector2(0.54,0.73), "front": Vector2(0.58,0.89),
}
const INK := Color("#61483a")
const CREAM := Color("#fff2d8")
const BLUE := Color("#79a6c5")
const GOLD := Color("#e2aa5b")
const GREEN := Color("#79a984")
const RED := Color("#c86e61")

static func asset_url(name: String) -> String:
	return str(ASSETS.get(name,""))

static func slot(name: String) -> Vector2:
	return SLOTS.get(name,SLOTS["middle"])

static func sample(visual: Dictionary, age: float, correct: bool) -> Dictionary:
	var action := str(visual.get("action","show"))
	var actor := str(visual.get("actor","cat"))
	var from_name := str(visual.get("from",actor))
	var to_name := str(visual.get("to","middle"))
	var start := slot(from_name)
	var target := slot(to_name)
	var u := smoothstep(0.12,1.65,age)
	var end := smoothstep(0.0,1.0,u)
	var cat := Vector2(0.76,0.79)
	var duck := Vector2(0.31,0.77)
	var performer := cat if actor == "cat" else duck
	var object := Vector2(0.55,0.81)
	var anchor := Vector2(0.56,0.80)
	var scale := 1.0
	var actor_scale := 1.0
	var open_amount := 0.0
	var level := 0.0
	var pose := "shared_talk"
	var angle := 0.0
	var front_layer := false
	match action:
		"move","hand","carry","raise","lower","drop","show":
			pose = "pickup" if age < 1.75 else "point"
			object = start.lerp(target,end)
			if action in ["hand","carry","raise","show"]:
				object.y -= 0.08 * sin(end*PI) + 0.045
			if action == "carry":
				pose = "walk" if age < 1.65 else "pickup"
				performer = start.lerp(target,end)
				object = performer + Vector2(-0.065,-0.08)
			elif action == "drop":
				object.y += 0.07 * end
				angle = 0.42 * end
			elif action == "raise":
				object.y -= 0.10 * end
			elif action == "lower":
				object.y += 0.06 * end
		"walk","jump","turn":
			pose = "walk" if action == "walk" else ("celebrate" if action == "jump" else "nod")
			performer = start.lerp(target,end)
			if action == "jump":
				performer.y -= sin(end*PI)*0.15
			if to_name == "inside":
				actor_scale = lerpf(1.0,0.57,end)
				front_layer = true
			elif to_name == "behind":
				front_layer = true
			elif to_name == "top":
				performer.y = minf(performer.y,0.64)
			object = anchor
		"open","close":
			pose = "pickup"
			open_amount = end if action == "open" else 1.0-end
			object = target if to_name != "outside" else Vector2(0.58,0.80)
		"on","off","quiet":
			pose = "point"
			object = Vector2(0.55,0.78)
			level = 1.0 if action == "on" else (lerpf(1.0,0.25,end) if action == "quiet" else lerpf(1.0,0.0,end))
		"consume":
			pose = "pickup" if age < 1.4 else "cheer"
			object = start.lerp(performer + Vector2(-0.035,-0.16),end)
			scale = lerpf(1.0,0.38,smoothstep(1.0,2.0,age))
		"sleep","sit","rest":
			if visual.has("to"):
				performer = start.lerp(target,end)
			pose = "wake_blink" if action == "sleep" else "fold"
			actor_scale = lerpf(1,0.78,end)
			performer.y += 0.075*end
			object = Vector2(0.55,0.83)
		"stand":
			if visual.has("to"):
				performer = start.lerp(target,end)
			pose = "wake_getup"
			performer.y += 0.07*(1.0-end)
		"point","look","listen","think","celebrate","shake","talk","wait","work":
			pose = {"point":"point","look":"look_up","listen":"listen","think":"shared_think","celebrate":"cheer","shake":"shake","talk":"shared_talk","wait":"idle","work":"pickup"}[action]
			object = start.lerp(target,end) if visual.has("from") else target
			if action == "shake":
				angle = sin(age*22.0)*0.13*(1.0-end)
			if action == "work":
				object.y -= absf(sin(age*8.0))*0.05*(1.0-end)
		_:
			pose = "point"
	if str(visual.get("prop",""))=="frog" and action=="show":
		object=performer
		actor_scale=1.0-end
	if actor == "cat" and str(visual.get("prop",""))=="duck":
		duck=Vector2(0.55,0.77)
		front_layer=to_name=="behind"
	if actor == "duck" and str(visual.get("prop",""))=="cat":
		cat=Vector2(0.22,0.79) if to_name=="middle" else Vector2(0.36,0.77)
		anchor=Vector2(0.81,0.79) if to_name=="middle" else Vector2(0.68,0.77)
	if actor == "duck":
		duck = performer
	else:
		cat = performer
	return {"duck_pos":duck,"cat_pos":cat,"actor":actor,"actor_scale":actor_scale,
		"duck_pose":pose if actor=="duck" else ("nod" if correct else "shared_surprised"),
		"cat_pose":pose if actor=="cat" else ("cheer" if correct else "shared_think"),
		"prop_pos":object,"anchor_pos":anchor,"scale":scale,"open":open_amount,
		"level":level,"angle":angle,"foreground":front_layer}

static func _rect(node: CanvasItem, pos: Vector2, size: Vector2, color: Color, stroke: float = 3.0) -> void:
	var rect := Rect2(pos,size)
	node.draw_rect(rect,color,true)
	node.draw_rect(rect,INK,false,stroke)

static func _line(node: CanvasItem, a: Vector2, b: Vector2, width: float=5.0, color: Color=INK) -> void:
	node.draw_line(a,b,color,width,true)

static func _oval(node: CanvasItem, center: Vector2, radius: float, color: Color) -> void:
	node.draw_circle(center,radius,color,true,-1.0,true)
	node.draw_arc(center,radius,0.0,TAU,28,INK,3.0,true)

static func _label(node: CanvasItem, value: String, center: Vector2, font_size: int, color: Color=INK) -> void:
	var font := ThemeDB.fallback_font
	var width := font.get_string_size(value,HORIZONTAL_ALIGNMENT_LEFT,-1,font_size).x
	node.draw_string(font,center-Vector2(width*0.5,0),value,HORIZONTAL_ALIGNMENT_LEFT,-1,font_size,color)

## The hand-painted TV retains distinct on, low-volume and off states.
static var _tv_glass := StyleBoxFlat.new()

static func _draw_tv_screen(node: CanvasItem, rect: Rect2, level: float) -> void:
	var screen := Rect2(rect.position+rect.size*Vector2(0.10,0.37),rect.size*Vector2(0.62,0.39))
	_tv_glass.bg_color = Color(0.18,0.25,0.24,0.79) if level<=0.01 else Color(0.72,0.87,0.69,0.25)
	_tv_glass.set_corner_radius_all(int(screen.size.x*0.18))
	node.draw_style_box(_tv_glass,screen)
	for i in range(3):
		if level > float(i)*0.32:
			var bar_size := Vector2(screen.size.x*0.11,screen.size.y*(0.19+0.14*float(i)))
			var bar_pos := screen.position+Vector2(screen.size.x*(0.24+float(i)*0.18),screen.size.y*0.78-bar_size.y)
			node.draw_rect(Rect2(bar_pos,bar_size),Color("#f4cc71"))

## Texture-backed props retain the existing illustrated art. The few objects
## without art use consistent warm outlines and recognizable silhouettes.
static func draw_prop(node: CanvasItem, cache: AssetCache, name: String, center: Vector2, height: float, state: Dictionary) -> void:
	if name.is_empty() or name=="none":
		return
	var tex := cache.get_cached(asset_url(name)) if not asset_url(name).is_empty() else null
	# Open/close must show the state; use the shape implementation for boxes.
	if tex != null and name!="box":
		var ratio := float(tex.get_width())/maxf(1.0,float(tex.get_height()))
		var size := Vector2(height*ratio,height)
		var rect := Rect2(center-size*0.5,size)
		node.draw_texture_rect(tex,rect,false)
		if name=="tv":
			_draw_tv_screen(node,rect,float(state.get("level",0.0)))
		return
	var u := height/100.0
	node.draw_set_transform(center,float(state.get("angle",0.0)),Vector2.ONE*u)
	var opening := float(state.get("open",0.0))
	var level := float(state.get("level",0.0))
	match name:
		"door","house","cafe","station","tunnel":
			_rect(node,Vector2(-43,-48),Vector2(86,96),GOLD)
			_rect(node,Vector2(-30,-40),Vector2(60,80),Color("#6b5140"))
			_rect(node,Vector2(-29,-39),Vector2(58*(1.0-opening)+6,78),CREAM)
			_oval(node,Vector2(22*(1.0-opening)-2,4),4,GOLD)
			if name!="door":
				node.draw_colored_polygon(PackedVector2Array([Vector2(-50,-48),Vector2(0,-70),Vector2(50,-48)]),RED)
		"chair","sofa","bed","table":
			if name=="bed":
				_rect(node,Vector2(-60,-12),Vector2(120,43),CREAM)
				_rect(node,Vector2(-58,-24),Vector2(43,26),Color("#f4d9af"))
			elif name=="table":
				_rect(node,Vector2(-56,-17),Vector2(112,17),GOLD)
			else:
				_rect(node,Vector2(-43,-45),Vector2(86,54),BLUE)
				_rect(node,Vector2(-48,0),Vector2(96,24),CREAM)
			_line(node,Vector2(-38,18),Vector2(-38,48),8)
			_line(node,Vector2(38,18),Vector2(38,48),8)
		"bag","box","bowl","can":
			if name=="bag":
				node.draw_arc(Vector2(0,-31),25,PI,TAU,20,INK,7,true)
			_rect(node,Vector2(-45,-22),Vector2(90,66),GOLD)
			_rect(node,Vector2(-44,-25-opening*20),Vector2(88,14),CREAM)
			if name=="can":
				_line(node,Vector2(-44,-5),Vector2(44,-5),4,BLUE)
		"light","music":
			if name=="light":
				_oval(node,Vector2(0,-6),32,GOLD if level>0.01 else CREAM)
				_rect(node,Vector2(-13,22),Vector2(26,17),INK)
				if level>0.01:
					for i in range(8):
						var direction := Vector2.from_angle(float(i)*TAU/8.0)
						_line(node,direction*39,direction*51,4,GOLD)
			else:
				_rect(node,Vector2(-34,-39),Vector2(68,78),BLUE)
				_oval(node,Vector2(0,5),25,INK)
				_oval(node,Vector2(0,5),11,CREAM)
				if level>0.0:
					node.draw_arc(Vector2(12,0),34,-0.9,0.9,18,GOLD,4,true)
		"tv","phone","camera","computer","screen","mirror":
			_rect(node,Vector2(-50,-35),Vector2(100,70),INK)
			_rect(node,Vector2(-43,-28),Vector2(86,56),GREEN if level>0.01 else Color("#38434b"))
			if name=="camera":
				_oval(node,Vector2(0,0),22,BLUE)
				_oval(node,Vector2(0,0),10,INK)
			else:
				for i in range(3):
					if level>float(i)*0.32:
						_rect(node,Vector2(-22+float(i)*16,14-float(i+1)*12),Vector2(10,float(i+1)*12),GOLD,1)
			_line(node,Vector2(-22,45),Vector2(22,45),6)
		"bus","taxi","car":
			_rect(node,Vector2(-64,-28),Vector2(128,54),GOLD if name=="taxi" else BLUE)
			for i in range(3):
				_rect(node,Vector2(-48+i*32,-21),Vector2(24,22),CREAM,2)
			_oval(node,Vector2(-40,30),13,INK)
			_oval(node,Vector2(40,30),13,INK)
		"clock","calendar","ticket","sign","bill","battery","menu","contract":
			_rect(node,Vector2(-43,-40),Vector2(86,80),CREAM)
			if name=="clock":
				_oval(node,Vector2.ZERO,31,Color.WHITE)
				_line(node,Vector2.ZERO,Vector2(0,-19),4)
				_line(node,Vector2.ZERO,Vector2(17,8),4,RED)
			elif name=="battery":
				_rect(node,Vector2(-29,-16),Vector2(58,32),GREEN if level>0.1 else RED)
			else:
				_line(node,Vector2(-31,-12),Vector2(32,-12),3,BLUE)
				_line(node,Vector2(-31,4),Vector2(25,4),3)
				_line(node,Vector2(-31,20),Vector2(16,20),3)
		"pencil","spoon","mic","guitar","dumbbell","mouse":
			_line(node,Vector2(-31,32),Vector2(28,-30),12,GOLD if name=="pencil" else BLUE)
			if name=="pencil":
				node.draw_colored_polygon(PackedVector2Array([Vector2(22,-35),Vector2(38,-43),Vector2(33,-24)]),INK)
			elif name=="mouse":
				_oval(node,Vector2.ZERO,30,CREAM)
				_line(node,Vector2(0,-26),Vector2(0,2),3)
			else:
				_oval(node,Vector2(28,-30),15,INK if name=="mic" else CREAM)
			if name=="guitar":
				_oval(node,Vector2(-25,22),28,GOLD)
			if name=="dumbbell":
				_oval(node,Vector2(-31,32),17,BLUE)
		"umbrella":
			node.draw_colored_polygon(PackedVector2Array([Vector2(-58,-4),Vector2(-38,-36),Vector2(0,-51),Vector2(38,-36),Vector2(58,-4)]),BLUE)
			_line(node,Vector2(0,-6),Vector2(0,43),5)
			node.draw_arc(Vector2(10,43),10,0,PI,14,INK,5,true)
		"hat":
			_oval(node,Vector2(0,10),34,GOLD)
			_rect(node,Vector2(-42,9),Vector2(84,10),INK)
		"shirt":
			node.draw_colored_polygon(PackedVector2Array([Vector2(-35,-25),Vector2(-15,-38),Vector2(15,-38),Vector2(35,-25),Vector2(49,3),Vector2(25,9),Vector2(25,40),Vector2(-25,40),Vector2(-25,9),Vector2(-49,3)]),BLUE)
			_line(node,Vector2(-35,-25),Vector2(-15,-38),3)
		"water","milk":
			_rect(node,Vector2(-24,-35),Vector2(48,75),BLUE if name=="water" else CREAM)
			_rect(node,Vector2(-14,-49),Vector2(28,14),GOLD)
			_rect(node,Vector2(-23,-8),Vector2(46,24),Color.WHITE)
		"fish":
			_oval(node,Vector2(-9,0),27,BLUE)
			node.draw_colored_polygon(PackedVector2Array([Vector2(15,0),Vector2(45,-25),Vector2(45,25)]),BLUE)
			_oval(node,Vector2(-18,-5),4,INK)
		"pizza","sandwich":
			node.draw_colored_polygon(PackedVector2Array([Vector2(-46,29),Vector2(46,29),Vector2(0,-43)]),GOLD)
			_line(node,Vector2(-46,29),Vector2(46,29),8,INK)
			for i in range(3):_oval(node,Vector2(float(i-1)*14,10),6,RED)
		"fries":
			_rect(node,Vector2(-32,-6),Vector2(64,46),RED)
			for i in range(5):_rect(node,Vector2(-24+float(i)*10,-39+float(i%2)*6),Vector2(9,50),GOLD,1.3)
		"cookie":
			_oval(node,Vector2.ZERO,33,GOLD)
			for i in range(5):_oval(node,Vector2.from_angle(float(i)*1.3)*18,5,INK)
		"ball","hoop","heart","popcorn":
			if name=="heart":
				node.draw_colored_polygon(PackedVector2Array([Vector2(-39,-14),Vector2(39,-14),Vector2(0,42)]),RED)
				_oval(node,Vector2(-20,-16),23,RED)
				_oval(node,Vector2(20,-16),23,RED)
			else:
				_oval(node,Vector2.ZERO,35,GOLD)
			if name=="ball" or name=="hoop":
				_line(node,Vector2(-25,-25),Vector2(26,25),3)
				_line(node,Vector2(25,-25),Vector2(-25,25),3)
			elif name=="popcorn":
				for i in range(5):
					_oval(node,Vector2(-24+12*i,-12+float(i%2)*16),10,CREAM)
		"duck","cat","dog","frog":
			var fur := GOLD if name=="duck" else (GREEN if name=="frog" else CREAM)
			_oval(node,Vector2(0,13),28,fur)
			_oval(node,Vector2(0,-17),30,fur)
			if name in ["cat","dog"]:
				node.draw_colored_polygon(PackedVector2Array([Vector2(-28,-30),Vector2(-23,-64),Vector2(-2,-37)]),fur)
				node.draw_colored_polygon(PackedVector2Array([Vector2(28,-30),Vector2(23,-64),Vector2(2,-37)]),fur)
			elif name=="frog":
				_oval(node,Vector2(-18,-38),14,GREEN)
				_oval(node,Vector2(18,-38),14,GREEN)
			_oval(node,Vector2(-11,-18),5,INK)
			_oval(node,Vector2(11,-18),5,INK)
			if name=="duck":
				_rect(node,Vector2(-13,-6),Vector2(26,10),RED)
			else:
				_line(node,Vector2(-10,-3),Vector2(10,-3),3)
		"sink":
			_rect(node,Vector2(-55,-12),Vector2(110,52),BLUE)
			_rect(node,Vector2(-44,-8),Vector2(88,25),CREAM)
			_line(node,Vector2(0,-13),Vector2(0,-40),9)
			_line(node,Vector2(0,-40),Vector2(27,-40),9)
		"road","fence":
			_rect(node,Vector2(-72,-18),Vector2(144,36),Color("#9b8f79") if name=="road" else GOLD)
			for i in range(4):
				_line(node,Vector2(-58+float(i)*36,-15),Vector2(-58+float(i)*36,18),6,CREAM)
		_:
			# A small illustrated placard for abstract props, not a replacement
			# for the authored actor movement. Keep the English object legible.
			_rect(node,Vector2(-48,-30),Vector2(96,60),CREAM)
			_oval(node,Vector2.ZERO,16,BLUE)
	node.draw_set_transform(Vector2.ZERO,0.0,Vector2.ONE)
	_label(node,name.replace("_"," ").to_upper(),center+Vector2(0,height*0.60),int(maxf(13.0,height*0.15)))
