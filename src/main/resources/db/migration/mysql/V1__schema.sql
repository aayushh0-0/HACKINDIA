-- Avenza schema (MySQL)

CREATE TABLE institutions (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    name        VARCHAR(255) NOT NULL,
    tier        VARCHAR(32)  NOT NULL,
    city        VARCHAR(255),
    PRIMARY KEY (id)
);

CREATE TABLE users (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    email         VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name          VARCHAR(255) NOT NULL,
    phone         VARCHAR(32),
    role          VARCHAR(32)  NOT NULL,
    active        TINYINT(1)   NOT NULL DEFAULT 1,
    created_at    TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_email (email)
);

CREATE TABLE career_goals (
    id             BIGINT       NOT NULL AUTO_INCREMENT,
    slug           VARCHAR(64)  NOT NULL,
    name           VARCHAR(255) NOT NULL,
    field          VARCHAR(64)  NOT NULL,
    default_course VARCHAR(255) NOT NULL,
    icon           VARCHAR(64),
    PRIMARY KEY (id),
    UNIQUE KEY uk_career_goals_slug (slug)
);

CREATE TABLE skills (
    id       BIGINT       NOT NULL AUTO_INCREMENT,
    name     VARCHAR(255) NOT NULL,
    category VARCHAR(32)  NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_skills_name (name)
);

CREATE TABLE goal_skills (
    goal_id  BIGINT NOT NULL,
    skill_id BIGINT NOT NULL,
    peer_pct INT    NOT NULL,
    PRIMARY KEY (goal_id, skill_id),
    CONSTRAINT fk_goal_skills_goal FOREIGN KEY (goal_id) REFERENCES career_goals (id),
    CONSTRAINT fk_goal_skills_skill FOREIGN KEY (skill_id) REFERENCES skills (id)
);

CREATE INDEX idx_goal_skills_skill_id ON goal_skills (skill_id);

CREATE TABLE faculty (
    id             BIGINT       NOT NULL AUTO_INCREMENT,
    user_id        BIGINT       NOT NULL,
    institution_id BIGINT       NOT NULL,
    department     VARCHAR(255),
    PRIMARY KEY (id),
    UNIQUE KEY uk_faculty_user_id (user_id),
    CONSTRAINT fk_faculty_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_faculty_institution FOREIGN KEY (institution_id) REFERENCES institutions (id)
);

CREATE INDEX idx_faculty_institution_id ON faculty (institution_id);

CREATE TABLE students (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    user_id         BIGINT       NOT NULL,
    institution_id  BIGINT       NOT NULL,
    goal_id         BIGINT       NOT NULL,
    mentor_id       BIGINT,
    age             INT,
    gender          VARCHAR(32),
    course          VARCHAR(255),
    academic_year   VARCHAR(64),
    education_level VARCHAR(255),
    status          VARCHAR(32)  NOT NULL,
    status_note     TEXT,
    PRIMARY KEY (id),
    UNIQUE KEY uk_students_user_id (user_id),
    CONSTRAINT fk_students_user FOREIGN KEY (user_id) REFERENCES users (id),
    CONSTRAINT fk_students_institution FOREIGN KEY (institution_id) REFERENCES institutions (id),
    CONSTRAINT fk_students_goal FOREIGN KEY (goal_id) REFERENCES career_goals (id),
    CONSTRAINT fk_students_mentor FOREIGN KEY (mentor_id) REFERENCES faculty (id)
);

CREATE INDEX idx_students_institution_id ON students (institution_id);
CREATE INDEX idx_students_goal_id ON students (goal_id);
CREATE INDEX idx_students_mentor_id ON students (mentor_id);
CREATE INDEX idx_students_status ON students (status);

CREATE TABLE parents (
    id      BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_parents_user_id (user_id),
    CONSTRAINT fk_parents_user FOREIGN KEY (user_id) REFERENCES users (id)
);

CREATE TABLE parent_students (
    parent_id  BIGINT       NOT NULL,
    student_id BIGINT       NOT NULL,
    relation   VARCHAR(64),
    PRIMARY KEY (parent_id, student_id),
    CONSTRAINT fk_parent_students_parent FOREIGN KEY (parent_id) REFERENCES parents (id),
    CONSTRAINT fk_parent_students_student FOREIGN KEY (student_id) REFERENCES students (id)
);

CREATE INDEX idx_parent_students_student_id ON parent_students (student_id);

CREATE TABLE recruiters (
    id      BIGINT       NOT NULL AUTO_INCREMENT,
    user_id BIGINT       NOT NULL,
    company VARCHAR(255),
    PRIMARY KEY (id),
    UNIQUE KEY uk_recruiters_user_id (user_id),
    CONSTRAINT fk_recruiters_user FOREIGN KEY (user_id) REFERENCES users (id)
);

CREATE TABLE administrations (
    id               BIGINT       NOT NULL AUTO_INCREMENT,
    user_id          BIGINT       NOT NULL,
    institution_name VARCHAR(255),
    designation      VARCHAR(255),
    PRIMARY KEY (id),
    UNIQUE KEY uk_administrations_user_id (user_id),
    CONSTRAINT fk_administrations_user FOREIGN KEY (user_id) REFERENCES users (id)
);

CREATE TABLE student_skills (
    student_id   BIGINT NOT NULL,
    skill_id     BIGINT NOT NULL,
    proficiency  INT    NOT NULL,
    PRIMARY KEY (student_id, skill_id),
    CONSTRAINT fk_student_skills_student FOREIGN KEY (student_id) REFERENCES students (id),
    CONSTRAINT fk_student_skills_skill FOREIGN KEY (skill_id) REFERENCES skills (id)
);

CREATE INDEX idx_student_skills_skill_id ON student_skills (skill_id);

CREATE TABLE academic_scores (
    id         BIGINT       NOT NULL AUTO_INCREMENT,
    student_id BIGINT       NOT NULL,
    subject    VARCHAR(255) NOT NULL,
    score      INT          NOT NULL,
    term       VARCHAR(64),
    PRIMARY KEY (id),
    CONSTRAINT fk_academic_scores_student FOREIGN KEY (student_id) REFERENCES students (id)
);

CREATE INDEX idx_academic_scores_student_id ON academic_scores (student_id);

CREATE TABLE achievements (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    student_id   BIGINT       NOT NULL,
    type         VARCHAR(32)  NOT NULL,
    title        VARCHAR(255) NOT NULL,
    org          VARCHAR(255),
    detail       VARCHAR(255),
    awarded_on   DATE,
    evidence_url VARCHAR(512),
    PRIMARY KEY (id),
    CONSTRAINT fk_achievements_student FOREIGN KEY (student_id) REFERENCES students (id)
);

CREATE INDEX idx_achievements_student_id ON achievements (student_id);

CREATE TABLE opportunities (
    id          BIGINT       NOT NULL AUTO_INCREMENT,
    title       VARCHAR(255) NOT NULL,
    org         VARCHAR(255) NOT NULL,
    type        VARCHAR(32)  NOT NULL,
    mode        VARCHAR(32)  NOT NULL,
    location    VARCHAR(255),
    status      VARCHAR(32)  NOT NULL,
    deadline    DATE,
    reward      VARCHAR(255),
    description TEXT,
    PRIMARY KEY (id)
);

CREATE INDEX idx_opportunities_status ON opportunities (status);
CREATE INDEX idx_opportunities_deadline ON opportunities (deadline);

CREATE TABLE opportunity_skills (
    opportunity_id BIGINT NOT NULL,
    skill_id       BIGINT NOT NULL,
    PRIMARY KEY (opportunity_id, skill_id),
    CONSTRAINT fk_opportunity_skills_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id),
    CONSTRAINT fk_opportunity_skills_skill FOREIGN KEY (skill_id) REFERENCES skills (id)
);

CREATE INDEX idx_opportunity_skills_skill_id ON opportunity_skills (skill_id);

CREATE TABLE applications (
    id             BIGINT       NOT NULL AUTO_INCREMENT,
    student_id     BIGINT       NOT NULL,
    opportunity_id BIGINT       NOT NULL,
    status         VARCHAR(32)  NOT NULL,
    applied_at     TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    PRIMARY KEY (id),
    UNIQUE KEY uk_applications_student_opportunity (student_id, opportunity_id),
    CONSTRAINT fk_applications_student FOREIGN KEY (student_id) REFERENCES students (id),
    CONSTRAINT fk_applications_opportunity FOREIGN KEY (opportunity_id) REFERENCES opportunities (id)
);

CREATE INDEX idx_applications_opportunity_id ON applications (opportunity_id);

CREATE TABLE meetings (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    student_id   BIGINT       NOT NULL,
    faculty_id   BIGINT       NOT NULL,
    title        VARCHAR(255) NOT NULL,
    meeting_date DATE         NOT NULL,
    meeting_time TIME         NOT NULL,
    duration_min INT          NOT NULL,
    mode         VARCHAR(32)  NOT NULL,
    status       VARCHAR(32)  NOT NULL,
    notes        TEXT,
    PRIMARY KEY (id),
    CONSTRAINT fk_meetings_student FOREIGN KEY (student_id) REFERENCES students (id),
    CONSTRAINT fk_meetings_faculty FOREIGN KEY (faculty_id) REFERENCES faculty (id)
);

CREATE INDEX idx_meetings_student_id ON meetings (student_id);
CREATE INDEX idx_meetings_faculty_id ON meetings (faculty_id);
CREATE INDEX idx_meetings_meeting_date ON meetings (meeting_date);
