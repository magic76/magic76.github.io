"""Optional blind onset diagnostic on a fixed, error-enriched 200-utterance sample."""
import io
import json
import random
import wave
from prepare import CACHE, fetch

URL = ("https://huggingface.co/datasets/mispeech/speechocean762/resolve/"
       "06385584fad212b26134c656fdd3ccf9f093f33e/data/test-00000-of-00001.parquet")
SHA = "c951056c8bbc52f776b571c0d02f46b6753f49774a8526f130fcf89400736e98"
IPA = dict(zip("TH S R L V W DH D HH SH K G B T F N M P Z".split(), "θ s ɹ l v w ð d h ʃ k ɡ b t f n m p z".split(), strict=True))


def prepare():
    import pyarrow.parquet as parquet
    CACHE.mkdir(parents=True, exist_ok=True)
    fetch(URL, "test.parquet", SHA)
    table = parquet.read_table(CACHE / "test.parquet")
    errors, controls = [], []
    for i, words in enumerate(table["words"].to_pylist()):
        word = words[0]
        canonical = word["phones"][0]
        if canonical not in IPA:
            continue
        changes = [m for m in word["mispronunciations"] if m["index"] == 0]
        row = {"index": i, "target": IPA[canonical], "actual": IPA[canonical]}
        if len(changes) == 1 and changes[0]["canonical-phone"] == canonical and changes[0]["pronounced-phone"] in IPA:
            row["actual"] = IPA[changes[0]["pronounced-phone"]]
            if row["target"] != row["actual"]:
                errors.append(row)
        elif not changes and word["phones-accuracy"][0] == 2:
            controls.append(row)
    rng = random.Random(762)
    rows = errors + rng.sample(controls, 200 - len(errors))
    rng.shuffle(rows)
    for row in rows:
        with wave.open(io.BytesIO(table["audio"][row["index"]].as_py()["bytes"])) as wav:
            assert (wav.getframerate(), wav.getnchannels(), wav.getsampwidth()) == (16000, 1, 2)
            # Fixed prefix for both engines. Score only the first emitted phone.
            (CACHE / f'{row["index"]}.pcm').write_bytes(wav.readframes(16000 * 2))
    (CACHE / 'cases.json').write_text(json.dumps(rows))
    print(len(errors), 'substitutions,', 200-len(errors), 'controls')


if __name__ == "__main__":
    prepare()
