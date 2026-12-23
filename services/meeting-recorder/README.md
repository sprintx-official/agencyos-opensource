# External meeting recorder

AgencyOS controls a **separately hosted Attendee instance**. Attendee joins Teams, Zoom and Google Meet, records an MP4, and exposes a short-lived recording download URL. AgencyOS imports that file through its existing multipart recording upload service and runs its existing post-meeting transcription. No Attendee code or dependencies are copied into the monorepo.

## AgencyOS setup

Add these to `.env.dev` for local development, or the API deployment environment for production:

```dotenv
ATTENDEE_API_URL="https://recorder.internal.example.com"
ATTENDEE_API_KEY="your-self-hosted-project-api-key"
ATTENDEE_RECORDING_ORIGINS="https://your-attendee-bucket.s3.amazonaws.com"
ATTENDEE_BOT_NAME="AgencyOS Recorder"
```

`ATTENDEE_API_URL` is an origin, without `/api/v1`, query parameters, or credentials. HTTP is supported for a private development network; use HTTPS between hosts. API keys stay server-side. Do not put them in `VITE_*` variables.

`ATTENDEE_RECORDING_ORIGINS` is a comma-separated list of **exact origins** returned by your instance's `GET /api/v1/bots/{id}/recording` endpoint. Include the actual bucket's origin, including any port, not a wildcard AWS/storage domain. Downloads do not follow redirects or send the Attendee API token. Use HTTPS for public origins. A private HTTP object-store origin must be explicitly listed if used.

Apply migrations with `pnpm db:migrate:dev` for development. Production migrations use the repository's existing deployment process. Restart the API after configuring the recorder. Without these three required variables, external recording is disabled and the API still boots.

Existing `EXTRACTOR_URL` and `EXTRACTOR_SHARED_SECRET` enable post-meeting transcription. Without them, recordings still import and play; transcript generation becomes available once the extractor is configured.

## Separate service deployment

Upstream source: https://github.com/attendee-labs/attendee

API contract reviewed against upstream revision `d9c47735b7cce6f2b8c63fc9601ec7982a122979` on 2026-10-06. Pin your deployment to this revision initially. Review and repeat the acceptance checks before updating it.

The upstream license is **Elastic License 2.0**, a source-available license with restrictions. Preserve its license/copyright notices and licensing functionality. Do not distribute this integration as a hosted Attendee service for third parties without checking those terms. Upstream offers paid self-hosting support; this integration does not purchase a support plan or a hosted API subscription.

For a local **single-bot evaluation** on a machine with Docker, use upstream's documented development setup in a separate checkout:

```sh
git clone https://github.com/attendee-labs/attendee.git attendee-recorder
cd attendee-recorder
git checkout d9c47735b7cce6f2b8c63fc9601ec7982a122979
docker compose -f dev.docker-compose.yaml build
docker compose -f dev.docker-compose.yaml run --rm attendee-app-local python init_env.py > .env
```

Configure that checkout's `.env` using upstream's settings, including its own recording object store credentials. Then:

```sh
docker compose -f dev.docker-compose.yaml up -d
docker compose -f dev.docker-compose.yaml exec attendee-app-local python manage.py migrate
```

Open the instance at `http://localhost:8000`, create a project/account, finish email confirmation using upstream's development logs, and create a project API key. Configure that instance's Zoom developer credentials using [upstream's setup](https://github.com/attendee-labs/attendee#obtaining-zoom-oauth-credentials). AgencyOS uses the **Zoom web adapter**, not the native SDK.

Upstream's development Compose publishes ports and uses development credentials. Keep it on a private machine/network. It is **not the production deployment**.

Production needs an isolated runtime per bot, a pinned bot image, and its own Postgres/Redis and recording object storage. Upstream supports Kubernetes (`LAUNCH_BOT_METHOD=kubernetes`) and a Docker launcher (`docker-compose-multi-host`). The latter creates a separate ephemeral container per bot. Isolation matters: upstream warns that shared Celery workers can mix meeting audio and kill active bots on restart. Do not run the browser/recorder in the AgencyOS Express process or share AgencyOS's database with Attendee. The upstream Docker launcher needs Docker socket access, uses host networking and unconfined seccomp for bot containers, and must be explicitly approved before activation on a shared host. Configure API and bot image releases consistently. Size resources and retention from measured usage on your calls; do not assume self-hosting has zero operating cost.

## Recording behavior

- Create an AgencyOS meeting, select Teams/Zoom/Google Meet and enter its join URL. On its detail page select **Send recording bot**, or use the recorder card's right-click menu.
- The bot joins immediately. Calendar connection and automatic scheduled joining are outside this version.
- The host can admit, deny, or remove the bot and control recording permission. AgencyOS surfaces waiting, denied, recording, paused and failed states.
- Select **Stop recording bot** to make the bot leave. It also leaves when it is the only participant for 60 seconds, after 15 minutes waiting for admission, or after six hours of uptime.
- New Meet requests use `gallery_view` at 720p with the capture fixes described below; other platforms still use `speaker_view`. It captures the view available to the bot, including shared screens; it does not promise separate tracks for every camera, hidden participant, or breakout room.
- Attendee's native Zoom default invokes paid Deepgram transcription. AgencyOS explicitly requests the Zoom web adapter and platform captions instead, adds no paid transcription credentials, and does not import captions. Caption availability is host/platform-dependent; ensure your deployed version continues recording when captions are unavailable.
- Bot state is reconciled every 15 seconds, including when no AgencyOS browser is open. The UI polls active attempts every three seconds.
- Transfers require a declared length, allow up to 50 GB, buffer at most one 64 MB upload part plus fetch buffers, disable redirects, and have a 30-minute transfer timeout. A database-coordinated limit permits two imports at a time across API workers. Imports retry three times, then expose **Retry recording import**. Retrying imports reuses the completed bot recording.
- Provider dispatches use a durable attempt ID/deduplication key. Expiring leases prevent concurrent reconciliation of the same attempt and recover after API crashes. A prepared storage key allows completed uploads to be recovered without replacing the file.
- The final database attachment atomically requires an active meeting with no recording. If a manual recording wins that race, the imported object is cleaned up and the external recording stays available in Attendee. Existing manual replacement behavior is unchanged.
- A temporary transcription enqueue failure retries automatically using the already attached video, without uploading again. If the extractor is disabled, recording completion succeeds and transcription can be requested later.
- AgencyOS does not automatically erase Attendee's copy. Set upstream recording retention so recordings remain available through retries and are cleaned up after your retention period.

## Acceptance checks before enabling for the team

For **each** of Teams, Zoom and Meet, use a permitted test meeting:

1. Send a bot from a linked AgencyOS meeting. Verify one visible bot despite repeated clicks or an API restart.
2. Leave it waiting, then admit it. Verify state changes. Deny recording where supported and verify the displayed state.
3. Speak with two participants, toggle cameras, present readable slides, stop sharing, and switch presenters. Verify the downloaded MP4 includes intelligible audio, visible camera layout, and both screen-share transitions.
4. Stop the bot; verify playback in AgencyOS and post-meeting transcription with the configured extractor.
5. Restart AgencyOS during recording and during import. Verify capture continues in its separate pod and the same attempt/file is recovered.
6. Test failed object-store access, restore it, and retry import without dispatching a new bot. Verify no API key, passcode, signed URL, or full provider error body appears in logs.
7. Remove meeting access or delete the meeting. Verify the bot leaves and the recording is not imported into an inaccessible/deleted record.
8. Test the expected simultaneous meeting load with **separate pods**, monitor CPU/RAM/disk, and configure admission/resource limits before production.

References: [API](https://docs.attendee.dev/api-reference), [recording settings](https://docs.attendee.dev/guides/basics), [video capture](https://docs.attendee.dev/guides/realtimevideo), [self-hosting](https://github.com/attendee-labs/attendee#self-hosting).

## Capture fixes

`apply-capture-patches.py` applies checked replacements to the pinned upstream revision only: it opens audio before video, bounds the capture queues and arranges Google Meet tiles (`meet-tile-layout.js`). It validates every replacement before writing and can be reapplied.

```bash
python3 services/meeting-recorder/apply-capture-patches.py /path/to/pinned/attendee
python3 services/meeting-recorder/tests/capture-patches-test.py
python3 services/meeting-recorder/tests/verify-capture-runtime.py /path/to/pinned/attendee
node services/meeting-recorder/tests/verify-meet-layout.mjs /path/to/pinned/attendee
docker build --pull=false --platform linux/amd64 \
  --build-arg RECORDER_BASE_IMAGE=attendee:local \
  -f services/meeting-recorder/capture-fixes.dockerfile \
  -t attendee:capture-fix /path/to/pinned/attendee
```

If bots mount the source over the image (`BOT_HOST_CODE_PATH`), patch that source too. Restart only drained workers.

Set `ATTENDEE_MAX_CONCURRENT_BOTS` on the API (default one) to match `RECORDER_MAX_BOTS` on the recorder. Plan memory per bot from your own measurements.
