# Call portrait asset contract

For each of `zoe` and `emma`, place assets under `web-spa/public/assets/characters/<id>/`. Runtime URLs are `/assets/characters/<id>/manifest.json` and `/assets/characters/<id>/layers/<file>`.

Each layer is a transparent, full-canvas 768 × 1024 WebP, registered to the same neutral pose, with no cropping or baked background. Use the exact filenames and ascending draw order in the committed manifest: body, hair-back, face, eyes, mouth-upper, mouth-lower, smile-line, hair-front (all `.webp`). Face should contain the underlying closed-eye appearance and mouth interior; separate lips and eyes must not be baked into the face. Mouth pivot is in canvas pixels; adjust it to the actual asset and tune maxOpen (0–16 pixels). Head rotation is degrees; translation is pixels. Existing profile photo is the runtime fallback, including during loading and missing or invalid layers. No microphone data is used for mouth movement; the existing playback envelope drives it. This is amplitude-driven animation, not phoneme-level lip sync.

Muse supplies the actual artwork. Verify both roles at 390 × 844, expand/collapse, correction visibility, reduced motion, and missing-layer fallback after asset installation.
