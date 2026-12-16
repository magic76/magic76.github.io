"""Experimental CPU reference export; run with upstream caramel on PYTHONPATH.

Exports one greedy frame with explicit temporal KV state. Not a browser runtime.
"""
import argparse
from pathlib import Path

import torch
import torch.nn.functional as F
from torch import nn
from model import load


class Frame(nn.Module):
    def __init__(self, model, frames):
        super().__init__()
        self.model = model
        self.frames = frames
        c = model.cfg
        from model import rope_tables
        cos, sin = rope_tables(frames, c.dim // c.num_heads, c.max_period, "cpu")
        self.register_buffer("cos", cos)
        self.register_buffer("sin", sin)
        self.register_buffer("positions", torch.arange(frames))

    def forward(self, tokens, position, keys, values, forced):
        from model import apply_rope
        m = self.model
        c = m.cfg
        x = m.embed(tokens[:, None])
        cos = self.cos.index_select(0, position)
        sin = self.sin.index_select(0, position)
        slot = (self.positions == position).view(1, 1, -1, 1)
        mask = (self.positions <= position).view(1, 1, 1, -1)
        next_keys, next_values = [], []
        for i, layer in enumerate(m.layers):
            q, k, v = layer.qkv(layer.norm1(x))
            q, k = apply_rope(q, cos, sin), apply_rope(k, cos, sin)
            kc = torch.where(slot, k.transpose(1, 2), keys[i])
            vc = torch.where(slot, v.transpose(1, 2), values[i])
            next_keys.append(kc)
            next_values.append(vc)
            o = torch.nn.functional.scaled_dot_product_attention(
                q.transpose(1, 2), kc, vc, attn_mask=mask)
            x = x + layer.out_proj(o.transpose(1, 2).reshape_as(x))
            x = x + layer.ffn(layer.norm2(x))
        h = m.out_norm(x)[:, 0]
        out = []
        # Recompute the small causal depth transformer for each codebook.
        # Future positions cannot affect the selected causal position.
        for k in range(c.dep_q):
            prev = torch.stack(out + [
                torch.zeros_like(tokens[:, 0])
                for _ in range(c.dep_q - 1 - len(out))
            ], dim=1)
            z = m.depformer(h, prev)
            logits = m.heads.one(z[k], k)
            out.append(torch.where(forced[:, k] >= 0, forced[:, k], logits.argmax(-1)))
        return torch.stack(out, 1), torch.stack(next_keys), torch.stack(next_values)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--model", required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--frames", type=int, default=128)
    a = p.parse_args()
    model = load(a.model, "cpu", torch.float32)
    c = model.cfg
    if not 3 <= a.frames <= c.context:
        p.error("frames outside supported context")
    frame = Frame(model, a.frames).eval()
    shape = (c.num_layers, 1, c.num_heads, a.frames, c.dim // c.num_heads)
    args = (torch.full((1, c.n_q), c.card, dtype=torch.long),
            torch.zeros(1, dtype=torch.long), torch.zeros(shape),
            torch.zeros(shape), torch.full((1, c.dep_q), -2, dtype=torch.long))
    # Compare forced-token execution against the upstream streaming reference.
    # Upstream step explicitly uses BF16, so use the original precision here.
    reference = load(a.model, "cpu", torch.bfloat16)
    state = reference.init_state(1, a.frames)
    ref_args = args
    with torch.no_grad():
        for pos in range(3):
            inp, _, keys, values, _ = ref_args
            forced = torch.arange(c.dep_q).reshape(1, -1) + pos
            expected = reference.step(state, inp, forced, temp=0)
            got, nk, nv = frame(inp, torch.tensor([pos]), keys, values, forced)
            torch.testing.assert_close(got, expected)
            torch.testing.assert_close(nk, torch.stack(state["kc"]).float(), rtol=0.08, atol=0.08)
            torch.testing.assert_close(nv, torch.stack(state["vc"]).float(), rtol=0.08, atol=0.08)
            ref_args = (torch.cat((got, got), 1), torch.tensor([pos]), nk, nv, forced)
    del reference, state, ref_args
    a.out.parent.mkdir(parents=True, exist_ok=True)
    # TorchScript ONNX opset 18 has no aten::rms_norm lowering. Expand the exact
    # RMSNorm definition into primitive ONNX-supported ops only while tracing.
    # Keep the upstream function for the reference/cache checks above.
    original_rms_norm = F.rms_norm
    def onnx_rms_norm(x, normalized_shape, weight=None, eps=None):
        dims = tuple(range(x.ndim - len(normalized_shape), x.ndim))
        variance = x.pow(2).mean(dim=dims, keepdim=True)
        y = x * torch.rsqrt(variance + (1e-5 if eps is None else eps))
        return y if weight is None else y * weight
    try:
        F.rms_norm = onnx_rms_norm
        with torch.no_grad():
            torch.onnx.export(frame, args, str(a.out), opset_version=18,
                          dynamo=False, input_names=["tokens", "position", "keys", "values", "forced"],
                          output_names=["output", "next_keys", "next_values"])\n    finally:\n        F.rms_norm = original_rms_norm
    import onnxruntime as ort
    import numpy as np
    session = ort.InferenceSession(str(a.out), providers=["CPUExecutionProvider"])
    for position in range(3):
        tokens, _, keys, values, forced = args
        args = (tokens, torch.tensor([position]), keys, values, forced)
        with torch.no_grad():
            expected = frame(*args)
        actual = session.run(None, dict(zip(
            ["tokens", "position", "keys", "values", "forced"],
            [v.numpy() for v in args])))
        np.testing.assert_array_equal(actual[0], expected[0].numpy())
        for got, want in zip(actual[1:], expected[1:]):
            np.testing.assert_allclose(got, want.numpy(), rtol=1e-3, atol=1e-4)
        args = (torch.cat((expected[0], expected[0]), dim=1), args[1],
                expected[1], expected[2], forced)
    print("Three-frame ONNX wrapper parity passed; upstream and device parity still required.")


if __name__ == "__main__":
    main()
