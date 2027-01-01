extends PuppetRig
class_name DuckRig

const PART_URLS := {
	"head": "/images/duck-rig/head.webp?v=3",
	"body": "/images/duck-rig/body.webp?v=3",
	"star": "/images/duck-rig/star.webp?v=3",
	"wing_l": "/images/duck-rig/wing_l.webp?v=3",
	"wing_r": "/images/duck-rig/wing_r.webp?v=3",
	"foot_l": "/images/duck-rig/foot_l.webp?v=3",
	"foot_r": "/images/duck-rig/foot_r.webp?v=3",
}

const CHARM_URLS := {
	"star": "/images/duck-rig/star.webp?v=3",
	"berry": "/images/duck-rig/charm_berry.webp",
	"matcha": "/images/duck-rig/charm_leaf.webp",
	"sunny": "/images/duck-rig/charm_crown.webp",
	"sakura": "/images/duck-rig/charm_sakura.webp",
}

func _init() -> void:
	super(true, PART_URLS)

func set_outfit(outfit: String, cache: AssetCache) -> void:
	_charm = CHARM_URLS.get(outfit, PART_URLS.star)
	cache.request_texture(_charm)
