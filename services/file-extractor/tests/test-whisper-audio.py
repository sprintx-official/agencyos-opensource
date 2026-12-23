import io
import unittest
import wave

import numpy as np
from faster_whisper.audio import decode_audio


class WhisperAudioTest(unittest.TestCase):
    def test_decodes_wav_for_meeting_transcription(self):
        for rate, channels in [(16000, 1), (48000, 2)]:
            with self.subTest(rate=rate, channels=channels):
                samples = np.tile(np.array([1000, -1000], dtype="<i2"), rate // 2)
                samples = np.repeat(samples[:, None], channels, axis=1)
                source = io.BytesIO()
                with wave.open(source, "wb") as audio:
                    audio.setnchannels(channels)
                    audio.setsampwidth(2)
                    audio.setframerate(rate)
                    audio.writeframes(samples.tobytes())
                source.seek(0)

                decoded = decode_audio(source, sampling_rate=16000)

                self.assertEqual(decoded.shape, (16000,))
                self.assertEqual(decoded.dtype, np.float32)
                self.assertTrue(np.isfinite(decoded).all())


if __name__ == "__main__":
    unittest.main()
