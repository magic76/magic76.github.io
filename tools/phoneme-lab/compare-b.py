"""Compare pinned OpenPronounce's trained assessment on the same FFmpeg PCM as C."""
import argparse
import hashlib
import json
import os
import subprocess
import time
import wave
from pathlib import Path
from prepare import CACHE,B,VOCAB,digest

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--wav',type=Path,help='Exact PCM WAV exported by the admin lab')
parser.add_argument('--target',help='Intended spoken text, not a ground-truth label')
args=parser.parse_args()
if bool(args.wav)!=bool(args.target):
    parser.error('--wav and --target must be provided together')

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
def assess(path, pcm, actual, target):
    waveform=np.frombuffer(pcm,'<i2').astype('f')/32768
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

if args.wav:
    # Do not decode, normalize or resample the exported model-input PCM again.
    with wave.open(str(args.wav),'rb') as stream:
        if (stream.getnchannels(),stream.getsampwidth(),stream.getframerate(),stream.getcomptype())!=(1,2,16000,'NONE'):
            raise ValueError('Expected uncompressed 16 kHz mono PCM16 WAV')
        n=stream.getnframes()
        if not 3200<=n<=64000:
            raise ValueError('Expected 0.2–4 s PCM')
        pcm=stream.readframes(n)
        if len(pcm)!=2*n:
            raise ValueError('Incomplete WAV')
    assess(args.wav,pcm,None,args.target)
else:
    for pair in PAIRS:
        for actual in pair:
            path=CACHE/f'{actual}.ogg'
            pcm=subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-ac','1','-ar','16000','-f','s16le','-'])
            for target in pair:
                assess(path,pcm,actual,target)
def counts(control):
    out={}
    for row in rows:
        if (row['actual']==row['target'])==control:
            d=row['decision'];out[d]=out.get(d,0)+1
    return out
print(json.dumps(dict(version=op.__version__,mode='trained assessment, no TTS/transcription/contours',
                      control=None if args.wav else counts(True),substitution=None if args.wav else counts(False),rows=rows),ensure_ascii=False,indent=2,allow_nan=False))
