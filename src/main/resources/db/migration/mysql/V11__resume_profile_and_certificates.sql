-- Round 1 changes
-- 1) A student's skill profile is built from their resume. Until a resume is uploaded,
--    only personal & education details are shown and the student is marked at risk.
--    The demo students already have skills, so they count as having uploaded a resume.
ALTER TABLE students ADD COLUMN resume_uploaded TINYINT(1) NOT NULL DEFAULT 0;
UPDATE students SET resume_uploaded = 1 WHERE id IN (SELECT DISTINCT student_id FROM student_skills);

-- 2) Certificate file for an achievement (PDF or image), stored in the database.
CREATE TABLE achievement_certificates (
    achievement_id BIGINT       NOT NULL,
    file_name      VARCHAR(255) NOT NULL,
    content_type   VARCHAR(100) NOT NULL,
    data           LONGBLOB     NOT NULL,
    uploaded_at    TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (achievement_id),
    CONSTRAINT fk_certificate_achievement FOREIGN KEY (achievement_id) REFERENCES achievements (id) ON DELETE CASCADE
);
