"""Fetch pinned models and optional public pronunciation fixtures outside the checkout."""
import argparse
import hashlib
import shutil
import urllib.request
from pathlib import Path

CACHE = Path.home() / ".cache" / "koolo-phonemes"
BASE = "https://huggingface.co/OpenPronounce/wav2vec2-base-phones-en/resolve/2e12ec2f203c8bf6019647add921482fa593da21/"
LARGE = "https://huggingface.co/onnx-community/wav2vec2-lv-60-espeak-cv-ft-ONNX/resolve/c69750f5043e5e1f8a71ab95dd3b98338c280c92/"
B = {
    "model.safetensors": "8143feb71b594346ef4de2688d80812cafda4086f84f61c4cafc775e37fc238a",
    "hidden_projection.safetensors": "b788176f8be10b984649ec3abfa69c846595e081eb6a1e69917de132fb8295e1",
    "config.json": "8b68797d91c35c64dca574c663a031ee94dcab478d5ce17beca23d857f674b2a",
    "preprocessor_config.json": "a2254a5b58f72cd4de3632f8eee64f3f098b7c1402128d2f419e7d00ae13e335",
}
VOCAB = "d732ab2456c0c017930001dc9af0b41b3b93d25b2eb9740bf9d925508d7d87d0"
MODELS = {
    "compact": (BASE, "52103da71501481a503681ac90c6d6fcf01e08bfeeb14d155998cbf7dc6ea811"),
    "large": (LARGE, "74174710e34035bbb7f611601d016c32fc575de7a6f53b1078107dc10a84e7ae"),
}
SAMPLES = {
    "think": "e01a633c8b26397a1e7274512b2c4fd78f425915ffde1ada9682faa6422f6cac",
    "sink": "7612a85d8cd3536a602b0e31d4986137291108f47ec1e2b9a30494971f83e68a",
    "thin": "3ae9199f4781cad5e2ed85b99bb8bd696669be9590b62b330e2b5fe44a661826",
    "sin": "828cd0638f64410f12a83ff9f7666ba7fd359ad4436cc570d5701bcd088ce74b",
    "thick": "8a495d596615f37836106b9f7717afc8b9fa1a900ea3ec15a249fc9fec9ff8b0",
    "sick": "ae6f1062edead507a2ddebc75cfad23a0e06f370d4b8c003d1ba2f2f5c4d42fc",
    "right": "412cbc52b0cb16e3e1de3c9ddbab6172e4e430b7612687d2b97e1c6c36bff8ac",
    "light": "46889cb40820fe0fa512bb3ae5c4271151fc01ac1f4131579035e0213b7fd7f7",
    "vest": "bb58aea8a9cfbe6e8e8237eb0281ac87aa22e8672ffb1ea5c1868776e1b6eca2",
    "west": "071c8c42fdcfc347081c4056343ecdd95bb80dd0076cad5675fede023b8db8b6",
}


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def fetch(url, name, sha):
    output = CACHE / name
    if output.exists() and digest(output) == sha:
        return
    tmp = output.with_suffix(".part")
    print(f"Fetching {name}", flush=True)
    try:
        with urllib.request.urlopen(url, timeout=120) as source, tmp.open("wb") as target:
            shutil.copyfileobj(source, target)
        if digest(tmp) != sha:
            raise ValueError(f"Unexpected SHA-256 for {name}")
        tmp.replace(output)
    finally:
        tmp.unlink(missing_ok=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("items", nargs="+", choices=["B", *MODELS, "samples"])
    items = parser.parse_args().items
    CACHE.mkdir(parents=True, exist_ok=True)
    if "B" in items:
        for file, checksum in B.items():
            fetch(BASE + file, file, checksum)
    for size, (root, checksum) in MODELS.items():
        if size in items:
            fetch(root + "onnx/model_int8.onnx", size + ".onnx", checksum)
    if set(items) - {"samples"}:
        fetch((BASE if "B" in items else LARGE) + "vocab.json", "vocab.json", VOCAB)
    if "samples" in items:
        for word, checksum in SAMPLES.items():
            name = f"En-us-{word}.ogg"
            # Wikimedia's file path convention.
            path = hashlib.md5(name.encode(), usedforsecurity=False).hexdigest()
            fetch(f"https://upload.wikimedia.org/wikipedia/commons/{path[0]}/{path[:2]}/{name}",
                  word + ".ogg", checksum)
