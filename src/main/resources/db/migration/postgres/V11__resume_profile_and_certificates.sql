-- Round 1 changes (see the MySQL version for details)
ALTER TABLE students ADD COLUMN resume_uploaded BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE students SET resume_uploaded = TRUE WHERE id IN (SELECT DISTINCT student_id FROM student_skills);

CREATE TABLE achievement_certificates (
    achievement_id BIGINT       NOT NULL,
    file_name      VARCHAR(255) NOT NULL,
    content_type   VARCHAR(100) NOT NULL,
    data           BYTEA        NOT NULL,
    uploaded_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (achievement_id),
    CONSTRAINT fk_certificate_achievement FOREIGN KEY (achievement_id) REFERENCES achievements (id) ON DELETE CASCADE
);
