-- =====================================================================
--  Student360 — database presentation queries (MySQL)
--  Database: student360_db   (created by Flyway on first app start)
--  Run in MySQL Workbench / IntelliJ Database tool / mysql CLI, top to bottom.
-- =====================================================================

USE student360_db;

-- ---------------------------------------------------------------------
-- PART 1. OVERVIEW: what is in the database
-- ---------------------------------------------------------------------

-- 1.1 All tables
SHOW TABLES;

-- 1.2 Every table with its row count (exact counts)
SELECT 'users' AS table_name, COUNT(*) AS total_rows FROM users
UNION ALL SELECT 'students', COUNT(*) FROM students
UNION ALL SELECT 'faculty', COUNT(*) FROM faculty
UNION ALL SELECT 'parents', COUNT(*) FROM parents
UNION ALL SELECT 'recruiters', COUNT(*) FROM recruiters
UNION ALL SELECT 'administrations', COUNT(*) FROM administrations
UNION ALL SELECT 'institutions', COUNT(*) FROM institutions
UNION ALL SELECT 'career_goals', COUNT(*) FROM career_goals
UNION ALL SELECT 'skills', COUNT(*) FROM skills
UNION ALL SELECT 'goal_skills', COUNT(*) FROM goal_skills
UNION ALL SELECT 'student_skills', COUNT(*) FROM student_skills
UNION ALL SELECT 'academic_scores', COUNT(*) FROM academic_scores
UNION ALL SELECT 'achievements', COUNT(*) FROM achievements
UNION ALL SELECT 'opportunities', COUNT(*) FROM opportunities
UNION ALL SELECT 'opportunity_skills', COUNT(*) FROM opportunity_skills
UNION ALL SELECT 'applications', COUNT(*) FROM applications
UNION ALL SELECT 'meetings', COUNT(*) FROM meetings
UNION ALL SELECT 'parent_students', COUNT(*) FROM parent_students
UNION ALL SELECT 'academic_submissions', COUNT(*) FROM academic_submissions
UNION ALL SELECT 'cocurricular_activities', COUNT(*) FROM cocurricular_activities
UNION ALL SELECT 'notifications', COUNT(*) FROM notifications
UNION ALL SELECT 'recruitment_offers', COUNT(*) FROM recruitment_offers
UNION ALL SELECT 'resume_analyses', COUNT(*) FROM resume_analyses;

-- 1.3 Structure of the core tables
DESCRIBE users;
DESCRIBE students;
DESCRIBE academic_submissions;

-- 1.4 All relationships (foreign keys) in one view — use this for the ER explanation
SELECT table_name AS child_table, column_name AS fk_column,
       referenced_table_name AS parent_table, referenced_column_name AS parent_column
FROM information_schema.key_column_usage
WHERE table_schema = 'student360_db' AND referenced_table_name IS NOT NULL
ORDER BY parent_table, child_table;

-- 1.5 Migration history (shows the schema is version-controlled with Flyway)
SELECT installed_rank, version, description, installed_on, success
FROM flyway_schema_history ORDER BY installed_rank;

-- ---------------------------------------------------------------------
-- PART 2. USERS & ROLES
-- ---------------------------------------------------------------------

-- 2.1 How many accounts per role
SELECT role, COUNT(*) AS accounts FROM users GROUP BY role ORDER BY accounts DESC;

-- 2.2 User list (never show password_hash in a demo; it is BCrypt-hashed anyway)
SELECT id, name, email, role, active, created_at FROM users ORDER BY role, name;

-- 2.3 Faculty with their institution and department
SELECT f.id AS faculty_id, u.name, u.email, f.department, i.name AS institution
FROM faculty f
JOIN users u ON u.id = f.user_id
LEFT JOIN institutions i ON i.id = f.institution_id;

-- 2.4 Parents, recruiters and admins (role profile tables)
SELECT 'PARENT' AS role, u.name, u.email, NULL AS extra FROM parents p JOIN users u ON u.id = p.user_id
UNION ALL
SELECT 'RECRUITER', u.name, u.email, r.company FROM recruiters r JOIN users u ON u.id = r.user_id
UNION ALL
SELECT 'ADMIN', u.name, u.email, a.designation FROM administrations a JOIN users u ON u.id = a.user_id;

-- ---------------------------------------------------------------------
-- PART 3. STUDENTS
-- ---------------------------------------------------------------------

-- 3.1 Full student profile: login + institution + career goal + mentor
SELECT s.id AS student_id, u.name AS student, u.email, s.course, s.academic_year,
       i.name AS institution, g.name AS career_goal, mu.name AS mentor, s.status
FROM students s
JOIN users u            ON u.id = s.user_id
LEFT JOIN institutions i ON i.id = s.institution_id
JOIN career_goals g     ON g.id = s.goal_id
LEFT JOIN faculty m     ON m.id = s.mentor_id
LEFT JOIN users mu      ON mu.id = m.user_id
ORDER BY s.id;

-- 3.2 Students by status (ON_TRACK / NEEDS_ATTENTION / AT_RISK)
SELECT status, COUNT(*) AS students FROM students GROUP BY status;

-- 3.3 Students who need help, with the reason
SELECT u.name, s.status, s.status_note
FROM students s JOIN users u ON u.id = s.user_id
WHERE s.status IN ('AT_RISK', 'NEEDS_ATTENTION')
ORDER BY FIELD(s.status, 'AT_RISK', 'NEEDS_ATTENTION'), u.name;

-- 3.4 How many students each mentor looks after
SELECT mu.name AS mentor, f.department, COUNT(s.id) AS mentees,
       SUM(s.status = 'AT_RISK') AS at_risk
FROM faculty f
JOIN users mu ON mu.id = f.user_id
LEFT JOIN students s ON s.mentor_id = f.id
GROUP BY f.id, mu.name, f.department
ORDER BY mentees DESC;

-- 3.5 Students per career goal
SELECT g.name AS career_goal, g.field, COUNT(s.id) AS students
FROM career_goals g LEFT JOIN students s ON s.goal_id = g.id
GROUP BY g.id, g.name, g.field ORDER BY students DESC;

-- ---------------------------------------------------------------------
-- PART 4. ACADEMICS & ACHIEVEMENTS
-- ---------------------------------------------------------------------

-- 4.1 Average score per student (top 10)
SELECT u.name, ROUND(AVG(a.score), 1) AS avg_score, COUNT(*) AS subjects
FROM academic_scores a
JOIN students s ON s.id = a.student_id
JOIN users u ON u.id = s.user_id
GROUP BY s.id, u.name
ORDER BY avg_score DESC
LIMIT 10;

-- 4.2 Average score per subject
SELECT subject, ROUND(AVG(score), 1) AS avg_score, MIN(score) AS lowest, MAX(score) AS highest
FROM academic_scores GROUP BY subject ORDER BY avg_score DESC;

-- 4.3 Does academic performance match the student status?
SELECT s.status, ROUND(AVG(a.score), 1) AS avg_score
FROM students s JOIN academic_scores a ON a.student_id = s.id
GROUP BY s.status ORDER BY avg_score DESC;

-- 4.4 Achievements by type
SELECT type, COUNT(*) AS total FROM achievements GROUP BY type ORDER BY total DESC;

-- 4.5 Students with the most achievements
SELECT u.name, COUNT(*) AS achievements,
       GROUP_CONCAT(DISTINCT ac.type ORDER BY ac.type) AS types
FROM achievements ac
JOIN students s ON s.id = ac.student_id
JOIN users u ON u.id = s.user_id
GROUP BY s.id, u.name
ORDER BY achievements DESC
LIMIT 10;

-- ---------------------------------------------------------------------
-- PART 5. SKILLS & SKILL-GAP ANALYSIS (the many-to-many tables)
-- ---------------------------------------------------------------------

-- 5.1 Skill catalogue
SELECT category, COUNT(*) AS skills, GROUP_CONCAT(name ORDER BY name SEPARATOR ', ') AS names
FROM skills GROUP BY category;

-- 5.2 Skills each career goal needs (goal_skills)
SELECT g.name AS career_goal, sk.name AS skill, gs.peer_pct AS peers_with_skill_pct
FROM goal_skills gs
JOIN career_goals g ON g.id = gs.goal_id
JOIN skills sk ON sk.id = gs.skill_id
ORDER BY g.name, gs.peer_pct DESC;

-- 5.3 One student's skills with proficiency (change the id)
SELECT u.name, sk.name AS skill, sk.category, ss.proficiency
FROM student_skills ss
JOIN students s ON s.id = ss.student_id
JOIN users u ON u.id = s.user_id
JOIN skills sk ON sk.id = ss.skill_id
WHERE s.id = 1
ORDER BY ss.proficiency DESC;

-- 5.4 SKILL GAP: skills a student's career goal needs but the student does not have
SELECT u.name AS student, g.name AS career_goal, sk.name AS missing_skill, gs.peer_pct
FROM students s
JOIN users u ON u.id = s.user_id
JOIN career_goals g ON g.id = s.goal_id
JOIN goal_skills gs ON gs.goal_id = g.id
JOIN skills sk ON sk.id = gs.skill_id
LEFT JOIN student_skills ss ON ss.student_id = s.id AND ss.skill_id = gs.skill_id
WHERE s.id = 1 AND ss.skill_id IS NULL
ORDER BY gs.peer_pct DESC;

-- 5.5 Most common skills among students
SELECT sk.name, COUNT(*) AS students, ROUND(AVG(ss.proficiency)) AS avg_proficiency
FROM student_skills ss JOIN skills sk ON sk.id = ss.skill_id
GROUP BY sk.id, sk.name ORDER BY students DESC LIMIT 10;

-- ---------------------------------------------------------------------
-- PART 6. OPPORTUNITIES, APPLICATIONS & MEETINGS
-- ---------------------------------------------------------------------

-- 6.1 Opportunities by type and status
SELECT type, status, COUNT(*) AS total FROM opportunities GROUP BY type, status ORDER BY type, status;

-- 6.2 Open opportunities with required skills, nearest deadline first
SELECT o.title, o.org, o.type, o.mode, o.deadline,
       GROUP_CONCAT(sk.name ORDER BY sk.name SEPARATOR ', ') AS required_skills
FROM opportunities o
LEFT JOIN opportunity_skills os ON os.opportunity_id = o.id
LEFT JOIN skills sk ON sk.id = os.skill_id
WHERE o.status IN ('UPCOMING', 'ONGOING')
GROUP BY o.id, o.title, o.org, o.type, o.mode, o.deadline
ORDER BY o.deadline IS NULL, o.deadline;

-- 6.3 Opportunity match: how many required skills student 1 already has
SELECT o.title, o.type,
       COUNT(os.skill_id) AS required,
       COUNT(ss.skill_id) AS student_has,
       ROUND(100 * COUNT(ss.skill_id) / NULLIF(COUNT(os.skill_id), 0)) AS match_pct
FROM opportunities o
JOIN opportunity_skills os ON os.opportunity_id = o.id
LEFT JOIN student_skills ss ON ss.skill_id = os.skill_id AND ss.student_id = 1
GROUP BY o.id, o.title, o.type
ORDER BY match_pct DESC;

-- 6.4 Applications (student -> opportunity)
SELECT u.name AS student, o.title, o.org, ap.status, ap.applied_at
FROM applications ap
JOIN students s ON s.id = ap.student_id
JOIN users u ON u.id = s.user_id
JOIN opportunities o ON o.id = ap.opportunity_id
ORDER BY ap.applied_at DESC;

-- 6.5 Mentor meetings
SELECT m.meeting_date, m.meeting_time, m.duration_min, m.mode, m.status, m.title,
       su.name AS student, fu.name AS faculty
FROM meetings m
JOIN students s ON s.id = m.student_id
JOIN users su ON su.id = s.user_id
JOIN faculty f ON f.id = m.faculty_id
JOIN users fu ON fu.id = f.user_id
ORDER BY m.meeting_date, m.meeting_time;

-- 6.6 Parent -> child link
SELECT pu.name AS parent, ps.relation, su.name AS child
FROM parent_students ps
JOIN parents p ON p.id = ps.parent_id
JOIN users pu ON pu.id = p.user_id
JOIN students s ON s.id = ps.student_id
JOIN users su ON su.id = s.user_id;

-- ---------------------------------------------------------------------
-- PART 7. PORTFOLIO RECORDS (JSON payload tables)
--   academic_submissions, cocurricular_activities, notifications,
--   recruitment_offers, resume_analyses all share one shape:
--   id (from the browser), student_id, status, payload (JSON), timestamps
-- ---------------------------------------------------------------------

-- 7.1 Academic document submissions, reading fields out of the JSON
SELECT a.id, u.name AS student, a.status,
       JSON_UNQUOTE(JSON_EXTRACT(a.payload, '$.documentType')) AS document_type,
       JSON_UNQUOTE(JSON_EXTRACT(a.payload, '$.semester'))     AS semester,
       JSON_UNQUOTE(JSON_EXTRACT(a.payload, '$.grade'))        AS grade,
       a.created_at
FROM academic_submissions a
JOIN students s ON s.id = a.student_id
JOIN users u ON u.id = s.user_id
ORDER BY a.created_at DESC;

-- 7.2 Verification workload: submissions by status
SELECT status, COUNT(*) AS submissions FROM academic_submissions GROUP BY status;

-- 7.3 Co-curricular activities
SELECT c.id, u.name AS student, c.status,
       JSON_UNQUOTE(JSON_EXTRACT(c.payload, '$.activityType')) AS activity,
       JSON_UNQUOTE(JSON_EXTRACT(c.payload, '$.title'))        AS title,
       JSON_UNQUOTE(JSON_EXTRACT(c.payload, '$.outcome'))      AS outcome
FROM cocurricular_activities c
JOIN students s ON s.id = c.student_id
JOIN users u ON u.id = s.user_id;

-- 7.4 Record counts across all five portfolio tables
SELECT 'academic_submissions' AS record_type, COUNT(*) AS total FROM academic_submissions
UNION ALL SELECT 'cocurricular_activities', COUNT(*) FROM cocurricular_activities
UNION ALL SELECT 'notifications', COUNT(*) FROM notifications
UNION ALL SELECT 'recruitment_offers', COUNT(*) FROM recruitment_offers
UNION ALL SELECT 'resume_analyses', COUNT(*) FROM resume_analyses;

-- ---------------------------------------------------------------------
-- PART 8. ONE-SCREEN DASHBOARD (good closing query)
-- ---------------------------------------------------------------------
SELECT
  (SELECT COUNT(*) FROM students)                                  AS total_students,
  (SELECT COUNT(*) FROM students WHERE status = 'AT_RISK')         AS at_risk,
  (SELECT COUNT(*) FROM faculty)                                   AS faculty,
  (SELECT ROUND(AVG(score), 1) FROM academic_scores)               AS avg_score,
  (SELECT COUNT(*) FROM achievements)                              AS achievements,
  (SELECT COUNT(*) FROM opportunities WHERE status <> 'CLOSED')    AS open_opportunities,
  (SELECT COUNT(*) FROM academic_submissions WHERE status = 'PENDING_REVIEW') AS pending_verifications;
