ARG RECORDER_BASE_IMAGE=agencyos-attendee:local-d9c47735
FROM ${RECORDER_BASE_IMAGE}
COPY --chown=app:app bots/bot_controller/screen_and_audio_recorder.py /attendee/bots/bot_controller/screen_and_audio_recorder.py
COPY --chown=app:app bots/web_bot_adapter/web_bot_adapter.py /attendee/bots/web_bot_adapter/web_bot_adapter.py
COPY --chown=app:app bots/google_meet_bot_adapter/google_meet_chromedriver_payload.js /attendee/bots/google_meet_bot_adapter/google_meet_chromedriver_payload.js
LABEL agencyos.capture-fixes="audio-first-bounded-queues-native-meet-layout-v3" agencyos.upstream="d9c47735b7cce6f2b8c63fc9601ec7982a122979"
