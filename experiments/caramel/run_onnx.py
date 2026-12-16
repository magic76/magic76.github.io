"""Offline dual-speaker ONNX reference, not live microphone inference."""
import argparse
import time
from pathlib import Path

import numpy as np

DELAYS = np.array([0, 1, 1, 1, 1, 1, 1, 1])
CARD = 2048


def generate(step, frames, prompt):
    """step(speaker, previous tokens, position, forced tokens) -> eight tokens."""
    if prompt.ndim != 3 or prompt.shape[:2] != (2, 8):
        raise ValueError("Expected prompt shape [2,8,T]")
    if not np.issubdtype(prompt.dtype, np.integer) or np.any((prompt < 0) | (prompt >= CARD)):
        raise ValueError("Invalid prompt tokens")
    total = prompt.shape[2] + frames
    if frames < 1:
        raise ValueError("Expected positive generation length")
    delayed = np.full((2, 8, total + 1), -2, dtype=np.int64)
    for k, d in enumerate(DELAYS):
        delayed[:, k, :d] = CARD
        delayed[:, k, d:d + prompt.shape[2]] = prompt[:, k]
    previous = np.full((2, 8), CARD, dtype=np.int64)
    times = []
    for t in range(total + 1):
        start = time.perf_counter()
        for s in range(2):
            inp = np.concatenate((previous[s], previous[1-s]))[None]
            forced = delayed[s, :, t].copy()[None]
            result = np.asarray(step(s, inp, t, forced))
            if result.shape != (1, 8) or not np.issubdtype(result.dtype, np.integer):
                raise ValueError("Invalid frame output shape or dtype")
            if np.any((result < 0) | (result > CARD)):
                raise ValueError("Invalid output token")
            if np.any((forced >= 0) & (result != forced)) or np.any((forced < 0) & (result == CARD)):
                raise ValueError("Frame violated forced-token contract")
            delayed[s, :, t] = result[0]
        previous = delayed[:, :, t].copy()
        times.append((time.perf_counter() - start) * 1000)
    codes = np.stack([delayed[:, k, d:d+total] for k, d in enumerate(DELAYS)], axis=1)
    return codes, times


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--frame", type=Path, required=True)
    p.add_argument("--decoder", type=Path, required=True)
    p.add_argument("--prompt", type=Path, help="Optional numpy [2,8,T] Mimi tokens")
    p.add_argument("--frames", type=int, default=25)
    p.add_argument("--out", type=Path, required=True)
    a = p.parse_args()
    import onnxruntime as ort
    import soundfile as sf
    session = ort.InferenceSession(str(a.frame), providers=["CPUExecutionProvider"])
    decoder = ort.InferenceSession(str(a.decoder), providers=["CPUExecutionProvider"])
    shape = next(x.shape for x in session.get_inputs() if x.name == "keys")
    if not all(isinstance(n, int) and n > 0 for n in shape):
        p.error("Expected fixed cache shape")
    prompt = np.load(a.prompt, allow_pickle=False) if a.prompt else np.zeros((2, 8, 0), dtype=np.int64)
    if prompt.ndim != 3 or prompt.shape[:2] != (2, 8):
        p.error("Expected prompt shape [2,8,T]")
    total = prompt.shape[2] + a.frames
    if total + 1 > shape[-2]:
        p.error("Generation exceeds exported temporal cache")
    if decoder.get_inputs()[0].shape != [1, 8, total]:
        p.error("Decoder must be exported for exactly the total frame count")
    caches = [(np.zeros(shape, np.float32), np.zeros(shape, np.float32)) for _ in range(2)]
    def step(s, inp, t, forced):
        keys, values = caches[s]
        out, keys, values = session.run(["output", "next_keys", "next_values"],
            {"tokens": inp, "position": np.array([t], dtype=np.int64),
             "keys": keys, "values": values, "forced": forced})
        caches[s] = keys, values
        return out
    codes, times = generate(step, a.frames, prompt)
    audio = []
    for s in range(2):
        wav = decoder.run(["audio"], {"codes": codes[s:s+1]})[0]
        if wav.ndim != 3 or wav.shape[:2] != (1, 1) or not np.isfinite(wav).all():
            raise RuntimeError("Invalid decoded audio")
        audio.append(wav[0, 0])
    a.out.parent.mkdir(parents=True, exist_ok=True)
    sf.write(a.out, np.stack(audio, axis=1), 24000)
    print(f"Two-speaker inference: median {np.median(times):.1f} ms, p95 {np.percentile(times,95):.1f} ms/frame; target 80 ms. Codec time excluded.")


if __name__ == "__main__":
    main()
