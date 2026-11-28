(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  const session = Nav.initPage({
    page: "profile",
    title: "Profile",
    allowedRoles: ["student", "parent", "faculty", "recruiter"],
  });
  if (!session) return;

  const switcherMount = document.getElementById("switcher-mount");
  const profileMount = document.getElementById("profile-mount");

  function fmtDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    return d.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  }

  function renderSwitcher() {
    if (session.role === "student") {
      switcherMount.innerHTML = "";
      return;
    }
    const students = DB.getAllStudents();
    const currentId = Session.getViewingStudentId();

    if (session.role === "parent") {
      const child = DB.getStudent(session.childId);
      switcherMount.innerHTML = `
        <div class="card card-pad flex items-center gap-12">
          <i data-lucide="user-round" class="icon" style="color:var(--accent);"></i>
          <span class="small muted">Viewing profile of your child —</span>
          <strong>${child ? child.name : "Unknown"}</strong>
        </div>`;
      if (window.lucide) lucide.createIcons();
      return;
    }

    // faculty / recruiter — free student switcher
    switcherMount.innerHTML = `
      <div class="card card-pad flex items-center gap-12" style="flex-wrap:wrap;">
        <i data-lucide="users" class="icon" style="color:var(--accent);"></i>
        <span class="small muted">Viewing profile of</span>
        <select class="select-inline" id="student-switcher">
          ${students
            .map((s) => `<option value="${s.id}" ${s.id === currentId ? "selected" : ""}>${s.name} — ${DB.getGoal(s.goalId).name}</option>`)
            .join("")}
        </select>
      </div>`;
    document.getElementById("student-switcher").addEventListener("change", (e) => {
      Session.setViewingStudentId(e.target.value);
      renderAll();
    });
    if (window.lucide) lucide.createIcons();
  }

  function achievementIcon(type) {
    return DB.ACHIEVEMENT_ICONS[type] || "star";
  }

  function renderProfile() {
    const studentId = Session.getViewingStudentId();
    const student = DB.getStudent(studentId);
    if (!student) {
      profileMount.innerHTML = `<div class="empty-state"><i data-lucide="user-x" class="icon"></i><p>No student selected.</p></div>`;
      if (window.lucide) lucide.createIcons();
      return;
    }
    const goal = DB.getGoal(student.goalId);
    const mentor = student.mentorId ? DB.getFaculty(student.mentorId) : null;
    const editable = session.role === "student" && student.id === session.studentId;
    const showStatus = session.role !== "recruiter";
    const statusMeta = DB.STATUS_META[student.status];
    const fitIndex = DB.computeGoalFitIndex(student);
    const profileBuilt = !!student.resumeUploaded; // skills & achievements appear once a resume is uploaded
    const resumeOn = !window.Features || Features.on("resumeAnalyzer");
    const atsOn = !window.Features || Features.on("atsScore");

    // Demo/legacy achievements without status are treated as already verified
    const achievementsSorted = (student.achievements || [])
      .map((a) => (a.status ? a : Object.assign({}, a, { status: "VERIFIED" })))
      .slice()
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    profileMount.innerHTML = `
      <div class="card card-pad" style="margin-bottom:18px;">
        <div class="flex justify-between items-center wrap gap-12">
          <div class="flex items-center gap-12">
            ${DB.getAvatarHtml(student, "width:58px;height:58px;font-size:19px;")}
            <div>
              <h2 style="font-size:19px;">${student.name}</h2>
              <p class="small muted" style="margin:2px 0 0;">${student.age ? student.age + " yrs · " : ""}${student.education.course} · ${student.education.year}</p>
              <p class="small faint" style="margin:2px 0 0;">${student.education.institution} · ${student.education.year}</p>
            </div>
          </div>
          <div style="text-align:right;">
            <div class="tag tag-accent" style="margin-bottom:6px;"><i data-lucide="target" class="icon" style="width:12px;height:12px;"></i> Goal: ${goal.name}</div><br/>
            <div class="tag tag-teal" style="margin-bottom:6px;"><i data-lucide="user-check" class="icon" style="width:12px;height:12px;"></i> Mentor: ${mentor ? mentor.name : "Unassigned"}</div><br/>
            ${showStatus ? `<span class="status-badge ${student.status}"><span class="status-dot ${student.status}"></span>${statusMeta.label}</span>` : `<div class="tag tag-teal">Skill Index: ${fitIndex}%</div>`}
          </div>
        </div>
      </div>

      <div class="grid grid-2" style="align-items:start;">
        <div>
          <div class="card card-pad" style="margin-bottom:18px;" id="basic-info-card">
            <div class="section-heading">
              <h3><i data-lucide="id-card" class="icon"></i> Personal & Education</h3>
              ${editable ? `<button class="btn btn-ghost btn-sm" id="edit-basic-btn"><i data-lucide="pencil" class="icon" style="width:13px;height:13px;"></i> Edit</button>` : ""}
            </div>
            <div id="basic-info-body">${renderBasicInfoView(student)}</div>
          </div>

          <div class="card card-pad" id="goal-card">
            <div class="section-heading">
              <h3><i data-lucide="target" class="icon"></i> Career Goal</h3>
            </div>
            ${
              editable
                ? `<select class="select-inline" id="goal-select" style="width:100%;">
                    ${DB.GOALS.map((g) => `<option value="${g.id}" ${g.id === student.goalId ? "selected" : ""}>${g.name}</option>`).join("")}
                  </select>
                  <p class="form-hint" style="margin-top:8px;">Changing your goal updates the required skill set on your Roadmap and Skill Graph.</p>`
                : `<p style="font-weight:700; font-size:15px;">${goal.name}</p>`
            }
          </div>
        </div>

        <div>
          ${editable && resumeOn && !profileBuilt ? `
          <div class="card card-pad" style="margin-bottom:18px;" id="resume-analyzer-card">
            <div class="section-heading">
              <h3><i data-lucide="file-scan" class="icon"></i> Build your profile from your resume</h3>
            </div>
            <p class="small muted" style="margin:0 0 14px;">Upload once: your skills are extracted from your resume (they can't be typed in by hand). After that, your profile keeps growing from your achievements. Upload a PDF/TXT <strong>or</strong> paste the resume text.</p>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:12px;">
              <div>
                <label class="small" style="font-weight:600;display:block;margin-bottom:6px;">Upload resume</label>
                <label for="resume-file" class="btn btn-secondary btn-sm" style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;width:100%;justify-content:center;padding:10px 12px;border-radius:10px;border:1px dashed var(--border-strong,#d9dae0);background:var(--surface-muted,#f4f5f7);">
                  <i data-lucide="upload" class="icon" style="width:15px;height:15px;"></i>
                  <span id="resume-file-label">Choose PDF or TXT</span>
                </label>
                <input type="file" id="resume-file" accept=".pdf,.txt,.md,text/plain,application/pdf" style="display:none;" />
              </div>
              <div>
                <label class="small" style="font-weight:600;display:block;margin-bottom:6px;">Or paste resume text</label>
                <textarea id="resume-text" rows="3" placeholder="Paste resume content here…" style="width:100%;min-height:44px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;font-family:inherit;font-size:13px;box-sizing:border-box;resize:vertical;background:#fff;"></textarea>
              </div>
            </div>
            <button type="button" class="btn btn-primary" id="analyze-resume-btn" style="width:100%;justify-content:center;">
              <i data-lucide="sparkles" class="icon" style="width:15px;height:15px;"></i> Extract skills &amp; build profile
            </button>
            <div id="ats-result-mount" style="margin-top:16px;"></div>
          </div>` : atsOn && profileBuilt ? `
          <div class="card card-pad" style="margin-bottom:18px;" id="ats-readonly-card">
            <div class="section-heading"><h3><i data-lucide="gauge" class="icon"></i> ATS compatibility</h3></div>
            <div id="ats-result-mount"></div>
          </div>` : ""}

          ${!profileBuilt ? `
          <div class="card card-pad" style="margin-bottom:18px;background:var(--warning-soft,#fff7ed);border-color:transparent;">
            <div class="flex items-center gap-12">
              <i data-lucide="file-warning" class="icon" style="color:var(--warning,#b7791f);width:22px;height:22px;"></i>
              <div>
                <strong style="font-size:13.5px;">Profile not built yet</strong>
                <p class="small" style="margin:2px 0 0;">${editable
                  ? "Upload your resume above to build your skill profile. Until then only your personal and education details are shown, and you are marked at risk."
                  : `${student.name} hasn't uploaded a resume yet, so only personal and education details are available.`}</p>
              </div>
            </div>
          </div>` : `
          <div class="card card-pad" style="margin-bottom:18px;">
            <div class="section-heading">
              <h3><i data-lucide="sliders-horizontal" class="icon"></i> Skills &amp; Proficiency</h3>
              <span class="small faint">From resume</span>
            </div>
            <p class="small muted" style="margin:0 0 10px;">Proficiency is calculated from evidence: listed on resume 30 · used in a project or job +20 · action words (built, developed…) +10 · repeated mentions up to +15 · achievement proof (certificate or profile link) naming the skill +20 · internship or job +5. New achievements add the skills they mention.</p>
            <div id="skills-list">${renderSkillsList(student)}</div>
          </div>
          <div class="card card-pad">
            <div class="section-heading">
              <h3><i data-lucide="award" class="icon"></i> Achievements</h3>
              ${editable ? `<button class="btn btn-ghost btn-sm" id="add-achv-btn"><i data-lucide="plus" class="icon" style="width:13px;height:13px;"></i> Add</button>` : ""}
            </div>
            <p class="small muted" style="margin:0 0 12px;">Add an achievement with its certificate or a profile link (e.g. HackerRank, LeetCode). Skills it mentions are added to your profile and resume automatically. Click an achievement to see its proof.</p>
            <div id="add-achv-form-mount"></div>
            <div id="achv-list">
              ${
                (() => {
                  const verified = achievementsSorted.filter((a) => !a.status || a.status === "VERIFIED");
                  const pending = achievementsSorted.filter((a) => a.status === "PENDING_REVIEW" || a.status === "UNDER_REVIEW");
                  const rejected = achievementsSorted.filter((a) => a.status === "REJECTED");
                  let html = "";
                  if (verified.length) {
                    html += verified.map((a) => renderAchievementRow(a, editable)).join("");
                  } else {
                    html += `<div class="empty-state" style="padding:16px 0;"><p class="small muted">No verified achievements yet.</p></div>`;
                  }
                  if (editable && pending.length) {
                    html += `<div style="margin-top:14px;padding-top:12px;border-top:1px dashed var(--border);"><div class="small" style="font-weight:700;margin-bottom:8px;color:#92400e;">Awaiting faculty verification (${pending.length})</div>${pending.map((a) => renderAchievementRow(a, editable)).join("")}</div>`;
                  }
                  if (editable && rejected.length) {
                    html += `<div style="margin-top:14px;padding-top:12px;border-top:1px dashed var(--border);"><div class="small" style="font-weight:700;margin-bottom:8px;color:#991b1b;">Needs correction (${rejected.length})</div>${rejected.map((a) => renderAchievementRow(a, editable)).join("")}</div>`;
                  }
                  // Faculty viewing: show pending with verify actions
                  if (!editable && session.role === "faculty") {
                    const allPending = achievementsSorted.filter((a) => a.status === "PENDING_REVIEW" || !a.status);
                    if (allPending.length) {
                      html += `<div style="margin-top:14px;padding-top:12px;border-top:1px dashed var(--border);"><div class="small" style="font-weight:700;margin-bottom:8px;">Pending verification</div>${allPending.map((a) => renderAchievementRow(a, false, true)).join("")}</div>`;
                    }
                  }
                  return html;
                })()
              }
            </div>
          </div>`}
        </div>
      </div>
    `;

    if (window.lucide) lucide.createIcons();
    wireEvents(student, editable);
    renderAtsPanel(student.id);
  }

  function renderBasicInfoView(student) {
    return `
      <div class="grid grid-2" style="gap:10px 18px;">
        <div><div class="small faint">Name</div><div style="font-weight:600;">${student.name}</div></div>
        <div><div class="small faint">Age</div><div style="font-weight:600;">${student.age || "—"}</div></div>
        <div><div class="small faint">Phone</div><div style="font-weight:600;">${student.phone || "—"}</div></div>
        <div><div class="small faint">Course / Degree</div><div style="font-weight:600;">${student.education.course}</div></div>
        <div><div class="small faint">Year</div><div style="font-weight:600;">${student.education.year}</div></div>
        <div><div class="small faint">Institution</div><div style="font-weight:600;">${student.education.institution}</div></div>
        <div><div class="small faint">Mentor</div><div style="font-weight:600;">${(student.mentorId && DB.getFaculty(student.mentorId) ? DB.getFaculty(student.mentorId).name : "Unassigned")}</div></div>
      </div>`;
  }

  function renderBasicInfoEdit(student) {
    return `
      <div class="grid grid-2" style="gap:0 14px;">
        <div class="field"><label>Name</label><input type="text" id="f-name" value="${student.name}" /></div>
        <div class="field"><label>Age</label><input type="number" id="f-age" value="${student.age || ""}" /></div>
        <div class="field"><label>Phone</label><input type="tel" id="f-phone" value="${student.phone || ""}" maxlength="10" /></div>
        <div class="field"><label>Course / Degree</label><input type="text" id="f-course" value="${student.education.course}" /></div>
        <div class="field"><label>Year</label><input type="text" id="f-year" value="${student.education.year}" /></div>
        <div class="field"><label>Institution</label><input type="text" id="f-institution" value="${student.education.institution}" /></div>
        <div class="field"><label>Tier</label>
          <select id="f-tier">
            ${["Tier 1", "Tier 2", "Tier 3"].map((t) => `<option ${t === student.education.tier ? "selected" : ""}>${t}</option>`).join("")}
          </select>
        </div>
      </div>
      <div class="flex gap-8" style="margin-top:6px;">
        <button class="btn btn-primary btn-sm" id="save-basic-btn"><i data-lucide="check" class="icon" style="width:13px;height:13px;"></i> Save</button>
        <button class="btn btn-secondary btn-sm" id="cancel-basic-btn">Cancel</button>
      </div>`;
  }

  function renderSkillsList(student) {
    if (!student.skills.length) {
      return `<div class="empty-state"><i data-lucide="inbox" class="icon"></i><p class="small">No skills found in the resume yet.</p></div>`;
    }
    return student.skills
      .slice()
      .sort((a, b) => b.proficiency - a.proficiency)
      .map(
        (sk) => `
        <div class="skill-row" data-skill="${sk.name}">
          <div class="skill-name">${sk.name}</div>
          <div class="pbar-track"><div class="pbar-fill ${DB.bandLabel(sk.proficiency)}" style="width:${sk.proficiency}%;"></div></div>
          <div class="skill-pct">${sk.proficiency}%</div>
        </div>`
      )
      .join("");
  }

  function renderAchievementRow(a, editable, facultyReview) {
    const status = a.status || "VERIFIED";
    const statusTag =
      status === "VERIFIED"
        ? `<span class="tag" style="background:#dcfce7;color:#166534;padding:1px 7px;">Verified</span>`
        : status === "PENDING_REVIEW" || status === "UNDER_REVIEW"
        ? `<span class="tag" style="background:#fef3c7;color:#92400e;padding:1px 7px;">Pending review</span>`
        : status === "REJECTED"
        ? `<span class="tag" style="background:#fee2e2;color:#991b1b;padding:1px 7px;">Rejected</span>`
        : "";
    const facultyBtns = facultyReview
      ? `<div class="flex gap-8" style="margin-top:6px;">
          <button type="button" class="btn btn-sm btn-primary achv-verify-btn" data-id="${a.id}" data-action="VERIFIED">Verify</button>
          <button type="button" class="btn btn-sm btn-ghost achv-verify-btn" data-id="${a.id}" data-action="REJECTED">Reject</button>
        </div>`
      : "";
    const safeLink = /^https?:\/\//i.test(a.evidenceUrl || "") ? a.evidenceUrl.replace(/"/g, "%22") : "";
    const certTag =
      (a.hasCertificate
        ? `<span class="tag" style="background:#e0e7ff;color:#3730a3;padding:1px 7px;"><i data-lucide="paperclip" class="icon" style="width:11px;height:11px;"></i> Certificate</span> `
        : "") +
      (safeLink
        ? `<span class="tag" style="background:#ecfeff;color:#155e75;padding:1px 7px;"><i data-lucide="link" class="icon" style="width:11px;height:11px;"></i> Profile link</span>`
        : "");
    const details = `
          <div class="achv-details" hidden style="margin-top:10px;padding:10px 12px;border-radius:10px;background:var(--surface-muted,#f4f5f7);">
            ${a.hasCertificate
              ? `<button type="button" class="btn btn-primary btn-sm achv-view-cert-btn" data-id="${a.id}"><i data-lucide="file-badge" class="icon" style="width:13px;height:13px;"></i> View certificate</button>
                 <span class="small faint" style="margin-left:8px;">${a.certificateName}</span>`
              : safeLink ? "" : `<span class="small muted">No certificate uploaded for this achievement.</span>`}
            ${safeLink
              ? `<a class="btn btn-secondary btn-sm" href="${safeLink}" target="_blank" rel="noopener noreferrer" style="margin-left:6px;"><i data-lucide="external-link" class="icon" style="width:13px;height:13px;"></i> Open profile link</a>`
              : ""}
            ${editable
              ? `<label class="btn btn-ghost btn-sm" style="margin-left:6px;cursor:pointer;"><i data-lucide="upload" class="icon" style="width:13px;height:13px;"></i> ${a.hasCertificate ? "Replace" : "Upload"} certificate
                   <input type="file" class="achv-cert-input" data-id="${a.id}" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*" style="display:none;" />
                 </label>`
              : ""}
          </div>`;
    return `
      <div class="achv-item achv-clickable" data-id="${a.id}" style="cursor:pointer;" title="Click to see the proof">
        <div class="achv-icon"><i data-lucide="${achievementIcon(a.type)}" class="icon"></i></div>
        <div style="flex:1;">
          <div class="achv-title">${a.title}${a.detail ? ` <span class="muted" style="font-weight:500;">— ${a.detail}</span>` : ""}</div>
          <div class="achv-meta">${a.org} · ${fmtDate(a.date)} · <span class="tag" style="padding:1px 7px;">${a.type}</span> ${statusTag} ${certTag}</div>
          ${a.reviewRemarks ? `<div class="small muted" style="margin-top:4px;">Faculty: ${a.reviewRemarks}</div>` : ""}
          ${facultyBtns}
          ${details}
        </div>
        ${editable ? `<button type="button" class="btn btn-ghost btn-sm achv-del-btn" data-id="${a.id}" title="Remove"><i data-lucide="trash-2" class="icon" style="width:14px;height:14px;"></i></button>` : ""}
      </div>`;
  }


  function addAchvFormHtml() {
    return `
      <div class="card-pad" style="background:var(--surface-muted); border-radius:var(--radius-sm); margin-bottom:12px;">
        <div class="field-row">
          <div class="field"><label>Type</label>
            <select id="new-achv-type">
              <option value="certificate">Certificate</option>
              <option value="competition">Competition</option>
              <option value="hackathon">Hackathon</option>
              <option value="olympiad">Olympiad</option>
              <option value="marks">Marks / Score</option>
            </select>
          </div>
          <div class="field"><label>Date</label><input type="date" id="new-achv-date" value="${new Date().toISOString().slice(0, 10)}" /></div>
        </div>
        <div class="field"><label>Title</label><input type="text" id="new-achv-title" placeholder="e.g. 5 stars in Problem Solving on HackerRank" /></div>
        <div class="field-row">
          <div class="field"><label>Organisation / Result</label><input type="text" id="new-achv-org" placeholder="e.g. Winner" /></div>
          <div class="field"><label>Detail (optional)</label><input type="text" id="new-achv-detail" placeholder="e.g. 92%" /></div>
        </div>
        <div class="small" style="font-weight:700;margin:4px 0 6px;">Proof: certificate <span class="muted" style="font-weight:500;">or</span> profile link (at least one)</div>
        <div class="field-row">
          <div class="field"><label>Certificate (PDF or image, max 5 MB)</label><input type="file" id="new-achv-cert" accept=".pdf,.png,.jpg,.jpeg,.webp,application/pdf,image/*" /></div>
          <div class="field"><label>Profile link (no certificate?)</label><input type="url" id="new-achv-link" placeholder="e.g. https://leetcode.com/u/yourname" /></div>
        </div>
        <div class="flex gap-8"><button class="btn btn-primary btn-sm" id="save-achv-btn">Add</button><button class="btn btn-secondary btn-sm" id="cancel-achv-btn">Cancel</button></div>
      </div>`;
  }


  function renderAtsPanel(studentId) {
    const mount = document.getElementById("ats-result-mount");
    if (!mount) return;
    const analysis = DB.getResumeAnalysis(studentId);
    if (!analysis) {
      mount.innerHTML = `<div style="padding:14px;border-radius:12px;background:var(--surface-muted,#f4f5f7);border:1px dashed var(--border);text-align:center;">
        <p class="small muted" style="margin:0;">No resume uploaded yet. Upload a resume or paste the text, then extract skills.</p>
      </div>`;
      return;
    }
    if (window.Features && !Features.on("atsScore")) {
      const found = analysis.extractedSkills || [];
      mount.innerHTML = `
        <div style="padding:12px;border-radius:12px;background:var(--accent-soft,#eef2ff);border:1px solid #e0e3fb;">
          <div style="font-weight:700;font-size:13px;margin-bottom:8px;">Skills found in your resume (${found.length})</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">${found
            .map((s) => `<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#fff;border:1px solid #c7d2fe;color:#4338ca;font-size:12px;font-weight:600;">${s}</span>`)
            .join("")}</div>
          ${analysis.fileName ? `<div class="small muted" style="margin-top:8px;">Source: ${analysis.fileName}</div>` : ""}
        </div>`;
      return;
    }
    const score = analysis.atsScore || 0;
    const color = score >= 70 ? "var(--success,#17845a)" : score >= 45 ? "var(--warning,#b7791f)" : "var(--danger,#c0392b)";
    const breakdown = analysis.breakdown || [];
    const skills = analysis.extractedSkills || [];
    const warn = analysis.warning
      ? `<div style="margin-bottom:10px;padding:10px 12px;border-radius:10px;background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;font-size:12.5px;">${analysis.warning}</div>`
      : "";
    mount.innerHTML = `
      ${warn}
      <div style="display:grid;grid-template-columns:120px 1fr;gap:16px;align-items:start;margin-bottom:14px;">
        <div style="position:relative;width:110px;height:110px;margin:0 auto;">
          <svg viewBox="0 0 36 36" width="110" height="110">
            <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none" stroke="#eef2f7" stroke-width="3" />
            <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none" stroke="${color}" stroke-width="3"
              stroke-dasharray="${score}, 100" stroke-linecap="round" />
          </svg>
          <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;flex-direction:column;">
            <div style="font-size:22px;font-weight:800;color:${color};line-height:1;">${score}</div>
            <div class="small muted">ATS %</div>
          </div>
        </div>
        <div>
          <div style="font-weight:700;margin-bottom:8px;font-size:13.5px;">Compatibility breakdown</div>
          <div style="display:grid;grid-template-columns:1fr auto;gap:4px 12px;font-size:12.5px;">
            ${breakdown
              .map(
                (b) => `
              <span style="color:${b.passed ? "var(--text)" : "var(--text-faint)"}">${b.passed ? "✓" : "○"} ${b.label}</span>
              <span class="muted" style="text-align:right;">${b.weight} pts</span>`
              )
              .join("")}
          </div>
        </div>
      </div>
      <div style="padding:12px;border-radius:12px;background:var(--accent-soft,#eef2ff);border:1px solid #e0e3fb;">
        <div style="font-weight:700;font-size:13px;margin-bottom:8px;">Extracted keywords (${skills.length})</div>
        ${
          skills.length
            ? `<div style="display:flex;flex-wrap:wrap;gap:6px;">${skills
                .map(
                  (s) =>
                    `<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#fff;border:1px solid #c7d2fe;color:#4338ca;font-size:12px;font-weight:600;">${s}</span>`
                )
                .join("")}</div>`
            : `<p class="small muted" style="margin:0;">No skills matched the dictionary. Paste fuller resume text with tech keywords.</p>`
        }
      </div>
      ${
        analysis.fileName
          ? `<div class="small muted" style="margin-top:8px;">Last source: ${analysis.fileName}</div>`
          : ""
      }
    `;
  }


  async function runResumeAnalysis(student) {
    if (!window.SkillAnalyzer) {
      Nav.showToast("Skill analyser not loaded.", "error");
      return;
    }
    const btn = document.getElementById("analyze-resume-btn");
    const fileInput = document.getElementById("resume-file");
    const textArea = document.getElementById("resume-text");
    let text = (textArea && textArea.value) || "";
    let fileName = null;

    if (btn) {
      btn.disabled = true;
      btn.textContent = "Analysing…";
    }

    try {
      await SkillAnalyzer.load();
      if (fileInput && fileInput.files && fileInput.files[0]) {
        fileName = fileInput.files[0].name;
        try {
          const fileText = await SkillAnalyzer.readFileAsText(fileInput.files[0]);
          if (fileText && fileText.trim()) text = fileText;
        } catch (err) {
          if (!text.trim()) {
            Nav.showToast(err.message || "Could not read file. Paste text instead.", "error");
            return;
          }
        }
      }
      if (!text.trim()) {
        Nav.showToast("Upload a file or paste resume text.", "error");
        return;
      }

      const extracted = SkillAnalyzer.extractSkillsFromText(text);
      if (!extracted.length) {
        Nav.showToast("No skills found in this resume. Try a fuller resume with a skills section.", "error");
        return;
      }
      const firstTime = !student.resumeUploaded;
      // The server builds the profile from these skills (the student can't type skills in by hand).
      await DB.applyResume(student.id, fileName || "pasted-text", extracted, text);

      const analysis = {
        extractedSkills: extracted,
        fileName: fileName || (textArea && textArea.value ? "pasted-text" : null),
        textPreview: text.slice(0, 500),
      };
      if (!window.Features || Features.on("atsScore")) {
        const ats = SkillAnalyzer.computeAtsScore(text, extracted);
        Object.assign(analysis, { atsScore: ats.score, breakdown: ats.breakdown, warning: ats.warning || null });
      }
      DB.saveResumeAnalysis(student.id, analysis);

      Nav.showToast(
        firstTime ? `Profile built: ${extracted.length} skills extracted from your resume.` : `Resume analysed: ${extracted.length} skills found.`,
        "success"
      );
      renderAll();
    } catch (e) {
      console.error(e);
      Nav.showToast("Analysis failed.", "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML =
          '<i data-lucide="sparkles" class="icon" style="width:14px;height:14px;"></i> Extract skills';
        if (window.lucide) lucide.createIcons();
      }
    }
  }

  function wireEvents(student, editable) {
    const analyzeBtn = document.getElementById("analyze-resume-btn");
    if (analyzeBtn) {
      analyzeBtn.addEventListener("click", () => runResumeAnalysis(student));
    }
    const fileInput = document.getElementById("resume-file");
    const fileLabel = document.getElementById("resume-file-label");
    if (fileInput && fileLabel) {
      fileInput.addEventListener("change", () => {
        fileLabel.textContent = fileInput.files && fileInput.files[0]
          ? fileInput.files[0].name
          : "Choose PDF or TXT";
      });
    }

    // Click an achievement to show its certificate options.
    document.querySelectorAll(".achv-clickable").forEach((row) => {
      row.addEventListener("click", (e) => {
        if (e.target.closest("button, input, label")) return;
        const panel = row.querySelector(".achv-details");
        if (panel) panel.hidden = !panel.hidden;
      });
    });
    document.querySelectorAll(".achv-view-cert-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const a = (student.achievements || []).find((x) => x.id === btn.dataset.id);
        openCertificate(student, a);
      });
    });

    if (!editable) return;

    document.querySelectorAll(".achv-cert-input").forEach((input) => {
      input.addEventListener("change", async () => {
        const file = input.files && input.files[0];
        if (!file) return;
        try {
          await DB.attachCertificate(student.id, input.dataset.id, file);
          Nav.showToast("Certificate uploaded.", "success");
          renderAll();
        } catch (err) {
          Nav.showToast(err.message || "Could not upload the certificate.", "error");
        }
      });
    });

    document.querySelectorAll(".achv-del-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const achievements = student.achievements.filter((a) => a.id !== btn.dataset.id);
        DB.updateStudent(student.id, { achievements });
        renderAll();
      });
    });

    const editBasicBtn = document.getElementById("edit-basic-btn");
    if (editBasicBtn) {
      editBasicBtn.addEventListener("click", () => {
        document.getElementById("basic-info-body").innerHTML = renderBasicInfoEdit(student);
        editBasicBtn.style.display = "none";
        document.getElementById("save-basic-btn").addEventListener("click", () => {
          DB.updateStudent(student.id, {
            name: document.getElementById("f-name").value.trim() || student.name,
            age: parseInt(document.getElementById("f-age").value, 10) || student.age,
            phone: document.getElementById("f-phone").value.trim() || student.phone,
            education: {
              ...student.education,
              course: document.getElementById("f-course").value.trim() || student.education.course,
              year: document.getElementById("f-year").value.trim() || student.education.year,
              institution: document.getElementById("f-institution").value.trim() || student.education.institution,
              tier: document.getElementById("f-tier").value,
            },
          });
          Nav.showToast("Profile details updated.", "success");
          renderAll();
        });
        document.getElementById("cancel-basic-btn").addEventListener("click", () => renderAll());
      });
    }

    const goalSelect = document.getElementById("goal-select");
    if (goalSelect) {
      goalSelect.addEventListener("change", () => {
        DB.updateStudent(student.id, { goalId: goalSelect.value });
        Nav.showToast(`Goal updated to ${DB.getGoal(goalSelect.value).name}.`, "success");
        renderAll();
      });
    }

    const addAchvBtn = document.getElementById("add-achv-btn");
    if (addAchvBtn) {
      addAchvBtn.addEventListener("click", () => {
        document.getElementById("add-achv-form-mount").innerHTML = addAchvFormHtml();
        addAchvBtn.style.display = "none";
        document.getElementById("save-achv-btn").addEventListener("click", async () => {
          const title = document.getElementById("new-achv-title").value.trim();
          const certInput = document.getElementById("new-achv-cert");
          const file = certInput && certInput.files && certInput.files[0];
          const link = document.getElementById("new-achv-link").value.trim();
          if (!title) {
            Nav.showToast("Please enter a title.", "error");
            return;
          }
          if (!file && !link) {
            Nav.showToast("Add the certificate or a link to your profile as proof.", "error");
            return;
          }
          if (link && !/^https?:\/\/\S+$/i.test(link)) {
            Nav.showToast("Enter a valid link starting with http:// or https://", "error");
            return;
          }
          const saveBtn = document.getElementById("save-achv-btn");
          saveBtn.disabled = true;
          saveBtn.textContent = "Saving…";
          const before = new Set((student.skills || []).map((sk) => sk.name));
          try {
            const updated = await DB.addAchievementWithProof(
              student.id,
              {
                type: document.getElementById("new-achv-type").value,
                title,
                org: document.getElementById("new-achv-org").value.trim() || "—",
                detail: document.getElementById("new-achv-detail").value.trim(),
                date: document.getElementById("new-achv-date").value || new Date().toISOString().slice(0, 10),
              },
              file,
              link
            );
            const added = (updated.skills || []).map((sk) => sk.name).filter((name) => !before.has(name));
            Nav.showToast(
              added.length ? `Achievement added. New skills on your profile: ${added.join(", ")}.` : "Achievement added. Your skill levels were updated.",
              "success"
            );
            renderAll();
          } catch (err) {
            Nav.showToast(err.message || "Could not add the achievement.", "error");
            saveBtn.disabled = false;
            saveBtn.textContent = "Add";
          }
        });
        document.getElementById("cancel-achv-btn").addEventListener("click", () => renderAll());
      });
    }

  }

  /* ---------- certificate viewer ---------- */
  let certObjectUrl = null;
  function closeCertificate() {
    const modal = document.getElementById("cert-modal");
    if (modal) modal.hidden = true;
    const body = document.getElementById("cert-modal-body");
    if (body) body.innerHTML = "";
    if (certObjectUrl) {
      URL.revokeObjectURL(certObjectUrl);
      certObjectUrl = null;
    }
  }
  async function openCertificate(student, achievement) {
    if (!achievement) return;
    const modal = document.getElementById("cert-modal");
    const body = document.getElementById("cert-modal-body");
    document.getElementById("cert-modal-title").textContent = achievement.title;
    document.getElementById("cert-modal-meta").textContent = `${student.name} · ${achievement.certificateName || "certificate"}`;
    body.innerHTML = '<div class="small muted" style="padding:40px;text-align:center;">Loading certificate…</div>';
    modal.hidden = false;
    try {
      const res = await fetch(DB.certificateUrl(student.id, achievement.id), { credentials: "same-origin" });
      if (!res.ok) throw new Error(res.status === 404 ? "No certificate uploaded for this achievement." : "Could not load the certificate.");
      const blob = await res.blob();
      certObjectUrl = URL.createObjectURL(blob);
      body.innerHTML = blob.type === "application/pdf"
        ? `<iframe src="${certObjectUrl}" title="Certificate" style="width:100%;height:70vh;border:0;border-radius:8px;"></iframe>`
        : `<img src="${certObjectUrl}" alt="Certificate" style="max-width:100%;max-height:70vh;display:block;margin:0 auto;border-radius:8px;" />`;
      document.getElementById("cert-modal-newtab").onclick = () => window.open(certObjectUrl, "_blank");
    } catch (err) {
      body.innerHTML = `<div class="small muted" style="padding:40px;text-align:center;">${err.message}</div>`;
    }
  }
  document.querySelectorAll("[data-close-cert]").forEach((el) => el.addEventListener("click", closeCertificate));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeCertificate();
  });

  function renderAll() {
    renderSwitcher();
    renderProfile();
  }

  renderAll();
})();
