import array
import importlib.util
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
from pyvirtualdisplay import Display
from selenium import webdriver
from selenium.webdriver.chrome.service import Service

root = Path(sys.argv[1]).resolve()
root.mkdir(parents=True, exist_ok=True)
spec = importlib.util.spec_from_file_location('capture', '/attendee/bots/bot_controller/screen_and_audio_recorder.py')
capture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(capture)
page = '''<html><body style="margin:0"><canvas id="canvas" width="1280" height="720"></canvas><script>
const audio=new AudioContext(), oscillator=audio.createOscillator(), gain=audio.createGain();
oscillator.connect(gain);gain.connect(audio.destination);oscillator.frequency.value=440;oscillator.start();audio.resume();
window.count=0;const c=document.getElementById('canvas').getContext('2d');
function draw(){count++;c.fillStyle=`hsl(${count%360} 90% 50%)`;c.fillRect(0,0,1280,720);
const flash=count%120<30;c.fillStyle=flash?'white':'black';gain.gain.value=flash?0.2:0;
c.fillRect(900,500,200,200);c.fillStyle='white';c.font='80px monospace';c.fillText(String(count),200,200);requestAnimationFrame(draw)}
requestAnimationFrame(draw);</script></body></html>'''
(root / 'fixture.html').write_text(page)
display = Display(visible=0, size=(1290, 730), use_xauth=True)
display.start()
options = webdriver.ChromeOptions()
for flag in ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--start-fullscreen', '--window-size=1280,720', '--autoplay-policy=no-user-gesture-required', '--disable-extensions']:
    options.add_argument(flag)
options.add_experimental_option('excludeSwitches', ['enable-automation'])
driver = webdriver.Chrome(options=options, service=Service('/usr/local/bin/chromedriver'))
recorder = capture.ScreenAndAudioRecorder(str(root / 'recording.mp4'), (1280, 720), False)
real_popen = subprocess.Popen
log = (root / 'ffmpeg.log').open('w')


def capture_popen(command, **kwargs):
    if command[0] == 'ffmpeg':
        command = command[:-1] + ['-progress', str(root / 'progress.log'), '-stats_period', '1', command[-1]]
        kwargs['stderr'] = log
    return real_popen(command, **kwargs)


try:
    driver.get((root / 'fixture.html').as_uri())
    capture.subprocess.Popen = capture_popen
    recorder.start_recording(os.environ['DISPLAY'])
    time.sleep(12)
    painted = driver.execute_script('return window.count')
finally:
    recorder.stop_recording()
    capture.subprocess.Popen = real_popen
    log.close()
    driver.quit()
    display.stop()

recording = str(root / 'recording.mp4')
command = ['ffmpeg', '-hide_banner', '-i', recording, '-vf', 'freezedetect=n=-50dB:d=0.5', '-af', 'volumedetect', '-f', 'null', '-']
decoded = subprocess.run(command, capture_output=True, text=True, check=True).stderr
(root / 'decode.log').write_text(decoded)
progress = dict(line.split('=', 1) for line in (root / 'progress.log').read_text().splitlines() if '=' in line)
freezes = [float(value) for value in re.findall(r'freeze_duration: ([0-9.]+)', decoded)]
mean_volume = float(re.search(r'mean_volume: (-?[0-9.]+)', decoded).group(1))
subprocess.run(['ffmpeg', '-v', 'error', '-i', recording, '-map', '0:v:0', '-vf', 'crop=2:2:1000:600,format=gray', '-f', 'rawvideo', '-y', str(root / 'video.raw')], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-i', recording, '-map', '0:a:0', '-ac', '1', '-ar', '48000', '-f', 'f32le', '-y', str(root / 'audio.raw')], check=True)
video = [value > 150 for value in (root / 'video.raw').read_bytes()[::4]]
audio = array.array('f')
audio.frombytes((root / 'audio.raw').read_bytes())
audio = [sum(value * value for value in audio[index:index + 1600]) / 1600 > 0.002 for index in range(0, len(audio) - 1600, 1600)]


def mismatch(lag):
    pairs = [(value, audio[index + lag]) for index, value in enumerate(video) if 6 <= index < len(video) - 6 and 0 <= index + lag < len(audio)]
    return sum(left != right for left, right in pairs) / len(pairs)


lag = min(range(-45, 46), key=mismatch)
result = {'paintedFrames': painted, 'encodedFrames': int(progress['frame']), 'duplicateFrames': int(progress['dup_frames']), 'droppedFrames': int(progress['drop_frames']), 'longestFreezeSeconds': max(freezes, default=0), 'meanVolumeDb': mean_volume, 'audioOffsetSeconds': lag / 30, 'syncMismatch': mismatch(lag)}
(root / 'result.json').write_text(json.dumps(result))
print(json.dumps(result), flush=True)
assert result['encodedFrames'] >= 250, result
assert result['duplicateFrames'] <= 5 and result['droppedFrames'] <= 5, result
assert not freezes and mean_volume > -50, result
assert any(video) and not all(video) and any(audio) and not all(audio), result
assert abs(lag / 30) <= 0.15 and mismatch(lag) < 0.05, result
