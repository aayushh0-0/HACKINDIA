ALTER TABLE meetings ADD COLUMN meet_link VARCHAR(255);
ALTER TABLE meetings ADD COLUMN calendar_event_id VARCHAR(255);

CREATE TABLE tutor_messages (
    id         BIGSERIAL    NOT NULL,
    student_id BIGINT       NOT NULL,
    role       VARCHAR(16)  NOT NULL,
    content    TEXT         NOT NULL,
    created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    CONSTRAINT fk_tutor_messages_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
);
CREATE INDEX idx_tutor_messages_student_id ON tutor_messages (student_id);
