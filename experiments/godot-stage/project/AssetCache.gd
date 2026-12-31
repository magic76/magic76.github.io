extends Node
class_name AssetCache

## Dynamic same-origin WebP/PNG texture loader with bounded LRU eviction.
## Keeps the exported .pck tiny by fetching shared /images/* assets on demand.

signal texture_loaded(url: String, texture: Texture2D)

const MAX_ENTRIES := 32

var _textures: Dictionary = {}
var _order: Array[String] = []
var _pending: Dictionary = {}

func get_cached(url: String) -> Texture2D:
	if url.is_empty():
		return null
	if _textures.has(url):
		_touch(url)
		return _textures[url]
	return null

func request_texture(url: String) -> Texture2D:
	if url.is_empty():
		return null
	if _textures.has(url):
		_touch(url)
		return _textures[url]
	if _pending.has(url):
		return null
	var resolved := _resolve_url(url)
	if resolved.is_empty():
		return null
	var req := HTTPRequest.new()
	add_child(req)
	_pending[url] = req
	req.request_completed.connect(_on_request_completed.bind(url, req))
	var err := req.request(resolved)
	if err != OK:
		_pending.erase(url)
		req.queue_free()
	return null

func _resolve_url(url: String) -> String:
	if url.begins_with("http://") or url.begins_with("https://"):
		return url
	if OS.has_feature("web") and url.begins_with("/"):
		var origin := str(JavaScriptBridge.eval("window.location.origin"))
		if not origin.is_empty():
			return origin + url
	return url

func _on_request_completed(
	result: int,
	response_code: int,
	_headers: PackedStringArray,
	body: PackedByteArray,
	url: String,
	req: HTTPRequest
) -> void:
	_pending.erase(url)
	req.queue_free()
	if result != HTTPRequest.RESULT_SUCCESS or response_code < 200 or response_code >= 300 or body.is_empty():
		return
	var image := Image.new()
	var err := image.load_webp_from_buffer(body)
	if err != OK:
		err = image.load_png_from_buffer(body)
	if err != OK:
		err = image.load_jpg_from_buffer(body)
	if err != OK:
		push_warning("AssetCache failed to decode image: " + url)
		return
	var tex := ImageTexture.create_from_image(image)
	_store(url, tex)
	texture_loaded.emit(url, tex)

func _store(url: String, tex: Texture2D) -> void:
	_textures[url] = tex
	_touch(url)
	while _order.size() > MAX_ENTRIES:
		var oldest: String = _order.pop_front()
		_textures.erase(oldest)

func _touch(url: String) -> void:
	_order.erase(url)
	_order.append(url)
