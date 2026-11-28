(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  const session = Nav.initPage({
    page: "opportunities",
    title: "Opportunities",
    allowedRoles: ["student", "parent", "faculty"],
  });
  if (!session) return;

  const switcherMount = document.getElementById("switcher-mount");
  const filterMount = document.getElementById("filter-mount");
  const oppsMount = document.getElementById("opps-mount");
  const inequalityMount = document.getElementById("inequality-mount");

  let typeFilter = "all";
  let statusFilter = "all";

  const TYPE_META = {
    hackathon: { icon: "rocket", label: "Hackathon" },
    internship: { icon: "briefcase", label: "Internship" },
    job: { icon: "building-2", label: "Job" },
  };

  function renderFilters() {
    const types = ["all", "hackathon", "internship", "job"];
    const statuses = ["all", "upcoming", "ongoing"];
    filterMount.innerHTML = `
      <div class="flex gap-8 wrap items-center">
        <span class="small faint" style="margin-right:2px;">Type:</span>
        ${types.map((t) => `<button class="chip type-chip ${t === typeFilter ? "active" : ""}" data-type="${t}">${t === "all" ? "All" : TYPE_META[t].label}</button>`).join("")}
        <span class="small faint" style="margin:0 2px 0 12px;">Status:</span>
        ${statuses.map((s) => `<button class="chip status-chip ${s === statusFilter ? "active" : ""}" data-status="${s}">${s === "all" ? "All" : s[0].toUpperCase() + s.slice(1)}</button>`).join("")}
      </div>`;
    filterMount.querySelectorAll(".type-chip").forEach((btn) =>
      btn.addEventListener("click", () => {
        typeFilter = btn.dataset.type;
        renderFilters();
        renderList();
      })
    );
    filterMount.querySelectorAll(".status-chip").forEach((btn) =>
      btn.addEventListener("click", () => {
        statusFilter = btn.dataset.status;
        renderFilters();
        renderList();
      })
    );
  }

  function daysUntil(dateStr) {
    const d = new Date(dateStr);
    const today = new Date(2026, 7, 17);
    return Math.round((d - today) / 86400000);
  }

  // Opportunity Inequality Detector (student view). The server compares the student with peers
  // who have the same goal and a similar skill index, and returns counts only (no peer names).
  async function renderInequalityBanner(student) {
    if (window.Features && !Features.on("inequalityDetector")) {
      inequalityMount.innerHTML = "";
      return;
    }
    let nudge = null;
    try {
      nudge = await Api.json(`/api/students/${student.id}/inequality`);
    } catch (e) {
      nudge = null;
    }
    if (!nudge || !nudge.flagged) {
      inequalityMount.innerHTML = "";
      return;
    }
    const goal = DB.getGoal(student.goalId);
    inequalityMount.innerHTML = `
      <div class="card card-pad" style="background:var(--warning-soft); border-color:transparent;">
        <div class="flex items-center gap-12">
          <i data-lucide="scale" class="icon" style="color:var(--warning); width:22px;height:22px;"></i>
          <div>
            <strong style="font-size:13.5px;">Opportunity Inequality Detector</strong>
            <p class="small" style="margin:2px 0 0;">Peers with a similar ${goal.name} skill profile (index ~${nudge.skillIndex}%) have applied to as many as <strong>${nudge.peerApplications}</strong> opportunities — ${student.name.split(" ")[0]} has applied to only <strong>${nudge.myApplications}</strong>. A nudge or awareness session could help close this gap.</p>
          </div>
        </div>
      </div>`;
    if (window.lucide) lucide.createIcons();
  }

  function renderList() {
    const studentId = Session.getViewingStudentId();
    const student = DB.getStudent(studentId);
    if (!student) return;

    renderInequalityBanner(student);

    let opps = DB.OPPORTUNITIES.map((o) => ({ ...o, match: DB.computeMatchScore(student, o.requiredSkills) }));
    if (typeFilter !== "all") opps = opps.filter((o) => o.type === typeFilter);
    if (statusFilter !== "all") opps = opps.filter((o) => o.status === statusFilter);
    opps.sort((a, b) => b.match - a.match);

    if (!opps.length) {
      oppsMount.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><i data-lucide="search-x" class="icon"></i><p>No opportunities match these filters.</p></div>`;
      if (window.lucide) lucide.createIcons();
      return;
    }

    oppsMount.innerHTML = opps
      .map((o, i) => {
        const meta = TYPE_META[o.type];
        const dleft = daysUntil(o.deadline);
        const matchBand = o.match >= 70 ? "success" : o.match >= 45 ? "warning" : "danger";
        return `
        <div class="card card-pad" style="animation:cardIn 420ms ease both; animation-delay:${i * 30}ms;">
          <div class="flex justify-between items-center" style="margin-bottom:8px;">
            <span class="tag tag-accent"><i data-lucide="${meta.icon}" class="icon" style="width:12px;height:12px;"></i> ${meta.label}</span>
            <span class="tag ${matchBand === "success" ? "tag-success" : matchBand === "warning" ? "tag-warning" : "tag-danger"}">${o.match}% match</span>
          </div>
          <h4 style="font-size:14.5px; margin-bottom:2px;">${o.title}</h4>
          <p class="small muted" style="margin:0 0 10px;">${o.org} · ${o.mode} · ${o.location}</p>
          <p class="small" style="margin:0 0 10px; color:var(--text-muted);">${o.description}</p>
          <div class="flex gap-8 wrap" style="margin-bottom:10px;">
            ${o.requiredSkills.map((s) => `<span class="tag">${s}</span>`).join("")}
          </div>
          <div class="flex justify-between items-center small muted" style="margin-bottom:12px;">
            <span><i data-lucide="calendar-clock" class="icon" style="width:12px;height:12px; vertical-align:-2px;"></i> ${dleft >= 0 ? `${dleft} days left` : "Closed"}</span>
            <span>${o.reward}</span>
          </div>
          <button class="btn btn-primary btn-sm btn-block apply-btn" data-title="${o.title.replace(/"/g, "&quot;")}">
            <i data-lucide="send" class="icon" style="width:13px;height:13px;"></i> Apply
          </button>
        </div>`;
      })
      .join("");

    oppsMount.querySelectorAll(".apply-btn").forEach((btn) =>
      btn.addEventListener("click", () => Nav.showToast(`Application submitted for "${btn.dataset.title}" (demo).`, "success"))
    );

    if (window.lucide) lucide.createIcons();
  }

  Nav.mountStudentSwitcher(switcherMount, session, () => {
    renderList();
  });
  renderFilters();
  renderList();
})();
