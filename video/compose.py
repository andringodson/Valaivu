"""Cuts the recorded scenes to the narration, adds captions and a quiet synthesised pad.
python video/compose.py   (after tts.py, record.mjs and cards.mjs; needs ffmpeg and numpy)   -> video/out/valaivu-demo.mp4"""
import json, os, re, subprocess, wave
from pathlib import Path
import numpy as np

HERE = Path(__file__).parent; OUT = HERE / 'out'
LEAD, TAIL, FPS, SR = 0.4, 0.7, 30, 48000
scenes = json.loads((HERE / 'script.json').read_text('utf8'))['scenes']
voice = json.loads((OUT / 'voice/durations.json').read_text())
marks = json.loads((OUT / 'rec/marks.json').read_text())


def chunks(text):
    """Caption lines a viewer can read at once: one sentence each, long ones split at a colon or comma."""
    for s in re.split(r'(?<=[.;])\s+(?=\S)', text):
        while len(s) > 95:
            cut = s.rfind(': ', 20, 95) + 1 or s.rfind(', ', 0, 95) + 1 or s.rfind(' ', 0, 95)
            yield s[:cut].strip(); s = s[cut:].strip()
        yield s


def stamp(t):
    return f'{int(t // 3600)}:{int(t % 3600 // 60):02}:{t % 60:05.2f}'


def ff(*args):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', *map(str, args)], check=True, cwd=OUT)


t, lines, starts = 0.0, [], {}
for s in scenes:
    n, at = s['id'], t
    length = round((LEAD + voice[n] + TAIL) * FPS) / FPS
    starts[n] = at + LEAD
    parts = list(chunks(s['caption'])); total = sum(map(len, parts)); c = at + LEAD
    for p in parts:
        d = voice[n] * len(p) / total
        lines.append(f'Dialogue: 0,{stamp(c)},{stamp(c + d)},C,,0,0,0,,{p}'); c += d
    enc = ['-t', length, '-r', FPS, '-an', '-c:v', 'libx264', '-crf', 14, '-pix_fmt', 'yuv420p', f'cut-{n}.mp4']
    if n == 'end':
        ff('-loop', 1, '-i', 'end.png', *enc)
    elif n == 'problem':
        ff('-ss', marks[n], '-i', 'rec/problem.webm', '-i', 'problem.png', '-filter_complex', '[0][1]overlay,tpad=stop_mode=clone:stop_duration=5', *enc)
    else:
        ff('-ss', marks[n], '-i', f'rec/{n}.webm', '-vf', 'tpad=stop_mode=clone:stop_duration=5', *enc)
    t += length
assert t <= 120, f'{t:.1f} s is over the two-minute limit'

(OUT / 'captions.ass').write_text(f"""[Script Info]
PlayResX: 1920
PlayResY: 1080
[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,OutlineColour,BackColour,Bold,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV
Style: C,{os.environ.get('CAPTION_FONT', 'Segoe UI Semibold')},42,&H00FFFFFF,&H001A1812,&H001A1812,0,3,14,0,2,60,60,42
[Events]
Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
""" + '\n'.join(lines), 'utf8')
(OUT / 'list.txt').write_text(''.join(f"file 'cut-{s['id']}.mp4'\n" for s in scenes))

# Pad: four slow chords of soft sines, each note swelling in and out
x = np.arange(int(t * SR)) / SR; pad = np.zeros_like(x); bar = 8.0
for i in range(int(t // bar) + 2):
    for f in [(110, 164.81, 220, 261.63), (87.31, 130.81, 174.61, 261.63), (130.81, 196, 261.63, 329.63), (98, 146.83, 196, 246.94)][i % 4]:
        env = np.clip(1 - np.abs(x - (i + 0.5) * bar) / bar, 0, 1) ** 1.5
        pad += env * (np.sin(2 * np.pi * f * x) + np.sin(2 * np.pi * f * 1.003 * x) + 0.2 * np.sin(4 * np.pi * f * x))
pad *= np.minimum(1, np.minimum(x / 2, (t - x) / 3)) / np.abs(pad).max()
with wave.open(str(OUT / 'pad.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((pad * 0.9 * 32767).astype('<i2').tobytes())

inputs, mix = [], []
for i, s in enumerate(scenes):
    inputs += ['-i', f"voice/{s['id']}.wav"]
    mix.append(f"[{i + 2}]aresample={SR},adelay={int(starts[s['id']] * 1000)}:all=1[v{i}]")
names = ''.join(f'[v{i}]' for i in range(len(scenes)))
ff('-f', 'concat', '-i', 'list.txt', '-i', 'pad.wav', *inputs, '-filter_complex',
   ';'.join(mix) + f";{names}amix={len(scenes)}:normalize=0,loudnorm=I=-16:TP=-1.5,aresample={SR}[n];[1]volume=-27dB[m];[n][m]amix=2:normalize=0:duration=longest,alimiter=limit=0.9[a];[0:v]ass=captions.ass[v]",
   '-map', '[v]', '-map', '[a]', '-t', t, '-c:v', 'libx264', '-crf', 19, '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ac', 2, '-movflags', '+faststart', 'valaivu-demo.mp4')
print(f'{t:.1f} s', {k: round(v, 1) for k, v in starts.items()})
