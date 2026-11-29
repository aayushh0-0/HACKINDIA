(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  const session = Nav.initPage({
    page: "home",
    title: "Home",
    allowedRoles: ["student", "parent", "faculty"],
  });
  if (!session) return;

  const firstName = session.name.split(" ")[0];
  const subtitleEl = document.getElementById("page-subtitle");
  const subtitles = {
    student: `Welcome back, ${firstName}. Here's your skill journey at a glance.`,
    parent: `Track your child's progress, roadmap and skill development.`,
    faculty: `Mentor smarter with root-cause insight across your class.`,
  };
  subtitleEl.textContent = subtitles[session.role];

  /* ---------- roster snapshot ---------- */
  const rosterMount = document.getElementById("roster-stat-mount");
  const students = DB.getAllStudents();
  const summary = DB.getRosterSummary(students);
  const pct = (n) => Math.round((n / summary.total) * 100);

  if (session.role === "faculty") {
    rosterMount.innerHTML = `
      <a class="roster-stat-card" href="analytics.html" style="display:block; text-decoration:none; color:inherit;">
        <div class="flex justify-between items-center">
          <div>
            <div class="kpi-label">YOUR CLASS · ${summary.total} STUDENTS TOTAL</div>
            <div class="kpi-value">${summary["on-track"]} on track · ${summary["needs-attention"]} need attention · ${summary["at-risk"]} at risk</div>
          </div>
          <i data-lucide="arrow-up-right" class="icon" style="width:22px;height:22px;color:var(--accent-strong);"></i>
        </div>
        <div class="roster-bar">
          <span style="width:${pct(summary["on-track"])}%; background:var(--success);"></span>
          <span style="width:${pct(summary["needs-attention"])}%; background:var(--warning);"></span>
          <span style="width:${pct(summary["at-risk"])}%; background:var(--danger);"></span>
        </div>
        <div class="roster-legend">
          <div class="roster-legend-item"><span class="status-dot on-track"></span> On Track — ${summary["on-track"]} (${pct(summary["on-track"])}%)</div>
          <div class="roster-legend-item"><span class="status-dot needs-attention"></span> Needs Attention — ${summary["needs-attention"]} (${pct(summary["needs-attention"])}%)</div>
          <div class="roster-legend-item"><span class="status-dot at-risk"></span> At Risk — ${summary["at-risk"]} (${pct(summary["at-risk"])}%)</div>
        </div>
      </a>
    `;
  }

  /* ---------- action cards ---------- */
  const ALL_CARDS = {
    profile: { icon: "user-round", title: "Profile", desc: "Personal, academic and skill details in one digital portfolio." },
    roadmap: { icon: "route", title: "Roadmap", desc: "The next best skill to learn on the way to your goal." },
    skillgraph: { icon: "radar", title: "Skill Graph & Index", desc: "Visualise strengths and gaps across every skill." },
    meetings: { icon: "calendar-check", title: "Meetings", desc: "Mentorship sessions — scheduled, upcoming and completed." },
    opportunities: { icon: "briefcase", title: "Opportunities", desc: "Hackathons, internships and jobs matched to current skills." },
    resume: { icon: "file-text", title: "Resume", desc: "Auto-updating resume you can download anytime." },
    analytics: { icon: "bar-chart-3", title: "Class Analytics", desc: "Spot at-risk students and mentor with root-cause insight." },
    assign: { icon: "user-cog", title: "Assign Mentors", desc: "Search students and assign them to any faculty mentor." },
    tutor: { icon: "bot", title: "AI Tutor", desc: "Ask an AI mentor about skills, study plans and placements." },
    academic: { icon: "award", title: "Academic Records", desc: "Upload marksheets and certificates for faculty verification." },
    cocurricular: { icon: "trophy", title: "Co-curricular", desc: "Sports, clubs and events, verified by your mentor." },
  };
  const CARD_LINKS = {
    profile: "profile.html",
    roadmap: "roadmap.html",
    skillgraph: "skill-graph.html",
    meetings: "meetings.html",
    opportunities: "opportunities.html",
    resume: "resume.html",
    analytics: "analytics.html",
    assign: "assign-mentors.html",
    tutor: "tutor.html",
    academic: "academic.html",
    cocurricular: "cocurricular.html",
  };
  // card key → feature key in js/core/features.js
  const CARD_FEATURE = {};
  const ROLE_CARDS = {
    student: ["profile", "resume", "roadmap", "skillgraph", "opportunities", "academic", "cocurricular", "meetings", "tutor"],
    parent: ["profile", "roadmap", "skillgraph", "academic", "cocurricular", "meetings"],
    faculty: ["analytics", "assign", "academic", "cocurricular", "profile", "roadmap", "skillgraph", "meetings", "opportunities", "resume"],
  };

  const cardsMount = document.getElementById("cards-mount");
  const order = (ROLE_CARDS[session.role] || []).filter(
    (key) => !window.Features || Features.on(CARD_FEATURE[key] || key)
  );
  cardsMount.innerHTML = order
    .map((key, i) => {
      const c = ALL_CARDS[key];
      return `
        <a class="action-card" href="${CARD_LINKS[key]}" style="animation-delay:${i * 45}ms;">
          <div class="card-icon"><i data-lucide="${c.icon}" class="icon"></i></div>
          <h4>${c.title}</h4>
          <p>${c.desc}</p>
          <span class="card-arrow">Open <i data-lucide="arrow-right" class="icon" style="width:13px;height:13px;"></i></span>
        </a>`;
    })
    .join("");

  if (window.lucide) lucide.createIcons();

  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- Student: scheduled mentorship meetings (Google Meet) ---------- */
  function renderScheduledMeetings() {
    if (session.role !== "student" || !window.GoogleMeet || (window.Features && !Features.on("meetings"))) return;
    const upcoming = DB.getMeetingsForStudent(session.studentId)
      .filter((m) => m.status === "scheduled" && GoogleMeet.phase(m) !== "ended")
      .sort((a, b) => GoogleMeet.startOf(a) - GoogleMeet.startOf(b));

    let host = document.getElementById("student-meetings-mount");
    if (!host) {
      host = document.createElement("div");
      host.id = "student-meetings-mount";
      host.style.marginBottom = "18px";
      const main = document.querySelector(".main");
      const topbar = main && main.querySelector(".topbar");
      if (main && topbar) main.insertBefore(host, topbar.nextSibling);
    }
    host.innerHTML = `
      <div class="card card-pad">
        <div class="section-heading">
          <h3><i data-lucide="calendar-clock" class="icon"></i> Scheduled Meetings
            ${upcoming.length ? `<span class="tag tag-accent">${upcoming.length} upcoming</span>` : ""}</h3>
          <a href="meetings.html" class="small">View all</a>
        </div>
        ${
          upcoming.length
            ? upcoming
                .slice(0, 4)
                .map((m) => {
                  const when = GoogleMeet.startOf(m).toLocaleString("en-IN", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  });
                  return `
            <div class="flex justify-between items-center wrap gap-12" style="padding:10px 0; border-top:1px solid var(--border);">
              <div>
                <div style="font-weight:700; font-size:13.5px;">${esc(m.title)}</div>
                <div class="small muted" style="margin-top:2px;">${when} · ${m.duration || 30} min · with ${esc(m.facultyName)} · ${
                    m.mode === "Online" ? "Google Meet" : "In-person"
                  }</div>
              </div>
              <div>${GoogleMeet.joinHtml(m)}</div>
            </div>`;
                })
                .join("")
            : `<p class="small muted" style="margin:0;">No upcoming mentorship sessions yet.</p>`
        }
      </div>`;
    if (window.lucide) lucide.createIcons();
  }
  renderScheduledMeetings();
  setInterval(renderScheduledMeetings, 30000); // turns "Join Google Meet" on at the scheduled time

  /* ---------- Student notifications (meetings, offers) ---------- */
  (function renderStudentNotifications() {
    if (session.role !== "student") return;
    const sid = session.studentId;
    const notifs = DB.getNotificationsForStudent(sid);
    if (!notifs.length) return;

    let host = document.getElementById("student-notifications-mount");
    if (!host) {
      host = document.createElement("div");
      host.id = "student-notifications-mount";
      host.style.marginBottom = "18px";
      const main = document.querySelector(".main");
      const topbar = main && main.querySelector(".topbar");
      if (topbar && topbar.nextSibling) {
        main.insertBefore(host, topbar.nextSibling);
      } else if (main) {
        main.insertBefore(host, main.firstChild.nextSibling);
      }
    }

    const unread = notifs.filter((n) => !n.read).length;
    host.innerHTML = `
      <div class="card card-pad" style="border-left:4px solid var(--accent);">
        <div class="section-heading">
          <h3><i data-lucide="bell" class="icon"></i> Notifications ${
            unread ? `<span class="tag" style="background:#eef2ff;color:#4f46e5;">${unread} new</span>` : ""
          }</h3>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          ${notifs
            .slice(0, 8)
            .map((n) => {
              const d = new Date(n.createdAt).toLocaleString("en-IN", {
                day: "numeric",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              });
              return `
              <div style="padding:12px;border-radius:10px;background:${
                n.read ? "#f8fafc" : "#eef2ff"
              };border:1px solid #e2e8f0;">
                <div class="flex justify-between items-center" style="margin-bottom:4px;">
                  <strong style="font-size:13.5px;">${esc(n.title)}</strong>
                  <span class="small muted">${d}</span>
                </div>
                <p class="small" style="margin:0 0 8px;">${esc(n.body || "")}</p>
                <div class="flex gap-8">
                ${n.type === "meeting" ? `<a class="btn btn-secondary btn-sm" href="meetings.html">Open Meetings</a>` : ""}
                ${
                  !n.read
                    ? `<button type="button" class="btn btn-ghost btn-sm notif-read-btn" data-id="${n.id}">Mark as read</button>`
                    : ""
                }
                </div>
              </div>`;
            })
            .join("")}
        </div>
      </div>`;

    host.querySelectorAll(".notif-read-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        DB.markNotificationRead(btn.getAttribute("data-id"));
        renderStudentNotifications();
        if (window.lucide) lucide.createIcons();
      });
    });
    if (window.lucide) lucide.createIcons();
  })();

})();
