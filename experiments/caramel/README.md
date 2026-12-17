# Caramel-1 local voice experiment

Archived developer experiment. The browser lab and its model loader have been removed from the site. The offline reference scripts below are retained; the production voice and quota paths are unchanged. Upstream: https://github.com/naklecha/caramel (Apache 2.0), weights https://huggingface.co/naklecha/caramel-1.

## Run the first conversion

Use a separate Python 3.12 environment and a recorded upstream commit. Follow upstream setup to obtain verified weights, then install ONNX and ONNX Runtime in that environment. From this repository:

    PYTHONPATH=/path/to/caramel python experiments/caramel/export_step.py --model /path/to/caramel-1 --out /tmp/caramel/frame.onnx

The exporter uses FP32, greedy sampling, batch one and explicit bounded temporal caches. It compares three sequential frames against the export wrapper, not the upstream BF16 streaming implementation. It is unexecuted as submitted. Do not publish generated weights or artifacts in Git.

## Historical acceptance plan (not scheduled)

1. Run export and wrapper parity; fix export incompatibilities without changing upstream semantics. Compare forced-token logits and greedy outputs against upstream streaming reference, including delayed acoustic codebooks and nonzero positions. Record exact upstream revision and dependency versions.
2. Export Mimi encoder and decoder with eight quantizers and verify 24 kHz audio reconstruction and streaming state. Implement correct one-frame acoustic delay, silence and cross-stream token alignment.
3. Evaluate ONNX Runtime Web WebGPU support and memory limits, then quantization with parity. The FP32 graph is a reference, not a mobile-sized release artifact. Use a dedicated opt-in test page only after actual inference works. No system TTS substitute.
4. On S25 Ultra Chrome, measure download bytes, load time, frame median/p95 (80 ms budget), first audio, memory and sustained heat; test microphone release and offline inference. If WebGPU is unsuitable, evaluate native Android runtime separately.
5. Keep all existing production voice paths unchanged. No claims of offline conversation until actual microphone-to-model-to-audio execution passes.

Caramel-1 is speech-only and upstream acknowledges poor semantic coherence. It is not a production teacher or a text-to-speech engine.

To restore the browser lab, revert its removal commit. No runtime migration is required.
