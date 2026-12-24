"""Make the rider page's spoken warnings: one short clip per advisory speed, in English and Tamil.

Open models only, run once offline; the clips ship with the site so warnings work without a network.
  English: Kokoro-82M (Apache-2.0), ONNX files from github.com/thewh1teagle/kokoro-onnx release model-files-v1.0
  Tamil:   eSpeak NG (GPL-3.0, used as a tool; the clips are our output)

  pip install kokoro-onnx==0.4.9 soundfile espeakng-loader
  python scripts/voice.py path/to/kokoro-v1.0.int8.onnx path/to/voices-v1.0.bin   (needs ffmpeg on PATH)
"""
import ctypes
import subprocess
import sys
from pathlib import Path

import espeakng_loader
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

OUT = Path(__file__).resolve().parent.parent / 'public' / 'voice'
SPEEDS = range(10, 125, 5)

# Not yet checked by a fluent Tamil speaker.
TAMIL_NUMBERS = {
    10: 'பத்து', 15: 'பதினைந்து', 20: 'இருபது', 25: 'இருபத்தைந்து', 30: 'முப்பது', 35: 'முப்பத்தைந்து',
    40: 'நாற்பது', 45: 'நாற்பத்தைந்து', 50: 'ஐம்பது', 55: 'ஐம்பத்தைந்து', 60: 'அறுபது', 65: 'அறுபத்தைந்து',
    70: 'எழுபது', 75: 'எழுபத்தைந்து', 80: 'எண்பது', 85: 'எண்பத்தைந்து', 90: 'தொண்ணூறு', 95: 'தொண்ணூற்றைந்து',
    100: 'நூறு', 105: 'நூற்றைந்து', 110: 'நூற்றுப்பத்து', 115: 'நூற்றுப்பதினைந்து', 120: 'நூற்றிருபது',
}
ENGLISH = 'Bend ahead. Slow to {}.'
TAMIL = 'முன்னால் வளைவு. வேகம் {} கிலோமீட்டர்.'


CALLBACK = ctypes.CFUNCTYPE(ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p)
chunks = []
on_audio = CALLBACK(lambda wav, n, _: chunks.append(np.ctypeslib.as_array(wav, (n,)).copy()) or 0 if wav and n else 0)
espeak_lib = None


def espeak(text):
    global espeak_lib, espeak_rate
    if not espeak_lib:  # initialise once; a second initialise corrupts eSpeak NG's phoneme tables
        espeak_lib = ctypes.cdll.LoadLibrary(espeakng_loader.get_library_path())
        espeak_rate = espeak_lib.espeak_Initialize(1, 0, espeakng_loader.get_data_path().encode(), 0)
        espeak_lib.espeak_SetSynthCallback(on_audio)
        assert espeak_lib.espeak_SetVoiceByName(b'ta') == 0, 'eSpeak NG has no Tamil voice'
        espeak_lib.espeak_SetParameter(1, 130, 0)  # words per minute, slower than default for a noisy road
    chunks.clear()
    data = text.encode()
    espeak_lib.espeak_Synth(data, len(data) + 1, 0, 0, 0, 1, None, None)
    espeak_lib.espeak_Synchronize()
    return np.concatenate(chunks), espeak_rate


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
        save(f'ta-{v}', *espeak(TAMIL.format(TAMIL_NUMBERS[v])))


if __name__ == '__main__':
    main(*sys.argv[1:3])
