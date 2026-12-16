"""Offline fixed-window Mimi codec reference; not a streaming codec."""
import argparse
from pathlib import Path

import numpy as np
import torch
from torch import nn
from transformers import MimiModel


class Encoder(nn.Module):
    def __init__(self, codec):
        super().__init__()
        self.codec = codec

    def forward(self, audio):
        return self.codec.encode(audio, num_quantizers=8).audio_codes


class Decoder(nn.Module):
    def __init__(self, codec):
        super().__init__()
        self.codec = codec

    def forward(self, codes):
        return self.codec.decode(codes).audio_values


def export(module, sample, path, input_name, output_name):
    with torch.no_grad():
        torch.onnx.export(module, (sample,), str(path), opset_version=18,
                          dynamo=False, input_names=[input_name],
                          output_names=[output_name])


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True, help="Local Mimi checkpoint directory")
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--wav", required=True, type=Path, help="Mono 24 kHz WAV")
    parser.add_argument("--frames", type=int, default=25)
    args = parser.parse_args()
    if not 1 <= args.frames <= 125:
        parser.error("frames must be between 1 and 125")
    import soundfile as sf
    import onnxruntime as ort
    audio, rate = sf.read(args.wav, dtype="float32", always_2d=True)
    if rate != 24000 or audio.shape[1] != 1:
        parser.error("expected mono 24 kHz WAV")
    samples = args.frames * 1920
    if len(audio) < samples:
        parser.error("WAV is shorter than the requested window")
    audio = torch.from_numpy(audio[:samples, 0].copy()).reshape(1, 1, samples)
    codec = MimiModel.from_pretrained(args.model, local_files_only=True).cpu().eval()
    encoder, decoder = Encoder(codec).eval(), Decoder(codec).eval()
    with torch.no_grad():
        codes = encoder(audio)
        expected = decoder(codes)
    if tuple(codes.shape) != (1, 8, args.frames):
        raise RuntimeError(f"Unexpected codec shape: {codes.shape}")
    args.out.mkdir(parents=True, exist_ok=True)
    enc_path, dec_path = args.out / "mimi_encoder.onnx", args.out / "mimi_decoder.onnx"
    # The legacy TorchScript ONNX exporter cannot lower torch.cdist's dynamic
    # shape path used by Mimi's residual vector quantizer. Its p=2 distances
    # are expanded to equivalent tensor primitives only while tracing.
    original_cdist = torch.cdist
    def onnx_cdist(x1, x2, p=2.0, compute_mode="use_mm_for_euclid_dist_if_necessary"):
        if p != 2.0:
            raise ValueError("Mimi ONNX export only supports Euclidean cdist")
        x1_sq = (x1 * x1).sum(dim=-1, keepdim=True)
        x2_sq = (x2 * x2).sum(dim=-1).unsqueeze(-2)
        squared = (x1_sq + x2_sq - 2 * torch.matmul(x1, x2.transpose(-1, -2))).clamp_min(0)
        return squared.sqrt()
    try:
        torch.cdist = onnx_cdist
        export(encoder, audio, enc_path, "audio", "codes")
    finally:
        torch.cdist = original_cdist
    export(decoder, codes, dec_path, "codes", "audio")
    enc = ort.InferenceSession(str(enc_path), providers=["CPUExecutionProvider"])
    dec = ort.InferenceSession(str(dec_path), providers=["CPUExecutionProvider"])
    actual_codes = enc.run(None, {"audio": audio.numpy()})[0]
    np.testing.assert_array_equal(actual_codes, codes.numpy())
    actual = dec.run(None, {"codes": actual_codes})[0]
    if not np.isfinite(actual).all():
        raise RuntimeError("Non-finite decoded audio")
    np.testing.assert_allclose(actual, expected.numpy(), rtol=1e-3, atol=1e-4)
    sf.write(args.out / "reconstructed.wav", actual[0, 0], 24000)
    print("Fixed-window codec parity passed; streaming and device parity remain unverified.")


if __name__ == "__main__":
    main()
