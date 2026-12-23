import importlib.util
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('patches', ROOT / 'apply-capture-patches.py')
patches = importlib.util.module_from_spec(spec)
spec.loader.exec_module(patches)


class CapturePatchTests(unittest.TestCase):
    def test_queue_memory_is_bounded_and_audio_crop_preserved(self):
        source = '''ffmpeg_cmd = ["ffmpeg", "-thread_queue_size", "256", "-framerate", "30", "-f", "x11grab", "-i", display_var, "-thread_queue_size", "4096", "-f", "alsa", "-i", "default", "-vf", f"crop={self.recording_dimensions[0]}:{self.recording_dimensions[1]}:10:10", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-g", "30", "-c:a", "aac", "-b:a", "128k", self.file_location]'''
        updated = patches.patch_capture(source)
        self.assertIn('"-thread_queue_size", "64"', updated)
        self.assertIn('"-thread_queue_size", "256", "-f", "alsa"', updated)
        self.assertIn('"-threads", "2"', updated)
        self.assertIn('crop={self.recording_dimensions[0]}:{self.recording_dimensions[1]}:10:10', updated)
        self.assertIn('"-c:a", "aac", "-b:a", "128k"', updated)
        self.assertLess(64 * 1290 * 730 * 4, 256 * 1024 * 1024)
        self.assertEqual(patches.patch_capture(updated), updated)

    def test_audio_opens_before_video_without_losing_inputs(self):
        source = 'ffmpeg_cmd = ["ffmpeg", "-y", "-thread_queue_size", "64", "-framerate", "30", "-f", "x11grab", "-i", display, "-thread_queue_size", "256", "-f", "alsa", "-i", "default", "-c:v", "libx264"]'
        updated = patches.patch_audio_first(source)
        self.assertLess(updated.index('"alsa"'), updated.index('"x11grab"'))
        self.assertEqual(updated.count('"alsa"'), 1)
        self.assertEqual(updated.count('"x11grab"'), 1)
        self.assertEqual(patches.patch_audio_first(updated), updated)

    def test_display_matches_capture_size(self):
        source = 'Display(visible=0, size=(1930, 1090), use_xauth=True)'
        updated = patches.patch_display(source)
        self.assertIn('self.video_frame_size[0] + 10', updated)
        self.assertIn('self.video_frame_size[1] + 10', updated)
        self.assertEqual(patches.patch_display(updated), updated)

    def test_preserves_real_bot_tile_and_fills_capture_area(self):
        source = '''            const ancestors = [];
!this.mainElement.contains(element)) {
            await this.hideBotVideoElement();'''
        updated = patches.patch_meet(source)
        self.assertNotIn('await this.hideBotVideoElement()', updated)
        self.assertIn('width: `${window.initialData.videoFrameWidth}px`', updated)
        self.assertIn('height: `${window.initialData.videoFrameHeight}px`', updated)
        self.assertIn("left: '10px'", updated)
        self.assertEqual(patches.patch_meet(updated), updated)

    def test_wrong_revision_is_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            with self.assertRaisesRegex(ValueError, 'revision'):
                patches.apply(Path(folder))

    def test_unknown_source_fails_closed(self):
        for transform in (patches.patch_capture, patches.patch_display, patches.patch_meet):
            with self.assertRaises(ValueError):
                transform('unknown upstream implementation')

    def test_failed_patch_does_not_write_earlier_files(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            sources = {
                patches.CAPTURE: 'ffmpeg_cmd = ["ffmpeg", "-y", "-thread_queue_size", "256", "-framerate", "30", "-thread_queue_size", "4096", "-f", "alsa", "-i", "default", "-preset", "ultrafast", "-pix_fmt"]',
                patches.DISPLAY: 'display = Display(visible=0, size=(1930, 1090), use_xauth=True)',
                patches.MEET: 'unknown source',
            }
            for relative, source in sources.items():
                path = root / relative
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(source)
            revision = patches.subprocess.CompletedProcess([], 0, patches.REVISION, '')
            with patch.object(patches.subprocess, 'run', return_value=revision):
                with self.assertRaises(ValueError):
                    patches.apply(root)
            for relative, source in sources.items():
                self.assertEqual((root / relative).read_text(), source)


if __name__ == '__main__':
    unittest.main()
