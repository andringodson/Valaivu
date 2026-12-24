"""Make the rider page's spoken warnings: one short clip per advisory speed, in English. Tamil is made by voice_ta.py.

Open model only, run once offline; the clips ship with the site so warnings work without a network.
  English: Kokoro-82M (Apache-2.0), ONNX files from github.com/thewh1teagle/kokoro-onnx release model-files-v1.0

  pip install kokoro-onnx==0.4.9 soundfile
  python scripts/voice.py path/to/kokoro-v1.0.int8.onnx path/to/voices-v1.0.bin   (needs ffmpeg on PATH)
"""
import subprocess
import sys
from pathlib import Path

import soundfile as sf
from kokoro_onnx import Kokoro

OUT = Path(__file__).resolve().parent.parent / 'public' / 'voice'
SPEEDS = range(10, 125, 5)

ENGLISH = 'Bend ahead. Slow to {}.'


def save(name, audio, rate):
    wav = OUT / f'{name}.wav'
    sf.write(wav, audio, rate)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-ac', '1', '-b:a', '40k', OUT / f'{name}.mp3'], check=True)
    wav.unlink()


def main(model, voices):
    OUT.mkdir(exist_ok=True)
    kokoro = Kokoro(model, voices)
    for v in SPEEDS:
        save(f'en-{v}', *kokoro.create(ENGLISH.format(v), voice='af_heart', lang='en-us'))


if __name__ == '__main__':
    main(*sys.argv[1:3])
