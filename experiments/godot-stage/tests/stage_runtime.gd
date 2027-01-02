extends SceneTree

func _initialize() -> void:
	create_timer(4.0).timeout.connect(func(): quit(1))
	call_deferred("_run")

func _run() -> void:
	var stage = load("res://StageController.gd").new()
	# Use in-memory textures; this fixture makes no network requests.
	stage._cache = AssetCache.new()
	stage._duck_rig = DuckRig.new()
	stage._cat_rig = CatRig.new()
	stage._hood_material = ShaderMaterial.new()
	stage._hood_material.shader = preload("res://Hood.gdshader")
	var image := Image.create(2, 2, false, Image.FORMAT_RGBA8)
	image.fill(Color.WHITE)
	var tex := ImageTexture.create_from_image(image)
	for url in DuckRig.PART_URLS.values():
		stage._cache._store(url, tex)
	for url in CatRig.PART_URLS.values():
		stage._cache._store(url, tex)
	stage._received_directive = true
	stage._mode = "tips"
	stage._bg_url = "classroom"
	stage._guided = true
	stage._classroom_bg_url = "classroom"
	assert(not stage._initial_scene_ready(), "Bridge ready is not visual ready")
	stage._cache._store("classroom", tex)
	stage._cache._store(QuizOutcomeStage.asset_url("bed"),tex)
	assert(stage._initial_scene_ready(), "Initial classroom and actor textures are ready")
	stage._initial_prepared = true
	stage._playing = true
	stage._choosing = true
	stage._picked_state = "correct"
	stage._hop = 1.0
	stage._spawn_confetti(Vector2(0.4, 0.6), 3)
	stage._process(0.1)
	assert(stage._beat_age == 0.0, "Quiz must not advance beat time")
	assert(stage._hop < 1.0, "Correct-answer animation must advance")
	assert(stage._particles[0]["life"] > 0.0, "Confetti must animate while waiting")
	stage._mode = "theater"
	stage._choosing = false
	stage._picked_state = "none"
	stage._base_duck_pose = "look_up"
	stage._base_cat_pose = "hold_cup"
	stage._cues = [{"ms": 100, "duck": "dishes_shock", "cat": "accuse"}]
	stage._beat_age = 0.2
	var shot: Dictionary = stage._sample_theater_shot()
	assert(shot["duck"] == "dishes_shock" and shot["cat"] == "accuse", "Timed cues must select both actor poses")
	stage._step_actors(0.05)
	assert(stage._duck_rig._action == "shock" and stage._duck_rig.near.wrist().y < 20.0, "Duck must lift its wing on the timed shock cue")
	assert(stage._cat_rig._action == "point" and stage._cat_rig.far.wrist().x < -90.0, "Cat must extend its paw on the timed accusation")
	assert(_check_cat_shoulders(stage._duck_rig, stage._cat_rig))
	assert(_check_acting(stage._duck_rig, stage._cat_rig))
	assert(_check_fitting(stage))
	assert(_check_shopping(stage))
	assert(_check_wakeup(stage))
	assert(_check_pizza(stage))
	assert(_check_take_actions(stage))
	assert(_check_authored_quiz_outcomes(stage))
	assert(_check_scene_art(stage, tex))
	stage._cache.free()
	stage.free()
	print("Godot readiness, quiz, timed cues, arm reach, acting, facial motion, fitting and wake-up passed")
	quit()

func _check_cat_shoulders(duck: DuckRig, cat: CatRig) -> bool:
	# Both lowered cat sleeves must stay mirrored; the duck skeleton is unchanged.
	assert(cat.near.shoulder.is_equal_approx(Vector2(53, -31)))
	assert(cat.far.shoulder.is_equal_approx(Vector2(-53, -31)))
	assert(duck.near.shoulder.is_equal_approx(Vector2(-54, -31)))
	assert(duck.far.shoulder.is_equal_approx(Vector2(54, -31)))
	# Authored target (x=30, y=18) originally relative to y=-41 must
	# still reach torso y=-23 even after the shoulder anchor is lowered.
	for arm: ArmRig in [cat.near, cat.far]:
		var old_angles := arm.angles
		arm.angles = arm.solve(30, 18, 0.0, true)
		assert(arm.wrist().is_equal_approx(Vector2(arm.side * 83, -23)))
		arm.angles = old_angles
	return true

func _check_acting(duck: DuckRig, cat: CatRig) -> bool:
	for fps: int in [24, 30, 60, 120]:
		var dt := 1.0 / fps
		for actor: PuppetRig in [duck, cat]:
			for pose in ["idle", "shared_talk", "listen", "nod", "shake", "wave", "explain", "point", "shared_think", "shared_surprised", "celebrate", "pickup"]:
				var previous := actor.near.wrist()
				var max_lift := 0.0
				var max_jaw := 0.0
				for frame in fps:
					actor.step(dt, pose, pose == "shared_talk", false, false)
					var wrist := actor.near.wrist()
					assert(wrist.is_finite() and actor.far.wrist().is_finite())
					assert(wrist.distance_to(actor.near.shoulder) <= actor.near.length * 2.0 + 0.001)
					assert(wrist.distance_to(previous) < 100.0, "No single-frame arm flip")
					max_lift = maxf(actor._lift, max_lift)
					max_jaw = maxf(actor.face._jaw, max_jaw)
					previous = wrist
				if pose == "shared_think":
					var palm := actor.near.wrist() + actor.near.palm_offset()
					assert(absf(palm.x) < 35 and palm.y < -34, "Thinking hand rests at chin, not below counter")
				if pose == "shared_talk":
					assert(max_jaw > 0.55)
				if pose == "celebrate":
					assert(max_lift > 18)
			actor.step(0.0, "wave", true, false, true)
			var frozen := actor.far.angles
			actor.step(dt, "wave", true, false, true)
			assert(actor.far.angles.is_equal_approx(frozen) and actor.face._jaw == 0 and actor.face._blink == 0)
		for i in fps:
			duck.step(dt, "shared_think", false, true, false)
			cat.step(dt, "shared_talk", true, true, false)
		assert(duck._action == "listen" and cat._action == "listen" and cat.face._jaw == 0.0)
	return true

func _check_fitting(stage) -> bool:
	var duck: DuckRig = stage._duck_rig
	var cat: CatRig = stage._cat_rig
	var line := {"mode": "theater", "speaker": "duck", "speaking": true, "restart": true,
		"duckPose": "shared_talk", "catPose": "shared_think", "cues": [{"ms": 850, "cat": "shared_happy"}]}
	for fps: int in [24, 30, 60, 120]:
		var dt := 1.0 / fps
		line.beatId = "shopping-clothes_good_line"
		stage.apply_directive(line)
		for frame in fps:
			stage._process(dt)
			if frame == int(0.4 * fps):
				assert(cat.far.wrist().y > 0, "Cat reacts after the first stroke")
		assert(duck._lift > 65 and duck.near.wrist().y < -45 and duck.far.wrist().y < -40)
		assert(cat._action == "wind" and cat.far.wrist().y < -50 and cat.face._blink > 0.9)
		stage._playing = false
		var frozen := duck._age
		stage._process(dt)
		assert(duck._age == frozen)
		stage.apply_directive(line)
		assert(duck._age == 0 and cat._age == 0, "Replay restarts both gestures")
		line.beatId = "shopping-clothes_oops_mixup"
		stage.apply_directive(line)
		var peak := 0.0
		for frame in 2 * fps:
			stage._process(dt)
			peak = maxf(peak, duck._pop)
			if frame > fps / 2.0:
				assert(duck.near.wrist().y > 35 and duck.far.wrist().y > 35)
				assert(duck._lift < 9, "The charm pops instead of the duck")
		assert(peak > 37 and duck._pop == 0 and cat._action == "inspect_fit")
		line.beatId = "shopping-clothes_oops_replay"
		stage.apply_directive(line)
		assert(stage._fitting.is_empty() and duck._action == "talk" and cat._action == "think")
	line.beatId = "shopping-clothes_good_line"
	line.reducedMotion = true
	stage.apply_directive(line)
	assert(duck._lift == 0 and duck.face._blink == 0 and cat.face._blink == 0)
	line.choosing = true
	stage.apply_directive(line)
	assert(stage._fitting.is_empty() and duck._action == "listen")
	line.choosing = false
	line.coat = "classic"
	stage.apply_directive(line)
	assert(stage._fitting.is_empty())
	return true

func _check_shopping(stage) -> bool:
	var duck: DuckRig = stage._duck_rig
	var cat: CatRig = stage._cat_rig
	var line := {"mode": "theater", "coat": "star", "reducedMotion": false, "restart": true,
		"duckPose": "shared_talk", "catPose": "shared_think", "camZoom": 1.12,
		"cues": [{"ms": 800, "duck": "shared_talk"}]}
	for fps: int in [24, 30, 60, 120]:
		var dt := 1.0 / fps
		line.beatId = "shopping-clothes_line_0"
		stage.apply_directive(line)
		for frame in 2 * fps:
			stage._process(dt)
			if frame == roundi(0.85 * fps):
				assert(duck.near.wrist().x < -120 and duck.far.wrist().x > 120)
			if frame == roundi(1.75 * fps):
				assert(absf(duck.near.wrist().x) < 22, "Chest tap")
		line.beatId = "shopping-clothes_line_4"
		stage.apply_directive(line)
		for frame in fps:
			stage._process(dt)
		assert(duck._lift > 15 and cat._action == "dodge_sleeve")
		assert(duck.face._blink > 0.9 and stage._target_zoom == 1.0)
		line.beatId = "shopping-clothes_line_5"
		stage.apply_directive(line)
		for frame in 2 * fps:
			stage._process(dt)
			if frame == roundi(0.54 * fps):
				assert(duck._lift > 19 and cat.far.wrist().x < -103)
			if frame == fps:
				assert(duck._lift < -10 and duck.far.wrist().x < 48)
		assert(duck._action == "wrong_card" and cat._action == "quote_price")
		assert(duck.far.wrist().x > 114)
		line.choosing = true
		stage.apply_directive(line)
		assert(stage._fitting.is_empty() and duck._action == "listen" and cat._action == "listen")
		assert(stage._target_zoom == 1.0 and stage._target_duck_x == 0.32, "Hold framing during the quiz")
		line.choosing = false
	line.beatId = "other_line_5"
	line.speaker = "duck"
	line.speaking = true
	stage.apply_directive(line)
	stage._process(0.05)
	assert(stage._fitting.is_empty() and duck._action == "talk" and cat._action == "think")
	return true

func _check_wakeup(stage) -> bool:
	var duck: DuckRig = stage._duck_rig
	var cat: CatRig = stage._cat_rig
	var base := {"mode": "tips", "lessonId": "wake-up", "guided": true, "coat": "star",
		"reducedMotion": false, "playing": true, "restart": true, "choosing": false,
		"duckAction": "talk", "prop": "card", "beatIndex": 1}
	for fps: int in [24, 30, 60, 120]:
		var dt := 1.0 / fps
		base.beatIndex = 1
		stage.apply_directive(base)
		assert(stage._is_wakeup_stage())
		for frame in roundi(1.3 * fps):
			stage._process(dt)
			if frame == roundi(0.10 * fps):
				var s0: Dictionary = stage._wakeup_state()
				assert(duck.face._blink > 0.9 and not bool(s0["duck_grounded"]))
				assert(Vector2(s0["duck_pos"]).x < Vector2(s0["cat_pos"]).x)
			if frame == roundi(0.45 * fps):
				var s1: Dictionary = stage._wakeup_state()
				assert(duck.face._blink == 0.0 and absf(duck._lift) < 0.05 and absf(duck._stride) < 0.01)
				assert(duck._recline > 0.95 and float(s1["cam_zoom"]) > 1.3)
		var wide1: Dictionary = stage._wakeup_state()
		assert(float(wide1["cam_zoom"]) == 1.0 and bool(wide1["slippers_empty"]))

		base.beatIndex = 5
		stage.apply_directive(base)
		var ground_x := 0.0
		for frame in roundi(1.8 * fps):
			stage._process(dt)
			if frame == roundi(0.15 * fps):
				var pre: Dictionary = stage._wakeup_state()
				assert(not bool(pre["duck_grounded"]) and float(pre["cam_zoom"]) > 1.3)
			if frame == roundi(0.38 * fps):
				var hold: Dictionary = stage._wakeup_state()
				ground_x = Vector2(hold["duck_pos"]).x
				assert(bool(hold["duck_grounded"]) and duck._lift < -5.0 and absf(ground_x - 0.44) < 0.01)
			if frame == roundi(1.00 * fps):
				var walk: Dictionary = stage._wakeup_state()
				assert(bool(walk["duck_grounded"]) and Vector2(walk["duck_pos"]).x > ground_x + 0.02)
				assert(float(walk["cam_zoom"]) == 1.0 and Vector2(walk["cam_focus"]) == Vector2(wide1["cam_focus"]))
		var end5: Dictionary = stage._wakeup_state()
		assert(Vector2(end5["duck_pos"]).x < Vector2(end5["cat_pos"]).x, "Duck stays on left, Cat on right")

	base.beatIndex = 4
	stage.apply_directive(base)
	for i in 90:
		stage._process(1.0 / 60.0)
	var s4: Dictionary = stage._wakeup_state()
	assert(duck._recline < 0.05 and not bool(s4["duck_grounded"]))
	assert(Vector2(s4["duck_pos"]).x < Vector2(s4["cat_pos"]).x)

	base.beatIndex = 6
	stage.apply_directive(base)
	assert(not bool(stage._wakeup_state()["duck_grounded"]) and str(stage._wakeup_state()["clock_time"]) == "6:00")
	for i in 90:
		stage._process(1.0 / 60.0)
	assert(bool(stage._wakeup_state()["duck_grounded"]) and str(stage._wakeup_state()["clock_time"]) == "6:10")

	for quiz_beat in [2, 8, 18]:
		base.beatIndex = quiz_beat
		base.choosing = true
		stage.apply_directive(base)
		stage._process(0.05)
		var sq: Dictionary = stage._wakeup_state()
		assert(bool(sq["hide_keywords"]))
		if quiz_beat == 8:
			assert(duck._action == "wake_stand" and bool(sq["duck_grounded"]) and duck._recline < 0.05)
		else:
			assert(duck._action == "wake_awake" and not bool(sq["duck_grounded"]) and duck._recline > 0.95 and bool(sq["slippers_empty"]))

	base.choosing = false
	base.reducedMotion = true
	base.beatIndex = 1
	stage.apply_directive(base)
	assert(float(stage._wakeup_state()["cam_zoom"]) == 1.0 and not bool(stage._wakeup_state()["duck_grounded"]))
	base.beatIndex = 5
	stage.apply_directive(base)
	assert(float(stage._wakeup_state()["cam_zoom"]) == 1.0 and bool(stage._wakeup_state()["duck_grounded"]))

	base.reducedMotion = false
	base.coat = "classic"
	stage.apply_directive(base)
	assert(not stage._is_wakeup_stage(), "Classic coat keeps sprite fallback")
	base.coat = "star"
	base.lessonId = "get"
	base.beatIndex = 1
	stage.apply_directive(base)
	assert(not stage._is_wakeup_stage(), "Other lessons must not enter wake-up stage")
	base.lessonId = "wake-up"
	base.beatIndex = 20
	stage.apply_directive(base)
	assert(not stage._is_wakeup_stage(), "Out-of-range beatIndex must not enter wake-up stage")
	return true


func _check_pizza(stage) -> bool:
	stage._mode = "tips"
	stage._tips_lesson = "get"
	stage._choosing = false
	# Deliberately use the wrong positional index: authored IDs own choreography.
	stage._tips_beat = 6
	for spec in [
		["pizza-last-slice", "table", "table", false],
		["pizza-get", "table", "duck", false],
		["pizza-ask", "duck", "duck", false],
		["pizza-give", "duck", "cat", false],
		["pizza-eat", "cat", "cat", false],
		["pizza-offer-crust", "cat", "cat", true],
		["pizza-return", "cat", "duck", true],
		["pizza-quiz", "duck", "duck", true],
		["pizza-repeat", "duck", "duck", true],
		["pizza-recap", "duck", "duck", true]
	]:
		stage._tips_beat_id = spec[0]
		var pizza: Dictionary = stage._pizza_state()
		assert(pizza["from"] == spec[1] and pizza["to"] == spec[2] and pizza["crust"] == spec[3], "Pizza ownership must follow semantic IDs")
	stage._tips_beat_id = "pizza-give"
	stage._step_actors(0.1)
	assert(stage._duck_rig._action == "point" and stage._cat_rig._action == "pickup", "Give uses existing handoff rigs")
	return true


func _check_take_actions(stage) -> bool:
	stage._mode = "tips"
	stage._tips_lesson = "take"
	stage._reduced = false
	stage._choosing = false
	stage._playing = true
	stage._tips_beat_id = "take-carry"
	stage._beat_age = 0.0
	var start: Dictionary = stage._take_state()
	assert(start["stairs"] and start["cat_pos"].x < 0.8 and start["cake"] == "handoff")
	stage._beat_age = 2.3
	var end: Dictionary = stage._take_state()
	assert(end["cat_pos"].x > 1.0 and end["cat_pos"].y < start["cat_pos"].y and end["cat"] == "walk")
	stage._tips_beat_id = "take-bite"
	stage._beat_age = 0.8
	assert(not stage._take_state()["bite"] and stage._take_state()["cake"] == "mouth")
	stage._beat_age = 1.5
	assert(stage._take_state()["bite"] and stage._take_state()["duck"] == "shared_surprised")
	stage._tips_beat_id = "take-hold"
	stage._beat_age = 2.3
	var hold: Dictionary = stage._take_state()
	assert(is_equal_approx(hold["cat_pos"].x, 0.74) and not hold["bite"] and not hold["stairs"] and hold["cake"] == "handoff")
	stage._tips_beat_id = "take-scene-quiz"
	assert(stage._take_state()["cake"] == "duck")
	stage._tips_beat_id = "take-carry"
	stage._reduced = true
	stage._beat_age = 0.0
	assert(stage._take_state()["cat_pos"].x > 1.0, "Reduced motion still shows the consequence")
	stage._reduced = false
	return true

func _check_authored_quiz_outcomes(stage) -> bool:
	var folder := ProjectSettings.globalize_path("res://../../../web-spa/src/teacher/quizOutcomes")
	var directory := DirAccess.open(folder)
	assert(directory != null)
	var questions := 0
	for file in directory.get_files():
		if not file.begins_with("batch") or not file.ends_with(".json"):
			continue
		var data = JSON.parse_string(FileAccess.get_file_as_string(folder+"/"+file))
		assert(typeof(data)==TYPE_DICTIONARY and data.size()==9)
		for id in data:
			questions+=1
			var alternatives: Array = data[id]["choices"]
			var signatures := {}
			for choice in alternatives:
				var visual: Dictionary = choice["visual"]
				var begin := QuizOutcomeStage.sample(visual,0.0,bool(choice["correct"]))
				var final := QuizOutcomeStage.sample(visual,2.6,bool(choice["correct"]))
				for state in [begin,final]:
					for anchor in ["duck_pos","cat_pos","prop_pos","anchor_pos"]:
						assert(Vector2(state[anchor]).is_finite())
				var signature := str(visual.get("prop",""))+"|"+str(visual.get("anchor",""))+"|"+str(visual.get("action",""))+"|"+str(final)
				# Separate before versus after variants may land at the same
				# position but have a different authored starting trajectory.
				signature+=str(begin)
				signatures[signature]=true
			assert(signatures.size()==3, "All three alternatives need distinct visual trajectories: "+id)
	assert(questions>=9)
	var loud := QuizOutcomeStage.sample({"action":"on","prop":"tv"},2.6,false)
	var quiet := QuizOutcomeStage.sample({"action":"quiet","prop":"tv"},2.6,true)
	var off := QuizOutcomeStage.sample({"action":"off","prop":"tv"},2.6,false)
	assert(loud["level"]>quiet["level"] and quiet["level"]>off["level"])
	var near_table := QuizOutcomeStage.sample({"action":"move","prop":"chair","from":"cat","to":"near"},2.6,true)
	assert(Vector2(near_table["prop_pos"]).is_equal_approx(QuizOutcomeStage.slot("near")))
	var inside := QuizOutcomeStage.sample({"action":"walk","prop":"bag","actor":"cat","from":"cat","to":"inside"},2.6,true)
	assert(inside["foreground"] and float(inside["actor_scale"])<1.0)
	stage._quiz_outcome={"action":"hand","prop":"pencil","from":"cat","to":"duck"}
	stage._mode="tips"
	stage._tips_lesson="get"
	stage._reduced=false
	stage._choosing=false
	stage._step_actors(0.05)
	assert(stage._cat_rig._action=="pickup")
	stage._quiz_outcome={}
	print("Authored quiz trajectories validated for ",questions," lessons")
	return true

func _check_scene_art(stage, tex: Texture2D) -> bool:
	for prop in ["bed","sofa","tv"]:
		var url := QuizOutcomeStage.asset_url(prop)
		assert(url.ends_with("/prop_"+prop+".webp"))
		stage._cache._store(url,tex)
	stage._tips_lesson = "turn-on"
	assert(stage._tips_story_prop() == "tv")
	stage._reduced = false
	stage._tips_beat_id = "turn-on-scene-midnight"
	assert(is_equal_approx(stage._tips_tv_level(),1.0))
	stage._tips_beat_id = "turn-on-scene-quiet"
	stage._beat_age = 0.0
	assert(is_equal_approx(stage._tips_tv_level(),1.0))
	stage._beat_age = 1.0
	assert(is_equal_approx(stage._tips_tv_level(),0.25))
	stage._tips_beat_id = "turn-on-scene-sleep"
	assert(is_zero_approx(stage._tips_tv_level()))
	stage._tips_beat_id = "turn-on-scene-quiz"
	assert(is_equal_approx(stage._tips_tv_level(),1.0))
	stage._tips_beat_id = "turn-on-scene-quiet"
	stage._beat_age = 0.0
	stage._reduced = true
	assert(is_equal_approx(stage._tips_tv_level(),0.25))
	stage._tips_lesson = "put"
	assert(stage._tips_story_prop()=="sofa")
	stage._tips_lesson = "wake-up"
	assert(stage._tips_story_prop()=="bed")
	stage._tips_lesson = "in-on-at"
	assert(stage._tips_story_prop().is_empty())
	return true
