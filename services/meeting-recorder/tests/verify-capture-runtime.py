import importlib.util
from pathlib import Path
import sys
from unittest.mock import patch

root = Path(sys.argv[1])
spec = importlib.util.spec_from_file_location(
    'capture', root / 'bots/bot_controller/screen_and_audio_recorder.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
recorder = module.ScreenAndAudioRecorder('/tmp/test-only.mp4', (1280, 720), False)
with patch.object(module.subprocess, 'Popen') as launch:
    recorder.start_recording(':99')
    command = launch.call_args.args[0]
queues = [command[i + 1] for i, arg in enumerate(command) if arg == '-thread_queue_size']
assert queues == ['256', '64'], queues
assert command.index('alsa') < command.index('x11grab')
assert command[command.index('-video_size') + 1] == '1290x730'
assert command[command.index('-vf') + 1] == 'crop=1280:720:10:10'
assert command[command.index('-threads') + 1] == '2'
assert command[command.index('-framerate') + 1] == '30'
assert command[command.index('-c:a') + 1] == 'aac'
assert command[command.index('-b:a') + 1] == '128k'
assert command[-1] == '/tmp/test-only.mp4'
recorder = module.ScreenAndAudioRecorder('/tmp/test-only.mp3', (1280, 720), True)
with patch.object(module.subprocess, 'Popen') as launch:
    recorder.start_recording(':99')
    command = launch.call_args.args[0]
assert 'x11grab' not in command
assert command[command.index('-c:a') + 1] == 'libmp3lame'
print('Capture runtime: bounded queues, 30 fps, crop/audio preserved; audio-only unchanged')
