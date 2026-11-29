-- Final round: Google Meet link for each mentorship meeting, and the AI tutor's chat history.
ALTER TABLE meetings ADD COLUMN meet_link VARCHAR(255) NULL;
ALTER TABLE meetings ADD COLUMN calendar_event_id VARCHAR(255) NULL;

-- Every message of a student's conversation with the AI tutor, oldest first.
-- The whole history is sent to Gemini with each new question, so the tutor remembers the conversation.
CREATE TABLE tutor_messages (
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    student_id BIGINT       NOT NULL,
    role       VARCHAR(16)  NOT NULL,
    content    LONGTEXT     NOT NULL,
    created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_tutor_messages_student FOREIGN KEY (student_id) REFERENCES students (id) ON DELETE CASCADE
);
CREATE INDEX idx_tutor_messages_student_id ON tutor_messages (student_id);
