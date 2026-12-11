-- Apply ONCE to an existing legacy CREW_FEEDBACK_DB before deploying the consolidated inbox.
-- Pause administrator status writes until the new deployment is verified.
-- Keep the legacy review table until post-deployment validation; see docs/CREW_FEEDBACK.md.
ALTER TABLE crew_feedback ADD COLUMN status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','working','done'));
ALTER TABLE crew_feedback ADD COLUMN reviewed_at TEXT;
UPDATE crew_feedback
SET status = (SELECT status FROM crew_feedback_review WHERE feedback_id = crew_feedback.id),
    reviewed_at = (SELECT updated_at FROM crew_feedback_review WHERE feedback_id = crew_feedback.id)
WHERE EXISTS (SELECT 1 FROM crew_feedback_review WHERE feedback_id = crew_feedback.id);
