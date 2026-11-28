CREATE TABLE student_resumes (
    student_id  BIGINT       NOT NULL,
    file_name   VARCHAR(255),
    resume_text TEXT         NOT NULL,
    uploaded_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (student_id),
    CONSTRAINT fk_student_resumes_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
);
