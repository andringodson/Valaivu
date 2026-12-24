"""Narration for the demo video with Kokoro-82M (Apache-2.0), an open model run locally.

pip install kokoro-onnx soundfile
python video/tts.py MODEL.onnx VOICES.bin OUT_DIR   -> OUT_DIR/<scene>.wav and OUT_DIR/durations.json
"""
import json, sys
from pathlib import Path
import soundfile as sf
from kokoro_onnx import Kokoro

script = json.loads((Path(__file__).parent / 'script.json').read_text(encoding='utf-8'))
model, voices, out = sys.argv[1], sys.argv[2], Path(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
kokoro = Kokoro(model, voices)
durations = {}
for scene in script['scenes']:
    audio, rate = kokoro.create(scene['say'], voice=script['voice'], speed=0.95, lang='en-us')
    sf.write(out / f"{scene['id']}.wav", audio, rate)
    durations[scene['id']] = round(len(audio) / rate, 2)
(out / 'durations.json').write_text(json.dumps(durations, indent=1))
print(durations, 'total', round(sum(durations.values()), 1))
