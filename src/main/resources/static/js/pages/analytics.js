(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  const session = Nav.initPage({
    page: "analytics",
    title: "Class Analytics",
    allowedRoles: ["faculty"],
  });
  if (!session) return;

  const students = DB.getAllStudents();
  let searchTerm = "";
  let statusFilter = "all";
  let goalFilter = "all";
  let selectedId = null;

  /* ---------- KPI row ---------- */
  const summary = DB.getRosterSummary(students);
  const kpiMount = document.getElementById("kpi-mount");
  kpiMount.innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Total Students</div><div class="kpi-value">${summary.total}</div></div>
    <div class="kpi-card" style="border-color:var(--success);"><div class="kpi-label"><span class="status-dot on-track"></span> On Track</div><div class="kpi-value" style="color:var(--success);">${summary["on-track"]}</div></div>
    <div class="kpi-card" style="border-color:var(--warning);"><div class="kpi-label"><span class="status-dot needs-attention"></span> Needs Attention</div><div class="kpi-value" style="color:var(--warning);">${summary["needs-attention"]}</div></div>
    <div class="kpi-card" style="border-color:var(--danger);"><div class="kpi-label"><span class="status-dot at-risk"></span> At Risk</div><div class="kpi-value" style="color:var(--danger);">${summary["at-risk"]}</div></div>
  `;

  /* ---------- opportunity-inequality pairs ---------- */
  function findInequalityPairs() {
    const byGoal = {};
    students.forEach((s) => {
      (byGoal[s.goalId] = byGoal[s.goalId] || []).push(s);
    });
    const pairs = [];
    Object.values(byGoal).forEach((group) => {
      for (let i = 0; i < group.length; i++) {
        for (let j = 0; j < group.length; j++) {
          if (i === j) continue;
          const a = group[i], b = group[j];
          const fitA = DB.computeGoalFitIndex(a), fitB = DB.computeGoalFitIndex(b);
          if (Math.abs(fitA - fitB) <= 8 && b.opportunityApplications - a.opportunityApplications >= 4) {
            pairs.push({ low: a, high: b, fitA, fitB });
          }
        }
      }
    });
    // dedupe by "low" student, keep the most striking gap
    const byLow = {};
    pairs.forEach((p) => {
      const gap = p.high.opportunityApplications - p.low.opportunityApplications;
      if (!byLow[p.low.id] || gap > byLow[p.low.id].gap) byLow[p.low.id] = { ...p, gap };
    });
    return Object.values(byLow).sort((a, b) => b.gap - a.gap).slice(0, 4);
  }

  const inequalityMount = document.getElementById("inequality-mount");
  const pairs = findInequalityPairs();
  if (pairs.length) {
    inequalityMount.innerHTML = `
      <div class="card card-pad">
        <div class="section-heading"><h3><i data-lucide="scale" class="icon"></i> Opportunity Inequality Detector</h3></div>
        <div class="grid grid-2">
          ${pairs
            .map(
              (p) => `
            <div style="background:var(--warning-soft); border-radius:var(--radius-sm); padding:12px 14px; font-size:12.5px;">
              <strong>${p.low.name}</strong> and <strong>${p.high.name}</strong> have a similar skill index (${p.fitA}% vs ${p.fitB}%) for the same goal, but <strong>${p.high.name.split(" ")[0]}</strong> has applied to <strong>${p.high.opportunityApplications}</strong> opportunities while <strong>${p.low.name.split(" ")[0]}</strong> has applied to only <strong>${p.low.opportunityApplications}</strong>. Consider an awareness nudge.
            </div>`
            )
            .join("")}
        </div>
      </div>`;
  }

  /* ---------- filters ---------- */
  const goalFilterSelect = document.getElementById("goal-filter");
  DB.GOALS.forEach((g) => {
    const opt = document.createElement("option");
    opt.value = g.id;
    opt.textContent = g.name;
    goalFilterSelect.appendChild(opt);
  });
  goalFilterSelect.addEventListener("change", (e) => {
    goalFilter = e.target.value;
    renderTable();
  });

  document.getElementById("search-input").addEventListener("input", (e) => {
    searchTerm = e.target.value.trim().toLowerCase();
    renderTable();
  });

  const statusFilterMount = document.getElementById("status-filter-mount");
  const statusOptions = ["all", "on-track", "needs-attention", "at-risk"];
  statusFilterMount.innerHTML = statusOptions
    .map((s) => `<button class="chip status-filter-chip ${s === "all" ? "active" : ""}" data-status="${s}">${s === "all" ? "All" : DB.STATUS_META[s].label}</button>`)
    .join("");
  statusFilterMount.querySelectorAll(".status-filter-chip").forEach((btn) =>
    btn.addEventListener("click", () => {
      statusFilter = btn.dataset.status;
      statusFilterMount.querySelectorAll(".status-filter-chip").forEach((b) => b.classList.toggle("active", b === btn));
      renderTable();
    })
  );

  const severity = { "at-risk": 0, "needs-attention": 1, "on-track": 2 };

  function renderTable() {
    let list = students.filter((s) => s.name.toLowerCase().includes(searchTerm));
    if (statusFilter !== "all") list = list.filter((s) => s.status === statusFilter);
    if (goalFilter !== "all") list = list.filter((s) => s.goalId === goalFilter);
    list = list
      .map((s) => ({ s, fit: DB.computeGoalFitIndex(s) }))
      .sort((a, b) => severity[a.s.status] - severity[b.s.status] || a.fit - b.fit)
      .map((x) => x.s);

    const tbody = document.getElementById("roster-body");
    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><i data-lucide="search-x" class="icon"></i><p class="small">No students match these filters.</p></div></td></tr>`;
      if (window.lucide) lucide.createIcons();
      return;
    }
    tbody.innerHTML = list
      .map((s) => {
        const goal = DB.getGoal(s.goalId);
        const fit = DB.computeGoalFitIndex(s);
        const meta = DB.STATUS_META[s.status];
        return `
        <tr class="row-clickable" data-id="${s.id}">
          <td><div class="flex items-center gap-8">${DB.getAvatarHtml(s, "width:28px;height:28px;font-size:10.5px;")}${s.name}</div></td>
          <td>${goal.name}</td>
          <td class="small muted">${s.education.institution} <span class="faint">(${s.education.year})</span></td>
          <td><strong>${fit}%</strong></td>
          <td><span class="status-badge ${s.status}"><span class="status-dot ${s.status}"></span>${meta.label}</span></td>
          <td>${s.opportunityApplications}</td>
        </tr>`;
      })
      .join("");
    tbody.querySelectorAll("tr.row-clickable").forEach((tr) =>
      tr.addEventListener("click", () => {
        selectedId = tr.dataset.id;
        renderDrilldown();
      })
    );
    if (window.lucide) lucide.createIcons();
  }

  function renderDrilldown() {
    const mount = document.getElementById("drilldown-mount");
    const student = students.find((s) => s.id === selectedId);
    if (!student) {
      mount.innerHTML = "";
      return;
    }
    const goal = DB.getGoal(student.goalId);
    const fit = DB.computeGoalFitIndex(student);
    const meta = DB.STATUS_META[student.status];

    mount.innerHTML = `
      <div class="card card-pad" style="animation:cardIn 380ms ease both;">
        <div class="flex justify-between items-center wrap gap-12" style="margin-bottom:16px;">
          <div class="flex items-center gap-12">
            ${DB.getAvatarHtml(student, "width:48px;height:48px;font-size:16px;")}
            <div>
              <h3 style="font-size:16px;">${student.name}</h3>
              <p class="small muted" style="margin:2px 0 0;">${goal.name} · ${student.education.institution} (${student.education.year})</p>
            </div>
          </div>
          <div class="flex gap-8">
            <span class="status-badge ${student.status}"><span class="status-dot ${student.status}"></span>${meta.label}</span>
            <span class="tag tag-teal">Skill Index: ${fit}%</span>
          </div>
        </div>

        <div class="card-pad" style="background:var(--surface-muted); border-radius:var(--radius-sm); margin-bottom:16px;">
          <div class="flex items-center gap-12">
            <i data-lucide="lightbulb" class="icon" style="color:var(--accent-strong);"></i>
            <p style="font-size:13px; margin:0;"><strong>Root-cause insight:</strong> ${student.statusNote}</p>
          </div>
        </div>

        <div class="grid grid-2" style="align-items:start;">
          <div>
            <div class="section-heading"><h3><i data-lucide="book-open" class="icon"></i> Subject-level breakdown</h3></div>
            ${
              student.subjects && student.subjects.length
                ? student.subjects
                    .map(
                      (sub) => `
              <div class="skill-row">
                <div class="skill-name">${sub.name}</div>
                <div class="pbar-track"><div class="pbar-fill ${DB.bandLabel(sub.score)}" style="width:${sub.score}%;"></div></div>
                <div class="skill-pct">${sub.score}%</div>
              </div>`
                    )
                    .join("")
                : `<p class="small muted">No subject data.</p>`
            }
          </div>
          <div>
            <div class="section-heading"><h3><i data-lucide="sliders-horizontal" class="icon"></i> Skill snapshot</h3></div>
            ${student.skills
              .slice()
              .sort((a, b) => b.proficiency - a.proficiency)
              .map(
                (sk) => `
              <div class="skill-row">
                <div class="skill-name">${sk.name}</div>
                <div class="pbar-track"><div class="pbar-fill ${DB.bandLabel(sk.proficiency)}" style="width:${sk.proficiency}%;"></div></div>
                <div class="skill-pct">${sk.proficiency}%</div>
              </div>`
              )
              .join("")}
          </div>
        </div>

        <div class="divider"></div>
        <div class="flex justify-between items-center wrap gap-12">
          <div class="flex gap-8 wrap">
            <a class="btn btn-secondary btn-sm" href="profile.html?student=${student.id}"><i data-lucide="user-round" class="icon" style="width:13px;height:13px;"></i> Full Profile</a>
            <a class="btn btn-secondary btn-sm" href="skill-graph.html?student=${student.id}"><i data-lucide="radar" class="icon" style="width:13px;height:13px;"></i> Skill Graph</a>
            <a class="btn btn-secondary btn-sm" href="roadmap.html?student=${student.id}"><i data-lucide="route" class="icon" style="width:13px;height:13px;"></i> Roadmap</a>
          </div>
          <button class="btn btn-primary btn-sm" id="schedule-btn"><i data-lucide="calendar-plus" class="icon" style="width:13px;height:13px;"></i> Schedule Mentorship</button>
        </div>
        <div id="schedule-form-mount"></div>
      </div>
    `;

    const scheduleBtn = document.getElementById("schedule-btn");
    // Meetings arrive in Round 2, so hide scheduling in earlier builds.
    if (window.Features && !Features.on("meetings")) scheduleBtn.remove();
    const scheduleFormMount = document.getElementById("schedule-form-mount");
    scheduleBtn.addEventListener("click", () => {
      if (window.GoogleMeet) GoogleMeet.preload();
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      scheduleFormMount.innerHTML = `
        <div class="card-pad" style="background:var(--surface-muted); border-radius:var(--radius-sm); margin-top:14px;">
          <div class="field-row">
            <div class="field"><label>Date</label><input type="date" id="sched-date" min="${today}" value="${today}" /></div>
            <div class="field"><label>Time</label><input type="time" id="sched-time" value="11:00" /></div>
            <div class="field"><label>Duration</label>
              <select id="sched-duration">
                <option value="15">15 min</option>
                <option value="30" selected>30 min</option>
                <option value="45">45 min</option>
                <option value="60">60 min</option>
              </select>
            </div>
            <div class="field"><label>Mode</label>
              <select id="sched-mode"><option value="Online">Online (Google Meet)</option><option value="In-person">In-person</option></select>
            </div>
          </div>
          <div class="field"><label>Agenda</label><input type="text" id="sched-title" value="Mentorship check-in with ${student.name}" /></div>
          <div class="flex gap-8"><button class="btn btn-primary btn-sm" id="sched-confirm-btn">Confirm</button><button class="btn btn-secondary btn-sm" id="sched-cancel-btn">Cancel</button></div>
        </div>`;
      scheduleBtn.style.display = "none";

      // Pre-filled agenda text is just a suggestion — select it all on focus so
      // the moment the faculty member starts typing, it's replaced with fresh text.
      const titleInput = document.getElementById("sched-title");
      titleInput.addEventListener("focus", () => titleInput.select());
      document.getElementById("sched-cancel-btn").addEventListener("click", () => {
        scheduleFormMount.innerHTML = "";
        scheduleBtn.style.display = "inline-flex";
      });
      document.getElementById("sched-confirm-btn").addEventListener("click", async (ev) => {
        const date = document.getElementById("sched-date").value;
        const time = document.getElementById("sched-time").value;
        const title = document.getElementById("sched-title").value.trim() || `Mentorship check-in with ${student.name}`;
        if (!date || !time) {
          Nav.showToast("Please pick a date and time.", "error");
          return;
        }
        if (new Date(`${date}T${time}:00`) < new Date()) {
          Nav.showToast("Please pick a date and time in the future.", "error");
          return;
        }
        const confirmBtn = ev.currentTarget;
        confirmBtn.disabled = true;
        try {
          const saved = await GoogleMeet.schedule({
            studentId: student.id,
            facultyName: session.name,
            title,
            date,
            time,
            duration: parseInt(document.getElementById("sched-duration").value, 10) || 30,
            mode: document.getElementById("sched-mode").value,
            notes: student.statusNote,
          });
          if (saved.meetError) {
            Nav.showToast(`Session scheduled and ${student.name} notified, but the Meet link wasn't created: ${saved.meetError}`, "error");
          } else {
            Nav.showToast(
              `Mentorship session scheduled with ${student.name}${saved.meetLink ? " on Google Meet" : ""}. ${student.name} has been notified.`,
              "success"
            );
          }
        } catch (err) {
          Nav.showToast(`Couldn't schedule the session: ${err.message}`, "error");
          confirmBtn.disabled = false;
          return;
        }
        scheduleFormMount.innerHTML = "";
        scheduleBtn.style.display = "inline-flex";
      });
      if (window.lucide) lucide.createIcons();
    });

    if (window.lucide) lucide.createIcons();
    mount.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  renderTable();
  if (window.lucide) lucide.createIcons();
})();
