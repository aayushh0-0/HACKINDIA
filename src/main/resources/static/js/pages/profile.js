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
          ${editable ? `
          <div class="card card-pad" style="margin-bottom:18px;" id="resume-analyzer-card">
            <div class="section-heading">
              <h3><i data-lucide="file-scan" class="icon"></i> Resume skill analyser</h3>
            </div>
            <p class="small muted" style="margin:0 0 14px;">Upload a PDF/TXT <strong>or</strong> paste text — either is enough. Extracted skills are added to your skill index.</p>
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
              <i data-lucide="sparkles" class="icon" style="width:15px;height:15px;"></i> Analyse &amp; update skill index
            </button>
            <div id="ats-result-mount" style="margin-top:16px;"></div>
          </div>` : `
          <div class="card card-pad" style="margin-bottom:18px;" id="ats-readonly-card">
            <div class="section-heading"><h3><i data-lucide="gauge" class="icon"></i> ATS compatibility</h3></div>
            <div id="ats-result-mount"></div>
          </div>`}

          <div class="card card-pad" style="margin-bottom:18px;">
            <div class="section-heading">
              <h3><i data-lucide="sliders-horizontal" class="icon"></i> Skillset & Proficiency</h3>
              ${editable ? `<button class="btn btn-ghost btn-sm" id="add-skill-btn"><i data-lucide="plus" class="icon" style="width:13px;height:13px;"></i> Add skill</button>` : ""}
            </div>
            <div id="add-skill-form-mount"></div>
            <div id="skills-list">${renderSkillsList(student, editable)}</div>
          </div>

          <div class="card card-pad">
            <div class="section-heading">
              <h3><i data-lucide="award" class="icon"></i> Verified achievements</h3>
              ${editable ? `<button class="btn btn-ghost btn-sm" id="add-achv-btn"><i data-lucide="plus" class="icon" style="width:13px;height:13px;"></i> Submit</button>` : ""}
            </div>
            <p class="small muted" style="margin:0 0 12px;">New achievements are sent to your faculty mentor for verification before they appear on your public profile.</p>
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
          </div>
        </div>
      </div>
    `;

    if (window.lucide) lucide.createIcons();
    if (window.Features && !Features.on("resumeAnalyzer")) {
      const card = document.getElementById("resume-analyzer-card");
      if (card) card.remove();
    }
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

  function renderSkillsList(student, editable) {
    if (!student.skills.length) {
      return `<div class="empty-state"><i data-lucide="inbox" class="icon"></i><p class="small">No skills added yet.</p></div>`;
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
          ${editable ? `<button class="btn btn-ghost btn-sm remove-skill-btn" data-skill="${sk.name}" style="padding:4px 6px;"><i data-lucide="x" class="icon" style="width:13px;height:13px;"></i></button>` : ""}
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
    return `
      <div class="achv-item" data-id="${a.id}">
        <div class="achv-icon"><i data-lucide="${achievementIcon(a.type)}" class="icon"></i></div>
        <div style="flex:1;">
          <div class="achv-title">${a.title}${a.detail ? ` <span class="muted" style="font-weight:500;">— ${a.detail}</span>` : ""}</div>
          <div class="achv-meta">${a.org} · ${fmtDate(a.date)} · <span class="tag" style="padding:1px 7px;">${a.type}</span> ${statusTag}</div>
          ${a.reviewRemarks ? `<div class="small muted" style="margin-top:4px;">Faculty: ${a.reviewRemarks}</div>` : ""}
          ${facultyBtns}
        </div>
        ${editable ? `<button type="button" class="btn btn-ghost btn-sm achv-del-btn" data-id="${a.id}" title="Remove"><i data-lucide="trash-2" class="icon" style="width:14px;height:14px;"></i></button>` : ""}
      </div>`;
  }


  function addSkillFormHtml() {
    return `
      <div class="card-pad" style="background:var(--surface-muted); border-radius:var(--radius-sm); margin-bottom:12px;">
        <div class="field-row">
          <div class="field"><label>Skill name</label><input type="text" id="new-skill-name" placeholder="e.g. Power BI" /></div>
          <div class="field"><label>Proficiency (%)</label><input type="number" id="new-skill-pct" min="0" max="100" value="50" /></div>
        </div>
        <div class="flex gap-8"><button class="btn btn-primary btn-sm" id="save-skill-btn">Add</button><button class="btn btn-secondary btn-sm" id="cancel-skill-btn">Cancel</button></div>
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
          <div class="field"><label>Date</label><input type="date" id="new-achv-date" value="2026-08-17" /></div>
        </div>
        <div class="field"><label>Title</label><input type="text" id="new-achv-title" placeholder="e.g. National Hackathon 2026" /></div>
        <div class="field-row">
          <div class="field"><label>Organisation / Result</label><input type="text" id="new-achv-org" placeholder="e.g. Winner" /></div>
          <div class="field"><label>Detail (optional)</label><input type="text" id="new-achv-detail" placeholder="e.g. 92%" /></div>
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
        <p class="small muted" style="margin:0;">No analysis yet — upload a resume or paste text, then click Analyse.</p>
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
      const ats = SkillAnalyzer.computeAtsScore(text, extracted);

      // Merge into student skills (new skills at 55 proficiency, existing keep max)
      const skillMap = {};
      (student.skills || []).forEach((s) => {
        skillMap[s.name] = s.proficiency;
      });
      extracted.forEach((name) => {
        if (skillMap[name] == null) skillMap[name] = 55;
        else skillMap[name] = Math.max(skillMap[name], 55);
      });
      const merged = Object.keys(skillMap).map((name) => ({
        name,
        proficiency: skillMap[name],
      }));

      DB.updateStudent(student.id, { skills: merged });
      DB.saveResumeAnalysis(student.id, {
        atsScore: ats.score,
        breakdown: ats.breakdown,
        extractedSkills: extracted,
        fileName: fileName || (textArea && textArea.value ? "pasted-text" : null),
        textPreview: text.slice(0, 500),
        warning: ats.warning || null,
      });

      Nav.showToast(
        `Extracted ${extracted.length} skills · ATS score ${ats.score}%`,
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
          '<i data-lucide="sparkles" class="icon" style="width:14px;height:14px;"></i> Analyse &amp; update skill index';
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

    if (!editable) return;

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

    const addSkillBtn = document.getElementById("add-skill-btn");
    if (addSkillBtn) {
      addSkillBtn.addEventListener("click", () => {
        document.getElementById("add-skill-form-mount").innerHTML = addSkillFormHtml();
        addSkillBtn.style.display = "none";
        document.getElementById("save-skill-btn").addEventListener("click", () => {
          const name = document.getElementById("new-skill-name").value.trim();
          const pct = Math.max(0, Math.min(100, parseInt(document.getElementById("new-skill-pct").value, 10) || 0));
          if (!name) {
            Nav.showToast("Please enter a skill name.", "error");
            return;
          }
          const skills = student.skills.filter((s) => s.name.toLowerCase() !== name.toLowerCase());
          skills.push({ name, proficiency: pct });
          DB.updateStudent(student.id, { skills });
          Nav.showToast(`Added "${name}" to your skillset.`, "success");
          renderAll();
        });
        document.getElementById("cancel-skill-btn").addEventListener("click", () => renderAll());
      });
    }

    document.querySelectorAll(".remove-skill-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const skills = student.skills.filter((s) => s.name !== btn.dataset.skill);
        DB.updateStudent(student.id, { skills });
        renderAll();
      });
    });

    const addAchvBtn = document.getElementById("add-achv-btn");
    if (addAchvBtn) {
      addAchvBtn.addEventListener("click", () => {
        document.getElementById("add-achv-form-mount").innerHTML = addAchvFormHtml();
        addAchvBtn.style.display = "none";
        document.getElementById("save-achv-btn").addEventListener("click", () => {
          const title = document.getElementById("new-achv-title").value.trim();
          if (!title) {
            Nav.showToast("Please enter a title.", "error");
            return;
          }
          const achievement = {
            id: `a-${Date.now()}`,
            type: document.getElementById("new-achv-type").value,
            title,
            org: document.getElementById("new-achv-org").value.trim() || "—",
            detail: document.getElementById("new-achv-detail").value.trim(),
            date: document.getElementById("new-achv-date").value || new Date().toISOString().slice(0, 10),
          };
          achievement.status = "PENDING_REVIEW";
          DB.updateStudent(student.id, { achievements: student.achievements.concat(achievement) });
          Nav.showToast("Achievement submitted for faculty verification.", "success");
          Nav.showToast("Achievement added — your resume will update automatically.", "success");
          renderAll();
        });
        document.getElementById("cancel-achv-btn").addEventListener("click", () => renderAll());
      });
    }

    document.querySelectorAll(".remove-achv-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const achievements = student.achievements.filter((a) => a.id !== btn.dataset.id);
        DB.updateStudent(student.id, { achievements });
        renderAll();
      });
    });
  }

  function renderAll() {
    renderSwitcher();
    renderProfile();
  }

  renderAll();
})();
