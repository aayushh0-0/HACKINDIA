-- Faculty may register without an institution; they set it later from Home.
ALTER TABLE faculty
    ALTER COLUMN institution_id DROP NOT NULL;
