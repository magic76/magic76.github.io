extends SceneTree

## Offline export for the /learn compact tip quiz. Run with the real GL
## renderer (desktop display or xvfb-run), not Godot's dummy headless driver.
## Arguments: absolute web-spa/public path, absolute output directory.
## Uses version 3 DuckRig art and the production outfit shader/charm map.
##   godot --headless --path experiments/godot-stage/project --import
##   godot --path experiments/godot-stage/project --rendering-method gl_compatibility \
##     --script "$PWD/experiments/godot-stage/tools/export_learn_badges.gd" -- \
##     "$PWD/web-spa/public" "$PWD/web-spa/public/images/duck-learn"

const OUTFITS := ["star", "berry", "matcha", "sunny", "sakura"]
const POSES := ["point", "think", "celebrate"]
const SIZE := 512

class BadgeCanvas extends Node2D:
	var rig: DuckRig
	var cache: AssetCache

	func _draw() -> void:
		if rig:
			rig.draw_puppet(self, cache, Vector2(256, 270), 475, Transform2D.IDENTITY)

func _initialize() -> void:
	call_deferred("_export")

func _export() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 2:
		push_error("Expected public assets path and output directory")
		quit(1)
		return
	var public_dir := args[0]
	var out_dir := args[1]
	DirAccess.make_dir_recursive_absolute(out_dir)
	var viewport := SubViewport.new()
	viewport.size = Vector2i(SIZE, SIZE)
	viewport.transparent_bg = true
	viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(viewport)
	var canvas := BadgeCanvas.new()
	viewport.add_child(canvas)
	var material := ShaderMaterial.new()
	material.shader = load("res://Hood.gdshader")
	material.set_shader_parameter("original", false)
	canvas.material = material
	var cache := AssetCache.new()
	canvas.add_child(cache)
	canvas.cache = cache
	for url in DuckRig.PART_URLS.values() + DuckRig.CHARM_URLS.values():
		var img := Image.load_from_file(public_dir + str(url).split("?")[0])
		if img == null or img.is_empty():
			push_error("Missing canonical rig asset: " + str(url))
			quit(1)
			return
		cache._store(url, ImageTexture.create_from_image(img))
	for outfit_index in OUTFITS.size():
		material.set_shader_parameter("outfit_id", outfit_index)
		for pose in POSES:
			var rig := DuckRig.new()
			rig.set_outfit(OUTFITS[outfit_index], cache)
			# Reduced mode uses a fixed pose, and the celebration's single
			# jump gesture is sampled at its real animation crest (0.42s).
			for frame in 30:
				rig.step(1.0 / 60.0, pose, false, false, true)
			canvas.rig = rig
			canvas.queue_redraw()
			await RenderingServer.frame_post_draw
			await RenderingServer.frame_post_draw
			var img := viewport.get_texture().get_image()
			if img == null or img.is_empty() or img.get_used_rect().size.x == 0:
				push_error("No rendered pixels; a real graphics display is required")
				quit(1)
				return
			var bounds := img.get_used_rect()
			if bounds.position.x <= 0 or bounds.position.y <= 0 or bounds.end.x >= SIZE or bounds.end.y >= SIZE:
				push_error("Clipped pose: " + pose + " " + str(bounds))
				quit(1)
				return
			img.resize(192, 192, Image.INTERPOLATE_LANCZOS)
			var output := out_dir.path_join(str(OUTFITS[outfit_index]) + "-" + pose + ".webp")
			if img.save_webp(output, false, 0.88) != OK:
				push_error("Could not write " + output)
				quit(1)
				return
			print(output, " ", bounds)
	quit()
