"""Make the rider page's Tamil warnings with svara-TTS and check every clip with a Tamil speech recogniser.

  Voice:   svara-TTS v1 (Apache-2.0, kenpath), 4-bit GGUF; decoded with SNAC 24 kHz
  Checker: whisper-tamil-small (Apache-2.0, IIT Madras SPRING Lab), the default model of the Mozhi app

The checker never sees the text. A clip is kept when the sentence closest to what it heard is the right one,
and the clip is at most 4 s (SPEAK_S in src/alerts.ts). Of the takes that pass, the one whose pitch moves most is used,
because a flat pitch is what makes a voice sound like a machine.
Runs in .github/workflows/voice.yml:  python web/scripts/voice_ta.py OUT_DIR PART PARTS "Female happy" [SPEED,SPEED]
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

SPEEDS = range(10, 125, 5)
# Not yet checked by a fluent Tamil speaker.
NUMBERS = {
    10: 'பத்து', 15: 'பதினைந்து', 20: 'இருபது', 25: 'இருபத்தைந்து', 30: 'முப்பது', 35: 'முப்பத்தைந்து',
    40: 'நாற்பது', 45: 'நாற்பத்தைந்து', 50: 'ஐம்பது', 55: 'ஐம்பத்தைந்து', 60: 'அறுபது', 65: 'அறுபத்தைந்து',
    70: 'எழுபது', 75: 'எழுபத்தைந்து', 80: 'எண்பது', 85: 'எண்பத்தைந்து', 90: 'தொண்ணூறு', 95: 'தொண்ணூற்றைந்து',
    100: 'நூறு', 105: 'நூற்றைந்து', 110: 'நூற்றுப்பத்து', 115: 'நூற்றுப்பதினைந்து', 120: 'நூற்றிருபது',
}
# Everyday spoken Tamil: "Go carefully! There's a bend ahead. Speed forty."
TEXT = 'கவனமா போங்க! முன்னாடி வளைவு இருக்கு. வேகம் {}.'
MAX_S, TRIES, RATE = 4.0, 6, 24000


def plain(text):
    """Digits to words, then letters only, so spelling of spaces and stops does not count."""
    text = re.sub(r'\d+', lambda m: NUMBERS.get(int(m[0]), m[0]), text)
    return re.sub(r'[^\u0b80-\u0bff0-9]', '', text)


def edits(a, b):
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        last, row[0] = row[0], i
        for j, y in enumerate(b, 1):
            last, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, last + (x != y))
    return row[-1]


def closest(heard):
    """The speed whose sentence is nearest to what was heard, or None on a tie, and the share of letters wrong."""
    d = sorted((edits(plain(heard), plain(TEXT.format(w))), v) for v, w in NUMBERS.items())
    speed = None if d[0][0] == d[1][0] else d[0][1]
    return speed, d[0][0] / len(plain(TEXT.format(NUMBERS[d[0][1]])))


def trim(x, level=0.01, pad=0.05):
    loud = np.flatnonzero(np.abs(x) > level * max(1e-9, np.abs(x).max()))
    p = int(pad * RATE)
    return x[max(0, loud[0] - p): loud[-1] + p] if len(loud) else x[:0]


def main(out, part, parts, style, only=None):
    import librosa
    import onnxruntime as ort
    import soundfile as sf
    from huggingface_hub import hf_hub_download
    from llama_cpp import Llama
    from transformers import GenerationConfig, WhisperForConditionalGeneration, pipeline

    out = Path(out); out.mkdir(parents=True, exist_ok=True)
    name = 'vasista22/whisper-tamil-small'
    model = WhisperForConditionalGeneration.from_pretrained(name)
    model.generation_config = GenerationConfig.from_pretrained('openai/whisper-small')  # its own is too old for `language`
    asr = pipeline('automatic-speech-recognition', model, tokenizer=name, feature_extractor=name)

    def hear(audio, rate):
        audio = librosa.resample(audio.astype(np.float32), orig_sr=rate, target_sr=16000)
        text = asr({'raw': audio, 'sampling_rate': 16000}, generate_kwargs={'language': 'ta', 'task': 'transcribe'})['text']
        return text, *closest(text)

    def liveliness(audio, rate):
        """How far the pitch moves, in semitones (standard deviation over voiced frames)."""
        f0, voiced, _ = librosa.pyin(audio.astype(np.float32), fmin=70, fmax=500, sr=rate)
        f0 = f0[voiced]
        return round(float(np.std(12 * np.log2(f0))), 2) if len(f0) > 10 else 0.0

    report = {}
    gender, _, mood = style.partition(' ')
    speeds = ([int(v) for v in only.split(',')] if only else list(SPEEDS))[int(part)::int(parts)]
    old = Path(__file__).resolve().parent.parent / 'public' / 'voice'
    before = {v: liveliness(*librosa.load(old / f'ta-{v}.mp3', sr=None)) for v in speeds}

    llm = Llama(hf_hub_download('mradermacher/svara-tts-v1-GGUF', 'svara-tts-v1.Q4_K_M.gguf'), n_ctx=2048, n_threads=4, verbose=False)
    snac = ort.InferenceSession(hf_hub_download('onnx-community/snac_24khz-ONNX', 'onnx/decoder_model.onnx'))

    def say(text, seed):
        prompt = llm.tokenize((f'Tamil ({gender}): {text}' + (f' <{mood}>' if mood else '')).encode(), add_bos=True, special=False)
        codes = []
        llm.reset(); llm.set_seed(seed)
        for tok in llm.generate([128259, *prompt, 128009, 128260, 128261, 128257], temp=0.8, top_p=0.9, top_k=40, repeat_penalty=1.1):
            if tok == 128258 or len(codes) >= 7 * 90:  # end of speech, or over 7 s: a runaway
                break
            c = tok - 128266 - (len(codes) % 7) * 4096
            if 0 <= c < 4096:
                codes.append(c)
        f = np.array(codes[:len(codes) // 7 * 7], dtype=np.int64).reshape(-1, 7)
        if not len(f):
            return np.zeros(0, np.float32)
        layers = (f[:, 0], f[:, [1, 4]], f[:, [2, 3, 5, 6]])
        return trim(snac.run(None, {i.name: p.reshape(1, -1) for i, p in zip(snac.get_inputs(), layers)})[0].reshape(-1))

    for v in speeds:
        best = None
        for seed in range(1, TRIES + 1):
            audio = say(TEXT.format(NUMBERS[v]), seed)
            if len(audio) < RATE:
                continue
            text, speed, wrong = hear(audio, RATE)
            got = {'heard': text, 'speed': speed, 'letters_wrong': round(wrong, 2), 'seconds': round(len(audio) / RATE, 2), 'take': seed,
                   'pitch_movement': liveliness(audio, RATE), 'pitch_movement_before': before[v]}
            got['ok'] = speed == v and wrong <= 0.2 and got['seconds'] <= MAX_S
            print('new', v, got, flush=True)
            rank = (got['ok'], got['pitch_movement'] if got['ok'] else -wrong)
            if best is None or rank > best[2]:
                best = got, audio, rank
        if best:
            report[v] = best[0]
            wav = out / f'ta-{v}.wav'
            sf.write(wav, best[1] / np.abs(best[1]).max() * 0.9, RATE)
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-ac', '1', '-b:a', '64k', wav.with_suffix('.mp3')], check=True)
            wav.unlink()
    (out / f'check-{part}.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), 'utf8')
    print(style, sum(x['ok'] for x in report.values()), 'of', len(speeds), 'heard as the right speed')


def test():
    for v, w in NUMBERS.items():
        assert closest(TEXT.format(w)) == (v, 0)
        assert closest(f'கவனமா போங்க முன்னாடி வளைவு இருக்கு வேகம் {v}') == (v, 0)
    assert closest('')[1] == 1
    assert edits('kitten', 'sitting') == 3


if __name__ == '__main__':
    test()
    if len(sys.argv) > 1:
        main(*sys.argv[1:6])
