(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  const session = Nav.initPage({
    page: "resume",
    title: "Resume",
    allowedRoles: ["student", "faculty", "recruiter"],
  });
  if (!session) return;

  const switcherMount = document.getElementById("switcher-mount");
  const sheet = document.getElementById("resume-sheet");

  function fmtDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  }

  function objectiveLine(student, goal) {
    const top = student.skills.slice().sort((a, b) => b.proficiency - a.proficiency).slice(0, 3).map((s) => s.name);
    return `Aspiring ${goal.name} with a growing foundation in ${top.join(", ")}. Building an evidence-backed skill profile through coursework, projects and competitions.`;
  }

  function render() {
    const studentId = Session.getViewingStudentId();
    const student = DB.getStudent(studentId);
    if (!student) {
      sheet.innerHTML = `<div class="empty-state"><i data-lucide="file-x" class="icon"></i><p>No student selected.</p></div>`;
      if (window.lucide) lucide.createIcons();
      return;
    }
    const goal = DB.getGoal(student.goalId);
    const bands = { strong: [], moderate: [], weak: [] };
    student.skills.forEach((s) => bands[DB.bandLabel(s.proficiency)].push(s));
    const achievementsSorted = student.achievements.slice().sort((a, b) => new Date(b.date) - new Date(a.date));

    const verifiedAcademics = DB.getAcademicSubmissionsForStudent(student.id).filter(s => s.status === "VERIFIED");

    sheet.innerHTML = `
      <div class="resume-header">
        <h1>${student.name.toUpperCase()}</h1>
        <p>${student.education.course} · ${student.education.institution} · ${student.education.year}${student.phone ? ` · ${student.phone}` : ""}</p>
        ${student.apaarId ? `<div style="margin-top:6px;"><span class="tag" style="background:var(--accent-light, #eef2ff); color:var(--accent, #4f46e5); font-weight:600;"><i data-lucide="shield-check" class="icon" style="width:13px;height:13px;display:inline;vertical-align:middle;margin-right:3px;"></i> APAAR ID: ${student.apaarId} (AICTE Verified)</span></div>` : ""}
      </div>
      <p class="resume-objective">${objectiveLine(student, goal)}</p>

      <div class="resume-section">
        <h3>Education &amp; Verified Qualifications</h3>
        <div class="resume-row">
          <div>
            <div class="r-title">${student.education.course}</div>
            <div class="small muted">${student.education.institution}</div>
          </div>
          <div class="r-meta">${student.education.year}</div>
        </div>
        ${
          verifiedAcademics.length
            ? verifiedAcademics
                .map(
                  (va) => `
          <div class="resume-row" style="margin-top:10px; border-left:3px solid var(--accent, #4f46e5); padding-left:10px;">
            <div>
              <div class="r-title">${va.documentType} (${va.semester} — ${va.academicYear})</div>
              <div class="small muted">Grade: <b>${va.grade}</b> · Verified by ${va.facultyReview ? va.facultyReview.facultyName : "Faculty Mentor"}</div>
            </div>
            <div class="r-meta"><span style="color:var(--success, #16a34a); font-weight:600;">VERIFIED</span></div>
          </div>`
                )
                .join("")
            : ""
        }
      </div>

      <div class="resume-section">
        <h3>Goal</h3>
        <p style="font-size:13px; margin:0;">${goal.name}</p>
      </div>

      <div class="resume-section">
        <h3>Skills</h3>
        ${["strong", "moderate", "weak"].map((band) => bands[band].length ? `
          <div class="resume-skill-band">
            <b>${band === "weak" ? "Developing" : band}:</b>
            <div class="resume-skill-chip-row">${bands[band].map((s) => `<span class="tag">${s.name} · ${s.proficiency}%</span>`).join("")}</div>
          </div>` : "").join("")}
      </div>

      <div class="resume-section">
        <h3>Achievements &amp; Certifications</h3>
        ${
          achievementsSorted.length
            ? achievementsSorted
                .map(
                  (a) => `
          <div class="resume-row">
            <div>
              <div class="r-title">${a.title}${a.detail ? ` — ${a.detail}` : ""}</div>
              <div class="small muted">${a.org} · <span style="text-transform:capitalize;">${a.type}</span></div>
            </div>
            <div class="r-meta">${fmtDate(a.date)}</div>
          </div>`
                )
                .join("")
            : `<p class="small muted">No achievements added yet.</p>`
        }
      </div>

      <div class="resume-section" style="margin-bottom:0;">
        <h3>Portfolio Verification</h3>
        <p class="small muted" style="margin:0;">This resume is auto-generated from a centralised, continuously-updated student skill portfolio — every entry above is traceable to an uploaded certificate, score or activity, building an authentic, verifiable record.</p>
      </div>
    `;

    document.getElementById("download-btn").onclick = () => {
      Nav.showToast("Preparing your PDF…", "default");
      html2pdf()
        .set({
          margin: 10,
          filename: `${student.name.replace(/\s+/g, "_")}_Resume.pdf`,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: { scale: 2 },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .from(sheet)
        .save();
    };

    if (window.lucide) lucide.createIcons();
  }

  Nav.mountStudentSwitcher(switcherMount, session, () => render());
  render();
})();
