"""Compare pinned OpenPronounce's trained assessment on the same FFmpeg PCM as C."""
import hashlib
import json
import os
import subprocess
import time
from prepare import CACHE,B,VOCAB,digest

os.environ.update(OPENPRONOUNCE_PHONEME_MODEL=str(CACHE),HF_HUB_OFFLINE='1',
                  TRANSFORMERS_OFFLINE='1',OMP_NUM_THREADS='2')
import numpy as np
import openpronounce as op

if op.__version__ != '1.1.0':
    raise RuntimeError('Use requirements.txt and prepare.py to reproduce the pinned B benchmark')
for filename, expected in {**B,'vocab.json':VOCAB}.items():
    if digest(CACHE/filename) != expected:
        raise RuntimeError(f'Model or vocabulary checksum mismatch: {filename}')

PAIRS=[('think','sink'),('thin','sin'),('thick','sick'),('right','light'),('vest','west')]
rows=[]
for pair in PAIRS:
    for actual in pair:
        path=CACHE/f'{actual}.ogg'
        pcm=subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-ac','1','-ar','16000','-f','s16le','-'])
        waveform=np.frombuffer(pcm,'<i2').astype('f')/32768
        for target in pair:
            started=time.perf_counter()
            # Package's trained assessment and word reports; avoid a second
            # checkpoint, external reference TTS, and pitch curve computation.
            r=op.assess(waveform,target,acoustic=False,transcription=False,prosody=False)
            errors=r['differences']['errors']
            decision='uncertain' if not r.get('reliable') else 'contrast' if errors else 'match'
            rows.append(dict(actual=actual,target=target,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                             pcmSha256=hashlib.sha256(pcm).hexdigest(),decision=decision,
                             score=r['score'],scores=r['scores'],reliable=r['reliable'],reasons=r['reasons'],
                             errors=errors,ms=1000*(time.perf_counter()-started)))
def counts(control):
    out={}
    for row in rows:
        if (row['actual']==row['target'])==control:
            d=row['decision'];out[d]=out.get(d,0)+1
    return out
print(json.dumps(dict(version=op.__version__,mode='trained assessment, no TTS/transcription/contours',
                      control=counts(True),substitution=counts(False),rows=rows),ensure_ascii=False,indent=2,allow_nan=False))
