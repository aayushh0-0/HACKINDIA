(async function () {
  // Load the logged-in user and all data from the server first.
  if (!(await Session.bootstrap())) return;

  "use strict";

  const session = Nav.initPage({
    page: "meetings",
    title: "Meetings",
    allowedRoles: ["student", "parent", "faculty"],
  });
  if (!session) return;

  const isFaculty = session.role === "faculty";
  const isStudent = session.role === "student";
  const switcherMount = document.getElementById("switcher-mount");
  const bookingMount = document.getElementById("booking-mount");
  const upcomingMount = document.getElementById("upcoming-mount");
  const filterMount = document.getElementById("filter-mount");
  const studentFilterEl = document.getElementById("student-filter");
  const listMount = document.getElementById("meetings-list");

  let statusFilter = "all";
  let studentFilter = "all";

  const STATUS_STYLE = {
    scheduled: { label: "Scheduled", tag: "tag-meeting-scheduled", card: "meeting-card--scheduled", icon: "calendar-clock" },
    completed: { label: "Completed", tag: "tag-meeting-completed", card: "meeting-card--completed", icon: "check-circle-2" },
    cancelled: { label: "Cancelled", tag: "tag-meeting-cancelled", card: "meeting-card--cancelled", icon: "ban" },
  };

  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function fmtDate(iso, time) {
    const d = new Date(`${iso}T${time || "00:00"}`);
    return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  }
  function fmtTime(time) {
    if (!time) return "";
    const [h, m] = time.split(":").map(Number);
    const period = h >= 12 ? "PM" : "AM";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    return `${h12}:${String(m).padStart(2, "0")} ${period}`;
  }
  function addMinutes(time, minutes) {
    const [h, m] = time.split(":").map(Number);
    const total = h * 60 + m + minutes;
    const wrapped = ((total % 1440) + 1440) % 1440;
    return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
  }
  function fmtTimeRange(time, duration) {
    if (!time) return "";
    const mins = duration || 30;
    return `${fmtTime(time)} – ${fmtTime(addMinutes(time, mins))} (${mins} min)`;
  }
  function localToday() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  /* ---------- mentor: schedule a meeting ---------- */
  function renderBookingForm() {
    if (!isFaculty) {
      bookingMount.innerHTML = "";
      return;
    }
    GoogleMeet.preload();
    const students = DB.getAllStudents();
    const today = localToday();
    bookingMount.innerHTML = `
      <div class="card card-pad">
        <div class="section-heading"><h3><i data-lucide="calendar-plus" class="icon"></i> Schedule a mentorship meeting</h3></div>
        <div class="field-row">
          <div class="field">
            <label for="mt-student">Student</label>
            <select id="mt-student">
              ${students.map((s) => `<option value="${s.id}">${esc(s.name)} — ${esc(DB.getGoal(s.goalId).name)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="mt-mode">Mode</label>
            <select id="mt-mode">
              <option value="Online">Online (Google Meet)</option>
              <option value="In-person">In-person</option>
            </select>
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label for="mt-date">Date</label><input type="date" id="mt-date" min="${today}" value="${today}" /></div>
          <div class="field"><label for="mt-time">Time</label><input type="time" id="mt-time" value="10:00" /></div>
          <div class="field"><label for="mt-duration">Duration</label>
            <select id="mt-duration">
              <option value="15">15 min</option>
              <option value="30" selected>30 min</option>
              <option value="45">45 min</option>
              <option value="60">60 min</option>
            </select>
          </div>
        </div>
        <div class="field"><label for="mt-title">Agenda / Title</label><input type="text" id="mt-title" placeholder="e.g. Discuss Statistics & ML gap" /></div>
        <div class="field"><label for="mt-notes">Notes (optional)</label><textarea id="mt-notes" rows="2" placeholder="What should this session cover?"></textarea></div>
        <p class="small muted" id="mt-meet-hint" style="margin:0 0 12px;">
          <i data-lucide="video" class="icon" style="width:13px;height:13px;vertical-align:-2px;"></i>
          A Google Meet link is created automatically in your Google Calendar. Google asks for permission the first time.
        </p>
        <button class="btn btn-primary" id="mt-submit"><i data-lucide="calendar-plus" class="icon" style="width:15px;height:15px;"></i> Schedule Meeting</button>
      </div>`;

    const modeEl = document.getElementById("mt-mode");
    modeEl.addEventListener("change", () => {
      document.getElementById("mt-meet-hint").style.display = modeEl.value === "Online" ? "" : "none";
    });

    const submit = document.getElementById("mt-submit");
    submit.addEventListener("click", async () => {
      const studentId = document.getElementById("mt-student").value;
      const title = document.getElementById("mt-title").value.trim();
      const date = document.getElementById("mt-date").value;
      const time = document.getElementById("mt-time").value;
      if (!title || !date || !time) {
        Nav.showToast("Please fill in the title, date and time.", "error");
        return;
      }
      if (new Date(`${date}T${time}:00`) < new Date()) {
        Nav.showToast("Please pick a date and time in the future.", "error");
        return;
      }
      submit.disabled = true;
      submit.textContent = "Scheduling…";
      try {
        const saved = await GoogleMeet.schedule({
          studentId,
          facultyName: session.name,
          title,
          date,
          time,
          duration: parseInt(document.getElementById("mt-duration").value, 10) || 30,
          mode: modeEl.value,
          notes: document.getElementById("mt-notes").value.trim(),
        });
        const student = DB.getStudent(studentId);
        const who = student ? student.name : "the student";
        if (saved.meetError) {
          Nav.showToast(`Meeting scheduled and ${who} notified, but the Meet link wasn't created: ${saved.meetError}`, "error");
        } else if (saved.meetLink) {
          Nav.showToast(`Meeting scheduled with ${who}. Google Meet link created and ${who} notified.`, "success");
        } else {
          Nav.showToast(`Meeting scheduled with ${who}. ${who} has been notified.`, "success");
        }
        renderBookingForm();
        renderStudentFilterOptions();
        renderAll();
      } catch (err) {
        Nav.showToast(`Couldn't schedule the meeting: ${err.message}`, "error");
        submit.disabled = false;
        submit.innerHTML = `<i data-lucide="calendar-plus" class="icon" style="width:15px;height:15px;"></i> Schedule Meeting`;
        if (window.lucide) lucide.createIcons();
      }
    });

    if (window.lucide) lucide.createIcons();
  }

  /* ---------- student / parent: upcoming sessions ---------- */
  function renderUpcoming() {
    if (!upcomingMount) return;
    if (isFaculty) {
      upcomingMount.innerHTML = "";
      return;
    }
    const scope = scopedStudentIds();
    const upcoming = DB.getAllMeetings()
      .filter((m) => scope.includes(m.studentId) && m.status === "scheduled" && GoogleMeet.phase(m) !== "ended")
      .sort((a, b) => GoogleMeet.startOf(a) - GoogleMeet.startOf(b));

    upcomingMount.innerHTML = `
      <div class="card card-pad" style="border-left:4px solid var(--accent);">
        <div class="section-heading"><h3><i data-lucide="calendar-clock" class="icon"></i> Scheduled Meetings
          ${upcoming.length ? `<span class="tag tag-accent">${upcoming.length} upcoming</span>` : ""}</h3></div>
        ${
          upcoming.length
            ? upcoming
                .map(
                  (m) => `
          <div class="flex justify-between items-center wrap gap-12" style="padding:12px 0; border-top:1px solid var(--border);">
            <div>
              <div style="font-weight:700; font-size:13.5px;">${esc(m.title)}</div>
              <div class="small muted" style="margin-top:2px;">with ${esc(m.facultyName)} · ${m.mode === "Online" ? "Google Meet" : "In-person"}</div>
              <div class="small faint" style="margin-top:2px;">${fmtDate(m.date, m.time)} · ${fmtTimeRange(m.time, m.duration)}</div>
            </div>
            <div>${isStudent ? GoogleMeet.joinHtml(m) : ""}</div>
          </div>`
                )
                .join("")
            : `<p class="small muted" style="margin:0;">No upcoming mentorship sessions. When a mentor schedules one, it appears here and on the dashboard.</p>`
        }
      </div>`;
    if (window.lucide) lucide.createIcons();
  }

  /* ---------- filters ---------- */
  function renderFilterChips() {
    const options = ["all", "scheduled", "completed", "cancelled"];
    filterMount.innerHTML = options
      .map(
        (o) =>
          `<button class="chip status-chip ${o === statusFilter ? "active" : ""}" data-status="${o}">${o === "all" ? "All" : STATUS_STYLE[o].label}</button>`
      )
      .join("");
    filterMount.querySelectorAll(".status-chip").forEach((btn) =>
      btn.addEventListener("click", () => {
        statusFilter = btn.dataset.status;
        renderFilterChips();
        renderList();
      })
    );
  }

  function renderStudentFilterOptions() {
    if (!isFaculty) {
      studentFilterEl.style.display = "none";
      return;
    }
    studentFilterEl.style.display = "inline-block";
    const students = DB.getAllStudents();
    studentFilterEl.innerHTML =
      `<option value="all">All students</option>` +
      students.map((s) => `<option value="${s.id}" ${s.id === studentFilter ? "selected" : ""}>${esc(s.name)}</option>`).join("");
    studentFilterEl.onchange = (e) => {
      studentFilter = e.target.value;
      renderList();
    };
  }

  /* ---------- list ---------- */
  function scopedStudentIds() {
    if (session.role === "student") return [session.studentId];
    if (session.role === "parent") return [session.childId];
    return null; // faculty sees everyone, narrowed by studentFilter
  }

  function meetBlock(m) {
    if (m.mode !== "Online") return "";
    const link = GoogleMeet.safeMeetLink(m.meetLink);
    if (session.role === "parent") {
      return `<div class="small muted" style="margin-top:6px;"><i data-lucide="video" class="icon" style="width:11px;height:11px;vertical-align:-1px;"></i> Online on Google Meet</div>`;
    }
    if (link) {
      return `<div class="small" style="margin-top:6px;"><i data-lucide="video" class="icon" style="width:11px;height:11px;vertical-align:-1px;"></i>
        <a href="${link}" target="_blank" rel="noopener noreferrer">${link.replace("https://", "")}</a></div>`;
    }
    if (isFaculty && m.status === "scheduled") {
      return `<div class="small muted" style="margin-top:6px;">No Google Meet link yet.
        <button class="btn btn-ghost btn-sm create-meet-btn" data-id="${m.id}" style="padding:2px 8px;">Create Google Meet link</button></div>`;
    }
    return "";
  }

  function renderList() {
    let meetings = DB.getAllMeetings();
    const scope = scopedStudentIds();
    if (scope) meetings = meetings.filter((m) => scope.includes(m.studentId));
    if (isFaculty && studentFilter !== "all") meetings = meetings.filter((m) => m.studentId === studentFilter);
    if (statusFilter !== "all") meetings = meetings.filter((m) => m.status === statusFilter);

    meetings = meetings.slice().sort((a, b) => {
      const aScheduled = a.status === "scheduled";
      const bScheduled = b.status === "scheduled";
      if (aScheduled !== bScheduled) return aScheduled ? -1 : 1;
      const aTime = GoogleMeet.startOf(a).getTime();
      const bTime = GoogleMeet.startOf(b).getTime();
      return aScheduled ? aTime - bTime : bTime - aTime;
    });

    if (!meetings.length) {
      listMount.innerHTML = `<div class="empty-state"><i data-lucide="calendar-x" class="icon"></i><p>No meetings match these filters.</p></div>`;
      if (window.lucide) lucide.createIcons();
      return;
    }

    const canJoin = isStudent || isFaculty;
    listMount.innerHTML = meetings
      .map((m, i) => {
        const student = DB.getStudent(m.studentId);
        const meta = STATUS_STYLE[m.status] || STATUS_STYLE.scheduled;
        return `
        <div class="card card-pad meeting-card ${meta.card}" style="margin-bottom:12px; animation:cardIn 380ms ease both; animation-delay:${i * 25}ms;">
          <div class="flex justify-between items-center wrap gap-12">
            <div class="flex items-center gap-12">
              <div class="avatar" style="width:38px;height:38px;"><i data-lucide="${meta.icon}" class="icon" style="width:17px;height:17px;"></i></div>
              <div>
                <div style="font-weight:700; font-size:13.5px;">${esc(m.title)}</div>
                <div class="small muted" style="margin-top:2px;">
                  ${student ? esc(student.name) : "Unknown student"} · with ${esc(m.facultyName)}
                </div>
                <div class="small faint" style="margin-top:2px;">
                  <i data-lucide="calendar" class="icon" style="width:11px;height:11px; vertical-align:-1px;"></i> ${fmtDate(m.date, m.time)} · ${fmtTimeRange(m.time, m.duration)} · ${m.mode}
                </div>
                ${meetBlock(m)}
                ${m.notes ? `<div class="small muted" style="margin-top:6px;">${esc(m.notes)}</div>` : ""}
              </div>
            </div>
            <div style="text-align:right;">
              <span class="tag ${meta.tag}">${meta.label}</span>
              ${canJoin && m.status === "scheduled" ? `<div style="margin-top:10px;">${GoogleMeet.joinHtml(m)}</div>` : ""}
              ${
                isFaculty && m.status === "scheduled"
                  ? `<div class="flex gap-8" style="margin-top:10px; justify-content:flex-end;">
                      <button class="btn btn-secondary btn-sm complete-btn" data-id="${m.id}">Mark completed</button>
                      <button class="btn btn-ghost btn-sm cancel-btn" data-id="${m.id}">Cancel</button>
                    </div>`
                  : ""
              }
            </div>
          </div>
        </div>`;
      })
      .join("");

    listMount.querySelectorAll(".complete-btn").forEach((btn) =>
      btn.addEventListener("click", () => {
        DB.updateMeetingStatus(btn.dataset.id, "completed");
        Nav.showToast("Meeting marked as completed.", "success");
        renderAll();
      })
    );
    listMount.querySelectorAll(".cancel-btn").forEach((btn) =>
      btn.addEventListener("click", () => {
        DB.updateMeetingStatus(btn.dataset.id, "cancelled");
        Nav.showToast("Meeting cancelled. The student has been notified.", "default");
        renderAll();
      })
    );
    listMount.querySelectorAll(".create-meet-btn").forEach((btn) =>
      btn.addEventListener("click", async () => {
        const meeting = DB.getAllMeetings().find((m) => m.id === btn.dataset.id);
        if (!meeting) return;
        btn.disabled = true;
        btn.textContent = "Creating…";
        try {
          await GoogleMeet.addMeetLink(meeting);
          Nav.showToast("Google Meet link created.", "success");
        } catch (err) {
          Nav.showToast(`Couldn't create the Meet link: ${err.message}`, "error");
        }
        renderAll();
      })
    );

    if (window.lucide) lucide.createIcons();
  }

  function renderAll() {
    renderUpcoming();
    renderList();
  }

  // Faculty get their own "filter by student" dropdown further down instead
  // of the generic "viewing student" switcher used on other pages.
  if (session.role === "parent") {
    Nav.mountStudentSwitcher(switcherMount, session, () => {});
  }
  renderBookingForm();
  renderFilterChips();
  renderStudentFilterOptions();
  renderAll();

  // Re-check every 30 seconds so "Join Google Meet" turns on at the scheduled time.
  setInterval(renderAll, 30000);
})();
