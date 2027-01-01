extends PuppetRig
class_name CatRig

const PART_URLS := {
	"head": "/images/cat-rig/head.webp?v=3",
	"body": "/images/cat-rig/body.webp?v=3",
	"tail": "/images/cat-rig/tail.webp?v=3",
	"paw_l": "/images/cat-rig/paw_l.webp?v=3",
	"paw_r": "/images/cat-rig/paw_r.webp?v=3",
	"foot_l": "/images/cat-rig/foot_l.webp?v=3",
	"foot_r": "/images/cat-rig/foot_r.webp?v=3",
}

func _init() -> void:
	super(false, PART_URLS)
