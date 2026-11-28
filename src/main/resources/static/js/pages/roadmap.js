(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  const session = Nav.initPage({
    page: "roadmap",
    title: "Roadmap",
    allowedRoles: ["student", "parent", "faculty"],
  });
  if (!session) return;

  const TARGET = 70; // proficiency considered "goal-ready" for a required skill
  const ACTION_TEMPLATES = [
    "Take a focused micro-course on {skill} (est. 2 weeks) and complete every graded exercise.",
    "Build a small hands-on project that applies {skill} end-to-end and add it to your portfolio.",
    "Attempt 3 timed practice assessments in {skill} to benchmark yourself against peers.",
    "Join a peer study group or find a mentor focused on {skill} for weekly accountability.",
  ];
  function actionFor(skillName) {
    const idx = skillName.length % ACTION_TEMPLATES.length;
    return ACTION_TEMPLATES[idx].replace(/\{skill\}/g, skillName);
  }

  const switcherMount = document.getElementById("switcher-mount");
  const mount = document.getElementById("roadmap-mount");

  function render() {
    Nav.mountStudentSwitcher(switcherMount, session, () => render());

    const studentId = Session.getViewingStudentId();
    const student = DB.getStudent(studentId);
    if (!student) {
      mount.innerHTML = `<div class="empty-state"><i data-lucide="route" class="icon"></i><p>No student selected.</p></div>`;
      if (window.lucide) lucide.createIcons();
      return;
    }
    const goal = DB.getGoal(student.goalId);

    const rows = goal.requiredSkills.map((rs) => {
      const owned = student.skills.find((s) => s.name === rs.skill);
      const current = owned ? owned.proficiency : 0;
      return { skill: rs.skill, current, peerPct: rs.peerPct, gap: TARGET - current };
    });

    const gapSkills = rows.filter((r) => r.gap > 0).sort((a, b) => b.gap - a.gap);
    const nextBest = gapSkills[0];

    const heroHtml = nextBest
      ? `
      <div class="card card-pad" style="background:linear-gradient(135deg, var(--accent-soft), var(--teal-soft)); border-color: var(--accent-soft-strong); margin-bottom:20px;">
        <div class="flex items-center gap-12" style="margin-bottom:10px;">
          <div class="card-icon" style="margin:0; background:var(--surface);"><i data-lucide="sparkles" class="icon" style="color:var(--accent-strong);"></i></div>
          <div>
            <div class="small muted" style="font-weight:700; text-transform:uppercase; letter-spacing:0.04em;">Best next action</div>
            <h2 style="font-size:19px;">Learn <span style="color:var(--accent-strong);">${nextBest.skill}</span></h2>
          </div>
        </div>
        <p style="font-size:13.5px; margin:0 0 10px;">${actionFor(nextBest.skill)}</p>
        <div class="tag tag-accent"><i data-lucide="users" class="icon" style="width:12px;height:12px;"></i> ${nextBest.peerPct}% of ${goal.name} aspirants already have this skill</div>
      </div>`
      : `
      <div class="card card-pad" style="background:var(--success-soft); border-color:transparent; margin-bottom:20px;">
        <div class="flex items-center gap-12">
          <i data-lucide="party-popper" class="icon" style="color:var(--success); width:26px;height:26px;"></i>
          <div>
            <h3 style="font-size:16px;">You're meeting the benchmark on every required skill for ${goal.name}!</h3>
            <p class="small muted" style="margin:2px 0 0;">Keep sharpening your strongest skills and start exploring stretch opportunities.</p>
          </div>
        </div>
      </div>`;

    const rowsHtml = rows
      .map((r) => {
        const band = DB.bandLabel(r.current);
        const isNext = nextBest && r.skill === nextBest.skill;
        return `
        <div class="card card-pad" style="margin-bottom:12px; ${isNext ? "border-color:var(--accent); box-shadow:0 0 0 3px var(--accent-soft);" : ""}">
          <div class="flex justify-between items-center wrap gap-12">
            <div style="min-width:170px;">
              <div style="font-weight:700; font-size:13.5px;">${r.skill}</div>
              ${isNext ? `<span class="tag tag-accent" style="margin-top:4px;">Recommended next</span>` : ""}
            </div>
            <div style="flex:1; min-width:180px;">
              <div class="flex justify-between small muted" style="margin-bottom:4px;">
                <span>Required benchmark: ${TARGET}%</span><span>Your proficiency: ${r.current}%</span>
              </div>
              <div class="pbar-track" style="position:relative; overflow:visible;">
                <div class="pbar-fill ${band}" style="width:${r.current}%; overflow:hidden;"></div>
                <div title="Required benchmark" style="position:absolute; top:-3px; left:${TARGET}%; width:2px; height:14px; background:var(--text); border-radius:1px;"></div>
              </div>
            </div>
            <div style="text-align:right; min-width:160px;">
              <span class="tag ${band === "strong" ? "tag-success" : band === "moderate" ? "tag-warning" : "tag-danger"}">${band}</span>
              <div class="small faint" style="margin-top:6px;"><i data-lucide="users" class="icon" style="width:11px;height:11px; vertical-align:-2px;"></i> ${r.peerPct}% of peers with this goal have it</div>
            </div>
          </div>
        </div>`;
      })
      .join("");

    mount.innerHTML = `
      ${heroHtml}
      <div class="section-heading"><h3><i data-lucide="list-checks" class="icon"></i> Required skillset vs. your current skillset</h3></div>
      ${rowsHtml}
    `;
    if (window.lucide) lucide.createIcons();
  }

  render();
})();
