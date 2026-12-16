# Mimi codec conversion candidate

Requires the upstream Caramel Python environment plus ONNX and ONNX Runtime. Download the official kyutai/mimi checkpoint separately and record its revision. Use a real, non-sensitive mono 24 kHz WAV of at least two seconds.

    python experiments/caramel/export_mimi.py --model /path/to/mimi --wav /path/to/input.wav --out /tmp/caramel-codec

The candidate exports separate fixed-window encoder and decoder graphs, checks exact eight-codebook token parity and numerical waveform parity against PyTorch, and writes reconstructed audio. No model files are committed. Run on several speech and silence inputs; the default window is 25 frames (two seconds). Export compatibility has not yet been verified.

Do not use independent fixed windows as a streaming codec: convolution and attention state must be carried across windows. Next implement and validate streaming cache export against the upstream codec, then connect the Caramel delayed token scheduler and measure WebGPU performance. No production route or microphone changes in this stage.
