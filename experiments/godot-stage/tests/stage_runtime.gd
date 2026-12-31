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
	assert(stage._duck_rig._cur_wing_l < -0.4, "Duck rig must consume timed shock pose")
	assert(stage._cat_rig._cur_paw_l > 0.4, "Cat rig must consume timed accuse pose")
	stage._cache.free()
	stage.free()
	print("Godot initial readiness, quiz motion, and timed actor cues passed")
	quit()
