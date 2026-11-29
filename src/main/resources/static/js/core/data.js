/* ============================================================
   Student360 data layer, backed by the Spring Boot API + MySQL.

   Pages use the same synchronous DB.* functions as the old
   prototype. Session.bootstrap() calls DB.init() first, which loads
   everything from the server into memory. Reads come from memory;
   writes update memory straight away (so the page re-renders
   instantly) and are saved to the server in the background.

   All ids are strings in the browser ("1", "acad-001"); they are
   turned into numbers only when sent to the API.
   ============================================================ */
(function (global) {
  "use strict";

  const str = (v) => (v == null ? null : String(v));
  const num = (v) => (v == null || v === "" ? null : Number(v));
  const same = (a, b) => a != null && b != null && String(a) === String(b);

  /* ---------- fixed display data ---------- */
  const SOFT_SKILLS = ["Communication", "Teamwork", "Time Management"];

  const ACHIEVEMENT_ICONS = {
    certificate: "badge-check",
    hackathon: "rocket",
    competition: "trophy",
    olympiad: "medal",
    marks: "graduation-cap",
  };

  const STATUS_META = {
    "on-track": { label: "On Track", tagClass: "success" },
    "needs-attention": { label: "Needs Attention", tagClass: "warning" },
    "at-risk": { label: "At Risk", tagClass: "danger" },
  };

  // Demo logins (seeded by Flyway, password "demo")
  const DEMO_ACCOUNTS = {
    student: { name: "Aarav Sharma", email: "aarav.sharma@glbitm.com", password: "demo", role: "student" },
    parent: { name: "Rakesh Sharma", email: "rakesh.sharma@gmail.com", password: "demo", role: "parent" },
    faculty: { name: "Dr. Meenakshi Rao", email: "meenakshi.rao@glbitm.com", password: "demo", role: "faculty" },
  };

  // Photos for the 48 seeded demo students (by name, so gender always matches).
  const PROFILE_IMAGE_MAP = {
    "Aarav Sharma": "assets/images/student_01.jpg",
    "Vivaan Mehta": "assets/images/student_02.jpg",
    "Aditya Sharma": "assets/images/student_03.jpg",
    "Vihaan Sharma": "assets/images/student_04.jpg",
    "Arjun Sharma": "assets/images/student_05.jpg",
    "Sai Sharma": "assets/images/student_06.jpg",
    "Reyansh Sharma": "assets/images/student_07.jpg",
    "Krishna Sharma": "assets/images/student_08.jpg",
    "Ishaan Sharma": "assets/images/student_09.jpg",
    "Rohan Sharma": "assets/images/student_10.jpg",
    "Kabir Sharma": "assets/images/student_11.jpg",
    "Aryan Sharma": "assets/images/student_12.jpg",
    "Advait Sharma": "assets/images/student_13.jpg",
    "Dhruv Sharma": "assets/images/student_14.jpg",
    "Yash Sharma": "assets/images/student_15.jpg",
    "Om Sharma": "assets/images/student_16.jpg",
    "Karan Sharma": "assets/images/student_17.jpg",
    "Nikhil Sharma": "assets/images/student_18.jpg",
    "Rahul Sharma": "assets/images/student_19.jpg",
    "Varun Sharma": "assets/images/student_20.jpg",
    "Siddharth Sharma": "assets/images/student_21.jpg",
    "Manav Sharma": "assets/images/student_22.jpg",
    "Devansh Sharma": "assets/images/student_23.jpg",
    "Lakshya Sharma": "assets/images/student_24.jpg",
    "Faizan Sharma": "assets/images/student_25.jpg",
    "Aditi Sharma": "assets/images/student_26.jpg",
    "Diya Sharma": "assets/images/student_27.jpg",
    "Saanvi Sharma": "assets/images/student_28.jpg",
    "Ananya Sharma": "assets/images/student_29.jpg",
    "Ishita Sharma": "assets/images/student_30.jpg",
    "Myra Sharma": "assets/images/student_31.jpg",
    "Anika Sharma": "assets/images/student_32.jpg",
    "Navya Sharma": "assets/images/student_33.jpg",
    "Kiara Sharma": "assets/images/student_34.jpg",
    "Riya Sharma": "assets/images/student_35.jpg",
    "Zara Sharma": "assets/images/student_36.jpg",
    "Meera Sharma": "assets/images/student_37.jpg",
    "Priya Sharma": "assets/images/student_38.jpg",
    "Sneha Sharma": "assets/images/student_39.jpg",
    "Neha Sharma": "assets/images/student_40.jpg",
    "Pooja Sharma": "assets/images/student_41.jpg",
    "Tanya Sharma": "assets/images/student_42.jpg",
    "Simran Sharma": "assets/images/student_43.jpg",
    "Gauri Sharma": "assets/images/student_44.jpg",
    "Aisha Sharma": "assets/images/student_45.jpg",
    "Harshita Sharma": "assets/images/student_46.jpg",
    "Tara Sharma": "assets/images/student_47.jpg",
    "Ritika Sharma": "assets/images/student_48.jpg",
  };

  /* ---------- in-memory cache (filled by init) ----------
     GOALS and OPPORTUNITIES are exported as arrays, so they are
     refilled in place rather than replaced. */
  const GOALS = [];
  const OPPORTUNITIES = [];
  let STUDENTS = [];
  let FACULTY = [];
  let MEETINGS = [];
  const RECORDS = { academic: [], cocurricular: [], notifications: [], recruitments: [], resume: [] };

  function fill(target, items) {
    target.length = 0;
    items.forEach((x) => target.push(x));
  }

  /* ---------- small helpers ---------- */
  function bandLabel(pct) {
    if (pct >= 70) return "strong";
    if (pct >= 45) return "moderate";
    return "weak";
  }

  function initials(name) {
    return String(name || "?")
      .split(" ")
      .filter(Boolean)
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }

  function notifySaveError(what, err) {
    console.error(`[Student360] could not save ${what}`, err);
    if (global.Nav && global.Nav.showToast) {
      global.Nav.showToast(`Could not save ${what} to the server: ${err.message || err}`, "error");
    }
  }

  /* ---------- server DTO → page objects ---------- */
  function mapGoal(dto) {
    return {
      id: dto.slug,
      slug: dto.slug,
      numericId: dto.id,
      name: dto.name,
      icon: dto.icon,
      field: dto.field,
      course: dto.course,
      requiredSkills: (dto.requiredSkills || []).map((rs) => ({ skill: rs.skillName, peerPct: rs.peerPct })),
    };
  }

  function mapStudentDetail(dto) {
    const id = str(dto.id);
    const n = Number(dto.id);
    const pad = String(n).padStart(3, "0");
    const course = dto.course || "";
    return {
      id,
      name: dto.name,
      avatarInitials: dto.avatarInitials || initials(dto.name),
      profileImage: PROFILE_IMAGE_MAP[dto.name] || null,
      age: dto.age,
      gender: dto.gender,
      phone: dto.phone,
      apaarId: `APAAR-2026-${String(883910245000 + n)}`,
      univRoll: `GLB/${(course || "GEN").slice(0, 3).toUpperCase()}/${2020 + (n % 6)}/${pad}`,
      education: {
        level: dto.educationLevel || "",
        course,
        year: dto.year || "",
        institution: dto.institution || "",
        tier: dto.tier || "",
      },
      goalId: dto.goalId,
      skills: (dto.skills || []).map((s) => ({ name: s.name, proficiency: s.proficiency })),
      subjects: (dto.subjects || []).map((s) => ({ name: s.name, score: s.score })),
      achievements: (dto.achievements || []).map((a) => ({
        id: str(a.id),
        type: a.type,
        title: a.title,
        org: a.org,
        detail: a.detail || "",
        date: a.date || "",
        hasCertificate: !!a.hasCertificate,
        certificateName: a.certificateName || "",
        evidenceUrl: a.evidenceUrl || "",
      })),
      status: dto.status,
      statusNote: dto.statusNote || "",
      resumeUploaded: !!dto.resumeUploaded,
      opportunityApplications: dto.opportunityApplications || 0,
      mentorId: str(dto.mentorId),
    };
  }

  function mapOpportunity(dto) {
    return {
      id: str(dto.id),
      title: dto.title,
      org: dto.org,
      type: dto.type,
      mode: dto.mode,
      location: dto.location,
      status: dto.status,
      deadline: dto.deadline,
      requiredSkills: dto.requiredSkills || [],
      reward: dto.reward,
      description: dto.description,
      matchPct: dto.matchPct,
    };
  }

  function mapFaculty(dto) {
    return { id: str(dto.id), name: dto.name, department: dto.department, email: dto.email, phone: dto.phone };
  }

  function mapMeeting(dto) {
    return {
      id: str(dto.id),
      studentId: str(dto.studentId),
      facultyName: dto.facultyName,
      title: dto.title,
      date: dto.date,
      time: dto.time,
      duration: dto.duration,
      mode: dto.mode,
      status: dto.status,
      notes: dto.notes || "",
      meetLink: dto.meetLink || null,
      studentEmail: dto.studentEmail || null,
    };
  }

  /** Records come back exactly as saved; just make sure ids are strings. */
  function normaliseRecord(r) {
    if (!r || typeof r !== "object") return r;
    r.id = str(r.id);
    if (r.studentId != null) r.studentId = str(r.studentId);
    if (r.facultyReview && r.facultyReview.facultyId != null) r.facultyReview.facultyId = str(r.facultyReview.facultyId);
    (r.reviewHistory || []).forEach((h) => {
      if (h && h.facultyId != null) h.facultyId = str(h.facultyId);
    });
    return r;
  }

  function replaceStudentInCache(dto) {
    const mapped = mapStudentDetail(dto);
    const idx = STUDENTS.findIndex((s) => s.id === mapped.id);
    if (idx >= 0) STUDENTS[idx] = mapped;
    else STUDENTS.push(mapped);
    return mapped;
  }

  /* ---------- load everything ---------- */
  async function getJson(url, fallback) {
    try {
      const res = await Api.fetch(url);
      return res.ok ? await res.json() : fallback;
    } catch (e) {
      return fallback;
    }
  }

  async function init() {
    const session = global.Session ? global.Session.getSession() : null;
    const oppQuery = session && session.studentId != null ? `?studentId=${session.studentId}` : "";

    const [goals, summaries, opps, faculty, meetings, ...records] = await Promise.all([
      getJson("/api/goals", []),
      getJson("/api/students", []),
      getJson(`/api/opportunities${oppQuery}`, []),
      getJson("/api/faculty", []),
      getJson("/api/meetings", []),
      ...Object.keys(RECORDS).map((kind) => getJson(`/api/records/${kind}`, [])),
    ]);

    fill(GOALS, goals.map(mapGoal));
    fill(OPPORTUNITIES, opps.map(mapOpportunity));
    FACULTY = faculty.map(mapFaculty);
    MEETINGS = meetings.map(mapMeeting);
    Object.keys(RECORDS).forEach((kind, i) => {
      RECORDS[kind] = (records[i] || []).map(normaliseRecord);
    });

    const details = await Promise.all(summaries.map((s) => getJson(`/api/students/${s.id}`, null)));
    STUDENTS = details.filter(Boolean).map(mapStudentDetail);
  }

  /** Public endpoints the login/register page can use before logging in. */
  async function loadGoals() {
    const goals = await getJson("/api/goals", []);
    fill(GOALS, goals.map(mapGoal));
    return GOALS;
  }

  async function loadStudentsForRegister() {
    const summaries = await getJson("/api/students/directory", []);
    return summaries.map((s) => ({ id: str(s.id), name: s.name, goalId: s.goalId }));
  }

  /* ---------- students ---------- */
  function getAllStudents() {
    return STUDENTS.slice();
  }

  function getStudent(id) {
    return STUDENTS.find((s) => same(s.id, id)) || null;
  }

  function addStudent() {
    /* students are created by the server during registration */
  }

  function mergeStudentPatch(existing, patch) {
    const next = Object.assign({}, existing);
    ["name", "age", "phone", "goalId", "skills", "achievements"].forEach((k) => {
      if (patch[k] != null) next[k] = patch[k];
    });
    if (patch.education) next.education = Object.assign({}, next.education, patch.education);
    if (patch.mentorId !== undefined) next.mentorId = str(patch.mentorId);
    return next;
  }

  /** Updates the cache now, then saves to the server. Returns the updated student. */
  function updateStudent(id, patch) {
    const existing = getStudent(id);
    if (!existing) return null;
    const optimistic = mergeStudentPatch(existing, patch);
    const idx = STUDENTS.findIndex((s) => s.id === existing.id);
    STUDENTS[idx] = optimistic;
    saveStudentPatch(existing, patch).catch((err) => notifySaveError("profile changes", err));
    return optimistic;
  }

  async function saveStudentPatch(existing, patch) {
    const id = num(existing.id);
    const body = {};
    if (patch.name != null) body.name = patch.name;
    if (patch.phone != null) body.phone = patch.phone;
    if (patch.age != null) body.age = patch.age;
    if (patch.goalId != null) body.goalId = patch.goalId;
    if (patch.education) {
      if (patch.education.course != null) body.course = patch.education.course;
      if (patch.education.year != null) body.year = patch.education.year;
      if (patch.education.level != null) body.educationLevel = patch.education.level;
      if (patch.education.institution != null) body.institution = patch.education.institution;
      if (patch.education.tier) body.tier = patch.education.tier;
    }
    if (Object.keys(body).length) {
      replaceStudentInCache(await Api.json(`/api/students/${id}`, { method: "PATCH", body: JSON.stringify(body) }));
    }

    if (patch.skills) {
      const oldSkills = existing.skills || [];
      const newNames = new Set(patch.skills.map((s) => s.name.toLowerCase()));
      for (const skill of patch.skills) {
        const prev = oldSkills.find((s) => s.name.toLowerCase() === skill.name.toLowerCase());
        if (!prev || prev.proficiency !== skill.proficiency) {
          replaceStudentInCache(
            await Api.json(`/api/students/${id}/skills`, {
              method: "PUT",
              body: JSON.stringify({ name: skill.name, proficiency: skill.proficiency }),
            })
          );
        }
      }
      for (const skill of oldSkills) {
        if (!newNames.has(skill.name.toLowerCase())) {
          replaceStudentInCache(
            await Api.json(`/api/students/${id}/skills/${encodeURIComponent(skill.name)}`, { method: "DELETE" })
          );
        }
      }
    }

    if (patch.achievements) {
      const oldAch = existing.achievements || [];
      const oldIds = new Set(oldAch.map((a) => a.id));
      const newIds = new Set(patch.achievements.map((a) => a.id));
      for (const ach of patch.achievements) {
        if (!oldIds.has(ach.id)) {
          replaceStudentInCache(
            await Api.json(`/api/students/${id}/achievements`, {
              method: "POST",
              body: JSON.stringify({
                type: ach.type,
                title: ach.title,
                org: ach.org,
                detail: ach.detail,
                date: ach.date || null,
              }),
            })
          );
        }
      }
      for (const ach of oldAch) {
        if (!newIds.has(ach.id) && /^\d+$/.test(String(ach.id))) {
          replaceStudentInCache(await Api.json(`/api/students/${id}/achievements/${ach.id}`, { method: "DELETE" }));
        }
      }
    }
  }

  /* ---------- goals & scoring ---------- */
  function getGoal(id) {
    if (id == null) return null;
    const s = String(id);
    return GOALS.find((g) => g.id === s || g.slug === s || String(g.numericId) === s) || null;
  }

  function computeGoalFitIndex(student) {
    const goal = student && getGoal(student.goalId);
    if (!goal || !goal.requiredSkills.length) return 0;
    const total = goal.requiredSkills.reduce((sum, rs) => {
      const s = student.skills.find((sk) => sk.name === rs.skill);
      return sum + (s ? s.proficiency : 0);
    }, 0);
    return Math.round(total / goal.requiredSkills.length);
  }

  function computeMatchScore(student, skillNames) {
    if (!skillNames.length) return 0;
    const total = skillNames.reduce((sum, name) => {
      const s = student.skills.find((sk) => sk.name === name);
      return sum + (s ? s.proficiency : 0);
    }, 0);
    return Math.round(total / skillNames.length);
  }

  function getRosterSummary(students) {
    const list = students || getAllStudents();
    const summary = { total: list.length, "on-track": 0, "needs-attention": 0, "at-risk": 0 };
    list.forEach((s) => {
      if (summary[s.status] != null) summary[s.status]++;
    });
    return summary;
  }

  function allSkillNames() {
    const set = new Set();
    GOALS.forEach((g) => g.requiredSkills.forEach((rs) => set.add(rs.skill)));
    SOFT_SKILLS.forEach((s) => set.add(s));
    return Array.from(set).sort();
  }

  function getAvatarHtml(student, style = "") {
    const styleAttr = style ? ` style="${style}"` : "";
    if (!student) return `<div class="avatar"${styleAttr}></div>`;
    if (student.profileImage) {
      return `<div class="avatar"${styleAttr}><img src="${student.profileImage}" alt="${student.name}" onerror="this.style.display='none'; this.parentElement.innerText='${student.avatarInitials}';" /></div>`;
    }
    return `<div class="avatar"${styleAttr}>${student.avatarInitials}</div>`;
  }

  /* ---------- meetings ---------- */
  function getAllMeetings() {
    return MEETINGS.slice();
  }

  function getMeetingsForStudent(studentId) {
    return MEETINGS.filter((m) => same(m.studentId, studentId));
  }

  function addMeeting(meeting) {
    const temp = Object.assign(
      { id: `tmp-${Date.now()}`, status: "scheduled", notes: "", mode: "Online", duration: 30 },
      meeting,
      { studentId: str(meeting.studentId) }
    );
    MEETINGS.push(temp);
    Api.json("/api/meetings", {
      method: "POST",
      body: JSON.stringify({
        studentId: num(meeting.studentId),
        title: meeting.title,
        date: meeting.date,
        time: meeting.time,
        duration: meeting.duration || 30,
        mode: meeting.mode || "Online",
        notes: meeting.notes || "",
      }),
    })
      .then((dto) => {
        const saved = mapMeeting(dto);
        const i = MEETINGS.indexOf(temp);
        if (i >= 0) MEETINGS[i] = saved;
        temp.id = saved.id; // anything still holding the temp object sees the real id
      })
      .catch((err) => {
        MEETINGS = MEETINGS.filter((m) => m !== temp);
        notifySaveError("the meeting", err);
      });
    return temp;
  }

  /** Saves a new meeting and waits for the server (used for Google Meet scheduling). */
  async function scheduleMeeting(meeting) {
    const dto = await Api.json("/api/meetings", {
      method: "POST",
      body: JSON.stringify({
        studentId: num(meeting.studentId),
        title: meeting.title,
        date: meeting.date,
        time: meeting.time,
        duration: meeting.duration || 30,
        mode: meeting.mode || "Online",
        notes: meeting.notes || "",
      }),
    });
    const saved = mapMeeting(dto);
    MEETINGS.push(saved);
    return saved;
  }

  /** Stores the Google Meet link created for a meeting. */
  async function setMeetLink(id, meetLink, calendarEventId) {
    const dto = await Api.json(`/api/meetings/${id}/meet-link`, {
      method: "PATCH",
      body: JSON.stringify({ meetLink, calendarEventId: calendarEventId || null }),
    });
    const saved = mapMeeting(dto);
    const i = MEETINGS.findIndex((m) => same(m.id, id));
    if (i >= 0) MEETINGS[i] = saved;
    else MEETINGS.push(saved);
    return saved;
  }

  function updateMeetingStatus(id, status) {
    const m = MEETINGS.find((x) => same(x.id, id));
    if (!m) return null;
    const previous = m.status;
    m.status = status;
    if (!/^\d+$/.test(String(m.id))) return m; // still being created
    Api.json(`/api/meetings/${m.id}/status`, { method: "PATCH", body: JSON.stringify({ status }) }).catch((err) => {
      m.status = previous;
      notifySaveError("the meeting status", err);
    });
    return m;
  }

  /* ---------- faculty ---------- */
  function getAllFaculty() {
    return FACULTY.slice();
  }

  function getFaculty(id) {
    return FACULTY.find((f) => same(f.id, id)) || null;
  }

  function addFaculty(faculty) {
    /* faculty are created by the server during registration */
    return faculty;
  }

  function assignMentor(studentId, facultyId) {
    const s = getStudent(studentId);
    if (!s) return null;
    const previous = s.mentorId;
    s.mentorId = str(facultyId || null);
    Api.json(`/api/students/${num(studentId)}/mentor`, {
      method: "PATCH",
      body: JSON.stringify({ facultyId: num(facultyId) }),
    })
      .then(replaceStudentInCache)
      .catch((err) => {
        s.mentorId = previous;
        notifySaveError("the mentor assignment", err);
      });
    return s;
  }

  function studentIdsForFaculty(facultyId) {
    return new Set(STUDENTS.filter((s) => same(s.mentorId, facultyId)).map((s) => s.id));
  }

  /* ---------- records (academic, co-curricular, notifications, offers, resume) ---------- */
  function saveRecord(kind, record, what) {
    const studentId = num(record.studentId);
    const status = record.status ? `&status=${encodeURIComponent(record.status)}` : "";
    const url = `/api/records/${kind}/${encodeURIComponent(record.id)}?studentId=${studentId}${status}`;
    return Api.json(url, { method: "PUT", body: JSON.stringify(record) }).catch((err) => notifySaveError(what, err));
  }

  function upsertLocal(kind, record, atStart) {
    const list = RECORDS[kind];
    const i = list.findIndex((r) => r.id === record.id);
    if (i >= 0) list[i] = record;
    else if (atStart) list.unshift(record);
    else list.push(record);
    return record;
  }

  function patchRecord(kind, id, patch, what) {
    const current = RECORDS[kind].find((r) => same(r.id, id));
    if (!current) return null;
    const next = normaliseRecord(Object.assign({}, current, patch));
    upsertLocal(kind, next);
    saveRecord(kind, next, what);
    return next;
  }

  // Academic submissions
  function getAcademicSubmissions() {
    return RECORDS.academic.slice();
  }
  function saveAcademicSubmissions(list) {
    (list || []).forEach((r) => {
      const rec = normaliseRecord(Object.assign({}, r));
      upsertLocal("academic", rec);
      saveRecord("academic", rec, "the academic record");
    });
  }
  function addAcademicSubmission(sub) {
    const rec = normaliseRecord(Object.assign({ id: `acad-${Date.now()}` }, sub));
    upsertLocal("academic", rec, true);
    saveRecord("academic", rec, "the academic record");
    return rec;
  }
  function updateAcademicSubmission(id, patch) {
    return patchRecord("academic", id, patch, "the academic record");
  }
  function getAcademicSubmissionsForStudent(studentId) {
    return RECORDS.academic.filter((s) => same(s.studentId, studentId));
  }
  function getAcademicSubmissionsForFaculty(facultyId) {
    const ids = studentIdsForFaculty(facultyId);
    return RECORDS.academic.filter((s) => ids.has(s.studentId));
  }

  // Co-curricular activities
  function getCocurricularSubmissions() {
    return RECORDS.cocurricular.slice();
  }
  async function addCocurricularSubmission(sub, file) {
    const rec = normaliseRecord(Object.assign({ id: `co-${Date.now()}` }, sub));
    const form = new FormData();
    form.append("studentId", String(num(rec.studentId)));
    form.append("status", rec.status || "");
    form.append("payload", JSON.stringify(rec));
    form.append("file", file);
    const response = await postMultipart(
      `/api/records/cocurricular/${encodeURIComponent(rec.id)}/with-proof`,
      form
    );
    if (!response || typeof response !== "object" || Array.isArray(response)) {
      throw new Error("The server returned an invalid activity record.");
    }
    const saved = normaliseRecord(response);
    return upsertLocal("cocurricular", saved, true);
  }
  function updateCocurricularSubmission(id, patch) {
    return patchRecord("cocurricular", id, patch, "the activity");
  }
  function getCocurricularForStudent(studentId) {
    return RECORDS.cocurricular.filter((s) => same(s.studentId, studentId));
  }
  function getCocurricularForFaculty(facultyId) {
    const ids = studentIdsForFaculty(facultyId);
    return RECORDS.cocurricular.filter((s) => ids.has(s.studentId));
  }

  // Notifications
  function getNotifications() {
    return RECORDS.notifications.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  }
  function addNotification(n) {
    const rec = normaliseRecord(
      Object.assign(
        { id: `notif-${Date.now()}-${Math.floor(Math.random() * 999)}`, createdAt: new Date().toISOString(), read: false },
        n
      )
    );
    upsertLocal("notifications", rec, true);
    saveRecord("notifications", rec, "the notification");
    return rec;
  }
  function getNotificationsForStudent(studentId) {
    return getNotifications().filter((n) => same(n.studentId, studentId));
  }
  function markNotificationRead(id) {
    patchRecord("notifications", id, { read: true }, "the notification");
  }

  // Resume analysis (one per student; record id = "resume-<studentId>")
  function getResumeAnalysis(studentId) {
    return RECORDS.resume.find((r) => same(r.studentId, studentId)) || null;
  }
  function saveResumeAnalysis(studentId, analysis) {
    const rec = normaliseRecord(
      Object.assign({}, analysis, { id: `resume-${studentId}`, studentId, updatedAt: new Date().toISOString() })
    );
    upsertLocal("resume", rec);
    saveRecord("resume", rec, "the resume analysis");
    return rec;
  }

  // Recruitment offers
  function getRecruitments() {
    return RECORDS.recruitments.slice();
  }
  function addRecruitment(rec) {
    const item = normaliseRecord(
      Object.assign({ id: `rec-${Date.now()}`, createdAt: new Date().toISOString(), status: "offered" }, rec)
    );
    upsertLocal("recruitments", item, true);
    saveRecord("recruitments", item, "the recruitment offer");
    return item;
  }

  /* ---------- resume-built profile & achievement certificates ---------- */

  /** Sends the skills extracted from the resume; the server builds the profile. Returns the updated student. */
  async function applyResume(studentId, fileName, skills, text) {
    const dto = await Api.json(`/api/students/${num(studentId)}/resume`, {
      method: "POST",
      body: JSON.stringify({ fileName, skills, text }),
    });
    return replaceStudentInCache(dto);
  }

  async function postMultipart(url, formData) {
    await Api.ensureCsrf();
    const res = await fetch(url, {
      method: "POST",
      body: formData,
      credentials: "same-origin",
      headers: { "X-XSRF-TOKEN": Api.getCsrfToken() },
    });
    const text = await res.text();
    let body = null;
    try { body = text ? JSON.parse(text) : null; } catch (e) { body = null; }
    if (!res.ok) throw new Error((body && (body.error || body.message)) || `Upload failed (${res.status})`);
    return body;
  }

  /** New achievement with its proof: a certificate file and/or a profile link. Returns the updated student. */
  async function addAchievementWithProof(studentId, achievement, file, link) {
    const form = new FormData();
    Object.keys(achievement).forEach((k) => {
      if (achievement[k] != null && achievement[k] !== "") form.append(k, achievement[k]);
    });
    if (file) form.append("file", file);
    if (link) form.append("link", link);
    return replaceStudentInCache(await postMultipart(`/api/students/${num(studentId)}/achievements/with-proof`, form));
  }

  /** Attach or replace the certificate of an existing achievement. */
  async function attachCertificate(studentId, achievementId, file) {
    const form = new FormData();
    form.append("file", file);
    return replaceStudentInCache(
      await postMultipart(`/api/students/${num(studentId)}/achievements/${num(achievementId)}/certificate`, form)
    );
  }

  function certificateUrl(studentId, achievementId) {
    return `/api/students/${num(studentId)}/achievements/${num(achievementId)}/certificate`;
  }

  function cocurricularProofUrl(submissionId) {
    return `/api/records/cocurricular/${encodeURIComponent(str(submissionId))}/proof`;
  }

  global.DB = {
    applyResume,
    addAchievementWithProof,
    attachCertificate,
    certificateUrl,
    cocurricularProofUrl,
    GOALS,
    OPPORTUNITIES,
    DEMO_ACCOUNTS,
    STATUS_META,
    ACHIEVEMENT_ICONS,
    init,
    loadGoals,
    loadStudentsForRegister,
    getAllStudents,
    addStudent,
    getStudent,
    updateStudent,
    getGoal,
    computeGoalFitIndex,
    computeMatchScore,
    getRosterSummary,
    allSkillNames,
    bandLabel,
    initials,
    getAvatarHtml,
    scheduleMeeting,
    setMeetLink,
    getAllMeetings,
    getMeetingsForStudent,
    addMeeting,
    updateMeetingStatus,
    getAllFaculty,
    getFaculty,
    addFaculty,
    assignMentor,
    getAcademicSubmissions,
    saveAcademicSubmissions,
    addAcademicSubmission,
    updateAcademicSubmission,
    getAcademicSubmissionsForStudent,
    getAcademicSubmissionsForFaculty,
    getCocurricularSubmissions,
    addCocurricularSubmission,
    updateCocurricularSubmission,
    getCocurricularForStudent,
    getCocurricularForFaculty,
    getNotifications,
    addNotification,
    getNotificationsForStudent,
    markNotificationRead,
    getResumeAnalysis,
    saveResumeAnalysis,
    getRecruitments,
    addRecruitment,
  };
})(window);
