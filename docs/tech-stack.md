# Tech stack

Versions are the ranges declared in each manifest; the lockfiles record what is installed.

## Overview

| Layer     | Choice                                                                    |
| --------- | ------------------------------------------------------------------------- |
| Languages | TypeScript; Python 3.12+ (file extractor)                                 |
| Web       | React 19, Vite, Tailwind CSS 4, TanStack Query and Table, Zustand, Tiptap |
| API       | Node.js, Express 5, Prisma 7, Socket.io, pg-boss, node-cron, Pino         |
| Database  | PostgreSQL                                                                |
| Storage   | S3-compatible object storage (Cloudflare R2)                              |
| Monorepo  | pnpm 9.15.0 workspaces, Turborepo                                         |
| Infra     | Docker (API image, file extractor)                                        |

## Root tooling

**Development**

| Package                     | Version    |
| --------------------------- | ---------- |
| `@eslint/js`                | `^10.0.1`  |
| `eslint`                    | `^10.2.0`  |
| `eslint-config-prettier`    | `^10.1.8`  |
| `eslint-plugin-react-hooks` | `^7.0.1`   |
| `husky`                     | `^9.1.7`   |
| `knip`                      | `6.45.1`   |
| `lint-staged`               | `^16.4.0`  |
| `prettier`                  | `^3.8.1`   |
| `turbo`                     | `^2.11.10` |
| `typescript`                | `^5.9.3`   |
| `typescript-eslint`         | `^8.58.0`  |

## `apps/web`

**Runtime**

| Package                                 | Version       |
| --------------------------------------- | ------------- |
| `@agencyos/types`                       | `workspace:*` |
| `@agencyos/validation`                  | `workspace:*` |
| `@emoji-mart/data`                      | `^1.2.1`      |
| `@emoji-mart/react`                     | `^1.1.1`      |
| `@hello-pangea/dnd`                     | `^18.0.1`     |
| `@hocuspocus/provider`                  | `3.4.4`       |
| `@hookform/resolvers`                   | `^5.2.2`      |
| `@livekit/components-react`             | `^2.9.21`     |
| `@livekit/krisp-noise-filter`           | `^0.3.4`      |
| `@livekit/track-processors`             | `^0.7.2`      |
| `@radix-ui/react-slot`                  | `^1.2.4`      |
| `@tanstack/react-query`                 | `^5.90.21`    |
| `@tanstack/react-table`                 | `^8.21.3`     |
| `@tiptap/core`                          | `3.30.5`      |
| `@tiptap/extension-collaboration`       | `3.30.5`      |
| `@tiptap/extension-collaboration-caret` | `3.30.5`      |
| `@tiptap/extension-color`               | `3.30.5`      |
| `@tiptap/extension-highlight`           | `3.30.5`      |
| `@tiptap/extension-image`               | `3.30.5`      |
| `@tiptap/extension-link`                | `3.30.5`      |
| `@tiptap/extension-mention`             | `3.30.5`      |
| `@tiptap/extension-placeholder`         | `3.30.5`      |
| `@tiptap/extension-table`               | `3.30.5`      |
| `@tiptap/extension-table-cell`          | `3.30.5`      |
| `@tiptap/extension-table-header`        | `3.30.5`      |
| `@tiptap/extension-table-row`           | `3.30.5`      |
| `@tiptap/extension-task-item`           | `3.30.5`      |
| `@tiptap/extension-task-list`           | `3.30.5`      |
| `@tiptap/extension-text-style`          | `3.30.5`      |
| `@tiptap/pm`                            | `3.30.5`      |
| `@tiptap/react`                         | `3.30.5`      |
| `@tiptap/starter-kit`                   | `3.30.5`      |
| `@tiptap/suggestion`                    | `3.30.5`      |
| `@tiptap/y-tiptap`                      | `3.0.9`       |
| `@vidstack/react`                       | `1.12.13`     |
| `axios`                                 | `^1.16.0`     |
| `class-variance-authority`              | `^0.7.1`      |
| `clsx`                                  | `^2.1.1`      |
| `docx-preview`                          | `^0.3.7`      |
| `emoji-mart`                            | `^5.6.0`      |
| `fflate`                                | `^0.8.3`      |
| `livekit-client`                        | `^2.19.0`     |
| `lucide-react`                          | `^1.7.0`      |
| `react`                                 | `^19.2.4`     |
| `react-dom`                             | `^19.2.4`     |
| `react-dropzone`                        | `^15.0.0`     |
| `react-hook-form`                       | `^7.71.2`     |
| `react-loom-player`                     | `^1.6.0`      |
| `react-markdown`                        | `^10.1.0`     |
| `react-pdf`                             | `^10.4.1`     |
| `react-router`                          | `^7.16.0`     |
| `recharts`                              | `^2.15.0`     |
| `remark-gfm`                            | `^4.0.1`      |
| `socket.io-client`                      | `^4.8.3`      |
| `sonner`                                | `^2.0.7`      |
| `tailwind-merge`                        | `^3.5.0`      |
| `y-protocols`                           | `1.0.7`       |
| `yjs`                                   | `13.6.32`     |
| `zod`                                   | `^4.6.6`      |
| `zustand`                               | `^5.0.11`     |

**Development**

| Package                       | Version    |
| ----------------------------- | ---------- |
| `@tailwindcss/postcss`        | `^4.2.1`   |
| `@types/react`                | `^19.2.14` |
| `@types/react-dom`            | `^19.2.3`  |
| `@vitejs/plugin-react`        | `^6.0.1`   |
| `autoprefixer`                | `^10.4.27` |
| `eslint-plugin-react-refresh` | `^0.5.2`   |
| `postcss`                     | `^8.5.8`   |
| `tailwindcss`                 | `^4.2.1`   |
| `typescript`                  | `^5.9.3`   |
| `vite`                        | `^8.0.16`  |

## `apps/api`

**Runtime**

| Package                         | Version       |
| ------------------------------- | ------------- |
| `@agencyos/types`               | `workspace:*` |
| `@agencyos/validation`          | `workspace:*` |
| `@anthropic-ai/sdk`             | `1.13.0`      |
| `@aws-sdk/client-s3`            | `^3.1009.0`   |
| `@aws-sdk/s3-request-presigner` | `^3.1009.0`   |
| `@hocuspocus/server`            | `3.4.4`       |
| `@hocuspocus/transformer`       | `3.4.4`       |
| `@livekit/protocol`             | `^1.46.3`     |
| `@modelcontextprotocol/sdk`     | `^1.31.0`     |
| `@prisma/adapter-pg`            | `^7.5.0`      |
| `@prisma/client`                | `^7.5.0`      |
| `@tiptap/core`                  | `3.30.5`      |
| `@tiptap/extension-highlight`   | `3.30.5`      |
| `@tiptap/extension-image`       | `3.30.5`      |
| `@tiptap/extension-link`        | `3.30.5`      |
| `@tiptap/extension-task-item`   | `3.30.5`      |
| `@tiptap/extension-task-list`   | `3.30.5`      |
| `@tiptap/html`                  | `3.30.5`      |
| `@tiptap/starter-kit`           | `3.30.5`      |
| `adm-zip`                       | `^0.6.0`      |
| `bcrypt`                        | `^6.0.0`      |
| `cookie-parser`                 | `^1.4.7`      |
| `cors`                          | `^2.8.6`      |
| `dotenv`                        | `^17.3.1`     |
| `express`                       | `^5.2.1`      |
| `happy-dom`                     | `21.0.4`      |
| `heic-convert`                  | `^2.1.0`      |
| `jsonwebtoken`                  | `^9.0.3`      |
| `livekit-server-sdk`            | `^2.15.4`     |
| `marked`                        | `^18.0.2`     |
| `multer`                        | `^2.1.1`      |
| `node-cron`                     | `^4.2.1`      |
| `nodemailer`                    | `^8.0.5`      |
| `pg-boss`                       | `^10.1.5`     |
| `pino`                          | `^10.3.1`     |
| `pino-pretty`                   | `^13.1.3`     |
| `sanitize-html`                 | `^2.18.1`     |
| `socket.io`                     | `^4.8.3`      |
| `undici`                        | `^7.30.1`     |
| `web-push`                      | `^3.6.7`      |
| `y-protocols`                   | `1.0.7`       |
| `yjs`                           | `13.6.32`     |
| `zod`                           | `^4.6.6`      |

**Development**

| Package                | Version   |
| ---------------------- | --------- |
| `@hocuspocus/provider` | `3.4.4`   |
| `@types/adm-zip`       | `^0.5.8`  |
| `@types/bcrypt`        | `^6.0.0`  |
| `@types/cookie-parser` | `^1.4.10` |
| `@types/cors`          | `^2.8.19` |
| `@types/express`       | `^5.0.6`  |
| `@types/heic-convert`  | `^2.1.0`  |
| `@types/jsonwebtoken`  | `^9.0.10` |
| `@types/multer`        | `^2.1.0`  |
| `@types/node`          | `^25.5.0` |
| `@types/node-cron`     | `^3.0.11` |
| `@types/nodemailer`    | `^7.0.11` |
| `@types/sanitize-html` | `^2.16.1` |
| `@types/web-push`      | `^3.6.4`  |
| `@types/ws`            | `8.18.1`  |
| `prisma`               | `^7.5.0`  |
| `tsx`                  | `^4.21.0` |
| `typescript`           | `^5.9.3`  |
| `vitest`               | `^4.1.12` |
| `ws`                   | `8.21.0`  |

## `apps/egress-template`

**Runtime**

| Package          | Version   |
| ---------------- | --------- |
| `clsx`           | `^2.1.1`  |
| `livekit-client` | `^2.19.0` |
| `react`          | `^19.2.4` |
| `react-dom`      | `^19.2.4` |
| `tailwind-merge` | `^3.5.0`  |

**Development**

| Package                | Version    |
| ---------------------- | ---------- |
| `@tailwindcss/postcss` | `^4.2.1`   |
| `@types/react`         | `^19.2.14` |
| `@types/react-dom`     | `^19.2.3`  |
| `@vitejs/plugin-react` | `^6.0.1`   |
| `autoprefixer`         | `^10.4.27` |
| `postcss`              | `^8.5.8`   |
| `tailwindcss`          | `^4.2.1`   |
| `typescript`           | `^5.9.3`   |
| `vite`                 | `^8.0.10`  |

## `packages/types`

**Development**

| Package      | Version  |
| ------------ | -------- |
| `typescript` | `^5.9.3` |

## `packages/validation`

**Runtime**

| Package           | Version       |
| ----------------- | ------------- |
| `@agencyos/types` | `workspace:*` |
| `zod`             | `^4.6.6`      |

**Development**

| Package      | Version  |
| ------------ | -------- |
| `typescript` | `^5.9.3` |

## `services/mac-bridge`

**Runtime**

| Package                     | Version   |
| --------------------------- | --------- |
| `@modelcontextprotocol/sdk` | `^1.31.0` |

## `services/file-extractor`

Python `>=3.12`; base image `python:3.12-slim` with ffmpeg, Tesseract and a Java runtime for Apache Tika 3.0.0.

| Package                       |
| ----------------------------- |
| `fastapi>=0.115,<1`           |
| `uvicorn[standard]>=0.32,<1`  |
| `gunicorn>=22,<24`            |
| `uvicorn-worker>=0.2,<1`      |
| `pydantic>=2.9,<3`            |
| `boto3>=1.35,<2`              |
| `httpx>=0.27,<1`              |
| `docling>=2.5,<3`             |
| `faster-whisper>=1.0.3,<2`    |
| `langdetect>=1.0.9,<2`        |
| `python-multipart>=0.0.12,<1` |
| `tika>=2.6,<3`                |
| `mail-parser>=4.1,<5`         |
| `pillow>=10.4,<12`            |

## Other components

- `services/meeting-recorder`: Compose file, Dockerfile and patches for the external Attendee recorder.
