import ast
from pathlib import Path
import subprocess
import sys

REVISION = 'd9c47735b7cce6f2b8c63fc9601ec7982a122979'
CAPTURE = Path('bots/bot_controller/screen_and_audio_recorder.py')
DISPLAY = Path('bots/web_bot_adapter/web_bot_adapter.py')
MEET = Path('bots/google_meet_bot_adapter/google_meet_chromedriver_payload.js')


def replace_once(source, old, new):
    if source.count(new) == 1 and source.count(old) == new.count(old):
        return source
    if new in source or source.count(old) != 1:
        raise ValueError('Unexpected upstream implementation; refusing to patch')
    return source.replace(old, new, 1)


def patch_capture(source):
    old_video_queue = '"-thread_queue_size", "8", "-framerate"' if '"-thread_queue_size", "8", "-framerate"' in source else '"-thread_queue_size", "256", "-framerate"'
    source = replace_once(source, old_video_queue, '"-thread_queue_size", "64", "-framerate"')
    source = replace_once(source, '"-thread_queue_size", "4096", "-f", "alsa"',
                          '"-thread_queue_size", "256", "-f", "alsa"')
    return replace_once(source, '"-preset", "ultrafast", "-pix_fmt"',
                        '"-preset", "ultrafast", "-threads", "2", "-pix_fmt"')


def patch_audio_first(source):
    prefix = 'ffmpeg_cmd = ["ffmpeg", "-y", '
    audio = '"-thread_queue_size", "256", "-f", "alsa", "-i", "default", '
    updated = prefix + audio
    if source.count(updated) == 1 and source.count(audio) == 1:
        return source
    if source.count(prefix) != 1 or source.count(audio) != 1:
        raise ValueError('Unexpected upstream capture inputs; refusing to patch')
    return source.replace(audio, '', 1).replace(prefix, updated, 1)


def patch_display(source):
    return replace_once(source, 'Display(visible=0, size=(1930, 1090), use_xauth=True)',
                        'Display(visible=0, size=(self.video_frame_size[0] + 10, self.video_frame_size[1] + 10), use_xauth=True)')


def patch_meet(source):
    source = replace_once(source, '            const ancestors = [];', '''            const botTile = Array.from(document.querySelectorAll('[data-participant-id]'))
                .find(element => element.getAttribute('data-participant-id') === window.userManager?.currentUserId);
            const ancestors = [];''')
    source = replace_once(source, '!this.mainElement.contains(element)) {', '''!this.mainElement.contains(element) &&
                    !(botTile && (botTile === element || botTile.contains(element) || element.contains(botTile)))) {''')
    layout = '''            Object.assign(this.mainElement.style, {
                position: 'fixed', left: '10px', top: '10px', margin: '0',
                width: `${window.initialData.videoFrameWidth}px`,
                height: `${window.initialData.videoFrameHeight}px`,
                maxWidth: 'none', maxHeight: 'none', boxSizing: 'border-box',
            });
            window.dispatchEvent(new Event('resize'));'''
    persistent_layout = layout.replace("            window.dispatchEvent(new Event('resize'));", '''            this.mainElement.setAttribute('data-agencyos-capture', 'true');
            let captureStyle = document.getElementById('agencyos-capture-bounds');
            if (!captureStyle) {
                captureStyle = document.createElement('style');
                captureStyle.id = 'agencyos-capture-bounds';
                document.head.appendChild(captureStyle);
            }
            captureStyle.textContent = `main[data-agencyos-capture] {
                position: fixed !important; left: 10px !important; top: 10px !important;
                margin: 0 !important; box-sizing: border-box !important;
                width: ${window.initialData.videoFrameWidth}px !important;
                height: ${window.initialData.videoFrameHeight}px !important;
                max-width: none !important; max-height: none !important;
            }`;
            window.dispatchEvent(new Event('resize'));''')
    if layout in source:
        source = replace_once(source, layout, persistent_layout)
    else:
        source = replace_once(source, '            await this.hideBotVideoElement();', persistent_layout)
    return source


def patch_tiles(source):
    code = (Path(__file__).parent / 'meet-tile-layout.js').read_text()
    source = replace_once(source, 'class StyleManager {', code + '\nclass StyleManager {')
    source = replace_once(source, "            window.dispatchEvent(new Event('resize'));",
                          "            window.dispatchEvent(new Event('resize'));\n            installAgencyosMeetLayout();")
    return replace_once(source, '        this.showAllOfGMeetUI();',
                        '        window.agencyosMeetLayout?.stop();\n        this.showAllOfGMeetUI();')


def apply(root):
    revision = subprocess.run(['git', '-C', str(root), 'rev-parse', 'HEAD'],
                              capture_output=True, text=True)
    if revision.returncode or revision.stdout.strip() != REVISION:
        raise ValueError(f'Expected upstream revision {REVISION}')
    transforms = {CAPTURE: lambda source: patch_audio_first(patch_capture(source)), DISPLAY: patch_display, MEET: lambda source: patch_tiles(patch_meet(source))}
    updates = {}
    for relative, transform in transforms.items():
        path = root / relative
        updated = transform(path.read_text())
        if relative.suffix == '.py':
            ast.parse(updated)
        else:
            syntax = subprocess.run(['node', '--check', '-'], input=updated,
                                    capture_output=True, text=True)
            if syntax.returncode:
                raise ValueError('Patched JavaScript failed syntax validation')
        updates[path] = updated
    for path, updated in updates.items():
        path.write_text(updated)
    return list(updates)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python3 apply-capture-patches.py /path/to/pinned/attendee')
    try:
        for path in apply(Path(sys.argv[1]).resolve()):
            print(f'Patched {path}')
    except (ValueError, OSError) as error:
        raise SystemExit(str(error))
