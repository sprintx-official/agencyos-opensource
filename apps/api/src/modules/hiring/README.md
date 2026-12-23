# hiring

Recruiting: job `Position`s, their `JobOpening`s, applicant `Candidate`s, an interview `Question` bank, scheduled `Interview`s with per-stage interviewer assignments, and generated interview questions with graded responses. Mounted at `/api/v1/hiring` behind `authenticate`; access is gated per route.

## Access tiers

- `requireManager` (OWNER, HR): all mutations, job openings, questions bank, careers-email import, resume actions, scheduling/rescheduling interviews, assignments, and clearing generated questions.
- `requireTeam` (OWNER, HR, BD roles, BUILDER): reads of positions, candidates and interviews, plus interviewer-scoped writes. Non-managers only see candidates and interviews they are assigned to (`hiring-interviews.service.ts`); candidate data is sanitized for assignees, who may edit `interviewer-remarks`, update their own interviews and generate or grade questions.

## Models

`Position`, `JobOpening`, `Candidate`, `Question` and `Interview` are soft-delete models: a Prisma extension turns `delete` into a `deletedAt` update and hides deleted rows. `CandidateStageInterviewer` holds the per-stage (call, technical, final) assignees; `InterviewQuestionResponse` holds each generated question and its rating. Money fields on `Candidate` are stored as integers.

## Job code

`JobOpening.jobCode` is globally `@unique` in the form `JO-<year>-NNN` (3-digit,
per calendar year). `nextJobCode` derives the next sequence from a raw `MAX(...)`
over **all** rows (including soft-deleted) so a freed code can't collide with the
unique index.

## Resume

`POST /candidates/:id/resume` takes a single multipart field `resume`, stores it in
R2 under `resumes/` via `uploadFile`, and saves the source key, file name, MIME type,
and size. The DTO exposes `resumeUrl` as a freshly signed URL (`getPresignedUrl`).

Uploading a CV never starts OCR. An HR or OWNER must click **Fill data from CV**, which
calls `POST /candidates/:id/resume/extraction` and queues `hiring.resume.extract`. The
self-hosted extractor is requested in `markdown-only` mode, so the derived R2 bundle
contains `main.md` without Docling JSON, page images, or figures. Replacing a CV or
deleting its candidate invalidates that Markdown bundle.

`GET /candidates/:id/resume/extraction` exposes only the extraction state. After it is
`EXTRACTED`, `POST /candidates/:id/resume/fill` queues `hiring.resume.fill` and returns
HTTP 202 with a polling job ID. The background service runs Claude Haiku 5.5 with
structured JSON output (`runStructuredJson`), no tools.
`GET /candidates/:id/resume/fill/:jobId` returns the validated temporary form values.
The result lives only in pg-boss output and does not update the candidate; HR reviews
the ordinary edit form and explicitly saves it. `EXTRACTOR_URL` gates extraction, while
form fill requires `ANTHROPIC_API_KEY` (`isAnthropicConfigured()`); without it the fill route returns 503. Search, scoring, ranking, and
matching are intentionally outside this phase.

## Careers email import

HR and OWNER users can review unimported messages from the configured Microsoft 365
careers inbox and create an unassigned candidate from one selected PDF or DOCX attachment.
The inbox query is limited to messages received during the last 30 days. Import stores
the resume in R2, the sender address, subject, received time, and up to 20,000 characters
of the plain-text email body. `HiringEmailImport.microsoftMessageId` permanently prevents
the same message from being imported twice, including after candidate soft deletion.

The import list suppresses duplicate applications newest-first. Two rows are duplicates
when any two of normalized sender email, normalized subject, or CV filename plus size
match. Grouping is direct and non-transitive. Dismissal records the visible row and its
current direct duplicates inside AgencyOS; it never changes or deletes mailbox email.
Bulk creation accepts up to 50 unique messages, imports at most three concurrently, and
returns an ordered result for every row so one failed Graph or R2 operation does not roll
back successful candidates.

Set `MICROSOFT_TENANT_ID`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, and
`MICROSOFT_CAREERS_MAILBOX`. The Entra application needs Microsoft Graph application
`Mail.Read`; restrict its mailbox access to the careers mailbox with Exchange Online
Application RBAC. The integration never changes mailbox messages.

## Routes

Query/body validation uses the `@agencyos/validation` schemas named in the router files. `(M)` = manager only, `(T)` = team (scoped).

| Method                                                 | Path                                                                    | Access                                                           |
| ------------------------------------------------------ | ----------------------------------------------------------------------- | ---------------------------------------------------------------- |
| GET                                                    | `/positions`                                                            | T                                                                |
| POST, PATCH `/:id`, DELETE `/:id`                      | `/positions`                                                            | M (delete is soft)                                               |
| GET, POST, GET/PATCH/DELETE `/:id`                     | `/job-openings`                                                         | M                                                                |
| GET                                                    | `/candidates`, `/candidates/:id`                                        | T                                                                |
| POST, PATCH `/:id`, PATCH `/:id/status`, DELETE `/:id` | `/candidates`                                                           | M                                                                |
| PATCH                                                  | `/candidates/:id/interviewer-remarks`                                   | T (assigned)                                                     |
| GET                                                    | `/candidates/:id/resume`                                                | T                                                                |
| POST                                                   | `/candidates/:id/resume` (multipart `resume`)                           | M                                                                |
| GET, POST                                              | `/candidates/:id/resume/extraction`                                     | M                                                                |
| POST                                                   | `/candidates/:id/resume/fill`; GET `/candidates/:id/resume/fill/:jobId` | M                                                                |
| GET, PUT                                               | `/candidates/:id/assignments`                                           | T read, M write                                                  |
| GET                                                    | `/candidates/:id/question-history`                                      | T                                                                |
| GET                                                    | `/interviews`, `/interviews/:id`, `/interviews/:id/report`              | T                                                                |
| POST                                                   | `/interviews`, `/interviews/:id/reschedule`                             | M                                                                |
| PATCH                                                  | `/interviews/:id`                                                       | T (assigned; assignees may only change feedback, rating, status) |
| POST                                                   | `/interviews/:id/cancel`                                                | T                                                                |
| POST                                                   | `/interviews/:id/questions/generate`                                    | T                                                                |
| GET, DELETE                                            | `/interviews/:id/questions`                                             | T read, M delete                                                 |
| PUT                                                    | `/interviews/:id/questions/:responseId`                                 | T                                                                |
| GET                                                    | `/careers-email/status`, `/careers-email/messages`                      | M                                                                |
| POST                                                   | `/careers-email/preview`, `/import`, `/import/bulk`, `/dismiss/bulk`    | M                                                                |
| GET, POST, PATCH `/:id`, DELETE `/:id`                 | `/questions`                                                            | M                                                                |
