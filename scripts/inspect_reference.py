#!/usr/bin/env python3
"""Inspect an authorized local reference video without publishing or modifying it."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess


def ff(*args):
    return subprocess.run(args, check=True, capture_output=True, text=True, timeout=180).stdout


def inspect(video: Path, output: Path, interval: float = 0.5):
    if not video.is_file() or video.suffix.lower() not in {'.mp4', '.mov', '.mkv', '.webm'}:
        raise ValueError('A local MP4, MOV, MKV or WebM reference file is required')
    if not math.isfinite(interval) or not 0.25 <= interval <= 5:
        raise ValueError('interval must be 0.25–5 seconds')
    video = video.resolve()
    output = output.resolve()
    probe = json.loads(ff('ffprobe', '-v', 'error', '-protocol_whitelist', 'file,pipe', '-show_streams', '-show_format', '-of', 'json', str(video)))
    stream = next((s for s in probe['streams'] if s['codec_type'] == 'video' and not s.get('disposition', {}).get('attached_pic')), None)
    if not stream:
        raise ValueError('No video stream')
    duration = float(probe['format']['duration'])
    if not math.isfinite(duration) or not 0 < duration <= 180:
        raise ValueError('Reference clip must be 0–180 seconds long')
    if output.exists():
        raise ValueError('Choose a new output directory; never overwrite reference evidence')
    output.mkdir(parents=True)
    frames = output / 'frames'
    frames.mkdir()
    # Decode in playback order; sample timestamps are the nominal output grid.
    ff('ffmpeg', '-nostdin', '-v', 'error', '-protocol_whitelist', 'file,pipe', '-i', str(video), '-map', f"0:{stream['index']}", '-vf', f'fps=1/{interval}:start_time=0,scale=480:480:force_original_aspect_ratio=decrease', '-frames:v', str(math.ceil(duration / interval)), '-q:v', '3', str(frames / '%04d.jpg'))
    files = sorted(frames.glob('*.jpg'))
    if not files:
        raise RuntimeError('No decoded frames')
    # A scene score is a candidate for a visual transition, not proof of an edit.
    scene = subprocess.run(['ffmpeg', '-nostdin', '-v', 'info', '-protocol_whitelist', 'file,pipe', '-i', str(video), '-map', f"0:{stream['index']}", '-vf', "select='gt(scene,0.25)',showinfo", '-an', '-f', 'null', '-'], check=True, capture_output=True, text=True, timeout=180)
    scene_candidates = [round(float(raw), 3) for raw in re.findall(r'pts_time:(-?[0-9.]+)', scene.stderr) if 0 <= float(raw) <= duration]
    # Compact indexed contact sheets keep inspection cheap; consult frames for detail.
    sheets = []
    for start in range(0, len(files), 16):
        sheet = output / f'sheet-{start // 16 + 1:02d}.jpg'
        ff('ffmpeg', '-nostdin', '-v', 'error', '-start_number', str(start + 1), '-framerate', '1', '-i', str(frames / '%04d.jpg'), '-vf', 'scale=240:240:force_original_aspect_ratio=decrease,pad=240:240:(ow-iw)/2:(oh-ih)/2,tile=4x4:nb_frames=16', '-frames:v', '1', '-q:v', '3', str(sheet))
        if not sheet.is_file():
            raise RuntimeError('Contact sheet was not created')
        sheets.append({'file': sheet.name, 'firstSampleSec': round(start * interval, 3), 'count': min(16, len(files) - start)})
    audio = next((s for s in probe['streams'] if s['codec_type'] == 'audio'), None)
    silences = []
    if audio:
        process = subprocess.run(['ffmpeg', '-nostdin', '-v', 'info', '-protocol_whitelist', 'file,pipe', '-i', str(video), '-map', f"0:{audio['index']}", '-af', 'silencedetect=noise=-35dB:d=0.25', '-f', 'null', '-'], check=True, capture_output=True, text=True, timeout=180)
        pending = None
        for kind, raw in re.findall(r'silence_(start|end):\s*(-?[0-9.]+)', process.stderr):
            t = max(0, min(duration, float(raw)))
            if kind == 'start':
                pending = t
            elif pending is not None:
                silences.append({'startSec': round(pending, 3), 'endSec': round(t, 3)})
                pending = None
        if pending is not None:
            silences.append({'startSec': round(pending, 3), 'endSec': round(duration, 3)})
    digest = hashlib.sha256()
    with video.open('rb') as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b''):
            digest.update(chunk)
    manifest = {'schemaVersion': 1, 'sourceName': video.name, 'sourceSha256': digest.hexdigest(), 'durationSec': duration, 'width': stream['width'], 'height': stream['height'], 'hasAudio': audio is not None, 'samplingIntervalSec': interval, 'frames': [{'sampleSec': round(i * interval, 3), 'file': str(p.relative_to(output))} for i, p in enumerate(files)], 'contactSheets': sheets, 'sceneCandidatesSec': scene_candidates, 'lowAudioIntervals': silences, 'limitations': ['Frames are sampled, not full motion. Inspect original playback around transitions.', 'Low audio does not identify speech, music or sound effects.', 'Scene candidates also include in-source motion or abrupt lighting changes; verify before labeling cuts.', 'No editorial technique is inferred automatically.']}
    (output / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    return manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('video', type=Path)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--interval', type=float, default=0.5)
    args = parser.parse_args()
    manifest = inspect(args.video, args.output, args.interval)
    print(json.dumps({'frames': len(manifest['frames']), 'durationSec': manifest['durationSec'], 'manifest': str(args.output / 'manifest.json')}, ensure_ascii=False))


if __name__ == '__main__':
    main()
