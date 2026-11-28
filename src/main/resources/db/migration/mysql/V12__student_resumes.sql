-- Latest resume text per student, used to calculate skill proficiency from evidence
-- (and to recalculate it when a certificate is added later).
CREATE TABLE student_resumes (
    student_id  BIGINT       NOT NULL,
    file_name   VARCHAR(255),
    resume_text LONGTEXT     NOT NULL,
    uploaded_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (student_id),
    CONSTRAINT fk_student_resumes_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
);
