-- New students may register without a college; they fill it in later on their profile.
ALTER TABLE students
    ALTER COLUMN institution_id DROP NOT NULL;
