# Student360: round-by-round feature plan

Problem statement: *Centralised Student Portfolio for Skill Development, Mentorship & Opportunity Matching.*

There are **3 evaluation rounds**. Each round builds on the one before it.

| Round | Theme | One-line pitch |
|---|---|---|
| Round 1 | One portfolio + skill intelligence | "Every student's profile in one place, and we tell them what to learn next and who is falling behind." |
| Round 2 | Mentorship + verified records | "Faculty verify records and mentor students; resumes are analysed automatically." |
| Final | AI + industry | "An AI mentor for students and a talent search for recruiters." |

## Rounds on the 13th Protocol schedule (28–29 Nov 2026, KCC Institute, Greater Noida)

| Round | Folder | Build window | Shown at |
|---|---|---|---|
| Round 1 | `1-Round1_Mentor-Round-1` | Sat 28 Nov, 11:00 AM – 3:30 PM (around lunch) | **Mentor Round 1**, Sat 3:30 – 6:00 PM |
| Round 2 | `2-Round2_Mentor-Round-2` | Sat, 6:00 PM – Sun 1:00 AM (around dinner) | **Mentor Round 2**, Sun 29 Nov, 1:00 – 3:00 AM |
| Final | `3-Final_Judging-Round` | Sun, 3:00 – 7:00 AM | **Judging Round**, Sun 9:00 – 11:00 AM (shortlist announced 7:00 – 9:00 AM) |

Each folder is locked to its round and is a complete project. Open it in IntelliJ, run `Student360Application`,
then open **http://localhost:8080**. Run one folder at a time (port 8080). All folders share the `student360_db` database.

---

## Round 1: "One portfolio + skill intelligence"

| Feature | Page | Roles |
|---|---|---|
| Sign in / register with role selection, phone validation | `index.html` | all |
| One-click demo logins (Student, Parent, Faculty) | `index.html` | all |
| Role-based access control (each role only sees its pages; checked on the server) | all pages | all |
| Role-aware Home dashboard (faculty sees class snapshot: on-track / needs attention / at-risk) | `home.html` | all |
| Profile built from the resume: the student uploads a resume (PDF/TXT or pasted text), skills are extracted and each skill's proficiency is calculated from evidence (listed 30 · used in a project/job +20 · action words +10 · repeated mentions up to +15 · achievement proof (certificate or link) naming the skill +20 · internship/job +5, max 100). Skills can't be typed in by hand. Until the first resume, only personal & education details show and the student is marked at risk | `profile.html` | student uploads; parent & faculty view |
| Resume is uploaded **once**. After that the profile (and the auto-built resume) keeps growing from achievements: skills named in an achievement are added (e.g. "5 stars in Problem Solving on HackerRank" → Problem Solving; "1800 rating on LeetCode" → Problem Solving) and existing skills are re-scored | `profile.html` | student |
| Achievements with proof: a certificate (PDF/image, max 5 MB) **or** a profile link (HackerRank, LeetCode…), at least one; click an achievement to view the certificate or open the link | `profile.html` | student uploads; parent, faculty & recruiter view |
| Faculty student switcher (view any student's profile) | `profile.html` | faculty |
| Auto-built resume from the profile, downloadable as PDF | `resume.html` | student, faculty |
| Database with 48 demo students across 6 career tracks | `db/migration` | n/a |
| Skill Graph: radar chart of the student's skills against the career-track benchmark | `skill-graph.html` | student, parent, faculty |
| Goal-Fit / Skill Index score (0–100%) | `skill-graph.html` | student, parent, faculty |
| Personalised Roadmap: next best skill to learn, ordered by gap to benchmark | `roadmap.html` | student, parent, faculty |
| Opportunity matching: hackathons, internships and jobs ranked by skill match, with filters and deadline countdown | `opportunities.html` | student, parent, faculty |
| Class Analytics: at-risk detection (skill index < 45 or academic average < 55 → at risk; below 70 → needs attention), auto-generated root cause per student | `analytics.html` | faculty |
| Opportunity Inequality Detector: flags students who apply far less than peers with the same skill level | `opportunities.html`, `analytics.html` | faculty, student |

**Demo flow:** register a new student (only personal details, at risk) → upload a resume → profile is built from the extracted skills → the upload option disappears → add "5 stars in Problem Solving on HackerRank" with a profile link → Problem Solving appears on the profile and the resume → click the achievement to open the link. Then log in as Aarav → Resume → Download PDF →
Skill Graph shows a gap → Roadmap says what to learn next → Opportunities shows what the student qualifies for.
Then log in as Parent (same data, read-only). Then log in as Faculty → Home snapshot →
Class Analytics → drill into an at-risk student → see the root cause and the inequality flag.

## Round 2: "Mentorship & verified records"

| Feature | Page | Roles |
|---|---|---|
| ATS compatibility score for the uploaded resume (skill extraction itself is already in Round 1) | `profile.html` | student |
| Academic records: upload marksheets/certificates (APAAR), with in-browser document preview | `academic.html` | student uploads; parent views |
| Faculty verification queue: Verify / Reject / Request correction / Mark under review, with notes | `academic.html` | faculty |
| Co-curricular activities with the same verification workflow | `cocurricular.html` | all three |
| Mentorship meetings: faculty schedule sessions; students & parents see upcoming / completed | `meetings.html` | faculty books; student, parent view |
| Assign mentors: search students, assign to any faculty | `assign-mentors.html` | faculty |

**Demo flow:** student uploads a resume and watches skills get extracted → uploads a marksheet →
faculty verifies it → the verified badge shows on the Resume. Then schedule a mentoring meeting
for an at-risk student (from Class Analytics or Meetings).

## Final round: "AI + industry"

| Feature | Page | Roles |
|---|---|---|
| AI Career Tutor (Gemini): knows the student's goal and skills, suggested questions, saved chat | `tutor.html` | student |
| Recruiter role + Talent Search: rank students for a role by skill match | `recruiter.html` | recruiter |
| Recruitment offers → notification on the student's Home | `recruiter.html`, `home.html` | recruiter, student |
| Google sign-up | `index.html` | all |

**Demo flow:** recruiter searches "Backend intern" → sends an offer → student logs in and sees
it on Home → asks the AI Tutor "How should I prepare for this interview?".

---

## Team split (2 backend/ML + 2 frontend)

B1, B2 = strong in backend & ML. F1, F2 = strong in frontend, know basic backend/ML.
Each round, a backend person owns the logic and a frontend person owns the screen for the same feature,
so every feature has one person who can explain *how it works* and one who can demo it.

| Round | B1 (backend/ML) | B2 (backend/ML) | F1 (frontend) | F2 (frontend) |
|---|---|---|---|---|
| **Round 1**<br>Mentor Round 1 | Login and roles: who can open which page, sign-up checks + Skill Index formula + Roadmap (picks the next skill by gap) + at-risk detection + Opportunity Inequality Detector | Data model and the 48 demo students + how opportunities are matched to skills + resume skill extraction (profile built from resume) + certificate storage | Login/register page + Home dashboard + Skill Graph and Roadmap screens | Profile page (resume upload, achievement certificates & viewer) + Resume page with PDF download + Opportunities page + Class Analytics screen |
| **Round 2**<br>Mentor Round 2 | Not present (all B1 features already shown in Round 1) | ATS score for the resume + how records get verified (statuses, faculty notes) + document storage | Academic Records + Co-curricular pages | ATS panel on Profile + Meetings + Assign Mentors |
| **Final**<br>Judging Round | AI Tutor backend: Gemini, the prompt with the student's details | Recruiter candidate ranking + offers and notifications | AI Tutor chat screen | Talent Search screen, offer notifications on Home, Google sign-up |

In Q&A, "how does it work?" questions go to B1/B2; "show me" goes to F1/F2.
