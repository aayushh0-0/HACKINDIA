-- Faculty may register without an institution; they set it later from Home.
ALTER TABLE faculty
    MODIFY institution_id BIGINT NULL;
