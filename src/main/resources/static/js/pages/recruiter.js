(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  const session = Nav.initPage({
    page: "recruiter",
    title: "Talent Search",
    allowedRoles: ["recruiter"],
  });
  if (!session) return;

  const students = DB.getAllStudents();
  let lastRanked = [];
  let pendingRecruit = null; // { studentId, composite, matchPct }

  const resultsMount = document.getElementById("results-mount");
  const insightMount = document.getElementById("insight-mount");
  const countEl = document.getElementById("results-count");
  const jdHint = document.getElementById("jd-skills-hint");

  const modal = document.getElementById("recruit-modal");
  const remarkEl = document.getElementById("recruit-remark");

  function showModal(show) {
    if (!modal) return;
    modal.style.display = show ? "flex" : "none";
    modal.hidden = !show;
    document.body.style.overflow = show ? "hidden" : "";
  }

  function openRecruitModal(studentId, composite, matchPct) {
    const stu = DB.getStudent(studentId);
    if (!stu) return;
    pendingRecruit = { studentId, composite, matchPct };
    document.getElementById("recruit-modal-title").textContent = "Recruit " + stu.name;
    document.getElementById("recruit-modal-sub").textContent =
      "Match " + matchPct + "% · Composite index " + composite + "% · " + (stu.education ? stu.education.course : "");
    remarkEl.value = "Impressed by your skill profile for this role. We would like to move forward - please respond with your availability.";
    showModal(true);
  }

  function confirmRecruit() {
    if (!pendingRecruit) return;
    const stu = DB.getStudent(pendingRecruit.studentId);
    if (!stu) return;
    const roleTitle = document.getElementById("role-title").value || "Open role";
    const remark = (remarkEl.value || "").trim();
    const company = session.company || "Hiring partner";

    DB.addRecruitment({
      studentId: stu.id,
      studentName: stu.name,
      recruiterName: session.name,
      company: company,
      roleTitle: roleTitle,
      remark: remark,
      matchPct: pendingRecruit.matchPct,
      composite: pendingRecruit.composite,
    });

    DB.addNotification({
      studentId: stu.id,
      type: "recruit_offer",
      title: "Recruitment offer from " + company,
      body:
        session.name +
        " invited you for \"" +
        roleTitle +
        "\"" +
        (remark ? " - \"" + remark + "\"" : ""),
      meta: {
        roleTitle: roleTitle,
        company: company,
        recruiterName: session.name,
        remark: remark,
      },
    });

    showModal(false);
    pendingRecruit = null;
    Nav.showToast("Offer sent - " + stu.name + " will see it on their dashboard.", "success");
  }

  document.getElementById("recruit-modal-close").onclick = function () {
    showModal(false);
  };
  document.getElementById("recruit-modal-cancel").onclick = function () {
    showModal(false);
  };
  document.getElementById("recruit-modal-confirm").onclick = confirmRecruit;

  function renderResults(ranked, requiredSkills) {
    lastRanked = ranked || [];
    if (!lastRanked.length) {
      resultsMount.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1;"><i data-lucide="search-x" class="icon"></i><p>No candidates ranked yet. Paste a JD and click Find best matches.</p></div>';
      countEl.textContent = "";
      insightMount.innerHTML = "";
      if (window.lucide) lucide.createIcons();
      return;
    }

    const roleTitle = document.getElementById("role-title").value || "this role";
    countEl.textContent = lastRanked.length + ' candidates ranked for "' + roleTitle + '"';

    const top = lastRanked[0];
    insightMount.innerHTML =
      '<div class="card card-pad" style="background:var(--accent-soft,#eef2ff);border-color:transparent;">' +
      '<div class="flex items-center gap-12">' +
      '<i data-lucide="trophy" class="icon" style="color:var(--accent);width:20px;height:20px;"></i>' +
      '<p class="small" style="margin:0;"><strong>Best match:</strong> ' +
      top.student.name +
      " - " +
      top.composite +
      "% composite (JD match " +
      top.match.match_percentage +
      "%, skill index " +
      top.fitIndex +
      "%). Required skills extracted: " +
      (requiredSkills || []).slice(0, 8).join(", ") +
      ((requiredSkills || []).length > 8 ? "…" : "") +
      ".</p></div></div>";

    resultsMount.innerHTML = lastRanked
      .slice(0, 12)
      .map(function (r, i) {
        const s = r.student;
        const goal = DB.getGoal(s.goalId);
        const band = r.composite >= 70 ? "success" : r.composite >= 45 ? "warning" : "danger";
        const matchedNames = (r.match.matched || []).map(function (m) {
          return m.skill;
        });
        const gapNames = (r.match.gaps || []).map(function (g) {
          return g.skill;
        });
        return (
          '<div class="card card-pad" style="animation:cardIn 380ms ease both;animation-delay:' +
          i * 25 +
          "ms;" +
          (i === 0 ? "border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft);" : "") +
          '">' +
          '<div class="flex justify-between items-center" style="margin-bottom:10px;">' +
          '<div class="flex items-center gap-12">' +
          DB.getAvatarHtml(s, "width:40px;height:40px;") +
          "<div><div style=\"font-weight:700;\">" +
          s.name +
          (i === 0 ? ' <span class="tag" style="background:#eef2ff;color:#4f46e5;font-size:10px;">TOP MATCH</span>' : "") +
          '</div><div class="small muted">' +
          (goal ? goal.name : "") +
          " · " +
          s.education.institution +
          " (" +
          s.education.tier +
          ")</div></div></div>" +
          '<div style="text-align:right;"><div style="font-size:22px;font-weight:800;color:var(--' +
          band +
          ');">' +
          r.composite +
          '%</div><div class="small muted">composite</div></div></div>' +
          '<div class="flex gap-8 wrap" style="margin-bottom:10px;">' +
          '<span class="tag" style="background:#ecfdf5;color:#047857;">JD match ' +
          r.match.match_percentage +
          "%</span>" +
          '<span class="tag" style="background:#eff6ff;color:#1d4ed8;">Skill index ' +
          r.fitIndex +
          "%</span></div>" +
          (matchedNames.length
            ? '<div class="small" style="margin-bottom:6px;"><strong>Matched:</strong> ' + matchedNames.slice(0, 6).join(", ") + "</div>"
            : "") +
          (gapNames.length
            ? '<div class="small muted" style="margin-bottom:10px;"><strong>Gaps:</strong> ' + gapNames.slice(0, 5).join(", ") + "</div>"
            : "") +
          '<div class="flex gap-8 wrap">' +
          '<a class="btn btn-secondary btn-sm" href="profile.html?student=' +
          s.id +
          '"><i data-lucide="user" class="icon" style="width:13px;height:13px;"></i> View profile</a>' +
          '<a class="btn btn-secondary btn-sm" href="skill-graph.html?student=' +
          s.id +
          '"><i data-lucide="radar" class="icon" style="width:13px;height:13px;"></i> Skill graph</a>' +
          '<button type="button" class="btn btn-primary btn-sm recruit-btn" data-id="' +
          s.id +
          '" data-composite="' +
          r.composite +
          '" data-match="' +
          r.match.match_percentage +
          '"><i data-lucide="send" class="icon" style="width:13px;height:13px;"></i> Recruit</button>' +
          "</div></div>"
        );
      })
      .join("");

    resultsMount.querySelectorAll(".recruit-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openRecruitModal(btn.getAttribute("data-id"), Number(btn.getAttribute("data-composite")), Number(btn.getAttribute("data-match")));
      });
    });

    if (window.lucide) lucide.createIcons();
  }

  async function runMatch() {
    const jd = document.getElementById("jd-text").value || "";
    if (jd.trim().length < 20) {
      Nav.showToast("Paste a fuller job description first.", "error");
      return;
    }
    const btn = document.getElementById("run-match-btn");
    btn.disabled = true;
    btn.textContent = "Analysing…";
    try {
      await SkillAnalyzer.load();
      const result = SkillAnalyzer.rankStudentsForJd(jd, students);
      if (jdHint) {
        jdHint.textContent = result.requiredSkills.length
          ? "Extracted: " + result.requiredSkills.slice(0, 10).join(", ")
          : "No known skills detected in JD - try adding tech keywords.";
      }
      renderResults(result.ranked, result.requiredSkills);
    } catch (e) {
      console.error(e);
      Nav.showToast("Matching failed - check console.", "error");
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i data-lucide="sparkles" class="icon" style="width:15px;height:15px;"></i> Find best matches';
      if (window.lucide) lucide.createIcons();
    }
  }

  document.getElementById("run-match-btn").addEventListener("click", runMatch);

  // Auto-run once dictionaries load so the page isn't empty
  SkillAnalyzer.load().then(function () {
    runMatch();
  });
})();
