-- Creates the whole schema. Later changes go in their own migrations.

CREATE TYPE "AccessRequestStatus" AS ENUM (
    'PENDING',
    'GRANTED',
    'DENIED'
);

CREATE TYPE "AccountStatus" AS ENUM (
    'ACTIVE',
    'INACTIVE',
    'PROSPECT',
    'CONTACTED',
    'ENGAGED',
    'CHURNED',
    'INQUIRY',
    'LOST'
);

CREATE TYPE "ActivityAction" AS ENUM (
    'CREATED',
    'UPDATED',
    'DELETED',
    'IMPORTED',
    'COMPLETED',
    'ASSIGNED',
    'UPLOADED',
    'SENT',
    'LOGGED_IN',
    'COMMENTED',
    'MENTIONED',
    'CONVERTED',
    'RESTORED',
    'CONTACTED'
);

CREATE TYPE "AgentRunEventKind" AS ENUM (
    'RUN_STARTED',
    'THOUGHT_COMPLETED',
    'PROGRESS',
    'ACTIVITY_STARTED',
    'ACTIVITY_COMPLETED',
    'ANSWER_DELTA',
    'ARTIFACT_CREATED',
    'RUN_COMPLETED',
    'RUN_FAILED',
    'RUN_CANCELLED',
    'RUN_TIMED_OUT',
    'COMMENTARY'
);

CREATE TYPE "AgentRunKind" AS ENUM (
    'USTAAD',
    'GHAZI_PRIVATE'
);

CREATE TYPE "AgentRunStatus" AS ENUM (
    'QUEUED',
    'RUNNING',
    'CANCEL_REQUESTED',
    'COMPLETED',
    'FAILED',
    'CANCELLED',
    'TIMED_OUT'
);

CREATE TYPE "AssetCondition" AS ENUM (
    'NEW',
    'GOOD',
    'FAIR',
    'DAMAGED'
);

CREATE TYPE "AssetServiceState" AS ENUM (
    'NONE',
    'IN_REPAIR',
    'RETIRED'
);

CREATE TYPE "AssistantAttachmentOrigin" AS ENUM (
    'USER_UPLOAD',
    'GENERATED'
);

CREATE TYPE "AssistantType" AS ENUM (
    'USTAAD',
    'GHAZI'
);

CREATE TYPE "AttendanceLeaveReason" AS ENUM (
    'SICK',
    'ANNUAL',
    'CASUAL',
    'OTHER'
);

CREATE TYPE "AttendanceLocation" AS ENUM (
    'OFFICE',
    'REMOTE'
);

CREATE TYPE "AttendanceStatus" AS ENUM (
    'OPEN',
    'CLOSED',
    'MISSED_CHECKOUT',
    'NO_SHOW',
    'ON_LEAVE'
);

CREATE TYPE "BenchReason" AS ENUM (
    'NO_ASSIGNED_WORK',
    'WAITING_FOR_FEEDBACK',
    'BLOCKED',
    'TRAINING',
    'INTERNAL_SUPPORT',
    'OTHER'
);

CREATE TYPE "BillingType" AS ENUM (
    'FIXED',
    'HOURLY'
);

CREATE TYPE "BlockerStatus" AS ENUM (
    'PENDING',
    'IN_PROGRESS',
    'RESOLVED'
);

CREATE TYPE "CalendarEventType" AS ENUM (
    'REMINDER',
    'TIME_BLOCK'
);

CREATE TYPE "CallKind" AS ENUM (
    'AUDIO',
    'VIDEO'
);

CREATE TYPE "CandidateResumeExtractionStatus" AS ENUM (
    'PENDING',
    'PROCESSING',
    'EXTRACTED',
    'FAILED'
);

CREATE TYPE "CandidateStatus" AS ENUM (
    'NEW_APPLICANTS',
    'SCREENED',
    'CALL_INTERVIEW',
    'TECHNICAL_INTERVIEW',
    'FINAL_INTERVIEW',
    'HIRED',
    'REJECTED'
);

CREATE TYPE "CodexAuthStatus" AS ENUM (
    'UNKNOWN',
    'QUEUED',
    'WAITING_DEVICE',
    'AUTHENTICATED',
    'FAILED'
);

CREATE TYPE "CodexService" AS ENUM (
    'ASSISTANT',
    'WORKER'
);

CREATE TYPE "ComputerOrderStatus" AS ENUM (
    'PENDING',
    'WORKING',
    'DONE',
    'FAILED',
    'CANCELLED'
);

CREATE TYPE "ConversationType" AS ENUM (
    'IMPORTED',
    'PROJECT_CHAT',
    'CHANNEL',
    'DIRECT'
);

CREATE TYPE "CredentialType" AS ENUM (
    'API_KEY',
    'LOGIN',
    'URL',
    'DATABASE',
    'SSH_KEY',
    'ENV_VAR',
    'OTHER'
);

CREATE TYPE "DeliverableOrderType" AS ENUM (
    'NEW',
    'REPEAT',
    'RETAINER'
);

CREATE TYPE "DeliverableStatus" AS ENUM (
    'PENDING',
    'IN_PROGRESS',
    'IN_REVIEW',
    'COMPLETED',
    'ON_HOLD',
    'CANCELLED'
);

CREATE TYPE "DocPermission" AS ENUM (
    'VIEW',
    'EDIT'
);

CREATE TYPE "EmployeeEmploymentStatus" AS ENUM (
    'ACTIVE',
    'ON_LEAVE',
    'RESIGNED',
    'TERMINATED'
);

CREATE TYPE "EmployeeEmploymentType" AS ENUM (
    'PERMANENT',
    'PROBATION',
    'INTERN'
);

CREATE TYPE "EmployeeOptionKind" AS ENUM (
    'DEPARTMENT',
    'DESIGNATION'
);

CREATE TYPE "EntityType" AS ENUM (
    'CLIENT',
    'PROJECT',
    'DELIVERABLE',
    'MESSAGE',
    'FILE',
    'TASK',
    'MEETING',
    'DOC',
    'USER',
    'CONVERSATION',
    'IMPORT_BATCH',
    'OPPORTUNITY',
    'BLOCKER',
    'CALENDAR_EVENT',
    'LEAVE_REQUEST',
    'WARNING',
    'HOLIDAY'
);

CREATE TYPE "EnvKind" AS ENUM (
    'PROD',
    'STAGING',
    'DEV',
    'OTHER'
);

CREATE TYPE "ExtractionStatus" AS ENUM (
    'PENDING',
    'PROCESSING',
    'EXTRACTED',
    'FAILED',
    'CANCELLED',
    'UNSUPPORTED'
);

CREATE TYPE "FileType" AS ENUM (
    'DOCUMENT',
    'IMAGE',
    'SPREADSHEET',
    'DESIGN',
    'TRANSCRIPT',
    'VIDEO',
    'OTHER'
);

CREATE TYPE "GitHubConnectionStatus" AS ENUM (
    'CONNECTED',
    'EXPIRED',
    'REVOKED',
    'ERROR'
);

CREATE TYPE "GitHubInstallationStatus" AS ENUM (
    'ACTIVE',
    'SUSPENDED',
    'DELETED'
);

CREATE TYPE "HuddleRecipientStatus" AS ENUM (
    'RINGING',
    'JOINED',
    'DECLINED',
    'MISSED',
    'REMOVED',
    'CALLING',
    'ANSWERING',
    'BUSY'
);

CREATE TYPE "HuddleStatus" AS ENUM (
    'ACTIVE',
    'ENDED'
);

CREATE TYPE "ImportBatchStatus" AS ENUM (
    'PENDING',
    'PARSED',
    'REVIEWED',
    'IMPORTED',
    'FAILED'
);

CREATE TYPE "InterviewResponseRating" AS ENUM (
    'CORRECT',
    'PARTIAL_CORRECT',
    'WRONG'
);

CREATE TYPE "InterviewStatus" AS ENUM (
    'SCHEDULED',
    'COMPLETED',
    'CANCELLED',
    'RESCHEDULED'
);

CREATE TYPE "InviteStatus" AS ENUM (
    'PENDING',
    'ACCEPTED',
    'REVOKED',
    'EXPIRED'
);

CREATE TYPE "JobOpeningStatus" AS ENUM (
    'ACTIVE',
    'INACTIVE',
    'CLOSED'
);

CREATE TYPE "LeadDirection" AS ENUM (
    'INBOUND',
    'OUTBOUND'
);

CREATE TYPE "LeaveHalf" AS ENUM (
    'FIRST',
    'SECOND'
);

CREATE TYPE "LeaveKind" AS ENUM (
    'FULL_DAY',
    'HALF_DAY',
    'SHORT'
);

CREATE TYPE "LeaveStatus" AS ENUM (
    'PENDING',
    'APPROVED',
    'REJECTED',
    'CANCELLED'
);

CREATE TYPE "LostReason" AS ENUM (
    'NO_REPLY',
    'LOW_BUDGET',
    'OUT_OF_SCOPE',
    'WENT_ELSEWHERE',
    'SCAM',
    'OTHER'
);

CREATE TYPE "MeetingPlatform" AS ENUM (
    'ZOOM',
    'GOOGLE_MEET',
    'TEAMS',
    'IN_PERSON',
    'OTHER',
    'AGENCYOS'
);

CREATE TYPE "MeetingTranscriptStatus" AS ENUM (
    'NONE',
    'PROCESSING',
    'READY',
    'FAILED'
);

CREATE TYPE "MeetingType" AS ENUM (
    'CLIENT_CALL',
    'INTERNAL',
    'LEAD_DISCOVERY',
    'SPRINT_REVIEW',
    'OTHER',
    'HUDDLE',
    'TEAM_MEETING',
    'TEAM_LEAD_MEETING',
    'HR_MEETING'
);

CREATE TYPE "MessageType" AS ENUM (
    'TEXT',
    'FILE',
    'MEETING_TRANSCRIPT',
    'SYSTEM',
    'HUDDLE_STARTED'
);

CREATE TYPE "NotificationType" AS ENUM (
    'MESSAGE',
    'TASK_COMMENT_MENTION',
    'TASK_COMMENT_REPLY',
    'OPPORTUNITY_COMMENT_MENTION',
    'TASK_ASSIGNED',
    'TASK_DUE',
    'DELIVERABLE_COMPLETED',
    'MEETING_REMINDER',
    'PROJECT_UPDATE',
    'MENTION',
    'THREAD_REPLY',
    'REACTION',
    'DOC_ACCESS_REQUEST',
    'BLOCKER_ASSIGNED',
    'BLOCKER_DUE',
    'BLOCKER_MENTIONED',
    'ATTENDANCE_CHECKOUT_MISSED',
    'CALENDAR_REMINDER',
    'WORK_BENCH_REQUESTED',
    'WORK_BENCH_REVIEWED',
    'WORK_REVIEW_ESCALATED',
    'LEAVE_REQUESTED',
    'LEAVE_APPROVED',
    'LEAVE_REJECTED',
    'LEAVE_REVOKED',
    'CALL_MISSED'
);

CREATE TYPE "OpportunityStatus" AS ENUM (
    'INBOX',
    'PURSUING',
    'APPLIED',
    'INTERVIEWING',
    'WON',
    'LOST',
    'SKIPPED',
    'ARCHIVED',
    'NEW',
    'IN_PROGRESS'
);

CREATE TYPE "OpportunityType" AS ENUM (
    'JOB',
    'INBOUND_INQUIRY',
    'OUTBOUND_INQUIRY'
);

CREATE TYPE "Platform" AS ENUM (
    'WHATSAPP',
    'SLACK',
    'EMAIL',
    'UPWORK',
    'FIVERR',
    'TEAMS',
    'TELEGRAM',
    'PROJECT_CHAT',
    'INTERNAL',
    'LINKEDIN',
    'WEBSITE',
    'DIRECT',
    'OTHER'
);

CREATE TYPE "PortfolioAssetRole" AS ENUM (
    'COVER_IMAGE',
    'DARK_LOGO',
    'LIGHT_LOGO',
    'CASE_STUDY',
    'HERO_IMAGE',
    'GALLERY',
    'FEATURE',
    'UI_KIT',
    'QUOTE_PHOTO'
);

CREATE TYPE "PortfolioStatus" AS ENUM (
    'DRAFT',
    'SCHEDULED',
    'PUBLISHED',
    'ARCHIVED'
);

CREATE TYPE "PortfolioTermKind" AS ENUM (
    'TAG',
    'CATEGORY',
    'PORTFOLIO_CATEGORY',
    'SERVICE',
    'TECHNOLOGY',
    'INDUSTRY'
);

CREATE TYPE "PortfolioVisibility" AS ENUM (
    'PUBLIC',
    'ANONYMOUS',
    'PRIVATE'
);

CREATE TYPE "PositionStatus" AS ENUM (
    'ACTIVE',
    'INACTIVE'
);

CREATE TYPE "ProjectMemberRole" AS ENUM (
    'LEAD_BUILDER',
    'SUPPORTING_BUILDER',
    'BD',
    'OBSERVER',
    'CLIENT'
);

CREATE TYPE "ProjectRepositoryStatus" AS ENUM (
    'ACTIVE',
    'ACCESS_LOST'
);

CREATE TYPE "ProjectStatus" AS ENUM (
    'PENDING',
    'IN_PROGRESS',
    'REVIEW',
    'COMPLETED',
    'ON_HOLD',
    'CANCELLED'
);

CREATE TYPE "QuestionCategory" AS ENUM (
    'TECHNICAL',
    'BEHAVIORAL',
    'GENERAL',
    'PROBLEM_SOLVING'
);

CREATE TYPE "QuestionInterviewType" AS ENUM (
    'CALL_INTERVIEW',
    'TECHNICAL_INTERVIEW',
    'FINAL_INTERVIEW'
);

CREATE TYPE "RecurringInterval" AS ENUM (
    'DAILY',
    'WEEKLY',
    'MONTHLY'
);

CREATE TYPE "RichTextRevisionTrigger" AS ENUM (
    'BASELINE',
    'AUTO',
    'RESTORE',
    'IMPORT',
    'API'
);

CREATE TYPE "SalesChannelStatus" AS ENUM (
    'ACTIVE',
    'PAUSED',
    'ARCHIVED'
);

CREATE TYPE "SalesChannelType" AS ENUM (
    'GIG',
    'PROFILE',
    'LANDING_PAGE',
    'AD_CAMPAIGN',
    'OTHER'
);

CREATE TYPE "SenderType" AS ENUM (
    'TEAM_MEMBER',
    'CLIENT_CONTACT',
    'EXTERNAL'
);

CREATE TYPE "ShareLevel" AS ENUM (
    'VIEWER',
    'EDITOR'
);

CREATE TYPE "TaskPriority" AS ENUM (
    'LOW',
    'MEDIUM',
    'HIGH'
);

CREATE TYPE "TaskStatus" AS ENUM (
    'TODO',
    'IN_PROGRESS',
    'IN_REVIEW',
    'DONE'
);

CREATE TYPE "TaskType" AS ENUM (
    'TASK',
    'BUG',
    'CLIENT_REQUEST',
    'SUPPORT'
);

CREATE TYPE "UserRole" AS ENUM (
    'OWNER',
    'BD',
    'BD_INTERN',
    'BUILDER',
    'TEAM_LEAD',
    'HR',
    'CLIENT',
    'BD_MANAGER'
);

CREATE TYPE "UserStatus" AS ENUM (
    'ACTIVE',
    'INACTIVE'
);

CREATE TYPE "WorkAuditEventType" AS ENUM (
    'STATUS_RECALCULATED',
    'BENCH_SUBMITTED',
    'BENCH_APPROVED',
    'BENCH_REJECTED',
    'CORRECTION_SUBMITTED',
    'CORRECTION_APPROVED',
    'CORRECTION_REJECTED',
    'DAILY_APPROVED',
    'ESCALATED_TO_HR',
    'OWNER_OVERRIDDEN'
);

CREATE TYPE "WorkDayStatusState" AS ENUM (
    'COMPLETE',
    'MISSING',
    'PENDING_REVIEW',
    'ESCALATED',
    'OVERRIDDEN'
);

CREATE TYPE "WorkRequestStatus" AS ENUM (
    'PENDING',
    'APPROVED',
    'REJECTED',
    'CANCELLED'
);

CREATE TYPE "WorkReviewStatus" AS ENUM (
    'NOT_REQUIRED',
    'PENDING',
    'APPROVED',
    'ESCALATED',
    'OVERRIDDEN'
);

CREATE TABLE "ExternalMeetingRecording" (
    id text NOT NULL,
    "meetingId" text NOT NULL,
    "botId" text,
    state text DEFAULT 'requested'::text NOT NULL,
    "providerState" text,
    "stopRequested" boolean DEFAULT false NOT NULL,
    error text,
    "requestedById" text NOT NULL,
    "meetingUrl" text NOT NULL,
    "recordingStorageKey" text,
    "importAttempts" integer DEFAULT 0 NOT NULL,
    "leaseToken" text,
    "leaseUntil" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE account_assignments (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "userId" text NOT NULL,
    "assignedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE account_contacts (
    id text NOT NULL,
    "accountId" text NOT NULL,
    name text NOT NULL,
    email text,
    phone text,
    role text,
    "isPrimary" boolean DEFAULT false NOT NULL,
    "platformIdentifiers" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone
);

CREATE TABLE account_tags (
    "accountId" text NOT NULL,
    "tagId" text NOT NULL
);

CREATE TABLE accounts (
    id text NOT NULL,
    name text NOT NULL,
    email text,
    phone text,
    status "AccountStatus" DEFAULT 'PROSPECT'::"AccountStatus" NOT NULL,
    platforms "Platform"[],
    notes text,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    country character varying(100),
    "lastContactDate" timestamp(3) without time zone,
    "salesChannelId" text,
    source text,
    "estimatedValue" numeric(12,2),
    direction "LeadDirection",
    links jsonb,
    "nextStep" character varying(300),
    "nextStepDueAt" timestamp(3) without time zone,
    "lostNote" text,
    "lostReason" "LostReason",
    "contactedAt" timestamp(3) without time zone,
    "primaryOwnerId" text,
    "excludedFromStats" boolean DEFAULT false NOT NULL,
    "lastActivityAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE active_task_timers (
    id text NOT NULL,
    "taskId" text NOT NULL,
    "userId" text NOT NULL,
    "startedAt" timestamp(3) without time zone NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE activity_logs (
    id text NOT NULL,
    "userId" text,
    action "ActivityAction" NOT NULL,
    "entityType" "EntityType" NOT NULL,
    "entityId" text NOT NULL,
    description text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE agent_run_events (
    id text NOT NULL,
    "runId" text NOT NULL,
    sequence integer NOT NULL,
    kind "AgentRunEventKind" NOT NULL,
    payload jsonb NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE agent_runs (
    id text NOT NULL,
    kind "AgentRunKind" NOT NULL,
    status "AgentRunStatus" DEFAULT 'QUEUED'::"AgentRunStatus" NOT NULL,
    "userId" text NOT NULL,
    "threadId" text NOT NULL,
    "triggerMessageId" text,
    "resultMessageId" text,
    "projectId" text,
    "partialText" text DEFAULT ''::text NOT NULL,
    "answerStartedSequence" integer,
    "lastSequence" integer DEFAULT 0 NOT NULL,
    "codexSessionId" text,
    error character varying(240),
    "startedAt" timestamp(3) without time zone,
    "finishedAt" timestamp(3) without time zone,
    "cancelRequestedAt" timestamp(3) without time zone,
    "heartbeatAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE anniversary_leave_allocations (
    id text NOT NULL,
    "userId" text NOT NULL,
    "periodStart" date NOT NULL,
    type "AttendanceLeaveReason" NOT NULL,
    "totalDays" numeric(5,2) NOT NULL,
    "usedAdjustment" numeric(5,2),
    note text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE asset_assignments (
    id text NOT NULL,
    "assetId" text NOT NULL,
    "userId" text NOT NULL,
    "assignedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "assignedById" text NOT NULL,
    "returnedAt" timestamp(3) without time zone,
    "returnedById" text,
    "assignNote" text,
    "returnNote" text,
    "returnCondition" "AssetCondition",
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE asset_images (
    id text NOT NULL,
    "assetId" text NOT NULL,
    "fileName" text NOT NULL,
    "fileSize" integer NOT NULL,
    "mimeType" text NOT NULL,
    "storageKey" text NOT NULL,
    "storageUrl" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE assets (
    id text NOT NULL,
    name text NOT NULL,
    type text NOT NULL,
    serial text,
    "purchaseDate" timestamp(3) without time zone,
    condition "AssetCondition" DEFAULT 'GOOD'::"AssetCondition" NOT NULL,
    notes text,
    "serviceState" "AssetServiceState" DEFAULT 'NONE'::"AssetServiceState" NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    specifications text
);

CREATE TABLE assistant_messages (
    id text NOT NULL,
    "threadId" text NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    meta jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE assistant_threads (
    id text NOT NULL,
    "userId" text NOT NULL,
    title text,
    "entityType" text,
    "entityId" text,
    "codexSessionId" text,
    "patId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    contexts jsonb DEFAULT '[]'::jsonb NOT NULL,
    "assistantType" "AssistantType" DEFAULT 'USTAAD'::"AssistantType" NOT NULL,
    "projectId" text
);

CREATE TABLE attachment_extraction_audit (
    id text NOT NULL,
    "attachmentId" text NOT NULL,
    event text NOT NULL,
    "actorUserId" text,
    extractor text,
    "extractorVer" text,
    "errorCode" text,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE attachment_extractions (
    "attachmentId" text NOT NULL,
    status "ExtractionStatus" NOT NULL,
    extractor text NOT NULL,
    "extractorVer" text,
    "bundleRoot" text,
    manifest jsonb DEFAULT '{}'::jsonb NOT NULL,
    pages integer,
    "durationSec" integer,
    "wordCount" integer,
    "detectedLang" text,
    "detectedLangConf" double precision,
    "searchExcerpt" text,
    "errorCode" text,
    "errorMessage" text,
    "attemptCount" integer DEFAULT 0 NOT NULL,
    "queuedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "startedAt" timestamp(3) without time zone,
    "extractedAt" timestamp(3) without time zone,
    "cancelledAt" timestamp(3) without time zone,
    search_vector_simple tsvector GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, COALESCE("searchExcerpt", ''::text))) STORED,
    search_vector_english tsvector GENERATED ALWAYS AS (to_tsvector('english'::regconfig, COALESCE("searchExcerpt", ''::text))) STORED,
    "searchBody" text,
    search_vector_body_simple tsvector GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, COALESCE("searchBody", ''::text))) STORED,
    search_vector_body_english tsvector GENERATED ALWAYS AS (to_tsvector('english'::regconfig, COALESCE("searchBody", ''::text))) STORED
);

CREATE TABLE attachments (
    id text NOT NULL,
    "fileName" text NOT NULL,
    "fileSize" integer NOT NULL,
    "mimeType" text NOT NULL,
    "storageKey" text NOT NULL,
    "storageUrl" text,
    "uploadedById" text NOT NULL,
    "messageId" text,
    "projectId" text,
    "accountId" text,
    "deliverableId" text,
    "fileType" "FileType" DEFAULT 'OTHER'::"FileType" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "taskId" text,
    "isPublic" boolean DEFAULT false NOT NULL,
    "publicPasswordHash" text,
    "publicSlug" text,
    "docId" text,
    "parentAttachmentId" text,
    "assistantThreadId" text,
    "assistantMessageId" text,
    "assistantOrigin" "AssistantAttachmentOrigin",
    "assistantFileSize" text,
    "exactFileSize" text,
    "opportunityId" text
);

CREATE TABLE attendance_breaks (
    id text NOT NULL,
    "recordId" text NOT NULL,
    "startedAt" timestamp(3) without time zone NOT NULL,
    "endedAt" timestamp(3) without time zone
);

CREATE TABLE attendance_records (
    id text NOT NULL,
    "userId" text NOT NULL,
    date date NOT NULL,
    status "AttendanceStatus" DEFAULT 'OPEN'::"AttendanceStatus" NOT NULL,
    "checkedInAt" timestamp(3) without time zone,
    "checkedOutAt" timestamp(3) without time zone,
    note text,
    "reminderSentAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "leaveNote" text,
    "leaveReason" "AttendanceLeaveReason",
    "expectedEnd" text,
    "expectedStart" text,
    "graceMinutesApplied" integer,
    "isLate" boolean DEFAULT false NOT NULL,
    "lateMinutes" integer DEFAULT 0 NOT NULL,
    "leaveRequestId" text
);

CREATE TABLE attendance_segments (
    id text NOT NULL,
    "recordId" text NOT NULL,
    location "AttendanceLocation" NOT NULL,
    "startedAt" timestamp(3) without time zone NOT NULL,
    "endedAt" timestamp(3) without time zone
);

CREATE TABLE bench_requests (
    id text NOT NULL,
    "workDayStatusId" text NOT NULL,
    "userId" text NOT NULL,
    date date NOT NULL,
    hours numeric(5,2) NOT NULL,
    reason "BenchReason" NOT NULL,
    note text,
    status "WorkRequestStatus" DEFAULT 'PENDING'::"WorkRequestStatus" NOT NULL,
    "reviewedById" text,
    "reviewedAt" timestamp(3) without time zone,
    "reviewNote" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE blockers (
    id text NOT NULL,
    title text NOT NULL,
    "blockerFrom" text,
    description text,
    status "BlockerStatus" DEFAULT 'PENDING'::"BlockerStatus" NOT NULL,
    "dueDate" timestamp(3) without time zone,
    "assignedToId" text NOT NULL,
    "assignedById" text NOT NULL,
    "projectId" text,
    "accountId" text,
    "resolvedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "deliverableId" text
);

CREATE TABLE calendar_event_assignees (
    id text NOT NULL,
    "calendarEventId" text NOT NULL,
    "userId" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "reminderNotifiedAt" timestamp(3) without time zone
);

CREATE TABLE calendar_events (
    id text NOT NULL,
    title text NOT NULL,
    "startTime" timestamp(3) without time zone NOT NULL,
    "endTime" timestamp(3) without time zone NOT NULL,
    "isAllDay" boolean DEFAULT false NOT NULL,
    type "CalendarEventType" NOT NULL,
    description text,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "sourceMessageId" text
);

CREATE TABLE candidate_resume_extractions (
    id text NOT NULL,
    "candidateId" text NOT NULL,
    "sourceStorageKey" text NOT NULL,
    status "CandidateResumeExtractionStatus" DEFAULT 'PENDING'::"CandidateResumeExtractionStatus" NOT NULL,
    "markdownStorageKey" text,
    extractor text,
    "extractorVer" text,
    "errorCode" text,
    "errorMessage" text,
    "queuedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "startedAt" timestamp(3) without time zone,
    "extractedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE candidate_stage_interviewers (
    id text NOT NULL,
    "candidateId" text NOT NULL,
    "userId" text NOT NULL,
    stage "QuestionInterviewType" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE candidates (
    id text NOT NULL,
    name text NOT NULL,
    email text,
    phone text,
    city text,
    institute text,
    "educationLevel" text,
    "graduationYear" integer,
    "currentPosition" text,
    "currentCompany" text,
    "experienceYears" integer,
    "noticePeriod" text,
    "reasonToSwitch" text,
    "currentSalary" integer,
    "expectedSalary" integer,
    "expectedSalaryPartTime" integer,
    "appliedJobOpeningId" text,
    "resumeStorageKey" text,
    "resumeFileName" text,
    "loomLink" text,
    "hrRemarks" text,
    "interviewerRemarks" text,
    status "CandidateStatus" DEFAULT 'NEW_APPLICANTS'::"CandidateStatus" NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "applicationEmailReceivedAt" timestamp(3) without time zone,
    "applicationEmailSubject" text,
    "applicationMessage" text,
    "resumeFileSize" integer,
    "resumeMimeType" text
);

CREATE TABLE channel_analytics (
    id text NOT NULL,
    "channelId" text NOT NULL,
    date date NOT NULL,
    impressions integer,
    clicks integer,
    conversions integer,
    spend numeric(12,2),
    metadata jsonb,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE client_chat_contacts (
    "clientUserId" text NOT NULL,
    "teamUserId" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE codex_auth_states (
    service "CodexService" NOT NULL,
    status "CodexAuthStatus" DEFAULT 'UNKNOWN'::"CodexAuthStatus" NOT NULL,
    "deviceCode" text,
    "verificationUrl" text,
    "expiresAt" timestamp(3) without time zone,
    error text,
    "encryptedCredential" text,
    "initiatedById" text,
    "authenticatedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE computer_orders (
    id text NOT NULL,
    "userId" text NOT NULL,
    instruction text NOT NULL,
    status "ComputerOrderStatus" DEFAULT 'PENDING'::"ComputerOrderStatus" NOT NULL,
    result text,
    "idempotencyKey" text,
    "sentByClientId" text NOT NULL,
    "claimedAt" timestamp(3) without time zone,
    "completedAt" timestamp(3) without time zone,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE conversation_members (
    id text NOT NULL,
    "conversationId" text NOT NULL,
    "userId" text NOT NULL,
    "addedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "addedById" text NOT NULL
);

CREATE TABLE conversation_reads (
    id text NOT NULL,
    "userId" text NOT NULL,
    "conversationId" text NOT NULL,
    "lastReadAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "lastDeliveredSeq" bigint DEFAULT 0 NOT NULL,
    "lastReadSeq" bigint DEFAULT 0 NOT NULL
);

CREATE TABLE conversations (
    id text NOT NULL,
    type "ConversationType" NOT NULL,
    "accountId" text,
    "projectId" text,
    platform "Platform",
    title text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "salesChannelId" text,
    "accountHandle" text,
    "accountContactId" text,
    "createdById" text,
    "msgSeq" bigint DEFAULT 0 NOT NULL,
    "recordHuddlesByDefault" boolean DEFAULT false NOT NULL,
    "avatarUrl" text
);

CREATE TABLE deliverables (
    id text NOT NULL,
    "projectId" text NOT NULL,
    name text NOT NULL,
    description text,
    status "DeliverableStatus" DEFAULT 'PENDING'::"DeliverableStatus" NOT NULL,
    "startDate" timestamp(3) without time zone,
    "endDate" timestamp(3) without time zone,
    "order" integer DEFAULT 0 NOT NULL,
    "completedAt" timestamp(3) without time zone,
    "assignedToId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "billingType" "BillingType" DEFAULT 'FIXED'::"BillingType" NOT NULL,
    budget numeric(12,2),
    tip numeric(12,2),
    "hourlyRate" numeric(12,2),
    "salesChannelId" text,
    "platformOrderId" text,
    "bookingMonth" timestamp(3) without time zone,
    "orderAcceptedOn" timestamp(3) without time zone,
    "actualDeliveredOn" timestamp(3) without time zone,
    "realDeadline" timestamp(3) without time zone,
    "internalDeadline" timestamp(3) without time zone,
    "revisionCount" integer DEFAULT 0 NOT NULL,
    "orderType" "DeliverableOrderType" DEFAULT 'NEW'::"DeliverableOrderType" NOT NULL,
    "budgetHours" numeric(8,2),
    "clientRating" integer,
    "clientRatingUnavailable" boolean DEFAULT false NOT NULL,
    CONSTRAINT "deliverables_clientRating_check" CHECK ((("clientRating" IS NULL) OR (("clientRating" >= 1) AND ("clientRating" <= 5)))),
    CONSTRAINT "deliverables_clientRating_state_check" CHECK ((NOT (("clientRating" IS NOT NULL) AND ("clientRatingUnavailable" = true))))
);

CREATE TABLE delivery_logs (
    id text NOT NULL,
    "deliverableId" text NOT NULL,
    "deliveredById" text NOT NULL,
    "deliveredAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    notes text
);

CREATE TABLE doc_access_requests (
    id text NOT NULL,
    "docId" text NOT NULL,
    "requesterId" text NOT NULL,
    "messageId" text,
    status "AccessRequestStatus" DEFAULT 'PENDING'::"AccessRequestStatus" NOT NULL,
    "resolvedById" text,
    "resolvedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "deniedByIds" text[] DEFAULT ARRAY[]::text[] NOT NULL
);

CREATE TABLE doc_collaboration_documents (
    "docId" text NOT NULL,
    state bytea NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "pendingHistoryStartedAt" timestamp(3) without time zone,
    "pendingHistoryLastChangedAt" timestamp(3) without time zone,
    "pendingHistoryPrimaryEditorId" text,
    "pendingHistoryContributorIds" text[] DEFAULT ARRAY[]::text[] NOT NULL
);

CREATE TABLE doc_shares (
    id text NOT NULL,
    "docId" text NOT NULL,
    "userId" text NOT NULL,
    permission "DocPermission" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE doc_tag_assignments (
    id text NOT NULL,
    "docId" text NOT NULL,
    "tagId" text NOT NULL
);

CREATE TABLE doc_tag_shares (
    id text NOT NULL,
    "tagId" text NOT NULL,
    "userId" text NOT NULL,
    permission "DocPermission" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE doc_tags (
    id text NOT NULL,
    name text NOT NULL,
    color text,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE doc_views (
    id text NOT NULL,
    "docId" text NOT NULL,
    "userId" text NOT NULL,
    "viewedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE docs (
    id text NOT NULL,
    title text NOT NULL,
    content text DEFAULT ''::text NOT NULL,
    "createdById" text NOT NULL,
    "projectId" text,
    "accountId" text,
    "deliverableId" text,
    "isPublic" boolean DEFAULT false NOT NULL,
    "publicSlug" text,
    "publicPasswordHash" text,
    "isPinned" boolean DEFAULT false NOT NULL,
    "order" integer DEFAULT 0 NOT NULL,
    "lastEditedById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "parentId" text,
    "inheritsSharing" boolean DEFAULT true NOT NULL,
    "searchText" text,
    search_vector_simple tsvector GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, ((COALESCE(title, ''::text) || ' '::text) || COALESCE("searchText", ''::text)))) STORED,
    search_vector_english tsvector GENERATED ALWAYS AS (to_tsvector('english'::regconfig, ((COALESCE(title, ''::text) || ' '::text) || COALESCE("searchText", ''::text)))) STORED
);

CREATE TABLE employee_documents (
    id text NOT NULL,
    "employeeId" text NOT NULL,
    slot text NOT NULL,
    name text NOT NULL,
    "mimeType" text NOT NULL,
    "byteSize" integer NOT NULL,
    content bytea NOT NULL,
    "uploadedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE employee_hr_profiles (
    id text NOT NULL,
    "userId" text NOT NULL,
    "employeeCode" text NOT NULL,
    cnic text,
    ntn text,
    "joiningDate" date,
    department text,
    "employmentType" "EmployeeEmploymentType" DEFAULT 'PERMANENT'::"EmployeeEmploymentType" NOT NULL,
    "employmentStatus" "EmployeeEmploymentStatus" DEFAULT 'ACTIVE'::"EmployeeEmploymentStatus" NOT NULL,
    address text,
    "emergencyContactName" text,
    "emergencyContactPhone" text,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "reportsToId" text
);

CREATE TABLE employee_options (
    kind "EmployeeOptionKind" NOT NULL,
    "normalizedName" text NOT NULL,
    name text NOT NULL,
    active boolean DEFAULT true NOT NULL
);

CREATE TABLE file_shares (
    id text NOT NULL,
    "fileId" text NOT NULL,
    "userId" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE github_connections (
    id text NOT NULL,
    "userId" text NOT NULL,
    "githubUserId" text NOT NULL,
    login text NOT NULL,
    "avatarUrl" text,
    "encryptedAccessToken" text NOT NULL,
    "encryptedRefreshToken" text,
    "accessTokenExpiresAt" timestamp(3) without time zone,
    "refreshTokenExpiresAt" timestamp(3) without time zone,
    status "GitHubConnectionStatus" DEFAULT 'CONNECTED'::"GitHubConnectionStatus" NOT NULL,
    "lastVerifiedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE github_installations (
    id text NOT NULL,
    "githubInstallationId" text NOT NULL,
    "accountId" text NOT NULL,
    "accountLogin" text NOT NULL,
    "accountType" text NOT NULL,
    status "GitHubInstallationStatus" DEFAULT 'ACTIVE'::"GitHubInstallationStatus" NOT NULL,
    "lastWebhookAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE github_oauth_states (
    id text NOT NULL,
    "stateHash" text NOT NULL,
    "userId" text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "consumedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE github_repository_access_audits (
    id text NOT NULL,
    "projectId" text NOT NULL,
    "projectRepositoryId" text NOT NULL,
    "githubRepositoryId" text NOT NULL,
    "actorUserId" text,
    agent text NOT NULL,
    "requestedRef" text NOT NULL,
    "resolvedCommitSha" text,
    "startedAt" timestamp(3) without time zone NOT NULL,
    "durationMs" integer NOT NULL,
    outcome text NOT NULL,
    "errorCategory" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE github_repository_activities (
    id text NOT NULL,
    "githubInstallationId" text NOT NULL,
    "githubRepositoryId" text NOT NULL,
    "repositoryFullName" text NOT NULL,
    ref text NOT NULL,
    "beforeSha" text,
    "afterSha" text NOT NULL,
    "pusherLogin" text,
    "deliveryId" text NOT NULL,
    "pushedAt" timestamp(3) without time zone NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE hiring_email_dismissals (
    id text NOT NULL,
    "microsoftMessageId" text NOT NULL,
    "dismissedById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE hiring_email_imports (
    id text NOT NULL,
    "microsoftMessageId" text NOT NULL,
    "microsoftAttachmentId" text NOT NULL,
    "attachmentFileName" text NOT NULL,
    "candidateId" text NOT NULL,
    "importedById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE hours_sheet_shares (
    id text NOT NULL,
    "grantedById" text NOT NULL,
    "grantedToId" text NOT NULL,
    "subjectUserId" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE huddle_recipients (
    id text NOT NULL,
    "huddleId" text NOT NULL,
    "userId" text NOT NULL,
    status "HuddleRecipientStatus" DEFAULT 'CALLING'::"HuddleRecipientStatus" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "ringingReceiptHash" text
);

CREATE TABLE huddle_sessions (
    id text NOT NULL,
    "huddleId" text NOT NULL,
    "userId" text NOT NULL,
    "joinedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "leftAt" timestamp(3) without time zone
);

CREATE TABLE huddles (
    id text NOT NULL,
    "conversationId" text NOT NULL,
    "startedById" text NOT NULL,
    "livekitRoom" text NOT NULL,
    status "HuddleStatus" DEFAULT 'ACTIVE'::"HuddleStatus" NOT NULL,
    "startedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "endedAt" timestamp(3) without time zone,
    "meetingId" text,
    "recordingEgressId" text,
    "startSideEffectsAttemptedAt" timestamp(3) without time zone,
    "autoRecord" boolean DEFAULT false NOT NULL,
    "callKind" "CallKind" DEFAULT 'AUDIO'::"CallKind" NOT NULL
);

CREATE TABLE import_batches (
    id text NOT NULL,
    "importedById" text NOT NULL,
    platform "Platform" NOT NULL,
    "accountId" text NOT NULL,
    "projectId" text,
    "deliverableId" text,
    "rawContent" text NOT NULL,
    "messageCount" integer DEFAULT 0 NOT NULL,
    "participantMappings" jsonb DEFAULT '{}'::jsonb NOT NULL,
    status "ImportBatchStatus" DEFAULT 'PENDING'::"ImportBatchStatus" NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE interview_question_responses (
    id text NOT NULL,
    "interviewId" text NOT NULL,
    "candidateId" text NOT NULL,
    "questionId" text NOT NULL,
    "questionText" text NOT NULL,
    answer text,
    rating "InterviewResponseRating" DEFAULT 'WRONG'::"InterviewResponseRating" NOT NULL,
    "interviewerNotes" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE interviews (
    id text NOT NULL,
    "candidateId" text NOT NULL,
    "interviewerId" text NOT NULL,
    type "QuestionInterviewType" NOT NULL,
    "scheduledAt" timestamp(3) without time zone NOT NULL,
    "durationMinutes" integer DEFAULT 60 NOT NULL,
    location text,
    "meetingLink" text,
    status "InterviewStatus" DEFAULT 'SCHEDULED'::"InterviewStatus" NOT NULL,
    notes text,
    feedback text,
    rating integer,
    "createdById" text NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE job_openings (
    id text NOT NULL,
    "jobCode" text NOT NULL,
    "positionId" text NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    deadline timestamp(3) without time zone,
    description text,
    requirements text,
    "salaryRange" text,
    status "JobOpeningStatus" DEFAULT 'ACTIVE'::"JobOpeningStatus" NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE leave_allocations (
    id text NOT NULL,
    "userId" text NOT NULL,
    year integer NOT NULL,
    type "AttendanceLeaveReason" NOT NULL,
    "totalDays" numeric(5,2) NOT NULL,
    note text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "usedAdjustment" numeric(5,2)
);

CREATE TABLE leave_deductions (
    id text NOT NULL,
    "userId" text NOT NULL,
    type "AttendanceLeaveReason" NOT NULL,
    days numeric(5,2) NOT NULL,
    date date NOT NULL,
    reason text NOT NULL,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE leave_requests (
    id text NOT NULL,
    "userId" text NOT NULL,
    type "AttendanceLeaveReason",
    kind "LeaveKind" NOT NULL,
    half "LeaveHalf",
    "startDate" date NOT NULL,
    "endDate" date NOT NULL,
    "shortStart" text,
    "shortEnd" text,
    "totalDays" numeric(5,2) NOT NULL,
    "isUnpaid" boolean DEFAULT false NOT NULL,
    reason text NOT NULL,
    status "LeaveStatus" DEFAULT 'PENDING'::"LeaveStatus" NOT NULL,
    "approverId" text,
    "decidedAt" timestamp(3) without time zone,
    "decisionNote" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "managerApprovedAt" timestamp(3) without time zone,
    "managerApprovedById" text,
    "managerDecisionNote" text,
    "managerUserId" text
);

CREATE TABLE mcp_audit_log (
    id text NOT NULL,
    "patId" text,
    "userId" text NOT NULL,
    tool text NOT NULL,
    "argsHash" text NOT NULL,
    ok boolean NOT NULL,
    "errorCode" text,
    "durationMs" integer NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "oauthClientId" text,
    CONSTRAINT mcp_audit_log_one_caller_check CHECK ((("patId" IS NULL) <> ("oauthClientId" IS NULL)))
);

CREATE TABLE meeting_action_items (
    id text NOT NULL,
    "meetingId" text NOT NULL,
    title text NOT NULL,
    "assignedToId" text NOT NULL,
    "taskId" text,
    "isCompleted" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE meeting_attendees (
    id text NOT NULL,
    "meetingId" text NOT NULL,
    "userId" text,
    "accountContactId" text,
    "externalName" text,
    attended boolean DEFAULT true NOT NULL
);

CREATE TABLE meeting_schedule_exceptions (
    id text NOT NULL,
    "scheduleId" text,
    date character varying(10) NOT NULL,
    reason text NOT NULL,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE meeting_schedule_participants (
    id text NOT NULL,
    "scheduleId" text NOT NULL,
    "userId" text NOT NULL
);

CREATE TABLE meeting_schedule_teams (
    id text NOT NULL,
    "scheduleId" text NOT NULL,
    "teamId" text NOT NULL
);

CREATE TABLE meeting_schedules (
    id text NOT NULL,
    title text NOT NULL,
    "meetingType" "MeetingType" NOT NULL,
    "sessionLabel" text,
    "agendaText" text,
    timezone text DEFAULT 'Asia/Karachi'::text NOT NULL,
    "startDate" character varying(10) NOT NULL,
    "endDate" character varying(10),
    "startTimeLocal" character varying(5) NOT NULL,
    "durationMinutes" integer NOT NULL,
    "workingDays" jsonb DEFAULT '[1, 2, 3, 4, 5]'::jsonb NOT NULL,
    "teamId" text,
    "conversationId" text NOT NULL,
    "createdById" text NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone
);

CREATE TABLE meetings (
    id text NOT NULL,
    title text NOT NULL,
    "startTime" timestamp(3) without time zone NOT NULL,
    "endTime" timestamp(3) without time zone NOT NULL,
    platform "MeetingPlatform" NOT NULL,
    "meetingLink" text,
    "recordingLink" text,
    transcript text,
    "keyOutcomes" text,
    "projectId" text,
    "accountId" text,
    "meetingType" "MeetingType" NOT NULL,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "recordingStorageKey" text,
    search_vector_simple tsvector GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, ((COALESCE("keyOutcomes", ''::text) || ' '::text) || COALESCE(transcript, ''::text)))) STORED,
    search_vector_english tsvector GENERATED ALWAYS AS (to_tsvector('english'::regconfig, ((COALESCE("keyOutcomes", ''::text) || ' '::text) || COALESCE(transcript, ''::text)))) STORED,
    "recordingMimeType" text,
    "transcriptStatus" "MeetingTranscriptStatus" DEFAULT 'NONE'::"MeetingTranscriptStatus" NOT NULL,
    "scheduleId" text,
    "scheduleOccurrenceDate" character varying(10),
    "scheduleOccurrenceKey" text,
    "sessionLabel" text,
    "huddleConversationId" text,
    "agendaText" text,
    notes text,
    "actualStartTime" timestamp(3) without time zone,
    "actualEndTime" timestamp(3) without time zone,
    "transcriptError" text
);

CREATE TABLE message_reactions (
    id text NOT NULL,
    "messageId" text NOT NULL,
    "userId" text NOT NULL,
    emoji text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE message_reads (
    id text NOT NULL,
    "messageId" text NOT NULL,
    "userId" text NOT NULL,
    "readAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    rank integer DEFAULT 3 NOT NULL,
    "deliveredAt" timestamp(3) without time zone,
    "updatedSeq" bigint
);

CREATE TABLE messages (
    id text NOT NULL,
    "conversationId" text NOT NULL,
    "senderType" "SenderType" NOT NULL,
    "senderId" text,
    "accountContactId" text,
    "externalSenderName" text,
    content text NOT NULL,
    platform "Platform" NOT NULL,
    "messageType" "MessageType" DEFAULT 'TEXT'::"MessageType" NOT NULL,
    "sentAt" timestamp(3) without time zone NOT NULL,
    "importedAt" timestamp(3) without time zone,
    "importBatchId" text,
    "deliverableId" text,
    "projectId" text,
    "accountId" text,
    "isEdited" boolean DEFAULT false NOT NULL,
    "editedAt" timestamp(3) without time zone,
    "editedById" text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "contentHash" character varying(64),
    "parentMessageId" text,
    "threadReplyCount" integer DEFAULT 0 NOT NULL,
    "lastThreadReplyAt" timestamp(3) without time zone,
    "isPinned" boolean DEFAULT false NOT NULL,
    "pinnedAt" timestamp(3) without time zone,
    "pinnedById" text,
    search_vector_simple tsvector GENERATED ALWAYS AS (to_tsvector('simple'::regconfig, COALESCE(content, ''::text))) STORED,
    search_vector_english tsvector GENERATED ALWAYS AS (to_tsvector('english'::regconfig, COALESCE(content, ''::text))) STORED,
    "clientMessageId" text,
    "serverSeq" bigint,
    "updatedSeq" bigint,
    "alsoSendToMain" boolean DEFAULT false NOT NULL,
    "quotedMessageId" text
);

CREATE TABLE notifications (
    id text NOT NULL,
    "userId" text NOT NULL,
    type "NotificationType" NOT NULL,
    title text DEFAULT ''::text NOT NULL,
    body text DEFAULT ''::text NOT NULL,
    "isRead" boolean DEFAULT false NOT NULL,
    "entityType" "EntityType",
    "entityId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "messageId" text,
    "conversationId" text,
    "projectId" text,
    "parentMessageId" text,
    "socketEmittedAt" timestamp(3) without time zone,
    "pushDeliveryStartedAt" timestamp(3) without time zone,
    "pushLastAttemptAt" timestamp(3) without time zone,
    "pushSentAt" timestamp(3) without time zone,
    "pushAttemptCount" integer DEFAULT 0 NOT NULL,
    "pushError" text
);

CREATE TABLE oauth_access_tokens (
    id text NOT NULL,
    "tokenHash" text NOT NULL,
    "clientId" text NOT NULL,
    "userId" text NOT NULL,
    scopes text[],
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "revokedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "refreshTokenId" text
);

CREATE TABLE oauth_authorization_codes (
    id text NOT NULL,
    code text NOT NULL,
    "clientId" text NOT NULL,
    "userId" text NOT NULL,
    scopes text[],
    "redirectUri" text NOT NULL,
    "codeChallenge" text NOT NULL,
    "codeChallengeMethod" text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "consumedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE oauth_clients (
    id text NOT NULL,
    "clientId" text NOT NULL,
    "clientSecretHash" text,
    "clientName" text NOT NULL,
    "redirectUris" text[],
    scopes text[],
    "tokenEndpointAuthMethod" text DEFAULT 'none'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    metadata jsonb
);

CREATE TABLE oauth_refresh_tokens (
    id text NOT NULL,
    "tokenHash" text NOT NULL,
    "clientId" text NOT NULL,
    "userId" text NOT NULL,
    scopes text[],
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "revokedAt" timestamp(3) without time zone,
    "rotatedToId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE opportunities (
    id text NOT NULL,
    title text NOT NULL,
    description text NOT NULL,
    budget numeric(12,2),
    "budgetType" text,
    "budgetRaw" text,
    "deliveryDays" integer,
    "techStack" text[],
    "responseCount" integer,
    "references" text[],
    "additionalInfo" text,
    platform "Platform",
    "conversationId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "sourceMessageId" text,
    category text,
    duration text,
    metadata jsonb,
    "postedAt" timestamp(3) without time zone,
    "sourceUrl" text,
    status "OpportunityStatus" DEFAULT 'PURSUING'::"OpportunityStatus" NOT NULL,
    subcategory text,
    "accountId" text,
    "accountContactId" text,
    "assignedToId" text,
    "lostNote" text,
    "lostReason" "LostReason",
    type "OpportunityType" DEFAULT 'JOB'::"OpportunityType" NOT NULL,
    "salesChannelId" text
);

CREATE TABLE opportunity_comment_reactions (
    id text NOT NULL,
    "commentId" text NOT NULL,
    "userId" text NOT NULL,
    emoji text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE opportunity_comments (
    id text NOT NULL,
    "opportunityId" text NOT NULL,
    "authorId" text NOT NULL,
    content text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone
);

CREATE TABLE password_reset_tokens (
    id text NOT NULL,
    "userId" text NOT NULL,
    "tokenHash" text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "usedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE holidays (
    id text NOT NULL,
    name text NOT NULL,
    date date NOT NULL,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    days double precision DEFAULT 1 NOT NULL,
    "userIds" text[] DEFAULT ARRAY[]::text[],
    CONSTRAINT holidays_days_check CHECK ((days = ANY (ARRAY[(0.5)::double precision, (1)::double precision])))
);

CREATE TABLE personal_access_tokens (
    id text NOT NULL,
    "userId" text NOT NULL,
    name text NOT NULL,
    prefix text NOT NULL,
    "tokenHash" text NOT NULL,
    scopes text[],
    "lastUsedAt" timestamp(3) without time zone,
    "lastUsedIp" text,
    "expiresAt" timestamp(3) without time zone,
    "revokedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE platform_handles (
    id text NOT NULL,
    platform "Platform" NOT NULL,
    handle text NOT NULL,
    "userId" text,
    "accountContactId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "proTier" text
);

CREATE TABLE portfolio_assets (
    id text NOT NULL,
    "portfolioId" text NOT NULL,
    "attachmentId" text NOT NULL,
    role "PortfolioAssetRole" NOT NULL,
    "checksumSha256" character varying(64) NOT NULL,
    "altText" character varying(500),
    "sourceCmsMediaId" text,
    "sourceUrl" text,
    "syncedContentAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "position" integer DEFAULT 0 NOT NULL
);

CREATE TABLE portfolio_claims (
    id text NOT NULL,
    "portfolioId" text NOT NULL,
    claim text NOT NULL,
    "evidenceNote" text,
    "position" integer NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE portfolio_entries (
    id text NOT NULL,
    "sourceCmsId" text,
    title character varying(200) NOT NULL,
    slug character varying(200) NOT NULL,
    summary text NOT NULL,
    challenge text DEFAULT ''::text NOT NULL,
    solution text DEFAULT ''::text NOT NULL,
    outcomes text DEFAULT ''::text NOT NULL,
    narrative text DEFAULT ''::text NOT NULL,
    status "PortfolioStatus" DEFAULT 'DRAFT'::"PortfolioStatus" NOT NULL,
    "scheduledAt" timestamp(3) without time zone,
    "publishedAt" timestamp(3) without time zone,
    "displayOrder" integer DEFAULT 0 NOT NULL,
    "accountId" text,
    "projectId" text,
    "createdById" text NOT NULL,
    "updatedById" text NOT NULL,
    "publishedById" text,
    "contentUpdatedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "fiverrPortfolioUrl" character varying(2048),
    "upworkPortfolioUrl" character varying(2048),
    "accentColor" character varying(7),
    "anonymousName" character varying(200) DEFAULT ''::character varying NOT NULL,
    "caseStudy" jsonb,
    "heroBg" character varying(7),
    "shareToken" character varying(64) DEFAULT replace((gen_random_uuid())::text, '-'::text, ''::text) NOT NULL,
    tagline text DEFAULT ''::text NOT NULL,
    visibility "PortfolioVisibility" DEFAULT 'ANONYMOUS'::"PortfolioVisibility" NOT NULL,
    featured boolean DEFAULT false NOT NULL,
    "liveUrl" character varying(2048),
    "appStoreUrl" character varying(2048),
    "playStoreUrl" character varying(2048)
);

CREATE TABLE portfolio_entry_terms (
    "portfolioId" text NOT NULL,
    "termId" text NOT NULL,
    "position" integer NOT NULL
);

CREATE TABLE portfolio_migration_items (
    id text NOT NULL,
    "runId" text NOT NULL,
    "sourceKey" text NOT NULL,
    kind character varying(40) NOT NULL,
    status character varying(40) NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    checksum character varying(64),
    "errorCode" character varying(100),
    "errorMessage" text,
    "completedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE portfolio_migration_runs (
    id text NOT NULL,
    "manifestHash" character varying(64) NOT NULL,
    mode character varying(40) NOT NULL,
    status character varying(40) NOT NULL,
    summary jsonb DEFAULT '{}'::jsonb NOT NULL,
    "startedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "completedAt" timestamp(3) without time zone,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE portfolio_terms (
    id text NOT NULL,
    kind "PortfolioTermKind" NOT NULL,
    name character varying(100) NOT NULL,
    "normalizedName" character varying(100) NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE positions (
    id text NOT NULL,
    title text NOT NULL,
    description text,
    department text,
    location text,
    status "PositionStatus" DEFAULT 'ACTIVE'::"PositionStatus" NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE project_credential_shares (
    id text NOT NULL,
    "credentialId" text NOT NULL,
    "userId" text NOT NULL,
    level "ShareLevel" NOT NULL,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE project_credentials (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "projectId" text,
    label text NOT NULL,
    type "CredentialType" NOT NULL,
    value jsonb NOT NULL,
    source text,
    "extractedFromMessageId" text,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "environmentId" text,
    restricted boolean DEFAULT false NOT NULL
);

CREATE TABLE project_members (
    id text NOT NULL,
    "projectId" text NOT NULL,
    "userId" text NOT NULL,
    role "ProjectMemberRole" NOT NULL,
    "assignedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "assignedById" text NOT NULL
);

CREATE TABLE project_repositories (
    id text NOT NULL,
    "projectId" text NOT NULL,
    "githubInstallationId" text NOT NULL,
    "githubRepositoryId" text NOT NULL,
    owner text NOT NULL,
    name text NOT NULL,
    "fullName" text NOT NULL,
    visibility text NOT NULL,
    "githubDefaultBranch" text NOT NULL,
    "configuredBranch" text NOT NULL,
    status "ProjectRepositoryStatus" DEFAULT 'ACTIVE'::"ProjectRepositoryStatus" NOT NULL,
    "lastAccessedAt" timestamp(3) without time zone,
    "lastCommitSha" text,
    "linkedById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE projects (
    id text NOT NULL,
    name text NOT NULL,
    "accountId" text NOT NULL,
    status "ProjectStatus" DEFAULT 'PENDING'::"ProjectStatus" NOT NULL,
    description text,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "avatarUrl" text
);

CREATE TABLE push_subscriptions (
    id text NOT NULL,
    "userId" text NOT NULL,
    endpoint text NOT NULL,
    p256dh text,
    auth text,
    "userAgent" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "lastUsedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE questions (
    id text NOT NULL,
    "questionText" text NOT NULL,
    "idealAnswer" text,
    category "QuestionCategory" NOT NULL,
    "interviewType" "QuestionInterviewType" NOT NULL,
    tags text[],
    "isActive" boolean DEFAULT true NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE revoked_refresh_tokens (
    id text NOT NULL,
    "tokenHash" text NOT NULL,
    "userId" text NOT NULL,
    "revokedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE rich_text_revision_contributors (
    "revisionId" text NOT NULL,
    "userId" text NOT NULL
);

CREATE TABLE rich_text_revisions (
    id text NOT NULL,
    "docId" text,
    "taskId" text,
    title text,
    content text NOT NULL,
    "contentHash" character varying(64) NOT NULL,
    trigger "RichTextRevisionTrigger" NOT NULL,
    "primaryEditorId" text,
    "restoredFromId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT rich_text_revisions_exactly_one_parent CHECK ((num_nonnulls("docId", "taskId") = 1))
);

CREATE TABLE sales_channels (
    id text NOT NULL,
    name text NOT NULL,
    type "SalesChannelType" NOT NULL,
    platform "Platform" NOT NULL,
    url text,
    status "SalesChannelStatus" DEFAULT 'ACTIVE'::"SalesChannelStatus" NOT NULL,
    "ownerId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "accountId" text,
    "createdById" text,
    "imageUrl" text,
    "isPromoted" boolean DEFAULT false NOT NULL
);

CREATE TABLE shifts (
    id text NOT NULL,
    name text NOT NULL,
    "startTime" text NOT NULL,
    "endTime" text NOT NULL,
    "graceMinutes" integer DEFAULT 20 NOT NULL,
    "workingDays" integer[] DEFAULT ARRAY[1, 2, 3, 4, 5],
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE tags (
    id text NOT NULL,
    name text NOT NULL,
    color text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE task_checklist_items (
    id text NOT NULL,
    "taskId" text NOT NULL,
    title text NOT NULL,
    "isCompleted" boolean DEFAULT false NOT NULL,
    "order" integer NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE task_collaboration_documents (
    "taskId" text NOT NULL,
    state bytea NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "pendingHistoryStartedAt" timestamp(3) without time zone,
    "pendingHistoryLastChangedAt" timestamp(3) without time zone,
    "pendingHistoryPrimaryEditorId" text,
    "pendingHistoryContributorIds" text[] DEFAULT ARRAY[]::text[] NOT NULL
);

CREATE TABLE task_comment_reactions (
    id text NOT NULL,
    "commentId" text NOT NULL,
    "userId" text NOT NULL,
    emoji text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE task_comments (
    id text NOT NULL,
    "taskId" text NOT NULL,
    "authorId" text NOT NULL,
    content text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL
);

CREATE TABLE task_tags (
    "taskId" text NOT NULL,
    "tagId" text NOT NULL
);

CREATE TABLE tasks (
    id text NOT NULL,
    title text NOT NULL,
    description text,
    status "TaskStatus" DEFAULT 'TODO'::"TaskStatus" NOT NULL,
    priority "TaskPriority" DEFAULT 'MEDIUM'::"TaskPriority" NOT NULL,
    "dueDate" timestamp(3) without time zone,
    "isRecurring" boolean DEFAULT false NOT NULL,
    "recurringInterval" "RecurringInterval",
    "assignedToId" text NOT NULL,
    "assignedById" text NOT NULL,
    "projectId" text,
    "accountId" text,
    "completedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "deliverableId" text,
    "demoRecordingUrl" text,
    "releaseNotes" text,
    "startDate" timestamp(3) without time zone,
    "timeEstimate" numeric(5,2),
    type "TaskType" DEFAULT 'TASK'::"TaskType" NOT NULL,
    "stepsToReproduce" text,
    "reproduceEvidenceUrl" text,
    "rootCause" text,
    "howItIsFixed" text,
    "fixedEvidenceUrl" text
);

CREATE TABLE team_members (
    id text NOT NULL,
    "teamId" text NOT NULL,
    "userId" text NOT NULL
);

CREATE TABLE teams (
    id text NOT NULL,
    name text NOT NULL,
    "teamLeadId" text NOT NULL,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone
);

CREATE TABLE teams_chat_sources (
    "chatId" text NOT NULL,
    "connectionId" text NOT NULL
);

CREATE TABLE teams_chats (
    id text NOT NULL,
    "externalId" text NOT NULL,
    title text NOT NULL,
    "webUrl" text,
    "accountId" text,
    "projectId" text,
    "lastSyncedAt" timestamp(3) without time zone,
    watermark timestamp(3) without time zone,
    "scanStartedAt" timestamp(3) without time zone,
    "nextLink" text,
    "historyComplete" boolean DEFAULT false NOT NULL,
    "leaseId" text,
    "leaseUntil" timestamp(3) without time zone,
    error text,
    "lastAttemptAt" timestamp(3) without time zone
);

CREATE TABLE teams_connections (
    id text NOT NULL,
    "userId" text NOT NULL,
    "microsoftUserId" text NOT NULL,
    "displayName" text NOT NULL,
    "encryptedAccessToken" text NOT NULL,
    "encryptedRefreshToken" text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    error text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE teams_messages (
    id text NOT NULL,
    "chatId" text NOT NULL,
    "externalId" text NOT NULL,
    author text NOT NULL,
    body text NOT NULL,
    "sentAt" timestamp(3) without time zone NOT NULL,
    deleted boolean DEFAULT false NOT NULL,
    "hasAttachments" boolean DEFAULT false NOT NULL
);

CREATE TABLE teams_oauth_states (
    id text NOT NULL,
    "userId" text NOT NULL,
    verifier text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    claimed boolean DEFAULT false NOT NULL
);

CREATE TABLE thread_reads (
    id text NOT NULL,
    "userId" text NOT NULL,
    "parentMessageId" text NOT NULL,
    "lastReadAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE time_entries (
    id text NOT NULL,
    "deliverableId" text,
    "userId" text NOT NULL,
    hours numeric(5,2) NOT NULL,
    date date NOT NULL,
    description text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "projectId" text,
    "taskId" text
);

CREATE TABLE user_invites (
    id text NOT NULL,
    email text NOT NULL,
    role "UserRole" NOT NULL,
    "tokenHash" text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    status "InviteStatus" DEFAULT 'PENDING'::"InviteStatus" NOT NULL,
    "invitedById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "accountId" text,
    "projectIds" jsonb
);

CREATE TABLE user_pinned_conversations (
    id text NOT NULL,
    "userId" text NOT NULL,
    "conversationId" text NOT NULL,
    "pinnedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE user_view_preferences (
    id text NOT NULL,
    "userId" text NOT NULL,
    "viewKey" character varying(80) NOT NULL,
    config jsonb NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

CREATE TABLE users (
    id text NOT NULL,
    email text NOT NULL,
    "passwordHash" text NOT NULL,
    "firstName" text NOT NULL,
    "lastName" text NOT NULL,
    "avatarUrl" text,
    role "UserRole" NOT NULL,
    status "UserStatus" DEFAULT 'ACTIVE'::"UserStatus" NOT NULL,
    timezone text DEFAULT 'UTC+5'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    phone text,
    designation text,
    "hideFinance" boolean DEFAULT false NOT NULL,
    "shiftId" text,
    "accountId" text,
    "teamLeadId" text,
    "attendanceTracked" boolean DEFAULT true NOT NULL
);

CREATE TABLE vault_environment_shares (
    id text NOT NULL,
    "environmentId" text NOT NULL,
    "userId" text NOT NULL,
    level "ShareLevel" NOT NULL,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE vault_environments (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "projectId" text,
    name text NOT NULL,
    kind "EnvKind" DEFAULT 'OTHER'::"EnvKind" NOT NULL,
    description text,
    "shareWithAllMembers" boolean DEFAULT false NOT NULL,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "deletedAt" timestamp(3) without time zone
);

CREATE TABLE work_day_audit_events (
    id text NOT NULL,
    "workDayStatusId" text NOT NULL,
    "actorUserId" text,
    type "WorkAuditEventType" NOT NULL,
    metadata jsonb,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE work_day_statuses (
    id text NOT NULL,
    "userId" text NOT NULL,
    date date NOT NULL,
    "expectedHours" numeric(5,2) NOT NULL,
    "approvedWorkHours" numeric(5,2) DEFAULT 0 NOT NULL,
    "approvedBenchHours" numeric(5,2) DEFAULT 0 NOT NULL,
    "approvedLeaveHours" numeric(5,2) DEFAULT 0 NOT NULL,
    "missingHours" numeric(5,2) DEFAULT 0 NOT NULL,
    status "WorkDayStatusState" DEFAULT 'MISSING'::"WorkDayStatusState" NOT NULL,
    "reviewStatus" "WorkReviewStatus" DEFAULT 'PENDING'::"WorkReviewStatus" NOT NULL,
    "teamLeadId" text,
    "reviewedById" text,
    "reviewedAt" timestamp(3) without time zone,
    "escalatedAt" timestamp(3) without time zone,
    "overrideById" text,
    "overrideReason" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);

ALTER TABLE ONLY "ExternalMeetingRecording"
    ADD CONSTRAINT "ExternalMeetingRecording_pkey" PRIMARY KEY (id);

ALTER TABLE ONLY account_assignments
    ADD CONSTRAINT account_assignments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY account_contacts
    ADD CONSTRAINT account_contacts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY account_tags
    ADD CONSTRAINT account_tags_pkey PRIMARY KEY ("accountId", "tagId");

ALTER TABLE ONLY accounts
    ADD CONSTRAINT accounts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY active_task_timers
    ADD CONSTRAINT active_task_timers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY activity_logs
    ADD CONSTRAINT activity_logs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY agent_run_events
    ADD CONSTRAINT agent_run_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY agent_runs
    ADD CONSTRAINT agent_runs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY anniversary_leave_allocations
    ADD CONSTRAINT anniversary_leave_allocations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY asset_assignments
    ADD CONSTRAINT asset_assignments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY asset_images
    ADD CONSTRAINT asset_images_pkey PRIMARY KEY (id);

ALTER TABLE ONLY assets
    ADD CONSTRAINT assets_pkey PRIMARY KEY (id);

ALTER TABLE ONLY assistant_messages
    ADD CONSTRAINT assistant_messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY assistant_threads
    ADD CONSTRAINT assistant_threads_pkey PRIMARY KEY (id);

ALTER TABLE ONLY attachment_extraction_audit
    ADD CONSTRAINT attachment_extraction_audit_pkey PRIMARY KEY (id);

ALTER TABLE ONLY attachment_extractions
    ADD CONSTRAINT attachment_extractions_pkey PRIMARY KEY ("attachmentId");

ALTER TABLE ONLY attachments
    ADD CONSTRAINT attachments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY attendance_breaks
    ADD CONSTRAINT attendance_breaks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY attendance_records
    ADD CONSTRAINT attendance_records_pkey PRIMARY KEY (id);

ALTER TABLE ONLY attendance_segments
    ADD CONSTRAINT attendance_segments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY bench_requests
    ADD CONSTRAINT bench_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY blockers
    ADD CONSTRAINT blockers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY calendar_event_assignees
    ADD CONSTRAINT calendar_event_assignees_pkey PRIMARY KEY (id);

ALTER TABLE ONLY calendar_events
    ADD CONSTRAINT calendar_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY candidate_resume_extractions
    ADD CONSTRAINT candidate_resume_extractions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY candidate_stage_interviewers
    ADD CONSTRAINT candidate_stage_interviewers_pkey PRIMARY KEY (id);

ALTER TABLE ONLY candidates
    ADD CONSTRAINT candidates_pkey PRIMARY KEY (id);

ALTER TABLE ONLY channel_analytics
    ADD CONSTRAINT channel_analytics_pkey PRIMARY KEY (id);

ALTER TABLE ONLY client_chat_contacts
    ADD CONSTRAINT client_chat_contacts_pkey PRIMARY KEY ("clientUserId", "teamUserId");

ALTER TABLE ONLY codex_auth_states
    ADD CONSTRAINT codex_auth_states_pkey PRIMARY KEY (service);

ALTER TABLE ONLY computer_orders
    ADD CONSTRAINT computer_orders_pkey PRIMARY KEY (id);

ALTER TABLE ONLY conversation_members
    ADD CONSTRAINT conversation_members_pkey PRIMARY KEY (id);

ALTER TABLE ONLY conversation_reads
    ADD CONSTRAINT conversation_reads_pkey PRIMARY KEY (id);

ALTER TABLE ONLY conversations
    ADD CONSTRAINT conversations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY deliverables
    ADD CONSTRAINT deliverables_pkey PRIMARY KEY (id);

ALTER TABLE ONLY delivery_logs
    ADD CONSTRAINT delivery_logs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY doc_access_requests
    ADD CONSTRAINT doc_access_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY doc_collaboration_documents
    ADD CONSTRAINT doc_collaboration_documents_pkey PRIMARY KEY ("docId");

ALTER TABLE ONLY doc_shares
    ADD CONSTRAINT doc_shares_pkey PRIMARY KEY (id);

ALTER TABLE ONLY doc_tag_assignments
    ADD CONSTRAINT doc_tag_assignments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY doc_tag_shares
    ADD CONSTRAINT doc_tag_shares_pkey PRIMARY KEY (id);

ALTER TABLE ONLY doc_tags
    ADD CONSTRAINT doc_tags_pkey PRIMARY KEY (id);

ALTER TABLE ONLY doc_views
    ADD CONSTRAINT doc_views_pkey PRIMARY KEY (id);

ALTER TABLE ONLY docs
    ADD CONSTRAINT docs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY employee_documents
    ADD CONSTRAINT employee_documents_pkey PRIMARY KEY (id);

ALTER TABLE ONLY employee_hr_profiles
    ADD CONSTRAINT employee_hr_profiles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY employee_options
    ADD CONSTRAINT employee_options_pkey PRIMARY KEY (kind, "normalizedName");

ALTER TABLE ONLY file_shares
    ADD CONSTRAINT file_shares_pkey PRIMARY KEY (id);

ALTER TABLE ONLY github_connections
    ADD CONSTRAINT github_connections_pkey PRIMARY KEY (id);

ALTER TABLE ONLY github_installations
    ADD CONSTRAINT github_installations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY github_oauth_states
    ADD CONSTRAINT github_oauth_states_pkey PRIMARY KEY (id);

ALTER TABLE ONLY github_repository_access_audits
    ADD CONSTRAINT github_repository_access_audits_pkey PRIMARY KEY (id);

ALTER TABLE ONLY github_repository_activities
    ADD CONSTRAINT github_repository_activities_pkey PRIMARY KEY (id);

ALTER TABLE ONLY hiring_email_dismissals
    ADD CONSTRAINT hiring_email_dismissals_pkey PRIMARY KEY (id);

ALTER TABLE ONLY hiring_email_imports
    ADD CONSTRAINT hiring_email_imports_pkey PRIMARY KEY (id);

ALTER TABLE ONLY hours_sheet_shares
    ADD CONSTRAINT hours_sheet_shares_pkey PRIMARY KEY (id);

ALTER TABLE ONLY huddle_recipients
    ADD CONSTRAINT huddle_recipients_pkey PRIMARY KEY (id);

ALTER TABLE ONLY huddle_sessions
    ADD CONSTRAINT huddle_sessions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY huddles
    ADD CONSTRAINT huddles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY import_batches
    ADD CONSTRAINT import_batches_pkey PRIMARY KEY (id);

ALTER TABLE ONLY interview_question_responses
    ADD CONSTRAINT interview_question_responses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY interviews
    ADD CONSTRAINT interviews_pkey PRIMARY KEY (id);

ALTER TABLE ONLY job_openings
    ADD CONSTRAINT job_openings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY leave_allocations
    ADD CONSTRAINT leave_allocations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY leave_deductions
    ADD CONSTRAINT leave_deductions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY leave_requests
    ADD CONSTRAINT leave_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY mcp_audit_log
    ADD CONSTRAINT mcp_audit_log_pkey PRIMARY KEY (id);

ALTER TABLE ONLY meeting_action_items
    ADD CONSTRAINT meeting_action_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY meeting_attendees
    ADD CONSTRAINT meeting_attendees_pkey PRIMARY KEY (id);

ALTER TABLE ONLY meeting_schedule_exceptions
    ADD CONSTRAINT meeting_schedule_exceptions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY meeting_schedule_participants
    ADD CONSTRAINT meeting_schedule_participants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY meeting_schedule_teams
    ADD CONSTRAINT meeting_schedule_teams_pkey PRIMARY KEY (id);

ALTER TABLE ONLY meeting_schedules
    ADD CONSTRAINT meeting_schedules_pkey PRIMARY KEY (id);

ALTER TABLE ONLY meetings
    ADD CONSTRAINT meetings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY message_reactions
    ADD CONSTRAINT message_reactions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY message_reads
    ADD CONSTRAINT message_reads_pkey PRIMARY KEY (id);

ALTER TABLE ONLY messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY oauth_access_tokens
    ADD CONSTRAINT oauth_access_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY oauth_authorization_codes
    ADD CONSTRAINT oauth_authorization_codes_pkey PRIMARY KEY (id);

ALTER TABLE ONLY oauth_clients
    ADD CONSTRAINT oauth_clients_pkey PRIMARY KEY (id);

ALTER TABLE ONLY oauth_refresh_tokens
    ADD CONSTRAINT oauth_refresh_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY opportunities
    ADD CONSTRAINT opportunities_pkey PRIMARY KEY (id);

ALTER TABLE ONLY opportunity_comment_reactions
    ADD CONSTRAINT opportunity_comment_reactions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY opportunity_comments
    ADD CONSTRAINT opportunity_comments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY holidays
    ADD CONSTRAINT holidays_pkey PRIMARY KEY (id);

ALTER TABLE ONLY personal_access_tokens
    ADD CONSTRAINT personal_access_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY platform_handles
    ADD CONSTRAINT platform_handles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY portfolio_assets
    ADD CONSTRAINT portfolio_assets_pkey PRIMARY KEY (id);

ALTER TABLE ONLY portfolio_claims
    ADD CONSTRAINT portfolio_claims_pkey PRIMARY KEY (id);

ALTER TABLE ONLY portfolio_entries
    ADD CONSTRAINT portfolio_entries_pkey PRIMARY KEY (id);

ALTER TABLE ONLY portfolio_entry_terms
    ADD CONSTRAINT portfolio_entry_terms_pkey PRIMARY KEY ("portfolioId", "termId");

ALTER TABLE ONLY portfolio_migration_items
    ADD CONSTRAINT portfolio_migration_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY portfolio_migration_runs
    ADD CONSTRAINT portfolio_migration_runs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY portfolio_terms
    ADD CONSTRAINT portfolio_terms_pkey PRIMARY KEY (id);

ALTER TABLE ONLY positions
    ADD CONSTRAINT positions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY project_credential_shares
    ADD CONSTRAINT project_credential_shares_pkey PRIMARY KEY (id);

ALTER TABLE ONLY project_credentials
    ADD CONSTRAINT project_credentials_pkey PRIMARY KEY (id);

ALTER TABLE ONLY project_members
    ADD CONSTRAINT project_members_pkey PRIMARY KEY (id);

ALTER TABLE ONLY project_repositories
    ADD CONSTRAINT project_repositories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY projects
    ADD CONSTRAINT projects_pkey PRIMARY KEY (id);

ALTER TABLE ONLY push_subscriptions
    ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY questions
    ADD CONSTRAINT questions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY revoked_refresh_tokens
    ADD CONSTRAINT revoked_refresh_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY rich_text_revision_contributors
    ADD CONSTRAINT rich_text_revision_contributors_pkey PRIMARY KEY ("revisionId", "userId");

ALTER TABLE ONLY rich_text_revisions
    ADD CONSTRAINT rich_text_revisions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY sales_channels
    ADD CONSTRAINT sales_channels_pkey PRIMARY KEY (id);

ALTER TABLE ONLY shifts
    ADD CONSTRAINT shifts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY tags
    ADD CONSTRAINT tags_pkey PRIMARY KEY (id);

ALTER TABLE ONLY task_checklist_items
    ADD CONSTRAINT task_checklist_items_pkey PRIMARY KEY (id);

ALTER TABLE ONLY task_collaboration_documents
    ADD CONSTRAINT task_collaboration_documents_pkey PRIMARY KEY ("taskId");

ALTER TABLE ONLY task_comment_reactions
    ADD CONSTRAINT task_comment_reactions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY task_comments
    ADD CONSTRAINT task_comments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY task_tags
    ADD CONSTRAINT task_tags_pkey PRIMARY KEY ("taskId", "tagId");

ALTER TABLE ONLY tasks
    ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);

ALTER TABLE ONLY team_members
    ADD CONSTRAINT team_members_pkey PRIMARY KEY (id);

ALTER TABLE ONLY teams_chat_sources
    ADD CONSTRAINT teams_chat_sources_pkey PRIMARY KEY ("chatId", "connectionId");

ALTER TABLE ONLY teams_chats
    ADD CONSTRAINT teams_chats_pkey PRIMARY KEY (id);

ALTER TABLE ONLY teams_connections
    ADD CONSTRAINT teams_connections_pkey PRIMARY KEY (id);

ALTER TABLE ONLY teams_messages
    ADD CONSTRAINT teams_messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY teams_oauth_states
    ADD CONSTRAINT teams_oauth_states_pkey PRIMARY KEY (id);

ALTER TABLE ONLY teams
    ADD CONSTRAINT teams_pkey PRIMARY KEY (id);

ALTER TABLE ONLY thread_reads
    ADD CONSTRAINT thread_reads_pkey PRIMARY KEY (id);

ALTER TABLE ONLY time_entries
    ADD CONSTRAINT time_entries_pkey PRIMARY KEY (id);

ALTER TABLE ONLY user_invites
    ADD CONSTRAINT user_invites_pkey PRIMARY KEY (id);

ALTER TABLE ONLY user_pinned_conversations
    ADD CONSTRAINT user_pinned_conversations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY user_view_preferences
    ADD CONSTRAINT user_view_preferences_pkey PRIMARY KEY (id);

ALTER TABLE ONLY users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

ALTER TABLE ONLY vault_environment_shares
    ADD CONSTRAINT vault_environment_shares_pkey PRIMARY KEY (id);

ALTER TABLE ONLY vault_environments
    ADD CONSTRAINT vault_environments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY work_day_audit_events
    ADD CONSTRAINT work_day_audit_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY work_day_statuses
    ADD CONSTRAINT work_day_statuses_pkey PRIMARY KEY (id);

CREATE UNIQUE INDEX "ExternalMeetingRecording_botId_key" ON "ExternalMeetingRecording" USING btree ("botId");

CREATE UNIQUE INDEX "ExternalMeetingRecording_meetingId_key" ON "ExternalMeetingRecording" USING btree ("meetingId");

CREATE INDEX "ExternalMeetingRecording_state_leaseUntil_idx" ON "ExternalMeetingRecording" USING btree (state, "leaseUntil");

CREATE UNIQUE INDEX "account_assignments_accountId_userId_key" ON account_assignments USING btree ("accountId", "userId");

CREATE INDEX "accounts_lastActivityAt_idx" ON accounts USING btree ("lastActivityAt" DESC);

CREATE INDEX "accounts_primaryOwnerId_idx" ON accounts USING btree ("primaryOwnerId");

CREATE INDEX "accounts_status_deletedAt_idx" ON accounts USING btree (status, "deletedAt");

CREATE INDEX "active_task_timers_startedAt_idx" ON active_task_timers USING btree ("startedAt");

CREATE INDEX "active_task_timers_taskId_idx" ON active_task_timers USING btree ("taskId");

CREATE UNIQUE INDEX "active_task_timers_userId_key" ON active_task_timers USING btree ("userId");

CREATE INDEX "activity_logs_entityType_entityId_createdAt_idx" ON activity_logs USING btree ("entityType", "entityId", "createdAt" DESC);

CREATE INDEX "activity_logs_userId_createdAt_idx" ON activity_logs USING btree ("userId", "createdAt" DESC);

CREATE INDEX "agent_run_events_runId_createdAt_idx" ON agent_run_events USING btree ("runId", "createdAt");

CREATE UNIQUE INDEX "agent_run_events_runId_sequence_key" ON agent_run_events USING btree ("runId", sequence);

CREATE UNIQUE INDEX agent_runs_one_active_per_thread ON agent_runs USING btree ("threadId") WHERE (status = ANY (ARRAY['QUEUED'::"AgentRunStatus", 'RUNNING'::"AgentRunStatus", 'CANCEL_REQUESTED'::"AgentRunStatus"]));

CREATE INDEX "agent_runs_resultMessageId_idx" ON agent_runs USING btree ("resultMessageId");

CREATE INDEX "agent_runs_status_heartbeatAt_idx" ON agent_runs USING btree (status, "heartbeatAt");

CREATE INDEX "agent_runs_threadId_createdAt_idx" ON agent_runs USING btree ("threadId", "createdAt");

CREATE INDEX "agent_runs_triggerMessageId_idx" ON agent_runs USING btree ("triggerMessageId");

CREATE INDEX "agent_runs_userId_status_idx" ON agent_runs USING btree ("userId", status);

CREATE UNIQUE INDEX "anniversary_leave_allocations_userId_periodStart_type_key" ON anniversary_leave_allocations USING btree ("userId", "periodStart", type);

CREATE INDEX "asset_assignments_assetId_idx" ON asset_assignments USING btree ("assetId");

CREATE UNIQUE INDEX asset_assignments_one_active ON asset_assignments USING btree ("assetId") WHERE ("returnedAt" IS NULL);

CREATE INDEX "asset_assignments_userId_idx" ON asset_assignments USING btree ("userId");

CREATE INDEX "asset_images_assetId_createdAt_idx" ON asset_images USING btree ("assetId", "createdAt");

CREATE INDEX "assets_deletedAt_idx" ON assets USING btree ("deletedAt");

CREATE UNIQUE INDEX assets_serial_unique ON assets USING btree (serial) WHERE ((serial IS NOT NULL) AND ("deletedAt" IS NULL));

CREATE INDEX "assets_serviceState_idx" ON assets USING btree ("serviceState");

CREATE INDEX "assistant_messages_threadId_idx" ON assistant_messages USING btree ("threadId");

CREATE INDEX "assistant_threads_assistantType_userId_projectId_updatedAt_idx" ON assistant_threads USING btree ("assistantType", "userId", "projectId", "updatedAt");

CREATE INDEX "assistant_threads_patId_idx" ON assistant_threads USING btree ("patId");

CREATE INDEX "assistant_threads_userId_idx" ON assistant_threads USING btree ("userId");

CREATE INDEX "attachment_extraction_audit_attachmentId_createdAt_idx" ON attachment_extraction_audit USING btree ("attachmentId", "createdAt");

CREATE INDEX "attachment_extractions_extractor_extractorVer_idx" ON attachment_extractions USING btree (extractor, "extractorVer");

CREATE INDEX attachment_extractions_manifest_idx ON attachment_extractions USING gin (manifest jsonb_path_ops);

CREATE INDEX "attachment_extractions_status_queuedAt_idx" ON attachment_extractions USING btree (status, "queuedAt");

CREATE INDEX "attachments_accountId_idx" ON attachments USING btree ("accountId");

CREATE INDEX "attachments_assistantMessageId_idx" ON attachments USING btree ("assistantMessageId");

CREATE INDEX "attachments_assistantThreadId_idx" ON attachments USING btree ("assistantThreadId");

CREATE INDEX "attachments_deliverableId_idx" ON attachments USING btree ("deliverableId");

CREATE INDEX "attachments_docId_idx" ON attachments USING btree ("docId");

CREATE INDEX "attachments_messageId_idx" ON attachments USING btree ("messageId");

CREATE INDEX "attachments_opportunityId_idx" ON attachments USING btree ("opportunityId");

CREATE INDEX "attachments_parentAttachmentId_idx" ON attachments USING btree ("parentAttachmentId");

CREATE INDEX "attachments_projectId_idx" ON attachments USING btree ("projectId");

CREATE UNIQUE INDEX "attachments_publicSlug_key" ON attachments USING btree ("publicSlug");

CREATE INDEX "attachments_taskId_idx" ON attachments USING btree ("taskId");

CREATE INDEX "attendance_breaks_recordId_idx" ON attendance_breaks USING btree ("recordId");

CREATE INDEX attendance_records_date_idx ON attendance_records USING btree (date);

CREATE INDEX "attendance_records_leaveRequestId_idx" ON attendance_records USING btree ("leaveRequestId");

CREATE INDEX attendance_records_status_idx ON attendance_records USING btree (status);

CREATE UNIQUE INDEX "attendance_records_userId_date_key" ON attendance_records USING btree ("userId", date);

CREATE INDEX "attendance_records_userId_idx" ON attendance_records USING btree ("userId");

CREATE INDEX "attendance_segments_recordId_idx" ON attendance_segments USING btree ("recordId");

CREATE INDEX bench_requests_status_date_idx ON bench_requests USING btree (status, date);

CREATE INDEX "bench_requests_userId_date_idx" ON bench_requests USING btree ("userId", date);

CREATE INDEX "blockers_assignedToId_status_idx" ON blockers USING btree ("assignedToId", status);

CREATE INDEX "blockers_deliverableId_idx" ON blockers USING btree ("deliverableId");

CREATE INDEX "blockers_dueDate_idx" ON blockers USING btree ("dueDate");

CREATE INDEX "blockers_projectId_idx" ON blockers USING btree ("projectId");

CREATE UNIQUE INDEX "calendar_event_assignees_calendarEventId_userId_key" ON calendar_event_assignees USING btree ("calendarEventId", "userId");

CREATE INDEX "calendar_event_assignees_reminderNotifiedAt_calendarEventId_idx" ON calendar_event_assignees USING btree ("reminderNotifiedAt", "calendarEventId");

CREATE INDEX "calendar_event_assignees_userId_idx" ON calendar_event_assignees USING btree ("userId");

CREATE INDEX "calendar_events_sourceMessageId_idx" ON calendar_events USING btree ("sourceMessageId");

CREATE INDEX "calendar_events_startTime_endTime_idx" ON calendar_events USING btree ("startTime", "endTime");

CREATE UNIQUE INDEX "candidate_resume_extractions_candidateId_key" ON candidate_resume_extractions USING btree ("candidateId");

CREATE INDEX "candidate_resume_extractions_status_queuedAt_idx" ON candidate_resume_extractions USING btree (status, "queuedAt");

CREATE INDEX "candidate_stage_interviewers_candidateId_idx" ON candidate_stage_interviewers USING btree ("candidateId");

CREATE UNIQUE INDEX "candidate_stage_interviewers_candidateId_userId_stage_key" ON candidate_stage_interviewers USING btree ("candidateId", "userId", stage);

CREATE INDEX "candidate_stage_interviewers_userId_idx" ON candidate_stage_interviewers USING btree ("userId");

CREATE INDEX "candidates_appliedJobOpeningId_idx" ON candidates USING btree ("appliedJobOpeningId");

CREATE INDEX "candidates_deletedAt_idx" ON candidates USING btree ("deletedAt");

CREATE INDEX candidates_status_idx ON candidates USING btree (status);

CREATE UNIQUE INDEX "channel_analytics_channelId_date_key" ON channel_analytics USING btree ("channelId", date);

CREATE INDEX "client_chat_contacts_teamUserId_idx" ON client_chat_contacts USING btree ("teamUserId");

CREATE UNIQUE INDEX "computer_orders_userId_idempotencyKey_key" ON computer_orders USING btree ("userId", "idempotencyKey");

CREATE INDEX "computer_orders_userId_status_createdAt_idx" ON computer_orders USING btree ("userId", status, "createdAt");

CREATE UNIQUE INDEX "conversation_members_conversationId_userId_key" ON conversation_members USING btree ("conversationId", "userId");

CREATE INDEX "conversation_members_userId_idx" ON conversation_members USING btree ("userId");

CREATE UNIQUE INDEX "conversation_reads_userId_conversationId_key" ON conversation_reads USING btree ("userId", "conversationId");

CREATE INDEX "conversation_reads_userId_idx" ON conversation_reads USING btree ("userId");

CREATE INDEX "conversations_accountContactId_idx" ON conversations USING btree ("accountContactId");

CREATE INDEX "conversations_accountId_idx" ON conversations USING btree ("accountId");

CREATE INDEX "conversations_projectId_idx" ON conversations USING btree ("projectId");

CREATE INDEX "deliverables_projectId_idx" ON deliverables USING btree ("projectId");

CREATE INDEX "deliverables_salesChannelId_idx" ON deliverables USING btree ("salesChannelId");

CREATE INDEX "delivery_logs_deliverableId_idx" ON delivery_logs USING btree ("deliverableId");

CREATE UNIQUE INDEX "doc_access_requests_docId_requesterId_status_key" ON doc_access_requests USING btree ("docId", "requesterId", status);

CREATE INDEX "doc_access_requests_docId_status_idx" ON doc_access_requests USING btree ("docId", status);

CREATE INDEX "doc_access_requests_requesterId_status_idx" ON doc_access_requests USING btree ("requesterId", status);

CREATE UNIQUE INDEX "doc_shares_docId_userId_key" ON doc_shares USING btree ("docId", "userId");

CREATE UNIQUE INDEX "doc_tag_assignments_docId_tagId_key" ON doc_tag_assignments USING btree ("docId", "tagId");

CREATE UNIQUE INDEX "doc_tag_shares_tagId_userId_key" ON doc_tag_shares USING btree ("tagId", "userId");

CREATE UNIQUE INDEX doc_tags_name_key ON doc_tags USING btree (name);

CREATE UNIQUE INDEX "doc_views_docId_userId_key" ON doc_views USING btree ("docId", "userId");

CREATE INDEX "docs_accountId_idx" ON docs USING btree ("accountId");

CREATE INDEX "docs_createdById_idx" ON docs USING btree ("createdById");

CREATE INDEX "docs_deletedAt_idx" ON docs USING btree ("deletedAt") WHERE ("deletedAt" IS NULL);

CREATE INDEX "docs_deliverableId_idx" ON docs USING btree ("deliverableId");

CREATE INDEX "docs_parentId_idx" ON docs USING btree ("parentId");

CREATE INDEX "docs_projectId_idx" ON docs USING btree ("projectId");

CREATE UNIQUE INDEX "docs_publicSlug_key" ON docs USING btree ("publicSlug");

CREATE UNIQUE INDEX "employee_documents_employeeId_slot_key" ON employee_documents USING btree ("employeeId", slot);

CREATE UNIQUE INDEX "employee_hr_profiles_employeeCode_key" ON employee_hr_profiles USING btree ("employeeCode");

CREATE INDEX "employee_hr_profiles_employmentStatus_department_idx" ON employee_hr_profiles USING btree ("employmentStatus", department);

CREATE INDEX "employee_hr_profiles_reportsToId_idx" ON employee_hr_profiles USING btree ("reportsToId");

CREATE UNIQUE INDEX "employee_hr_profiles_userId_key" ON employee_hr_profiles USING btree ("userId");

CREATE UNIQUE INDEX "file_shares_fileId_userId_key" ON file_shares USING btree ("fileId", "userId");

CREATE INDEX "file_shares_userId_idx" ON file_shares USING btree ("userId");

CREATE UNIQUE INDEX "github_connections_githubUserId_key" ON github_connections USING btree ("githubUserId");

CREATE INDEX github_connections_status_idx ON github_connections USING btree (status);

CREATE UNIQUE INDEX "github_connections_userId_key" ON github_connections USING btree ("userId");

CREATE INDEX "github_installations_accountLogin_idx" ON github_installations USING btree ("accountLogin");

CREATE UNIQUE INDEX "github_installations_githubInstallationId_key" ON github_installations USING btree ("githubInstallationId");

CREATE INDEX github_installations_status_idx ON github_installations USING btree (status);

CREATE UNIQUE INDEX "github_oauth_states_stateHash_key" ON github_oauth_states USING btree ("stateHash");

CREATE INDEX "github_oauth_states_userId_expiresAt_idx" ON github_oauth_states USING btree ("userId", "expiresAt");

CREATE INDEX "github_repository_access_audits_actorUserId_createdAt_idx" ON github_repository_access_audits USING btree ("actorUserId", "createdAt");

CREATE INDEX "github_repository_access_audits_projectId_createdAt_idx" ON github_repository_access_audits USING btree ("projectId", "createdAt");

CREATE INDEX "github_repository_access_audits_projectRepositoryId_createdAt_i" ON github_repository_access_audits USING btree ("projectRepositoryId", "createdAt");

CREATE UNIQUE INDEX "github_repository_activities_deliveryId_key" ON github_repository_activities USING btree ("deliveryId");

CREATE INDEX "github_repository_activities_githubInstallationId_pushedAt_idx" ON github_repository_activities USING btree ("githubInstallationId", "pushedAt");

CREATE INDEX "github_repository_activities_githubRepositoryId_ref_pushedAt_id" ON github_repository_activities USING btree ("githubRepositoryId", ref, "pushedAt");

CREATE INDEX "hiring_email_dismissals_dismissedById_createdAt_idx" ON hiring_email_dismissals USING btree ("dismissedById", "createdAt");

CREATE UNIQUE INDEX "hiring_email_dismissals_microsoftMessageId_key" ON hiring_email_dismissals USING btree ("microsoftMessageId");

CREATE UNIQUE INDEX "hiring_email_imports_candidateId_key" ON hiring_email_imports USING btree ("candidateId");

CREATE INDEX "hiring_email_imports_importedById_createdAt_idx" ON hiring_email_imports USING btree ("importedById", "createdAt");

CREATE UNIQUE INDEX "hiring_email_imports_microsoftMessageId_key" ON hiring_email_imports USING btree ("microsoftMessageId");

CREATE INDEX "hours_sheet_shares_grantedToId_idx" ON hours_sheet_shares USING btree ("grantedToId");

CREATE UNIQUE INDEX "hours_sheet_shares_grantedToId_subjectUserId_key" ON hours_sheet_shares USING btree ("grantedToId", "subjectUserId");

CREATE UNIQUE INDEX "huddle_recipients_huddleId_userId_key" ON huddle_recipients USING btree ("huddleId", "userId");

CREATE UNIQUE INDEX "huddle_recipients_ringingReceiptHash_key" ON huddle_recipients USING btree ("ringingReceiptHash");

CREATE INDEX "huddle_recipients_userId_status_idx" ON huddle_recipients USING btree ("userId", status);

CREATE INDEX "huddle_sessions_huddleId_joinedAt_idx" ON huddle_sessions USING btree ("huddleId", "joinedAt");

CREATE INDEX "huddle_sessions_huddleId_userId_leftAt_idx" ON huddle_sessions USING btree ("huddleId", "userId", "leftAt");

CREATE INDEX "huddles_conversationId_status_idx" ON huddles USING btree ("conversationId", status);

CREATE UNIQUE INDEX "huddles_livekitRoom_key" ON huddles USING btree ("livekitRoom");

CREATE UNIQUE INDEX "huddles_meetingId_key" ON huddles USING btree ("meetingId");

CREATE UNIQUE INDEX huddles_one_active_per_conversation ON huddles USING btree ("conversationId") WHERE (status = 'ACTIVE'::"HuddleStatus");

CREATE INDEX idx_docs_search_english ON docs USING gin (search_vector_english);

CREATE INDEX idx_docs_search_simple ON docs USING gin (search_vector_simple);

CREATE INDEX idx_extractions_search_body_english ON attachment_extractions USING gin (search_vector_body_english);

CREATE INDEX idx_extractions_search_body_simple ON attachment_extractions USING gin (search_vector_body_simple);

CREATE INDEX idx_extractions_search_english ON attachment_extractions USING gin (search_vector_english);

CREATE INDEX idx_extractions_search_simple ON attachment_extractions USING gin (search_vector_simple);

CREATE INDEX idx_meetings_search_english ON meetings USING gin (search_vector_english);

CREATE INDEX idx_meetings_search_simple ON meetings USING gin (search_vector_simple);

CREATE INDEX idx_messages_search_english ON messages USING gin (search_vector_english);

CREATE INDEX idx_messages_search_simple ON messages USING gin (search_vector_simple);

CREATE INDEX "interview_question_responses_candidateId_idx" ON interview_question_responses USING btree ("candidateId");

CREATE INDEX "interview_question_responses_interviewId_idx" ON interview_question_responses USING btree ("interviewId");

CREATE INDEX "interview_question_responses_questionId_idx" ON interview_question_responses USING btree ("questionId");

CREATE INDEX "interviews_candidateId_idx" ON interviews USING btree ("candidateId");

CREATE INDEX "interviews_deletedAt_idx" ON interviews USING btree ("deletedAt");

CREATE INDEX "interviews_interviewerId_idx" ON interviews USING btree ("interviewerId");

CREATE INDEX "interviews_scheduledAt_idx" ON interviews USING btree ("scheduledAt");

CREATE INDEX interviews_status_idx ON interviews USING btree (status);

CREATE INDEX "job_openings_deletedAt_idx" ON job_openings USING btree ("deletedAt");

CREATE UNIQUE INDEX "job_openings_jobCode_key" ON job_openings USING btree ("jobCode");

CREATE INDEX "job_openings_positionId_idx" ON job_openings USING btree ("positionId");

CREATE INDEX job_openings_status_idx ON job_openings USING btree (status);

CREATE INDEX "leave_allocations_userId_year_idx" ON leave_allocations USING btree ("userId", year);

CREATE UNIQUE INDEX "leave_allocations_userId_year_type_key" ON leave_allocations USING btree ("userId", year, type);

CREATE INDEX "leave_deductions_userId_date_idx" ON leave_deductions USING btree ("userId", date);

CREATE INDEX "leave_requests_managerUserId_status_idx" ON leave_requests USING btree ("managerUserId", status);

CREATE INDEX "leave_requests_startDate_idx" ON leave_requests USING btree ("startDate");

CREATE INDEX leave_requests_status_idx ON leave_requests USING btree (status);

CREATE INDEX "leave_requests_userId_status_idx" ON leave_requests USING btree ("userId", status);

CREATE INDEX "mcp_audit_log_oauthClientId_createdAt_idx" ON mcp_audit_log USING btree ("oauthClientId", "createdAt");

CREATE INDEX "mcp_audit_log_patId_createdAt_idx" ON mcp_audit_log USING btree ("patId", "createdAt");

CREATE INDEX "mcp_audit_log_userId_createdAt_idx" ON mcp_audit_log USING btree ("userId", "createdAt");

CREATE INDEX meeting_schedule_exceptions_date_idx ON meeting_schedule_exceptions USING btree (date);

CREATE UNIQUE INDEX meeting_schedule_exceptions_global_date_key ON meeting_schedule_exceptions USING btree (date) WHERE ("scheduleId" IS NULL);

CREATE UNIQUE INDEX "meeting_schedule_exceptions_scheduleId_date_key" ON meeting_schedule_exceptions USING btree ("scheduleId", date);

CREATE UNIQUE INDEX "meeting_schedule_participants_scheduleId_userId_key" ON meeting_schedule_participants USING btree ("scheduleId", "userId");

CREATE INDEX "meeting_schedule_participants_userId_idx" ON meeting_schedule_participants USING btree ("userId");

CREATE UNIQUE INDEX "meeting_schedule_teams_scheduleId_teamId_key" ON meeting_schedule_teams USING btree ("scheduleId", "teamId");

CREATE INDEX "meeting_schedule_teams_teamId_idx" ON meeting_schedule_teams USING btree ("teamId");

CREATE UNIQUE INDEX "meeting_schedules_conversationId_key" ON meeting_schedules USING btree ("conversationId");

CREATE INDEX "meeting_schedules_createdById_idx" ON meeting_schedules USING btree ("createdById");

CREATE INDEX "meeting_schedules_isActive_deletedAt_idx" ON meeting_schedules USING btree ("isActive", "deletedAt");

CREATE INDEX "meeting_schedules_teamId_idx" ON meeting_schedules USING btree ("teamId");

CREATE INDEX "meetings_accountId_idx" ON meetings USING btree ("accountId");

CREATE INDEX "meetings_huddleConversationId_idx" ON meetings USING btree ("huddleConversationId");

CREATE INDEX "meetings_projectId_idx" ON meetings USING btree ("projectId");

CREATE INDEX "meetings_scheduleId_idx" ON meetings USING btree ("scheduleId");

CREATE UNIQUE INDEX "meetings_scheduleOccurrenceKey_key" ON meetings USING btree ("scheduleOccurrenceKey");

CREATE INDEX "message_reactions_messageId_idx" ON message_reactions USING btree ("messageId");

CREATE UNIQUE INDEX "message_reactions_messageId_userId_emoji_key" ON message_reactions USING btree ("messageId", "userId", emoji);

CREATE INDEX "message_reads_messageId_idx" ON message_reads USING btree ("messageId");

CREATE UNIQUE INDEX "message_reads_messageId_userId_key" ON message_reads USING btree ("messageId", "userId");

CREATE INDEX "message_reads_updatedSeq_idx" ON message_reads USING btree ("updatedSeq");

CREATE INDEX "message_reads_userId_idx" ON message_reads USING btree ("userId");

CREATE INDEX "messages_accountId_sentAt_idx" ON messages USING btree ("accountId", "sentAt");

CREATE UNIQUE INDEX "messages_conversationId_clientMessageId_key" ON messages USING btree ("conversationId", "clientMessageId");

CREATE INDEX "messages_conversationId_contentHash_idx" ON messages USING btree ("conversationId", "contentHash");

CREATE INDEX "messages_conversationId_deletedAt_sentAt_idx" ON messages USING btree ("conversationId", "deletedAt", "sentAt");

CREATE INDEX "messages_conversationId_sentAt_idx" ON messages USING btree ("conversationId", "sentAt");

CREATE INDEX "messages_conversationId_updatedSeq_idx" ON messages USING btree ("conversationId", "updatedSeq");

CREATE INDEX "messages_importBatchId_idx" ON messages USING btree ("importBatchId");

CREATE INDEX "messages_parentMessageId_idx" ON messages USING btree ("parentMessageId");

CREATE INDEX "messages_projectId_sentAt_idx" ON messages USING btree ("projectId", "sentAt");

CREATE INDEX "messages_quotedMessageId_idx" ON messages USING btree ("quotedMessageId");

CREATE INDEX "notifications_pushSentAt_pushDeliveryStartedAt_idx" ON notifications USING btree ("pushSentAt", "pushDeliveryStartedAt");

CREATE INDEX "notifications_userId_isRead_createdAt_idx" ON notifications USING btree ("userId", "isRead", "createdAt" DESC);

CREATE UNIQUE INDEX "notifications_userId_type_entityType_entityId_key" ON notifications USING btree ("userId", type, "entityType", "entityId");

CREATE INDEX "oauth_access_tokens_clientId_revokedAt_idx" ON oauth_access_tokens USING btree ("clientId", "revokedAt");

CREATE UNIQUE INDEX "oauth_access_tokens_tokenHash_key" ON oauth_access_tokens USING btree ("tokenHash");

CREATE INDEX "oauth_access_tokens_userId_revokedAt_idx" ON oauth_access_tokens USING btree ("userId", "revokedAt");

CREATE INDEX "oauth_authorization_codes_clientId_expiresAt_idx" ON oauth_authorization_codes USING btree ("clientId", "expiresAt");

CREATE UNIQUE INDEX oauth_authorization_codes_code_key ON oauth_authorization_codes USING btree (code);

CREATE UNIQUE INDEX "oauth_clients_clientId_key" ON oauth_clients USING btree ("clientId");

CREATE UNIQUE INDEX "oauth_refresh_tokens_tokenHash_key" ON oauth_refresh_tokens USING btree ("tokenHash");

CREATE INDEX "oauth_refresh_tokens_userId_revokedAt_idx" ON oauth_refresh_tokens USING btree ("userId", "revokedAt");

CREATE INDEX "opportunities_accountContactId_idx" ON opportunities USING btree ("accountContactId");

CREATE INDEX "opportunities_accountId_idx" ON opportunities USING btree ("accountId");

CREATE INDEX "opportunities_assignedToId_idx" ON opportunities USING btree ("assignedToId");

CREATE INDEX opportunities_category_subcategory_idx ON opportunities USING btree (category, subcategory);

CREATE INDEX "opportunities_createdAt_idx" ON opportunities USING btree ("createdAt" DESC);

CREATE INDEX opportunities_platform_idx ON opportunities USING btree (platform);

CREATE INDEX "opportunities_salesChannelId_idx" ON opportunities USING btree ("salesChannelId");

CREATE INDEX "opportunities_sourceUrl_idx" ON opportunities USING btree ("sourceUrl");

CREATE INDEX opportunities_status_idx ON opportunities USING btree (status);

CREATE INDEX opportunities_type_idx ON opportunities USING btree (type);

CREATE INDEX "opportunity_comment_reactions_commentId_idx" ON opportunity_comment_reactions USING btree ("commentId");

CREATE UNIQUE INDEX "opportunity_comment_reactions_commentId_userId_emoji_key" ON opportunity_comment_reactions USING btree ("commentId", "userId", emoji);

CREATE INDEX "opportunity_comments_opportunityId_deletedAt_createdAt_idx" ON opportunity_comments USING btree ("opportunityId", "deletedAt", "createdAt");

CREATE UNIQUE INDEX "password_reset_tokens_tokenHash_key" ON password_reset_tokens USING btree ("tokenHash");

CREATE UNIQUE INDEX holidays_date_key ON holidays USING btree (date);

CREATE UNIQUE INDEX personal_access_tokens_prefix_key ON personal_access_tokens USING btree (prefix);

CREATE INDEX "personal_access_tokens_userId_revokedAt_idx" ON personal_access_tokens USING btree ("userId", "revokedAt");

CREATE UNIQUE INDEX platform_handles_platform_handle_key ON platform_handles USING btree (platform, handle);

CREATE UNIQUE INDEX "portfolio_assets_attachmentId_key" ON portfolio_assets USING btree ("attachmentId");

CREATE UNIQUE INDEX "portfolio_assets_portfolioId_role_position_key" ON portfolio_assets USING btree ("portfolioId", role, "position");

CREATE INDEX "portfolio_assets_sourceCmsMediaId_idx" ON portfolio_assets USING btree ("sourceCmsMediaId");

CREATE INDEX "portfolio_claims_portfolioId_idx" ON portfolio_claims USING btree ("portfolioId");

CREATE UNIQUE INDEX "portfolio_claims_portfolioId_position_key" ON portfolio_claims USING btree ("portfolioId", "position");

CREATE INDEX "portfolio_entries_accountId_idx" ON portfolio_entries USING btree ("accountId");

CREATE INDEX "portfolio_entries_projectId_idx" ON portfolio_entries USING btree ("projectId");

CREATE UNIQUE INDEX "portfolio_entries_shareToken_key" ON portfolio_entries USING btree ("shareToken");

CREATE UNIQUE INDEX portfolio_entries_slug_key ON portfolio_entries USING btree (slug);

CREATE UNIQUE INDEX "portfolio_entries_sourceCmsId_key" ON portfolio_entries USING btree ("sourceCmsId");

CREATE INDEX "portfolio_entries_status_displayOrder_idx" ON portfolio_entries USING btree (status, "displayOrder");

CREATE INDEX "portfolio_entries_status_featured_displayOrder_idx" ON portfolio_entries USING btree (status, featured, "displayOrder");

CREATE UNIQUE INDEX "portfolio_entry_terms_portfolioId_position_key" ON portfolio_entry_terms USING btree ("portfolioId", "position");

CREATE INDEX "portfolio_entry_terms_termId_idx" ON portfolio_entry_terms USING btree ("termId");

CREATE UNIQUE INDEX "portfolio_migration_items_runId_sourceKey_key" ON portfolio_migration_items USING btree ("runId", "sourceKey");

CREATE INDEX "portfolio_migration_items_runId_status_idx" ON portfolio_migration_items USING btree ("runId", status);

CREATE UNIQUE INDEX "portfolio_migration_runs_manifestHash_key" ON portfolio_migration_runs USING btree ("manifestHash");

CREATE INDEX "portfolio_migration_runs_status_startedAt_idx" ON portfolio_migration_runs USING btree (status, "startedAt");

CREATE INDEX portfolio_terms_kind_name_idx ON portfolio_terms USING btree (kind, name);

CREATE UNIQUE INDEX "portfolio_terms_kind_normalizedName_key" ON portfolio_terms USING btree (kind, "normalizedName");

CREATE INDEX "positions_deletedAt_idx" ON positions USING btree ("deletedAt");

CREATE UNIQUE INDEX "project_credential_shares_credentialId_userId_key" ON project_credential_shares USING btree ("credentialId", "userId");

CREATE INDEX "project_credential_shares_userId_idx" ON project_credential_shares USING btree ("userId");

CREATE INDEX "project_credentials_accountId_idx" ON project_credentials USING btree ("accountId");

CREATE INDEX "project_credentials_environmentId_idx" ON project_credentials USING btree ("environmentId");

CREATE INDEX "project_credentials_projectId_idx" ON project_credentials USING btree ("projectId");

CREATE UNIQUE INDEX "project_members_projectId_userId_key" ON project_members USING btree ("projectId", "userId");

CREATE INDEX "project_members_userId_idx" ON project_members USING btree ("userId");

CREATE INDEX "project_repositories_githubInstallationId_status_idx" ON project_repositories USING btree ("githubInstallationId", status);

CREATE INDEX "project_repositories_linkedById_idx" ON project_repositories USING btree ("linkedById");

CREATE UNIQUE INDEX "project_repositories_projectId_githubRepositoryId_key" ON project_repositories USING btree ("projectId", "githubRepositoryId");

CREATE INDEX "projects_accountId_idx" ON projects USING btree ("accountId");

CREATE INDEX projects_status_idx ON projects USING btree (status);

CREATE UNIQUE INDEX push_subscriptions_endpoint_key ON push_subscriptions USING btree (endpoint);

CREATE INDEX "push_subscriptions_userId_idx" ON push_subscriptions USING btree ("userId");

CREATE INDEX "questions_category_isActive_idx" ON questions USING btree (category, "isActive");

CREATE INDEX "questions_deletedAt_idx" ON questions USING btree ("deletedAt");

CREATE INDEX "questions_interviewType_isActive_idx" ON questions USING btree ("interviewType", "isActive");

CREATE INDEX "revoked_refresh_tokens_expiresAt_idx" ON revoked_refresh_tokens USING btree ("expiresAt");

CREATE UNIQUE INDEX "revoked_refresh_tokens_tokenHash_key" ON revoked_refresh_tokens USING btree ("tokenHash");

CREATE INDEX "rich_text_revision_contributors_userId_idx" ON rich_text_revision_contributors USING btree ("userId");

CREATE INDEX "rich_text_revisions_docId_createdAt_id_idx" ON rich_text_revisions USING btree ("docId", "createdAt" DESC, id DESC);

CREATE INDEX "rich_text_revisions_primaryEditorId_idx" ON rich_text_revisions USING btree ("primaryEditorId");

CREATE INDEX "rich_text_revisions_restoredFromId_idx" ON rich_text_revisions USING btree ("restoredFromId");

CREATE INDEX "rich_text_revisions_taskId_createdAt_id_idx" ON rich_text_revisions USING btree ("taskId", "createdAt" DESC, id DESC);

CREATE INDEX "sales_channels_ownerId_idx" ON sales_channels USING btree ("ownerId");

CREATE INDEX sales_channels_status_idx ON sales_channels USING btree (status);

CREATE INDEX "shifts_isActive_idx" ON shifts USING btree ("isActive");

CREATE UNIQUE INDEX tags_name_key ON tags USING btree (name);

CREATE INDEX "task_checklist_items_taskId_order_idx" ON task_checklist_items USING btree ("taskId", "order");

CREATE INDEX "task_comment_reactions_commentId_idx" ON task_comment_reactions USING btree ("commentId");

CREATE UNIQUE INDEX "task_comment_reactions_commentId_userId_emoji_key" ON task_comment_reactions USING btree ("commentId", "userId", emoji);

CREATE INDEX "task_comments_taskId_deletedAt_createdAt_idx" ON task_comments USING btree ("taskId", "deletedAt", "createdAt");

CREATE INDEX "tasks_assignedToId_status_idx" ON tasks USING btree ("assignedToId", status);

CREATE INDEX "tasks_deliverableId_idx" ON tasks USING btree ("deliverableId");

CREATE INDEX "tasks_dueDate_idx" ON tasks USING btree ("dueDate");

CREATE INDEX "tasks_projectId_idx" ON tasks USING btree ("projectId");

CREATE INDEX "tasks_projectId_type_idx" ON tasks USING btree ("projectId", type);

CREATE UNIQUE INDEX "team_members_teamId_userId_key" ON team_members USING btree ("teamId", "userId");

CREATE INDEX "teams_chats_accountId_idx" ON teams_chats USING btree ("accountId");

CREATE UNIQUE INDEX "teams_chats_externalId_key" ON teams_chats USING btree ("externalId");

CREATE INDEX "teams_chats_projectId_idx" ON teams_chats USING btree ("projectId");

CREATE UNIQUE INDEX "teams_connections_userId_key" ON teams_connections USING btree ("userId");

CREATE UNIQUE INDEX "teams_messages_chatId_externalId_key" ON teams_messages USING btree ("chatId", "externalId");

CREATE INDEX "teams_messages_chatId_sentAt_idx" ON teams_messages USING btree ("chatId", "sentAt");

CREATE INDEX "teams_oauth_states_expiresAt_idx" ON teams_oauth_states USING btree ("expiresAt");

CREATE INDEX "thread_reads_userId_idx" ON thread_reads USING btree ("userId");

CREATE UNIQUE INDEX "thread_reads_userId_parentMessageId_key" ON thread_reads USING btree ("userId", "parentMessageId");

CREATE INDEX "time_entries_deliverableId_idx" ON time_entries USING btree ("deliverableId");

CREATE INDEX "time_entries_projectId_idx" ON time_entries USING btree ("projectId");

CREATE INDEX "time_entries_taskId_idx" ON time_entries USING btree ("taskId");

CREATE INDEX "time_entries_userId_idx" ON time_entries USING btree ("userId");

CREATE UNIQUE INDEX "user_invites_tokenHash_key" ON user_invites USING btree ("tokenHash");

CREATE UNIQUE INDEX "user_pinned_conversations_userId_conversationId_key" ON user_pinned_conversations USING btree ("userId", "conversationId");

CREATE INDEX "user_pinned_conversations_userId_idx" ON user_pinned_conversations USING btree ("userId");

CREATE INDEX "user_view_preferences_userId_idx" ON user_view_preferences USING btree ("userId");

CREATE UNIQUE INDEX "user_view_preferences_userId_viewKey_key" ON user_view_preferences USING btree ("userId", "viewKey");

CREATE UNIQUE INDEX users_email_key ON users USING btree (email);

CREATE UNIQUE INDEX "vault_environment_shares_environmentId_userId_key" ON vault_environment_shares USING btree ("environmentId", "userId");

CREATE INDEX "vault_environment_shares_userId_idx" ON vault_environment_shares USING btree ("userId");

CREATE INDEX "vault_environments_accountId_idx" ON vault_environments USING btree ("accountId");

CREATE INDEX "vault_environments_projectId_idx" ON vault_environments USING btree ("projectId");

CREATE INDEX "work_day_audit_events_workDayStatusId_createdAt_idx" ON work_day_audit_events USING btree ("workDayStatusId", "createdAt");

CREATE INDEX work_day_statuses_date_status_idx ON work_day_statuses USING btree (date, status);

CREATE INDEX "work_day_statuses_teamLeadId_reviewStatus_idx" ON work_day_statuses USING btree ("teamLeadId", "reviewStatus");

CREATE UNIQUE INDEX "work_day_statuses_userId_date_key" ON work_day_statuses USING btree ("userId", date);

ALTER TABLE ONLY "ExternalMeetingRecording"
    ADD CONSTRAINT "ExternalMeetingRecording_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES meetings(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY account_assignments
    ADD CONSTRAINT "account_assignments_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY account_assignments
    ADD CONSTRAINT "account_assignments_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY account_contacts
    ADD CONSTRAINT "account_contacts_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY account_tags
    ADD CONSTRAINT "account_tags_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY account_tags
    ADD CONSTRAINT "account_tags_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES tags(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY accounts
    ADD CONSTRAINT "accounts_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY accounts
    ADD CONSTRAINT "accounts_primaryOwnerId_fkey" FOREIGN KEY ("primaryOwnerId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY accounts
    ADD CONSTRAINT "accounts_salesChannelId_fkey" FOREIGN KEY ("salesChannelId") REFERENCES sales_channels(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY active_task_timers
    ADD CONSTRAINT "active_task_timers_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES tasks(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY active_task_timers
    ADD CONSTRAINT "active_task_timers_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY activity_logs
    ADD CONSTRAINT "activity_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY agent_run_events
    ADD CONSTRAINT "agent_run_events_runId_fkey" FOREIGN KEY ("runId") REFERENCES agent_runs(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY agent_runs
    ADD CONSTRAINT "agent_runs_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY agent_runs
    ADD CONSTRAINT "agent_runs_resultMessageId_fkey" FOREIGN KEY ("resultMessageId") REFERENCES assistant_messages(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY agent_runs
    ADD CONSTRAINT "agent_runs_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES assistant_threads(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY agent_runs
    ADD CONSTRAINT "agent_runs_triggerMessageId_fkey" FOREIGN KEY ("triggerMessageId") REFERENCES assistant_messages(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY agent_runs
    ADD CONSTRAINT "agent_runs_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY anniversary_leave_allocations
    ADD CONSTRAINT "anniversary_leave_allocations_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY asset_assignments
    ADD CONSTRAINT "asset_assignments_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES assets(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY asset_assignments
    ADD CONSTRAINT "asset_assignments_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY asset_assignments
    ADD CONSTRAINT "asset_assignments_returnedById_fkey" FOREIGN KEY ("returnedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY asset_assignments
    ADD CONSTRAINT "asset_assignments_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY asset_images
    ADD CONSTRAINT "asset_images_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES assets(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY assets
    ADD CONSTRAINT "assets_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY assistant_messages
    ADD CONSTRAINT "assistant_messages_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES assistant_threads(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY assistant_threads
    ADD CONSTRAINT "assistant_threads_patId_fkey" FOREIGN KEY ("patId") REFERENCES personal_access_tokens(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY assistant_threads
    ADD CONSTRAINT "assistant_threads_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY assistant_threads
    ADD CONSTRAINT "assistant_threads_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY attachment_extraction_audit
    ADD CONSTRAINT "attachment_extraction_audit_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY attachment_extraction_audit
    ADD CONSTRAINT "attachment_extraction_audit_attachmentId_fkey" FOREIGN KEY ("attachmentId") REFERENCES attachments(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY attachment_extractions
    ADD CONSTRAINT "attachment_extractions_attachmentId_fkey" FOREIGN KEY ("attachmentId") REFERENCES attachments(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY attachments
    ADD CONSTRAINT "attachments_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY attachments
    ADD CONSTRAINT "attachments_assistantMessageId_fkey" FOREIGN KEY ("assistantMessageId") REFERENCES assistant_messages(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY attachments
    ADD CONSTRAINT "attachments_assistantThreadId_fkey" FOREIGN KEY ("assistantThreadId") REFERENCES assistant_threads(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY attachments
    ADD CONSTRAINT "attachments_deliverableId_fkey" FOREIGN KEY ("deliverableId") REFERENCES deliverables(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY attachments
    ADD CONSTRAINT "attachments_docId_fkey" FOREIGN KEY ("docId") REFERENCES docs(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY attachments
    ADD CONSTRAINT "attachments_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES messages(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY attachments
    ADD CONSTRAINT "attachments_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES opportunities(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY attachments
    ADD CONSTRAINT "attachments_parentAttachmentId_fkey" FOREIGN KEY ("parentAttachmentId") REFERENCES attachments(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY attachments
    ADD CONSTRAINT "attachments_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY attachments
    ADD CONSTRAINT "attachments_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES tasks(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY attachments
    ADD CONSTRAINT "attachments_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY attendance_breaks
    ADD CONSTRAINT "attendance_breaks_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES attendance_records(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY attendance_records
    ADD CONSTRAINT "attendance_records_leaveRequestId_fkey" FOREIGN KEY ("leaveRequestId") REFERENCES leave_requests(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY attendance_records
    ADD CONSTRAINT "attendance_records_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY attendance_segments
    ADD CONSTRAINT "attendance_segments_recordId_fkey" FOREIGN KEY ("recordId") REFERENCES attendance_records(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY bench_requests
    ADD CONSTRAINT "bench_requests_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY bench_requests
    ADD CONSTRAINT "bench_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY bench_requests
    ADD CONSTRAINT "bench_requests_workDayStatusId_fkey" FOREIGN KEY ("workDayStatusId") REFERENCES work_day_statuses(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY blockers
    ADD CONSTRAINT "blockers_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY blockers
    ADD CONSTRAINT "blockers_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY blockers
    ADD CONSTRAINT "blockers_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY blockers
    ADD CONSTRAINT "blockers_deliverableId_fkey" FOREIGN KEY ("deliverableId") REFERENCES deliverables(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY blockers
    ADD CONSTRAINT "blockers_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY calendar_event_assignees
    ADD CONSTRAINT "calendar_event_assignees_calendarEventId_fkey" FOREIGN KEY ("calendarEventId") REFERENCES calendar_events(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY calendar_event_assignees
    ADD CONSTRAINT "calendar_event_assignees_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY calendar_events
    ADD CONSTRAINT "calendar_events_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY calendar_events
    ADD CONSTRAINT "calendar_events_sourceMessageId_fkey" FOREIGN KEY ("sourceMessageId") REFERENCES messages(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY candidate_resume_extractions
    ADD CONSTRAINT "candidate_resume_extractions_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES candidates(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY candidate_stage_interviewers
    ADD CONSTRAINT "candidate_stage_interviewers_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES candidates(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY candidate_stage_interviewers
    ADD CONSTRAINT "candidate_stage_interviewers_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY candidates
    ADD CONSTRAINT "candidates_appliedJobOpeningId_fkey" FOREIGN KEY ("appliedJobOpeningId") REFERENCES job_openings(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY candidates
    ADD CONSTRAINT "candidates_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY channel_analytics
    ADD CONSTRAINT "channel_analytics_channelId_fkey" FOREIGN KEY ("channelId") REFERENCES sales_channels(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY channel_analytics
    ADD CONSTRAINT "channel_analytics_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY client_chat_contacts
    ADD CONSTRAINT "client_chat_contacts_clientUserId_fkey" FOREIGN KEY ("clientUserId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY client_chat_contacts
    ADD CONSTRAINT "client_chat_contacts_teamUserId_fkey" FOREIGN KEY ("teamUserId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY computer_orders
    ADD CONSTRAINT "computer_orders_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY conversation_members
    ADD CONSTRAINT "conversation_members_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES conversations(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY conversation_members
    ADD CONSTRAINT "conversation_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY conversation_reads
    ADD CONSTRAINT "conversation_reads_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES conversations(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY conversation_reads
    ADD CONSTRAINT "conversation_reads_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY conversations
    ADD CONSTRAINT "conversations_accountContactId_fkey" FOREIGN KEY ("accountContactId") REFERENCES account_contacts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY conversations
    ADD CONSTRAINT "conversations_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY conversations
    ADD CONSTRAINT "conversations_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY conversations
    ADD CONSTRAINT "conversations_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY conversations
    ADD CONSTRAINT "conversations_salesChannelId_fkey" FOREIGN KEY ("salesChannelId") REFERENCES sales_channels(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY deliverables
    ADD CONSTRAINT "deliverables_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY deliverables
    ADD CONSTRAINT "deliverables_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY deliverables
    ADD CONSTRAINT "deliverables_salesChannelId_fkey" FOREIGN KEY ("salesChannelId") REFERENCES sales_channels(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY delivery_logs
    ADD CONSTRAINT "delivery_logs_deliverableId_fkey" FOREIGN KEY ("deliverableId") REFERENCES deliverables(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY delivery_logs
    ADD CONSTRAINT "delivery_logs_deliveredById_fkey" FOREIGN KEY ("deliveredById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY doc_access_requests
    ADD CONSTRAINT "doc_access_requests_docId_fkey" FOREIGN KEY ("docId") REFERENCES docs(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY doc_access_requests
    ADD CONSTRAINT "doc_access_requests_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES messages(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY doc_access_requests
    ADD CONSTRAINT "doc_access_requests_requesterId_fkey" FOREIGN KEY ("requesterId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY doc_access_requests
    ADD CONSTRAINT "doc_access_requests_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY doc_collaboration_documents
    ADD CONSTRAINT "doc_collaboration_documents_docId_fkey" FOREIGN KEY ("docId") REFERENCES docs(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY doc_shares
    ADD CONSTRAINT "doc_shares_docId_fkey" FOREIGN KEY ("docId") REFERENCES docs(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY doc_shares
    ADD CONSTRAINT "doc_shares_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY doc_tag_assignments
    ADD CONSTRAINT "doc_tag_assignments_docId_fkey" FOREIGN KEY ("docId") REFERENCES docs(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY doc_tag_assignments
    ADD CONSTRAINT "doc_tag_assignments_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES doc_tags(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY doc_tag_shares
    ADD CONSTRAINT "doc_tag_shares_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES doc_tags(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY doc_tag_shares
    ADD CONSTRAINT "doc_tag_shares_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY doc_tags
    ADD CONSTRAINT "doc_tags_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY doc_views
    ADD CONSTRAINT "doc_views_docId_fkey" FOREIGN KEY ("docId") REFERENCES docs(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY doc_views
    ADD CONSTRAINT "doc_views_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY docs
    ADD CONSTRAINT "docs_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY docs
    ADD CONSTRAINT "docs_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY docs
    ADD CONSTRAINT "docs_deliverableId_fkey" FOREIGN KEY ("deliverableId") REFERENCES deliverables(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY docs
    ADD CONSTRAINT "docs_lastEditedById_fkey" FOREIGN KEY ("lastEditedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY docs
    ADD CONSTRAINT "docs_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES docs(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY docs
    ADD CONSTRAINT "docs_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY employee_documents
    ADD CONSTRAINT "employee_documents_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES employee_hr_profiles(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY employee_hr_profiles
    ADD CONSTRAINT "employee_hr_profiles_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY employee_hr_profiles
    ADD CONSTRAINT "employee_hr_profiles_reportsToId_fkey" FOREIGN KEY ("reportsToId") REFERENCES employee_hr_profiles(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY employee_hr_profiles
    ADD CONSTRAINT "employee_hr_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY file_shares
    ADD CONSTRAINT "file_shares_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES attachments(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY file_shares
    ADD CONSTRAINT "file_shares_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY github_connections
    ADD CONSTRAINT "github_connections_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY github_oauth_states
    ADD CONSTRAINT "github_oauth_states_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY github_repository_access_audits
    ADD CONSTRAINT "github_repository_access_audits_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY github_repository_access_audits
    ADD CONSTRAINT "github_repository_access_audits_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY github_repository_access_audits
    ADD CONSTRAINT "github_repository_access_audits_projectRepositoryId_fkey" FOREIGN KEY ("projectRepositoryId") REFERENCES project_repositories(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY hiring_email_dismissals
    ADD CONSTRAINT "hiring_email_dismissals_dismissedById_fkey" FOREIGN KEY ("dismissedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY hiring_email_imports
    ADD CONSTRAINT "hiring_email_imports_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES candidates(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY hiring_email_imports
    ADD CONSTRAINT "hiring_email_imports_importedById_fkey" FOREIGN KEY ("importedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY hours_sheet_shares
    ADD CONSTRAINT "hours_sheet_shares_grantedById_fkey" FOREIGN KEY ("grantedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY hours_sheet_shares
    ADD CONSTRAINT "hours_sheet_shares_grantedToId_fkey" FOREIGN KEY ("grantedToId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY hours_sheet_shares
    ADD CONSTRAINT "hours_sheet_shares_subjectUserId_fkey" FOREIGN KEY ("subjectUserId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY huddle_recipients
    ADD CONSTRAINT "huddle_recipients_huddleId_fkey" FOREIGN KEY ("huddleId") REFERENCES huddles(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY huddle_recipients
    ADD CONSTRAINT "huddle_recipients_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY huddle_sessions
    ADD CONSTRAINT "huddle_sessions_huddleId_fkey" FOREIGN KEY ("huddleId") REFERENCES huddles(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY huddle_sessions
    ADD CONSTRAINT "huddle_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY huddles
    ADD CONSTRAINT "huddles_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES conversations(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY huddles
    ADD CONSTRAINT "huddles_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES meetings(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY huddles
    ADD CONSTRAINT "huddles_startedById_fkey" FOREIGN KEY ("startedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY import_batches
    ADD CONSTRAINT "import_batches_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY import_batches
    ADD CONSTRAINT "import_batches_deliverableId_fkey" FOREIGN KEY ("deliverableId") REFERENCES deliverables(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY import_batches
    ADD CONSTRAINT "import_batches_importedById_fkey" FOREIGN KEY ("importedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY import_batches
    ADD CONSTRAINT "import_batches_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY interview_question_responses
    ADD CONSTRAINT "interview_question_responses_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES candidates(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY interview_question_responses
    ADD CONSTRAINT "interview_question_responses_interviewId_fkey" FOREIGN KEY ("interviewId") REFERENCES interviews(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY interview_question_responses
    ADD CONSTRAINT "interview_question_responses_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES questions(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY interviews
    ADD CONSTRAINT "interviews_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES candidates(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY interviews
    ADD CONSTRAINT "interviews_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY interviews
    ADD CONSTRAINT "interviews_interviewerId_fkey" FOREIGN KEY ("interviewerId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY job_openings
    ADD CONSTRAINT "job_openings_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY job_openings
    ADD CONSTRAINT "job_openings_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES positions(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY leave_allocations
    ADD CONSTRAINT "leave_allocations_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY leave_deductions
    ADD CONSTRAINT "leave_deductions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY leave_deductions
    ADD CONSTRAINT "leave_deductions_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY leave_requests
    ADD CONSTRAINT "leave_requests_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY leave_requests
    ADD CONSTRAINT "leave_requests_managerApprovedById_fkey" FOREIGN KEY ("managerApprovedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY leave_requests
    ADD CONSTRAINT "leave_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY mcp_audit_log
    ADD CONSTRAINT "mcp_audit_log_oauthClientId_fkey" FOREIGN KEY ("oauthClientId") REFERENCES oauth_clients("clientId") ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY mcp_audit_log
    ADD CONSTRAINT "mcp_audit_log_patId_fkey" FOREIGN KEY ("patId") REFERENCES personal_access_tokens(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY mcp_audit_log
    ADD CONSTRAINT "mcp_audit_log_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY meeting_action_items
    ADD CONSTRAINT "meeting_action_items_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY meeting_action_items
    ADD CONSTRAINT "meeting_action_items_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES meetings(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY meeting_action_items
    ADD CONSTRAINT "meeting_action_items_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES tasks(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY meeting_attendees
    ADD CONSTRAINT "meeting_attendees_accountContactId_fkey" FOREIGN KEY ("accountContactId") REFERENCES account_contacts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY meeting_attendees
    ADD CONSTRAINT "meeting_attendees_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES meetings(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY meeting_attendees
    ADD CONSTRAINT "meeting_attendees_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY meeting_schedule_exceptions
    ADD CONSTRAINT "meeting_schedule_exceptions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY meeting_schedule_exceptions
    ADD CONSTRAINT "meeting_schedule_exceptions_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES meeting_schedules(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY meeting_schedule_participants
    ADD CONSTRAINT "meeting_schedule_participants_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES meeting_schedules(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY meeting_schedule_participants
    ADD CONSTRAINT "meeting_schedule_participants_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY meeting_schedule_teams
    ADD CONSTRAINT "meeting_schedule_teams_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES meeting_schedules(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY meeting_schedule_teams
    ADD CONSTRAINT "meeting_schedule_teams_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES teams(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY meeting_schedules
    ADD CONSTRAINT "meeting_schedules_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES conversations(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY meeting_schedules
    ADD CONSTRAINT "meeting_schedules_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY meeting_schedules
    ADD CONSTRAINT "meeting_schedules_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES teams(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY meetings
    ADD CONSTRAINT "meetings_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY meetings
    ADD CONSTRAINT "meetings_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY meetings
    ADD CONSTRAINT "meetings_huddleConversationId_fkey" FOREIGN KEY ("huddleConversationId") REFERENCES conversations(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY meetings
    ADD CONSTRAINT "meetings_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY meetings
    ADD CONSTRAINT "meetings_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES meeting_schedules(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY message_reactions
    ADD CONSTRAINT "message_reactions_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES messages(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY message_reactions
    ADD CONSTRAINT "message_reactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY message_reads
    ADD CONSTRAINT "message_reads_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES messages(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY message_reads
    ADD CONSTRAINT "message_reads_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY messages
    ADD CONSTRAINT "messages_accountContactId_fkey" FOREIGN KEY ("accountContactId") REFERENCES account_contacts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY messages
    ADD CONSTRAINT "messages_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY messages
    ADD CONSTRAINT "messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES conversations(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY messages
    ADD CONSTRAINT "messages_deliverableId_fkey" FOREIGN KEY ("deliverableId") REFERENCES deliverables(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY messages
    ADD CONSTRAINT "messages_editedById_fkey" FOREIGN KEY ("editedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY messages
    ADD CONSTRAINT "messages_importBatchId_fkey" FOREIGN KEY ("importBatchId") REFERENCES import_batches(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY messages
    ADD CONSTRAINT "messages_parentMessageId_fkey" FOREIGN KEY ("parentMessageId") REFERENCES messages(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY messages
    ADD CONSTRAINT "messages_pinnedById_fkey" FOREIGN KEY ("pinnedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY messages
    ADD CONSTRAINT "messages_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY messages
    ADD CONSTRAINT "messages_quotedMessageId_fkey" FOREIGN KEY ("quotedMessageId") REFERENCES messages(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY messages
    ADD CONSTRAINT "messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY notifications
    ADD CONSTRAINT "notifications_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES conversations(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY notifications
    ADD CONSTRAINT "notifications_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES messages(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY notifications
    ADD CONSTRAINT "notifications_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY notifications
    ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY oauth_access_tokens
    ADD CONSTRAINT "oauth_access_tokens_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES oauth_clients("clientId") ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY oauth_access_tokens
    ADD CONSTRAINT "oauth_access_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY oauth_authorization_codes
    ADD CONSTRAINT "oauth_authorization_codes_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES oauth_clients("clientId") ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY oauth_authorization_codes
    ADD CONSTRAINT "oauth_authorization_codes_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY oauth_refresh_tokens
    ADD CONSTRAINT "oauth_refresh_tokens_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES oauth_clients("clientId") ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY oauth_refresh_tokens
    ADD CONSTRAINT "oauth_refresh_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY opportunities
    ADD CONSTRAINT "opportunities_accountContactId_fkey" FOREIGN KEY ("accountContactId") REFERENCES account_contacts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY opportunities
    ADD CONSTRAINT "opportunities_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY opportunities
    ADD CONSTRAINT "opportunities_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY opportunities
    ADD CONSTRAINT "opportunities_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES conversations(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY opportunities
    ADD CONSTRAINT "opportunities_salesChannelId_fkey" FOREIGN KEY ("salesChannelId") REFERENCES sales_channels(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY opportunities
    ADD CONSTRAINT "opportunities_sourceMessageId_fkey" FOREIGN KEY ("sourceMessageId") REFERENCES messages(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY opportunity_comment_reactions
    ADD CONSTRAINT "opportunity_comment_reactions_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES opportunity_comments(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY opportunity_comment_reactions
    ADD CONSTRAINT "opportunity_comment_reactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY opportunity_comments
    ADD CONSTRAINT "opportunity_comments_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY opportunity_comments
    ADD CONSTRAINT "opportunity_comments_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES opportunities(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY password_reset_tokens
    ADD CONSTRAINT "password_reset_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY personal_access_tokens
    ADD CONSTRAINT "personal_access_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY platform_handles
    ADD CONSTRAINT "platform_handles_accountContactId_fkey" FOREIGN KEY ("accountContactId") REFERENCES account_contacts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY platform_handles
    ADD CONSTRAINT "platform_handles_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY portfolio_assets
    ADD CONSTRAINT "portfolio_assets_attachmentId_fkey" FOREIGN KEY ("attachmentId") REFERENCES attachments(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY portfolio_assets
    ADD CONSTRAINT "portfolio_assets_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES portfolio_entries(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY portfolio_claims
    ADD CONSTRAINT "portfolio_claims_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES portfolio_entries(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY portfolio_entries
    ADD CONSTRAINT "portfolio_entries_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY portfolio_entries
    ADD CONSTRAINT "portfolio_entries_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY portfolio_entries
    ADD CONSTRAINT "portfolio_entries_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY portfolio_entries
    ADD CONSTRAINT "portfolio_entries_publishedById_fkey" FOREIGN KEY ("publishedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY portfolio_entries
    ADD CONSTRAINT "portfolio_entries_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY portfolio_entry_terms
    ADD CONSTRAINT "portfolio_entry_terms_portfolioId_fkey" FOREIGN KEY ("portfolioId") REFERENCES portfolio_entries(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY portfolio_entry_terms
    ADD CONSTRAINT "portfolio_entry_terms_termId_fkey" FOREIGN KEY ("termId") REFERENCES portfolio_terms(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY portfolio_migration_items
    ADD CONSTRAINT "portfolio_migration_items_runId_fkey" FOREIGN KEY ("runId") REFERENCES portfolio_migration_runs(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY positions
    ADD CONSTRAINT "positions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY project_credential_shares
    ADD CONSTRAINT "project_credential_shares_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY project_credential_shares
    ADD CONSTRAINT "project_credential_shares_credentialId_fkey" FOREIGN KEY ("credentialId") REFERENCES project_credentials(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY project_credential_shares
    ADD CONSTRAINT "project_credential_shares_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY project_credentials
    ADD CONSTRAINT "project_credentials_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY project_credentials
    ADD CONSTRAINT "project_credentials_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY project_credentials
    ADD CONSTRAINT "project_credentials_environmentId_fkey" FOREIGN KEY ("environmentId") REFERENCES vault_environments(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY project_credentials
    ADD CONSTRAINT "project_credentials_extractedFromMessageId_fkey" FOREIGN KEY ("extractedFromMessageId") REFERENCES messages(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY project_credentials
    ADD CONSTRAINT "project_credentials_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY project_members
    ADD CONSTRAINT "project_members_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY project_members
    ADD CONSTRAINT "project_members_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY project_members
    ADD CONSTRAINT "project_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY project_repositories
    ADD CONSTRAINT "project_repositories_githubInstallationId_fkey" FOREIGN KEY ("githubInstallationId") REFERENCES github_installations("githubInstallationId") ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY project_repositories
    ADD CONSTRAINT "project_repositories_linkedById_fkey" FOREIGN KEY ("linkedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY project_repositories
    ADD CONSTRAINT "project_repositories_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY projects
    ADD CONSTRAINT "projects_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY projects
    ADD CONSTRAINT "projects_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY push_subscriptions
    ADD CONSTRAINT "push_subscriptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY questions
    ADD CONSTRAINT "questions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY rich_text_revision_contributors
    ADD CONSTRAINT "rich_text_revision_contributors_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES rich_text_revisions(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY rich_text_revision_contributors
    ADD CONSTRAINT "rich_text_revision_contributors_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY rich_text_revisions
    ADD CONSTRAINT "rich_text_revisions_docId_fkey" FOREIGN KEY ("docId") REFERENCES docs(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY rich_text_revisions
    ADD CONSTRAINT "rich_text_revisions_primaryEditorId_fkey" FOREIGN KEY ("primaryEditorId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY rich_text_revisions
    ADD CONSTRAINT "rich_text_revisions_restoredFromId_fkey" FOREIGN KEY ("restoredFromId") REFERENCES rich_text_revisions(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY rich_text_revisions
    ADD CONSTRAINT "rich_text_revisions_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES tasks(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY sales_channels
    ADD CONSTRAINT "sales_channels_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sales_channels
    ADD CONSTRAINT "sales_channels_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY sales_channels
    ADD CONSTRAINT "sales_channels_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY task_checklist_items
    ADD CONSTRAINT "task_checklist_items_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES tasks(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY task_collaboration_documents
    ADD CONSTRAINT "task_collaboration_documents_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES tasks(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY task_comment_reactions
    ADD CONSTRAINT "task_comment_reactions_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES task_comments(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY task_comment_reactions
    ADD CONSTRAINT "task_comment_reactions_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY task_comments
    ADD CONSTRAINT "task_comments_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY task_comments
    ADD CONSTRAINT "task_comments_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES tasks(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY task_tags
    ADD CONSTRAINT "task_tags_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES tags(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY task_tags
    ADD CONSTRAINT "task_tags_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES tasks(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY tasks
    ADD CONSTRAINT "tasks_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY tasks
    ADD CONSTRAINT "tasks_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY tasks
    ADD CONSTRAINT "tasks_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY tasks
    ADD CONSTRAINT "tasks_deliverableId_fkey" FOREIGN KEY ("deliverableId") REFERENCES deliverables(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY tasks
    ADD CONSTRAINT "tasks_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY team_members
    ADD CONSTRAINT "team_members_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES teams(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY team_members
    ADD CONSTRAINT "team_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY teams_chat_sources
    ADD CONSTRAINT "teams_chat_sources_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES teams_chats(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY teams_chat_sources
    ADD CONSTRAINT "teams_chat_sources_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES teams_connections(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY teams_chats
    ADD CONSTRAINT "teams_chats_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY teams_chats
    ADD CONSTRAINT "teams_chats_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY teams_connections
    ADD CONSTRAINT "teams_connections_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY teams
    ADD CONSTRAINT "teams_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY teams_messages
    ADD CONSTRAINT "teams_messages_chatId_fkey" FOREIGN KEY ("chatId") REFERENCES teams_chats(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY teams_oauth_states
    ADD CONSTRAINT "teams_oauth_states_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY teams
    ADD CONSTRAINT "teams_teamLeadId_fkey" FOREIGN KEY ("teamLeadId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY thread_reads
    ADD CONSTRAINT "thread_reads_parentMessageId_fkey" FOREIGN KEY ("parentMessageId") REFERENCES messages(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY thread_reads
    ADD CONSTRAINT "thread_reads_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY time_entries
    ADD CONSTRAINT "time_entries_deliverableId_fkey" FOREIGN KEY ("deliverableId") REFERENCES deliverables(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY time_entries
    ADD CONSTRAINT "time_entries_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY time_entries
    ADD CONSTRAINT "time_entries_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES tasks(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY time_entries
    ADD CONSTRAINT "time_entries_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY user_invites
    ADD CONSTRAINT "user_invites_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY user_invites
    ADD CONSTRAINT "user_invites_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY user_pinned_conversations
    ADD CONSTRAINT "user_pinned_conversations_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES conversations(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY user_pinned_conversations
    ADD CONSTRAINT "user_pinned_conversations_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY user_view_preferences
    ADD CONSTRAINT "user_view_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY users
    ADD CONSTRAINT "users_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY users
    ADD CONSTRAINT "users_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES shifts(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY users
    ADD CONSTRAINT "users_teamLeadId_fkey" FOREIGN KEY ("teamLeadId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY vault_environment_shares
    ADD CONSTRAINT "vault_environment_shares_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY vault_environment_shares
    ADD CONSTRAINT "vault_environment_shares_environmentId_fkey" FOREIGN KEY ("environmentId") REFERENCES vault_environments(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY vault_environment_shares
    ADD CONSTRAINT "vault_environment_shares_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY vault_environments
    ADD CONSTRAINT "vault_environments_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES accounts(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY vault_environments
    ADD CONSTRAINT "vault_environments_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE ONLY vault_environments
    ADD CONSTRAINT "vault_environments_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES projects(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY work_day_audit_events
    ADD CONSTRAINT "work_day_audit_events_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY work_day_audit_events
    ADD CONSTRAINT "work_day_audit_events_workDayStatusId_fkey" FOREIGN KEY ("workDayStatusId") REFERENCES work_day_statuses(id) ON UPDATE CASCADE ON DELETE CASCADE;

ALTER TABLE ONLY work_day_statuses
    ADD CONSTRAINT "work_day_statuses_overrideById_fkey" FOREIGN KEY ("overrideById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY work_day_statuses
    ADD CONSTRAINT "work_day_statuses_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES users(id) ON UPDATE CASCADE ON DELETE SET NULL;

ALTER TABLE ONLY work_day_statuses
    ADD CONSTRAINT "work_day_statuses_userId_fkey" FOREIGN KEY ("userId") REFERENCES users(id) ON UPDATE CASCADE ON DELETE RESTRICT;

-- The built-in assistant user (Ghazi). It has no password and cannot sign in.
INSERT INTO users (id, email, "passwordHash", "firstName", "lastName", role, "hideFinance", "createdAt", "updatedAt")
VALUES ('0a9b1c2d-0000-4000-8000-000000000001', 'ghazi@system.agencyos', '', 'Ghazi', '', 'OWNER', true, now(), now());
