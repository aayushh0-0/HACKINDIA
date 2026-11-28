-- Student360 portfolio records (Round 2 + Final round features).
-- Core columns are typed; the rest of each record is kept as JSON in payload.

CREATE TABLE academic_submissions (
    id         VARCHAR(64)  NOT NULL,
    student_id BIGINT       NOT NULL,
    status     VARCHAR(32),
    payload    LONGTEXT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_academic_submissions_student FOREIGN KEY (student_id) REFERENCES students (id)
);
CREATE INDEX idx_academic_submissions_student_id ON academic_submissions (student_id);

CREATE TABLE cocurricular_activities (
    id         VARCHAR(64)  NOT NULL,
    student_id BIGINT       NOT NULL,
    status     VARCHAR(32),
    payload    LONGTEXT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_cocurricular_activities_student FOREIGN KEY (student_id) REFERENCES students (id)
);
CREATE INDEX idx_cocurricular_activities_student_id ON cocurricular_activities (student_id);

CREATE TABLE notifications (
    id         VARCHAR(64)  NOT NULL,
    student_id BIGINT       NOT NULL,
    status     VARCHAR(32),
    payload    LONGTEXT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_notifications_student FOREIGN KEY (student_id) REFERENCES students (id)
);
CREATE INDEX idx_notifications_student_id ON notifications (student_id);

CREATE TABLE recruitment_offers (
    id         VARCHAR(64)  NOT NULL,
    student_id BIGINT       NOT NULL,
    status     VARCHAR(32),
    payload    LONGTEXT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_recruitment_offers_student FOREIGN KEY (student_id) REFERENCES students (id)
);
CREATE INDEX idx_recruitment_offers_student_id ON recruitment_offers (student_id);

CREATE TABLE resume_analyses (
    id         VARCHAR(64)  NOT NULL,
    student_id BIGINT       NOT NULL,
    status     VARCHAR(32),
    payload    LONGTEXT NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_resume_analyses_student FOREIGN KEY (student_id) REFERENCES students (id)
);
CREATE INDEX idx_resume_analyses_student_id ON resume_analyses (student_id);

