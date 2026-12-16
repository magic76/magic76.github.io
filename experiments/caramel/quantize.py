"""Experimental weight-only MatMul quantization; not device certification."""
import argparse
import json
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
from onnxruntime.quantization.matmul_4bits_quantizer import MatMul4BitsQuantizer, DefaultWeightOnlyQuantConfig


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--source", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--bits", type=int, choices=[4, 8], required=True)
    a = p.parse_args()
    a.out.parent.mkdir(parents=True, exist_ok=True)
    # ORT 1.20's block quantizer supports 4-bit MatMulNBits. For 8-bit,
    # use explicit constant weight Q/DQ with per-output-channel scales.
    if a.bits == 4:
        config = DefaultWeightOnlyQuantConfig(block_size=32, is_symmetric=True)
        quantizer = MatMul4BitsQuantizer(str(a.source), algo_config=config)
        quantizer.process()
        quantizer.model.save_model_to_file(str(a.out), False)
    else:
        from onnx import helper, numpy_helper
        model = onnx.load(str(a.source))
        graph = model.graph
        weights = {w.name: w for w in graph.initializer}
        nodes, replaced = [], {}
        for node in graph.node:
            if node.op_type == "MatMul" and len(node.input) == 2 and node.input[1] in weights:
                name = node.input[1]
                w = numpy_helper.to_array(weights[name])
                if w.ndim == 2 and w.dtype == np.float32:
                    if name not in replaced:
                        scale = np.maximum(np.max(np.abs(w), axis=0) / 127, np.finfo(np.float32).tiny)
                        q = np.clip(np.rint(w / scale), -127, 127).astype(np.int8)
                        names = [name + suffix for suffix in ("_q8", "_scale8", "_zero8", "_dq8")]
                        graph.initializer.extend([numpy_helper.from_array(v, n) for v, n in zip((q, scale, np.zeros(scale.shape, np.int8)), names)])
                        nodes.append(helper.make_node("DequantizeLinear", names[:3], [names[3]], axis=1))
                        replaced[name] = names[3]
                    node.input[1] = replaced[name]
            nodes.append(node)
        del graph.node[:]
        graph.node.extend(nodes)
        used = {i for n in graph.node for i in n.input} | {o.name for o in graph.output}
        keep = [w for w in graph.initializer if w.name in used]
        del graph.initializer[:]
        graph.initializer.extend(keep)
        if not replaced:
            raise RuntimeError("No eligible INT8 weights")
        onnx.checker.check_model(model)
        onnx.save(model, str(a.out))
    if a.out.stat().st_size >= a.source.stat().st_size:
        raise RuntimeError("Quantization did not reduce file size")
    base = ort.InferenceSession(str(a.source), providers=["CPUExecutionProvider"])
    quant = ort.InferenceSession(str(a.out), providers=["CPUExecutionProvider"])
    shape = next(x.shape for x in base.get_inputs() if x.name == "keys")
    states = [(np.zeros(shape, np.float32), np.zeros(shape, np.float32)) for _ in range(2)]
    tokens = np.full((1, 16), 2048, np.int64)
    matches, errors = [], []
    for pos in range(3):
        results = []
        for i, session in enumerate((base, quant)):
            k, v = states[i]
            result = session.run(None, {"tokens": tokens, "position": np.array([pos], np.int64), "keys": k, "values": v, "forced": np.full((1, 8), -2, np.int64)})
            if not all(np.isfinite(x).all() for x in result):
                raise RuntimeError("Nonfinite output")
            states[i] = result[1:]
            results.append(result)
        matches.append(float(np.mean(results[0][0] == results[1][0])))
        errors.append(max(float(np.max(np.abs(x-y))) for x,y in zip(results[0][1:], results[1][1:])))
        tokens = np.concatenate((results[0][0], results[0][0]), axis=1)
    report = {"bits": a.bits, "baseline_bytes": a.source.stat().st_size, "quantized_bytes": a.out.stat().st_size, "token_match_by_frame": matches, "max_cache_abs_error_by_frame": errors, "quality_certified": False}
    print(json.dumps(report))
    a.out.with_suffix(".json").write_text(json.dumps(report, indent=2) + "\n")


if __name__ == "__main__":
    main()
