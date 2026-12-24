-- Removes the Hiring module. Its rows are deleted with the tables.
-- Children first, so no CASCADE is needed and nothing outside this list can be dropped.
DROP TABLE IF EXISTS "interview_question_responses";
DROP TABLE IF EXISTS "candidate_stage_interviewers";
DROP TABLE IF EXISTS "candidate_resume_extractions";
DROP TABLE IF EXISTS "hiring_email_imports";
DROP TABLE IF EXISTS "hiring_email_dismissals";
DROP TABLE IF EXISTS "interviews";
DROP TABLE IF EXISTS "questions";
DROP TABLE IF EXISTS "candidates";
DROP TABLE IF EXISTS "job_openings";
DROP TABLE IF EXISTS "positions";

DROP TYPE IF EXISTS "CandidateResumeExtractionStatus";
DROP TYPE IF EXISTS "CandidateStatus";
DROP TYPE IF EXISTS "InterviewResponseRating";
DROP TYPE IF EXISTS "InterviewStatus";
DROP TYPE IF EXISTS "JobOpeningStatus";
DROP TYPE IF EXISTS "PositionStatus";
DROP TYPE IF EXISTS "QuestionCategory";
DROP TYPE IF EXISTS "QuestionInterviewType";
