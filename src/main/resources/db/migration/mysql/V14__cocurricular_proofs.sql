CREATE TABLE cocurricular_proofs (
    submission_id VARCHAR(64)  NOT NULL,
    file_name     VARCHAR(255) NOT NULL,
    content_type  VARCHAR(100) NOT NULL,
    data          LONGBLOB     NOT NULL,
    uploaded_at   TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (submission_id),
    CONSTRAINT fk_cocurricular_proof_submission FOREIGN KEY (submission_id)
        REFERENCES cocurricular_activities (id) ON DELETE CASCADE
);
